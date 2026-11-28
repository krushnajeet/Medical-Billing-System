# Main Login Integration Contract & Access Control Specification
**Medical Billing System (Aarogyam Pharmacy ERP)**  
*Document Version:* 2.0.0  
*Target Component:* Main Login Module & Authentication System  
*Status:* Authoritative Integration Specification  

---

## 1. Executive Summary & Purpose

This document defines the formal integration contract between the **separately developed Main Login System** and the **Aarogyam Module Management and Access Control Infrastructure**.

The system enforces:
1. **Zero Hardcoded Admin Credentials:** No bypass credentials or permanent hardcoded administrator sessions exist.
2. **Independent Backend Authorization:** Backend APIs never trust the frontend UI alone. Every protected API endpoint verifies JWT tokens, account activity, module activation status, and role/user permission permissions.
3. **Data Preservation on Module Deactivation:** When a module is turned **OFF**, its records, tables, and schemas are 100% preserved. Only interactive and endpoint access is restricted.
4. **Precedence Hierarchy:**
   $$\text{Unauthenticated} \rightarrow \text{Global Module OFF} \rightarrow \text{Explicit User DENY} \rightarrow \text{Explicit User ALLOW} \rightarrow \text{Role Permission Matrix} \rightarrow \text{Default Deny}$$

---

## 2. Authentication Flow & Endpoints

### 2.1. Login Authentication Endpoint

The Main Login module submits user credentials to:

- **Method:** `POST`
- **URL Path:** `/api/auth/login`
- **Headers:** `Content-Type: application/json`

#### Request Payload:
```json
{
  "username": "pharmacist_jane",
  "password": "UserSecurePassword123!"
}
```

#### Successful Response (`200 OK`):
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxIiwidXNlcm5hbWUiOiJwaGFybWFjaXN0X2phbmUiLCJyb2xlIjoiUEhBUk1BQ0lTVCIsImV4cCI6MTgwMDAwMDAwMH0...",
  "user": {
    "userId": "1",
    "username": "pharmacist_jane",
    "displayName": "Jane Doe",
    "email": "jane@aarogyam.pharmacy",
    "role": "PHARMACIST",
    "roleName": "Pharmacist",
    "isActive": true,
    "lastLogin": "2026-11-27T22:45:00Z"
  },
  "assignedPermissions": {
    "billing": ["view", "add", "edit", "print"],
    "medicines": ["view", "add", "edit"],
    "inventory": ["view"],
    "expiry": ["view"],
    "customers": ["view", "add"],
    "patient_returns": ["view", "add"]
  },
  "sessionId": "sess_88fa7b2c9a104e12a95c"
}
```

#### Error Responses:
- **`401 Unauthorized`**: Invalid username or password (`{"detail": "Invalid username or password"}`).
- **`403 Forbidden`**: User account deactivated (`{"detail": "User account is deactivated. Contact system administrator."}`).

---

### 2.2. Session Validation Endpoint (`/api/auth/me`)

The Main Login module or frontend bootloader uses this endpoint to restore or verify an existing session token (e.g., stored in `localStorage` or desktop secure store):

- **Method:** `GET`
- **URL Path:** `/api/auth/me`
- **Headers:** `Authorization: Bearer <token>`

#### Response (`200 OK`):
Returns the complete user session object, verified against the current database status, ensuring deactivated users are rejected immediately:
```json
{
  "user": {
    "userId": "1",
    "username": "pharmacist_jane",
    "displayName": "Jane Doe",
    "role": "PHARMACIST",
    "isActive": true
  },
  "role": "PHARMACIST",
  "assignedPermissions": {
    "billing": ["view", "add", "edit", "print"]
  },
  "sessionId": "sess_88fa7b2c9a104e12a95c"
}
```

---

## 3. Session Object & Frontend State Bridge

Once authenticated, the Main Login Page communicates the session to the running application via two standard mechanisms:

### 3.1. Standard Global Bridge (`window.AarogyamSession`)

The Main Login Page can directly set the session on the global window object:

```javascript
// Example: Invoked by Login Form upon successful authentication
window.AarogyamSession.setSession({
  user: {
    userId: response.user.userId,
    username: response.user.username,
    displayName: response.user.displayName,
    role: response.user.role,
    isActive: response.user.isActive
  },
  token: response.token,
  assignedPermissions: response.assignedPermissions,
  sessionId: response.sessionId
});
```

To log out:
```javascript
window.AarogyamSession.clearSession();
```

To inspect the current active session in JavaScript:
```javascript
const currentSession = window.AarogyamSession.getSession();
console.log(currentSession.user, currentSession.token, currentSession.isAuthenticated);
```

### 3.2. Local Storage Key Standard

Tokens and sessions are persisted across page reloads in `localStorage`:
- **Token Key:** `aarogyam_token`
- **User Object Key:** `aarogyam_user`
- **Permissions Key:** `aarogyam_permissions`

---

## 4. How Permissions are Evaluated Programmatically

### 4.1. Backend Python Evaluation

To check permissions in Python services or endpoints, import from `backend.module_security`:

```python
from backend.module_security import (
    require_authenticated_user,
    require_module_access,
    require_admin,
    can_access_module,
    has_permission
)

# FastAPI Route Protection Dependency:
@router.post("/items")
def create_item(
    payload: ItemPayload,
    current_user: dict = Depends(require_module_access("medicines", action="add"))
):
    # This block executes only if:
    # 1. User is authenticated & active
    # 2. 'medicines' module is globally enabled (or user is ADMIN)
    # 3. User has role/override permission for 'add' on 'medicines'
    return service.create_item(payload)

# Programmatic evaluation without raising exceptions:
has_view = has_permission(user_dict, module_id="inventory", action="view")
if not has_view:
    logger.warning("User attempted unauthorized inventory view")
```

### 4.2. Frontend React Evaluation

Inside React components, use `useModules()` and `useAuth()`:

```jsx
import { useModules } from '../context/ModuleContext';
import { useAuth } from '../context/AuthContext';

function DispensingStation() {
  const { user } = useAuth();
  const { isModuleEnabled, canAccessModule, hasPermission } = useModules();

  // 1. Check if module is turned on globally
  const isBillingOn = isModuleEnabled('billing');

  // 2. Check if current user can access the module (checks module state + role)
  const canOpenBilling = canAccessModule('billing');

  // 3. Check granular permission (e.g. edit, delete, export)
  const canDeleteBills = hasPermission('billing', 'delete');

  return (
    <div>
      {canOpenBilling ? (
        <>
          <button>Dispense Medicine</button>
          {canDeleteBills && <button className="btn-danger">Cancel Bill</button>}
        </>
      ) : (
        <p>Billing module is currently disabled or restricted for your role.</p>
      )}
    </div>
  );
}
```

---

## 5. Standard Roles & Module Catalog

### 5.1. Standard Roles Catalog

| Role ID | Role Name | Primary Responsibility | Default Module Access |
| :--- | :--- | :--- | :--- |
| `SUPER_ADMIN` | Super Administrator | Full unrestricted system access & owner | All 22 modules with full privileges |
| `ADMIN` | System Administrator | IT operations, module management, user access | All modules, role permission editor |
| `MANAGER` | Store / Pharmacy Manager | Inventory operations, approvals, returns, staff | Medicines, Stock, Billing, Returns, Reports |
| `PHARMACIST` | Pharmacist | Counter sales, dispensing, customer consultation | Billing, Medicines, Inventory (view), Returns |
| `CASHIER` | Cashier | Billing counter collection & receipts | Billing, Customers, Day Book |
| `INVENTORY_STAFF` | Inventory Clerk | Stock receipt, GRN, expiry monitoring | Medicines, Inventory, Expiry, Purchases |
| `ACCOUNTANT` | Accountant | Tax reports, ledgers, accounts, audit | Accounts, Payments, Reports, Day Book |
| `REPORTS_VIEWER` | Reports Viewer | Auditor / Business analyst | Dashboard (view), Reports (view/export) |

### 5.2. Action Permissions Matrix

Every module supports the following granular actions:
1. `view`: Access page and read data records
2. `add`: Create new records / transactions
3. `edit`: Modify existing data records
4. `delete`: Delete or void records
5. `approve`: Approve orders, discounts, or stock adjustments
6. `export`: Export reports or lists to CSV/Excel
7. `print`: Print thermal receipts, invoices, or PDF reports
8. `manage_settings`: Configure module options or toggle state

---

## 6. Safe Module Deactivation Contract

When an administrator toggles a module `OFF`:
1. **Zero Data Loss:** `application_modules` sets `is_enabled = 0`. No database records from `sales`, `medicines`, `purchases`, etc., are ever dropped or modified.
2. **Dependent Warning & Safe Cascade:** The backend checks dependent modules. If `medicines` is toggled `OFF`, the admin is warned about dependents (`billing`, `inventory`, `expiry`, `purchases`, `patient_returns`).
3. **UI Gate Display:** When a user navigates to a disabled module, `<ModuleAccessGate>` renders a status message:
   - *"Module Inactive: The {moduleName} module has been disabled by the pharmacy administrator. All existing data is safely preserved."*
   - For administrators, a one-click button is provided to re-enable the module directly.

---

## 7. Checklist for Developing the Main Login Page

When creating the standalone Main Login Page in your separate prompt, ensure:
- [x] Submit username and password to `POST /api/auth/login`.
- [x] Store returned JWT token in `localStorage.setItem('aarogyam_token', token)`.
- [x] Store user object in `localStorage.setItem('aarogyam_user', JSON.stringify(user))`.
- [x] Call `window.AarogyamSession.setSession(response)` so all running views instantly re-evaluate permissions without needing a hard page reload.
- [x] If `response.user.isActive === false`, display an "Account Deactivated" notice.
- [x] On logout, call `window.AarogyamSession.clearSession()` or remove localStorage keys.
