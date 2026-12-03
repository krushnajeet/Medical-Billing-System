# Aarogyam Medical Billing & POS System

A high-performance, full-stack pharmacy point-of-sale (POS) and inventory management system built with **React.js** for the frontend and **Python (FastAPI & Uvicorn)** for the backend.

---

## 🌟 Key Features

1. **Lightning-Fast POS Billing (Keyboard-Driven)**:
   - Complete global and workstation keyboard shortcut coverage — see [SHORTCUTS.md](file:///d:/Krushnajeet/Website/Medical%20Billing%20System/SHORTCUTS.md) for full guide.
   - New Bill (`Ctrl+N`), Patient Search (`F2`), Medicine Search (`F3`), Change Quantity (`F4`), Apply Discount (`F5`), Payment Settlement (`F6`), Save Bill (`F8`), Save & Print (`F9`), Walk-in Billing (`Alt+W`), Add Row (`Alt+Insert`), Remove Row (`Alt+Delete`).
   - Centralized Keyboard Shortcuts Center accessible via `Ctrl+/` or `?`.
   - **FEFO (First Expiry, First Out)** automatic batch selection preventing dispensing of expired medicines.
   - Real-time Subtotal, Item-level and Bill-level discounts, CGST / SGST / IGST tax calculation, and automatic rupee round-off.
   - Payment modes: **Cash**, **Card**, **UPI (with dynamic QR code)**, **Customer Credit**, and **Split Payments**.
   - Suspend & Recall held bills (`Ctrl+H`, `Alt+H`) with local persistence.

2. **Formulations & Multi-Batch Management**:
   - Master catalog: Brand Name, Generic Salt, Category, Manufacturer, Barcode, HSN, Pack Size, Schedule Categories (OTC, Rx, H1, NRx).
   - Multi-batch tracking with expiry dates, cost price, MRP, and shop selling price.
   - Multi-tier expiry warning alerts (<30 days, <60 days, <90 days).

3. **Double-Entry Inventory Audit Ledger**:
   - Chronological stock audit ledger tracking `SALE`, `PURCHASE`, `SALE_RETURN`, `ADJUSTMENT_IN`, `ADJUSTMENT_OUT`, `EXPIRED`, and `DAMAGED` stock movements with stock-before and stock-after counts.
   - Live stock valuation (Cost value & Retail MRP value).

4. **Inward Purchases & Receiving**:
   - Inward purchase order entry from distributors.
   - Multi-item receiving with automatic batch creation and stock increment.
   - Distributor ledger tracking drug licenses and outstanding payables.

5. **Customer Credit Ledger**:
   - Customer account management with credit limits, purchase histories, and credit settlement recording.

6. **80mm & 58mm Thermal Receipt Printing**:
   - Realistic thermal receipt preview modal with 80mm & 58mm selectable width.
   - Direct browser print integration (`window.print()`) with print CSS formatting.
   - Shop header, drug license numbers, GSTIN, itemized summary, and customizable footer greeting.

7. **Sales Returns & Purchase Returns**:
   - Customer sales return handling with refund calculations and automatic stock restoration.
   - Supplier purchase return management with debit note generation and supplier balance adjustment.

8. **Staff Management & Role-Based Access Control (RBAC)**:
   - Complete staff management lifecycle: add, edit, suspend, activate, and role assignment.
   - Granular permission matrix across all 24 application modules.

9. **Dynamic Form Editor & Module Access Control**:
   - Admin-controlled dynamic form builder: add custom fields, re-label fields, rearrange order, toggle visibility, and create custom sections without touching code.
   - Module ON/OFF toggle system with instant enforcement across frontend and API layers.

10. **Doctor Management & Import/Export Engine**:
    - Comprehensive directory with specialized qualifications, clinic timings, and consultation fees.
    - Robust CSV/JSON import with duplicate protection, formula-injection sanitation, and audit history.
    - PDF directory and dossier export generation.

11. **Medical AI Copilot**:
    - Natural language queries for clinical salt lookup, expiry analysis, and conversational POS billing (e.g. *"Sell 2 Paracetamol 650 to Rahul"*).

12. **Security & Data Safety**:
    - JWT token authentication with SHA-256 password hashing.
    - In-process background scheduler for automatic daily backups at 12:00 AM (midnight).
    - Local JSON backup, export, and safe non-destructive restoration.
    - Comprehensive pre-audit snapshot protection.

---

## 🏗️ Architecture

```text
┌────────────────────────────────────────────────────────────────────────┐
│                   React.js Single Page Application                     │
│  (POS Billing, Medicines, Inventory, Inward PO, Customers, Reports)    │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ REST API & Web Requests
┌───────────────────────────────────▼────────────────────────────────────┐
│                    Python FastAPI Backend Server                       │
│      (Uvicorn ASGI, JWT Auth, CORS, Business Logic & FEFO Engine)      │
├────────────────────────────────────────────────────────────────────────┤
│                           API Routers & Services                       │
│    (BillingRoutes, MedicineRoutes, InventoryRoutes, ReportRoutes...)   │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ BSON / JSON Engine
┌───────────────────────────────────▼────────────────────────────────────┐
│              Persistent JSON Database: data/medical_shop_store.json    │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 🚀 Getting Started

### 1. Prerequisites
- **Python 3.10+** (Python 3.14 recommended)
- **Node.js 18+** (Optional, only needed if modifying React source files with Vite)

### 2. Install Dependencies
```bash
python -m pip install -r requirements.txt
```

### 3. Launch Application
Simply run:
```bash
python app.py
```
or double-click:
```bash
START_MEDICAL_BILLING.bat
```

The system will start the Python backend and automatically open your default browser to:
👉 **`http://localhost:8000`**

### 4. Default Login Credentials
- **Username**: `admin`
- **Password**: `admin123`

---

## 💻 Frontend Development (Optional)
To run the React frontend in Vite development mode with hot-reloading:

```bash
cd frontend
npm install
npm run dev
```
Vite dev server starts on `http://localhost:5173` and automatically proxies `/api` calls to the Python backend on `http://localhost:8000`.

---

## 📂 Project Structure

```text
Medical Billing System/
├── app.py                      # Main Python server launcher
├── START_MEDICAL_BILLING.bat   # 1-Click Windows desktop launcher
├── requirements.txt            # Python dependencies
├── backend/                    # Python FastAPI Backend
│   ├── app.py / main.py        # ASGI app, middleware & SPA router
│   ├── auth.py                 # JWT token generation & verification
│   ├── database_adapter.py     # Database serialization adapter
│   └── routes/                 # REST API endpoints
│       ├── auth_routes.py
│       ├── medicine_routes.py
│       ├── batch_routes.py
│       ├── billing_routes.py
│       ├── inventory_routes.py
│       ├── purchase_routes.py
│       ├── customer_routes.py
│       ├── supplier_routes.py
│       ├── doctor_routes.py
│       ├── report_routes.py
│       ├── setting_routes.py
│       ├── user_routes.py
│       ├── ai_routes.py
│       ├── backup_routes.py
│       └── sync_routes.py
├── frontend/                   # React.js Frontend
│   ├── package.json
│   ├── vite.config.js
│   ├── index.html
│   ├── dist/                   # Production build
│   └── src/                    # Source components & pages
│       ├── App.jsx
│       ├── main.jsx
│       ├── api.js
│       ├── context/            # Auth & Billing contexts
│       ├── components/         # Navbar, Sidebar, ThermalReceipt, AI
│       └── pages/              # Billing, Medicines, Inventory, etc.
├── static/                     # Bundled React SPA served by FastAPI
│   └── index.html
├── data/                       # Persistent JSON Database
│   └── medical_shop_store.json
└── backups/                    # Automated & Manual Backups
```

---

## 🧪 Automated Testing

The project includes 190 automated unit and integration tests covering all routes, business logic, form engines, access controls, and import/export pipelines:

```bash
# Run core and integration test suites (157 tests)
python -m unittest discover tests

# Run FastAPI backend router test suites (33 tests)
python -m unittest discover backend/tests
```

All 190 tests execute with 100% pass rate (`OK`).
