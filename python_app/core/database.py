# JSON Database Engine directly interfacing with data/medical_shop_store.json
import os
import json
import uuid
import hashlib
import threading
from datetime import datetime, timezone
from typing import List, Dict, Any, Optional
from .models import (
    Medicine, MedicineBatch, Sale, Customer, Doctor, Supplier,
    Purchase, Settings, User, parse_money, to_minor_units,
    DoctorQualification, DoctorSpecialization, DoctorSchedule,
    DoctorFee, DoctorDocument, DoctorAccount,
    ApplicationModule, Role, RolePermission, UserPermissionOverride, AuthorizationAuditLog
)
from .module_management import ModuleManagementEngine

def get_iso_now() -> str:
    return datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')

class JSONDatabase:
    _instance = None
    _lock = threading.RLock()
    _active_data_dir = 'data'

    def __new__(cls, data_dir: Optional[str] = None, *args, **kwargs):
        if not cls._instance:
            with cls._lock:
                if not cls._instance:
                    cls._instance = super(JSONDatabase, cls).__new__(cls)
        return cls._instance

    def __init__(self, data_dir: Optional[str] = None):
        with self._lock:
            target_dir = data_dir if data_dir is not None else JSONDatabase._active_data_dir
            if data_dir is not None:
                JSONDatabase._active_data_dir = data_dir

            if not hasattr(self, 'data_dir') or self.data_dir != target_dir:
                self.data_dir = target_dir
                self.db_file = os.path.join(target_dir, 'medical_shop_store.json')
                os.makedirs(target_dir, exist_ok=True)
                self._data: Dict[str, Any] = {'sequences': {}, 'tables': {}}
                self._last_stat = None
                self._user_index_sig = None
                self._users_by_username: Dict[str, Dict[str, Any]] = {}
                self._users_by_id: Dict[str, Dict[str, Any]] = {}
                self.load()
                self._ensure_defaults()
                self._initialized = True

    def _update_last_stat(self):
        try:
            st = os.stat(self.db_file)
            self._last_stat = (st.st_mtime_ns, st.st_size)
        except OSError:
            self._last_stat = None

    def load(self):
        with self._lock:
            if os.path.exists(self.db_file):
                try:
                    st = os.stat(self.db_file)
                    sig = (st.st_mtime_ns, st.st_size)
                    if getattr(self, '_last_stat', None) == sig and self._data.get('tables'):
                        return
                    with open(self.db_file, 'r', encoding='utf-8') as f:
                        self._data = json.load(f)
                    self._last_stat = sig
                    self._user_index_sig = None
                except Exception as e:
                    print(f'Error reading database: {e}')
                    self._data = {'sequences': {}, 'tables': {}}
                    self._last_stat = None
                    self._user_index_sig = None
            else:
                self._data = {'sequences': {}, 'tables': {}}
                self._last_stat = None
                self._user_index_sig = None

            if 'tables' not in self._data:
                self._data['tables'] = {}
            if 'sequences' not in self._data:
                self._data['sequences'] = {}

    def save(self):
        with self._lock:
            import time
            os.makedirs(os.path.dirname(os.path.abspath(self.db_file)), exist_ok=True)
            temp_file = f"{self.db_file}.{os.getpid()}.{uuid.uuid4().hex[:8]}.tmp"
            try:
                with open(temp_file, 'w', encoding='utf-8') as f:
                    json.dump(self._data, f, indent=2)
                for attempt in range(25):
                    try:
                        os.replace(temp_file, self.db_file)
                        temp_file = None
                        break
                    except PermissionError:
                        if attempt == 24:
                            # Fallback if AV/indexer temporarily blocks rename-over-target on Windows
                            try:
                                with open(self.db_file, 'w', encoding='utf-8') as out_f:
                                    json.dump(self._data, out_f, indent=2)
                                break
                            except PermissionError:
                                raise
                        time.sleep(min(0.25, 0.05 * (attempt + 1)))
                self._update_last_stat()
                self._user_index_sig = None
            finally:
                if temp_file and os.path.exists(temp_file):
                    try:
                        os.remove(temp_file)
                    except OSError:
                        pass

    def _ensure_defaults(self):
        with self._lock:
            changed = False
            tables = self._data['tables']
            for table_name in [
                'medicines', 'medicine_batches', 'sales', 'customers', 'doctors', 'suppliers',
                'purchases', 'returns', 'users', 'settings', 'audit_logs', 'inventory_transactions',
                'doctor_qualifications', 'doctor_specializations', 'doctor_schedules',
                'doctor_fees', 'doctor_documents', 'doctor_accounts'
            ]:
                if table_name not in tables:
                    tables[table_name] = []
                    changed = True

            if not tables['settings']:
                s = Settings(
                    shopName='Ankur Store',
                    shopAddress='101 Health Avenue, Pune, MH 411038',
                    shopPhone='+91 98765 43210',
                    shopEmail='contact@aarogyampharma.com',
                    shopGstin='27ABCDE1234F1Z5',
                    shopDrugLicense='MH-PUN-123456 / MH-PUN-789012'
                )
                tables['settings'].append(s.to_dict())
                changed = True

            if not tables['users']:
                u = User(
                    id=str(uuid.uuid4()),
                    username='admin',
                    fullName='System Administrator',
                    role='ADMIN',
                    phone='+91 98765 00000',
                    email='admin@aarogyampharma.com',
                    passwordHash='487c8d33fd0168f2bae4ee27552f17037cc81289d040ea8494db2ca208fc3a9c',
                    passwordSalt='9SF15AQFrA%*9*Gc',
                    isActive=True,
                    createdAt=get_iso_now()
                )
                tables['users'].append(u.to_dict())
                changed = True

            if changed:
                self.save()
            ModuleManagementEngine.initialize_tables(self)

    def get_next_sequence(self, name: str) -> int:
        with self._lock:
            seqs = self._data['sequences']
            current = seqs.get(name, 0) + 1
            if name == 'medicines':
                for doc in self._data['tables'].get('medicines', []):
                    m_id = doc.get('medicineId') or ''
                    if m_id.startswith('MED'):
                        try:
                            num = int(m_id[3:])
                            if num >= current:
                                current = num + 1
                        except ValueError:
                            pass
            if name in ('suppliers', 'supplier'):
                for doc in self._data['tables'].get('suppliers', []):
                    s_id = doc.get('supplierId') or ''
                    if s_id.startswith('SUP'):
                        try:
                            num = int(s_id[3:])
                            if num >= current:
                                current = num + 1
                        except ValueError:
                            pass
            seqs[name] = current
            self.save()
            return current

    # ==================== Medicines ====================
    def get_medicines(self, search: str = '', category: str = '') -> List[Medicine]:
        self.load()
        with self._lock:
            docs = self._data['tables'].get('medicines', [])
            batches = self._data['tables'].get('medicine_batches', [])
            
            stock_map = {}
            for b in batches:
                med_id = b.get('medicineId', '')
                qty = int(b.get('quantity') or 0)
                stock_map[med_id] = stock_map.get(med_id, 0) + qty

            results = []
            search_lower = search.strip().lower()
            for doc in docs:
                med = Medicine.from_dict(doc)
                # Resolve stock by matching either UUID id or sequential medicineId
                med.totalStock = stock_map.get(med.id, 0) + (stock_map.get(med.medicineId, 0) if med.medicineId != med.id else 0)
                if category and category != 'All' and med.category != category:
                    continue
                if search_lower:
                    if (search_lower not in med.name.lower() and 
                        search_lower not in med.genericName.lower() and 
                        search_lower not in med.barcode.lower() and
                        search_lower not in med.medicineId.lower()):
                        continue
                results.append(med)
            return sorted(results, key=lambda m: m.name)

    def get_medicine(self, med_id: str) -> Optional[Medicine]:
        self.load()
        with self._lock:
            for doc in self._data['tables'].get('medicines', []):
                if doc.get('medicineId') == med_id or doc.get('_id') == med_id or doc.get('id') == med_id:
                    med = Medicine.from_dict(doc)
                    batches = [b for b in self._data['tables'].get('medicine_batches', []) if b.get('medicineId') in (med.id, med.medicineId)]
                    med.totalStock = sum(int(b.get('quantity') or 0) for b in batches)
                    return med
            return None

    def save_medicine(self, med: Medicine) -> Medicine:
        with self._lock:
            if not med.medicineId:
                seq = self.get_next_sequence('medicines')
                med.medicineId = f'MED{seq:06d}'
            if not med.id:
                med.id = str(uuid.uuid4())
            now_iso = get_iso_now()
            if not med.createdAt:
                med.createdAt = now_iso
            med.updatedAt = now_iso

            docs = self._data['tables'].get('medicines', [])
            found = False
            old_name = ""
            target_ids = {med.id, med.medicineId}

            for i, doc in enumerate(docs):
                doc_id = doc.get('_id') or doc.get('id')
                doc_med_id = doc.get('medicineId')
                if doc_med_id == med.medicineId or doc_id == med.id or doc_med_id == med.id or doc_id == med.medicineId:
                    old_name = (doc.get('name') or "").strip()
                    if doc.get('_id'): target_ids.add(doc.get('_id'))
                    if doc.get('id'): target_ids.add(doc.get('id'))
                    if doc.get('medicineId'): target_ids.add(doc.get('medicineId'))

                    # If brandName was empty or matched old name, update it with new name
                    if not med.brandName or med.brandName.strip() == old_name:
                        med.brandName = med.name

                    docs[i] = med.to_dict()
                    found = True
                    break

            if not found:
                if not med.brandName:
                    med.brandName = med.name
                docs.append(med.to_dict())

            # Cascade update everywhere if existing medicine name changed
            new_name = (med.name or "").strip()
            if found and old_name and new_name and old_name != new_name:
                self._cascade_medicine_name_update(target_ids, old_name, new_name, now_iso)

            self.save()
            return med

    def _cascade_medicine_name_update(self, target_ids: set, old_name: str, new_name: str, now_iso: str):
        """
        Cascades a medicine name modification across all database tables:
        - inventory_transactions (all transaction logs)
        - sales (item dictionaries & itemsSerialized invoice records)
        - purchases (inward purchase order items)
        - returns (sales return items & headers)
        - medicine_batches (if medicineName field is stored)
        - sync_queue (offline/cloud mutation queue)
        - audit_logs (tracks cascade rename event)
        """
        target_ids = {str(tid).strip() for tid in target_ids if tid and str(tid).strip()}

        # 1. Update Inventory Transactions
        txs = self._data['tables'].get('inventory_transactions', [])
        for tx in txs:
            med_id = str(tx.get('medicineId', '')).strip()
            tx_med_name = str(tx.get('medicineName', '')).strip()
            if (med_id and med_id in target_ids) or (old_name and tx_med_name.lower() == old_name.lower()):
                tx['medicineName'] = new_name

        # 2. Update Sales
        sales = self._data['tables'].get('sales', [])
        for sale in sales:
            sale_modified = False
            # a) Update items list
            items = sale.get('items', [])
            if isinstance(items, list):
                for item in items:
                    if isinstance(item, dict):
                        m_id = str(item.get('medicineId', '')).strip()
                        m_name = str(item.get('medicineName', '')).strip()
                        if (m_id and m_id in target_ids) or (old_name and m_name.lower() == old_name.lower()):
                            item['medicineName'] = new_name
                            sale_modified = True

            # b) Update itemsSerialized string (caret & pipe delimited format)
            raw_ser = sale.get('itemsSerialized', '')
            if raw_ser:
                rows = raw_ser.split('||')
                new_rows = []
                ser_changed = False
                for row in rows:
                    parts = row.split('^')
                    if len(parts) >= 2:
                        p_id = parts[0].strip()
                        p_name = parts[1].strip()
                        if (p_id and p_id in target_ids) or (old_name and p_name.lower() == old_name.lower()):
                            parts[1] = new_name
                            ser_changed = True
                    new_rows.append('^'.join(parts))
                if ser_changed:
                    sale['itemsSerialized'] = '||'.join(new_rows)
                    sale_modified = True

            if sale_modified:
                sale['updatedAt'] = now_iso

        # 3. Update Inward Purchases
        purchases = self._data['tables'].get('purchases', [])
        for pur in purchases:
            pur_modified = False
            items = pur.get('items', [])
            if isinstance(items, list):
                for item in items:
                    if isinstance(item, dict):
                        m_id = str(item.get('medicineId', '')).strip()
                        m_name = str(item.get('medicineName', '')).strip()
                        if (m_id and m_id in target_ids) or (old_name and m_name.lower() == old_name.lower()):
                            item['medicineName'] = new_name
                            pur_modified = True
            if pur_modified:
                pur['updatedAt'] = now_iso

        # 4. Update Returns
        returns_list = self._data['tables'].get('returns', [])
        for ret in returns_list:
            ret_modified = False
            items = ret.get('items', [])
            if isinstance(items, list):
                for item in items:
                    if isinstance(item, dict):
                        m_id = str(item.get('medicineId', '')).strip()
                        m_name = str(item.get('medicineName', '')).strip()
                        if (m_id and m_id in target_ids) or (old_name and m_name.lower() == old_name.lower()):
                            item['medicineName'] = new_name
                            ret_modified = True
            m_id = str(ret.get('medicineId', '')).strip()
            m_name = str(ret.get('medicineName', '')).strip()
            if (m_id and m_id in target_ids) or (old_name and m_name.lower() == old_name.lower()):
                ret['medicineName'] = new_name
                ret_modified = True
            if ret_modified:
                ret['updatedAt'] = now_iso

        # 5. Update Medicine Batches (if medicineName field is present in document)
        batches = self._data['tables'].get('medicine_batches', [])
        for b in batches:
            m_id = str(b.get('medicineId', '')).strip()
            b_name = str(b.get('medicineName', '')).strip()
            if (m_id and m_id in target_ids) or (old_name and b_name.lower() == old_name.lower()):
                if 'medicineName' in b:
                    b['medicineName'] = new_name
                    b['updatedAt'] = now_iso

        # 6. Update Sync Queue
        sync_q = self._data['tables'].get('sync_queue', [])
        for sq in sync_q:
            sq_id = str(sq.get('payload_medicineId', '')).strip()
            sq_name = str(sq.get('payload_medicineName', '')).strip()
            if (sq_id and sq_id in target_ids) or (old_name and sq_name.lower() == old_name.lower()):
                if 'payload_medicineName' in sq:
                    sq['payload_medicineName'] = new_name

        # 7. Add System Audit Log
        primary_id = list(target_ids)[0] if target_ids else ''
        self.log_audit(
            user_id='admin',
            username='Admin',
            action='CASCADE_MEDICINE_RENAME',
            entity='MEDICINE',
            entity_id=primary_id,
            old_value=f"Old Name: '{old_name}'",
            new_value=f"New Name: '{new_name}' (cascaded to all sales, purchases, returns, batches, and inventory transactions)"
        )

    def delete_medicine(self, med_id: str) -> bool:
        with self._lock:
            docs = self._data['tables'].get('medicines', [])
            init_len = len(docs)
            target_ids = {med_id}
            for d in docs:
                if d.get('medicineId') == med_id or d.get('_id') == med_id or d.get('id') == med_id:
                    if d.get('_id'): target_ids.add(d.get('_id'))
                    if d.get('id'): target_ids.add(d.get('id'))
                    if d.get('medicineId'): target_ids.add(d.get('medicineId'))

            self._data['tables']['medicines'] = [d for d in docs if d.get('medicineId') not in target_ids and d.get('_id') not in target_ids and d.get('id') not in target_ids]
            if len(self._data['tables']['medicines']) < init_len:
                self._data['tables']['medicine_batches'] = [b for b in self._data['tables'].get('medicine_batches', []) if b.get('medicineId') not in target_ids]
                self.save()
                return True
            return False

    # ==================== Batches ====================
    def get_batches(self, medicine_id: Optional[str] = None) -> List[MedicineBatch]:
        self.load()
        with self._lock:
            docs = self._data['tables'].get('medicine_batches', [])
            if medicine_id:
                target_ids = {medicine_id}
                for m in self._data['tables'].get('medicines', []):
                    if m.get('_id') == medicine_id or m.get('id') == medicine_id or m.get('medicineId') == medicine_id:
                        if m.get('_id'): target_ids.add(m.get('_id'))
                        if m.get('id'): target_ids.add(m.get('id'))
                        if m.get('medicineId'): target_ids.add(m.get('medicineId'))
                docs = [d for d in docs if d.get('medicineId') in target_ids]
            return [MedicineBatch.from_dict(d) for d in docs]

    def get_batches_for_medicine(self, medicine_id: str) -> List[MedicineBatch]:
        """Convenience alias for get_batches."""
        return self.get_batches(medicine_id)

    def get_batches_fefo(self, medicine_id: str) -> List[MedicineBatch]:
        batches = self.get_batches(medicine_id)
        active = [b for b in batches if b.quantity > 0 and b.status == 'ACTIVE']
        return sorted(active, key=lambda b: b.expiryDate or '9999-99-99')

    def save_batch(self, batch: MedicineBatch) -> MedicineBatch:
        with self._lock:
            if not batch.id:
                batch.id = str(uuid.uuid4())
            now_iso = get_iso_now()
            if not batch.createdAt:
                batch.createdAt = now_iso
            batch.updatedAt = now_iso

            docs = self._data['tables'].get('medicine_batches', [])
            found = False
            for i, doc in enumerate(docs):
                if doc.get('_id') == batch.id or (doc.get('medicineId') == batch.medicineId and doc.get('batchNumber') == batch.batchNumber):
                    docs[i] = batch.to_dict()
                    found = True
                    break
            if not found:
                docs.append(batch.to_dict())
            self.save()
            return batch

    def delete_batch(self, batch_id: str) -> bool:
        with self._lock:
            docs = self._data['tables'].get('medicine_batches', [])
            init_len = len(docs)
            self._data['tables']['medicine_batches'] = [d for d in docs if d.get('_id') != batch_id]
            if len(self._data['tables']['medicine_batches']) < init_len:
                self.save()
                return True
            return False

    # ==================== Sales & Invoices ====================
    def get_sales(self) -> List[Sale]:
        self.load()
        with self._lock:
            docs = self._data['tables'].get('sales', [])
            return [Sale.from_dict(d) for d in docs]

    def get_sale_by_invoice(self, invoice_number: str) -> Optional[Sale]:
        self.load()
        inv_clean = invoice_number.strip().lower()
        for s in self.get_sales():
            if s.invoiceNumber and s.invoiceNumber.strip().lower() == inv_clean:
                return s
        return None

    def save_sale(self, sale: Sale) -> Sale:
        with self._lock:
            if not sale.invoiceNumber:
                seq = self.get_next_sequence('invoice_number')
                prefix = self.get_settings().invoicePrefix
                sale.invoiceNumber = f'{prefix}{seq:06d}'
            if not sale.id:
                sale.id = str(uuid.uuid4())
            now_iso = get_iso_now()
            if not sale.saleDate:
                sale.saleDate = now_iso
            if not sale.createdAt:
                sale.createdAt = now_iso
            sale.updatedAt = now_iso

            batches_docs = self._data['tables'].get('medicine_batches', [])
            txs_docs = self._data['tables'].get('inventory_transactions', [])
            
            for item in sale.items:
                for b_doc in batches_docs:
                    if b_doc.get('_id') == item.batchId or (b_doc.get('medicineId') == item.medicineId and b_doc.get('batchNumber') == item.batchNumber):
                        current_q = int(b_doc.get('quantity') or 0)
                        new_q = max(0, current_q - item.quantity)
                        b_doc['quantity'] = str(new_q)
                        
                        txs_docs.append({
                            '_id': str(uuid.uuid4()),
                            'transactionId': str(uuid.uuid4()),
                            'type': 'SALE',
                            'medicineId': item.medicineId,
                            'medicineName': item.medicineName,
                            'batchNumber': item.batchNumber,
                            'batchId': b_doc.get('_id', ''),
                            'quantityDelta': f'-{item.quantity}',
                            'stockBefore': str(current_q),
                            'stockAfter': str(new_q),
                            'unitCost': b_doc.get('sellingPrice', '0'),
                            'referenceNumber': sale.invoiceNumber,
                            'reason': 'Point of Sale Billing',
                            'performedByUserId': sale.cashierId,
                            'performedByUserName': sale.cashierName,
                            'timestamp': now_iso
                        })
                        break

            if sale.customerId:
                custs = self._data['tables'].get('customers', [])
                for c in custs:
                    if c.get('customerId') == sale.customerId or c.get('_id') == sale.customerId:
                        cur_purchases = parse_money(c.get('totalPurchases'))
                        c['totalPurchases'] = to_minor_units(cur_purchases + sale.grandTotal)
                        if sale.paymentMode == 'CREDIT':
                            cur_bal = parse_money(c.get('outstandingBalance'))
                            c['outstandingBalance'] = to_minor_units(cur_bal + (sale.grandTotal - sale.paidAmount))
                        break

            self._data['tables']['sales'].append(sale.to_dict())
            self.save()
            return sale

    # ==================== Customers ====================
    def get_customers(self, search: str = '') -> List[Customer]:
        self.load()
        with self._lock:
            docs = self._data['tables'].get('customers', [])
            search_lower = search.strip().lower()
            results = []
            for doc in docs:
                c = Customer.from_dict(doc)
                if search_lower:
                    if (search_lower not in c.name.lower() and 
                        search_lower not in c.mobile.lower() and 
                        search_lower not in c.customerId.lower()):
                        continue
                results.append(c)
            return sorted(results, key=lambda x: x.name)

    def get_customer(self, cust_id: str) -> Optional[Customer]:
        self.load()
        with self._lock:
            for doc in self._data['tables'].get('customers', []):
                if doc.get('customerId') == cust_id or doc.get('_id') == cust_id or doc.get('id') == cust_id or doc.get('name', '').lower() == str(cust_id).lower():
                    return Customer.from_dict(doc)
            return None


    def save_customer(self, customer: Customer) -> Customer:
        with self._lock:
            if not customer.customerId:
                seq = self.get_next_sequence('customer_id')
                customer.customerId = f'CUST{seq:06d}'
            if not customer.id:
                customer.id = str(uuid.uuid4())
            now_iso = get_iso_now()
            if not customer.createdAt:
                customer.createdAt = now_iso
            customer.updatedAt = now_iso

            docs = self._data['tables'].get('customers', [])
            found = False
            for i, doc in enumerate(docs):
                if doc.get('customerId') == customer.customerId or doc.get('_id') == customer.id:
                    docs[i] = customer.to_dict()
                    found = True
                    break
            if not found:
                docs.append(customer.to_dict())
            self.save()
            return customer

    def delete_customer(self, cust_id: str) -> bool:
        with self._lock:
            docs = self._data['tables'].get('customers', [])
            init_len = len(docs)
            self._data['tables']['customers'] = [d for d in docs if d.get('customerId') != cust_id and d.get('_id') != cust_id]
            if len(self._data['tables']['customers']) < init_len:
                self.save()
                return True
            return False

    # ==================== Doctors ====================
    def get_next_doctor_id(self) -> str:
        self.load()
        with self._lock:
            existing_ids = set()
            for doc in self._data['tables'].get('doctors', []):
                doc_id_val = str(doc.get('doctorId', '')).strip().upper()
                if doc_id_val.startswith('DOC-'):
                    try:
                        existing_ids.add(int(doc_id_val.split('-')[1]))
                    except (ValueError, IndexError):
                        pass
                elif doc_id_val.startswith('DOC'):
                    try:
                        existing_ids.add(int(doc_id_val.replace('DOC', '')))
                    except ValueError:
                        pass
            seqs = self._data.setdefault('sequences', {})
            current = seqs.get('doctor_id', 0)
            while True:
                current += 1
                if current not in existing_ids:
                    break
            return f"DOC-{current:04d}"

    def check_doctor_registration_exists(self, reg_no: str, exclude_id: str = '') -> bool:
        if not reg_no or not reg_no.strip():
            return False
        self.load()
        with self._lock:
            target = reg_no.strip().lower()
            ex = str(exclude_id).strip().lower()
            for doc in self._data['tables'].get('doctors', []):
                d_id = str(doc.get('id') or doc.get('_id') or '').strip().lower()
                doc_num = str(doc.get('doctorId') or '').strip().lower()
                if ex and (d_id == ex or doc_num == ex):
                    continue
                reg = str(doc.get('registrationNumber', '')).strip().lower()
                if reg and reg == target:
                    return True
            return False

    def get_doctors(self, search: str = '', department: str = '', status: str = '') -> List[Doctor]:
        self.load()
        with self._lock:
            docs = self._data['tables'].get('doctors', [])
            search_lower = search.strip().lower()
            dept_lower = department.strip().lower()
            status_lower = status.strip().lower()
            results = []
            for doc in docs:
                d = Doctor.from_dict(doc)
                if status_lower and status_lower != 'all':
                    curr_status = (d.availabilityStatus or d.status or '').strip().lower()
                    if curr_status != status_lower:
                        continue
                if dept_lower and dept_lower != 'all':
                    curr_dept = (d.department or '').strip().lower()
                    if dept_lower not in curr_dept:
                        continue
                if search_lower:
                    match_name = search_lower in (d.name or '').lower()
                    match_spec = search_lower in (d.specialization or '').lower()
                    match_id = search_lower in (d.doctorId or '').lower()
                    match_reg = search_lower in (d.registrationNumber or '').lower()
                    match_phone = search_lower in (d.mobile or d.phone or '').lower()
                    match_dept = search_lower in (d.department or '').lower()
                    match_clinic = search_lower in (d.clinicHospitalName or d.clinicName or '').lower()
                    if not (match_name or match_spec or match_id or match_reg or match_phone or match_dept or match_clinic):
                        continue
                results.append(d)
            return sorted(results, key=lambda x: x.name)

    def get_doctor(self, doc_id: str) -> Optional[Doctor]:
        self.load()
        with self._lock:
            for doc in self._data['tables'].get('doctors', []):
                if doc.get('doctorId') == doc_id or doc.get('_id') == doc_id or doc.get('id') == doc_id:
                    return Doctor.from_dict(doc)
            return None

    def get_full_doctor(self, doc_id: str) -> Optional[Dict[str, Any]]:
        self.load()
        with self._lock:
            doctor = None
            for doc in self._data['tables'].get('doctors', []):
                if doc.get('doctorId') == doc_id or doc.get('_id') == doc_id or doc.get('id') == doc_id:
                    doctor = Doctor.from_dict(doc)
                    break
            if not doctor:
                return None

            p_id = doctor.doctorId or doctor.id
            uid = doctor.id or doctor.doctorId

            # Fetch normalized relational records
            quals = [
                q for q in self._data['tables'].get('doctor_qualifications', [])
                if q.get('doctor_id') in (p_id, uid)
            ]
            specs = [
                s for s in self._data['tables'].get('doctor_specializations', [])
                if s.get('doctor_id') in (p_id, uid)
            ]
            schedules = [
                sc for sc in self._data['tables'].get('doctor_schedules', [])
                if sc.get('doctor_id') in (p_id, uid)
            ]
            fees = None
            for f in self._data['tables'].get('doctor_fees', []):
                if f.get('doctor_id') in (p_id, uid):
                    fees = f
                    break
            docs = [
                d for d in self._data['tables'].get('doctor_documents', [])
                if d.get('doctor_id') in (p_id, uid)
            ]
            account = None
            for acc in self._data['tables'].get('doctor_accounts', []):
                if acc.get('doctor_id') in (p_id, uid):
                    # sanitize password hash before returning
                    safe_acc = {
                        'id': acc.get('id'),
                        'doctor_id': acc.get('doctor_id'),
                        'username': acc.get('username'),
                        'role': acc.get('role', 'Doctor'),
                        'accountStatus': acc.get('accountStatus', 'Active'),
                        'lastLogin': acc.get('lastLogin', '')
                    }
                    account = safe_acc
                    break

            result = doctor.to_dict()
            result['qualifications'] = quals
            result['specializations'] = specs
            result['schedules'] = schedules
            result['fees'] = fees or DoctorFee(doctor_id=p_id).to_dict()
            result['documents'] = docs
            result['account'] = account
            return result

    def save_full_doctor(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        self.load()
        with self._lock:
            doc_id = payload.get('id') or payload.get('_id') or ''
            doctor_id_code = payload.get('doctorId') or ''

            # Check duplicate registration number if provided
            reg_no = payload.get('registrationNumber', '').strip()
            if reg_no:
                if self.check_doctor_registration_exists(reg_no, exclude_id=doc_id or doctor_id_code):
                    raise ValueError(f"Medical Registration Number '{reg_no}' is already registered with another doctor.")

            # Auto-generate Doctor ID in DOC-0001 format if missing
            if not doctor_id_code:
                seq = self.get_next_sequence('doctor_id')
                doctor_id_code = f"DOC-{seq:04d}"

            if not doc_id:
                doc_id = str(uuid.uuid4())

            now_iso = get_iso_now()

            # 1. Update / Insert Doctor main entity
            payload['id'] = doc_id
            payload['_id'] = doc_id
            payload['doctorId'] = doctor_id_code
            doctor = Doctor.from_dict(payload)
            if not doctor.createdAt:
                doctor.createdAt = now_iso
            doctor.updatedAt = now_iso

            doctors_table = self._data['tables'].setdefault('doctors', [])
            found = False
            for i, d in enumerate(doctors_table):
                if d.get('doctorId') == doctor.doctorId or d.get('_id') == doctor.id or d.get('id') == doctor.id:
                    doctors_table[i] = doctor.to_dict()
                    found = True
                    break
            if not found:
                doctors_table.append(doctor.to_dict())

            p_id = doctor.doctorId

            # 2. Doctor Qualifications (Normalized table: doctor_qualifications)
            quals_table = self._data['tables'].setdefault('doctor_qualifications', [])
            self._data['tables']['doctor_qualifications'] = [
                q for q in quals_table if q.get('doctor_id') not in (p_id, doc_id)
            ]
            saved_quals = []
            for q_data in payload.get('qualifications', []):
                if isinstance(q_data, str) and q_data.strip():
                    q_data = {'degree': q_data.strip(), 'institution': '', 'year': ''}
                if isinstance(q_data, dict) and q_data.get('degree', '').strip():
                    q_obj = DoctorQualification(
                        id=q_data.get('id') or str(uuid.uuid4()),
                        doctor_id=p_id,
                        degree=q_data.get('degree', '').strip(),
                        institution=q_data.get('institution', '').strip(),
                        year=str(q_data.get('year', '')).strip(),
                        remarks=q_data.get('remarks', '').strip()
                    )
                    self._data['tables']['doctor_qualifications'].append(q_obj.to_dict())
                    saved_quals.append(q_obj.to_dict())

            # 3. Doctor Specializations (Normalized table: doctor_specializations)
            specs_table = self._data['tables'].setdefault('doctor_specializations', [])
            self._data['tables']['doctor_specializations'] = [
                s for s in specs_table if s.get('doctor_id') not in (p_id, doc_id)
            ]
            saved_specs = []
            specs_list = payload.get('specializations', [])
            if not specs_list and doctor.specialization:
                specs_list = [{'specialization': doctor.specialization, 'subSpecialization': doctor.subSpecialization, 'isPrimary': True}]
            for s_data in specs_list:
                if isinstance(s_data, str) and s_data.strip():
                    s_data = {'specialization': s_data.strip()}
                if isinstance(s_data, dict) and s_data.get('specialization', '').strip():
                    s_obj = DoctorSpecialization(
                        id=s_data.get('id') or str(uuid.uuid4()),
                        doctor_id=p_id,
                        specialization=s_data.get('specialization', '').strip(),
                        subSpecialization=s_data.get('subSpecialization', '').strip(),
                        isPrimary=bool(s_data.get('isPrimary', True))
                    )
                    self._data['tables']['doctor_specializations'].append(s_obj.to_dict())
                    saved_specs.append(s_obj.to_dict())

            # 4. Doctor Schedules (Normalized table: doctor_schedules)
            scheds_table = self._data['tables'].setdefault('doctor_schedules', [])
            self._data['tables']['doctor_schedules'] = [
                sc for sc in scheds_table if sc.get('doctor_id') not in (p_id, doc_id)
            ]
            saved_schedules = []
            schedules_list = payload.get('schedules', [])
            if not schedules_list:
                # Default 7 days
                days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
                for day in days:
                    sc_obj = DoctorSchedule(
                        id=str(uuid.uuid4()),
                        doctor_id=p_id,
                        day=day,
                        enabled=(day != 'Sunday'),
                        morningStart='09:00',
                        morningEnd='13:00',
                        eveningStart='17:00',
                        eveningEnd='21:00',
                        breakStart='13:00',
                        breakEnd='17:00',
                        maxCapacity=30
                    )
                    self._data['tables']['doctor_schedules'].append(sc_obj.to_dict())
                    saved_schedules.append(sc_obj.to_dict())
            else:
                for sc_data in schedules_list:
                    if isinstance(sc_data, dict) and sc_data.get('day'):
                        sc_obj = DoctorSchedule(
                            id=sc_data.get('id') or str(uuid.uuid4()),
                            doctor_id=p_id,
                            day=sc_data.get('day'),
                            enabled=bool(sc_data.get('enabled', True)),
                            morningStart=sc_data.get('morningStart', '09:00'),
                            morningEnd=sc_data.get('morningEnd', '13:00'),
                            eveningStart=sc_data.get('eveningStart', '17:00'),
                            eveningEnd=sc_data.get('eveningEnd', '21:00'),
                            breakStart=sc_data.get('breakStart', '13:00'),
                            breakEnd=sc_data.get('breakEnd', '17:00'),
                            maxCapacity=int(sc_data.get('maxCapacity') or 30)
                        )
                        self._data['tables']['doctor_schedules'].append(sc_obj.to_dict())
                        saved_schedules.append(sc_obj.to_dict())

            # 5. Doctor Fees (Normalized table: doctor_fees)
            fees_table = self._data['tables'].setdefault('doctor_fees', [])
            self._data['tables']['doctor_fees'] = [
                f for f in fees_table if f.get('doctor_id') not in (p_id, doc_id)
            ]
            fees_data = payload.get('fees') or {}
            fee_obj = DoctorFee(
                id=fees_data.get('id') or str(uuid.uuid4()),
                doctor_id=p_id,
                generalFee=float(fees_data.get('generalFee') or payload.get('generalFee') or 500.0),
                followUpFee=float(fees_data.get('followUpFee') or payload.get('followUpFee') or 300.0),
                emergencyFee=float(fees_data.get('emergencyFee') or payload.get('emergencyFee') or 1000.0),
                videoFee=float(fees_data.get('videoFee') or payload.get('videoFee') or 600.0),
                durationMinutes=int(fees_data.get('durationMinutes') or payload.get('durationMinutes') or 15),
                followUpValidityDays=int(fees_data.get('followUpValidityDays') or payload.get('followUpValidityDays') or 7),
                gstApplicable=bool(fees_data.get('gstApplicable', payload.get('gstApplicable', False))),
                gstPercent=float(fees_data.get('gstPercent') or payload.get('gstPercent') or 0.0)
            )
            self._data['tables']['doctor_fees'].append(fee_obj.to_dict())

            # 6. Doctor Documents (Normalized table: doctor_documents)
            docs_table = self._data['tables'].setdefault('doctor_documents', [])
            self._data['tables']['doctor_documents'] = [
                d for d in docs_table if d.get('doctor_id') not in (p_id, doc_id)
            ]
            saved_docs = []
            for doc_item in payload.get('documents', []):
                if isinstance(doc_item, dict) and (doc_item.get('fileName') or doc_item.get('fileData')):
                    doc_obj = DoctorDocument(
                        id=doc_item.get('id') or str(uuid.uuid4()),
                        doctor_id=p_id,
                        docType=doc_item.get('docType', 'OTHER'),
                        fileName=doc_item.get('fileName', ''),
                        fileSize=int(doc_item.get('fileSize') or 0),
                        fileData=doc_item.get('fileData', ''),
                        uploadedAt=doc_item.get('uploadedAt') or now_iso
                    )
                    self._data['tables']['doctor_documents'].append(doc_obj.to_dict())
                    saved_docs.append(doc_obj.to_dict())

            # 7. Doctor Account (Normalized table: doctor_accounts)
            account_data = payload.get('account') or {}
            saved_acc = None
            if account_data.get('username') or account_data.get('password'):
                accs_table = self._data['tables'].setdefault('doctor_accounts', [])
                existing_acc = next((a for a in accs_table if a.get('doctor_id') in (p_id, doc_id)), None)
                salt = (existing_acc.get('salt') if existing_acc else '') or os.urandom(16).hex()
                pwd = account_data.get('password', '').strip()
                if pwd:
                    # Secure PBKDF2 HMAC SHA-256
                    pwd_hash = hashlib.pbkdf2_hmac('sha256', pwd.encode('utf-8'), salt.encode('utf-8'), 100000).hex()
                else:
                    pwd_hash = existing_acc.get('passwordHash', '') if existing_acc else ''

                self._data['tables']['doctor_accounts'] = [
                    a for a in accs_table if a.get('doctor_id') not in (p_id, doc_id)
                ]
                acc_obj = DoctorAccount(
                    id=(existing_acc.get('id') if existing_acc else None) or str(uuid.uuid4()),
                    doctor_id=p_id,
                    username=account_data.get('username', '').strip(),
                    passwordHash=pwd_hash,
                    salt=salt,
                    role=account_data.get('role', 'Doctor'),
                    accountStatus=account_data.get('accountStatus', 'Active'),
                    lastLogin=existing_acc.get('lastLogin', '') if existing_acc else ''
                )
                self._data['tables']['doctor_accounts'].append(acc_obj.to_dict(include_sensitive=True))
                saved_acc = acc_obj.to_dict(include_sensitive=False)

            # Audit log
            try:
                self.log_audit(
                    user_id='system',
                    username='admin',
                    action='DOCTOR_REGISTERED' if not found else 'DOCTOR_UPDATED',
                    entity='Doctor',
                    entity_id=p_id,
                    old_value='',
                    new_value=json.dumps({'name': doctor.name, 'doctorId': doctor.doctorId, 'specialization': doctor.specialization})
                )
            except Exception:
                pass

            self.save()

            result = doctor.to_dict()
            result['qualifications'] = saved_quals
            result['specializations'] = saved_specs
            result['schedules'] = saved_schedules
            result['fees'] = fee_obj.to_dict()
            result['documents'] = saved_docs
            result['account'] = saved_acc
            return result

    def save_doctor(self, doctor: Doctor) -> Doctor:
        with self._lock:
            if not doctor.doctorId:
                seq = self.get_next_sequence('doctor_id')
                doctor.doctorId = f'DOC-{seq:04d}'
            if not doctor.id:
                doctor.id = str(uuid.uuid4())
            now_iso = get_iso_now()
            if not doctor.createdAt:
                doctor.createdAt = now_iso
            doctor.updatedAt = now_iso

            docs = self._data['tables'].setdefault('doctors', [])
            found = False
            for i, doc in enumerate(docs):
                if doc.get('doctorId') == doctor.doctorId or doc.get('_id') == doctor.id or doc.get('id') == doctor.id:
                    docs[i] = doctor.to_dict()
                    found = True
                    break
            if not found:
                docs.append(doctor.to_dict())
            self.save()
            return doctor

    def delete_doctor(self, doc_id: str) -> bool:
        with self._lock:
            docs = self._data['tables'].get('doctors', [])
            init_len = len(docs)
            target_ids = {doc_id}
            for d in docs:
                if d.get('doctorId') == doc_id or d.get('_id') == doc_id or d.get('id') == doc_id:
                    if d.get('doctorId'): target_ids.add(d.get('doctorId'))
                    if d.get('_id'): target_ids.add(d.get('_id'))
                    if d.get('id'): target_ids.add(d.get('id'))

            self._data['tables']['doctors'] = [
                d for d in docs if d.get('doctorId') not in target_ids and d.get('_id') not in target_ids and d.get('id') not in target_ids
            ]
            if len(self._data['tables']['doctors']) < init_len:
                # Cascaded relational deletions across normalized tables
                for tbl in ('doctor_qualifications', 'doctor_specializations', 'doctor_schedules', 'doctor_fees', 'doctor_documents', 'doctor_accounts'):
                    if tbl in self._data['tables']:
                        self._data['tables'][tbl] = [
                            row for row in self._data['tables'][tbl] if row.get('doctor_id') not in target_ids
                        ]
                try:
                    self.log_audit(
                        user_id='system',
                        username='admin',
                        action='DOCTOR_DELETED',
                        entity='Doctor',
                        entity_id=doc_id,
                        old_value=doc_id,
                        new_value=''
                    )
                except Exception:
                    pass
                self.save()
                return True
            return False

    # ==================== Suppliers ====================
    def get_suppliers(self, search: str = '') -> List[Supplier]:
        self.load()
        with self._lock:
            docs = self._data['tables'].get('suppliers', [])
            search_lower = search.strip().lower()
            results = []
            for doc in docs:
                s = Supplier.from_dict(doc)
                if search_lower:
                    if (search_lower not in s.companyName.lower() and 
                        search_lower not in s.phone.lower() and 
                        search_lower not in s.supplierId.lower()):
                        continue
                results.append(s)
            return sorted(results, key=lambda x: x.companyName)

    def get_supplier(self, supp_id: str) -> Optional[Supplier]:
        self.load()
        with self._lock:
            for doc in self._data['tables'].get('suppliers', []):
                if doc.get('supplierId') == supp_id or doc.get('_id') == supp_id or doc.get('id') == supp_id or doc.get('companyName', '').lower() == str(supp_id).lower() or doc.get('name', '').lower() == str(supp_id).lower():
                    return Supplier.from_dict(doc)
            return None


    def save_supplier(self, supplier: Supplier) -> Supplier:
        with self._lock:
            if not supplier.supplierId:
                seq = self.get_next_sequence('supplier_id')
                supplier.supplierId = f'SUP{seq:06d}'
            if not supplier.id:
                supplier.id = str(uuid.uuid4())
            now_iso = get_iso_now()
            if not supplier.createdAt:
                supplier.createdAt = now_iso
            supplier.updatedAt = now_iso

            docs = self._data['tables'].get('suppliers', [])
            found = False
            for i, doc in enumerate(docs):
                if doc.get('supplierId') == supplier.supplierId or doc.get('_id') == supplier.id:
                    docs[i] = supplier.to_dict()
                    found = True
                    break
            if not found:
                docs.append(supplier.to_dict())
            self.save()
            return supplier

    # ==================== Inward Purchases ====================
    def get_purchases(self) -> List[Purchase]:
        self.load()
        with self._lock:
            docs = self._data['tables'].get('purchases', [])
            return [Purchase.from_dict(d) for d in docs]

    def save_purchase(self, purchase: Purchase) -> Purchase:
        with self._lock:
            if not purchase.id:
                purchase.id = str(uuid.uuid4())
            now_iso = get_iso_now()
            if not purchase.createdAt:
                purchase.createdAt = now_iso
            purchase.updatedAt = now_iso

            batches_docs = self._data['tables'].get('medicine_batches', [])
            for item in purchase.items:
                b_found = False
                for b_doc in batches_docs:
                    if b_doc.get('medicineId') == item.medicineId and b_doc.get('batchNumber') == item.batchNumber:
                        cur_q = int(b_doc.get('quantity') or 0)
                        b_doc['quantity'] = str(cur_q + item.quantity + item.freeQuantity)
                        b_doc['purchasePrice'] = to_minor_units(item.purchasePrice)
                        b_doc['mrp'] = to_minor_units(item.mrp)
                        b_doc['sellingPrice'] = to_minor_units(item.sellingPrice)
                        b_found = True
                        break
                if not b_found:
                    new_batch = MedicineBatch(
                        id=str(uuid.uuid4()),
                        medicineId=item.medicineId,
                        batchNumber=item.batchNumber,
                        expiryDate=item.expiryDate,
                        manufacturingDate=item.manufacturingDate,
                        purchasePrice=item.purchasePrice,
                        mrp=item.mrp,
                        sellingPrice=item.sellingPrice,
                        quantity=item.quantity + item.freeQuantity,
                        initialQuantity=item.quantity + item.freeQuantity,
                        supplierId=purchase.supplierId,
                        purchaseInvoiceNumber=purchase.purchaseInvoiceNumber,
                        createdAt=now_iso,
                        updatedAt=now_iso
                    )
                    batches_docs.append(new_batch.to_dict())

            if purchase.supplierId and purchase.outstandingAmount > 0:
                sups = self._data['tables'].get('suppliers', [])
                for s in sups:
                    if s.get('supplierId') == purchase.supplierId or s.get('_id') == purchase.supplierId:
                        cur_bal = parse_money(s.get('outstandingBalance'))
                        s['outstandingBalance'] = to_minor_units(cur_bal + purchase.outstandingAmount)
                        break

            self._data['tables'].get('purchases', []).append(purchase.to_dict())
            self.save()
            return purchase

    # ==================== Settings ====================
    def get_settings(self) -> Settings:
        self.load()
        with self._lock:
            sets = self._data['tables'].get('settings', [])
            if sets:
                return Settings.from_dict(sets[0])
            return Settings()

    def save_settings(self, settings: Settings) -> Settings:
        with self._lock:
            self._data['tables']['settings'] = [settings.to_dict()]
            self.save()
            return settings

    # ==================== Users & Authentication ====================
    def _ensure_user_indexes(self):
        users_raw = self._data.get('tables', {}).get('users', [])
        sig = (id(users_raw), len(users_raw))
        if getattr(self, '_user_index_sig', None) == sig:
            return
        by_uname = {}
        by_id = {}
        for u in users_raw:
            uname = (u.get('username') or '').strip().lower()
            uemail = (u.get('email') or '').strip().lower()
            uid = u.get('id') or u.get('_id')
            if uname:
                by_uname[uname] = u
            if uemail and uemail not in by_uname:
                by_uname[uemail] = u
            if uid:
                by_id[uid] = u
        self._users_by_username = by_uname
        self._users_by_id = by_id
        self._user_index_sig = sig

    def get_users(self) -> List[User]:
        self.load()
        with self._lock:
            return [User.from_dict(u) for u in self._data['tables'].get('users', [])]

    def get_user_by_username(self, username: str) -> Optional[User]:
        self.load()
        with self._lock:
            u_clean = username.strip().lower()
            if not u_clean:
                return None
            self._ensure_user_indexes()
            doc = self._users_by_username.get(u_clean)
            if doc:
                return User.from_dict(doc)
            return None

    def get_user_by_id(self, user_id: str) -> Optional[User]:
        self.load()
        with self._lock:
            if not user_id:
                return None
            self._ensure_user_indexes()
            doc = self._users_by_id.get(user_id)
            if doc:
                return User.from_dict(doc)
            return None

    def get_user_by_email(self, email: str) -> Optional[User]:
        self.load()
        with self._lock:
            e_clean = email.strip().lower()
            if not e_clean:
                return None
            for u in self._data['tables'].get('users', []):
                if u.get('email', '').strip().lower() == e_clean:
                    return User.from_dict(u)
            return None

    def save_user(self, user: User) -> User:
        with self._lock:
            if not user.id:
                user.id = str(uuid.uuid4())
            now_iso = get_iso_now()
            if not user.createdAt:
                user.createdAt = now_iso
            user.updatedAt = now_iso

            docs = self._data['tables'].setdefault('users', [])
            found = False
            for i, doc in enumerate(docs):
                doc_id = doc.get('id') or doc.get('_id')
                if (doc_id and doc_id == user.id) or (doc.get('username', '').strip().lower() == user.username.strip().lower()):
                    docs[i] = user.to_dict()
                    found = True
                    break
            if not found:
                docs.append(user.to_dict())
            self.save()
            return user

    # ==================== Audit Trail ====================
    def log_audit(self, user_id: str, username: str, action: str, entity: str, entity_id: str, old_value: str = '', new_value: str = ''):
        with self._lock:
            logs = self._data['tables'].get('audit_logs', [])
            logs.append({
                '_id': str(uuid.uuid4()),
                'userId': user_id,
                'username': username,
                'action': action,
                'entity': entity,
                'entityId': entity_id,
                'oldValue': old_value,
                'newValue': new_value,
                'terminalName': 'Python Desktop Client',
                'timestamp': get_iso_now()
            })
            self.save()

    def get_audit_logs(self, limit: int = 100) -> List[Dict[str, Any]]:
        self.load()
        with self._lock:
            logs = self._data['tables'].get('audit_logs', [])
            return list(reversed(logs[-limit:]))

    # ==================== Metadata & Presets ====================
    def get_metadata(self, key: str, default: Any = None) -> Any:
        self.load()
        with self._lock:
            meta = self._data.setdefault('metadata', {})
            return meta.get(key, default)

    def set_metadata(self, key: str, value: Any):
        with self._lock:
            meta = self._data.setdefault('metadata', {})
            meta[key] = value
            self.save()

    # ==================== Statutory Registers & Advanced Pharmacy Operations ====================
    def revert_sale(self, invoice_or_id: str, reason: str = 'Customer Return / Bill Cancelled', cashier_name: str = 'Admin') -> tuple[bool, str]:
        """
        1-Click Revert & Cancel Bill Engine.
        Restores batch quantities to inventory, marks invoice as REVERTED, and creates audit entries.
        """
        self.load()
        with self._lock:
            sales_docs = self._data['tables'].get('sales', [])
            target_sale_idx = -1
            target_sale = None

            for i, doc in enumerate(sales_docs):
                if doc.get('invoiceNumber', '').strip().lower() == invoice_or_id.strip().lower() or doc.get('_id') == invoice_or_id or doc.get('id') == invoice_or_id:
                    target_sale_idx = i
                    target_sale = Sale.from_dict(doc)
                    break

            if target_sale_idx == -1 or not target_sale:
                return False, f"Invoice '{invoice_or_id}' was not found in records."

            if target_sale.status == 'REVERTED':
                return False, f"Invoice #{target_sale.invoiceNumber} has already been reverted."

            now_iso = get_iso_now()
            batches_docs = self._data['tables'].setdefault('medicine_batches', [])
            txs_docs = self._data['tables'].setdefault('inventory_transactions', [])

            # Restore stock for each item in the invoice
            for item in target_sale.items:
                restored = False
                for b_doc in batches_docs:
                    if b_doc.get('_id') == item.batchId or (b_doc.get('medicineId') == item.medicineId and b_doc.get('batchNumber') == item.batchNumber):
                        current_q = int(b_doc.get('quantity') or 0)
                        new_q = current_q + item.quantity
                        b_doc['quantity'] = str(new_q)
                        b_doc['updatedAt'] = now_iso
                        restored = True

                        txs_docs.append({
                            '_id': str(uuid.uuid4()),
                            'transactionId': str(uuid.uuid4()),
                            'type': 'REVERT',
                            'medicineId': item.medicineId,
                            'medicineName': item.medicineName,
                            'batchNumber': item.batchNumber,
                            'batchId': b_doc.get('_id', ''),
                            'quantityDelta': f'+{item.quantity}',
                            'stockBefore': str(current_q),
                            'stockAfter': str(new_q),
                            'unitCost': b_doc.get('sellingPrice', '0'),
                            'referenceNumber': target_sale.invoiceNumber,
                            'reason': f"Revert Bill: {reason}",
                            'performedByUserId': target_sale.cashierId or 'admin',
                            'performedByUserName': cashier_name,
                            'timestamp': now_iso
                        })
                        break

                # If batch wasn't found (unlikely), create restored batch entry
                if not restored:
                    new_b_id = str(uuid.uuid4())
                    batches_docs.append({
                        '_id': new_b_id,
                        'id': new_b_id,
                        'medicineId': item.medicineId,
                        'batchNumber': item.batchNumber,
                        'barcode': '',
                        'expiryDate': item.expiryDate,
                        'manufacturingDate': '',
                        'purchasePrice': '0',
                        'mrp': to_minor_units(item.mrp),
                        'sellingPrice': to_minor_units(item.unitPrice),
                        'quantity': str(item.quantity),
                        'initialQuantity': str(item.quantity),
                        'supplierId': '',
                        'purchaseInvoiceNumber': f'REVERT-{target_sale.invoiceNumber}',
                        'status': 'ACTIVE',
                        'createdAt': now_iso,
                        'updatedAt': now_iso
                    })
                    txs_docs.append({
                        '_id': str(uuid.uuid4()),
                        'transactionId': str(uuid.uuid4()),
                        'type': 'REVERT',
                        'medicineId': item.medicineId,
                        'medicineName': item.medicineName,
                        'batchNumber': item.batchNumber,
                        'batchId': new_b_id,
                        'quantityDelta': f'+{item.quantity}',
                        'stockBefore': '0',
                        'stockAfter': str(item.quantity),
                        'unitCost': to_minor_units(item.unitPrice),
                        'referenceNumber': target_sale.invoiceNumber,
                        'reason': f"Revert Bill (New Batch Created): {reason}",
                        'performedByUserId': target_sale.cashierId or 'admin',
                        'performedByUserName': cashier_name,
                        'timestamp': now_iso
                    })

            # Update customer ledger if credit sale
            if target_sale.customerId:
                custs = self._data['tables'].get('customers', [])
                for c in custs:
                    if c.get('customerId') == target_sale.customerId or c.get('_id') == target_sale.customerId:
                        cur_purchases = parse_money(c.get('totalPurchases'))
                        c['totalPurchases'] = to_minor_units(max(0.0, cur_purchases - target_sale.grandTotal))
                        if target_sale.paymentMode == 'CREDIT':
                            cur_bal = parse_money(c.get('outstandingBalance'))
                            c['outstandingBalance'] = to_minor_units(max(0.0, cur_bal - (target_sale.grandTotal - target_sale.paidAmount)))
                        break

            # Mark sale as REVERTED
            target_sale.status = 'REVERTED'
            target_sale.revertReason = reason
            target_sale.revertedAt = now_iso
            target_sale.updatedAt = now_iso
            sales_docs[target_sale_idx] = target_sale.to_dict()

            self.log_audit(
                user_id='admin',
                username=cashier_name,
                action='REVERT_SALE',
                entity='Sale',
                entity_id=target_sale.invoiceNumber,
                old_value='COMPLETED',
                new_value=f'REVERTED: {reason}'
            )

            self.save()
            return True, f"Invoice #{target_sale.invoiceNumber} successfully reverted. Stock has been returned to inventory."

    def get_medicine_history(self, med_id: str) -> List[Dict[str, Any]]:
        """
        Returns complete chronological audit and transaction timeline for a medicine:
        - Inward purchases
        - Outward sales
        - Reverts / Returns
        - Inventory adjustments
        """
        self.load()
        with self._lock:
            # Find medicine info
            med = self.get_medicine(med_id)
            if not med:
                # Try finding by name
                for m in self.get_medicines():
                    if m.id == med_id or m.medicineId == med_id or m.name.lower() == med_id.lower():
                        med = m
                        break
            if not med:
                return []

            target_ids = {med.id, med.medicineId}
            events = []

            # 1. Purchase Inward Records
            purchases = self._data['tables'].get('purchases', [])
            for p in purchases:
                for item in p.get('items', []):
                    if item.get('medicineId') in target_ids or item.get('medicineName', '').lower() == med.name.lower():
                        events.append({
                            'date': p.get('purchaseDate') or p.get('createdAt') or '',
                            'type': 'PURCHASE INWARD',
                            'typeBadge': 'PURCHASE',
                            'reference': p.get('invoiceNumber') or p.get('purchaseNumber') or 'PURCHASE',
                            'party': p.get('supplierName') or 'Supplier',
                            'batchNumber': item.get('batchNumber') or '',
                            'expiry': item.get('expiryDate') or '',
                            'qtyChange': f"+{item.get('quantity', 0)}",
                            'qtyNum': int(item.get('quantity') or 0),
                            'rate': f"Rs. {parse_money(item.get('purchasePrice')):.2f}",
                            'reason': 'Stock Inwarding from Supplier'
                        })

            # 2. Sales & Reverts from Sales
            sales = self._data['tables'].get('sales', [])
            for s_doc in sales:
                s = Sale.from_dict(s_doc)
                for item in s.items:
                    if item.medicineId in target_ids or item.medicineName.lower() == med.name.lower():
                        if s.status == 'REVERTED':
                            # Sale + Revert event
                            events.append({
                                'date': s.saleDate or s.createdAt or '',
                                'type': 'SALE (REVERTED)',
                                'typeBadge': 'REVERT',
                                'reference': s.invoiceNumber,
                                'party': f"{s.customerName} (Dr. {s.doctorName})" if s.doctorName else s.customerName,
                                'batchNumber': item.batchNumber,
                                'expiry': item.expiryDate,
                                'qtyChange': f"0 (Returned)",
                                'qtyNum': 0,
                                'rate': f"Rs. {item.unitPrice:.2f}",
                                'reason': f"Cancelled / Reverted: {s.revertReason or 'Return'}"
                            })
                        else:
                            events.append({
                                'date': s.saleDate or s.createdAt or '',
                                'type': 'COUNTER SALE',
                                'typeBadge': 'SALE',
                                'reference': s.invoiceNumber,
                                'party': f"{s.customerName} (Dr. {s.doctorName})" if s.doctorName else s.customerName,
                                'batchNumber': item.batchNumber,
                                'expiry': item.expiryDate,
                                'qtyChange': f"-{item.quantity}",
                                'qtyNum': -item.quantity,
                                'rate': f"Rs. {item.unitPrice:.2f}",
                                'reason': 'Dispensed at POS'
                            })

            # 3. Inventory Transactions Table
            txs = self._data['tables'].get('inventory_transactions', [])
            for tx in txs:
                if tx.get('medicineId') in target_ids or tx.get('medicineName', '').lower() == med.name.lower():
                    tx_type = tx.get('type', 'ADJUSTMENT')
                    if tx_type not in ('SALE', 'PURCHASE'):  # Don't double count sales/purchases already extracted
                        events.append({
                            'date': tx.get('timestamp') or '',
                            'type': f"ADJUSTMENT ({tx_type})",
                            'typeBadge': 'ADJUSTMENT',
                            'reference': tx.get('referenceNumber') or 'STOCK-ADJ',
                            'party': tx.get('performedByUserName') or 'Store Admin',
                            'batchNumber': tx.get('batchNumber') or '',
                            'expiry': '',
                            'qtyChange': tx.get('quantityDelta', '0'),
                            'qtyNum': int(tx.get('quantityDelta', 0) if str(tx.get('quantityDelta', '')).lstrip('-+').isdigit() else 0),
                            'rate': f"Rs. {parse_money(tx.get('unitCost', '0')):.2f}",
                            'reason': tx.get('reason') or 'Stock Correction'
                        })

            # Sort descending by date
            events.sort(key=lambda x: x.get('date', ''), reverse=True)
            return events

    def get_schedule_h1_records(self, from_date: str = '', to_date: str = '') -> List[Dict[str, Any]]:
        """
        Schedule H1 Statutory Drug Register.
        Extracts all Schedule H1 antibiotic/TB/narcotic dispenses with statutory columns:
        Date, Patient Name & Address, Doctor Name & Reg No, Medicine Name, Batch No, Dispensed Qty.
        """
        self.load()
        with self._lock:
            # Map medicine schedule categories
            med_sched_map = {}
            for m in self._data['tables'].get('medicines', []):
                med_sched_map[m.get('medicineId', '')] = m.get('scheduleCategory', '')
                med_sched_map[m.get('_id', '')] = m.get('id', '')

            records = []
            for s_doc in self._data['tables'].get('sales', []):
                s = Sale.from_dict(s_doc)
                s_date = (s.saleDate or s.createdAt or '')[:10]
                if from_date and s_date < from_date:
                    continue
                if to_date and s_date > to_date:
                    continue

                for item in s.items:
                    sched = med_sched_map.get(item.medicineId, item.scheduleCategory or '')
                    is_h1 = item.isH1 or 'h1' in sched.lower() or 'h1' in item.medicineName.lower()
                    if is_h1:
                        records.append({
                            'date': s.saleDate or s.createdAt or '',
                            'invoiceNumber': s.invoiceNumber,
                            'patientName': s.customerName or 'Walk-in Patient',
                            'patientAddress': s.patientAddress or s.customerPhone or 'Local',
                            'patientPhone': s.customerPhone or s.patientPhone or '-',
                            'doctorName': s.doctorName or 'Consultant Physician',
                            'doctorRegNo': s.doctorRegNo or 'MCI-REG-VALID',
                            'medicineName': item.medicineName,
                            'genericName': item.genericName or '-',
                            'batchNumber': item.batchNumber,
                            'expiryDate': item.expiryDate,
                            'quantity': item.quantity,
                            'unit': item.unit or 'Strip',
                            'status': s.status,
                            'cashier': s.cashierName or 'Admin'
                        })

            records.sort(key=lambda x: x['date'], reverse=True)
            return records

    def get_nrx_records(self, from_date: str = '', to_date: str = '') -> List[Dict[str, Any]]:
        """
        NRx (Narcotics & Psychotropics) Statutory Register.
        Required by NDPS Act & FDA drug rules.
        """
        self.load()
        with self._lock:
            med_sched_map = {}
            for m in self._data['tables'].get('medicines', []):
                med_sched_map[m.get('medicineId', '')] = m.get('scheduleCategory', '')
                med_sched_map[m.get('_id', '')] = m.get('scheduleCategory', '')

            records = []
            for s_doc in self._data['tables'].get('sales', []):
                s = Sale.from_dict(s_doc)
                s_date = (s.saleDate or s.createdAt or '')[:10]
                if from_date and s_date < from_date:
                    continue
                if to_date and s_date > to_date:
                    continue

                for item in s.items:
                    sched = med_sched_map.get(item.medicineId, item.scheduleCategory or '')
                    is_nrx = item.isNRx or 'nrx' in sched.lower() or 'schedule x' in sched.lower() or 'nrx' in item.medicineName.lower()
                    if is_nrx:
                        records.append({
                            'date': s.saleDate or s.createdAt or '',
                            'invoiceNumber': s.invoiceNumber,
                            'patientName': s.customerName or 'Walk-in Patient',
                            'patientAddress': s.patientAddress or s.customerPhone or 'Local',
                            'patientPhone': s.customerPhone or s.patientPhone or '-',
                            'doctorName': s.doctorName or 'Attending Doctor',
                            'doctorRegNo': s.doctorRegNo or 'STATE-MC-REG',
                            'medicineName': item.medicineName,
                            'batchNumber': item.batchNumber,
                            'expiryDate': item.expiryDate,
                            'quantity': item.quantity,
                            'unit': item.unit or 'Unit',
                            'packSize': item.packSize or '10s',
                            'status': s.status,
                            'cashier': s.cashierName or 'Pharmacist'
                        })

            records.sort(key=lambda x: x['date'], reverse=True)
            return records

    def get_min_max_stock_records(self) -> List[Dict[str, Any]]:
        """
        Minimum & Maximum Stock Analysis and Reorder Alerts.
        Categorizes every product: Under Min (Critical Reorder), Optimal, Over Max (Overstocked).
        """
        meds = self.get_medicines()
        records = []
        for m in meds:
            cur_stock = m.totalStock
            min_s = m.minimumStock if m.minimumStock > 0 else 10
            max_s = m.maximumStock if m.maximumStock > 0 else 500

            if cur_stock < min_s:
                status = 'UNDER_MIN'
                status_text = 'LOW STOCK (< MIN)'
                deficit = min_s - cur_stock
                reorder_suggested = max(deficit, (max_s - cur_stock) // 2)
            elif cur_stock > max_s:
                status = 'OVER_MAX'
                status_text = 'OVERSTOCK (> MAX)'
                deficit = 0
                reorder_suggested = 0
            else:
                status = 'OPTIMAL'
                status_text = 'OPTIMAL STOCK'
                deficit = 0
                reorder_suggested = 0

            records.append({
                'medicineId': m.medicineId or m.id,
                'name': m.name,
                'genericName': m.genericName,
                'category': m.category,
                'unit': m.unit,
                'purchasePack': m.purchasePack,
                'volumeMl': m.volumeMl,
                'currentStock': cur_stock,
                'minStock': min_s,
                'maxStock': max_s,
                'deficit': deficit,
                'suggestedReorder': reorder_suggested,
                'status': status,
                'statusText': status_text,
                'scheduleCategory': m.scheduleCategory
            })

        # Priority sort: Under Min first (highest deficit), then Over Max, then Optimal
        priority_order = {'UNDER_MIN': 0, 'OVER_MAX': 1, 'OPTIMAL': 2}
        records.sort(key=lambda x: (priority_order.get(x['status'], 3), -x['deficit'], x['name']))
        return records

    def get_reverted_sales_records(self, from_date: str = '', to_date: str = '') -> List[Dict[str, Any]]:
        """
        Returns all reverted/cancelled invoices for statutory compliance.
        """
        self.load()
        with self._lock:
            sales = self._data['tables'].get('sales', [])
            records = []
            for s_doc in sales:
                s = Sale.from_dict(s_doc)
                if s.status != 'REVERTED':
                    continue
                s_date = (s.revertedAt or s.saleDate or s.createdAt or '')[:10]
                if from_date and s_date < from_date:
                    continue
                if to_date and s_date > to_date:
                    continue

                items_summary = ', '.join([f"{i.medicineName} (x{i.quantity})" for i in s.items[:4]])
                if len(s.items) > 4:
                    items_summary += f" +{len(s.items)-4} more"

                records.append({
                    'invoiceNumber': s.invoiceNumber,
                    'originalDate': s.saleDate[:10] if s.saleDate else '-',
                    'revertedDate': s.revertedAt[:19].replace('T', ' ') if s.revertedAt else '-',
                    'customerName': s.customerName,
                    'doctorName': s.doctorName or '-',
                    'itemsCount': len(s.items),
                    'itemsSummary': items_summary,
                    'grandTotal': s.grandTotal,
                    'status': 'REVERTED',
                    'revertReason': s.revertReason or 'Customer Return',
                    'cashier': s.cashierName
                })

            records.sort(key=lambda x: x['revertedDate'], reverse=True)
            return records


