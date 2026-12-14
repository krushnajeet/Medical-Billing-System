# -*- coding: utf-8 -*-
"""
Aarogyam Medical Billing & POS System - FastAPI Backend
Provides full REST API and serves the React.js SPA Frontend
"""
import os
import sys
import logging
import traceback
from datetime import datetime, timezone
from fastapi import FastAPI, Request, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, JSONResponse

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("aarogyam.api")

# Ensure root directory is on PYTHONPATH
ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from backend.routes.auth_routes import router as auth_router
from backend.routes.medicine_routes import router as medicine_router
from backend.routes.batch_routes import router as batch_router
from backend.routes.billing_routes import router as billing_router
from backend.routes.inventory_routes import router as inventory_router
from backend.routes.purchase_routes import router as purchase_router
from backend.routes.customer_routes import router as customer_router
from backend.routes.supplier_routes import router as supplier_router
from backend.routes.doctor_routes import router as doctor_router
from backend.routes.report_routes import router as report_router
from backend.routes.setting_routes import router as setting_router
from backend.routes.user_routes import router as user_router, staff_router
from backend.routes.ai_routes import router as ai_router
from backend.routes.backup_routes import router as backup_router
from backend.routes.sync_routes import router as sync_router
from backend.routes.sales_return_routes import router as sales_return_router
from backend.routes.purchase_return_routes import router as purchase_return_router
from backend.routes.module_routes import router as module_router
from backend.routes.form_routes import router as form_router
from backend.database_adapter import get_db
from backend.scheduler import start_in_process_scheduler
from python_app.core.form_builder_engine import FormBuilderEngine

app = FastAPI(
    title="Aarogyam Medical Billing & POS API",
    description="Full-featured Pharmacy POS & Medical Store Management API with React Frontend",
    version="2.0.0"
)

# Global exception handler to prevent opaque 500 errors
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    tb = traceback.format_exc()
    logger.error(f"Unhandled exception on {request.method} {request.url.path}: {exc}\n{tb}")
    return JSONResponse(
        status_code=500,
        content={
            "success": False,
            "error": "Internal Server Error",
            "detail": str(exc),
            "path": request.url.path
        }
    )

# Enable CORS for development & cross-origin access
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include All API Routers
app.include_router(auth_router)
app.include_router(medicine_router)
app.include_router(batch_router)
app.include_router(billing_router)
app.include_router(inventory_router)
app.include_router(purchase_router)
app.include_router(customer_router)
app.include_router(supplier_router)
app.include_router(doctor_router)
app.include_router(report_router)
app.include_router(setting_router)
app.include_router(user_router)
app.include_router(staff_router)
app.include_router(ai_router)
app.include_router(backup_router)
app.include_router(sync_router)
app.include_router(sales_return_router)
app.include_router(purchase_return_router)
app.include_router(module_router)
app.include_router(form_router)

@app.on_event("startup")
def on_startup():
    try:
        db = get_db()
        FormBuilderEngine.ensure_seeded(db)
    except Exception as e:
        logger.error(f"Failed to seed form builder: {e}")
    try:
        import threading
        from python_app.core.pdf_design_system import warm_pdf_engine
        threading.Thread(target=warm_pdf_engine, daemon=True).start()
    except Exception as e:
        logger.error(f"Failed to warm PDF engine: {e}")
    try:
        start_in_process_scheduler()
    except Exception as e:
        logger.error(f"Failed to start backup scheduler daemon: {e}")

@app.get("/api/health", tags=["Health"])
def health_check():
    db = get_db()
    db.load()
    tables = db._data.get("tables", {})
    return {
        "status": "ONLINE",
        "service": "Aarogyam Medical Billing & POS System (Python Backend)",
        "version": "2.0.0",
        "timestamp": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "counts": {
            "medicines": len(tables.get("medicines", [])),
            "batches": len(tables.get("medicine_batches", [])),
            "sales": len(tables.get("sales", [])),
            "purchases": len(tables.get("purchases", [])),
            "customers": len(tables.get("customers", [])),
            "suppliers": len(tables.get("suppliers", [])),
            "users": len(tables.get("users", []))
        }
    }

# Static Files & SPA Fallback
FRONTEND_DIST = os.path.join(ROOT_DIR, "frontend", "dist")
STATIC_DIR = os.path.join(ROOT_DIR, "static")

# Prefer frontend/dist if built, otherwise static folder
WEB_DIR = FRONTEND_DIST if os.path.exists(FRONTEND_DIST) else STATIC_DIR

if os.path.exists(WEB_DIR):
    # Mount assets subfolder if exists
    assets_dir = os.path.join(WEB_DIR, "assets")
    if os.path.exists(assets_dir):
        app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

    @app.get("/{full_path:path}")
    async def serve_spa(full_path: str):
        # Don't intercept /api routes that were not matched
        if full_path.startswith("api/"):
            return JSONResponse(status_code=404, content={"success": False, "error": f"API route not found: /{full_path}"})

        file_path = os.path.join(WEB_DIR, full_path)
        if os.path.isfile(file_path):
            return FileResponse(file_path)

        # Fallback to index.html for client-side routing
        index_file = os.path.join(WEB_DIR, "index.html")
        if os.path.isfile(index_file):
            return FileResponse(
                index_file,
                headers={
                    "Cache-Control": "no-cache, no-store, must-revalidate",
                    "Pragma": "no-cache",
                    "Expires": "0",
                },
            )

        return JSONResponse(status_code=404, content={"message": "Frontend not found"})
