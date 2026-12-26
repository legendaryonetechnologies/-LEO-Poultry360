export type RoleId =
  | 'farm_owner'
  | 'flock_supervisor'
  | 'stock_clerk'
  | 'collection_recorder'
  | 'accounts_user';

export interface RoleDefinition {
  id: RoleId;
  label: string;
  description: string;
  demoUserName: string;
  demoUserTitle: string;
  permissions: {
    read: ModuleKey[];
    create: ModuleKey[];
    update: ModuleKey[];
    approve: ModuleKey[];
    archive: ModuleKey[];
    export: boolean;
    configure: boolean;
  };
}

export type ModuleKey =
  | 'dashboard'
  | 'sheds_flocks'
  | 'daily_records'
  | 'feed_supplies'
  | 'egg_collection'
  | 'orders_dispatch'
  | 'batch_cost'
  | 'reports'
  | 'settings';

export type ApprovalState = 'draft' | 'pending_review' | 'approved' | 'rejected' | 'reversed';

export interface RevisionEntry<T = Record<string, unknown>> {
  version: number;
  updatedAt: string;
  updatedBy: string;
  reason: string;
  snapshot: Partial<T>;
}

export interface ActivityEvent {
  id: string;
  timestamp: string;
  actor: string;
  role: RoleId;
  action:
    | 'create'
    | 'update'
    | 'approve'
    | 'reject'
    | 'archive'
    | 'restore'
    | 'reverse'
    | 'transfer'
    | 'issue'
    | 'receive'
    | 'dispatch'
    | 'return'
    | 'payment'
    | 'close'
    | 'import'
    | 'reset'
    | 'settings';
  module: ModuleKey;
  recordId: string;
  recordRef: string;
  summary: string;
  details?: string;
}

export interface AppNotification {
  id: string;
  timestamp: string;
  severity: 'info' | 'warning' | 'danger' | 'success';
  title: string;
  message: string;
  linkTo?: string;
  read: boolean;
}

export interface CommentNote {
  id: string;
  recordType: string;
  recordId: string;
  author: string;
  role: RoleId;
  createdAt: string;
  text: string;
}

// ---------- Module 01: Sheds & Flocks ----------
export interface Shed {
  id: string;
  refId: string;
  shedCode: string;
  name: string;
  location: string;
  capacityLabel: number; // user-entered label count
  capacityUnit: string;
  status: 'active' | 'maintenance' | 'inactive' | 'archived';
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type FlockStatus = 'active' | 'quarantine_hold' | 'closing' | 'closed' | 'archived';

export interface FlockTransfer {
  id: string;
  date: string;
  fromShedId: string;
  toShedId: string;
  quantity: number;
  reason: string;
  recordedBy: string;
}

export interface Flock {
  id: string;
  refId: string;
  flockCode: string;
  shedId: string;
  locationLabel: string;
  typeBreedLabel: string;
  sourceLabel: string;
  arrivalDate: string;
  recordedOpeningCount: number;
  currentCount: number; // derived/reconciled from opening + daily roll-forwards
  status: FlockStatus;
  approvalState: ApprovalState;
  notes: string;
  transfers: FlockTransfer[];
  revisions: RevisionEntry<Flock>[];
  createdAt: string;
  updatedAt: string;
}

// ---------- Module 02: Daily Flock Records ----------
export interface DailyFlockRecord {
  id: string;
  refId: string;
  flockId: string;
  date: string;
  openingCount: number;
  addedTransferred: number; // signed integer (positive = added/in, negative = transferred out)
  mortalityLossCount: number;
  closingCount: number;
  expectedClosingCount: number; // arithmetic roll-forward: opening + added - mortality
  discrepancy: number; // closing - expectedClosing
  hasDiscrepancy: boolean;
  note: string;
  recorderName: string;
  approvalState: ApprovalState;
  archived: boolean;
  revisions: RevisionEntry<DailyFlockRecord>[];
  createdAt: string;
  updatedAt: string;
}

// ---------- Module 03: Feed & Supplies ----------
export type StockStatus = 'accepted' | 'held_quarantine' | 'rejected' | 'expired' | 'depleted' | 'archived';

export interface FeedMovement {
  id: string;
  date: string;
  type: 'receive' | 'issue' | 'quarantine' | 'release' | 'adjustment';
  quantity: number;
  unit: string;
  flockId?: string;
  reference: string;
  recordedBy: string;
  note: string;
}

export interface FeedItem {
  id: string;
  refId: string;
  sku: string;
  itemName: string;
  category: string;
  supplierName: string;
  supplierLot: string;
  receivedQuantity: number;
  issuedQuantity: number;
  balanceQuantity: number;
  unit: string;
  receivedDate: string;
  expiryDate: string;
  unitCost: number;
  totalCost: number;
  reorderPoint: number;
  defaultFlockId?: string;
  stockStatus: StockStatus;
  approvalState: ApprovalState;
  movements: FeedMovement[];
  notes: string;
  createdAt: string;
  updatedAt: string;
}

// ---------- Module 04: Egg & Output Collection ----------
export type CollectionStatus = 'draft' | 'accepted' | 'held' | 'rejected' | 'reworked' | 'archived';

export interface EggCollection {
  id: string;
  refId: string;
  lotCode: string;
  flockId: string;
  collectionDate: string;
  grade: string;
  recordedQuantity: number; // total eggs collected
  crackedRejected: number;
  acceptedQuantity: number; // recorded - crackedRejected
  traySize: number; // e.g., 30 eggs per tray
  acceptedTrays: number; // floor(acceptedQuantity / traySize)
  looseEggs: number; // acceptedQuantity % traySize
  allocatedQuantity: number; // eggs allocated to orders
  availableQuantity: number; // acceptedQuantity - allocatedQuantity
  accepted: boolean;
  status: CollectionStatus;
  approvalState: ApprovalState;
  recorderName: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

// ---------- Module 05: Orders & Dispatch ----------
export type OrderStatus =
  | 'draft'
  | 'allocated'
  | 'staged'
  | 'dispatched'
  | 'delivered'
  | 'partial_return'
  | 'cancelled'
  | 'archived';

export interface Buyer {
  id: string;
  code: string;
  name: string;
  location: string;
  contactLabel: string;
  phoneLabel: string;
  paymentTerms: string;
  active: boolean;
}

export interface OrderDispatch {
  id: string;
  refId: string;
  buyerId: string;
  outputType: string;
  lotId: string; // references EggCollection.id
  quantityTrays: number;
  traySizeSnapshot: number;
  eggsEquivalent: number;
  ratePerTray: number;
  subtotal: number;
  returnTrays: number;
  returnReason: string;
  returnCredit: number;
  netAmount: number;
  paidAmount: number;
  balanceAmount: number;
  deliveryDate: string;
  invoiceRef: string;
  status: OrderStatus;
  approvalState: ApprovalState;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

// ---------- Module 06: Batch Cost & Settlements ----------
export type BatchCloseStatus = 'open' | 'pending_review' | 'reconciled' | 'closed' | 'reversed' | 'archived';

export interface BatchExpenseLine {
  id: string;
  date: string;
  category: string;
  description: string;
  amount: number;
  reference?: string;
}

export interface SettlementPayment {
  id: string;
  date: string;
  method: 'bank_transfer_demo' | 'cash_ledger' | 'upi_demo' | 'cheque_demo';
  amount: number;
  reference: string;
  note: string;
}

export interface BatchCostEntry {
  id: string;
  refId: string;
  flockId: string;
  date: string;
  periodLabel: string; // e.g., 2026-12
  expenseCategory: string;
  feedCost: number;
  labourCost: number;
  otherCost: number;
  totalCost: number;
  saleIncome: number;
  marginAmount: number;
  marginPercent: number;
  paidAmount: number;
  balanceAmount: number;
  closeStatus: BatchCloseStatus;
  approvalState: ApprovalState;
  expenseLines: BatchExpenseLine[];
  payments: SettlementPayment[];
  notes: string;
  createdAt: string;
  updatedAt: string;
}

// ---------- Settings & Dictionaries ----------
export interface BusinessProfile {
  companyName: string;
  farmName: string;
  tagline: string;
  address: string;
  cityState: string;
  phoneLabel: string;
  emailLabel: string;
  registrationLabel: string;
  branchSites: string[];
  invoiceFooter: string;
}

export interface NumberingFormats {
  shedPrefix: string;
  flockPrefix: string;
  dailyPrefix: string;
  feedPrefix: string;
  eggPrefix: string;
  orderPrefix: string;
  batchPrefix: string;
  invoicePrefix: string;
}

export interface ConfigurableDictionaries {
  breedLabels: string[];
  sourceLabels: string[];
  feedCategories: string[];
  eggGrades: string[];
  outputTypes: string[];
  expenseCategories: string[];
  traySizes: number[];
  recorderNames: string[];
}

export interface AppSettings {
  businessProfile: BusinessProfile;
  numbering: NumberingFormats;
  dictionaries: ConfigurableDictionaries;
  currency: string;
  currencySymbol: string;
  dateFormat: 'dd MMM yyyy' | 'yyyy-MM-dd' | 'dd/MM/yyyy';
  defaultTraySize: number;
  expiryWarningDays: number;
  requireDiscrepancyReview: boolean;
  workingHours: string;
  theme: 'light' | 'dark';
  notificationsEnabled: boolean;
}

export interface PersistedDatabase {
  schemaVersion: number;
  lastSavedAt: string;
  sheds: Shed[];
  flocks: Flock[];
  dailyRecords: DailyFlockRecord[];
  feedItems: FeedItem[];
  eggCollections: EggCollection[];
  buyers: Buyer[];
  orders: OrderDispatch[];
  batchCosts: BatchCostEntry[];
  comments: CommentNote[];
  activity: ActivityEvent[];
  notifications: AppNotification[];
  settings: AppSettings;
}

export const SCHEMA_VERSION = 1;
