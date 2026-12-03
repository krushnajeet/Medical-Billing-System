# Auto-generated models for Aarogyam Medical Billing
from dataclasses import dataclass, field
from typing import List, Optional, Dict, Any
from datetime import datetime, timezone

def parse_money(val: Any) -> float:
    if val is None:
        return 0.0
    val_str = str(val).strip()
    if not val_str:
        return 0.0
    try:
        if '.' in val_str:
            return float(val_str)
        return float(val_str) / 100.0
    except ValueError:
        return 0.0

def to_minor_units(val: float) -> str:
    return str(int(round(val * 100.0)))

def get_iso_now() -> str:
    return datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')

@dataclass
class Medicine:
    id: str = ''
    medicineId: str = ''
    name: str = ''
    genericName: str = ''
    brandName: str = ''
    category: str = 'Tablet'
    manufacturer: str = ''
    barcode: str = ''
    hsnCode: str = '3004'
    packSize: str = '10s'
    purchasePack: str = '1 Box'
    unit: str = 'Strip'
    volumeMl: float = 0.0
    gstRate: float = 12.0
    minimumStock: int = 10
    maximumStock: int = 500
    prescriptionRequired: bool = False
    scheduleCategory: str = 'OTC'
    storageLocation: str = ''
    medicineType: str = 'Tablet'
    composition: str = ''
    strength: str = ''
    description: str = ''
    rack: str = ''
    shelfNumber: str = ''
    supplierName: str = ''
    supplierId: str = ''
    status: str = 'ACTIVE'
    createdAt: str = ''
    updatedAt: str = ''
    totalStock: int = 0
    customFields: Dict[str, Any] = field(default_factory=dict)

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> 'Medicine':
        return cls(
            id=data.get('_id') or data.get('id') or '',
            medicineId=data.get('medicineId') or data.get('id') or '',
            name=data.get('name') or '',
            genericName=data.get('genericName') or '',
            brandName=data.get('brandName') or '',
            category=data.get('category') or 'Tablet',
            manufacturer=data.get('manufacturer') or '',
            barcode=data.get('barcode') or '',
            hsnCode=data.get('hsnCode') or '3004',
            packSize=data.get('packSize') or '10s',
            purchasePack=data.get('purchasePack') or '1 Box',
            unit=data.get('unit') or 'Strip',
            volumeMl=float(data.get('volumeMl') or 0.0),
            gstRate=float(data.get('gstRate') or 12.0),
            minimumStock=int(data.get('minimumStock') or 10),
            maximumStock=int(data.get('maximumStock') or 500),
            prescriptionRequired=str(data.get('prescriptionRequired')).lower() in ['true', '1'],
            scheduleCategory=data.get('scheduleCategory') or 'OTC',
            storageLocation=data.get('storageLocation') or data.get('rack') or '',
            medicineType=data.get('medicineType') or data.get('type') or data.get('category') or 'Tablet',
            composition=data.get('composition') or '',
            strength=data.get('strength') or '',
            description=data.get('description') or '',
            rack=data.get('rack') or data.get('storageLocation') or '',
            shelfNumber=data.get('shelfNumber') or '',
            supplierName=data.get('supplierName') or '',
            supplierId=data.get('supplierId') or '',
            status=data.get('status') or 'ACTIVE',
            createdAt=data.get('createdAt') or '',
            updatedAt=data.get('updatedAt') or '',
            totalStock=int(data.get('totalStock') or 0),
            customFields=dict(data.get('customFields') or data.get('custom_fields') or {})
        )

    def to_dict(self) -> Dict[str, Any]:
        return {
            '_id': self.id or self.medicineId,
            'medicineId': self.medicineId,
            'name': self.name,
            'genericName': self.genericName,
            'brandName': self.brandName,
            'category': self.category,
            'manufacturer': self.manufacturer,
            'barcode': self.barcode,
            'hsnCode': self.hsnCode,
            'packSize': self.packSize,
            'purchasePack': self.purchasePack,
            'unit': self.unit,
            'volumeMl': f'{self.volumeMl:.1f}',
            'gstRate': f'{self.gstRate:.2f}',
            'minimumStock': str(self.minimumStock),
            'maximumStock': str(self.maximumStock),
            'prescriptionRequired': 'true' if self.prescriptionRequired else 'false',
            'scheduleCategory': self.scheduleCategory,
            'storageLocation': self.storageLocation or self.rack,
            'medicineType': self.medicineType,
            'composition': self.composition,
            'strength': self.strength,
            'description': self.description,
            'rack': self.rack or self.storageLocation,
            'shelfNumber': self.shelfNumber,
            'supplierName': self.supplierName,
            'supplierId': self.supplierId,
            'status': self.status,
            'createdAt': self.createdAt,
            'updatedAt': self.updatedAt,
            'customFields': getattr(self, 'customFields', {}) or {},
            'custom_fields': getattr(self, 'customFields', {}) or {}
        }

@dataclass
class MedicineBatch:
    id: str = ''
    medicineId: str = ''
    batchNumber: str = ''
    barcode: str = ''
    expiryDate: str = ''
    manufacturingDate: str = ''
    purchasePrice: float = 0.0
    mrp: float = 0.0
    sellingPrice: float = 0.0
    quantity: int = 0
    initialQuantity: int = 0
    supplierId: str = ''
    purchaseInvoiceNumber: str = ''
    status: str = 'ACTIVE'
    createdAt: str = ''
    updatedAt: str = ''

    @property
    def is_expired(self) -> bool:
        if not self.expiryDate:
            return False
        try:
            exp_date_str = self.expiryDate.split('T')[0]
            exp = datetime.strptime(exp_date_str, '%Y-%m-%d')
            return exp < datetime.now()
        except Exception:
            return False

    def days_until_expiry(self) -> int:
        if not self.expiryDate:
            return 9999
        try:
            exp_date_str = self.expiryDate.split('T')[0]
            exp = datetime.strptime(exp_date_str, '%Y-%m-%d')
            return (exp - datetime.now()).days
        except Exception:
            return 9999

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> 'MedicineBatch':
        return cls(
            id=data.get('_id') or data.get('id') or '',
            medicineId=data.get('medicineId') or '',
            batchNumber=data.get('batchNumber') or '',
            barcode=data.get('barcode') or '',
            expiryDate=data.get('expiryDate') or '',
            manufacturingDate=data.get('manufacturingDate') or '',
            purchasePrice=parse_money(data.get('purchasePrice')),
            mrp=parse_money(data.get('mrp')),
            sellingPrice=parse_money(data.get('sellingPrice')),
            quantity=int(data.get('quantity') or 0),
            initialQuantity=int(data.get('initialQuantity') or 0),
            supplierId=data.get('supplierId') or '',
            purchaseInvoiceNumber=data.get('purchaseInvoiceNumber') or '',
            status=data.get('status') or 'ACTIVE',
            createdAt=data.get('createdAt') or '',
            updatedAt=data.get('updatedAt') or ''
        )

    def to_dict(self) -> Dict[str, Any]:
        return {
            '_id': self.id,
            'medicineId': self.medicineId,
            'batchNumber': self.batchNumber,
            'barcode': self.barcode,
            'expiryDate': self.expiryDate,
            'manufacturingDate': self.manufacturingDate,
            'purchasePrice': to_minor_units(self.purchasePrice),
            'mrp': to_minor_units(self.mrp),
            'sellingPrice': to_minor_units(self.sellingPrice),
            'quantity': str(self.quantity),
            'initialQuantity': str(self.initialQuantity),
            'supplierId': self.supplierId,
            'purchaseInvoiceNumber': self.purchaseInvoiceNumber,
            'status': self.status,
            'createdAt': self.createdAt,
            'updatedAt': self.updatedAt
        }

@dataclass
class SaleItem:
    medicineId: str = ''
    medicineName: str = ''
    genericName: str = ''
    batchNumber: str = ''
    batchId: str = ''
    expiryDate: str = ''
    quantity: int = 1
    unitPrice: float = 0.0
    mrp: float = 0.0
    discountPercent: float = 0.0
    discountAmount: float = 0.0
    gstRate: float = 12.0
    cgstAmount: float = 0.0
    sgstAmount: float = 0.0
    igstAmount: float = 0.0
    totalAmount: float = 0.0
    packSize: str = '10s'
    unit: str = 'Strip'
    volumeMl: float = 0.0
    scheduleCategory: str = 'OTC'
    isH1: bool = False
    isNRx: bool = False

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> 'SaleItem':
        sched = data.get('scheduleCategory') or 'OTC'
        is_h1 = data.get('isH1') is True or str(data.get('isH1')).lower() in ['true', '1'] or 'h1' in sched.lower()
        is_nrx = data.get('isNRx') is True or str(data.get('isNRx')).lower() in ['true', '1'] or 'nrx' in sched.lower()
        return cls(
            medicineId=data.get('medicineId') or '',
            medicineName=data.get('medicineName') or '',
            genericName=data.get('genericName') or '',
            batchNumber=data.get('batchNumber') or '',
            batchId=data.get('batchId') or '',
            expiryDate=data.get('expiryDate') or '',
            quantity=int(data.get('quantity') or 1),
            unitPrice=parse_money(data.get('unitPrice') or data.get('sellingPrice')),
            mrp=parse_money(data.get('mrp')),
            discountPercent=float(data.get('discountPercent') or 0.0),
            discountAmount=parse_money(data.get('discountAmount')),
            gstRate=float(data.get('gstRate') or 12.0),
            cgstAmount=parse_money(data.get('cgstAmount')),
            sgstAmount=parse_money(data.get('sgstAmount')),
            igstAmount=parse_money(data.get('igstAmount')),
            totalAmount=parse_money(data.get('totalAmount')),
            packSize=data.get('packSize') or '10s',
            unit=data.get('unit') or 'Strip',
            volumeMl=float(data.get('volumeMl') or 0.0),
            scheduleCategory=sched,
            isH1=is_h1,
            isNRx=is_nrx
        )

    def to_dict(self) -> Dict[str, Any]:
        return {
            'medicineId': self.medicineId,
            'medicineName': self.medicineName,
            'genericName': self.genericName,
            'batchNumber': self.batchNumber,
            'batchId': self.batchId,
            'expiryDate': self.expiryDate,
            'quantity': self.quantity,
            'unitPrice': self.unitPrice,
            'mrp': self.mrp,
            'discountPercent': self.discountPercent,
            'discountAmount': self.discountAmount,
            'gstRate': self.gstRate,
            'cgstAmount': self.cgstAmount,
            'sgstAmount': self.sgstAmount,
            'igstAmount': self.igstAmount,
            'totalAmount': self.totalAmount,
            'packSize': self.packSize,
            'unit': self.unit,
            'volumeMl': f'{self.volumeMl:.1f}',
            'scheduleCategory': self.scheduleCategory,
            'isH1': self.isH1,
            'isNRx': self.isNRx
        }

@dataclass
class Sale:
    id: str = ''
    invoiceNumber: str = ''
    saleDate: str = ''
    customerId: str = ''
    patientId: str = ''
    customerName: str = 'Walk-in Customer'
    customerPhone: str = ''
    patientType: str = 'WALK_IN'  # 'REGISTERED', 'WALK_IN', 'UNREGISTERED'
    patientGender: str = ''
    patientAge: int = 0
    patientAddress: str = ''
    patientPhone: str = ''
    doctorName: str = ''
    doctorRegNo: str = ''
    prescriptionRef: str = ''
    pharmacistName: str = ''
    branchName: str = 'Main Counter'
    isCounterCustomer: bool = True
    hasH1Drugs: bool = False
    hasNRxDrugs: bool = False
    paymentMode: str = 'CASH'  # CASH, CARD, UPI, BANK_TRANSFER, CREDIT, SPLIT
    paymentStatus: str = 'PAID'  # PAID, PARTIAL, UNPAID
    subtotal: float = 0.0
    itemDiscountTotal: float = 0.0
    billDiscountPercent: float = 0.0
    billDiscountAmount: float = 0.0
    totalDiscount: float = 0.0
    taxableAmount: float = 0.0
    cgstAmount: float = 0.0
    sgstAmount: float = 0.0
    igstAmount: float = 0.0
    totalTax: float = 0.0
    roundOff: float = 0.0
    grandTotal: float = 0.0
    paidAmount: float = 0.0
    changeReturned: float = 0.0
    outstandingAmount: float = 0.0
    payments: List[Dict[str, Any]] = field(default_factory=list)
    cashierId: str = 'admin'
    cashierName: str = 'Admin'
    notes: str = ''
    status: str = 'COMPLETED'  # COMPLETED, CANCELLED
    pdfPath: str = ''
    revertReason: str = ''
    revertedAt: str = ''
    cancelledReason: str = ''
    cancelledAt: str = ''
    cancelledBy: str = ''
    items: List[SaleItem] = field(default_factory=list)
    createdAt: str = ''
    updatedAt: str = ''

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> 'Sale':
        items_raw = data.get('items')
        items = []
        if isinstance(items_raw, list):
            items = [SaleItem.from_dict(i) for i in items_raw]
        elif 'itemsSerialized' in data and data['itemsSerialized']:
            for row in data['itemsSerialized'].split('||'):
                parts = row.split('^')
                if len(parts) >= 11:
                    try:
                        items.append(SaleItem(
                            medicineId=parts[0],
                            medicineName=parts[1],
                            genericName=parts[2],
                            batchNumber=parts[3],
                            batchId=parts[4],
                            expiryDate=parts[5],
                            quantity=int(parts[8]),
                            mrp=parse_money(parts[9]),
                            unitPrice=parse_money(parts[10]),
                            totalAmount=parse_money(parts[18]) if len(parts) > 18 else (int(parts[8]) * parse_money(parts[10]))
                        ))
                    except Exception:
                        pass

        has_h1 = data.get('hasH1Drugs') is True or any(i.isH1 for i in items)
        has_nrx = data.get('hasNRxDrugs') is True or any(i.isNRx for i in items)

        cid = data.get('customerId') or ''
        pid = data.get('patientId') or cid
        ptype = data.get('patientType') or ('REGISTERED' if cid else 'WALK_IN')
        grand_total = parse_money(data.get('grandTotal'))
        paid_val = parse_money(data.get('paidAmount'))
        outstanding_val = parse_money(data.get('outstandingAmount')) if 'outstandingAmount' in data else round(max(0.0, grand_total - paid_val), 2)
        default_pstatus = 'PAID' if paid_val >= grand_total else ('PARTIAL' if paid_val > 0 else 'UNPAID')

        return cls(
            id=data.get('_id') or data.get('id') or '',
            invoiceNumber=data.get('invoiceNumber') or '',
            saleDate=data.get('saleDate') or '',
            customerId=cid,
            patientId=pid,
            customerName=data.get('customerName') or data.get('patientName') or 'Walk-in Customer',
            customerPhone=data.get('customerPhone') or data.get('patientPhone') or '',
            patientType=ptype,
            patientGender=data.get('patientGender') or '',
            patientAge=int(data.get('patientAge') or 0),
            patientAddress=data.get('patientAddress') or '',
            patientPhone=data.get('patientPhone') or data.get('customerPhone') or '',
            doctorName=data.get('doctorName') or '',
            doctorRegNo=data.get('doctorRegNo') or '',
            prescriptionRef=data.get('prescriptionRef') or data.get('prescriptionNumber') or '',
            pharmacistName=data.get('pharmacistName') or '',
            branchName=data.get('branchName') or 'Main Counter',
            isCounterCustomer=data.get('isCounterCustomer', not bool(cid)) if isinstance(data.get('isCounterCustomer'), bool) else str(data.get('isCounterCustomer', 'true')).lower() in ['true', '1'],
            hasH1Drugs=has_h1,
            hasNRxDrugs=has_nrx,
            revertReason=data.get('revertReason') or data.get('cancelledReason') or '',
            revertedAt=data.get('revertedAt') or data.get('cancelledAt') or '',
            cancelledReason=data.get('cancelledReason') or data.get('revertReason') or '',
            cancelledAt=data.get('cancelledAt') or data.get('revertedAt') or '',
            cancelledBy=data.get('cancelledBy') or '',
            paymentMode=data.get('paymentMode') or 'CASH',
            paymentStatus=data.get('paymentStatus') or default_pstatus,
            subtotal=parse_money(data.get('subtotal')),
            itemDiscountTotal=parse_money(data.get('itemDiscountTotal')),
            billDiscountPercent=float(data.get('billDiscountPercent') or 0.0),
            billDiscountAmount=parse_money(data.get('billDiscountAmount')),
            totalDiscount=parse_money(data.get('totalDiscount')),
            taxableAmount=parse_money(data.get('taxableAmount')),
            cgstAmount=parse_money(data.get('cgstAmount')),
            sgstAmount=parse_money(data.get('sgstAmount')),
            igstAmount=parse_money(data.get('igstAmount')),
            totalTax=parse_money(data.get('totalTax') or data.get('taxAmount')),
            roundOff=parse_money(data.get('roundOff')),
            grandTotal=grand_total,
            paidAmount=paid_val,
            changeReturned=parse_money(data.get('changeReturned')),
            outstandingAmount=outstanding_val,
            payments=data.get('payments') if isinstance(data.get('payments'), list) else [],
            cashierId=data.get('cashierId') or 'admin',
            cashierName=data.get('cashierName') or 'Admin',
            notes=data.get('notes') or '',
            status=data.get('status') or 'COMPLETED',
            pdfPath=data.get('pdfPath') or '',
            items=items,
            createdAt=data.get('createdAt') or '',
            updatedAt=data.get('updatedAt') or ''
        )

    def to_dict(self) -> Dict[str, Any]:
        serialized_items = []
        for i in self.items:
            serialized_items.append(
                f'{i.medicineId}^{i.medicineName}^{i.genericName}^{i.batchNumber}^{i.batchId}^{i.expiryDate}^^^'
                f'{i.quantity}^{to_minor_units(i.mrp)}^{to_minor_units(i.unitPrice)}^{i.discountPercent}^{to_minor_units(i.discountAmount)}^'
                f'{i.gstRate}^{to_minor_units(i.cgstAmount)}^{to_minor_units(i.sgstAmount)}^{to_minor_units(i.igstAmount)}^{to_minor_units(i.totalAmount)}'
            )

        has_h1 = self.hasH1Drugs or any(i.isH1 for i in self.items)
        has_nrx = self.hasNRxDrugs or any(i.isNRx for i in self.items)

        return {
            '_id': self.id,
            'id': self.id,
            'invoiceNumber': self.invoiceNumber,
            'saleDate': self.saleDate,
            'customerId': self.customerId,
            'patientId': self.patientId or self.customerId,
            'customerName': self.customerName,
            'customerPhone': self.customerPhone,
            'patientName': self.customerName,
            'patientType': self.patientType,
            'patientGender': self.patientGender,
            'patientAge': self.patientAge,
            'patientAddress': self.patientAddress,
            'patientPhone': self.patientPhone or self.customerPhone,
            'doctorName': self.doctorName,
            'doctorRegNo': self.doctorRegNo,
            'prescriptionRef': self.prescriptionRef,
            'pharmacistName': self.pharmacistName,
            'branchName': self.branchName,
            'isCounterCustomer': self.isCounterCustomer,
            'hasH1Drugs': has_h1,
            'hasNRxDrugs': has_nrx,
            'revertReason': self.revertReason or self.cancelledReason,
            'revertedAt': self.revertedAt or self.cancelledAt,
            'cancelledReason': self.cancelledReason or self.revertReason,
            'cancelledAt': self.cancelledAt or self.revertedAt,
            'cancelledBy': self.cancelledBy,
            'paymentMode': self.paymentMode,
            'paymentStatus': self.paymentStatus,
            'subtotal': to_minor_units(self.subtotal),
            'itemDiscountTotal': to_minor_units(self.itemDiscountTotal),
            'billDiscountPercent': f'{self.billDiscountPercent:.6f}',
            'billDiscountAmount': to_minor_units(self.billDiscountAmount),
            'totalDiscount': to_minor_units(self.totalDiscount),
            'taxableAmount': to_minor_units(self.taxableAmount),
            'cgstAmount': to_minor_units(self.cgstAmount),
            'sgstAmount': to_minor_units(self.sgstAmount),
            'igstAmount': to_minor_units(self.igstAmount),
            'totalTax': to_minor_units(self.totalTax),
            'roundOff': to_minor_units(self.roundOff),
            'grandTotal': to_minor_units(self.grandTotal),
            'paidAmount': to_minor_units(self.paidAmount),
            'changeReturned': to_minor_units(self.changeReturned),
            'outstandingAmount': to_minor_units(self.outstandingAmount),
            'payments': self.payments,
            'cashierId': self.cashierId,
            'cashierName': self.cashierName,
            'itemsSerialized': '||'.join(serialized_items),
            'items': [i.to_dict() for i in self.items],
            'notes': self.notes,
            'status': self.status,
            'pdfPath': self.pdfPath,
            'createdAt': self.createdAt,
            'updatedAt': self.updatedAt
        }

@dataclass
class Customer:
    id: str = ''
    customerId: str = ''
    patientId: str = ''
    name: str = ''
    firstName: str = ''
    middleName: str = ''
    lastName: str = ''
    gender: str = 'Male'
    dateOfBirth: str = ''
    age: int = 0
    bloodGroup: str = ''
    customerType: str = 'Regular'
    category: str = 'Regular Customer'
    avatar: str = ''
    mobile: str = ''
    phone: str = ''
    altMobile: str = ''
    whatsapp: str = ''
    email: str = ''
    address: str = ''
    addressLine1: str = ''
    addressLine2: str = ''
    city: str = 'Pune'
    district: str = 'Pune'
    state: str = 'Maharashtra'
    country: str = 'India'
    pincode: str = ''
    doctorName: str = ''
    preferredHospital: str = ''
    allergies: str = ''
    medicalConditions: str = ''
    currentMedications: str = ''
    medicalNotes: str = ''
    emergencyContactName: str = ''
    emergencyRelationship: str = ''
    emergencyMobile: str = ''
    emergencyAddress: str = ''
    gstin: str = ''
    drugLicenseNumber: str = ''
    creditLimit: float = 5000.0
    openingBalance: float = 0.0
    outstandingBalance: float = 0.0
    totalPurchases: float = 0.0
    paymentPreference: str = 'Cash'
    discountPercent: float = 0.0
    billingAddress: str = ''
    shippingAddress: str = ''
    notes: str = ''
    status: str = 'ACTIVE'
    registeredBy: str = 'System Administrator'
    createdAt: str = ''
    updatedAt: str = ''
    customFields: Dict[str, Any] = field(default_factory=dict)

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> 'Customer':
        name = data.get('name') or ''
        first_name = data.get('firstName') or ''
        middle_name = data.get('middleName') or ''
        last_name = data.get('lastName') or ''
        if not name and (first_name or last_name):
            name = f"{first_name} {middle_name} {last_name}".replace('  ', ' ').strip()
        elif name and not first_name:
            parts = name.strip().split(' ')
            first_name = parts[0]
            if len(parts) > 2:
                middle_name = ' '.join(parts[1:-1])
                last_name = parts[-1]
            elif len(parts) == 2:
                last_name = parts[1]

        # Calculate age if DOB provided
        age_val = int(data.get('age') or 0)
        dob = data.get('dateOfBirth') or ''
        if dob and age_val <= 0:
            try:
                dob_clean = dob.split('T')[0]
                birth_dt = datetime.strptime(dob_clean, '%Y-%m-%d')
                now_dt = datetime.now()
                age_val = now_dt.year - birth_dt.year - ((now_dt.month, now_dt.day) < (birth_dt.month, birth_dt.day))
            except Exception:
                pass

        addr = data.get('address') or data.get('addressLine1') or ''
        addr1 = data.get('addressLine1') or addr
        city = data.get('city') or 'Pune'

        return cls(
            id=data.get('_id') or data.get('id') or '',
            customerId=data.get('customerId') or '',
            patientId=data.get('patientId') or data.get('customerId') or '',
            name=name or 'Unnamed Customer',
            firstName=first_name,
            middleName=middle_name,
            lastName=last_name,
            gender=data.get('gender') or 'Male',
            dateOfBirth=dob,
            age=age_val,
            bloodGroup=data.get('bloodGroup') or '',
            customerType=data.get('customerType') or data.get('category') or 'Regular',
            category=data.get('category') or data.get('customerType') or 'Regular Customer',
            avatar=data.get('avatar') or '',
            mobile=data.get('mobile') or data.get('phone') or '',
            phone=data.get('mobile') or data.get('phone') or '',
            altMobile=data.get('altMobile') or '',
            whatsapp=data.get('whatsapp') or data.get('mobile') or '',
            email=data.get('email') or '',
            address=addr,
            addressLine1=addr1,
            addressLine2=data.get('addressLine2') or '',
            city=city,
            district=data.get('district') or city,
            state=data.get('state') or 'Maharashtra',
            country=data.get('country') or 'India',
            pincode=data.get('pincode') or '',
            doctorName=data.get('doctorName') or '',
            preferredHospital=data.get('preferredHospital') or '',
            allergies=data.get('allergies') or '',
            medicalConditions=data.get('medicalConditions') or '',
            currentMedications=data.get('currentMedications') or '',
            medicalNotes=data.get('medicalNotes') or '',
            emergencyContactName=data.get('emergencyContactName') or '',
            emergencyRelationship=data.get('emergencyRelationship') or '',
            emergencyMobile=data.get('emergencyMobile') or '',
            emergencyAddress=data.get('emergencyAddress') or '',
            gstin=data.get('gstin') or '',
            drugLicenseNumber=data.get('drugLicenseNumber') or '',
            creditLimit=parse_money(data.get('creditLimit') or 500000),
            openingBalance=parse_money(data.get('openingBalance')),
            outstandingBalance=parse_money(data.get('outstandingBalance') if data.get('outstandingBalance') is not None else data.get('currentBalance')),
            totalPurchases=parse_money(data.get('totalPurchases')),
            paymentPreference=data.get('paymentPreference') or 'Cash',
            discountPercent=float(data.get('discountPercent') or 0.0),
            billingAddress=data.get('billingAddress') or addr,
            shippingAddress=data.get('shippingAddress') or addr,
            notes=data.get('notes') or '',
            status=data.get('status') or 'ACTIVE',
            registeredBy=data.get('registeredBy') or 'System Administrator',
            createdAt=data.get('createdAt') or '',
            updatedAt=data.get('updatedAt') or '',
            customFields=dict(data.get('customFields') or data.get('custom_fields') or {})
        )

    def to_dict(self) -> Dict[str, Any]:
        return {
            '_id': self.id,
            'id': self.id,
            'customerId': self.customerId or self.id,
            'patientId': self.patientId or self.customerId or self.id,
            'name': self.name,
            'firstName': self.firstName,
            'middleName': self.middleName,
            'lastName': self.lastName,
            'gender': self.gender,
            'dateOfBirth': self.dateOfBirth,
            'age': self.age,
            'bloodGroup': self.bloodGroup,
            'customerType': self.customerType,
            'category': self.category or self.customerType,
            'avatar': self.avatar,
            'mobile': self.mobile,
            'phone': self.mobile,
            'altMobile': self.altMobile,
            'whatsapp': self.whatsapp,
            'email': self.email,
            'address': self.address,
            'addressLine1': self.addressLine1 or self.address,
            'addressLine2': self.addressLine2,
            'city': self.city,
            'district': self.district,
            'state': self.state,
            'country': self.country,
            'pincode': self.pincode,
            'doctorName': self.doctorName,
            'preferredHospital': self.preferredHospital,
            'allergies': self.allergies,
            'medicalConditions': self.medicalConditions,
            'currentMedications': self.currentMedications,
            'medicalNotes': self.medicalNotes,
            'emergencyContactName': self.emergencyContactName,
            'emergencyRelationship': self.emergencyRelationship,
            'emergencyMobile': self.emergencyMobile,
            'emergencyAddress': self.emergencyAddress,
            'gstin': self.gstin,
            'drugLicenseNumber': self.drugLicenseNumber,
            'creditLimit': to_minor_units(self.creditLimit),
            'openingBalance': to_minor_units(self.openingBalance),
            'outstandingBalance': to_minor_units(self.outstandingBalance),
            'currentBalance': to_minor_units(self.outstandingBalance),
            'totalPurchases': to_minor_units(self.totalPurchases),
            'paymentPreference': self.paymentPreference,
            'discountPercent': self.discountPercent,
            'billingAddress': self.billingAddress or self.address,
            'shippingAddress': self.shippingAddress or self.address,
            'notes': self.notes,
            'status': self.status,
            'registeredBy': self.registeredBy,
            'createdAt': self.createdAt,
            'updatedAt': self.updatedAt,
            'customFields': getattr(self, 'customFields', {}) or {},
            'custom_fields': getattr(self, 'customFields', {}) or {}
        }

@dataclass
class DoctorQualification:
    id: str = ''
    doctor_id: str = ''
    degree: str = ''
    institution: str = ''
    year: str = ''
    remarks: str = ''

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> 'DoctorQualification':
        return cls(
            id=data.get('id') or str(uuid.uuid4()),
            doctor_id=data.get('doctor_id') or data.get('doctorId') or '',
            degree=data.get('degree') or '',
            institution=data.get('institution') or '',
            year=str(data.get('year') or ''),
            remarks=data.get('remarks') or ''
        )

    def to_dict(self) -> Dict[str, Any]:
        return {
            'id': self.id,
            'doctor_id': self.doctor_id,
            'degree': self.degree,
            'institution': self.institution,
            'year': self.year,
            'remarks': self.remarks
        }

@dataclass
class DoctorSpecialization:
    id: str = ''
    doctor_id: str = ''
    specialization: str = ''
    subSpecialization: str = ''
    isPrimary: bool = True

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> 'DoctorSpecialization':
        return cls(
            id=data.get('id') or str(uuid.uuid4()),
            doctor_id=data.get('doctor_id') or data.get('doctorId') or '',
            specialization=data.get('specialization') or '',
            subSpecialization=data.get('subSpecialization') or '',
            isPrimary=bool(data.get('isPrimary', True))
        )

    def to_dict(self) -> Dict[str, Any]:
        return {
            'id': self.id,
            'doctor_id': self.doctor_id,
            'specialization': self.specialization,
            'subSpecialization': self.subSpecialization,
            'isPrimary': self.isPrimary
        }

@dataclass
class DoctorSchedule:
    id: str = ''
    doctor_id: str = ''
    day: str = ''  # Monday, Tuesday, ...
    enabled: bool = True
    morningStart: str = '09:00'
    morningEnd: str = '13:00'
    eveningStart: str = '17:00'
    eveningEnd: str = '21:00'
    breakStart: str = '13:00'
    breakEnd: str = '17:00'
    maxCapacity: int = 30

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> 'DoctorSchedule':
        return cls(
            id=data.get('id') or str(uuid.uuid4()),
            doctor_id=data.get('doctor_id') or data.get('doctorId') or '',
            day=data.get('day') or '',
            enabled=bool(data.get('enabled', True)),
            morningStart=data.get('morningStart') or '09:00',
            morningEnd=data.get('morningEnd') or '13:00',
            eveningStart=data.get('eveningStart') or '17:00',
            eveningEnd=data.get('eveningEnd') or '21:00',
            breakStart=data.get('breakStart') or '13:00',
            breakEnd=data.get('breakEnd') or '17:00',
            maxCapacity=int(data.get('maxCapacity') or 30)
        )

    def to_dict(self) -> Dict[str, Any]:
        return {
            'id': self.id,
            'doctor_id': self.doctor_id,
            'day': self.day,
            'enabled': self.enabled,
            'morningStart': self.morningStart,
            'morningEnd': self.morningEnd,
            'eveningStart': self.eveningStart,
            'eveningEnd': self.eveningEnd,
            'breakStart': self.breakStart,
            'breakEnd': self.breakEnd,
            'maxCapacity': self.maxCapacity
        }

@dataclass
class DoctorFee:
    id: str = ''
    doctor_id: str = ''
    generalFee: float = 500.0
    followUpFee: float = 300.0
    emergencyFee: float = 1000.0
    videoFee: float = 600.0
    durationMinutes: int = 15
    followUpValidityDays: int = 7
    gstApplicable: bool = False
    gstPercent: float = 0.0

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> 'DoctorFee':
        return cls(
            id=data.get('id') or str(uuid.uuid4()),
            doctor_id=data.get('doctor_id') or data.get('doctorId') or '',
            generalFee=float(data.get('generalFee') or 500.0),
            followUpFee=float(data.get('followUpFee') or 300.0),
            emergencyFee=float(data.get('emergencyFee') or 1000.0),
            videoFee=float(data.get('videoFee') or 600.0),
            durationMinutes=int(data.get('durationMinutes') or 15),
            followUpValidityDays=int(data.get('followUpValidityDays') or 7),
            gstApplicable=bool(data.get('gstApplicable', False)),
            gstPercent=float(data.get('gstPercent') or 0.0)
        )

    def to_dict(self) -> Dict[str, Any]:
        return {
            'id': self.id,
            'doctor_id': self.doctor_id,
            'generalFee': self.generalFee,
            'followUpFee': self.followUpFee,
            'emergencyFee': self.emergencyFee,
            'videoFee': self.videoFee,
            'durationMinutes': self.durationMinutes,
            'followUpValidityDays': self.followUpValidityDays,
            'gstApplicable': self.gstApplicable,
            'gstPercent': self.gstPercent
        }

@dataclass
class DoctorDocument:
    id: str = ''
    doctor_id: str = ''
    docType: str = ''  # REG_CERT, QUAL_CERT, ID_PROOF, SIGNATURE
    fileName: str = ''
    fileSize: int = 0
    fileData: str = ''  # base64 or relative storage path
    uploadedAt: str = ''

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> 'DoctorDocument':
        return cls(
            id=data.get('id') or str(uuid.uuid4()),
            doctor_id=data.get('doctor_id') or data.get('doctorId') or '',
            docType=data.get('docType') or '',
            fileName=data.get('fileName') or '',
            fileSize=int(data.get('fileSize') or 0),
            fileData=data.get('fileData') or '',
            uploadedAt=data.get('uploadedAt') or ''
        )

    def to_dict(self) -> Dict[str, Any]:
        return {
            'id': self.id,
            'doctor_id': self.doctor_id,
            'docType': self.docType,
            'fileName': self.fileName,
            'fileSize': self.fileSize,
            'fileData': self.fileData,
            'uploadedAt': self.uploadedAt
        }

@dataclass
class DoctorAccount:
    id: str = ''
    doctor_id: str = ''
    username: str = ''
    passwordHash: str = ''
    salt: str = ''
    role: str = 'Doctor'  # Doctor, Chief Medical Officer, Consultant
    accountStatus: str = 'Active'  # Active, Suspended, Pending Verification
    lastLogin: str = ''

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> 'DoctorAccount':
        return cls(
            id=data.get('id') or str(uuid.uuid4()),
            doctor_id=data.get('doctor_id') or data.get('doctorId') or '',
            username=data.get('username') or '',
            passwordHash=data.get('passwordHash') or '',
            salt=data.get('salt') or '',
            role=data.get('role') or 'Doctor',
            accountStatus=data.get('accountStatus') or 'Active',
            lastLogin=data.get('lastLogin') or ''
        )

    def to_dict(self, include_sensitive: bool = False) -> Dict[str, Any]:
        d = {
            'id': self.id,
            'doctor_id': self.doctor_id,
            'username': self.username,
            'role': self.role,
            'accountStatus': self.accountStatus,
            'lastLogin': self.lastLogin
        }
        if include_sensitive:
            d['passwordHash'] = self.passwordHash
            d['salt'] = self.salt
        return d

@dataclass
class Doctor:
    id: str = ''
    doctorId: str = ''
    firstName: str = ''
    middleName: str = ''
    lastName: str = ''
    name: str = ''
    gender: str = 'Male'
    dob: str = ''
    bloodGroup: str = ''
    photoUrl: str = ''
    phone: str = ''
    mobile: str = ''
    alternateMobile: str = ''
    email: str = ''
    registrationNumber: str = ''
    medicalCouncil: str = ''
    registrationState: str = ''
    qualification: str = 'MBBS'
    specialization: str = 'General Physician'
    subSpecialization: str = ''
    experienceYears: int = 0
    previousHospital: str = ''
    designation: str = 'Consultant'
    biography: str = ''
    clinicName: str = ''
    clinicHospitalName: str = ''
    department: str = 'General Medicine'
    branch: str = 'Main Branch'
    roomNumber: str = ''
    employmentType: str = 'Full-time'
    joiningDate: str = ''
    availabilityStatus: str = 'Available'
    clinicAddress: str = ''
    addressLine1: str = ''
    addressLine2: str = ''
    city: str = ''
    district: str = ''
    state: str = ''
    pincode: str = ''
    country: str = 'India'
    generalFee: float = 500.0
    followUpFee: float = 300.0
    emergencyFee: float = 1000.0
    videoFee: float = 400.0
    notes: str = ''
    status: str = 'ACTIVE'
    createdAt: str = ''
    updatedAt: str = ''

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> 'Doctor':
        f_name = data.get('firstName') or ''
        m_name = data.get('middleName') or ''
        l_name = data.get('lastName') or ''
        full_name = data.get('name') or ''
        if not full_name and (f_name or l_name):
            full_name = f"{f_name} {m_name} {l_name}".strip().replace("  ", " ")
        if full_name and not f_name:
            parts = full_name.replace("Dr. ", "").replace("Dr.", "").strip().split(" ")
            f_name = parts[0] if parts else ''
            l_name = " ".join(parts[1:]) if len(parts) > 1 else ''

        c_name = data.get('clinicHospitalName') or data.get('clinicName') or ''
        ph = data.get('mobile') or data.get('phone') or ''
        addr = data.get('addressLine1') or data.get('clinicAddress') or data.get('address') or ''

        return cls(
            id=data.get('_id') or data.get('id') or '',
            doctorId=data.get('doctorId') or '',
            firstName=f_name,
            middleName=m_name,
            lastName=l_name,
            name=full_name or 'Doctor',
            gender=data.get('gender') or 'Male',
            dob=data.get('dob') or '',
            bloodGroup=data.get('bloodGroup') or '',
            photoUrl=data.get('photoUrl') or '',
            phone=ph,
            mobile=ph,
            alternateMobile=data.get('alternateMobile') or '',
            email=data.get('email') or '',
            registrationNumber=data.get('registrationNumber') or '',
            medicalCouncil=data.get('medicalCouncil') or '',
            registrationState=data.get('registrationState') or '',
            qualification=data.get('qualification') or 'MBBS',
            specialization=data.get('specialization') or 'General Physician',
            subSpecialization=data.get('subSpecialization') or '',
            experienceYears=int(data.get('experienceYears') or 0),
            previousHospital=data.get('previousHospital') or '',
            designation=data.get('designation') or 'Consultant',
            biography=data.get('biography') or '',
            clinicName=c_name,
            clinicHospitalName=c_name,
            department=data.get('department') or 'General Medicine',
            branch=data.get('branch') or 'Main Branch',
            roomNumber=data.get('roomNumber') or '',
            employmentType=data.get('employmentType') or 'Full-time',
            joiningDate=data.get('joiningDate') or '',
            availabilityStatus=data.get('availabilityStatus') or 'Available',
            clinicAddress=addr,
            addressLine1=addr,
            addressLine2=data.get('addressLine2') or '',
            city=data.get('city') or '',
            district=data.get('district') or '',
            state=data.get('state') or '',
            pincode=data.get('pincode') or '',
            country=data.get('country') or 'India',
            generalFee=float(data.get('generalFee') or data.get('consultation_fee') or data.get('consultationFee') or 500.0),
            followUpFee=float(data.get('followUpFee') or data.get('follow_up_fee') or 300.0),
            emergencyFee=float(data.get('emergencyFee') or data.get('emergency_fee') or 1000.0),
            videoFee=float(data.get('videoFee') or data.get('video_consultation_fee') or 400.0),
            notes=data.get('notes') or '',
            status=data.get('status') or 'ACTIVE',
            createdAt=data.get('createdAt') or '',
            updatedAt=data.get('updatedAt') or ''
        )

    def to_dict(self) -> Dict[str, Any]:
        return {
            '_id': self.id or self.doctorId,
            'id': self.id or self.doctorId,
            'doctorId': self.doctorId,
            'firstName': self.firstName,
            'middleName': self.middleName,
            'lastName': self.lastName,
            'name': self.name,
            'gender': self.gender,
            'dob': self.dob,
            'bloodGroup': self.bloodGroup,
            'photoUrl': self.photoUrl,
            'phone': self.phone,
            'mobile': self.mobile or self.phone,
            'alternateMobile': self.alternateMobile,
            'email': self.email,
            'registrationNumber': self.registrationNumber,
            'medicalCouncil': self.medicalCouncil,
            'registrationState': self.registrationState,
            'qualification': self.qualification,
            'specialization': self.specialization,
            'subSpecialization': self.subSpecialization,
            'experienceYears': self.experienceYears,
            'previousHospital': self.previousHospital,
            'designation': self.designation,
            'biography': self.biography,
            'clinicName': self.clinicName,
            'clinicHospitalName': self.clinicHospitalName or self.clinicName,
            'department': self.department,
            'branch': self.branch,
            'roomNumber': self.roomNumber,
            'employmentType': self.employmentType,
            'joiningDate': self.joiningDate,
            'availabilityStatus': self.availabilityStatus,
            'clinicAddress': self.clinicAddress,
            'addressLine1': self.addressLine1 or self.clinicAddress,
            'addressLine2': self.addressLine2,
            'city': self.city,
            'district': self.district,
            'state': self.state,
            'pincode': self.pincode,
            'country': self.country,
            'generalFee': self.generalFee,
            'followUpFee': self.followUpFee,
            'emergencyFee': self.emergencyFee,
            'videoFee': self.videoFee,
            'notes': self.notes,
            'status': self.status,
            'createdAt': self.createdAt,
            'updatedAt': self.updatedAt
        }

@dataclass
class Supplier:
    id: str = ''
    supplierId: str = ''
    companyName: str = ''
    name: str = ''
    supplierType: str = 'Distributor'
    contactPerson: str = ''
    businessRegNumber: str = ''
    category: str = 'Pharmaceutical'
    status: str = 'ACTIVE'

    phone: str = ''
    altPhone: str = ''
    whatsapp: str = ''
    email: str = ''
    website: str = ''
    officePhone: str = ''

    address: str = ''
    addressLine1: str = ''
    addressLine2: str = ''
    city: str = 'Pune'
    district: str = 'Pune'
    state: str = 'Maharashtra'
    country: str = 'India'
    pincode: str = ''

    gstin: str = ''
    panNumber: str = ''
    gstRegistrationType: str = 'Regular'
    stateCode: str = '27'
    drugLicense: str = ''
    wholesaleLicense: str = ''
    licenseExpiryDate: str = ''
    businessType: str = 'Private Limited'

    openingBalance: float = 0.0
    creditLimit: float = 500000.0
    paymentTermsDays: int = 30
    paymentTerms: str = 'Net 30'
    outstandingBalance: float = 0.0
    totalPurchases: float = 0.0
    totalPaid: float = 0.0
    bankName: str = ''
    accountHolderName: str = ''
    accountNumber: str = ''
    ifscCode: str = ''
    upiId: str = ''

    registrationDate: str = ''
    notes: str = ''
    documents: List[Dict[str, Any]] = field(default_factory=list)
    createdBy: str = 'System Administrator'
    createdAt: str = ''
    updatedAt: str = ''

    def __post_init__(self):
        if not self.companyName and self.name:
            self.companyName = self.name
        elif not self.name and self.companyName:
            self.name = self.companyName
        if self.gstin:
            g = self.gstin.strip().upper()
            if not self.panNumber and len(g) >= 12:
                self.panNumber = g[2:12]
            if len(g) >= 2 and g[:2].isdigit():
                self.stateCode = g[:2]

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> 'Supplier':
        company_name = data.get('companyName') or data.get('name') or ''
        raw_phone = str(data.get('phone') or data.get('mobile') or data.get('primaryMobile') or '')
        addr = data.get('address') or ''
        addr1 = data.get('addressLine1') or addr
        city = data.get('city') or 'Pune'

        gstin_val = (data.get('gstin') or '').strip().upper()
        pan_val = (data.get('panNumber') or data.get('pan') or '').strip().upper()
        if not pan_val and len(gstin_val) >= 12:
            pan_val = gstin_val[2:12]

        terms_days = 30
        terms_raw = data.get('paymentTermsDays') or data.get('paymentTerms') or data.get('creditPeriod') or 30
        try:
            terms_days = int(str(terms_raw).replace('Net ', '').replace(' Days', '').strip())
        except Exception:
            terms_days = 30

        return cls(
            id=data.get('_id') or data.get('id') or '',
            supplierId=data.get('supplierId') or '',
            companyName=company_name,
            supplierType=data.get('supplierType') or 'Distributor',
            contactPerson=data.get('contactPerson') or '',
            businessRegNumber=data.get('businessRegNumber') or data.get('businessRegistrationNumber') or '',
            category=data.get('category') or data.get('supplierCategory') or 'Pharmaceutical',
            status=(data.get('status') or 'ACTIVE').upper(),
            phone=raw_phone,
            altPhone=str(data.get('altPhone') or data.get('alternativeMobile') or ''),
            whatsapp=str(data.get('whatsapp') or data.get('whatsappNumber') or ''),
            email=data.get('email') or '',
            website=data.get('website') or '',
            officePhone=str(data.get('officePhone') or data.get('officeTelephone') or ''),
            address=addr,
            addressLine1=addr1,
            addressLine2=data.get('addressLine2') or '',
            city=city,
            district=data.get('district') or city,
            state=data.get('state') or 'Maharashtra',
            country=data.get('country') or 'India',
            pincode=str(data.get('pincode') or data.get('pinCode') or ''),
            gstin=gstin_val,
            panNumber=pan_val,
            gstRegistrationType=data.get('gstRegistrationType') or 'Regular',
            stateCode=str(data.get('stateCode') or (gstin_val[:2] if len(gstin_val) >= 2 and gstin_val[:2].isdigit() else '27')),
            drugLicense=data.get('drugLicense') or data.get('dlNumber') or '',
            wholesaleLicense=data.get('wholesaleLicense') or data.get('wholesaleDrugLicense') or '',
            licenseExpiryDate=data.get('licenseExpiryDate') or '',
            businessType=data.get('businessType') or 'Private Limited',
            openingBalance=parse_money(data.get('openingBalance')),
            creditLimit=parse_money(data.get('creditLimit') or 50000000),
            paymentTermsDays=terms_days,
            paymentTerms=str(data.get('paymentTerms') or f'Net {terms_days}'),
            outstandingBalance=parse_money(data.get('outstandingBalance') if data.get('outstandingBalance') is not None else data.get('currentBalance')),
            totalPurchases=parse_money(data.get('totalPurchases')),
            totalPaid=parse_money(data.get('totalPaid')),
            bankName=data.get('bankName') or '',
            accountHolderName=data.get('accountHolderName') or company_name,
            accountNumber=str(data.get('accountNumber') or ''),
            ifscCode=(data.get('ifscCode') or '').strip().upper(),
            upiId=data.get('upiId') or '',
            registrationDate=data.get('registrationDate') or data.get('supplierRegistrationDate') or '',
            notes=data.get('notes') or data.get('supplierNotes') or '',
            documents=data.get('documents') if isinstance(data.get('documents'), list) else [],
            createdBy=data.get('createdBy') or 'System Administrator',
            createdAt=data.get('createdAt') or '',
            updatedAt=data.get('updatedAt') or ''
        )

    def to_dict(self) -> Dict[str, Any]:
        return {
            '_id': self.id,
            'id': self.id,
            'supplierId': self.supplierId or self.id,
            'companyName': self.companyName,
            'name': self.companyName,
            'supplierType': self.supplierType,
            'contactPerson': self.contactPerson,
            'businessRegNumber': self.businessRegNumber,
            'category': self.category,
            'status': self.status,
            'phone': self.phone,
            'mobile': self.phone,
            'altPhone': self.altPhone,
            'whatsapp': self.whatsapp,
            'email': self.email,
            'website': self.website,
            'officePhone': self.officePhone,
            'address': self.address,
            'addressLine1': self.addressLine1 or self.address,
            'addressLine2': self.addressLine2,
            'city': self.city,
            'district': self.district,
            'state': self.state,
            'country': self.country,
            'pincode': self.pincode,
            'gstin': self.gstin,
            'panNumber': self.panNumber,
            'gstRegistrationType': self.gstRegistrationType,
            'stateCode': self.stateCode,
            'drugLicense': self.drugLicense,
            'dlNumber': self.drugLicense,
            'wholesaleLicense': self.wholesaleLicense,
            'licenseExpiryDate': self.licenseExpiryDate,
            'businessType': self.businessType,
            'openingBalance': to_minor_units(self.openingBalance),
            'creditLimit': to_minor_units(self.creditLimit),
            'paymentTermsDays': str(self.paymentTermsDays),
            'paymentTerms': self.paymentTerms or f'Net {self.paymentTermsDays}',
            'outstandingBalance': to_minor_units(self.outstandingBalance),
            'currentBalance': to_minor_units(self.outstandingBalance),
            'totalPurchases': to_minor_units(self.totalPurchases),
            'totalPaid': to_minor_units(self.totalPaid),
            'bankName': self.bankName,
            'accountHolderName': self.accountHolderName,
            'accountNumber': self.accountNumber,
            'ifscCode': self.ifscCode,
            'upiId': self.upiId,
            'registrationDate': self.registrationDate,
            'notes': self.notes,
            'documents': self.documents,
            'createdBy': self.createdBy,
            'createdAt': self.createdAt,
            'updatedAt': self.updatedAt
        }


@dataclass
class PurchaseItem:
    medicineId: str = ''
    medicineName: str = ''
    genericName: str = ''
    category: str = ''
    manufacturer: str = ''
    batchNumber: str = ''
    expiryDate: str = ''
    manufacturingDate: str = ''
    quantity: int = 0
    freeQuantity: int = 0
    unit: str = 'Box'
    hsnCode: str = ''
    barcode: str = ''
    purchasePrice: float = 0.0
    mrp: float = 0.0
    sellingPrice: float = 0.0
    gstRate: float = 12.0
    discountPercent: float = 0.0
    discountAmount: float = 0.0
    taxableAmount: float = 0.0
    cgstAmount: float = 0.0
    sgstAmount: float = 0.0
    igstAmount: float = 0.0
    taxAmount: float = 0.0
    totalAmount: float = 0.0
    isInclusiveGst: bool = False

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> 'PurchaseItem':
        qty = int(data.get('quantity') or 0)
        free_qty = int(data.get('freeQuantity') or 0)
        p_price = parse_money(data.get('purchasePrice') if data.get('purchasePrice') is not None else data.get('costPrice'))
        mrp = parse_money(data.get('mrp'))
        s_price = parse_money(data.get('sellingPrice'))
        gst = float(data.get('gstRate') or 12.0)
        disc_pct = float(data.get('discountPercent') or 0.0)
        disc_amt = parse_money(data.get('discountAmount'))
        taxable = parse_money(data.get('taxableAmount'))
        cgst = parse_money(data.get('cgstAmount'))
        sgst = parse_money(data.get('sgstAmount'))
        igst = parse_money(data.get('igstAmount'))
        tax_amt = parse_money(data.get('taxAmount'))
        tot = parse_money(data.get('totalAmount'))

        return cls(
            medicineId=data.get('medicineId') or '',
            medicineName=data.get('medicineName') or '',
            genericName=data.get('genericName') or '',
            category=data.get('category') or '',
            manufacturer=data.get('manufacturer') or '',
            batchNumber=data.get('batchNumber') or '',
            expiryDate=data.get('expiryDate') or '',
            manufacturingDate=data.get('manufacturingDate') or '',
            quantity=qty,
            freeQuantity=free_qty,
            unit=data.get('unit') or 'Box',
            hsnCode=data.get('hsnCode') or '',
            barcode=data.get('barcode') or '',
            purchasePrice=p_price,
            mrp=mrp,
            sellingPrice=s_price,
            gstRate=gst,
            discountPercent=disc_pct,
            discountAmount=disc_amt,
            taxableAmount=taxable,
            cgstAmount=cgst,
            sgstAmount=sgst,
            igstAmount=igst,
            taxAmount=tax_amt,
            totalAmount=tot,
            isInclusiveGst=bool(data.get('isInclusiveGst', False))
        )

    def to_dict(self) -> Dict[str, Any]:
        return {
            'medicineId': self.medicineId,
            'medicineName': self.medicineName,
            'genericName': self.genericName,
            'category': self.category,
            'manufacturer': self.manufacturer,
            'batchNumber': self.batchNumber,
            'expiryDate': self.expiryDate,
            'manufacturingDate': self.manufacturingDate,
            'quantity': self.quantity,
            'freeQuantity': self.freeQuantity,
            'unit': self.unit,
            'hsnCode': self.hsnCode,
            'barcode': self.barcode,
            'purchasePrice': to_minor_units(self.purchasePrice),
            'mrp': to_minor_units(self.mrp),
            'sellingPrice': to_minor_units(self.sellingPrice),
            'gstRate': self.gstRate,
            'discountPercent': self.discountPercent,
            'discountAmount': to_minor_units(self.discountAmount),
            'taxableAmount': to_minor_units(self.taxableAmount),
            'cgstAmount': to_minor_units(self.cgstAmount),
            'sgstAmount': to_minor_units(self.sgstAmount),
            'igstAmount': to_minor_units(self.igstAmount),
            'taxAmount': to_minor_units(self.taxAmount),
            'totalAmount': to_minor_units(self.totalAmount),
            'isInclusiveGst': self.isInclusiveGst
        }

@dataclass
class Purchase:
    id: str = ''
    purchaseId: str = ''
    purchaseInvoiceNumber: str = ''
    supplierInvoiceNumber: str = ''
    poNumber: str = ''
    supplierId: str = ''
    supplierName: str = ''
    supplierGstin: str = ''
    supplierState: str = 'Maharashtra'
    supplierStateCode: str = '27'
    purchaseDate: str = ''
    invoiceDate: str = ''
    dueDate: str = ''
    purchaseType: str = 'CREDIT'
    paymentMode: str = 'BANK_TRANSFER'
    paymentStatus: str = 'UNPAID'
    paymentTerms: str = 'Net 30'
    referenceNumber: str = ''
    subtotal: float = 0.0
    itemDiscountTotal: float = 0.0
    additionalDiscount: float = 0.0
    taxableAmount: float = 0.0
    cgstAmount: float = 0.0
    sgstAmount: float = 0.0
    igstAmount: float = 0.0
    taxAmount: float = 0.0
    transportCharges: float = 0.0
    additionalCharges: float = 0.0
    roundOff: float = 0.0
    totalAmount: float = 0.0
    paidAmount: float = 0.0
    outstandingAmount: float = 0.0
    items: List[PurchaseItem] = field(default_factory=list)
    attachments: List[Dict[str, Any]] = field(default_factory=list)
    status: str = 'RECEIVED'
    notes: str = ''
    cancelledReason: str = ''
    cancelledAt: str = ''
    receivedBy: str = 'System Administrator'
    createdAt: str = ''
    updatedAt: str = ''

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> 'Purchase':
        raw_items = data.get('items', [])
        items = []
        for i in raw_items:
            if isinstance(i, dict):
                items.append(PurchaseItem.from_dict(i))
            elif isinstance(i, PurchaseItem):
                items.append(i)

        pid = data.get('purchaseId') or data.get('purchaseInvoiceNumber') or data.get('id') or ''
        supp_inv = data.get('supplierInvoiceNumber') or data.get('purchaseInvoiceNumber') or ''

        return cls(
            id=data.get('_id') or data.get('id') or '',
            purchaseId=pid,
            purchaseInvoiceNumber=data.get('purchaseInvoiceNumber') or pid,
            supplierInvoiceNumber=supp_inv,
            poNumber=data.get('poNumber') or '',
            supplierId=data.get('supplierId') or '',
            supplierName=data.get('supplierName') or '',
            supplierGstin=data.get('supplierGstin') or '',
            supplierState=data.get('supplierState') or 'Maharashtra',
            supplierStateCode=data.get('supplierStateCode') or '27',
            purchaseDate=data.get('purchaseDate') or '',
            invoiceDate=data.get('invoiceDate') or data.get('purchaseDate') or '',
            dueDate=data.get('dueDate') or '',
            purchaseType=data.get('purchaseType') or ('CASH' if data.get('paymentMode') == 'CASH' else 'CREDIT'),
            paymentMode=data.get('paymentMode') or 'BANK_TRANSFER',
            paymentStatus=data.get('paymentStatus') or 'PAID',
            paymentTerms=data.get('paymentTerms') or 'Net 30',
            referenceNumber=data.get('referenceNumber') or '',
            subtotal=parse_money(data.get('subtotal')),
            itemDiscountTotal=parse_money(data.get('itemDiscountTotal')),
            additionalDiscount=parse_money(data.get('additionalDiscount')),
            taxableAmount=parse_money(data.get('taxableAmount') if data.get('taxableAmount') is not None else data.get('subtotal')),
            cgstAmount=parse_money(data.get('cgstAmount')),
            sgstAmount=parse_money(data.get('sgstAmount')),
            igstAmount=parse_money(data.get('igstAmount')),
            taxAmount=parse_money(data.get('taxAmount')),
            transportCharges=parse_money(data.get('transportCharges')),
            additionalCharges=parse_money(data.get('additionalCharges')),
            roundOff=parse_money(data.get('roundOff')),
            totalAmount=parse_money(data.get('totalAmount')),
            paidAmount=parse_money(data.get('paidAmount')),
            outstandingAmount=parse_money(data.get('outstandingAmount')),
            items=items,
            attachments=data.get('attachments') if isinstance(data.get('attachments'), list) else [],
            status=data.get('status') or 'RECEIVED',
            notes=data.get('notes') or '',
            cancelledReason=data.get('cancelledReason') or '',
            cancelledAt=data.get('cancelledAt') or '',
            receivedBy=data.get('receivedBy') or 'System Administrator',
            createdAt=data.get('createdAt') or '',
            updatedAt=data.get('updatedAt') or ''
        )

    def to_dict(self) -> Dict[str, Any]:
        return {
            '_id': self.id,
            'id': self.id,
            'purchaseId': self.purchaseId or self.purchaseInvoiceNumber or self.id,
            'purchaseInvoiceNumber': self.purchaseInvoiceNumber or self.purchaseId or self.id,
            'supplierInvoiceNumber': self.supplierInvoiceNumber or self.purchaseInvoiceNumber,
            'poNumber': self.poNumber,
            'supplierId': self.supplierId,
            'supplierName': self.supplierName,
            'supplierGstin': self.supplierGstin,
            'supplierState': self.supplierState,
            'supplierStateCode': self.supplierStateCode,
            'purchaseDate': self.purchaseDate,
            'invoiceDate': self.invoiceDate or self.purchaseDate,
            'dueDate': self.dueDate,
            'purchaseType': self.purchaseType,
            'paymentMode': self.paymentMode,
            'paymentStatus': self.paymentStatus,
            'paymentTerms': self.paymentTerms,
            'referenceNumber': self.referenceNumber,
            'subtotal': to_minor_units(self.subtotal),
            'itemDiscountTotal': to_minor_units(self.itemDiscountTotal),
            'additionalDiscount': to_minor_units(self.additionalDiscount),
            'taxableAmount': to_minor_units(self.taxableAmount),
            'cgstAmount': to_minor_units(self.cgstAmount),
            'sgstAmount': to_minor_units(self.sgstAmount),
            'igstAmount': to_minor_units(self.igstAmount),
            'taxAmount': to_minor_units(self.taxAmount),
            'transportCharges': to_minor_units(self.transportCharges),
            'additionalCharges': to_minor_units(self.additionalCharges),
            'roundOff': to_minor_units(self.roundOff),
            'totalAmount': to_minor_units(self.totalAmount),
            'paidAmount': to_minor_units(self.paidAmount),
            'outstandingAmount': to_minor_units(self.outstandingAmount),
            'items': [i.to_dict() if hasattr(i, 'to_dict') else i for i in self.items],
            'attachments': self.attachments,
            'status': self.status,
            'notes': self.notes,
            'cancelledReason': self.cancelledReason,
            'cancelledAt': self.cancelledAt,
            'receivedBy': self.receivedBy,
            'createdAt': self.createdAt,
            'updatedAt': self.updatedAt
        }

@dataclass
class PurchaseReturn:
    id: str = ''
    returnNumber: str = ''
    returnType: str = 'PARTIAL_PURCHASE_BILL_RETURN'  # FULL_PURCHASE_BILL_RETURN, PARTIAL_PURCHASE_BILL_RETURN, SEPARATE_SUPPLIER_RETURN
    purchaseId: str = ''
    purchaseInvoiceNumber: str = ''
    supplierInvoiceNumber: str = ''
    supplierId: str = ''
    supplierName: str = ''
    returnDate: str = ''
    items: List[Dict[str, Any]] = field(default_factory=list)
    totalReturnAmount: float = 0.0
    taxAmount: float = 0.0
    creditNoteNumber: str = ''
    creditNoteDate: str = ''
    creditNoteAmount: float = 0.0
    refundAmount: float = 0.0
    adjustmentAmount: float = 0.0
    returnReason: str = 'Damaged Medicine'
    settlementMethod: str = 'CREDIT_NOTE'  # CREDIT_NOTE, SUPPLIER_REFUND, INVOICE_ADJUSTMENT, PENDING
    settlementStatus: str = 'SETTLED'      # PENDING, SETTLED, REJECTED
    settlementReference: str = ''
    isOriginalPurchaseVerified: bool = True
    approvalStatus: str = 'APPROVED'       # APPROVED, PENDING_APPROVAL, REJECTED
    approvedBy: str = ''
    approvedAt: str = ''
    rejectionReason: str = ''
    verificationNotes: str = ''
    supportingProof: str = ''
    inspectionStatus: str = 'APPROVED_FOR_RETURN'  # APPROVED_FOR_RETURN, PENDING_INSPECTION, REJECTED, DISPATCHED_TO_SUPPLIER, RECEIVED_BY_SUPPLIER, CREDIT_NOTE_PENDING, COMPLETED
    inspectedBy: str = ''
    inspectedAt: str = ''
    packagingCondition: str = 'ORIGINAL_SEALED'
    physicalCondition: str = 'INTACT'
    inspectionResult: str = 'APPROVED_FOR_RETURN'
    inspectionNotes: str = ''
    authorizedBy: str = 'Store Manager'
    status: str = 'COMPLETED'              # COMPLETED, CANCELLED
    notes: str = ''
    attachments: List[str] = field(default_factory=list)
    cancelledReason: str = ''
    cancelledAt: str = ''
    createdAt: str = ''
    updatedAt: str = ''

    @property
    def totalReturnedQuantity(self) -> int:
        return sum(int(it.get('returnQuantity') or it.get('quantity') or 0) for it in (self.items or []))

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> 'PurchaseReturn':
        return cls(
            id=data.get('_id') or data.get('id') or '',
            returnNumber=data.get('returnNumber') or '',
            returnType=data.get('returnType') or 'PARTIAL_PURCHASE_BILL_RETURN',
            purchaseId=data.get('purchaseId') or '',
            purchaseInvoiceNumber=data.get('purchaseInvoiceNumber') or '',
            supplierInvoiceNumber=data.get('supplierInvoiceNumber') or '',
            supplierId=data.get('supplierId') or '',
            supplierName=data.get('supplierName') or '',
            returnDate=data.get('returnDate') or '',
            items=data.get('items') if isinstance(data.get('items'), list) else [],
            totalReturnAmount=parse_money(data.get('totalReturnAmount') if data.get('totalReturnAmount') is not None else data.get('returnAmount')),
            taxAmount=parse_money(data.get('taxAmount')),
            creditNoteNumber=data.get('creditNoteNumber') or '',
            creditNoteDate=data.get('creditNoteDate') or '',
            creditNoteAmount=parse_money(data.get('creditNoteAmount')),
            refundAmount=parse_money(data.get('refundAmount')),
            adjustmentAmount=parse_money(data.get('adjustmentAmount')),
            returnReason=data.get('returnReason') or 'Damaged Medicine',
            settlementMethod=data.get('settlementMethod') or 'CREDIT_NOTE',
            settlementStatus=data.get('settlementStatus') or 'SETTLED',
            settlementReference=data.get('settlementReference') or '',
            isOriginalPurchaseVerified=bool(data.get('isOriginalPurchaseVerified', True)),
            approvalStatus=data.get('approvalStatus') or 'APPROVED',
            approvedBy=data.get('approvedBy') or '',
            approvedAt=data.get('approvedAt') or '',
            rejectionReason=data.get('rejectionReason') or '',
            verificationNotes=data.get('verificationNotes') or '',
            supportingProof=data.get('supportingProof') or '',
            inspectionStatus=data.get('inspectionStatus') or 'APPROVED_FOR_RETURN',
            inspectedBy=data.get('inspectedBy') or '',
            inspectedAt=data.get('inspectedAt') or '',
            packagingCondition=data.get('packagingCondition') or 'ORIGINAL_SEALED',
            physicalCondition=data.get('physicalCondition') or 'INTACT',
            inspectionResult=data.get('inspectionResult') or 'APPROVED_FOR_RETURN',
            inspectionNotes=data.get('inspectionNotes') or '',
            authorizedBy=data.get('authorizedBy') or 'Store Manager',
            status=data.get('status') or 'COMPLETED',
            notes=data.get('notes') or '',
            attachments=data.get('attachments') if isinstance(data.get('attachments'), list) else [],
            cancelledReason=data.get('cancelledReason') or '',
            cancelledAt=data.get('cancelledAt') or '',
            createdAt=data.get('createdAt') or '',
            updatedAt=data.get('updatedAt') or ''
        )

    def to_dict(self) -> Dict[str, Any]:
        return {
            '_id': self.id,
            'id': self.id,
            'returnNumber': self.returnNumber,
            'returnType': self.returnType,
            'purchaseId': self.purchaseId,
            'purchaseInvoiceNumber': self.purchaseInvoiceNumber,
            'supplierInvoiceNumber': self.supplierInvoiceNumber,
            'supplierId': self.supplierId,
            'supplierName': self.supplierName,
            'returnDate': self.returnDate,
            'items': self.items,
            'totalReturnedQuantity': self.totalReturnedQuantity,
            'totalReturnAmount': to_minor_units(self.totalReturnAmount),
            'taxAmount': to_minor_units(self.taxAmount),
            'creditNoteNumber': self.creditNoteNumber,
            'creditNoteDate': self.creditNoteDate,
            'creditNoteAmount': to_minor_units(self.creditNoteAmount),
            'refundAmount': to_minor_units(self.refundAmount),
            'adjustmentAmount': to_minor_units(self.adjustmentAmount),
            'returnReason': self.returnReason,
            'settlementMethod': self.settlementMethod,
            'settlementStatus': self.settlementStatus,
            'settlementReference': self.settlementReference,
            'isOriginalPurchaseVerified': self.isOriginalPurchaseVerified,
            'approvalStatus': self.approvalStatus,
            'approvedBy': self.approvedBy,
            'approvedAt': self.approvedAt,
            'rejectionReason': self.rejectionReason,
            'verificationNotes': self.verificationNotes,
            'supportingProof': self.supportingProof,
            'inspectionStatus': self.inspectionStatus,
            'inspectedBy': self.inspectedBy,
            'inspectedAt': self.inspectedAt,
            'packagingCondition': self.packagingCondition,
            'physicalCondition': self.physicalCondition,
            'inspectionResult': self.inspectionResult,
            'inspectionNotes': self.inspectionNotes,
            'authorizedBy': self.authorizedBy,
            'status': self.status,
            'notes': self.notes,
            'attachments': self.attachments,
            'cancelledReason': self.cancelledReason,
            'cancelledAt': self.cancelledAt,
            'createdAt': self.createdAt,
            'updatedAt': self.updatedAt
        }

@dataclass
class SaleReturn:
    id: str = ''
    returnNumber: str = ''              # e.g. SR-2026-00001
    returnType: str = 'PARTIAL_BILL_RETURN'  # FULL_BILL_RETURN, PARTIAL_BILL_RETURN, SEPARATE_MEDICINE_RETURN
    originalInvoiceNumber: str = ''     # e.g. INV-2026-000001 (or "UNVERIFIED / NO ORIGINAL INVOICE")
    saleId: str = ''
    customerId: str = ''
    customerName: str = 'Walk-in Customer'
    customerMobile: str = ''
    returnDate: str = ''
    items: List[Dict[str, Any]] = field(default_factory=list)
    subtotal: float = 0.0
    taxAmount: float = 0.0
    discountAmount: float = 0.0
    totalReturnAmount: float = 0.0
    refundAmount: float = 0.0
    refundMethod: str = 'CASH'          # CASH, UPI, BANK_TRANSFER, CARD, STORE_CREDIT, CREDIT_NOTE
    refundStatus: str = 'REFUNDED'      # PENDING_APPROVAL, PENDING, PARTIAL, REFUNDED, REJECTED, CANCELLED
    refundReference: str = ''
    returnReason: str = 'Customer Return'
    condition: str = 'SALEABLE'         # SALEABLE, DAMAGED, EXPIRED, QUARANTINED, REJECTED
    isOriginalInvoiceVerified: bool = True
    approvalStatus: str = 'APPROVED'    # APPROVED, PENDING_APPROVAL, REJECTED
    approvedBy: str = ''
    approvedAt: str = ''
    rejectionReason: str = ''
    verificationNotes: str = ''
    supportingProof: str = ''
    inspectionStatus: str = 'COMPLETED' # COMPLETED, PENDING_INSPECTION
    inspectedBy: str = ''
    inspectedAt: str = ''
    authorizedBy: str = 'Administrator'
    status: str = 'COMPLETED'           # COMPLETED, PENDING_APPROVAL, CANCELLED
    notes: str = ''
    cancelledReason: str = ''
    cancelledAt: str = ''
    createdAt: str = ''
    updatedAt: str = ''

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> 'SaleReturn':
        return cls(
            id=data.get('_id') or data.get('id') or '',
            returnNumber=data.get('returnNumber') or '',
            returnType=data.get('returnType') or 'PARTIAL_BILL_RETURN',
            originalInvoiceNumber=data.get('originalInvoiceNumber') or data.get('invoiceNumber') or '',
            saleId=data.get('saleId') or '',
            customerId=data.get('customerId') or '',
            customerName=data.get('customerName') or 'Walk-in Customer',
            customerMobile=data.get('customerMobile') or data.get('customerPhone') or '',
            returnDate=data.get('returnDate') or '',
            items=data.get('items') if isinstance(data.get('items'), list) else [],
            subtotal=parse_money(data.get('subtotal')),
            taxAmount=parse_money(data.get('taxAmount')),
            discountAmount=parse_money(data.get('discountAmount')),
            totalReturnAmount=parse_money(data.get('totalReturnAmount') if data.get('totalReturnAmount') is not None else data.get('returnAmount')),
            refundAmount=parse_money(data.get('refundAmount')),
            refundMethod=data.get('refundMethod') or 'CASH',
            refundStatus=data.get('refundStatus') or 'REFUNDED',
            refundReference=data.get('refundReference') or '',
            returnReason=data.get('returnReason') or 'Customer Return',
            condition=data.get('condition') or 'SALEABLE',
            isOriginalInvoiceVerified=bool(data.get('isOriginalInvoiceVerified', True)),
            approvalStatus=data.get('approvalStatus') or 'APPROVED',
            approvedBy=data.get('approvedBy') or '',
            approvedAt=data.get('approvedAt') or '',
            rejectionReason=data.get('rejectionReason') or '',
            verificationNotes=data.get('verificationNotes') or '',
            supportingProof=data.get('supportingProof') or '',
            inspectionStatus=data.get('inspectionStatus') or 'COMPLETED',
            inspectedBy=data.get('inspectedBy') or '',
            inspectedAt=data.get('inspectedAt') or '',
            authorizedBy=data.get('authorizedBy') or 'Administrator',
            status=data.get('status') or 'COMPLETED',
            notes=data.get('notes') or '',
            cancelledReason=data.get('cancelledReason') or '',
            cancelledAt=data.get('cancelledAt') or '',
            createdAt=data.get('createdAt') or '',
            updatedAt=data.get('updatedAt') or ''
        )

    def to_dict(self) -> Dict[str, Any]:
        return {
            '_id': self.id,
            'id': self.id,
            'returnNumber': self.returnNumber,
            'returnType': self.returnType,
            'originalInvoiceNumber': self.originalInvoiceNumber,
            'saleId': self.saleId,
            'customerId': self.customerId,
            'customerName': self.customerName,
            'customerMobile': self.customerMobile,
            'returnDate': self.returnDate,
            'items': self.items,
            'subtotal': to_minor_units(self.subtotal),
            'taxAmount': to_minor_units(self.taxAmount),
            'discountAmount': to_minor_units(self.discountAmount),
            'totalReturnAmount': to_minor_units(self.totalReturnAmount),
            'refundAmount': to_minor_units(self.refundAmount),
            'refundMethod': self.refundMethod,
            'refundStatus': self.refundStatus,
            'refundReference': self.refundReference,
            'returnReason': self.returnReason,
            'condition': self.condition,
            'isOriginalInvoiceVerified': self.isOriginalInvoiceVerified,
            'approvalStatus': self.approvalStatus,
            'approvedBy': self.approvedBy,
            'approvedAt': self.approvedAt,
            'rejectionReason': self.rejectionReason,
            'verificationNotes': self.verificationNotes,
            'supportingProof': self.supportingProof,
            'inspectionStatus': self.inspectionStatus,
            'inspectedBy': self.inspectedBy,
            'inspectedAt': self.inspectedAt,
            'authorizedBy': self.authorizedBy,
            'status': self.status,
            'notes': self.notes,
            'cancelledReason': self.cancelledReason,
            'cancelledAt': self.cancelledAt,
            'createdAt': self.createdAt,
            'updatedAt': self.updatedAt
        }

@dataclass
class PurchaseOrder:
    id: str = ''
    poNumber: str = ''
    supplierId: str = ''
    supplierName: str = ''
    orderDate: str = ''
    expectedDeliveryDate: str = ''
    items: List[Dict[str, Any]] = field(default_factory=list)
    subtotal: float = 0.0
    taxAmount: float = 0.0
    totalAmount: float = 0.0
    status: str = 'PENDING'
    convertedPurchaseId: str = ''
    notes: str = ''
    createdAt: str = ''
    updatedAt: str = ''

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> 'PurchaseOrder':
        return cls(
            id=data.get('_id') or data.get('id') or '',
            poNumber=data.get('poNumber') or '',
            supplierId=data.get('supplierId') or '',
            supplierName=data.get('supplierName') or '',
            orderDate=data.get('orderDate') or '',
            expectedDeliveryDate=data.get('expectedDeliveryDate') or '',
            items=data.get('items') if isinstance(data.get('items'), list) else [],
            subtotal=parse_money(data.get('subtotal')),
            taxAmount=parse_money(data.get('taxAmount')),
            totalAmount=parse_money(data.get('totalAmount')),
            status=data.get('status') or 'PENDING',
            convertedPurchaseId=data.get('convertedPurchaseId') or '',
            notes=data.get('notes') or '',
            createdAt=data.get('createdAt') or '',
            updatedAt=data.get('updatedAt') or ''
        )

    def to_dict(self) -> Dict[str, Any]:
        return {
            '_id': self.id,
            'id': self.id,
            'poNumber': self.poNumber,
            'supplierId': self.supplierId,
            'supplierName': self.supplierName,
            'orderDate': self.orderDate,
            'expectedDeliveryDate': self.expectedDeliveryDate,
            'items': self.items,
            'subtotal': to_minor_units(self.subtotal),
            'taxAmount': to_minor_units(self.taxAmount),
            'totalAmount': to_minor_units(self.totalAmount),
            'status': self.status,
            'convertedPurchaseId': self.convertedPurchaseId,
            'notes': self.notes,
            'createdAt': self.createdAt,
            'updatedAt': self.updatedAt
        }


@dataclass
class Settings:
    id: str = 'system_settings'
    shopName: str = 'Ankur Store'
    shopAddress: str = '101 Health Avenue, Pune, MH 411038'
    shopPhone: str = '+91 98765 43210'
    shopEmail: str = 'contact@aarogyampharma.com'
    shopGstin: str = '27ABCDE1234F1Z5'
    shopDrugLicense: str = 'MH-PUN-123456 / MH-PUN-789012'
    invoicePrefix: str = 'INV-2026-'
    isTaxInclusive: bool = True
    defaultGstRate: float = 12.0
    enableRoundOff: bool = True
    defaultPaymentMode: str = 'CASH'
    allowNegativeStock: bool = False
    fefoBatchSelection: bool = True
    lowStockAlertThreshold: int = 15
    expiryWarningDaysTier1: int = 7
    expiryWarningDaysTier2: int = 30
    expiryWarningDaysTier3: int = 60
    expiryWarningDaysTier4: int = 90
    printerName: str = 'Thermal Printer 80mm'
    paperSize: str = '80mm'
    receiptCopies: int = 1
    autoPrintOnSave: bool = True
    receiptFooter: str = 'Wishing you speedy recovery! Medicines sold cannot be returned without bill.'
    theme: str = 'EMERALD_CLEAN'
    backupDirectory: str = './backups'
    autoBackupEnabled: bool = True

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> 'Settings':
        return cls(
            id=data.get('_id') or 'system_settings',
            shopName=data.get('shopName') or 'Aarogyam Pharmacy & Medical Store',
            shopAddress=data.get('shopAddress') or '',
            shopPhone=data.get('shopPhone') or '',
            shopEmail=data.get('shopEmail') or '',
            shopGstin=data.get('shopGstin') or '',
            shopDrugLicense=data.get('shopDrugLicense') or '',
            invoicePrefix=data.get('invoicePrefix') or 'INV-2026-',
            isTaxInclusive=str(data.get('isTaxInclusive', 'true')).lower() in ['true', '1'],
            defaultGstRate=float(data.get('defaultGstRate') or 12.0),
            enableRoundOff=str(data.get('enableRoundOff', 'true')).lower() in ['true', '1'],
            defaultPaymentMode=data.get('defaultPaymentMode') or 'CASH',
            allowNegativeStock=str(data.get('allowNegativeStock', 'false')).lower() in ['true', '1'],
            fefoBatchSelection=str(data.get('fefoBatchSelection', 'true')).lower() in ['true', '1'],
            lowStockAlertThreshold=int(data.get('lowStockAlertThreshold') or 15),
            expiryWarningDaysTier1=int(data.get('expiryWarningDaysTier1') or 7),
            expiryWarningDaysTier2=int(data.get('expiryWarningDaysTier2') or 30),
            expiryWarningDaysTier3=int(data.get('expiryWarningDaysTier3') or 60),
            expiryWarningDaysTier4=int(data.get('expiryWarningDaysTier4') or 90),
            printerName=data.get('printerName') or 'Thermal Printer 80mm',
            paperSize=data.get('paperSize') or '80mm',
            receiptCopies=int(data.get('receiptCopies') or 1),
            autoPrintOnSave=str(data.get('autoPrintOnSave', 'true')).lower() in ['true', '1'],
            receiptFooter=data.get('receiptFooter') or 'Wishing you speedy recovery!',
            theme=data.get('theme') or 'EMERALD_CLEAN',
            backupDirectory=data.get('backupDirectory') or './backups',
            autoBackupEnabled=str(data.get('autoBackupEnabled', 'true')).lower() in ['true', '1']
        )

    def to_dict(self) -> Dict[str, Any]:
        return {
            '_id': 'system_settings',
            'shopName': self.shopName,
            'shopAddress': self.shopAddress,
            'shopPhone': self.shopPhone,
            'shopEmail': self.shopEmail,
            'shopGstin': self.shopGstin,
            'shopDrugLicense': self.shopDrugLicense,
            'invoicePrefix': self.invoicePrefix,
            'isTaxInclusive': 'true' if self.isTaxInclusive else 'false',
            'defaultGstRate': f'{self.defaultGstRate:.2f}',
            'enableRoundOff': 'true' if self.enableRoundOff else 'false',
            'defaultPaymentMode': self.defaultPaymentMode,
            'allowNegativeStock': 'true' if self.allowNegativeStock else 'false',
            'fefoBatchSelection': 'true' if self.fefoBatchSelection else 'false',
            'lowStockAlertThreshold': str(self.lowStockAlertThreshold),
            'expiryWarningDaysTier1': str(self.expiryWarningDaysTier1),
            'expiryWarningDaysTier2': str(self.expiryWarningDaysTier2),
            'expiryWarningDaysTier3': str(self.expiryWarningDaysTier3),
            'expiryWarningDaysTier4': str(self.expiryWarningDaysTier4),
            'printerName': self.printerName,
            'paperSize': self.paperSize,
            'receiptCopies': str(self.receiptCopies),
            'autoPrintOnSave': 'true' if self.autoPrintOnSave else 'false',
            'receiptFooter': self.receiptFooter,
            'theme': self.theme,
            'backupDirectory': self.backupDirectory,
            'autoBackupEnabled': 'true' if self.autoBackupEnabled else 'false',
            'lastSyncTimestamp': datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
        }

@dataclass
class User:
    id: str = ''
    staffId: str = ''
    employeeId: str = ''
    username: str = ''
    firstName: str = ''
    middleName: str = ''
    lastName: str = ''
    fullName: str = ''
    gender: str = ''
    dateOfBirth: str = ''
    mobile: str = ''
    alternateMobile: str = ''
    phone: str = ''
    email: str = ''
    residentialAddress: str = ''
    city: str = ''
    state: str = ''
    country: str = 'India'
    pinCode: str = ''
    profilePhoto: str = ''
    department: str = ''
    designation: str = ''
    joiningDate: str = ''
    employmentType: str = 'Full Time'  # Full Time, Part Time, Contract, Temporary
    employmentStatus: str = 'Active'   # Active, Inactive, Suspended, Resigned, Terminated
    reportingManager: str = ''
    branch: str = ''
    employeeNotes: str = ''
    role: str = 'CASHIER'
    accountStatus: str = 'Active'      # Active, Inactive, Suspended
    accountExpiryDate: str = ''
    passwordChangeRequired: bool = False
    passwordHash: str = ''
    passwordSalt: str = ''
    isActive: bool = True
    failedLoginAttempts: int = 0
    lastLogin: str = ''
    lastActivity: str = ''
    createdBy: str = ''
    updatedBy: str = ''
    createdAt: str = ''
    updatedAt: str = ''

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> 'User':
        first = data.get('firstName') or ''
        middle = data.get('middleName') or ''
        last = data.get('lastName') or ''
        full = data.get('fullName') or ''
        if not full and (first or last):
            parts = [p for p in [first, middle, last] if p]
            full = ' '.join(parts)

        phone_val = data.get('mobile') or data.get('phone') or ''
        emp_status = data.get('employmentStatus') or ('Active' if str(data.get('isActive', 'true')).lower() in ['true', '1'] else 'Inactive')
        acc_status = data.get('accountStatus') or ('Active' if str(data.get('isActive', 'true')).lower() in ['true', '1'] else 'Inactive')
        
        is_active_bool = str(data.get('isActive', 'true')).lower() in ['true', '1']
        if acc_status != 'Active' or emp_status in ['Inactive', 'Suspended', 'Resigned', 'Terminated']:
            is_active_bool = False

        return cls(
            id=data.get('_id') or data.get('id') or '',
            staffId=data.get('staffId') or '',
            employeeId=data.get('employeeId') or '',
            username=data.get('username') or data.get('email') or '',
            firstName=first,
            middleName=middle,
            lastName=last,
            fullName=full or data.get('username') or '',
            gender=data.get('gender') or '',
            dateOfBirth=data.get('dateOfBirth') or '',
            mobile=phone_val,
            alternateMobile=data.get('alternateMobile') or '',
            phone=phone_val,
            email=data.get('email') or '',
            residentialAddress=data.get('residentialAddress') or data.get('address') or '',
            city=data.get('city') or '',
            state=data.get('state') or '',
            country=data.get('country') or 'India',
            pinCode=data.get('pinCode') or '',
            profilePhoto=data.get('profilePhoto') or '',
            department=data.get('department') or '',
            designation=data.get('designation') or '',
            joiningDate=data.get('joiningDate') or '',
            employmentType=data.get('employmentType') or 'Full Time',
            employmentStatus=emp_status,
            reportingManager=data.get('reportingManager') or '',
            branch=data.get('branch') or '',
            employeeNotes=data.get('employeeNotes') or data.get('notes') or '',
            role=data.get('role') or 'CASHIER',
            accountStatus=acc_status,
            accountExpiryDate=data.get('accountExpiryDate') or '',
            passwordChangeRequired=bool(data.get('passwordChangeRequired', False)),
            passwordHash=data.get('passwordHash') or '',
            passwordSalt=data.get('passwordSalt') or '',
            isActive=is_active_bool,
            failedLoginAttempts=int(data.get('failedLoginAttempts') or 0),
            lastLogin=data.get('lastLogin') or '',
            lastActivity=data.get('lastActivity') or '',
            createdBy=data.get('createdBy') or '',
            updatedBy=data.get('updatedBy') or '',
            createdAt=data.get('createdAt') or '',
            updatedAt=data.get('updatedAt') or ''
        )

    def to_dict(self) -> Dict[str, Any]:
        return {
            '_id': self.id,
            'id': self.id,
            'staffId': self.staffId,
            'employeeId': self.employeeId,
            'username': self.username,
            'firstName': self.firstName,
            'middleName': self.middleName,
            'lastName': self.lastName,
            'fullName': self.fullName,
            'gender': self.gender,
            'dateOfBirth': self.dateOfBirth,
            'mobile': self.mobile,
            'alternateMobile': self.alternateMobile,
            'phone': self.phone or self.mobile,
            'email': self.email,
            'residentialAddress': self.residentialAddress,
            'city': self.city,
            'state': self.state,
            'country': self.country,
            'pinCode': self.pinCode,
            'profilePhoto': self.profilePhoto,
            'department': self.department,
            'designation': self.designation,
            'joiningDate': self.joiningDate,
            'employmentType': self.employmentType,
            'employmentStatus': self.employmentStatus,
            'reportingManager': self.reportingManager,
            'branch': self.branch,
            'employeeNotes': self.employeeNotes,
            'role': self.role,
            'accountStatus': self.accountStatus,
            'accountExpiryDate': self.accountExpiryDate,
            'passwordChangeRequired': self.passwordChangeRequired,
            'passwordHash': self.passwordHash,
            'passwordSalt': self.passwordSalt,
            'isActive': 'true' if self.isActive else 'false',
            'failedLoginAttempts': str(self.failedLoginAttempts),
            'lastLogin': self.lastLogin,
            'lastActivity': self.lastActivity,
            'createdBy': self.createdBy,
            'updatedBy': self.updatedBy,
            'createdAt': self.createdAt,
            'updatedAt': self.updatedAt
        }

@dataclass
class ApplicationModule:
    id: str = ''
    name: str = ''
    category: str = 'General'
    description: str = ''
    icon: str = 'Layout'
    isEnabled: bool = True
    isSystemCritical: bool = False
    dependencies: List[str] = field(default_factory=list)
    createdAt: str = ''
    updatedAt: str = ''
    lastStatusChangedBy: str = ''
    lastStatusChangeReason: str = ''

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> 'ApplicationModule':
        return cls(
            id=data.get('id') or data.get('_id') or '',
            name=data.get('name') or '',
            category=data.get('category') or 'General',
            description=data.get('description') or '',
            icon=data.get('icon') or 'Layout',
            isEnabled=bool(data.get('isEnabled', True)),
            isSystemCritical=bool(data.get('isSystemCritical', False)),
            dependencies=list(data.get('dependencies') or []),
            createdAt=data.get('createdAt') or '',
            updatedAt=data.get('updatedAt') or '',
            lastStatusChangedBy=data.get('lastStatusChangedBy') or '',
            lastStatusChangeReason=data.get('lastStatusChangeReason') or ''
        )

    def to_dict(self) -> Dict[str, Any]:
        return {
            'id': self.id,
            '_id': self.id,
            'name': self.name,
            'category': self.category,
            'description': self.description,
            'icon': self.icon,
            'isEnabled': self.isEnabled,
            'isSystemCritical': self.isSystemCritical,
            'dependencies': self.dependencies,
            'createdAt': self.createdAt,
            'updatedAt': self.updatedAt,
            'lastStatusChangedBy': self.lastStatusChangedBy,
            'lastStatusChangeReason': self.lastStatusChangeReason
        }

@dataclass
class Role:
    id: str = ''
    name: str = ''
    code: str = ''
    description: str = ''
    department: str = ''
    category: str = ''
    status: str = 'ACTIVE'
    isBuiltIn: bool = False
    createdBy: str = 'SYSTEM'
    createdAt: str = ''
    updatedAt: str = ''

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> 'Role':
        r_id = data.get('id') or data.get('_id') or ''
        return cls(
            id=r_id,
            name=data.get('name') or '',
            code=data.get('code') or r_id,
            description=data.get('description') or '',
            department=data.get('department') or '',
            category=data.get('category') or '',
            status=data.get('status') or 'ACTIVE',
            isBuiltIn=bool(data.get('isBuiltIn', False)),
            createdBy=data.get('createdBy') or 'SYSTEM',
            createdAt=data.get('createdAt') or '',
            updatedAt=data.get('updatedAt') or ''
        )

    def to_dict(self) -> Dict[str, Any]:
        return {
            'id': self.id,
            '_id': self.id,
            'name': self.name,
            'code': self.code or self.id,
            'description': self.description,
            'department': self.department,
            'category': self.category,
            'status': self.status,
            'isBuiltIn': self.isBuiltIn,
            'createdBy': self.createdBy,
            'createdAt': self.createdAt,
            'updatedAt': self.updatedAt
        }

@dataclass
class RolePermission:
    roleId: str = ''
    moduleId: str = ''
    actions: List[str] = field(default_factory=list)
    updatedAt: str = ''

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> 'RolePermission':
        return cls(
            roleId=data.get('roleId') or '',
            moduleId=data.get('moduleId') or '',
            actions=list(data.get('actions') or []),
            updatedAt=data.get('updatedAt') or ''
        )

    def to_dict(self) -> Dict[str, Any]:
        return {
            'roleId': self.roleId,
            'moduleId': self.moduleId,
            'actions': self.actions,
            'updatedAt': self.updatedAt
        }

@dataclass
class UserPermissionOverride:
    id: str = ''
    userId: str = ''
    moduleId: str = ''
    action: str = ''
    effect: str = 'ALLOW'  # 'ALLOW' or 'DENY'
    reason: str = ''
    grantedBy: str = ''
    grantedAt: str = ''

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> 'UserPermissionOverride':
        return cls(
            id=data.get('id') or data.get('_id') or '',
            userId=data.get('userId') or '',
            moduleId=data.get('moduleId') or '',
            action=data.get('action') or '',
            effect=str(data.get('effect') or 'ALLOW').upper(),
            reason=data.get('reason') or '',
            grantedBy=data.get('grantedBy') or '',
            grantedAt=data.get('grantedAt') or ''
        )

    def to_dict(self) -> Dict[str, Any]:
        return {
            'id': self.id,
            '_id': self.id,
            'userId': self.userId,
            'moduleId': self.moduleId,
            'action': self.action,
            'effect': self.effect,
            'reason': self.reason,
            'grantedBy': self.grantedBy,
            'grantedAt': self.grantedAt
        }

@dataclass
class AuthorizationAuditLog:
    id: str = ''
    timestamp: str = ''
    userId: str = ''
    username: str = ''
    action: str = ''
    moduleId: str = ''
    previousValue: str = ''
    newValue: str = ''
    result: str = 'SUCCESS'  # 'SUCCESS' or 'DENIED'
    reason: str = ''
    ipAddress: str = ''

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> 'AuthorizationAuditLog':
        return cls(
            id=data.get('id') or data.get('_id') or '',
            timestamp=data.get('timestamp') or '',
            userId=data.get('userId') or '',
            username=data.get('username') or '',
            action=data.get('action') or '',
            moduleId=data.get('moduleId') or '',
            previousValue=str(data.get('previousValue') or ''),
            newValue=str(data.get('newValue') or ''),
            result=data.get('result') or 'SUCCESS',
            reason=data.get('reason') or '',
            ipAddress=data.get('ipAddress') or ''
        )

    def to_dict(self) -> Dict[str, Any]:
        return {
            'id': self.id,
            '_id': self.id,
            'timestamp': self.timestamp,
            'userId': self.userId,
            'username': self.username,
            'action': self.action,
            'moduleId': self.moduleId,
            'previousValue': self.previousValue,
            'newValue': self.newValue,
            'result': self.result,
            'reason': self.reason,
            'ipAddress': self.ipAddress
        }


# ============================================================================
# Dynamic Form Builder, Submodules & Field-Level Access Control Models
# ============================================================================

@dataclass
class SubmoduleDefinition:
    id: str = ''
    moduleId: str = ''
    code: str = ''
    name: str = ''
    description: str = ''
    isEnabled: bool = True
    displayOrder: int = 0
    isSystemCritical: bool = False

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> 'SubmoduleDefinition':
        return cls(
            id=data.get('id') or f"{data.get('moduleId')}.{data.get('code')}",
            moduleId=data.get('moduleId') or '',
            code=data.get('code') or '',
            name=data.get('name') or '',
            description=data.get('description') or '',
            isEnabled=data.get('isEnabled', True) is not False,
            displayOrder=int(data.get('displayOrder') or 0),
            isSystemCritical=bool(data.get('isSystemCritical', False))
        )

    def to_dict(self) -> Dict[str, Any]:
        return {
            'id': self.id or f"{self.moduleId}.{self.code}",
            '_id': self.id or f"{self.moduleId}.{self.code}",
            'moduleId': self.moduleId,
            'code': self.code,
            'name': self.name,
            'description': self.description,
            'isEnabled': self.isEnabled,
            'displayOrder': self.displayOrder,
            'isSystemCritical': self.isSystemCritical
        }


@dataclass
class RoleSubmoduleAccess:
    id: str = ''
    roleId: str = ''
    moduleId: str = ''
    submoduleCode: str = ''
    isAllowed: bool = True
    updatedAt: str = ''

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> 'RoleSubmoduleAccess':
        return cls(
            id=data.get('id') or f"{data.get('roleId')}_{data.get('moduleId')}_{data.get('submoduleCode')}",
            roleId=(data.get('roleId') or '').upper().strip(),
            moduleId=data.get('moduleId') or '',
            submoduleCode=data.get('submoduleCode') or '',
            isAllowed=data.get('isAllowed', True) is not False,
            updatedAt=data.get('updatedAt') or ''
        )

    def to_dict(self) -> Dict[str, Any]:
        return {
            'id': self.id or f"{self.roleId}_{self.moduleId}_{self.submoduleCode}",
            'roleId': self.roleId,
            'moduleId': self.moduleId,
            'submoduleCode': self.submoduleCode,
            'isAllowed': self.isAllowed,
            'updatedAt': self.updatedAt
        }


@dataclass
class StaffSubmoduleAccess:
    id: str = ''
    staffId: str = ''
    moduleId: str = ''
    submoduleCode: str = ''
    effect: str = 'ALLOW'  # 'ALLOW' or 'DENY'
    reason: str = ''
    grantedBy: str = ''
    grantedAt: str = ''

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> 'StaffSubmoduleAccess':
        return cls(
            id=data.get('id') or f"subovr_{data.get('staffId')}_{data.get('submoduleCode')}",
            staffId=data.get('staffId') or '',
            moduleId=data.get('moduleId') or '',
            submoduleCode=data.get('submoduleCode') or '',
            effect=str(data.get('effect') or 'ALLOW').upper().strip(),
            reason=data.get('reason') or '',
            grantedBy=data.get('grantedBy') or '',
            grantedAt=data.get('grantedAt') or ''
        )

    def to_dict(self) -> Dict[str, Any]:
        return {
            'id': self.id,
            'staffId': self.staffId,
            'moduleId': self.moduleId,
            'submoduleCode': self.submoduleCode,
            'effect': self.effect,
            'reason': self.reason,
            'grantedBy': self.grantedBy,
            'grantedAt': self.grantedAt
        }


@dataclass
class FormDefinition:
    id: str = ''
    moduleCode: str = ''
    formCode: str = ''
    formName: str = ''
    description: str = ''
    version: int = 1
    isActive: bool = True
    columns: int = 2
    createdAt: str = ''
    updatedAt: str = ''
    updatedBy: str = ''
    publishedAt: str = ''
    publishedBy: str = ''
    draftSnapshot: Dict[str, Any] = field(default_factory=dict)

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> 'FormDefinition':
        return cls(
            id=data.get('id') or data.get('formCode') or '',
            moduleCode=data.get('moduleCode') or '',
            formCode=data.get('formCode') or '',
            formName=data.get('formName') or '',
            description=data.get('description') or '',
            version=int(data.get('version') or 1),
            isActive=data.get('isActive', True) is not False,
            columns=int(data.get('columns') or 2),
            createdAt=data.get('createdAt') or '',
            updatedAt=data.get('updatedAt') or '',
            updatedBy=data.get('updatedBy') or '',
            publishedAt=data.get('publishedAt') or '',
            publishedBy=data.get('publishedBy') or '',
            draftSnapshot=dict(data.get('draftSnapshot') or {})
        )

    def to_dict(self) -> Dict[str, Any]:
        return {
            'id': self.id or self.formCode,
            '_id': self.id or self.formCode,
            'moduleCode': self.moduleCode,
            'formCode': self.formCode,
            'formName': self.formName,
            'description': self.description,
            'version': self.version,
            'isActive': self.isActive,
            'columns': self.columns,
            'createdAt': self.createdAt,
            'updatedAt': self.updatedAt,
            'updatedBy': self.updatedBy,
            'publishedAt': self.publishedAt,
            'publishedBy': self.publishedBy,
            'draftSnapshot': self.draftSnapshot
        }


@dataclass
class FormSection:
    id: str = ''
    formId: str = ''
    sectionCode: str = ''
    sectionName: str = ''
    description: str = ''
    displayOrder: int = 0
    isCustom: bool = False
    isActive: bool = True
    isCollapsible: bool = True
    columns: int = 2

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> 'FormSection':
        return cls(
            id=data.get('id') or f"{data.get('formId')}_{data.get('sectionCode')}",
            formId=data.get('formId') or '',
            sectionCode=data.get('sectionCode') or '',
            sectionName=data.get('sectionName') or '',
            description=data.get('description') or '',
            displayOrder=int(data.get('displayOrder') or 0),
            isCustom=bool(data.get('isCustom', False)),
            isActive=data.get('isActive', True) is not False,
            isCollapsible=data.get('isCollapsible', True) is not False,
            columns=int(data.get('columns') or 2)
        )

    def to_dict(self) -> Dict[str, Any]:
        return {
            'id': self.id,
            '_id': self.id,
            'formId': self.formId,
            'sectionCode': self.sectionCode,
            'sectionName': self.sectionName,
            'description': self.description,
            'displayOrder': self.displayOrder,
            'isCustom': self.isCustom,
            'isActive': self.isActive,
            'isCollapsible': self.isCollapsible,
            'columns': self.columns
        }


@dataclass
class FormField:
    id: str = ''
    formId: str = ''
    sectionId: str = ''
    fieldKey: str = ''
    fieldLabel: str = ''
    fieldType: str = 'short_text'
    description: str = ''
    placeholder: str = ''
    defaultValue: Any = None
    helpText: str = ''
    isRequired: bool = False
    isVisible: bool = True
    isReadOnly: bool = False
    isRestricted: bool = False
    isCustom: bool = False
    isActive: bool = True
    isLocked: bool = False
    isPrimaryKey: bool = False
    isSystemCritical: bool = False
    lockReason: str = ''
    isInLayout: bool = True
    displayOrder: int = 0
    columnWidth: str = 'half'  # 'full', 'half', 'third'
    options: List[Dict[str, Any]] = field(default_factory=list)
    validationRules: Dict[str, Any] = field(default_factory=dict)
    rolesAllowed: List[str] = field(default_factory=list)
    staffAllowed: List[str] = field(default_factory=list)
    isSearchable: bool = True
    isFilterable: bool = True
    isExportable: bool = True
    isReportable: bool = False

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> 'FormField':
        return cls(
            id=data.get('id') or f"{data.get('formId')}_{data.get('fieldKey')}",
            formId=data.get('formId') or '',
            sectionId=data.get('sectionId') or '',
            fieldKey=data.get('fieldKey') or '',
            fieldLabel=data.get('fieldLabel') or '',
            fieldType=data.get('fieldType') or 'short_text',
            description=data.get('description') or '',
            placeholder=data.get('placeholder') or '',
            defaultValue=data.get('defaultValue'),
            helpText=data.get('helpText') or '',
            isRequired=bool(data.get('isRequired', False)),
            isVisible=data.get('isVisible', True) is not False,
            isReadOnly=bool(data.get('isReadOnly', False)),
            isRestricted=bool(data.get('isRestricted', False)),
            isCustom=bool(data.get('isCustom', False)),
            isActive=data.get('isActive', True) is not False,
            isLocked=bool(data.get('isLocked', False)),
            isPrimaryKey=bool(data.get('isPrimaryKey', False)),
            isSystemCritical=bool(data.get('isSystemCritical', False)),
            lockReason=data.get('lockReason') or '',
            isInLayout=data.get('isInLayout', True) is not False,
            displayOrder=int(data.get('displayOrder') or 0),
            columnWidth=data.get('columnWidth') or 'half',
            options=list(data.get('options') or []),
            validationRules=dict(data.get('validationRules') or {}),
            rolesAllowed=list(data.get('rolesAllowed') or []),
            staffAllowed=list(data.get('staffAllowed') or []),
            isSearchable=data.get('isSearchable', True) is not False,
            isFilterable=data.get('isFilterable', True) is not False,
            isExportable=data.get('isExportable', True) is not False,
            isReportable=bool(data.get('isReportable', False))
        )

    def to_dict(self) -> Dict[str, Any]:
        return {
            'id': self.id,
            '_id': self.id,
            'formId': self.formId,
            'sectionId': self.sectionId,
            'fieldKey': self.fieldKey,
            'fieldLabel': self.fieldLabel,
            'fieldType': self.fieldType,
            'description': self.description,
            'placeholder': self.placeholder,
            'defaultValue': self.defaultValue,
            'helpText': self.helpText,
            'isRequired': self.isRequired,
            'isVisible': self.isVisible,
            'isReadOnly': self.isReadOnly,
            'isRestricted': self.isRestricted,
            'isCustom': self.isCustom,
            'isActive': self.isActive,
            'isLocked': self.isLocked,
            'isPrimaryKey': self.isPrimaryKey,
            'isSystemCritical': self.isSystemCritical,
            'lockReason': self.lockReason,
            'isInLayout': self.isInLayout,
            'displayOrder': self.displayOrder,
            'columnWidth': self.columnWidth,
            'options': self.options,
            'validationRules': self.validationRules,
            'rolesAllowed': self.rolesAllowed,
            'staffAllowed': self.staffAllowed,
            'isSearchable': self.isSearchable,
            'isFilterable': self.isFilterable,
            'isExportable': self.isExportable,
            'isReportable': self.isReportable
        }


@dataclass
class FieldPermission:
    id: str = ''
    formId: str = ''
    fieldKey: str = ''
    roleId: Optional[str] = None
    staffId: Optional[str] = None
    canView: bool = True
    canAdd: bool = True
    canEdit: bool = True
    canExport: bool = True
    isRestricted: bool = False
    isRequired: bool = False
    updatedBy: str = ''
    updatedAt: str = ''

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> 'FieldPermission':
        target = data.get('staffId') or (data.get('roleId') or '').upper().strip()
        fid = data.get('id') or f"fldperm_{data.get('formId')}_{data.get('fieldKey')}_{target}"
        return cls(
            id=fid,
            formId=data.get('formId') or '',
            fieldKey=data.get('fieldKey') or '',
            roleId=(data.get('roleId') or '').upper().strip() if data.get('roleId') else None,
            staffId=data.get('staffId') or None,
            canView=data.get('canView', True) is not False,
            canAdd=data.get('canAdd', True) is not False,
            canEdit=data.get('canEdit', True) is not False,
            canExport=data.get('canExport', True) is not False,
            isRestricted=bool(data.get('isRestricted', False)),
            isRequired=bool(data.get('isRequired', False)),
            updatedBy=data.get('updatedBy') or '',
            updatedAt=data.get('updatedAt') or ''
        )

    def to_dict(self) -> Dict[str, Any]:
        return {
            'id': self.id,
            'formId': self.formId,
            'fieldKey': self.fieldKey,
            'roleId': self.roleId,
            'staffId': self.staffId,
            'canView': self.canView,
            'canAdd': self.canAdd,
            'canEdit': self.canEdit,
            'canExport': self.canExport,
            'isRestricted': self.isRestricted,
            'isRequired': self.isRequired,
            'updatedBy': self.updatedBy,
            'updatedAt': self.updatedAt
        }


@dataclass
class FormConfigurationHistory:
    id: str = ''
    formId: str = ''
    version: int = 1
    snapshot: Dict[str, Any] = field(default_factory=dict)
    changedBy: str = ''
    changedAt: str = ''
    changeSummary: str = ''

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> 'FormConfigurationHistory':
        return cls(
            id=data.get('id') or '',
            formId=data.get('formId') or '',
            version=int(data.get('version') or 1),
            snapshot=dict(data.get('snapshot') or {}),
            changedBy=data.get('changedBy') or '',
            changedAt=data.get('changedAt') or '',
            changeSummary=data.get('changeSummary') or ''
        )

    def to_dict(self) -> Dict[str, Any]:
        return {
            'id': self.id,
            'formId': self.formId,
            'version': self.version,
            'snapshot': self.snapshot,
            'changedBy': self.changedBy,
            'changedAt': self.changedAt,
            'changeSummary': self.changeSummary
        }


