import { create } from 'zustand';
import { createSeedDatabase, DEFAULT_SETTINGS } from '@/data/seed';
import { ROLES } from '@/domain/permissions';
import {
  computeBatchMetrics,
  computeDailyRollForward,
  computeEggMetrics,
  computeFeedMetrics,
  computeOrderMetrics,
  generateRefId,
  isFeedExpired,
} from '@/domain/rules';
import {
  SCHEMA_VERSION,
  type ActivityEvent,
  type AppSettings,
  type ApprovalState,
  type BatchCostEntry,
  type BatchExpenseLine,
  type Buyer,
  type DailyFlockRecord,
  type EggCollection,
  type FeedItem,
  type Flock,
  type ModuleKey,
  type OrderDispatch,
  type PersistedDatabase,
  type RoleId,
  type SettlementPayment,
  type Shed,
} from '@/domain/types';
import { createId, todayIso } from '@/lib/utils';

const STORAGE_KEY = 'leo_poultry360_db_v1';
const ROLE_STORAGE_KEY = 'leo_poultry360_role_v1';

export interface ActionResult {
  ok: boolean;
  error?: string;
  id?: string;
}

function loadDatabase(): PersistedDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createSeedDatabase();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw) as PersistedDatabase;
    if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== SCHEMA_VERSION) {
      throw new Error('Schema mismatch');
    }
    if (!Array.isArray(parsed.sheds) || !Array.isArray(parsed.flocks)) {
      throw new Error('Missing required collections');
    }
    return {
      ...parsed,
      settings: {
        ...DEFAULT_SETTINGS,
        ...parsed.settings,
        businessProfile: { ...DEFAULT_SETTINGS.businessProfile, ...(parsed.settings?.businessProfile ?? {}) },
        numbering: { ...DEFAULT_SETTINGS.numbering, ...(parsed.settings?.numbering ?? {}) },
        dictionaries: { ...DEFAULT_SETTINGS.dictionaries, ...(parsed.settings?.dictionaries ?? {}) },
      },
    };
  } catch {
    const seed = createSeedDatabase();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
    } catch {
      // ignore storage quota errors
    }
    return seed;
  }
}

function persist(db: PersistedDatabase) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...db, lastSavedAt: new Date().toISOString() }));
  } catch {
    // ignore storage quota errors
  }
}

function loadRole(): RoleId {
  try {
    const raw = localStorage.getItem(ROLE_STORAGE_KEY) as RoleId | null;
    if (raw && raw in ROLES) return raw;
  } catch {
    // ignore
  }
  return 'farm_owner';
}

function makeActivity(
  role: RoleId,
  action: ActivityEvent['action'],
  module: ModuleKey,
  recordId: string,
  recordRef: string,
  summary: string,
  details?: string
): ActivityEvent {
  return {
    id: createId('act'),
    timestamp: new Date().toISOString(),
    actor: ROLES[role].demoUserName,
    role,
    action,
    module,
    recordId,
    recordRef,
    summary,
    details,
  };
}

export function validateBackupObject(data: unknown): { valid: boolean; error?: string; db?: PersistedDatabase } {
  if (!data || typeof data !== 'object') {
    return { valid: false, error: 'Backup file must be a JSON object.' };
  }
  const obj = data as Partial<PersistedDatabase>;
  if (obj.schemaVersion !== SCHEMA_VERSION) {
    return { valid: false, error: `Unsupported schema version (${String(obj.schemaVersion)}). Expected ${SCHEMA_VERSION}.` };
  }
  const requiredArrays: (keyof PersistedDatabase)[] = [
    'sheds',
    'flocks',
    'dailyRecords',
    'feedItems',
    'eggCollections',
    'buyers',
    'orders',
    'batchCosts',
  ];
  for (const key of requiredArrays) {
    if (!Array.isArray(obj[key])) {
      return { valid: false, error: `Missing or invalid collection: "${key}".` };
    }
  }
  const shedIds = new Set((obj.sheds as Shed[]).map((s) => s.id));
  for (const flock of obj.flocks as Flock[]) {
    if (!flock.id || !flock.flockCode || !shedIds.has(flock.shedId)) {
      return { valid: false, error: `Flock "${flock.flockCode ?? flock.id}" links to a missing shed ID.` };
    }
  }
  const flockIds = new Set((obj.flocks as Flock[]).map((f) => f.id));
  for (const rec of obj.dailyRecords as DailyFlockRecord[]) {
    if (!flockIds.has(rec.flockId)) {
      return { valid: false, error: `Daily record "${rec.refId}" links to a missing flock ID.` };
    }
  }
  const eggIds = new Set((obj.eggCollections as EggCollection[]).map((e) => e.id));
  for (const ord of obj.orders as OrderDispatch[]) {
    if (!eggIds.has(ord.lotId)) {
      return { valid: false, error: `Order "${ord.refId}" links to a missing egg lot ID.` };
    }
  }
  return { valid: true, db: obj as PersistedDatabase };
}

interface AppStoreState {
  db: PersistedDatabase;
  currentRole: RoleId;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setRole: (role: RoleId) => void;
  toggleTheme: () => void;

  // Notifications & Comments
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  addComment: (recordType: string, recordId: string, text: string) => ActionResult;

  // Module 01: Sheds & Flocks
  saveShed: (input: Omit<Shed, 'id' | 'refId' | 'createdAt' | 'updatedAt'> & { id?: string }) => ActionResult;
  archiveShed: (id: string, restore?: boolean) => ActionResult;
  saveFlock: (input: Omit<Flock, 'id' | 'refId' | 'currentCount' | 'transfers' | 'revisions' | 'createdAt' | 'updatedAt'> & { id?: string; currentCount?: number }) => ActionResult;
  transferFlock: (flockId: string, toShedId: string, quantity: number, reason: string, date: string) => ActionResult;
  reviewFlock: (id: string, state: ApprovalState, note?: string) => ActionResult;
  archiveFlock: (id: string, restore?: boolean) => ActionResult;

  // Module 02: Daily Flock Records
  saveDailyRecord: (input: {
    id?: string;
    flockId: string;
    date: string;
    openingCount: number;
    addedTransferred: number;
    mortalityLossCount: number;
    closingCount: number;
    note: string;
    recorderName: string;
  }) => ActionResult;
  reviewDailyRecord: (id: string, state: ApprovalState, note?: string) => ActionResult;
  archiveDailyRecord: (id: string, restore?: boolean) => ActionResult;

  // Module 03: Feed & Supplies
  saveFeedItem: (input: {
    id?: string;
    sku: string;
    itemName: string;
    category: string;
    supplierName: string;
    supplierLot: string;
    receivedQuantity: number;
    issuedQuantity: number;
    unit: string;
    receivedDate: string;
    expiryDate: string;
    unitCost: number;
    reorderPoint: number;
    defaultFlockId?: string;
    stockStatus: FeedItem['stockStatus'];
    notes: string;
  }) => ActionResult;
  issueFeedStock: (feedId: string, quantity: number, flockId: string | undefined, date: string, note: string) => ActionResult;
  receiveFeedStock: (feedId: string, quantity: number, reference: string, date: string, note: string) => ActionResult;
  setFeedStatus: (feedId: string, status: FeedItem['stockStatus'], reason: string) => ActionResult;

  // Module 04: Egg & Output Collection
  saveEggCollection: (input: {
    id?: string;
    lotCode: string;
    flockId: string;
    collectionDate: string;
    grade: string;
    recordedQuantity: number;
    crackedRejected: number;
    traySize: number;
    status: EggCollection['status'];
    recorderName: string;
    notes: string;
  }) => ActionResult;
  reviewEggCollection: (id: string, status: EggCollection['status'], approvalState: ApprovalState, note?: string) => ActionResult;

  // Module 05: Orders & Dispatch
  saveBuyer: (input: Omit<Buyer, 'id' | 'code'> & { id?: string; code?: string }) => ActionResult;
  saveOrder: (input: {
    id?: string;
    buyerId: string;
    outputType: string;
    lotId: string;
    quantityTrays: number;
    ratePerTray: number;
    returnTrays: number;
    returnReason: string;
    paidAmount: number;
    deliveryDate: string;
    status: OrderDispatch['status'];
    notes: string;
  }) => ActionResult;
  transitionOrderStatus: (orderId: string, status: OrderDispatch['status'], note?: string) => ActionResult;
  recordOrderPayment: (orderId: string, amount: number, note: string) => ActionResult;

  // Module 06: Batch Cost & Settlements
  saveBatchCost: (input: {
    id?: string;
    flockId: string;
    date: string;
    periodLabel: string;
    expenseCategory: string;
    feedCost: number;
    labourCost: number;
    otherCost: number;
    saleIncome: number;
    paidAmount: number;
    closeStatus: BatchCostEntry['closeStatus'];
    notes: string;
  }) => ActionResult;
  addBatchExpenseLine: (batchId: string, line: Omit<BatchExpenseLine, 'id'>) => ActionResult;
  addBatchPayment: (batchId: string, payment: Omit<SettlementPayment, 'id'>) => ActionResult;
  setBatchCloseStatus: (batchId: string, status: BatchCostEntry['closeStatus'], approvalState: ApprovalState, note?: string) => ActionResult;

  // Settings & Persistence
  updateSettings: (partial: Partial<AppSettings>) => void;
  restoreBackup: (json: unknown) => ActionResult;
  resetDemoData: () => void;
}

export const useAppStore = create<AppStoreState>((set, get) => ({
  db: loadDatabase(),
  currentRole: loadRole(),
  sidebarCollapsed: false,

  setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),

  setRole: (role) => {
    try {
      localStorage.setItem(ROLE_STORAGE_KEY, role);
    } catch {
      // ignore
    }
    set({ currentRole: role });
  },

  toggleTheme: () => {
    const nextTheme = get().db.settings.theme === 'dark' ? 'light' : 'dark';
    const nextDb: PersistedDatabase = {
      ...get().db,
      settings: { ...get().db.settings, theme: nextTheme },
    };
    persist(nextDb);
    set({ db: nextDb });
  },

  markNotificationRead: (id) => {
    const db = get().db;
    const nextDb = {
      ...db,
      notifications: db.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    };
    persist(nextDb);
    set({ db: nextDb });
  },

  markAllNotificationsRead: () => {
    const db = get().db;
    const nextDb = {
      ...db,
      notifications: db.notifications.map((n) => ({ ...n, read: true })),
    };
    persist(nextDb);
    set({ db: nextDb });
  },

  addComment: (recordType, recordId, text) => {
    const trimmed = text.trim();
    if (!trimmed) return { ok: false, error: 'Comment cannot be empty.' };
    const { db, currentRole } = get();
    const comment = {
      id: createId('cmt'),
      recordType,
      recordId,
      author: ROLES[currentRole].demoUserName,
      role: currentRole,
      createdAt: new Date().toISOString(),
      text: trimmed,
    };
    const nextDb = { ...db, comments: [comment, ...db.comments] };
    persist(nextDb);
    set({ db: nextDb });
    return { ok: true, id: comment.id };
  },

  // ---------- Sheds ----------
  saveShed: (input) => {
    const { db, currentRole } = get();
    if (!input.shedCode.trim() || !input.name.trim() || !input.location.trim()) {
      return { ok: false, error: 'Shed code, name, and location are required.' };
    }
    if (input.capacityLabel < 0) {
      return { ok: false, error: 'Capacity label cannot be negative.' };
    }
    const dup = db.sheds.find(
      (s) => s.shedCode.toLowerCase() === input.shedCode.trim().toLowerCase() && s.id !== input.id
    );
    if (dup) return { ok: false, error: `Shed code "${input.shedCode}" already exists.` };

    const now = new Date().toISOString();
    let id = input.id;
    let sheds: Shed[];
    let refId = '';
    if (input.id) {
      const existing = db.sheds.find((s) => s.id === input.id);
      if (!existing) return { ok: false, error: 'Shed not found.' };
      refId = existing.refId;
      sheds = db.sheds.map((s) => (s.id === input.id ? { ...s, ...input, updatedAt: now } : s));
    } else {
      id = createId('shed');
      refId = generateRefId(db.settings.numbering.shedPrefix, db.sheds.map((s) => s.refId));
      sheds = [{ ...input, id, refId, createdAt: now, updatedAt: now }, ...db.sheds];
    }
    const nextDb: PersistedDatabase = {
      ...db,
      sheds,
      activity: [
        makeActivity(currentRole, input.id ? 'update' : 'create', 'sheds_flocks', id!, refId, `${input.id ? 'Updated' : 'Created'} shed ${input.shedCode} (${input.name})`),
        ...db.activity,
      ],
    };
    persist(nextDb);
    set({ db: nextDb });
    return { ok: true, id };
  },

  archiveShed: (id, restore = false) => {
    const { db, currentRole } = get();
    const target = db.sheds.find((s) => s.id === id);
    if (!target) return { ok: false, error: 'Shed not found.' };
    const nextDb: PersistedDatabase = {
      ...db,
      sheds: db.sheds.map((s) =>
        s.id === id ? { ...s, status: restore ? 'active' : 'archived', updatedAt: new Date().toISOString() } : s
      ),
      activity: [
        makeActivity(currentRole, restore ? 'restore' : 'archive', 'sheds_flocks', id, target.refId, `${restore ? 'Restored' : 'Archived'} shed ${target.shedCode}`),
        ...db.activity,
      ],
    };
    persist(nextDb);
    set({ db: nextDb });
    return { ok: true, id };
  },

  // ---------- Flocks ----------
  saveFlock: (input) => {
    const { db, currentRole } = get();
    if (!input.flockCode.trim() || !input.shedId || !input.typeBreedLabel.trim()) {
      return { ok: false, error: 'Flock code, shed, and type/breed label are required.' };
    }
    if (input.recordedOpeningCount < 0) {
      return { ok: false, error: 'Opening count cannot be negative.' };
    }
    const shed = db.sheds.find((s) => s.id === input.shedId);
    if (!shed) return { ok: false, error: 'Selected shed does not exist.' };
    const dup = db.flocks.find(
      (f) => f.flockCode.toLowerCase() === input.flockCode.trim().toLowerCase() && f.id !== input.id
    );
    if (dup) return { ok: false, error: `Flock code "${input.flockCode}" already exists.` };

    const now = new Date().toISOString();
    let id = input.id;
    let refId = '';
    let flocks: Flock[];

    if (input.id) {
      const existing = db.flocks.find((f) => f.id === input.id);
      if (!existing) return { ok: false, error: 'Flock not found.' };
      refId = existing.refId;
      flocks = db.flocks.map((f) =>
        f.id === input.id
          ? {
              ...f,
              ...input,
              locationLabel: input.locationLabel || shed.location,
              currentCount: input.currentCount ?? f.currentCount,
              revisions: [
                ...f.revisions,
                {
                  version: f.revisions.length + 1,
                  updatedAt: now,
                  updatedBy: ROLES[currentRole].demoUserName,
                  reason: 'Manual record update',
                  snapshot: { shedId: f.shedId, status: f.status, recordedOpeningCount: f.recordedOpeningCount },
                },
              ],
              updatedAt: now,
            }
          : f
      );
    } else {
      id = createId('flk');
      refId = generateRefId(db.settings.numbering.flockPrefix, db.flocks.map((f) => f.refId));
      const newFlock: Flock = {
        ...input,
        id,
        refId,
        locationLabel: input.locationLabel || shed.location,
        currentCount: input.currentCount ?? input.recordedOpeningCount,
        transfers: [],
        revisions: [],
        createdAt: now,
        updatedAt: now,
      };
      flocks = [newFlock, ...db.flocks];
    }

    const nextDb: PersistedDatabase = {
      ...db,
      flocks,
      activity: [
        makeActivity(currentRole, input.id ? 'update' : 'create', 'sheds_flocks', id!, refId, `${input.id ? 'Updated' : 'Registered'} flock ${input.flockCode} in Shed ${shed.shedCode}`),
        ...db.activity,
      ],
    };
    persist(nextDb);
    set({ db: nextDb });
    return { ok: true, id };
  },

  transferFlock: (flockId, toShedId, quantity, reason, date) => {
    const { db, currentRole } = get();
    const flock = db.flocks.find((f) => f.id === flockId);
    const toShed = db.sheds.find((s) => s.id === toShedId);
    if (!flock || !toShed) return { ok: false, error: 'Invalid flock or destination shed.' };
    if (quantity <= 0) return { ok: false, error: 'Transfer quantity must be greater than zero.' };
    if (flock.shedId === toShedId) return { ok: false, error: 'Destination shed must differ from current shed.' };

    const fromShed = db.sheds.find((s) => s.id === flock.shedId);
    const now = new Date().toISOString();
    const transfer = {
      id: createId('trf'),
      date,
      fromShedId: flock.shedId,
      toShedId,
      quantity,
      reason: reason.trim() || 'Manual shed transfer',
      recordedBy: ROLES[currentRole].demoUserName,
    };

    const nextDb: PersistedDatabase = {
      ...db,
      flocks: db.flocks.map((f) =>
        f.id === flockId
          ? {
              ...f,
              shedId: toShedId,
              locationLabel: toShed.location,
              transfers: [transfer, ...f.transfers],
              updatedAt: now,
            }
          : f
      ),
      activity: [
        makeActivity(
          currentRole,
          'transfer',
          'sheds_flocks',
          flockId,
          flock.refId,
          `Transferred ${flock.flockCode} (${quantity} birds) from ${fromShed?.shedCode ?? '—'} to ${toShed.shedCode}`
        ),
        ...db.activity,
      ],
    };
    persist(nextDb);
    set({ db: nextDb });
    return { ok: true, id: transfer.id };
  },

  reviewFlock: (id, state, note) => {
    const { db, currentRole } = get();
    const target = db.flocks.find((f) => f.id === id);
    if (!target) return { ok: false, error: 'Flock not found.' };
    const nextDb: PersistedDatabase = {
      ...db,
      flocks: db.flocks.map((f) =>
        f.id === id ? { ...f, approvalState: state, updatedAt: new Date().toISOString() } : f
      ),
      activity: [
        makeActivity(currentRole, state === 'rejected' ? 'reject' : 'approve', 'sheds_flocks', id, target.refId, `Marked flock ${target.flockCode} as ${state.replace('_', ' ')}`, note),
        ...db.activity,
      ],
    };
    persist(nextDb);
    set({ db: nextDb });
    return { ok: true, id };
  },

  archiveFlock: (id, restore = false) => {
    const { db, currentRole } = get();
    const target = db.flocks.find((f) => f.id === id);
    if (!target) return { ok: false, error: 'Flock not found.' };
    const nextDb: PersistedDatabase = {
      ...db,
      flocks: db.flocks.map((f) =>
        f.id === id ? { ...f, status: restore ? 'active' : 'archived', updatedAt: new Date().toISOString() } : f
      ),
      activity: [
        makeActivity(currentRole, restore ? 'restore' : 'archive', 'sheds_flocks', id, target.refId, `${restore ? 'Restored' : 'Archived'} flock ${target.flockCode}`),
        ...db.activity,
      ],
    };
    persist(nextDb);
    set({ db: nextDb });
    return { ok: true, id };
  },

  // ---------- Daily Flock Records ----------
  saveDailyRecord: (input) => {
    const { db, currentRole } = get();
    const flock = db.flocks.find((f) => f.id === input.flockId);
    if (!flock) return { ok: false, error: 'Select a valid flock.' };
    if (!input.date) return { ok: false, error: 'Date is required.' };
    if (input.openingCount < 0 || input.mortalityLossCount < 0 || input.closingCount < 0) {
      return { ok: false, error: 'Opening, mortality/loss, and closing counts cannot be negative.' };
    }
    const dup = db.dailyRecords.find(
      (r) => !r.archived && r.flockId === input.flockId && r.date === input.date && r.id !== input.id
    );
    if (dup) {
      return { ok: false, error: `A daily record already exists for ${flock.flockCode} on ${input.date}.` };
    }

    const calc = computeDailyRollForward(input);
    const now = new Date().toISOString();
    const needsReview = calc.hasDiscrepancy && db.settings.requireDiscrepancyReview;
    const approvalState: ApprovalState = needsReview ? 'pending_review' : 'draft';

    let id = input.id;
    let refId = '';
    let dailyRecords: DailyFlockRecord[];
    if (input.id) {
      const existing = db.dailyRecords.find((r) => r.id === input.id);
      if (!existing) return { ok: false, error: 'Record not found.' };
      refId = existing.refId;
      dailyRecords = db.dailyRecords.map((r) =>
        r.id === input.id
          ? {
              ...r,
              ...input,
              ...calc,
              approvalState: calc.hasDiscrepancy ? 'pending_review' : existing.approvalState,
              revisions: [
                ...r.revisions,
                {
                  version: r.revisions.length + 1,
                  updatedAt: now,
                  updatedBy: ROLES[currentRole].demoUserName,
                  reason: 'Edited daily log',
                  snapshot: { closingCount: r.closingCount, mortalityLossCount: r.mortalityLossCount },
                },
              ],
              updatedAt: now,
            }
          : r
      );
    } else {
      id = createId('dlr');
      refId = generateRefId(db.settings.numbering.dailyPrefix, db.dailyRecords.map((r) => r.refId));
      dailyRecords = [
        {
          id,
          refId,
          ...input,
          ...calc,
          approvalState,
          archived: false,
          revisions: [],
          createdAt: now,
          updatedAt: now,
        },
        ...db.dailyRecords,
      ];
    }

    // Reconcile flock currentCount from latest non-archived record date
    const flockRecords = dailyRecords
      .filter((r) => !r.archived && r.flockId === input.flockId)
      .sort((a, b) => b.date.localeCompare(a.date));
    const latestClosing = flockRecords[0]?.closingCount ?? flock.currentCount;

    const notifications = [...db.notifications];
    if (calc.hasDiscrepancy) {
      notifications.unshift({
        id: createId('ntf'),
        timestamp: now,
        severity: 'warning',
        title: 'Daily Count Discrepancy',
        message: `${refId} (${flock.flockCode}) variance of ${calc.discrepancy > 0 ? `+${calc.discrepancy}` : calc.discrepancy} birds flagged.`,
        linkTo: `/daily-records/${id}`,
        read: false,
      });
    }

    const nextDb: PersistedDatabase = {
      ...db,
      dailyRecords,
      flocks: db.flocks.map((f) => (f.id === input.flockId ? { ...f, currentCount: latestClosing, updatedAt: now } : f)),
      notifications,
      activity: [
        makeActivity(
          currentRole,
          input.id ? 'update' : 'create',
          'daily_records',
          id!,
          refId,
          `${input.id ? 'Updated' : 'Logged'} daily record for ${flock.flockCode} (${input.date}) · Closing ${input.closingCount}${calc.hasDiscrepancy ? ` [Variance: ${calc.discrepancy}]` : ''}`
        ),
        ...db.activity,
      ],
    };
    persist(nextDb);
    set({ db: nextDb });
    return { ok: true, id };
  },

  reviewDailyRecord: (id, state, note) => {
    const { db, currentRole } = get();
    const target = db.dailyRecords.find((r) => r.id === id);
    if (!target) return { ok: false, error: 'Record not found.' };
    const nextDb: PersistedDatabase = {
      ...db,
      dailyRecords: db.dailyRecords.map((r) =>
        r.id === id ? { ...r, approvalState: state, updatedAt: new Date().toISOString() } : r
      ),
      activity: [
        makeActivity(currentRole, state === 'rejected' ? 'reject' : 'approve', 'daily_records', id, target.refId, `Marked ${target.refId} as ${state.replace('_', ' ')}`, note),
        ...db.activity,
      ],
    };
    persist(nextDb);
    set({ db: nextDb });
    return { ok: true, id };
  },

  archiveDailyRecord: (id, restore = false) => {
    const { db, currentRole } = get();
    const target = db.dailyRecords.find((r) => r.id === id);
    if (!target) return { ok: false, error: 'Record not found.' };
    const nextDb: PersistedDatabase = {
      ...db,
      dailyRecords: db.dailyRecords.map((r) =>
        r.id === id ? { ...r, archived: !restore, updatedAt: new Date().toISOString() } : r
      ),
      activity: [
        makeActivity(currentRole, restore ? 'restore' : 'archive', 'daily_records', id, target.refId, `${restore ? 'Restored' : 'Archived'} daily record ${target.refId}`),
        ...db.activity,
      ],
    };
    persist(nextDb);
    set({ db: nextDb });
    return { ok: true, id };
  },

  // ---------- Feed & Supplies ----------
  saveFeedItem: (input) => {
    const { db, currentRole } = get();
    if (!input.sku.trim() || !input.itemName.trim() || !input.supplierLot.trim()) {
      return { ok: false, error: 'SKU, item name, and supplier lot are required.' };
    }
    if (input.receivedQuantity < 0 || input.issuedQuantity < 0 || input.unitCost < 0 || input.reorderPoint < 0) {
      return { ok: false, error: 'Quantities, cost, and reorder point cannot be negative.' };
    }
    if (input.issuedQuantity > input.receivedQuantity) {
      return { ok: false, error: 'Issued quantity cannot exceed received quantity.' };
    }
    const metrics = computeFeedMetrics(input);
    const expired = isFeedExpired(input.expiryDate, todayIso());
    const stockStatus = expired && input.stockStatus === 'accepted' ? 'expired' : input.stockStatus;
    const now = new Date().toISOString();

    let id = input.id;
    let refId = '';
    let feedItems: FeedItem[];
    if (input.id) {
      const existing = db.feedItems.find((f) => f.id === input.id);
      if (!existing) return { ok: false, error: 'Feed item not found.' };
      refId = existing.refId;
      feedItems = db.feedItems.map((f) =>
        f.id === input.id ? { ...f, ...input, ...metrics, stockStatus, updatedAt: now } : f
      );
    } else {
      id = createId('fed');
      refId = generateRefId(db.settings.numbering.feedPrefix, db.feedItems.map((f) => f.refId));
      const newItem: FeedItem = {
        ...input,
        id,
        refId,
        ...metrics,
        stockStatus,
        approvalState: stockStatus === 'held_quarantine' || stockStatus === 'expired' ? 'pending_review' : 'draft',
        movements: [
          {
            id: createId('mov'),
            date: input.receivedDate,
            type: 'receive',
            quantity: input.receivedQuantity,
            unit: input.unit,
            reference: input.supplierLot,
            recordedBy: ROLES[currentRole].demoUserName,
            note: 'Initial lot receipt',
          },
        ],
        createdAt: now,
        updatedAt: now,
      };
      feedItems = [newItem, ...db.feedItems];
    }

    const nextDb: PersistedDatabase = {
      ...db,
      feedItems,
      activity: [
        makeActivity(currentRole, input.id ? 'update' : 'create', 'feed_supplies', id!, refId, `${input.id ? 'Updated' : 'Received'} ${input.sku} (${input.supplierLot})`),
        ...db.activity,
      ],
    };
    persist(nextDb);
    set({ db: nextDb });
    return { ok: true, id };
  },

  issueFeedStock: (feedId, quantity, flockId, date, note) => {
    const { db, currentRole } = get();
    const item = db.feedItems.find((f) => f.id === feedId);
    if (!item) return { ok: false, error: 'Feed item not found.' };
    if (item.stockStatus === 'held_quarantine' || item.stockStatus === 'expired' || item.stockStatus === 'rejected') {
      return { ok: false, error: `Cannot issue stock with status "${item.stockStatus.replace('_', ' ')}".` };
    }
    if (quantity <= 0) return { ok: false, error: 'Issue quantity must be positive.' };
    if (quantity > item.balanceQuantity) {
      return { ok: false, error: `Insufficient stock. Available balance: ${item.balanceQuantity} ${item.unit}.` };
    }
    const newIssued = item.issuedQuantity + quantity;
    const metrics = computeFeedMetrics({ receivedQuantity: item.receivedQuantity, issuedQuantity: newIssued, unitCost: item.unitCost });
    const now = new Date().toISOString();
    const flock = db.flocks.find((f) => f.id === flockId);

    const movement = {
      id: createId('mov'),
      date,
      type: 'issue' as const,
      quantity,
      unit: item.unit,
      flockId,
      reference: `ISS-${Date.now().toString().slice(-4)}`,
      recordedBy: ROLES[currentRole].demoUserName,
      note: note.trim() || `Issued${flock ? ` to ${flock.flockCode}` : ''}`,
    };

    const nextDb: PersistedDatabase = {
      ...db,
      feedItems: db.feedItems.map((f) =>
        f.id === feedId
          ? {
              ...f,
              issuedQuantity: newIssued,
              ...metrics,
              stockStatus: metrics.balanceQuantity === 0 ? 'depleted' : f.stockStatus,
              movements: [movement, ...f.movements],
              updatedAt: now,
            }
          : f
      ),
      activity: [
        makeActivity(currentRole, 'issue', 'feed_supplies', feedId, item.refId, `Issued ${quantity} ${item.unit} of ${item.sku}${flock ? ` to ${flock.flockCode}` : ''}`),
        ...db.activity,
      ],
    };
    persist(nextDb);
    set({ db: nextDb });
    return { ok: true, id: movement.id };
  },

  receiveFeedStock: (feedId, quantity, reference, date, note) => {
    const { db, currentRole } = get();
    const item = db.feedItems.find((f) => f.id === feedId);
    if (!item) return { ok: false, error: 'Feed item not found.' };
    if (quantity <= 0) return { ok: false, error: 'Receive quantity must be positive.' };

    const newReceived = item.receivedQuantity + quantity;
    const metrics = computeFeedMetrics({ receivedQuantity: newReceived, issuedQuantity: item.issuedQuantity, unitCost: item.unitCost });
    const movement = {
      id: createId('mov'),
      date,
      type: 'receive' as const,
      quantity,
      unit: item.unit,
      reference: reference.trim() || item.supplierLot,
      recordedBy: ROLES[currentRole].demoUserName,
      note: note.trim() || 'Additional stock received',
    };

    const nextDb: PersistedDatabase = {
      ...db,
      feedItems: db.feedItems.map((f) =>
        f.id === feedId
          ? {
              ...f,
              receivedQuantity: newReceived,
              ...metrics,
              stockStatus: f.stockStatus === 'depleted' ? 'accepted' : f.stockStatus,
              movements: [movement, ...f.movements],
              updatedAt: new Date().toISOString(),
            }
          : f
      ),
      activity: [
        makeActivity(currentRole, 'receive', 'feed_supplies', feedId, item.refId, `Received +${quantity} ${item.unit} of ${item.sku}`),
        ...db.activity,
      ],
    };
    persist(nextDb);
    set({ db: nextDb });
    return { ok: true, id: movement.id };
  },

  setFeedStatus: (feedId, status, reason) => {
    const { db, currentRole } = get();
    const item = db.feedItems.find((f) => f.id === feedId);
    if (!item) return { ok: false, error: 'Feed item not found.' };
    const nextDb: PersistedDatabase = {
      ...db,
      feedItems: db.feedItems.map((f) =>
        f.id === feedId
          ? {
              ...f,
              stockStatus: status,
              approvalState: status === 'accepted' ? 'approved' : status === 'rejected' ? 'rejected' : 'pending_review',
              movements: [
                {
                  id: createId('mov'),
                  date: todayIso(),
                  type: status === 'held_quarantine' ? 'quarantine' : 'release',
                  quantity: 0,
                  unit: f.unit,
                  reference: f.refId,
                  recordedBy: ROLES[currentRole].demoUserName,
                  note: reason || `Status changed to ${status}`,
                },
                ...f.movements,
              ],
              updatedAt: new Date().toISOString(),
            }
          : f
      ),
      activity: [
        makeActivity(currentRole, 'update', 'feed_supplies', feedId, item.refId, `Set feed lot ${item.sku} status to ${status.replace('_', ' ')}`, reason),
        ...db.activity,
      ],
    };
    persist(nextDb);
    set({ db: nextDb });
    return { ok: true, id: feedId };
  },

  // ---------- Egg & Output Collection ----------
  saveEggCollection: (input) => {
    const { db, currentRole } = get();
    const flock = db.flocks.find((f) => f.id === input.flockId);
    if (!flock) return { ok: false, error: 'Select a valid flock.' };
    if (!input.lotCode.trim()) return { ok: false, error: 'Lot code is required.' };
    if (input.recordedQuantity < 0 || input.crackedRejected < 0) {
      return { ok: false, error: 'Egg counts cannot be negative.' };
    }
    if (input.crackedRejected > input.recordedQuantity) {
      return { ok: false, error: 'Cracked/rejected count cannot exceed recorded quantity.' };
    }
    const dup = db.eggCollections.find(
      (e) => e.lotCode.toLowerCase() === input.lotCode.trim().toLowerCase() && e.id !== input.id
    );
    if (dup) return { ok: false, error: `Lot code "${input.lotCode}" already exists.` };

    const existing = input.id ? db.eggCollections.find((e) => e.id === input.id) : undefined;
    const allocatedQuantity = existing?.allocatedQuantity ?? 0;
    const metrics = computeEggMetrics({ ...input, allocatedQuantity });
    const now = new Date().toISOString();

    let id = input.id;
    let refId = '';
    let eggCollections: EggCollection[];
    if (existing) {
      refId = existing.refId;
      eggCollections = db.eggCollections.map((e) =>
        e.id === existing.id
          ? {
              ...e,
              ...input,
              ...metrics,
              accepted: input.status === 'accepted',
              updatedAt: now,
            }
          : e
      );
    } else {
      id = createId('egg');
      refId = generateRefId(db.settings.numbering.eggPrefix, db.eggCollections.map((e) => e.refId));
      eggCollections = [
        {
          id,
          refId,
          ...input,
          ...metrics,
          accepted: input.status === 'accepted',
          approvalState: input.status === 'accepted' ? 'approved' : input.status === 'rejected' ? 'rejected' : 'pending_review',
          createdAt: now,
          updatedAt: now,
        },
        ...db.eggCollections,
      ];
    }

    const nextDb: PersistedDatabase = {
      ...db,
      eggCollections,
      activity: [
        makeActivity(
          currentRole,
          existing ? 'update' : 'create',
          'egg_collection',
          id!,
          refId,
          `${existing ? 'Updated' : 'Recorded'} egg lot ${input.lotCode} (${metrics.acceptedQuantity} accepted / ${metrics.acceptedTrays} trays)`
        ),
        ...db.activity,
      ],
    };
    persist(nextDb);
    set({ db: nextDb });
    return { ok: true, id };
  },

  reviewEggCollection: (id, status, approvalState, note) => {
    const { db, currentRole } = get();
    const target = db.eggCollections.find((e) => e.id === id);
    if (!target) return { ok: false, error: 'Egg collection lot not found.' };
    const nextDb: PersistedDatabase = {
      ...db,
      eggCollections: db.eggCollections.map((e) =>
        e.id === id
          ? { ...e, status, approvalState, accepted: status === 'accepted', updatedAt: new Date().toISOString() }
          : e
      ),
      activity: [
        makeActivity(currentRole, approvalState === 'rejected' ? 'reject' : 'approve', 'egg_collection', id, target.refId, `Set lot ${target.lotCode} to ${status} (${approvalState})`, note),
        ...db.activity,
      ],
    };
    persist(nextDb);
    set({ db: nextDb });
    return { ok: true, id };
  },

  // ---------- Buyers & Orders ----------
  saveBuyer: (input) => {
    const { db } = get();
    if (!input.name.trim()) return { ok: false, error: 'Buyer name is required.' };
    const id = input.id || createId('buy');
    const code = input.code || `BYR-${String(db.buyers.length + 1).padStart(3, '0')}`;
    const buyers = input.id
      ? db.buyers.map((b) => (b.id === id ? { ...b, ...input, id, code } : b))
      : [{ ...input, id, code }, ...db.buyers];
    const nextDb = { ...db, buyers };
    persist(nextDb);
    set({ db: nextDb });
    return { ok: true, id };
  },

  saveOrder: (input) => {
    const { db, currentRole } = get();
    const buyer = db.buyers.find((b) => b.id === input.buyerId);
    const lot = db.eggCollections.find((e) => e.id === input.lotId);
    if (!buyer) return { ok: false, error: 'Select a valid buyer.' };
    if (!lot) return { ok: false, error: 'Select a valid egg lot.' };
    if (lot.status !== 'accepted') {
      return { ok: false, error: `Lot ${lot.lotCode} is "${lot.status}" and cannot be allocated until accepted.` };
    }
    if (input.quantityTrays <= 0 || input.ratePerTray < 0 || input.returnTrays < 0) {
      return { ok: false, error: 'Quantity must be positive; rate and returns cannot be negative.' };
    }

    const existing = input.id ? db.orders.find((o) => o.id === input.id) : undefined;
    const prevEggs = existing ? existing.eggsEquivalent : 0;
    const neededEggs = input.quantityTrays * lot.traySize;
    const effectiveAvailable = lot.availableQuantity + prevEggs;

    if (input.status !== 'cancelled' && neededEggs > effectiveAvailable) {
      return {
        ok: false,
        error: `Over-allocation prevented. Lot ${lot.lotCode} has ${effectiveAvailable} eggs (${Math.floor(effectiveAvailable / lot.traySize)} trays) available.`,
      };
    }

    const metrics = computeOrderMetrics({
      quantityTrays: input.quantityTrays,
      traySizeSnapshot: lot.traySize,
      ratePerTray: input.ratePerTray,
      returnTrays: input.returnTrays,
      paidAmount: input.paidAmount,
    });
    const now = new Date().toISOString();
    let id = input.id;
    let refId = '';
    let orders: OrderDispatch[];

    if (existing) {
      refId = existing.refId;
      orders = db.orders.map((o) =>
        o.id === existing.id
          ? { ...o, ...input, traySizeSnapshot: lot.traySize, ...metrics, updatedAt: now }
          : o
      );
    } else {
      id = createId('ord');
      refId = generateRefId(db.settings.numbering.orderPrefix, db.orders.map((o) => o.refId));
      const invoiceRef = generateRefId(db.settings.numbering.invoicePrefix, db.orders.map((o) => o.invoiceRef));
      orders = [
        {
          id,
          refId,
          invoiceRef,
          ...input,
          traySizeSnapshot: lot.traySize,
          ...metrics,
          approvalState: input.status === 'draft' ? 'draft' : 'pending_review',
          createdAt: now,
          updatedAt: now,
        },
        ...db.orders,
      ];
    }

    // Atomically recompute lot allocatedQuantity across active orders for that lot
    const eggCollections = db.eggCollections.map((e) => {
      if (e.id !== lot.id && e.id !== existing?.lotId) return e;
      const sumAllocated = orders
        .filter((o) => o.lotId === e.id && o.status !== 'cancelled' && o.status !== 'archived')
        .reduce((acc, o) => acc + Math.max(0, (o.quantityTrays - o.returnTrays) * o.traySizeSnapshot), 0);
      return {
        ...e,
        allocatedQuantity: sumAllocated,
        availableQuantity: Math.max(0, e.acceptedQuantity - sumAllocated),
        updatedAt: now,
      };
    });

    const nextDb: PersistedDatabase = {
      ...db,
      orders,
      eggCollections,
      activity: [
        makeActivity(currentRole, existing ? 'update' : 'create', 'orders_dispatch', id!, refId, `${existing ? 'Updated' : 'Created'} order ${refId} for ${buyer.name} (${input.quantityTrays} trays)`),
        ...db.activity,
      ],
    };
    persist(nextDb);
    set({ db: nextDb });
    return { ok: true, id };
  },

  transitionOrderStatus: (orderId, status, note) => {
    const { db, currentRole } = get();
    const order = db.orders.find((o) => o.id === orderId);
    if (!order) return { ok: false, error: 'Order not found.' };
    const now = new Date().toISOString();
    const orders = db.orders.map((o) =>
      o.id === orderId
        ? {
            ...o,
            status,
            approvalState: status === 'dispatched' || status === 'delivered' ? 'approved' : status === 'cancelled' ? 'reversed' : o.approvalState,
            updatedAt: now,
          }
        : o
    );
    const eggCollections = db.eggCollections.map((e) => {
      if (e.id !== order.lotId) return e;
      const sumAllocated = orders
        .filter((o) => o.lotId === e.id && o.status !== 'cancelled' && o.status !== 'archived')
        .reduce((acc, o) => acc + Math.max(0, (o.quantityTrays - o.returnTrays) * o.traySizeSnapshot), 0);
      return { ...e, allocatedQuantity: sumAllocated, availableQuantity: Math.max(0, e.acceptedQuantity - sumAllocated), updatedAt: now };
    });
    const nextDb: PersistedDatabase = {
      ...db,
      orders,
      eggCollections,
      activity: [
        makeActivity(currentRole, status === 'dispatched' ? 'dispatch' : status === 'cancelled' ? 'reverse' : 'update', 'orders_dispatch', orderId, order.refId, `Moved order ${order.refId} to ${status.replace('_', ' ')}`, note),
        ...db.activity,
      ],
    };
    persist(nextDb);
    set({ db: nextDb });
    return { ok: true, id: orderId };
  },

  recordOrderPayment: (orderId, amount, note) => {
    const { db, currentRole } = get();
    const order = db.orders.find((o) => o.id === orderId);
    if (!order) return { ok: false, error: 'Order not found.' };
    if (amount <= 0) return { ok: false, error: 'Payment amount must be positive.' };
    const newPaid = order.paidAmount + amount;
    const metrics = computeOrderMetrics({
      quantityTrays: order.quantityTrays,
      traySizeSnapshot: order.traySizeSnapshot,
      ratePerTray: order.ratePerTray,
      returnTrays: order.returnTrays,
      paidAmount: newPaid,
    });
    const nextDb: PersistedDatabase = {
      ...db,
      orders: db.orders.map((o) =>
        o.id === orderId ? { ...o, paidAmount: newPaid, ...metrics, updatedAt: new Date().toISOString() } : o
      ),
      activity: [
        makeActivity(currentRole, 'payment', 'orders_dispatch', orderId, order.refId, `Recorded demo payment ₹${amount.toLocaleString('en-IN')} on ${order.refId}`, note),
        ...db.activity,
      ],
    };
    persist(nextDb);
    set({ db: nextDb });
    return { ok: true, id: orderId };
  },

  // ---------- Batch Cost & Settlements ----------
  saveBatchCost: (input) => {
    const { db, currentRole } = get();
    const flock = db.flocks.find((f) => f.id === input.flockId);
    if (!flock) return { ok: false, error: 'Select a valid flock.' };
    if (input.feedCost < 0 || input.labourCost < 0 || input.otherCost < 0 || input.saleIncome < 0 || input.paidAmount < 0) {
      return { ok: false, error: 'Costs, income, and paid amounts cannot be negative.' };
    }
    const metrics = computeBatchMetrics(input);
    const now = new Date().toISOString();
    let id = input.id;
    let refId = '';
    let batchCosts: BatchCostEntry[];

    if (input.id) {
      const existing = db.batchCosts.find((b) => b.id === input.id);
      if (!existing) return { ok: false, error: 'Batch entry not found.' };
      refId = existing.refId;
      batchCosts = db.batchCosts.map((b) =>
        b.id === existing.id ? { ...b, ...input, ...metrics, updatedAt: now } : b
      );
    } else {
      id = createId('bch');
      refId = generateRefId(db.settings.numbering.batchPrefix, db.batchCosts.map((b) => b.refId));
      batchCosts = [
        {
          id,
          refId,
          ...input,
          ...metrics,
          approvalState: input.closeStatus === 'closed' ? 'approved' : 'draft',
          expenseLines: [
            { id: createId('exp'), date: input.date, category: 'Feed Cost', description: 'Recorded feed cost', amount: input.feedCost },
            { id: createId('exp'), date: input.date, category: 'Labour', description: 'Recorded labour cost', amount: input.labourCost },
            ...(input.otherCost > 0
              ? [{ id: createId('exp'), date: input.date, category: input.expenseCategory, description: 'Other batch expense', amount: input.otherCost }]
              : []),
          ],
          payments:
            input.paidAmount > 0
              ? [
                  {
                    id: createId('pay'),
                    date: input.date,
                    method: 'bank_transfer_demo',
                    amount: input.paidAmount,
                    reference: `DEMO-${refId.slice(-4)}`,
                    note: 'Initial demo ledger entry',
                  },
                ]
              : [],
          createdAt: now,
          updatedAt: now,
        },
        ...db.batchCosts,
      ];
    }

    const nextDb: PersistedDatabase = {
      ...db,
      batchCosts,
      activity: [
        makeActivity(currentRole, input.id ? 'update' : 'create', 'batch_cost', id!, refId, `${input.id ? 'Updated' : 'Created'} batch cost ${refId} for ${flock.flockCode}`),
        ...db.activity,
      ],
    };
    persist(nextDb);
    set({ db: nextDb });
    return { ok: true, id };
  },

  addBatchExpenseLine: (batchId, line) => {
    const { db, currentRole } = get();
    const batch = db.batchCosts.find((b) => b.id === batchId);
    if (!batch) return { ok: false, error: 'Batch entry not found.' };
    if (line.amount <= 0) return { ok: false, error: 'Expense amount must be positive.' };

    const newLine = { ...line, id: createId('exp') };
    const feedCost = batch.feedCost + (line.category === 'Feed Cost' ? line.amount : 0);
    const labourCost = batch.labourCost + (line.category === 'Labour' ? line.amount : 0);
    const otherCost = batch.otherCost + (line.category !== 'Feed Cost' && line.category !== 'Labour' ? line.amount : 0);
    const metrics = computeBatchMetrics({ feedCost, labourCost, otherCost, saleIncome: batch.saleIncome, paidAmount: batch.paidAmount });

    const nextDb: PersistedDatabase = {
      ...db,
      batchCosts: db.batchCosts.map((b) =>
        b.id === batchId
          ? { ...b, feedCost, labourCost, otherCost, ...metrics, expenseLines: [newLine, ...b.expenseLines], updatedAt: new Date().toISOString() }
          : b
      ),
      activity: [
        makeActivity(currentRole, 'update', 'batch_cost', batchId, batch.refId, `Added ${line.category} line (₹${line.amount.toLocaleString('en-IN')}) to ${batch.refId}`),
        ...db.activity,
      ],
    };
    persist(nextDb);
    set({ db: nextDb });
    return { ok: true, id: newLine.id };
  },

  addBatchPayment: (batchId, payment) => {
    const { db, currentRole } = get();
    const batch = db.batchCosts.find((b) => b.id === batchId);
    if (!batch) return { ok: false, error: 'Batch entry not found.' };
    if (payment.amount <= 0) return { ok: false, error: 'Payment amount must be positive.' };

    const newPayment = { ...payment, id: createId('pay') };
    const paidAmount = batch.paidAmount + payment.amount;
    const metrics = computeBatchMetrics({
      feedCost: batch.feedCost,
      labourCost: batch.labourCost,
      otherCost: batch.otherCost,
      saleIncome: batch.saleIncome,
      paidAmount,
    });

    const nextDb: PersistedDatabase = {
      ...db,
      batchCosts: db.batchCosts.map((b) =>
        b.id === batchId
          ? { ...b, paidAmount, ...metrics, payments: [newPayment, ...b.payments], updatedAt: new Date().toISOString() }
          : b
      ),
      activity: [
        makeActivity(currentRole, 'payment', 'batch_cost', batchId, batch.refId, `Posted demo settlement payment ₹${payment.amount.toLocaleString('en-IN')} on ${batch.refId}`),
        ...db.activity,
      ],
    };
    persist(nextDb);
    set({ db: nextDb });
    return { ok: true, id: newPayment.id };
  },

  setBatchCloseStatus: (batchId, status, approvalState, note) => {
    const { db, currentRole } = get();
    const batch = db.batchCosts.find((b) => b.id === batchId);
    if (!batch) return { ok: false, error: 'Batch entry not found.' };
    const nextDb: PersistedDatabase = {
      ...db,
      batchCosts: db.batchCosts.map((b) =>
        b.id === batchId ? { ...b, closeStatus: status, approvalState, updatedAt: new Date().toISOString() } : b
      ),
      activity: [
        makeActivity(currentRole, status === 'closed' ? 'close' : status === 'reversed' ? 'reverse' : 'approve', 'batch_cost', batchId, batch.refId, `Set batch ${batch.refId} close status to ${status}`, note),
        ...db.activity,
      ],
    };
    persist(nextDb);
    set({ db: nextDb });
    return { ok: true, id: batchId };
  },

  // ---------- Settings & Backup ----------
  updateSettings: (partial) => {
    const { db, currentRole } = get();
    const nextSettings: AppSettings = {
      ...db.settings,
      ...partial,
      businessProfile: { ...db.settings.businessProfile, ...(partial.businessProfile ?? {}) },
      numbering: { ...db.settings.numbering, ...(partial.numbering ?? {}) },
      dictionaries: { ...db.settings.dictionaries, ...(partial.dictionaries ?? {}) },
    };
    const nextDb: PersistedDatabase = {
      ...db,
      settings: nextSettings,
      activity: [
        makeActivity(currentRole, 'settings', 'settings', 'settings', 'SETTINGS', 'Updated application settings'),
        ...db.activity,
      ],
    };
    persist(nextDb);
    set({ db: nextDb });
  },

  restoreBackup: (json) => {
    const check = validateBackupObject(json);
    if (!check.valid || !check.db) {
      return { ok: false, error: check.error || 'Invalid backup file.' };
    }
    const { currentRole } = get();
    const nextDb: PersistedDatabase = {
      ...check.db,
      activity: [
        makeActivity(currentRole, 'import', 'settings', 'backup', 'BACKUP', 'Restored validated JSON backup'),
        ...(check.db.activity ?? []),
      ],
    };
    persist(nextDb);
    set({ db: nextDb });
    return { ok: true };
  },

  resetDemoData: () => {
    const seed = createSeedDatabase();
    persist(seed);
    set({ db: seed });
  },
}));
