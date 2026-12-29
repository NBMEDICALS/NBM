import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import { getDaysUntilExpiry, type InventoryBatch, type StaffProfile } from '../types/inventory';
import type { OrderRecord, OrderStage, PaymentMethod } from '../types/pharmacy';

export type LiveOrderStage = OrderStage | 'cancelled';
export type LivePaymentStatus = 'pending' | 'cod_due' | 'paid';
export type LiveRxStatus = 'none' | 'under_review' | 'verified' | 'needs_clarification';
export type CustomerOrderLogAction =
  | 'rx_verified'
  | 'rx_clarification'
  | 'stage_update'
  | 'bill_updated'
  | 'cancelled'
  | 'payment_updated';

export interface LiveOrderItem {
  medicineId?: string;
  name: string;
  packSize: string;
  quantity: number;
  price: number;
  prescriptionRequired: boolean;
}

export interface LiveCustomerOrder {
  id: string;
  orderNumber: string;
  customerUid: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  deliveryMode: 'delivery' | 'pickup';
  addressOrStore: string;
  paymentMethod: PaymentMethod;
  paymentStatus: LivePaymentStatus;
  stage: LiveOrderStage;
  hasRxItem: boolean;
  prescriptionFileName: string;
  prescriptionStatus: LiveRxStatus;
  pharmacistNote: string;
  eta: string;
  subtotal: number;
  deliveryFee: number;
  total: number;
  items: LiveOrderItem[];
  updatedBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface CustomerOrderLog {
  id: string;
  orderId: string;
  orderNumber: string;
  action: CustomerOrderLogAction;
  fromStage: string;
  toStage: string;
  note: string;
  actorUid: string;
  actorName: string;
  actorRole: 'admin' | 'pharmacist' | 'staff';
  createdAt?: Timestamp | null;
}

function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`;
}

function makeOrderNumber(): string {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `NBM-${yy}${mm}${dd}-${suffix}`;
}

function formatTimestampLabel(ts?: Timestamp | null): string {
  if (!ts || typeof ts.toDate !== 'function') return 'Just now';
  const d = ts.toDate();
  const timeStr = d.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
  const isToday = d.toDateString() === new Date().toDateString();
  if (isToday) return `Today · ${timeStr}`;
  const dateStr = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  return `${dateStr} · ${timeStr}`;
}

export function mapLiveOrderToRecord(order: LiveCustomerOrder): OrderRecord {
  const uiStage: OrderStage = order.stage === 'cancelled' ? 'pharmacist_review' : order.stage;
  const noteParts: string[] = [];
  if (order.stage === 'cancelled') {
    noteParts.push('Order cancelled.');
  }
  if (order.prescriptionStatus === 'verified') {
    noteParts.push('Prescription verified by pharmacist.');
  } else if (order.prescriptionStatus === 'needs_clarification') {
    noteParts.push('Pharmacist requested clarification on your prescription.');
  }
  if (order.pharmacistNote) noteParts.push(order.pharmacistNote);

  return {
    id: order.orderNumber,
    date: formatTimestampLabel(order.createdAt),
    eta: order.eta,
    deliveryMode: order.deliveryMode,
    addressOrStore: order.addressOrStore,
    paymentMethod: order.paymentMethod,
    stage: uiStage,
    hasRxItem: order.hasRxItem,
    prescriptionId: order.prescriptionFileName || undefined,
    total: order.total,
    deliveryFee: order.deliveryFee,
    items: order.items,
    pharmacistNote: noteParts.length > 0 ? noteParts.join(' ') : undefined,
    liveFirestoreId: order.id,
    liveStage: order.stage,
    livePaymentStatus: order.paymentStatus,
    liveRxStatus: order.prescriptionStatus,
  };
}

export interface SubmitLiveOrderInput {
  customerName: string;
  customerPhone: string;
  deliveryMode: 'delivery' | 'pickup';
  addressOrStore: string;
  paymentMethod: PaymentMethod;
  hasRxItem: boolean;
  prescriptionFileName?: string;
  note?: string;
  subtotal: number;
  deliveryFee: number;
  total: number;
  items: LiveOrderItem[];
}

export async function submitCustomerOrder(input: SubmitLiveOrderInput): Promise<{
  id: string;
  orderNumber: string;
}> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in with Google to send a live order.');
  if (!user.emailVerified) {
    throw new Error('Your Google account email must be verified before placing an order.');
  }

  const id = makeSafeId('ord');
  const orderNumber = makeOrderNumber();
  const path = `customerOrders/${id}`;

  const cleanItems = input.items.slice(0, 25).map((item) => ({
    ...(item.medicineId ? { medicineId: item.medicineId.slice(0, 64) } : {}),
    name: (item.name || 'Medicine Item').trim().slice(0, 120),
    packSize: (item.packSize || 'Standard pack').trim().slice(0, 60),
    quantity: Math.max(1, Math.min(100, Math.round(item.quantity || 1))),
    price: Math.max(0, Math.min(100000, Number(item.price) || 0)),
    prescriptionRequired: Boolean(item.prescriptionRequired),
  }));

  if (cleanItems.length === 0) {
    throw new Error('Add at least one medicine or prescription item before submitting.');
  }

  const isRx = Boolean(input.hasRxItem);
  const clampedSubtotal = Math.max(0, Math.min(500000, Number(input.subtotal) || 0));
  const clampedDeliveryFee = Math.max(0, Math.min(5000, Number(input.deliveryFee) || 0));
  const clampedTotal = Math.max(
    0,
    Math.min(505000, Number(input.total) || clampedSubtotal + clampedDeliveryFee)
  );

  try {
    await setDoc(doc(db, 'customerOrders', id), {
      orderNumber,
      customerUid: user.uid,
      customerName: (input.customerName || user.displayName || 'Customer').trim().slice(0, 80),
      customerEmail: (user.email || '').trim().slice(0, 120),
      customerPhone: (input.customerPhone || '').trim().slice(0, 24),
      deliveryMode: input.deliveryMode,
      addressOrStore: (input.addressOrStore || 'New Barakkath Medicals Counter Pickup')
        .trim()
        .slice(0, 240),
      paymentMethod: input.paymentMethod,
      paymentStatus: input.paymentMethod === 'cod' ? 'cod_due' : 'pending',
      stage: isRx ? 'pharmacist_review' : 'placed',
      hasRxItem: isRx,
      prescriptionFileName: (input.prescriptionFileName || '').trim().slice(0, 120),
      prescriptionStatus: isRx ? 'under_review' : 'none',
      pharmacistNote: (input.note || '').trim().slice(0, 400),
      eta: isRx
        ? 'Pending pharmacist verification'
        : input.deliveryMode === 'pickup'
          ? 'Ready in ~30 mins'
          : 'Today, within 90 mins',
      subtotal: clampedSubtotal,
      deliveryFee: clampedDeliveryFee,
      total: clampedTotal,
      items: cleanItems,
      updatedBy: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { id, orderNumber };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeMyOrders(
  uid: string,
  onData: (orders: LiveCustomerOrder[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'customerOrders';
  const q = query(collection(db, path), where('customerUid', '==', uid), limit(40));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<LiveCustomerOrder, 'id'>),
      }));
      // Client-side sort avoids requiring a manual composite index in Firebase Console
      list.sort((a, b) => {
        const ta = a.createdAt && typeof a.createdAt.toMillis === 'function' ? a.createdAt.toMillis() : Date.now();
        const tb = b.createdAt && typeof b.createdAt.toMillis === 'function' ? b.createdAt.toMillis() : Date.now();
        return tb - ta;
      });
      onData(list);
    },
    (error) => {
      if (onError) {
        onError(error instanceof Error ? error : new Error(String(error)));
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export function subscribeAllStoreOrders(
  onData: (orders: LiveCustomerOrder[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'customerOrders';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(60));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<LiveCustomerOrder, 'id'>),
      }));
      onData(list);
    },
    (error) => {
      if (onError) {
        onError(error instanceof Error ? error : new Error(String(error)));
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function cancelCustomerOrder(orderId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in required.');
  const path = `customerOrders/${orderId}`;
  try {
    await updateDoc(doc(db, 'customerOrders', orderId), {
      stage: 'cancelled',
      eta: 'Cancelled by customer',
      pharmacistNote: 'Cancelled before packing started.',
      updatedBy: user.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export interface StaffOrderUpdateFields {
  stage?: LiveOrderStage;
  prescriptionStatus?: LiveRxStatus;
  pharmacistNote?: string;
  eta?: string;
  subtotal?: number;
  deliveryFee?: number;
  total?: number;
  paymentStatus?: LivePaymentStatus;
}

export async function staffUpdateCustomerOrder(
  order: LiveCustomerOrder,
  fields: StaffOrderUpdateFields,
  profile: StaffProfile,
  action: CustomerOrderLogAction,
  logNote: string
): Promise<void> {
  const path = `customerOrders/${order.id}`;
  const isPharmacistOrAdmin = profile.role === 'admin' || profile.role === 'pharmacist';
  const payload: Record<string, unknown> = {
    updatedBy: profile.uid,
    updatedAt: serverTimestamp(),
  };

  if (fields.stage !== undefined) payload.stage = fields.stage;
  if (fields.eta !== undefined) payload.eta = fields.eta.trim().slice(0, 80) || order.eta;

  if (isPharmacistOrAdmin) {
    if (fields.prescriptionStatus !== undefined) payload.prescriptionStatus = fields.prescriptionStatus;
    if (fields.pharmacistNote !== undefined)
      payload.pharmacistNote = fields.pharmacistNote.trim().slice(0, 400);
    if (fields.paymentStatus !== undefined) payload.paymentStatus = fields.paymentStatus;
    if (fields.subtotal !== undefined)
      payload.subtotal = Math.max(0, Math.min(500000, Number(fields.subtotal) || 0));
    if (fields.deliveryFee !== undefined)
      payload.deliveryFee = Math.max(0, Math.min(5000, Number(fields.deliveryFee) || 0));
    if (fields.total !== undefined)
      payload.total = Math.max(0, Math.min(505000, Number(fields.total) || 0));
  }

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'customerOrders', order.id), payload);
    const logId = makeSafeId('olog');
    batch.set(doc(db, 'customerOrderLogs', logId), {
      orderId: order.id,
      orderNumber: order.orderNumber,
      action,
      fromStage: order.stage,
      toStage: fields.stage ?? order.stage,
      note: (logNote.trim() || 'Updated order status').slice(0, 240),
      actorUid: profile.uid,
      actorName: profile.displayName.slice(0, 80),
      actorRole: profile.role,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchCustomerOrderLogs(): Promise<CustomerOrderLog[]> {
  const path = 'customerOrderLogs';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<CustomerOrderLog, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface StoreSettings {
  storeName: string;
  storePhone: string;
  upiId: string;
  gstin: string;
  drugLicenseNo: string;
  storeAddress: string;
  updatedBy?: string;
  updatedAt?: Timestamp | null;
}

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  storeName: 'New Barakkath Medicals',
  storePhone: '',
  upiId: '',
  gstin: '',
  drugLicenseNo: '',
  storeAddress: 'Main Road Counter · Retail Pharmacy & Surgical',
};

export async function fetchStoreSettings(): Promise<StoreSettings> {
  const path = 'storeSettings/public';
  try {
    const snap = await getDoc(doc(db, 'storeSettings', 'public'));
    if (!snap.exists()) return { ...DEFAULT_STORE_SETTINGS };
    const data = snap.data() as Partial<StoreSettings>;
    return {
      storeName: (data.storeName || DEFAULT_STORE_SETTINGS.storeName).trim(),
      storePhone: (data.storePhone || '').trim(),
      upiId: (data.upiId || '').trim(),
      gstin: (data.gstin || '').trim(),
      drugLicenseNo: (data.drugLicenseNo || '').trim(),
      storeAddress: (data.storeAddress || DEFAULT_STORE_SETTINGS.storeAddress).trim(),
      updatedBy: data.updatedBy,
      updatedAt: data.updatedAt ?? null,
    };
  } catch {
    return { ...DEFAULT_STORE_SETTINGS };
  }
}

export async function saveStoreSettings(
  settings: StoreSettings,
  actorUid: string
): Promise<StoreSettings> {
  const path = 'storeSettings/public';
  const payload = {
    storeName: (settings.storeName || DEFAULT_STORE_SETTINGS.storeName).trim().slice(0, 100),
    storePhone: (settings.storePhone || '').trim().slice(0, 24),
    upiId: (settings.upiId || '').trim().slice(0, 100),
    gstin: (settings.gstin || '').trim().toUpperCase().slice(0, 20),
    drugLicenseNo: (settings.drugLicenseNo || '').trim().slice(0, 60),
    storeAddress: (settings.storeAddress || '').trim().slice(0, 200),
    updatedBy: actorUid,
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'storeSettings', 'public'), payload, { merge: false });
    return { ...payload, updatedAt: null };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface OrderRxAttachment {
  orderId: string;
  customerUid: string;
  fileName: string;
  dataUrl: string;
  mimeType: 'image/jpeg' | 'image/webp';
  createdAt?: Timestamp | null;
}

export async function saveOrderRxAttachment(
  orderId: string,
  fileName: string,
  dataUrl: string,
  mimeType: 'image/jpeg' | 'image/webp' = 'image/jpeg'
): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in required to attach a prescription photo.');
  if (!dataUrl || dataUrl.length > 250000) {
    throw new Error('Prescription image exceeds the 250KB preview limit.');
  }
  const path = `customerOrders/${orderId}/attachments/rx`;
  try {
    await setDoc(doc(db, 'customerOrders', orderId, 'attachments', 'rx'), {
      orderId,
      customerUid: user.uid,
      fileName: (fileName || 'prescription.jpg').trim().slice(0, 120),
      dataUrl,
      mimeType,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchOrderRxAttachment(orderId: string): Promise<OrderRxAttachment | null> {
  const path = `customerOrders/${orderId}/attachments/rx`;
  try {
    const snap = await getDoc(doc(db, 'customerOrders', orderId, 'attachments', 'rx'));
    if (!snap.exists()) return null;
    return snap.data() as OrderRxAttachment;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

function normalizeMedText(input: string): string {
  return (input || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function itemMatchesBatch(itemName: string, batch: InventoryBatch): boolean {
  const target = normalizeMedText(itemName);
  const bMed = normalizeMedText(batch.medicineName);
  const bGen = normalizeMedText(batch.genericName);
  if (!target) return false;
  if (bMed && (bMed === target || bMed.includes(target) || target.includes(bMed))) return true;
  if (bGen && (bGen === target || (bGen.length >= 5 && target.includes(bGen)))) return true;
  const firstToken = target.split(' ')[0];
  if (firstToken && firstToken.length >= 5 && bMed.startsWith(firstToken)) return true;
  return false;
}

export interface FefoDeductionResult {
  deducted: string[];
  skipped: string[];
}

/**
 * Automatically deducts active, non-expired batch stock using FEFO
 * (First-Expired, First-Out) when an order is marked Packed.
 * Never throws on catalog misses — returns summary lists so packing still succeeds.
 */
export async function deductInventoryForOrderFefo(
  order: LiveCustomerOrder,
  batches: InventoryBatch[],
  profile: StaffProfile
): Promise<FefoDeductionResult> {
  const deducted: string[] = [];
  const skipped: string[] = [];

  if (!order.items || order.items.length === 0 || batches.length === 0) {
    return { deducted, skipped: order.items.map((i) => i.name) };
  }

  // Track virtual remaining quantities across items in the same order
  const remainingByBatch = new Map<string, number>();
  const eligible = batches
    .filter(
      (b) => b.batchStatus === 'active' && b.quantity > 0 && getDaysUntilExpiry(b.expiryDate) >= 0
    )
    .sort((a, b) => getDaysUntilExpiry(a.expiryDate) - getDaysUntilExpiry(b.expiryDate));

  eligible.forEach((b) => remainingByBatch.set(b.id, b.quantity));

  interface PlannedDeduction {
    batch: InventoryBatch;
    qtyToTake: number;
    newQty: number;
    itemName: string;
  }

  const planned: PlannedDeduction[] = [];

  for (const item of order.items) {
    let needed = Math.max(1, Math.round(Number(item.quantity) || 1));
    const matches = eligible.filter((b) => itemMatchesBatch(item.name, b));
    let takenTotal = 0;

    for (const batch of matches) {
      if (needed <= 0) break;
      const avail = remainingByBatch.get(batch.id) ?? 0;
      if (avail <= 0) continue;
      const take = Math.min(avail, needed);
      const nextQty = avail - take;
      remainingByBatch.set(batch.id, nextQty);
      needed -= take;
      takenTotal += take;
      planned.push({
        batch,
        qtyToTake: take,
        newQty: nextQty,
        itemName: item.name,
      });
    }

    if (takenTotal > 0) {
      deducted.push(
        needed > 0
          ? `${item.name} (-${takenTotal}, ${needed} short)`
          : `${item.name} (-${takenTotal})`
      );
    } else {
      skipped.push(item.name);
    }
  }

  if (planned.length === 0) {
    return { deducted, skipped };
  }

  try {
    const batchWrite = writeBatch(db);
    // Aggregate updates per batchId in case two order lines hit the same batch
    const finalQtyMap = new Map<string, number>();
    planned.forEach((p) => finalQtyMap.set(p.batch.id, p.newQty));

    finalQtyMap.forEach((newQty, batchId) => {
      batchWrite.update(doc(db, 'inventoryBatches', batchId), {
        quantity: Math.max(0, newQty),
        updatedBy: profile.uid,
        updatedAt: serverTimestamp(),
      });
    });

    planned.forEach((p, idx) => {
      const logId = makeSafeId(`invlog-fefo-${idx}`);
      batchWrite.set(doc(db, 'inventoryLogs', logId), {
        batchId: p.batch.id,
        batchCode: p.batch.batchCode,
        medicineName: p.batch.medicineName,
        action: 'stock_adjust',
        delta: -p.qtyToTake,
        newQuantity: Math.max(0, p.newQty),
        note: `Auto-deducted (FEFO) for Order #${order.orderNumber}`,
        actorUid: profile.uid,
        actorName: profile.displayName.slice(0, 80),
        actorRole: profile.role,
        createdAt: serverTimestamp(),
      });
    });

    await batchWrite.commit();
    return { deducted, skipped };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'inventoryBatches');
  }
}

