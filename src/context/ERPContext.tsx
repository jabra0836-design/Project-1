import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAPPED_OWNER_EMAIL,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testFirestoreConnection,
} from '../lib/firebase';
import {
  createDemoDataset,
  DEFAULT_ACCOUNTS,
  EMPTY_DATASET,
  type ERPDataset,
} from '../data/demoData';
import type {
  Account,
  Branch,
  CompanySettings,
  Customer,
  CustomerPayment,
  Expense,
  JournalEntry,
  JournalLine,
  Language,
  Product,
  PurchaseOrder,
  Roll,
  SalesInvoice,
  SalesReturn,
  Shipment,
  Supplier,
  ThemeMode,
  UserProfile,
  Warehouse,
} from '../types/erp';
import { makeBarcode, safeId, todayISO } from '../lib/format';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface ReceiveShipmentPayload {
  shipmentId: string;
  branchId: string;
  warehouseId: string;
  productId: string;
  rollsReceived: number;
  rollsDamaged: number;
  rollsMissing: number;
  unitPurchasePriceUsd: number;
  allocationMethod: 'equal_per_roll' | 'value_proportion';
  shippingCostUsd: number;
  insuranceCostUsd: number;
  customsCostUsd: number;
  clearanceCostUsd: number;
  transportCostUsd: number;
  otherCostUsd: number;
}

interface CreateSalePayload {
  branchId: string;
  customerId: string;
  rollIds: string[];
  discountUsd: number;
  saleType: 'cash' | 'credit' | 'partial';
  paidUsd: number;
  paymentMethod: 'cash' | 'bank' | 'mobile_money';
  notes?: string;
}

interface ERPContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  isDemo: boolean;
  dataLoading: boolean;
  dataError: string | null;
  lang: Language;
  setLang: (l: Language) => void;
  theme: ThemeMode;
  toggleTheme: () => void;
  selectedBranchId: string;
  setSelectedBranchId: (id: string) => void;
  dataset: ERPDataset;
  toasts: ToastMessage[];
  toast: (text: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;
  signIn: () => Promise<void>;
  logOut: () => Promise<void>;
  enterDemoMode: () => void;
  exitDemoMode: () => void;
  refreshLiveData: () => Promise<void>;
  isOwner: boolean;
  isManager: boolean;
  // Mutations
  saveBranch: (input: Omit<Branch, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>, existingId?: string) => Promise<void>;
  saveWarehouse: (input: Omit<Warehouse, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>, existingId?: string) => Promise<void>;
  saveProduct: (input: Omit<Product, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>, existingId?: string) => Promise<void>;
  addRollsBatch: (input: {
    productId: string;
    branchId: string;
    warehouseId?: string;
    qty: number;
    landedCostUsd: number;
    batchNumber?: string;
  }) => Promise<void>;
  updateRollStatus: (rollId: string, newStatus: Roll['status'], notes?: string) => Promise<void>;
  saveSupplier: (input: Omit<Supplier, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>, existingId?: string) => Promise<void>;
  createPO: (input: Omit<PurchaseOrder, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updatePOStatus: (poId: string, status: PurchaseOrder['status']) => Promise<void>;
  createShipment: (input: Omit<Shipment, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  receiveShipment: (payload: ReceiveShipmentPayload) => Promise<void>;
  saveCustomer: (input: Omit<Customer, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>, existingId?: string) => Promise<void>;
  createSale: (payload: CreateSalePayload) => Promise<SalesInvoice>;
  approveInvoice: (invoiceId: string, approve: boolean) => Promise<void>;
  recordCustomerPayment: (input: {
    customerId: string;
    invoiceId?: string;
    branchId: string;
    amountUsd: number;
    method: 'cash' | 'bank' | 'mobile_money';
    reference?: string;
    notes?: string;
  }) => Promise<void>;
  createSalesReturn: (input: {
    invoiceId: string;
    rollIds: string[];
    reason: string;
  }) => Promise<void>;
  approveSalesReturn: (returnId: string, approve: boolean) => Promise<void>;
  createExpense: (input: Omit<Expense, 'id' | 'expenseNumber' | 'createdBy' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  approveExpense: (expenseId: string, approve: boolean) => Promise<void>;
  createManualJournal: (input: {
    date: string;
    description: string;
    branchId?: string;
    lines: JournalLine[];
  }) => Promise<void>;
  reverseJournalEntry: (entryId: string) => Promise<void>;
  seedDefaultAccounts: () => Promise<void>;
  markNotificationRead: (notifId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  saveSettings: (settings: CompanySettings) => Promise<void>;
  buildAISnapshot: () => Record<string, unknown>;
}

const ERPContext = createContext<ERPContextValue | null>(null);

function tsToStr(v: unknown): string | undefined {
  if (!v) return undefined;
  if (typeof v === 'string') return v;
  const maybeTs = v as Timestamp;
  if (typeof maybeTs.toDate === 'function') {
    return maybeTs.toDate().toISOString().slice(0, 10);
  }
  return undefined;
}

function mapDoc<T>(id: string, data: Record<string, unknown>): T {
  const out: Record<string, unknown> = { ...data, id };
  if ('createdAt' in out) out.createdAt = tsToStr(out.createdAt);
  if ('updatedAt' in out) out.updatedAt = tsToStr(out.updatedAt);
  return out as T;
}

export function ERPProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isDemo, setIsDemo] = useState(false);
  const [demoData, setDemoData] = useState<ERPDataset>(() => createDemoDataset());
  const [liveData, setLiveData] = useState<ERPDataset>(EMPTY_DATASET);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  const [lang, setLangState] = useState<Language>(() => {
    try {
      return (localStorage.getItem('musalsal_lang') as Language) || 'so';
    } catch {
      return 'so';
    }
  });
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      return (localStorage.getItem('musalsal_theme') as ThemeMode) || 'light';
    } catch {
      return 'light';
    }
  });
  const [selectedBranchId, setSelectedBranchId] = useState('all');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const toast = useCallback((text: string, type: ToastMessage['type'] = 'success') => {
    const id = safeId('TST');
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const setLang = useCallback((l: Language) => {
    setLangState(l);
    try {
      localStorage.setItem('musalsal_lang', l);
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem('musalsal_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((t) => (t === 'dark' ? 'light' : 'dark'));
  }, []);

  // Auth listener
  useEffect(() => {
    testFirestoreConnection();
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setUser(fbUser);
      if (!fbUser) {
        setProfile(null);
        setAuthReady(true);
        return;
      }
      try {
        const ref = doc(db, 'users', fbUser.uid);
        const snap = await getDoc(ref);
        if (snap.exists()) {
          setProfile(mapDoc<UserProfile>(snap.id, snap.data()));
        } else {
          const isOwnerEmail =
            fbUser.emailVerified && fbUser.email?.toLowerCase() === BOOTSTRAPPED_OWNER_EMAIL;
          const newProfile: Record<string, unknown> = {
            uid: fbUser.uid,
            displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'User',
            email: fbUser.email || '',
            role: isOwnerEmail ? 'owner' : 'customer',
            status: 'active',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(ref, newProfile);
          setProfile({
            id: fbUser.uid,
            uid: fbUser.uid,
            displayName: newProfile.displayName as string,
            email: newProfile.email as string,
            role: newProfile.role as UserProfile['role'],
            status: 'active',
          });
        }
      } catch (err) {
        console.error('Failed loading user profile:', err);
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  const refreshLiveData = useCallback(async () => {
    if (!auth.currentUser || isDemo) return;
    if (profile && profile.role === 'customer') return;
    setDataLoading(true);
    setDataError(null);
    const loadCol = async <T,>(name: string, maxRows = 120): Promise<T[]> => {
      try {
        const q = query(collection(db, name), limit(maxRows));
        const snap = await getDocs(q);
        return snap.docs.map((d) => mapDoc<T>(d.id, d.data()));
      } catch (err) {
        console.warn(`Could not load ${name}:`, err);
        return [];
      }
    };
    try {
      const [
        branches,
        warehouses,
        products,
        rolls,
        inventoryMovements,
        suppliers,
        purchaseOrders,
        shipments,
        customers,
        salesInvoices,
        customerPayments,
        salesReturns,
        accounts,
        journalEntries,
        expenses,
        notifications,
        auditLogs,
      ] = await Promise.all([
        loadCol<Branch>('branches', 50),
        loadCol<Warehouse>('warehouses', 50),
        loadCol<Product>('products', 120),
        loadCol<Roll>('rolls', 300),
        loadCol<ERPDataset['inventoryMovements'][0]>('inventoryMovements', 120),
        loadCol<Supplier>('suppliers', 60),
        loadCol<PurchaseOrder>('purchaseOrders', 80),
        loadCol<Shipment>('shipments', 80),
        loadCol<Customer>('customers', 120),
        loadCol<SalesInvoice>('salesInvoices', 120),
        loadCol<CustomerPayment>('customerPayments', 120),
        loadCol<SalesReturn>('salesReturns', 80),
        loadCol<Account>('accounts', 40),
        loadCol<JournalEntry>('journalEntries', 120),
        loadCol<Expense>('expenses', 120),
        loadCol<ERPDataset['notifications'][0]>('notifications', 60),
        loadCol<ERPDataset['auditLogs'][0]>('auditLogs', 80),
      ]);

      let settings = EMPTY_DATASET.settings;
      try {
        const sSnap = await getDoc(doc(db, 'settings', 'company'));
        if (sSnap.exists()) {
          settings = { ...settings, ...(sSnap.data() as Partial<CompanySettings>) };
        }
      } catch {
        // default settings
      }

      setLiveData({
        branches,
        warehouses,
        products,
        rolls,
        inventoryMovements,
        suppliers,
        purchaseOrders,
        shipments,
        customers,
        salesInvoices,
        customerPayments,
        salesReturns,
        accounts,
        journalEntries,
        expenses,
        notifications,
        auditLogs,
        settings,
      });
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Failed loading database.');
    } finally {
      setDataLoading(false);
    }
  }, [isDemo, profile]);

  useEffect(() => {
    if (authReady && user && !isDemo && profile && profile.role !== 'customer') {
      refreshLiveData();
    }
  }, [authReady, user, isDemo, profile, refreshLiveData]);

  const signIn = async () => {
    try {
      setIsDemo(false);
      await signInWithPopup(auth, googleProvider);
      toast(lang === 'so' ? 'Si guul leh ayaad u soo gashay.' : 'Signed in successfully.');
    } catch (err) {
      toast(
        err instanceof Error ? err.message : lang === 'so' ? 'Galitaanku wuu fashilmay.' : 'Sign-in failed.',
        'error',
      );
    }
  };

  const logOut = async () => {
    setIsDemo(false);
    await signOut(auth);
    setLiveData(EMPTY_DATASET);
    setSelectedBranchId('all');
  };

  const enterDemoMode = () => {
    setDemoData(createDemoDataset());
    setIsDemo(true);
    setSelectedBranchId('all');
    toast(
      lang === 'so'
        ? 'Demo Mode waa shidmay — Xogta tijaabada ayaa muuqata.'
        : 'Demo Mode activated with isolated sample records.',
      'info',
    );
  };

  const exitDemoMode = () => {
    setIsDemo(false);
    setSelectedBranchId('all');
  };

  const dataset = isDemo ? demoData : liveData;
  const actorUid = isDemo ? 'demo-owner' : auth.currentUser?.uid || '';
  const actorName = isDemo
    ? 'Demo Owner'
    : profile?.displayName || auth.currentUser?.email || 'Staff';

  const isOwner =
    isDemo ||
    profile?.role === 'owner' ||
    (!!user?.emailVerified && user.email?.toLowerCase() === BOOTSTRAPPED_OWNER_EMAIL);
  const isManager =
    isOwner || profile?.role === 'general_manager' || profile?.role === 'branch_manager';

  const appendAudit = (
    mut: (log: ERPDataset['auditLogs'][0]) => void,
    action: string,
    module: string,
    recordId: string,
    summary: string,
    branchId?: string | null,
  ) => {
    const entry = {
      id: safeId('AUD'),
      actorUid,
      actorName,
      action,
      module,
      recordId,
      branchId: branchId || null,
      summary: summary.slice(0, 300),
      createdAt: todayISO(),
    };
    mut(entry);
    return entry;
  };

  // ---------- Mutations ----------
  const saveBranch: ERPContextValue['saveBranch'] = async (input, existingId) => {
    const id = existingId || safeId('BR');
    if (isDemo) {
      setDemoData((prev) => {
        const record: Branch = { ...input, id, createdBy: actorUid, createdAt: todayISO() };
        const branches = existingId
          ? prev.branches.map((b) => (b.id === id ? { ...b, ...input } : b))
          : [record, ...prev.branches];
        const logs = [...prev.auditLogs];
        appendAudit((l) => logs.unshift(l), existingId ? 'UPDATE_BRANCH' : 'CREATE_BRANCH', 'Branches', id, `${input.name} (${input.city})`, id);
        return { ...prev, branches, auditLogs: logs };
      });
      toast(lang === 'so' ? 'Laanta waa la kaydiyey (Demo).' : 'Branch saved (Demo).');
      return;
    }
    try {
      const ref = doc(db, 'branches', id);
      if (existingId) {
        await updateDoc(ref, { ...input, updatedAt: serverTimestamp() });
      } else {
        await setDoc(ref, { ...input, createdBy: actorUid, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      }
      await setDoc(doc(db, 'auditLogs', safeId('AUD')), {
        actorUid, actorName, action: existingId ? 'UPDATE_BRANCH' : 'CREATE_BRANCH',
        module: 'Branches', recordId: id, branchId: id, summary: `${input.name} (${input.city})`, createdAt: serverTimestamp(),
      });
      await refreshLiveData();
      toast(lang === 'so' ? 'Laanta waa la kaydiyey.' : 'Branch saved.');
    } catch (err) {
      handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, `branches/${id}`);
    }
  };

  const saveWarehouse: ERPContextValue['saveWarehouse'] = async (input, existingId) => {
    const id = existingId || safeId('WH');
    if (isDemo) {
      setDemoData((prev) => {
        const record: Warehouse = { ...input, id, createdBy: actorUid, createdAt: todayISO() };
        const warehouses = existingId
          ? prev.warehouses.map((w) => (w.id === id ? { ...w, ...input } : w))
          : [record, ...prev.warehouses];
        return { ...prev, warehouses };
      });
      toast(lang === 'so' ? 'Bakhaarka waa la kaydiyey (Demo).' : 'Warehouse saved (Demo).');
      return;
    }
    try {
      const ref = doc(db, 'warehouses', id);
      if (existingId) await updateDoc(ref, { ...input, updatedAt: serverTimestamp() });
      else await setDoc(ref, { ...input, createdBy: actorUid, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      await refreshLiveData();
      toast(lang === 'so' ? 'Bakhaarka waa la kaydiyey.' : 'Warehouse saved.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `warehouses/${id}`);
    }
  };

  const saveProduct: ERPContextValue['saveProduct'] = async (input, existingId) => {
    const id = existingId || safeId('PRD');
    if (isDemo) {
      setDemoData((prev) => {
        const record: Product = { ...input, id, createdBy: actorUid, createdAt: todayISO() };
        const products = existingId
          ? prev.products.map((p) => (p.id === id ? { ...p, ...input } : p))
          : [record, ...prev.products];
        return { ...prev, products };
      });
      toast(lang === 'so' ? 'Alaabta waa la kaydiyey (Demo).' : 'Product saved (Demo).');
      return;
    }
    try {
      const ref = doc(db, 'products', id);
      if (existingId) await updateDoc(ref, { ...input, updatedAt: serverTimestamp() });
      else await setDoc(ref, { ...input, createdBy: actorUid, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      await refreshLiveData();
      toast(lang === 'so' ? 'Alaabta waa la kaydiyey.' : 'Product saved.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `products/${id}`);
    }
  };

  const addRollsBatch: ERPContextValue['addRollsBatch'] = async (input) => {
    const prod = dataset.products.find((p) => p.id === input.productId);
    if (!prod) throw new Error('Product not found');
    const qty = Math.max(1, Math.min(50, Math.floor(input.qty)));
    const newRolls: Roll[] = [];
    for (let i = 0; i < qty; i++) {
      const id = safeId('RL');
      const rollCode = `RL-${prod.category.slice(0, 3).toUpperCase()}-${id.slice(-6)}`;
      newRolls.push({
        id,
        rollCode,
        barcode: makeBarcode(rollCode),
        productId: prod.id,
        productName: prod.name,
        category: prod.category,
        branchId: input.branchId,
        warehouseId: input.warehouseId || null,
        batchNumber: input.batchNumber || `BATCH-${todayISO()}`,
        dateReceived: todayISO(),
        purchaseCostUsd: prod.purchasePriceUsd,
        landedCostUsd: input.landedCostUsd,
        sellingPriceUsd: prod.wholesalePriceUsd,
        status: 'available',
        createdBy: actorUid,
        createdAt: todayISO(),
      });
    }
    if (isDemo) {
      setDemoData((prev) => ({
        ...prev,
        rolls: [...newRolls, ...prev.rolls],
        inventoryMovements: [
          ...newRolls.map((r) => ({
            id: safeId('MOV'), rollId: r.id, rollCode: r.rollCode, type: 'received' as const,
            fromStatus: 'in_transit', toStatus: 'available', branchId: r.branchId,
            notes: `Added batch ${r.batchNumber}`, createdBy: actorUid, createdAt: todayISO(),
          })),
          ...prev.inventoryMovements,
        ],
      }));
      toast(lang === 'so' ? `${qty} rolls ayaa la diiwaangeliyey (Demo).` : `${qty} rolls registered (Demo).`);
      return;
    }
    try {
      const batch = writeBatch(db);
      for (const r of newRolls) {
        const { id, createdAt: _c, ...rest } = r;
        batch.set(doc(db, 'rolls', id), { ...rest, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
        batch.set(doc(db, 'inventoryMovements', safeId('MOV')), {
          rollId: id, rollCode: r.rollCode, type: 'received', fromStatus: 'in_transit',
          toStatus: 'available', branchId: r.branchId, notes: `Batch ${r.batchNumber}`,
          createdBy: actorUid, createdAt: serverTimestamp(),
        });
      }
      await batch.commit();
      await refreshLiveData();
      toast(lang === 'so' ? `${qty} rolls ayaa la diiwaangeliyey.` : `${qty} rolls registered.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'rolls');
    }
  };

  const updateRollStatus: ERPContextValue['updateRollStatus'] = async (rollId, newStatus, notes) => {
    const roll = dataset.rolls.find((r) => r.id === rollId);
    if (!roll) return;
    if (isDemo) {
      setDemoData((prev) => ({
        ...prev,
        rolls: prev.rolls.map((r) => (r.id === rollId ? { ...r, status: newStatus, notes } : r)),
        inventoryMovements: [
          {
            id: safeId('MOV'), rollId, rollCode: roll.rollCode,
            type: newStatus === 'damaged' ? 'damage' : 'adjustment',
            fromStatus: roll.status, toStatus: newStatus, branchId: roll.branchId,
            notes: notes || '', createdBy: actorUid, createdAt: todayISO(),
          },
          ...prev.inventoryMovements,
        ],
      }));
      toast(lang === 'so' ? 'Xaaladda roll-ka waa la cusboonaysiiyey (Demo).' : 'Roll status updated (Demo).');
      return;
    }
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'rolls', rollId), { status: newStatus, notes: notes || '', updatedAt: serverTimestamp() });
      batch.set(doc(db, 'inventoryMovements', safeId('MOV')), {
        rollId, rollCode: roll.rollCode, type: newStatus === 'damaged' ? 'damage' : 'adjustment',
        fromStatus: roll.status, toStatus: newStatus, branchId: roll.branchId, notes: notes || '',
        createdBy: actorUid, createdAt: serverTimestamp(),
      });
      await batch.commit();
      await refreshLiveData();
      toast(lang === 'so' ? 'Xaaladda roll-ka waa la cusboonaysiiyey.' : 'Roll status updated.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `rolls/${rollId}`);
    }
  };

  const saveSupplier: ERPContextValue['saveSupplier'] = async (input, existingId) => {
    const id = existingId || safeId('SUP');
    if (isDemo) {
      setDemoData((prev) => {
        const record: Supplier = { ...input, id, createdBy: actorUid, createdAt: todayISO() };
        return {
          ...prev,
          suppliers: existingId
            ? prev.suppliers.map((s) => (s.id === id ? { ...s, ...input } : s))
            : [record, ...prev.suppliers],
        };
      });
      toast(lang === 'so' ? 'Alaab-qeybiyaha waa la kaydiyey (Demo).' : 'Supplier saved (Demo).');
      return;
    }
    try {
      const ref = doc(db, 'suppliers', id);
      if (existingId) await updateDoc(ref, { ...input, updatedAt: serverTimestamp() });
      else await setDoc(ref, { ...input, createdBy: actorUid, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      await refreshLiveData();
      toast(lang === 'so' ? 'Alaab-qeybiyaha waa la kaydiyey.' : 'Supplier saved.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `suppliers/${id}`);
    }
  };

  const createPO: ERPContextValue['createPO'] = async (input) => {
    const id = safeId('PO');
    if (isDemo) {
      setDemoData((prev) => ({
        ...prev,
        purchaseOrders: [{ ...input, id, createdBy: actorUid, createdAt: todayISO() }, ...prev.purchaseOrders],
        suppliers: prev.suppliers.map((s) =>
          s.id === input.supplierId ? { ...s, balanceUsd: s.balanceUsd + (input.totalAmountUsd - input.paidAmountUsd) } : s,
        ),
      }));
      toast(lang === 'so' ? 'Purchase Order waa la abuuray (Demo).' : 'Purchase order created (Demo).');
      return;
    }
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'purchaseOrders', id), {
        ...input, createdBy: actorUid, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
      });
      const sup = dataset.suppliers.find((s) => s.id === input.supplierId);
      if (sup && input.totalAmountUsd > input.paidAmountUsd) {
        batch.update(doc(db, 'suppliers', sup.id), {
          balanceUsd: sup.balanceUsd + (input.totalAmountUsd - input.paidAmountUsd),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      await refreshLiveData();
      toast(lang === 'so' ? 'Purchase Order waa la abuuray.' : 'Purchase order created.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `purchaseOrders/${id}`);
    }
  };

  const updatePOStatus: ERPContextValue['updatePOStatus'] = async (poId, status) => {
    if (isDemo) {
      setDemoData((prev) => ({
        ...prev,
        purchaseOrders: prev.purchaseOrders.map((p) => (p.id === poId ? { ...p, status } : p)),
      }));
      toast(lang === 'so' ? 'Xaaladda PO waa la cusboonaysiiyey (Demo).' : 'PO status updated (Demo).');
      return;
    }
    try {
      await updateDoc(doc(db, 'purchaseOrders', poId), { status, updatedAt: serverTimestamp() });
      await refreshLiveData();
      toast(lang === 'so' ? 'Xaaladda PO waa la cusboonaysiiyey.' : 'PO status updated.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `purchaseOrders/${poId}`);
    }
  };

  const createShipment: ERPContextValue['createShipment'] = async (input) => {
    const id = safeId('SHP');
    if (isDemo) {
      setDemoData((prev) => ({
        ...prev,
        shipments: [{ ...input, id, createdBy: actorUid, createdAt: todayISO() }, ...prev.shipments],
      }));
      toast(lang === 'so' ? 'Shipment waa la diiwaangeliyey (Demo).' : 'Shipment registered (Demo).');
      return;
    }
    try {
      await setDoc(doc(db, 'shipments', id), {
        ...input, createdBy: actorUid, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
      });
      await refreshLiveData();
      toast(lang === 'so' ? 'Shipment waa la diiwaangeliyey.' : 'Shipment registered.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `shipments/${id}`);
    }
  };

  const receiveShipment: ERPContextValue['receiveShipment'] = async (p) => {
    const shp = dataset.shipments.find((s) => s.id === p.shipmentId);
    const prod = dataset.products.find((pr) => pr.id === p.productId);
    if (!shp || !prod) throw new Error('Shipment or product not found.');

    const totalExtraCost =
      p.shippingCostUsd +
      p.insuranceCostUsd +
      p.customsCostUsd +
      p.clearanceCostUsd +
      p.transportCostUsd +
      p.otherCostUsd;
    const goodRolls = Math.max(0, Math.min(50, Math.floor(p.rollsReceived)));
    const totalBase = goodRolls * p.unitPurchasePriceUsd;
    const perRollExtra =
      goodRolls > 0
        ? p.allocationMethod === 'equal_per_roll'
          ? totalExtraCost / goodRolls
          : totalBase > 0
            ? (p.unitPurchasePriceUsd / totalBase) * totalExtraCost
            : 0
        : 0;
    const landedCostUsd = Number((p.unitPurchasePriceUsd + perRollExtra).toFixed(2));
    const totalInventoryCost = Number((goodRolls * landedCostUsd).toFixed(2));

    const newRolls: Roll[] = [];
    for (let i = 0; i < goodRolls; i++) {
      const id = safeId('RL');
      const rollCode = `RL-${prod.category.slice(0, 3).toUpperCase()}-${id.slice(-6)}`;
      newRolls.push({
        id,
        rollCode,
        barcode: makeBarcode(rollCode),
        productId: prod.id,
        productName: prod.name,
        category: prod.category,
        shipmentId: shp.id,
        branchId: p.branchId,
        warehouseId: p.warehouseId,
        batchNumber: shp.shipmentCode,
        dateReceived: todayISO(),
        purchaseCostUsd: p.unitPurchasePriceUsd,
        landedCostUsd,
        sellingPriceUsd: prod.wholesalePriceUsd,
        status: 'available',
        createdBy: actorUid,
        createdAt: todayISO(),
      });
    }

    const jeId = safeId('JE');
    const je: JournalEntry = {
      id: jeId,
      entryNumber: `JE-${jeId.slice(-6)}`,
      date: todayISO(),
      description: `Goods Receiving ${shp.shipmentCode} (${goodRolls} rolls, Landed $${landedCostUsd})`,
      referenceType: 'shipment',
      referenceId: shp.id,
      branchId: p.branchId,
      totalDebitUsd: totalInventoryCost,
      totalCreditUsd: totalInventoryCost,
      isReversal: false,
      lines: [
        { accountCode: '1200', accountName: 'Textile Roll Inventory', debitUsd: totalInventoryCost, creditUsd: 0 },
        { accountCode: '2000', accountName: 'Accounts Payable (Suppliers)', debitUsd: 0, creditUsd: totalInventoryCost },
      ],
      createdBy: actorUid,
      createdAt: todayISO(),
    };

    if (isDemo) {
      setDemoData((prev) => ({
        ...prev,
        shipments: prev.shipments.map((s) =>
          s.id === shp.id
            ? {
                ...s,
                status: 'received',
                actualArrival: todayISO(),
                allocationMethod: p.allocationMethod,
                shippingCostUsd: p.shippingCostUsd,
                insuranceCostUsd: p.insuranceCostUsd,
                customsCostUsd: p.customsCostUsd,
                clearanceCostUsd: p.clearanceCostUsd,
                transportCostUsd: p.transportCostUsd,
                otherCostUsd: p.otherCostUsd,
                rollsReceived: p.rollsReceived,
                rollsDamaged: p.rollsDamaged,
                rollsMissing: p.rollsMissing,
                branchId: p.branchId,
                warehouseId: p.warehouseId,
              }
            : s,
        ),
        rolls: [...newRolls, ...prev.rolls],
        journalEntries: totalInventoryCost > 0 ? [je, ...prev.journalEntries] : prev.journalEntries,
        accounts: prev.accounts.map((a) =>
          a.code === '1200'
            ? { ...a, balanceUsd: Number((a.balanceUsd + totalInventoryCost).toFixed(2)) }
            : a.code === '2000'
              ? { ...a, balanceUsd: Number((a.balanceUsd + totalInventoryCost).toFixed(2)) }
              : a,
        ),
      }));
      toast(
        lang === 'so'
          ? `Alaabta waa la guddoomay: ${goodRolls} rolls (Landed $${landedCostUsd}) (Demo).`
          : `Received ${goodRolls} rolls at landed cost $${landedCostUsd} (Demo).`,
      );
      return;
    }

    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'shipments', shp.id), {
        status: 'received',
        actualArrival: todayISO(),
        allocationMethod: p.allocationMethod,
        shippingCostUsd: p.shippingCostUsd,
        insuranceCostUsd: p.insuranceCostUsd,
        customsCostUsd: p.customsCostUsd,
        clearanceCostUsd: p.clearanceCostUsd,
        transportCostUsd: p.transportCostUsd,
        otherCostUsd: p.otherCostUsd,
        rollsReceived: p.rollsReceived,
        rollsDamaged: p.rollsDamaged,
        rollsMissing: p.rollsMissing,
        branchId: p.branchId,
        warehouseId: p.warehouseId,
        updatedAt: serverTimestamp(),
      });
      for (const r of newRolls) {
        const { id, createdAt: _c, ...rest } = r;
        batch.set(doc(db, 'rolls', id), { ...rest, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
        batch.set(doc(db, 'inventoryMovements', safeId('MOV')), {
          rollId: id, rollCode: r.rollCode, type: 'received', fromStatus: 'in_transit',
          toStatus: 'available', branchId: p.branchId, referenceId: shp.shipmentCode,
          notes: `Landed cost $${landedCostUsd}`, createdBy: actorUid, createdAt: serverTimestamp(),
        });
      }
      if (totalInventoryCost > 0) {
        const { id: _jid, createdAt: _jc, ...jRest } = je;
        batch.set(doc(db, 'journalEntries', jeId), { ...jRest, createdAt: serverTimestamp() });
      }
      await batch.commit();
      await refreshLiveData();
      toast(
        lang === 'so'
          ? `Alaabta waa la guddoomay: ${goodRolls} rolls (Landed $${landedCostUsd}).`
          : `Received ${goodRolls} rolls at landed cost $${landedCostUsd}.`,
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `shipments/${shp.id}`);
    }
  };

  const saveCustomer: ERPContextValue['saveCustomer'] = async (input, existingId) => {
    const id = existingId || safeId('CUS');
    if (isDemo) {
      setDemoData((prev) => {
        const record: Customer = { ...input, id, createdBy: actorUid, createdAt: todayISO() };
        return {
          ...prev,
          customers: existingId
            ? prev.customers.map((c) => (c.id === id ? { ...c, ...input } : c))
            : [record, ...prev.customers],
        };
      });
      toast(lang === 'so' ? 'Macmiilka waa la kaydiyey (Demo).' : 'Customer saved (Demo).');
      return;
    }
    try {
      const ref = doc(db, 'customers', id);
      if (existingId) await updateDoc(ref, { ...input, updatedAt: serverTimestamp() });
      else await setDoc(ref, { ...input, createdBy: actorUid, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      await refreshLiveData();
      toast(lang === 'so' ? 'Macmiilka waa la kaydiyey.' : 'Customer saved.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `customers/${id}`);
    }
  };

  const createSale: ERPContextValue['createSale'] = async (p) => {
    const customer = dataset.customers.find((c) => c.id === p.customerId);
    if (!customer) throw new Error('Customer not found.');
    const selectedRolls = p.rollIds
      .map((id) => dataset.rolls.find((r) => r.id === id))
      .filter((r): r is Roll => !!r);
    if (selectedRolls.length === 0) throw new Error('Select at least one available whole roll.');
    const unavailable = selectedRolls.find((r) => r.status !== 'available');
    if (unavailable) throw new Error(`Roll ${unavailable.rollCode} is no longer available.`);

    const subtotalUsd = Number(selectedRolls.reduce((s, r) => s + r.sellingPriceUsd, 0).toFixed(2));
    const discountUsd = Math.max(0, Math.min(subtotalUsd, Number(p.discountUsd || 0)));
    const totalUsd = Number((subtotalUsd - discountUsd).toFixed(2));
    const cogsUsd = Number(selectedRolls.reduce((s, r) => s + r.landedCostUsd, 0).toFixed(2));
    const paidUsd =
      p.saleType === 'cash'
        ? totalUsd
        : p.saleType === 'credit'
          ? 0
          : Math.max(0, Math.min(totalUsd, Number(p.paidUsd || 0)));
    const outstandingUsd = Number((totalUsd - paidUsd).toFixed(2));
    const paymentStatus: SalesInvoice['paymentStatus'] =
      outstandingUsd <= 0 ? 'paid' : paidUsd > 0 ? 'partially_paid' : 'unpaid';

    const maxDiscPct = dataset.settings.maxDiscountPercent ?? 10;
    const discPct = subtotalUsd > 0 ? (discountUsd / subtotalUsd) * 100 : 0;
    const exceedsCredit = customer.currentBalanceUsd + outstandingUsd > customer.creditLimitUsd && outstandingUsd > 0;
    const needsApproval = discPct > maxDiscPct || exceedsCredit;
    const approvalReason = discPct > maxDiscPct
      ? `Discount (${discPct.toFixed(1)}%) exceeds threshold (${maxDiscPct}%)`
      : exceedsCredit
        ? `Exceeds credit limit ($${customer.creditLimitUsd})`
        : '';

    const id = safeId('INV');
    const invoice: SalesInvoice = {
      id,
      invoiceNumber: `INV-${id.slice(-6)}`,
      customerId: customer.id,
      customerName: customer.name,
      branchId: p.branchId,
      salesStaffUid: actorUid,
      salesStaffName: actorName,
      saleType: p.saleType,
      rollIds: selectedRolls.map((r) => r.id),
      rollCount: selectedRolls.length,
      subtotalUsd,
      discountUsd,
      totalUsd,
      cogsUsd,
      paidUsd,
      outstandingUsd,
      paymentStatus,
      status: needsApproval ? 'pending_approval' : 'confirmed',
      approvalReason,
      notes: p.notes || '',
      date: todayISO(),
      createdBy: actorUid,
      createdAt: todayISO(),
    };

    const jeId = safeId('JE');
    const lines: JournalLine[] = [];
    if (paidUsd > 0) {
      lines.push({
        accountCode: p.paymentMethod === 'bank' ? '1010' : '1000',
        accountName: p.paymentMethod === 'bank' ? 'Bank Accounts (USD)' : 'Cash on Hand',
        debitUsd: paidUsd,
        creditUsd: 0,
      });
    }
    if (outstandingUsd > 0) {
      lines.push({
        accountCode: '1100',
        accountName: 'Accounts Receivable',
        debitUsd: outstandingUsd,
        creditUsd: 0,
      });
    }
    lines.push({ accountCode: '4000', accountName: 'Wholesale Sales Revenue', debitUsd: 0, creditUsd: totalUsd });
    if (cogsUsd > 0) {
      lines.push({ accountCode: '5000', accountName: 'Cost of Goods Sold (COGS)', debitUsd: cogsUsd, creditUsd: 0 });
      lines.push({ accountCode: '1200', accountName: 'Textile Roll Inventory', debitUsd: 0, creditUsd: cogsUsd });
    }
    const balancedTotal = Number((totalUsd + cogsUsd).toFixed(2));
    const je: JournalEntry = {
      id: jeId,
      entryNumber: `JE-${jeId.slice(-6)}`,
      date: todayISO(),
      description: `Wholesale Invoice ${invoice.invoiceNumber} (${customer.name})`,
      referenceType: 'invoice',
      referenceId: id,
      branchId: p.branchId,
      totalDebitUsd: balancedTotal,
      totalCreditUsd: balancedTotal,
      isReversal: false,
      lines,
      createdBy: actorUid,
      createdAt: todayISO(),
    };

    if (isDemo) {
      setDemoData((prev) => ({
        ...prev,
        salesInvoices: [invoice, ...prev.salesInvoices],
        rolls: prev.rolls.map((r) =>
          !needsApproval && invoice.rollIds.includes(r.id)
            ? { ...r, status: 'sold', soldInvoiceId: id }
            : r,
        ),
        customers: prev.customers.map((c) =>
          !needsApproval && c.id === customer.id
            ? { ...c, currentBalanceUsd: Number((c.currentBalanceUsd + outstandingUsd).toFixed(2)) }
            : c,
        ),
        journalEntries: !needsApproval ? [je, ...prev.journalEntries] : prev.journalEntries,
        auditLogs: [
          {
            id: safeId('AUD'), actorUid, actorName, action: needsApproval ? 'INVOICE_PENDING' : 'CREATE_INVOICE',
            module: 'Sales', recordId: invoice.invoiceNumber, branchId: p.branchId,
            summary: `${invoice.rollCount} rolls, $${totalUsd} (${customer.name})`, createdAt: todayISO(),
          },
          ...prev.auditLogs,
        ],
      }));
      toast(
        needsApproval
          ? lang === 'so'
            ? 'Invoice waxaa loo diray ansixinta maamulka (Demo).'
            : 'Invoice queued for manager approval (Demo).'
          : lang === 'so'
            ? `Invoice ${invoice.invoiceNumber} waa la xaqiijiyey (Demo).`
            : `Invoice ${invoice.invoiceNumber} confirmed (Demo).`,
      );
      return invoice;
    }

    try {
      await runTransaction(db, async (tx) => {
        if (!needsApproval) {
          for (const rid of invoice.rollIds) {
            const rRef = doc(db, 'rolls', rid);
            const rSnap = await tx.get(rRef);
            if (!rSnap.exists() || rSnap.data().status !== 'available') {
              throw new Error(`Roll ${rid} is no longer available.`);
            }
          }
          for (const rid of invoice.rollIds) {
            tx.update(doc(db, 'rolls', rid), {
              status: 'sold',
              soldInvoiceId: id,
              updatedAt: serverTimestamp(),
            });
            tx.set(doc(db, 'inventoryMovements', safeId('MOV')), {
              rollId: rid,
              rollCode: selectedRolls.find((x) => x.id === rid)?.rollCode || rid,
              type: 'sale',
              fromStatus: 'available',
              toStatus: 'sold',
              branchId: p.branchId,
              referenceId: invoice.invoiceNumber,
              createdBy: actorUid,
              createdAt: serverTimestamp(),
            });
          }
          if (outstandingUsd > 0) {
            tx.update(doc(db, 'customers', customer.id), {
              currentBalanceUsd: Number((customer.currentBalanceUsd + outstandingUsd).toFixed(2)),
              updatedAt: serverTimestamp(),
            });
          }
          const { id: _jid, createdAt: _jc, ...jRest } = je;
          tx.set(doc(db, 'journalEntries', jeId), { ...jRest, createdAt: serverTimestamp() });
        }
        const { id: _iid, createdAt: _ic, ...invRest } = invoice;
        tx.set(doc(db, 'salesInvoices', id), {
          ...invRest,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        if (paidUsd > 0 && !needsApproval) {
          tx.set(doc(db, 'customerPayments', safeId('PAY')), {
            receiptNumber: `RCP-${id.slice(-6)}`,
            customerId: customer.id,
            customerName: customer.name,
            invoiceId: id,
            branchId: p.branchId,
            amountUsd: paidUsd,
            method: p.paymentMethod,
            date: todayISO(),
            createdBy: actorUid,
            createdAt: serverTimestamp(),
          });
        }
        tx.set(doc(db, 'auditLogs', safeId('AUD')), {
          actorUid, actorName, action: needsApproval ? 'INVOICE_PENDING' : 'CREATE_INVOICE',
          module: 'Sales', recordId: invoice.invoiceNumber, branchId: p.branchId,
          summary: `${invoice.rollCount} rolls, $${totalUsd} (${customer.name})`, createdAt: serverTimestamp(),
        });
      });
      await refreshLiveData();
      toast(
        needsApproval
          ? lang === 'so'
            ? 'Invoice waxaa loo diray ansixin.'
            : 'Invoice sent for manager approval.'
          : lang === 'so'
            ? `Invoice ${invoice.invoiceNumber} waa la xaqiijiyey.`
            : `Invoice ${invoice.invoiceNumber} confirmed.`,
      );
      return invoice;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `salesInvoices/${id}`);
    }
  };

  const approveInvoice: ERPContextValue['approveInvoice'] = async (invoiceId, approve) => {
    const inv = dataset.salesInvoices.find((i) => i.id === invoiceId);
    if (!inv) return;
    if (isDemo) {
      setDemoData((prev) => ({
        ...prev,
        salesInvoices: prev.salesInvoices.map((i) =>
          i.id === invoiceId ? { ...i, status: approve ? 'confirmed' : 'cancelled' } : i,
        ),
        rolls: approve
          ? prev.rolls.map((r) =>
              inv.rollIds.includes(r.id) ? { ...r, status: 'sold', soldInvoiceId: inv.id } : r,
            )
          : prev.rolls,
        customers: approve
          ? prev.customers.map((c) =>
              c.id === inv.customerId
                ? { ...c, currentBalanceUsd: Number((c.currentBalanceUsd + inv.outstandingUsd).toFixed(2)) }
                : c,
            )
          : prev.customers,
      }));
      toast(approve ? (lang === 'so' ? 'Invoice waa la ansixiyey (Demo).' : 'Invoice approved (Demo).') : (lang === 'so' ? 'Invoice waa la kansalay (Demo).' : 'Invoice cancelled (Demo).'));
      return;
    }
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'salesInvoices', invoiceId), {
        status: approve ? 'confirmed' : 'cancelled',
        updatedAt: serverTimestamp(),
      });
      if (approve) {
        for (const rid of inv.rollIds) {
          batch.update(doc(db, 'rolls', rid), { status: 'sold', soldInvoiceId: invoiceId, updatedAt: serverTimestamp() });
        }
        const cust = dataset.customers.find((c) => c.id === inv.customerId);
        if (cust && inv.outstandingUsd > 0) {
          batch.update(doc(db, 'customers', cust.id), {
            currentBalanceUsd: Number((cust.currentBalanceUsd + inv.outstandingUsd).toFixed(2)),
            updatedAt: serverTimestamp(),
          });
        }
      }
      await batch.commit();
      await refreshLiveData();
      toast(approve ? (lang === 'so' ? 'Invoice waa la ansixiyey.' : 'Invoice approved.') : (lang === 'so' ? 'Invoice waa la kansalay.' : 'Invoice cancelled.'));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `salesInvoices/${invoiceId}`);
    }
  };

  const recordCustomerPayment: ERPContextValue['recordCustomerPayment'] = async (p) => {
    const cust = dataset.customers.find((c) => c.id === p.customerId);
    if (!cust) throw new Error('Customer not found');
    const id = safeId('PAY');
    const receiptNumber = `RCP-${id.slice(-6)}`;
    const newBal = Math.max(0, Number((cust.currentBalanceUsd - p.amountUsd).toFixed(2)));
    const jeId = safeId('JE');
    const je: JournalEntry = {
      id: jeId,
      entryNumber: `JE-${jeId.slice(-6)}`,
      date: todayISO(),
      description: `Customer Payment ${receiptNumber} (${cust.name})`,
      referenceType: 'payment',
      referenceId: id,
      branchId: p.branchId,
      totalDebitUsd: p.amountUsd,
      totalCreditUsd: p.amountUsd,
      isReversal: false,
      lines: [
        {
          accountCode: p.method === 'bank' ? '1010' : '1000',
          accountName: p.method === 'bank' ? 'Bank Accounts (USD)' : 'Cash on Hand',
          debitUsd: p.amountUsd,
          creditUsd: 0,
        },
        { accountCode: '1100', accountName: 'Accounts Receivable', debitUsd: 0, creditUsd: p.amountUsd },
      ],
      createdBy: actorUid,
      createdAt: todayISO(),
    };

    if (isDemo) {
      setDemoData((prev) => ({
        ...prev,
        customerPayments: [
          { id, receiptNumber, ...p, customerName: cust.name, date: todayISO(), createdBy: actorUid, createdAt: todayISO() },
          ...prev.customerPayments,
        ],
        customers: prev.customers.map((c) => (c.id === cust.id ? { ...c, currentBalanceUsd: newBal } : c)),
        salesInvoices: p.invoiceId
          ? prev.salesInvoices.map((inv) => {
              if (inv.id !== p.invoiceId) return inv;
              const paidUsd = Number((inv.paidUsd + p.amountUsd).toFixed(2));
              const outstandingUsd = Math.max(0, Number((inv.totalUsd - paidUsd).toFixed(2)));
              return { ...inv, paidUsd, outstandingUsd, paymentStatus: outstandingUsd <= 0 ? 'paid' : 'partially_paid' };
            })
          : prev.salesInvoices,
        journalEntries: [je, ...prev.journalEntries],
      }));
      toast(lang === 'so' ? `Lacag-bixin ${receiptNumber} waa la diiwaangeliyey (Demo).` : `Payment ${receiptNumber} recorded (Demo).`);
      return;
    }

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'customerPayments', id), {
        receiptNumber, customerId: cust.id, customerName: cust.name,
        invoiceId: p.invoiceId || null, branchId: p.branchId, amountUsd: p.amountUsd,
        method: p.method, reference: p.reference || '', date: todayISO(),
        notes: p.notes || '', createdBy: actorUid, createdAt: serverTimestamp(),
      });
      batch.update(doc(db, 'customers', cust.id), { currentBalanceUsd: newBal, updatedAt: serverTimestamp() });
      if (p.invoiceId) {
        const inv = dataset.salesInvoices.find((i) => i.id === p.invoiceId);
        if (inv) {
          const paidUsd = Number((inv.paidUsd + p.amountUsd).toFixed(2));
          const outstandingUsd = Math.max(0, Number((inv.totalUsd - paidUsd).toFixed(2)));
          batch.update(doc(db, 'salesInvoices', inv.id), {
            paidUsd, outstandingUsd, paymentStatus: outstandingUsd <= 0 ? 'paid' : 'partially_paid',
            updatedAt: serverTimestamp(),
          });
        }
      }
      const { id: _jid, createdAt: _jc, ...jRest } = je;
      batch.set(doc(db, 'journalEntries', jeId), { ...jRest, createdAt: serverTimestamp() });
      await batch.commit();
      await refreshLiveData();
      toast(lang === 'so' ? `Lacag-bixin ${receiptNumber} waa la diiwaangeliyey.` : `Payment ${receiptNumber} recorded.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `customerPayments/${id}`);
    }
  };

  const createSalesReturn: ERPContextValue['createSalesReturn'] = async (input) => {
    const inv = dataset.salesInvoices.find((i) => i.id === input.invoiceId);
    if (!inv) return;
    const id = safeId('RET');
    const refundAmountUsd = Number(
      input.rollIds.reduce((sum, rid) => sum + (dataset.rolls.find((r) => r.id === rid)?.sellingPriceUsd || 0), 0).toFixed(2),
    );
    const rec: SalesReturn = {
      id,
      returnNumber: `RET-${id.slice(-6)}`,
      invoiceId: inv.id,
      invoiceNumber: inv.invoiceNumber,
      customerId: inv.customerId,
      customerName: inv.customerName,
      branchId: inv.branchId,
      rollIds: input.rollIds,
      refundAmountUsd,
      reason: input.reason,
      status: 'pending',
      createdBy: actorUid,
      createdAt: todayISO(),
    };
    if (isDemo) {
      setDemoData((prev) => ({ ...prev, salesReturns: [rec, ...prev.salesReturns] }));
      toast(lang === 'so' ? 'Codsiga soo-celinta waa la gudbiyey (Demo).' : 'Return request submitted (Demo).');
      return;
    }
    try {
      const { id: _rid, createdAt: _rc, ...rest } = rec;
      await setDoc(doc(db, 'salesReturns', id), { ...rest, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      await refreshLiveData();
      toast(lang === 'so' ? 'Codsiga soo-celinta waa la gudbiyey.' : 'Return request submitted.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `salesReturns/${id}`);
    }
  };

  const approveSalesReturn: ERPContextValue['approveSalesReturn'] = async (returnId, approve) => {
    const ret = dataset.salesReturns.find((r) => r.id === returnId);
    if (!ret) return;
    if (isDemo) {
      setDemoData((prev) => ({
        ...prev,
        salesReturns: prev.salesReturns.map((r) => (r.id === returnId ? { ...r, status: approve ? 'approved' : 'rejected' } : r)),
        rolls: approve
          ? prev.rolls.map((rl) => (ret.rollIds.includes(rl.id) ? { ...rl, status: 'returned', soldInvoiceId: null } : rl))
          : prev.rolls,
      }));
      toast(approve ? (lang === 'so' ? 'Soo-celinta waa la ansixiyey (Demo).' : 'Return approved (Demo).') : (lang === 'so' ? 'Soo-celinta waa la diiday (Demo).' : 'Return rejected (Demo).'));
      return;
    }
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'salesReturns', returnId), { status: approve ? 'approved' : 'rejected', updatedAt: serverTimestamp() });
      if (approve) {
        for (const rid of ret.rollIds) {
          batch.update(doc(db, 'rolls', rid), { status: 'returned', soldInvoiceId: null, updatedAt: serverTimestamp() });
        }
      }
      await batch.commit();
      await refreshLiveData();
      toast(approve ? (lang === 'so' ? 'Soo-celinta waa la ansixiyey.' : 'Return approved.') : (lang === 'so' ? 'Soo-celinta waa la diiday.' : 'Return rejected.'));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `salesReturns/${returnId}`);
    }
  };

  const createExpense: ERPContextValue['createExpense'] = async (input) => {
    const id = safeId('EXP');
    const expenseNumber = `EXP-${id.slice(-6)}`;
    const rec: Expense = { ...input, id, expenseNumber, createdBy: actorUid, createdAt: todayISO() };
    const jeId = safeId('JE');
    const je: JournalEntry = {
      id: jeId,
      entryNumber: `JE-${jeId.slice(-6)}`,
      date: input.date,
      description: `Expense ${expenseNumber}: ${input.description}`,
      referenceType: 'expense',
      referenceId: id,
      branchId: input.branchId,
      totalDebitUsd: input.amountUsd,
      totalCreditUsd: input.amountUsd,
      isReversal: false,
      lines: [
        { accountCode: '6000', accountName: 'Operating Expenses', debitUsd: input.amountUsd, creditUsd: 0 },
        {
          accountCode: input.paymentMethod === 'bank' ? '1010' : '1000',
          accountName: input.paymentMethod === 'bank' ? 'Bank Accounts (USD)' : 'Cash on Hand',
          debitUsd: 0,
          creditUsd: input.amountUsd,
        },
      ],
      createdBy: actorUid,
      createdAt: todayISO(),
    };
    if (isDemo) {
      setDemoData((prev) => ({
        ...prev,
        expenses: [rec, ...prev.expenses],
        journalEntries: input.status === 'approved' ? [je, ...prev.journalEntries] : prev.journalEntries,
      }));
      toast(lang === 'so' ? 'Kharashka waa la diiwaangeliyey (Demo).' : 'Expense recorded (Demo).');
      return;
    }
    try {
      const batch = writeBatch(db);
      const { id: _eid, createdAt: _ec, ...rest } = rec;
      batch.set(doc(db, 'expenses', id), { ...rest, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      if (input.status === 'approved') {
        const { id: _jid, createdAt: _jc, ...jRest } = je;
        batch.set(doc(db, 'journalEntries', jeId), { ...jRest, createdAt: serverTimestamp() });
      }
      await batch.commit();
      await refreshLiveData();
      toast(lang === 'so' ? 'Kharashka waa la diiwaangeliyey.' : 'Expense recorded.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `expenses/${id}`);
    }
  };

  const approveExpense: ERPContextValue['approveExpense'] = async (expenseId, approve) => {
    const exp = dataset.expenses.find((e) => e.id === expenseId);
    if (!exp) return;
    if (isDemo) {
      setDemoData((prev) => ({
        ...prev,
        expenses: prev.expenses.map((e) => (e.id === expenseId ? { ...e, status: approve ? 'approved' : 'rejected' } : e)),
      }));
      toast(approve ? (lang === 'so' ? 'Kharashka waa la ansixiyey (Demo).' : 'Expense approved (Demo).') : (lang === 'so' ? 'Kharashka waa la diiday (Demo).' : 'Expense rejected (Demo).'));
      return;
    }
    try {
      await updateDoc(doc(db, 'expenses', expenseId), { status: approve ? 'approved' : 'rejected', updatedAt: serverTimestamp() });
      await refreshLiveData();
      toast(approve ? (lang === 'so' ? 'Kharashka waa la ansixiyey.' : 'Expense approved.') : (lang === 'so' ? 'Kharashka waa la diiday.' : 'Expense rejected.'));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `expenses/${expenseId}`);
    }
  };

  const createManualJournal: ERPContextValue['createManualJournal'] = async (input) => {
    const totalDebitUsd = Number(input.lines.reduce((s, l) => s + Number(l.debitUsd || 0), 0).toFixed(2));
    const totalCreditUsd = Number(input.lines.reduce((s, l) => s + Number(l.creditUsd || 0), 0).toFixed(2));
    if (totalDebitUsd <= 0 || totalDebitUsd !== totalCreditUsd) {
      throw new Error('Debits and Credits must be positive and equal.');
    }
    const id = safeId('JE');
    const je: JournalEntry = {
      id,
      entryNumber: `JE-${id.slice(-6)}`,
      date: input.date,
      description: input.description,
      referenceType: 'manual',
      branchId: input.branchId || null,
      totalDebitUsd,
      totalCreditUsd,
      isReversal: false,
      lines: input.lines,
      createdBy: actorUid,
      createdAt: todayISO(),
    };
    if (isDemo) {
      setDemoData((prev) => ({ ...prev, journalEntries: [je, ...prev.journalEntries] }));
      toast(lang === 'so' ? 'Journal entry waa la post-gareeyey (Demo).' : 'Journal entry posted (Demo).');
      return;
    }
    try {
      const { id: _id, createdAt: _c, ...rest } = je;
      await setDoc(doc(db, 'journalEntries', id), { ...rest, createdAt: serverTimestamp() });
      await refreshLiveData();
      toast(lang === 'so' ? 'Journal entry waa la post-gareeyey.' : 'Journal entry posted.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `journalEntries/${id}`);
    }
  };

  const reverseJournalEntry: ERPContextValue['reverseJournalEntry'] = async (entryId) => {
    const orig = dataset.journalEntries.find((j) => j.id === entryId);
    if (!orig) return;
    const revId = safeId('JE');
    const rev: JournalEntry = {
      id: revId,
      entryNumber: `REV-${revId.slice(-5)}`,
      date: todayISO(),
      description: `Reversal of ${orig.entryNumber}: ${orig.description}`.slice(0, 230),
      referenceType: 'reversal',
      referenceId: orig.id,
      branchId: orig.branchId || null,
      totalDebitUsd: orig.totalCreditUsd,
      totalCreditUsd: orig.totalDebitUsd,
      isReversal: true,
      reversedEntryId: orig.id,
      lines: orig.lines.map((l) => ({
        accountCode: l.accountCode,
        accountName: l.accountName,
        debitUsd: l.creditUsd,
        creditUsd: l.debitUsd,
      })),
      createdBy: actorUid,
      createdAt: todayISO(),
    };
    if (isDemo) {
      setDemoData((prev) => ({ ...prev, journalEntries: [rev, ...prev.journalEntries] }));
      toast(lang === 'so' ? 'Reversal entry waa la sameeyey (Demo).' : 'Reversal entry posted (Demo).');
      return;
    }
    try {
      const { id: _id, createdAt: _c, ...rest } = rev;
      await setDoc(doc(db, 'journalEntries', revId), { ...rest, createdAt: serverTimestamp() });
      await refreshLiveData();
      toast(lang === 'so' ? 'Reversal entry waa la sameeyey.' : 'Reversal entry posted.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `journalEntries/${revId}`);
    }
  };

  const seedDefaultAccounts = async () => {
    if (isDemo) return;
    try {
      const batch = writeBatch(db);
      for (const acc of DEFAULT_ACCOUNTS) {
        const { id, ...rest } = acc;
        batch.set(doc(db, 'accounts', id), { ...rest, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      }
      await batch.commit();
      await refreshLiveData();
      toast(lang === 'so' ? 'Chart of Accounts waa la diyaariyey.' : 'Default Chart of Accounts initialized.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'accounts');
    }
  };

  const markNotificationRead = async (notifId: string) => {
    if (isDemo) {
      setDemoData((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) => (n.id === notifId ? { ...n, isRead: true } : n)),
      }));
      return;
    }
    await updateDoc(doc(db, 'notifications', notifId), { isRead: true });
    await refreshLiveData();
  };

  const markAllNotificationsRead = async () => {
    if (isDemo) {
      setDemoData((prev) => ({ ...prev, notifications: prev.notifications.map((n) => ({ ...n, isRead: true })) }));
      return;
    }
    const batch = writeBatch(db);
    dataset.notifications.filter((n) => !n.isRead).forEach((n) => {
      batch.update(doc(db, 'notifications', n.id), { isRead: true });
    });
    await batch.commit();
    await refreshLiveData();
  };

  const saveSettings = async (settings: CompanySettings) => {
    if (isDemo) {
      setDemoData((prev) => ({ ...prev, settings }));
      toast(lang === 'so' ? 'Dejinta waa la kaydiyey (Demo).' : 'Settings saved (Demo).');
      return;
    }
    try {
      await setDoc(doc(db, 'settings', 'company'), {
        ...settings,
        updatedAt: serverTimestamp(),
        updatedBy: actorUid,
      });
      await refreshLiveData();
      toast(lang === 'so' ? 'Dejinta waa la kaydiyey.' : 'Settings saved.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'settings/company');
    }
  };

  const buildAISnapshot = useCallback(() => {
    const confirmedInvoices = dataset.salesInvoices.filter((i) => i.status === 'confirmed');
    const totalRevenue = confirmedInvoices.reduce((s, i) => s + i.totalUsd, 0);
    const totalCogs = confirmedInvoices.reduce((s, i) => s + i.cogsUsd, 0);
    const totalExpenses = dataset.expenses.filter((e) => e.status === 'approved').reduce((s, e) => s + e.amountUsd, 0);
    const branchStats = dataset.branches.map((b) => {
      const bInv = confirmedInvoices.filter((i) => i.branchId === b.id);
      const bExp = dataset.expenses.filter((e) => e.branchId === b.id && e.status === 'approved');
      const bRolls = dataset.rolls.filter((r) => r.branchId === b.id);
      return {
        branch: b.name,
        city: b.city,
        revenueUsd: bInv.reduce((s, i) => s + i.totalUsd, 0),
        cogsUsd: bInv.reduce((s, i) => s + i.cogsUsd, 0),
        expensesUsd: bExp.reduce((s, e) => s + e.amountUsd, 0),
        availableRolls: bRolls.filter((r) => r.status === 'available').length,
        soldRolls: bRolls.filter((r) => r.status === 'sold').length,
      };
    });
    const categoryStats = (['Baariga', 'Karbasarka', 'Gorgorad'] as const).map((cat) => {
      const catRolls = dataset.rolls.filter((r) => r.category === cat);
      return {
        category: cat,
        availableRolls: catRolls.filter((r) => r.status === 'available').length,
        soldRolls: catRolls.filter((r) => r.status === 'sold').length,
        damagedRolls: catRolls.filter((r) => r.status === 'damaged').length,
        inventoryValueUsd: catRolls
          .filter((r) => r.status === 'available')
          .reduce((s, r) => s + r.landedCostUsd, 0),
      };
    });
    return {
      currency: 'USD',
      mode: isDemo ? 'demo' : 'live',
      summary: {
        totalRevenueUsd: Number(totalRevenue.toFixed(2)),
        totalCogsUsd: Number(totalCogs.toFixed(2)),
        grossProfitUsd: Number((totalRevenue - totalCogs).toFixed(2)),
        operatingExpensesUsd: Number(totalExpenses.toFixed(2)),
        netProfitUsd: Number((totalRevenue - totalCogs - totalExpenses).toFixed(2)),
        customerReceivablesUsd: Number(dataset.customers.reduce((s, c) => s + c.currentBalanceUsd, 0).toFixed(2)),
        supplierPayablesUsd: Number(dataset.suppliers.reduce((s, sp) => s + sp.balanceUsd, 0).toFixed(2)),
        availableRollsCount: dataset.rolls.filter((r) => r.status === 'available').length,
        soldRollsCount: dataset.rolls.filter((r) => r.status === 'sold').length,
        pendingInvoices: dataset.salesInvoices.filter((i) => i.status === 'pending_approval').length,
        activeShipments: dataset.shipments.filter((s) => s.status !== 'received').length,
      },
      branchStats,
      categoryStats,
      topDebtors: [...dataset.customers]
        .sort((a, b) => b.currentBalanceUsd - a.currentBalanceUsd)
        .slice(0, 6)
        .map((c) => ({ name: c.name, city: c.city, balanceUsd: c.currentBalanceUsd, creditLimitUsd: c.creditLimitUsd })),
      lowStockProducts: dataset.products
        .map((p) => ({
          name: p.name,
          category: p.category,
          available: dataset.rolls.filter((r) => r.productId === p.id && r.status === 'available').length,
          reorderLevel: p.reorderLevel ?? 6,
        }))
        .filter((p) => p.available <= p.reorderLevel),
      openShipments: dataset.shipments
        .filter((s) => s.status !== 'received')
        .map((s) => ({ code: s.shipmentCode, container: s.containerNumber, status: s.status, eta: s.eta, expectedRolls: s.totalRollsExpected })),
    };
  }, [dataset, isDemo]);

  const value = useMemo<ERPContextValue>(
    () => ({
      user,
      profile,
      authReady,
      isDemo,
      dataLoading,
      dataError,
      lang,
      setLang,
      theme,
      toggleTheme,
      selectedBranchId,
      setSelectedBranchId,
      dataset,
      toasts,
      toast,
      dismissToast,
      signIn,
      logOut,
      enterDemoMode,
      exitDemoMode,
      refreshLiveData,
      isOwner,
      isManager,
      saveBranch,
      saveWarehouse,
      saveProduct,
      addRollsBatch,
      updateRollStatus,
      saveSupplier,
      createPO,
      updatePOStatus,
      createShipment,
      receiveShipment,
      saveCustomer,
      createSale,
      approveInvoice,
      recordCustomerPayment,
      createSalesReturn,
      approveSalesReturn,
      createExpense,
      approveExpense,
      createManualJournal,
      reverseJournalEntry,
      seedDefaultAccounts,
      markNotificationRead,
      markAllNotificationsRead,
      saveSettings,
      buildAISnapshot,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      user,
      profile,
      authReady,
      isDemo,
      dataLoading,
      dataError,
      lang,
      theme,
      selectedBranchId,
      dataset,
      toasts,
      isOwner,
      isManager,
    ],
  );

  return <ERPContext.Provider value={value}>{children}</ERPContext.Provider>;
}

export function useERP() {
  const ctx = useContext(ERPContext);
  if (!ctx) throw new Error('useERP must be used inside ERPProvider');
  return ctx;
}
