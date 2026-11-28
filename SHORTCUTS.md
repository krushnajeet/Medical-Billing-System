# Aarogyam Medical Billing System – Master Keyboard Shortcut Guide

Welcome to the definitive **Keyboard Shortcuts Reference Guide** for **Aarogyam Pharmacy ERP**. The system provides a centralized, conflict-resolved, context-aware keyboard workflow allowing operators to execute virtually all daily pharmaceutical, inventory, billing, return, and reporting operations directly from the keyboard without relying on a mouse.

---

## 1. System Architecture & Features

- **Centralized Shortcut Engine (`frontend/src/context/ShortcutContext.jsx`):** Registers and dispatches all keyboard sequences through a single high-performance dispatcher.
- **Context-Aware Precedence:** Shortcuts are evaluated in order: `Active Context (Page/Modal) > Global Scope`.
- **Text-Input Protection:** Standard text editing (`Ctrl+C`, `Ctrl+V`, `Ctrl+X`, `Ctrl+A`, `Ctrl+Z`, `Ctrl+Y`, typing, backspace, delete, arrow navigation) is strictly preserved inside inputs. Single-key shortcuts (`/`, `?`, etc.) are ignored while typing.
- **Debounced Safe Submissions:** Critical operations (e.g., Save Bill, Save & Print) prevent accidental double-execution through in-flight transaction locks.
- **Permission & Module Activation Enforcement:** Shortcuts connected to disabled modules or actions unauthorized for the user's role are automatically intercepted and blocked with audible and visual feedback.
- **Configurable Bindings:** Users can rebind keys and resolve collisions interactively in the Help Window (`Ctrl+/`). User preferences persist in `localStorage`.

---

## 2. Global Application & Navigation Shortcuts

These shortcuts function across the entire application regardless of the active module.

| Shortcut Key | Action / Function | Target Module / Window | Status | Permission Required |
| :--- | :--- | :--- | :--- | :--- |
| `Ctrl + /` | **Keyboard Shortcuts Center** | Cheatsheet & Customizer Modal | **Implemented** | None |
| `?` | **Keyboard Shortcuts (Quick)** | Cheatsheet Modal (outside text inputs) | **Implemented** | None |
| `Ctrl + F1` | **Quick Menu Command Palette** | Universal Command Search | **Implemented** | None |
| `Ctrl + K` | **Command Palette (Alt)** | Universal Command Search | **Implemented** | None |
| `F1` | **Navigation Menu Bar** | Toggle Drawer with All Modules | **Implemented** | None |
| `Ctrl + Space` | **ChatGPT Medical AI Copilot** | AI Drug Interaction & Clinical Specs | **Implemented** | `ai_copilot:view` |
| `Ctrl + Alt + A` | **Toggle AI Assistant** | ChatGPT Copilot Assistant Modal | **Implemented** | `ai_copilot:view` |
| `F8` / `F11` | **Counter Sale Billing** | POS Sales Dispensing Station | **Implemented** | `billing:view` |
| `F9` | **Inward Purchases (GRN)** | Distributor Purchase Invoices | **Implemented** | `purchases:view` |
| `F10` | **Returns & Credit Notes** | Patient & Supplier Returns Page | **Implemented** | `patient_returns:view` |
| `Shift + F10` | **Stock & Expiry Monitor** | Inventory & Near-Expiry Batches | **Implemented** | `inventory:view` |
| `Ctrl + Alt + D` | **Executive Dashboard** | Live Revenue Telemetry & Charts | **Implemented** | `dashboard:view` |
| `Ctrl + Alt + M` | **Medicines & Formulations** | Master Drug Catalogue | **Implemented** | `medicines:view` |
| `Ctrl + Alt + C` | **Customers & Patients** | Patient Profiles & Khata Ledger | **Implemented** | `customers:view` |
| `Ctrl + Alt + R` | **Doctors Directory** | Referring Physicians & Clinics | **Implemented** | `doctors:view` |
| `Ctrl + Alt + S` | **Distributors & Vendors** | Pharma Suppliers & Accounts | **Implemented** | `suppliers:view` |
| `Ctrl + Alt + I` | **GST & Financial Reports** | GSTR-1, Turnover & Tax Intelligence | **Implemented** | `reports:view` |
| `Ctrl + Alt + T` | **Store System Settings** | Pharmacy Profile, GSTIN & Printers | **Implemented** | `system_settings:view` |
| `Alt + A` | **Appearance & Themes** | Dark/Light Mode, Typography & Colors | **Implemented** | `appearance:view` |
| `Ctrl + Shift + M`| **Module Activation & Access** | Module ON/OFF & Role Matrix | **Implemented** | `system_settings:manage_settings` |
| `Ctrl + Shift + U`| **Staff & Terminal Access** | User Management & Terminals | **Implemented** | `users:manage_settings` |
| `Ctrl + Alt + B` | **Day Book & Register** | Cash Drawer & Register Summary | **Implemented** | `accounts:view` |
| `Ctrl + Alt + G` | **General Contact Directory**| Patients, Doctors, and Dealers Book | **Implemented** | `customers:view` |
| `Ctrl + Alt + L` | **Account Ledger** | Outstanding Party Khata Balances | **Implemented** | `accounts:view` |
| `Escape` | **Close Active Dialog / Menu**| Close topmost modal / drawer | **Implemented** | None |

---

## 3. POS Sales Billing Shortcuts (`billing`)

Active when operating the **POS Sales Billing Counter**. All validation rules, stock allocation checks, and double-entry ledgers are enforced.

### Mouse-Free Rapid POS Billing Workflow
The POS Billing Counter provides a zero-latency, 100% mouse-free keyboard workflow:
1. **Patient Search (`F2`)**: Press `F2` to focus Patient Search. Type name, phone, or patient ID. Use `↑` / `↓` to highlight a patient. Press `Enter` to select. The patient details are loaded, the patient dropdown closes immediately, and focus automatically moves to **Medicine Search**.
2. **Medicine Search (`F3`)**: Type brand, salt name, or formulation. Only medicine suggestions appear (patient suggestions are never visible). Use `↑` / `↓` to highlight a drug item. Press `Enter` to select: the best non-expired batch is chosen via FEFO (First-Expiry, First-Out), the medicine is added to the cart, the dropdown closes, and focus immediately shifts to the **Quantity input** of the new cart row.
3. **Continuous Rapid Dispensing**: Type the desired quantity. Pressing `Enter` confirms the quantity and immediately returns focus to **Medicine Search** ready for the next drug.
4. **Instant Settlement**: Press `F6` to open the full Payment Settlement modal, or press `F8` to save directly as a Cash sale, or `F9` to save and print the thermal invoice.

### Context-Aware Shortcut Priority Hierarchy
1. **Active Modal Dialog**: When any popup modal (Payment, Batch Picker, New Patient, Tax Bifurcation) is open, background page shortcuts (`F8`, `F9`, `Ctrl+N`, etc.) are strictly suppressed so they cannot trigger behind the modal.
2. **Active Search Dropdown**: When navigating patient or medicine autocomplete results, `↑`, `↓`, `Enter`, and `Escape` are dedicated to dropdown item navigation and selection.
3. **Focused Form Control**: Native text-editing operations (`Ctrl+A`, `Ctrl+C`, `Ctrl+V`, `Ctrl+X`, `Ctrl+Z`, Backspace, typing) are preserved without accidental shortcut triggers.
4. **Active POS Screen**: Screen-level actions (`F2`-`F9`, `Alt+W`, `Ctrl+B`, `Ctrl+H`, `Alt+H`).
5. **Global Navigation**: Navigation and help shortcuts (`Ctrl+/`, `Alt+1`..`9`).

| Shortcut Key | Action / Function | Description | Status | Validation / Safety Check |
| :--- | :--- | :--- | :--- | :--- |
| `Ctrl + N` | **New Bill / Reset Cart** | Clear cart and start fresh bill for next patient | **Implemented** | Prompts confirmation if items exist |
| `F2` | **Search Patient** | Switch to registered patient mode and focus search | **Implemented** | Focuses customer mobile/name field |
| `F3` | **Search Medicine** | Focus barcode/salt/brand medicine search bar | **Implemented** | Instant catalog filter |
| `F4` | **Change Item Quantity** | Focus quantity input for selected cart item | **Implemented** | Stock availability limit enforced |
| `F5` | **Apply Overall Discount** | Focus total bill discount percentage field | **Implemented** | Validates max discount threshold |
| `F6` | **Open Payment & Settlement** | Open checkout modal (Cash, UPI, Card, Khata) | **Implemented** | Requires at least 1 item in cart |
| `F7` | **Preview Bill Summary** | View total, taxes, and customer summary | **Implemented** | Opens invoice preview modal |
| `F8` | **Save Bill (Cash Sale)** | Instant 1-click cash bill save to database | **Implemented** | Debounced; prevents double-billing |
| `F9` | **Save and Print Receipt** | Save bill and trigger thermal slip print | **Implemented** | Debounced; auto-generates thermal print |
| `Alt + W` | **Walk-in Billing** | Switch instantly to standard walk-in customer | **Implemented** | Resets customer details to counter cash |
| `Alt + Insert` | **Add Medicine Row** | Quick focus to medicine search to add row | **Implemented** | Fast dispensing workflow |
| `Alt + Delete` | **Remove Selected Row** | Delete highlighted medicine row from cart | **Implemented** | Recalculates GST & totals |
| `Ctrl + B` | **Select Batch & Expiry** | Open batch picker for selected drug item | **Implemented** | Shows FEFO batch expiry dates |
| `Alt + T` | **View Tax Bifurcation** | Display CGST, SGST, and taxable rate breakdown | **Implemented** | Audit compliance |
| `Ctrl + I` | **Clinical Product Info** | View drug composition, schedules, and salt | **Implemented** | Drug interaction surveillance |
| `Ctrl + H` | **Hold / Suspend Bill** | Suspend current cart to serve another patient | **Implemented** | Stores cart in hold queue |
| `Alt + H` | **Recall Held Bills** | Open slide-out drawer of suspended bills | **Implemented** | Restores held cart items |
| `Ctrl + F12` | **Performa / GST Invoice** | Toggle between Estimate and Official Tax Bill | **Implemented** | Visual badge mode indicator |
| `↑` / `↓` | **Cart Row Selection** | Move active selection up/down in cart table | **Implemented** | When outside text input |
| `+` / `-` | **Quantity Stepper** | Increment or decrement selected cart quantity | **Implemented** | Checks maximum stock |

---

## 4. Medicine Management Shortcuts (`medicines`)

| Shortcut Key | Action / Function | Context | Status | Permission Required |
| :--- | :--- | :--- | :--- | :--- |
| `/` | **Search Drug Catalog** | Medicine list | **Implemented** | `medicines:view` |
| `Alt + N` | **Add New Medicine** | Form modal | **Implemented** | `medicines:add` |
| `Alt + E` | **Edit Selected Medicine** | Form modal | **Implemented** | `medicines:edit` |
| `Alt + S` | **Stock Adjustment Entry** | Stock modal | **Implemented** | `inventory:edit` |
| `Alt + C` | **Categories & Salt Master** | Categories | **Implemented** | `medicines:view` |
| `Alt + I` | **Import Medicines (CSV)** | Import modal | **Implemented** | `medicines:add` |
| `Alt + X` | **Export Medicines Catalog** | Export modal | **Implemented** | `medicines:export` |
| `Alt + R` | **Medicine Valuation Reports** | Reports modal| **Implemented** | `medicines:view` |
| `F5` | **Refresh Medicine Catalog** | Live table | **Implemented** | `medicines:view` |

---

## 5. Patient & Customer Management Shortcuts (`customers`)

| Shortcut Key | Action / Function | Context | Status | Permission Required |
| :--- | :--- | :--- | :--- | :--- |
| `/` | **Search Patients** | Search input | **Implemented** | `customers:view` |
| `Alt + N` | **Add New Patient Account** | Form modal | **Implemented** | `customers:add` |
| `Alt + E` | **Edit Selected Patient** | Form modal | **Implemented** | `customers:edit` |
| `Alt + P` | **Receive Khata Payment** | Payment modal| **Implemented** | `customers:add` |
| `Alt + I` | **Import Patients (CSV)** | Import modal | **Implemented** | `customers:add` |
| `Alt + X` | **Export Patients & Balances** | Export modal | **Implemented** | `customers:export` |
| `Alt + R` | **Customer Ledger Statements** | Reports modal| **Implemented** | `customers:view` |
| `F5` | **Refresh Customers List** | Live table | **Implemented** | `customers:view` |

---

## 6. Doctor Management Shortcuts (`doctors`)

| Shortcut Key | Action / Function | Context | Status | Permission Required |
| :--- | :--- | :--- | :--- | :--- |
| `/` | **Search Doctors** | Search input | **Implemented** | `doctors:view` |
| `Alt + N` | **Register New Doctor** | Form modal | **Implemented** | `doctors:add` |
| `Alt + E` | **Edit Selected Doctor** | Form modal | **Implemented** | `doctors:edit` |
| `Alt + X` | **Export Doctors Directory** | Export modal | **Implemented** | `doctors:export` |
| `F5` | **Refresh Doctors Directory** | Live table | **Implemented** | `doctors:view` |

---

## 7. Distributor & Supplier Management Shortcuts (`suppliers`)

| Shortcut Key | Action / Function | Context | Status | Permission Required |
| :--- | :--- | :--- | :--- | :--- |
| `/` | **Search Distributors** | Search input | **Implemented** | `suppliers:view` |
| `Alt + N` | **Register New Supplier** | Form modal | **Implemented** | `suppliers:add` |
| `Alt + E` | **Edit Selected Supplier** | Form modal | **Implemented** | `suppliers:edit` |
| `Alt + P` | **Pay Supplier Balance** | Payment modal| **Implemented** | `suppliers:add` |
| `Alt + I` | **Import Suppliers (CSV)** | Import modal | **Implemented** | `suppliers:add` |
| `Alt + X` | **Export Suppliers List** | Export modal | **Implemented** | `suppliers:export` |
| `F5` | **Refresh Supplier Directory**| Live table | **Implemented** | `suppliers:view` |

---

## 8. Inward Purchase & GRN Shortcuts (`purchases`)

| Shortcut Key | Action / Function | Context | Status | Permission Required |
| :--- | :--- | :--- | :--- | :--- |
| `/` | **Search Inward Purchases** | Search input | **Implemented** | `purchases:view` |
| `Alt + N` | **New Purchase Voucher (GRN)**| Entry modal | **Implemented** | `purchases:add` |
| `Alt + P` | **Record Purchase Payment** | Payment modal| **Implemented** | `purchases:add` |
| `Alt + I` | **Import Purchase Invoice** | Import modal | **Implemented** | `purchases:add` |
| `Alt + X` | **Export Purchases Ledger** | Export modal | **Implemented** | `purchases:export` |
| `Alt + R` | **Purchase & ITC Analytics** | Reports modal| **Implemented** | `purchases:view` |
| `F5` | **Refresh Inward Register** | Live table | **Implemented** | `purchases:view` |

---

## 9. Patient & Supplier Return Shortcuts (`returns`)

| Shortcut Key | Action / Function | Context | Status | Safety & Audit Rule |
| :--- | :--- | :--- | :--- | :--- |
| `Alt + 1` | **Full Sales Return** | Sales Returns | **Implemented** | Validates against original bill |
| `Alt + 2` | **Partial Sales Return** | Sales Returns | **Implemented** | Caps return qty to billed qty |
| `Alt + 3` | **Separate Patient Return** | Sales Returns | **Implemented** | Calculates refund & restocks batch |
| `Alt + 4` | **Full Purchase Return** | Supplier Debit | **Implemented** | Creates distributor debit note |
| `Alt + 5` | **Partial Purchase Return** | Supplier Debit | **Implemented** | Adjusts supplier ledger balance |
| `Alt + 6` | **Direct Vendor Debit Note** | Supplier Debit | **Implemented** | Restocks/reconciles inventory |
| `/` | **Search Return Vouchers** | Search input | **Implemented** | Full text voucher lookup |
| `Ctrl + R` | **Refresh Return Records** | Live summary | **Implemented** | Reloads credit & debit notes |

---

## 10. Inventory & Expiry Surveillance (`inventory`)

| Shortcut Key | Action / Function | Context | Status | Permission Required |
| :--- | :--- | :--- | :--- | :--- |
| `/` | **Search Stock Batches** | Search input | **Implemented** | `inventory:view` |
| `Alt + L` | **Filter Low Stock** | Stock table | **Implemented** | `inventory:view` |
| `Alt + E` | **Filter Expired Batches** | Expiry monitor | **Implemented** | `expiry:view` |
| `Alt + A` | **Show All Stock Items** | Reset filter | **Implemented** | `inventory:view` |
| `Alt + X` | **Export Valuation Report** | CSV download | **Implemented** | `inventory:export` |
| `F5` | **Refresh Stock Telemetry** | Live sync | **Implemented** | `inventory:view` |

---

## 11. GST & Financial Reports (`reports`)

| Shortcut Key | Action / Function | Context | Status | Permission Required |
| :--- | :--- | :--- | :--- | :--- |
| `Alt + 1` | **Sales Revenue Tab** | Reports view | **Implemented** | `reports:view` |
| `Alt + 2` | **GSTR-1 Tax Return Tab** | Tax slabs | **Implemented** | `reports:view` |
| `Alt + 3` | **Stock Movement Tab** | Inventory | **Implemented** | `reports:view` |
| `Alt + 4` | **Daily Cash Book Tab** | Cash register | **Implemented** | `reports:view` |
| `Alt + X` | **Export Active Report (CSV)**| Data export | **Implemented** | `reports:export` |
| `Ctrl + P` | **Print Report Statement** | Print preview | **Implemented** | `reports:print` |
| `F5` | **Recalculate Report Data** | Live refresh | **Implemented** | `reports:view` |

---

## 12. Module Management & Access Control (`modules`)

| Shortcut Key | Action / Function | Context | Status | Permission Required |
| :--- | :--- | :--- | :--- | :--- |
| `Alt + 1` | **Module ON/OFF Switchboard** | Switchboard | **Implemented** | `system_settings:manage_settings` |
| `Alt + 2` | **Role Permission Matrix** | Role matrix | **Implemented** | `system_settings:manage_settings` |
| `Alt + 3` | **User Overrides Tab** | User rules | **Implemented** | `system_settings:manage_settings` |
| `Alt + 4` | **Security Audit Trail** | Audit logs | **Implemented** | `system_settings:manage_settings` |
| `/` | **Search Modules & Privileges** | Search input | **Implemented** | `system_settings:view` |
| `F5` | **Refresh Module Engine** | Status refresh| **Implemented** | `system_settings:manage_settings` |

---

## 13. System Settings, Appearance & User Admin

| Shortcut Key | Action / Function | Module | Status | Permission Required |
| :--- | :--- | :--- | :--- | :--- |
| `Ctrl + S` | **Save Settings / Profile** | Settings | **Implemented** | `system_settings:edit` |
| `Alt + B` | **Master Database Backup** | Settings | **Implemented** | `backup_restore:manage_settings` |
| `Alt + D` | **Toggle Dark / Light Theme**| Appearance | **Implemented** | `appearance:edit` |
| `Alt + R` | **Reset Theme to Defaults** | Appearance | **Implemented** | `appearance:edit` |
| `Alt + N` | **Add New Terminal User** | Users | **Implemented** | `users:add` |
| `F5` | **Reload Users Table** | Users | **Implemented** | `users:view` |

---

## 14. Dialog & Form Keyboard Navigation

Across all modals and data-entry dialogs:
- **`Tab`**: Move focus forward to next field or button.
- **`Shift + Tab`**: Move focus backward to previous field.
- **`Enter`**: Submit form or confirm action (when focused on button or single-line field).
- **`Escape`**: Dismiss active dialog or slide-out drawer safely without losing background progress.
- **`Arrow Up / Down`**: Select items in autocomplete and search result dropdowns.

---

## 15. Shortcut Customization & Collision Resolution

Users can customize any shortcut key binding at any time:
1. Press `Ctrl + /` to open the **Keyboard Shortcuts Center**.
2. Locate the shortcut using the search bar or category pills.
3. Click the **Edit (Pencil)** icon beside the key badge.
4. Press the desired key combination on your keyboard.
5. The system automatically performs a **collision detection check**:
   - If another shortcut in the same context already uses that key sequence, a collision warning is displayed.
   - If valid, click **Save** to persist the binding.
6. Click **Reset** on any customized shortcut to revert back to factory default, or click **Reset Defaults** in the header to reset all shortcuts at once.
