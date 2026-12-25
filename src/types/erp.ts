export type Language = 'so' | 'en';
export type ThemeMode = 'light' | 'dark';

export type UserRole =
  | 'owner'
  | 'general_manager'
  | 'branch_manager'
  | 'sales_staff'
  | 'storekeeper'
  | 'accountant'
  | 'hr_manager'
  | 'customer';

export type TextileCategory = 'Baariga' | 'Karbasarka' | 'Gorgorad';

export type RollStatus =
  | 'in_transit'
  | 'received'
  | 'available'
  | 'reserved'
  | 'sold'
  | 'returned'
  | 'damaged';

export type POStatus =
  | 'draft'
  | 'pending_approval'
  | 'approved'
  | 'ordered'
  | 'partially_received'
  | 'received'
  | 'cancelled';

export type ShipmentStatus = 'in_transit' | 'arrived' | 'received';
export type AllocationMethod = 'equal_per_roll' | 'value_proportion';
export type SaleType = 'cash' | 'credit' | 'partial';
export type PaymentStatus = 'paid' | 'partially_paid' | 'unpaid';
export type InvoiceStatus = 'pending_approval' | 'confirmed' | 'returned' | 'cancelled';
export type AccountType = 'asset' | 'liability' | 'equity' | 'revenue' | 'cogs' | 'expense';

export type ERPView =
  | 'dashboard'
  | 'branches'
  | 'inventory'
  | 'imports'
  | 'sales'
  | 'customers'
  | 'finance'
  | 'ai'
  | 'settings';

export interface UserProfile {
  id: string;
  uid: string;
  displayName: string;
  email: string;
  role: UserRole;
  branchId?: string | null;
  status: 'active' | 'inactive';
  createdAt?: string;
  updatedAt?: string;
}

export interface Branch {
  id: string;
  code: string;
  name: string;
  city: string;
  address?: string;
  phone?: string;
  managerName?: string;
  status: 'active' | 'inactive';
  createdBy: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Warehouse {
  id: string;
  code: string;
  name: string;
  branchId: string;
  location?: string;
  status: 'active' | 'inactive';
  createdBy: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Product {
  id: string;
  sku: string;
  barcode: string;
  name: string;
  category: TextileCategory;
  fabricType?: string;
  color?: string;
  pattern?: string;
  description?: string;
  imageUrl?: string;
  purchasePriceUsd: number;
  wholesalePriceUsd: number;
  minSellingPriceUsd: number;
  reorderLevel?: number;
  status: 'active' | 'inactive';
  createdBy: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Roll {
  id: string;
  rollCode: string;
  barcode: string;
  productId: string;
  productName: string;
  category: TextileCategory;
  supplierId?: string | null;
  shipmentId?: string | null;
  branchId: string;
  warehouseId?: string | null;
  batchNumber?: string;
  dateReceived?: string;
  purchaseCostUsd: number;
  landedCostUsd: number;
  sellingPriceUsd: number;
  status: RollStatus;
  soldInvoiceId?: string | null;
  notes?: string;
  createdBy: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface InventoryMovement {
  id: string;
  rollId: string;
  rollCode: string;
  type: 'received' | 'sale' | 'return' | 'adjustment' | 'damage';
  fromStatus?: string;
  toStatus: string;
  branchId: string;
  referenceId?: string;
  notes?: string;
  createdBy: string;
  createdAt?: string;
}

export interface Supplier {
  id: string;
  code: string;
  name: string;
  companyName?: string;
  country: string;
  city?: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
  paymentTerms?: string;
  notes?: string;
  status: 'active' | 'inactive';
  balanceUsd: number;
  createdBy: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface POItem {
  productId: string;
  productName: string;
  category: TextileCategory;
  rollsQty: number;
  unitPriceUsd: number;
  totalUsd: number;
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  supplierId: string;
  supplierName: string;
  orderDate: string;
  expectedArrival?: string;
  totalRolls: number;
  totalAmountUsd: number;
  paidAmountUsd: number;
  paymentStatus: PaymentStatus;
  status: POStatus;
  items?: POItem[];
  notes?: string;
  createdBy: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Shipment {
  id: string;
  shipmentCode: string;
  poId: string;
  poNumber: string;
  containerNumber: string;
  shippingCompany?: string;
  departurePort?: string;
  destinationPort?: string;
  shipmentDate?: string;
  eta?: string;
  actualArrival?: string;
  trackingNumber?: string;
  shippingCostUsd?: number;
  insuranceCostUsd?: number;
  customsCostUsd?: number;
  clearanceCostUsd?: number;
  transportCostUsd?: number;
  otherCostUsd?: number;
  allocationMethod: AllocationMethod;
  totalRollsExpected: number;
  rollsReceived?: number;
  rollsDamaged?: number;
  rollsMissing?: number;
  branchId?: string | null;
  warehouseId?: string | null;
  status: ShipmentStatus;
  createdBy: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Customer {
  id: string;
  code: string;
  name: string;
  businessName?: string;
  type: 'wholesale' | 'regular' | 'vip';
  phone?: string;
  email?: string;
  city?: string;
  address?: string;
  branchId: string;
  creditLimitUsd: number;
  openingBalanceUsd: number;
  currentBalanceUsd: number;
  status: 'active' | 'inactive';
  createdBy: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface SalesInvoice {
  id: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  branchId: string;
  salesStaffUid: string;
  salesStaffName?: string;
  saleType: SaleType;
  rollIds: string[];
  rollCount: number;
  subtotalUsd: number;
  discountUsd: number;
  totalUsd: number;
  cogsUsd: number;
  paidUsd: number;
  outstandingUsd: number;
  paymentStatus: PaymentStatus;
  status: InvoiceStatus;
  approvalReason?: string;
  notes?: string;
  date: string;
  createdBy: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CustomerPayment {
  id: string;
  receiptNumber: string;
  customerId: string;
  customerName: string;
  invoiceId?: string | null;
  branchId: string;
  amountUsd: number;
  method: 'cash' | 'bank' | 'mobile_money';
  reference?: string;
  date: string;
  notes?: string;
  createdBy: string;
  createdAt?: string;
}

export interface SalesReturn {
  id: string;
  returnNumber: string;
  invoiceId: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  branchId: string;
  rollIds: string[];
  refundAmountUsd: number;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  createdBy: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Account {
  id: string;
  code: string;
  name: string;
  type: AccountType;
  balanceUsd: number;
  status: 'active' | 'inactive';
  createdAt?: string;
  updatedAt?: string;
}

export interface JournalLine {
  accountCode: string;
  accountName: string;
  debitUsd: number;
  creditUsd: number;
}

export interface JournalEntry {
  id: string;
  entryNumber: string;
  date: string;
  description: string;
  referenceType: string;
  referenceId?: string | null;
  branchId?: string | null;
  totalDebitUsd: number;
  totalCreditUsd: number;
  isReversal: boolean;
  reversedEntryId?: string | null;
  lines: JournalLine[];
  createdBy: string;
  createdAt?: string;
}

export interface Expense {
  id: string;
  expenseNumber: string;
  category: string;
  description: string;
  amountUsd: number;
  branchId: string;
  date: string;
  paymentMethod: string;
  reference?: string;
  status: 'pending' | 'approved' | 'rejected';
  createdBy: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  branchId?: string | null;
  isRead: boolean;
  createdBy: string;
  createdAt?: string;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  actorName: string;
  action: string;
  module: string;
  recordId: string;
  branchId?: string | null;
  summary: string;
  createdAt?: string;
}

export interface CompanySettings {
  companyName: string;
  email?: string;
  phone?: string;
  address?: string;
  currency: string;
  defaultLanguage: Language;
  maxDiscountPercent: number;
  logoUrl?: string;
}
