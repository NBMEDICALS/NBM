import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  auth,
  db,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import { buildSampleInventoryBatches } from '../data/inventorySeed';
import type {
  BatchStatus,
  InventoryBatch,
  InventoryDosageForm,
  InventoryLog,
  InventoryLogAction,
  ReorderStatus,
  StaffProfile,
  StaffRole,
} from '../types/inventory';

export interface StaffInvite {
  id: string;
  email: string;
  role: StaffRole;
  invitedBy: string;
}

export function emailToInviteKey(email: string): string {
  return email.trim().toLowerCase().replace(/[^a-z0-9]/g, '_').slice(0, 128);
}

function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`;
}

export async function ensureStaffProfile(): Promise<StaffProfile> {
  const user = auth.currentUser;
  if (!user) throw new Error('Not signed in');
  if (!user.emailVerified) {
    throw new Error('Your Google account email must be verified to access staff tools.');
  }
  const path = `staffProfiles/${user.uid}`;
  try {
    const ref = doc(db, 'staffProfiles', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as StaffProfile;
    }

    const email = (user.email || '').trim().toLowerCase();
    const isBootstrap = email === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

    let role: StaffRole | null = isBootstrap ? 'admin' : null;
    if (!role && email) {
      const inviteSnap = await getDoc(doc(db, 'staffInvites', emailToInviteKey(email)));
      if (inviteSnap.exists()) {
        role = inviteSnap.data().role as StaffRole;
      }
    }

    if (!role) {
      throw new Error(
        `Access restricted: "${email}" is not invited as pharmacy staff yet. Ask the store owner (${BOOTSTRAPPED_ADMIN_EMAIL}) to add your email in Staff Roles.`
      );
    }

    const profilePayload = {
      uid: user.uid,
      displayName: (user.displayName || email.split('@')[0] || 'Staff Member').slice(0, 80),
      email: email.slice(0, 120),
      role,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, profilePayload);
    const created = await getDoc(ref);
    return created.data() as StaffProfile;
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('Access restricted:')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchStaffInvites(): Promise<StaffInvite[]> {
  const path = 'staffInvites';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<StaffInvite, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createStaffInvite(
  email: string,
  role: StaffRole,
  actorUid: string
): Promise<StaffInvite> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Enter a valid Google email address.');
  }
  const key = emailToInviteKey(cleanEmail);
  const path = `staffInvites/${key}`;
  try {
    await setDoc(doc(db, 'staffInvites', key), {
      email: cleanEmail.slice(0, 120),
      role,
      invitedBy: actorUid,
      createdAt: serverTimestamp(),
    });
    return { id: key, email: cleanEmail, role, invitedBy: actorUid };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteStaffInvite(inviteId: string): Promise<void> {
  const path = `staffInvites/${inviteId}`;
  try {
    await deleteDoc(doc(db, 'staffInvites', inviteId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchInventoryBatches(): Promise<InventoryBatch[]> {
  const path = 'inventoryBatches';
  try {
    const q = query(collection(db, path), orderBy('expiryDate', 'asc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<InventoryBatch, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchInventoryLogs(): Promise<InventoryLog[]> {
  const path = 'inventoryLogs';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(40));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<InventoryLog, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchStaffProfiles(): Promise<StaffProfile[]> {
  const path = 'staffProfiles';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as StaffProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function checkSeedStatus(): Promise<boolean> {
  const path = 'appMeta/inventorySeed';
  try {
    const snap = await getDoc(doc(db, 'appMeta', 'inventorySeed'));
    return snap.exists() && Boolean(snap.data()?.seeded);
  } catch {
    return false;
  }
}

export async function seedSampleInventory(profile: StaffProfile): Promise<void> {
  const path = 'inventoryBatches';
  try {
    const batch = writeBatch(db);
    const items = buildSampleInventoryBatches();
    for (const item of items) {
      const { id, ...fields } = item;
      batch.set(doc(db, 'inventoryBatches', id), {
        ...fields,
        createdBy: profile.uid,
        updatedBy: profile.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(doc(db, 'appMeta', 'inventorySeed'), {
      seeded: true,
      seededBy: profile.uid,
      seededAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface CreateBatchInput {
  medicineName: string;
  genericName: string;
  dosageForm: InventoryDosageForm;
  packSize: string;
  barcode: string;
  batchCode: string;
  rackLocation: string;
  supplier: string;
  quantity: number;
  reorderThreshold: number;
  maxStock: number;
  unitPrice: number;
  expiryDate: string;
  prescriptionRequired: boolean;
}

export async function createInventoryBatch(
  input: CreateBatchInput,
  profile: StaffProfile
): Promise<string> {
  const id = makeSafeId('batch');
  const logId = makeSafeId('log');
  const path = `inventoryBatches/${id}`;
  try {
    const clampedMax = Math.max(1, Math.min(100000, Math.round(input.maxStock)));
    const clampedThreshold = Math.max(0, Math.min(clampedMax, Math.round(input.reorderThreshold)));
    const clampedQty = Math.max(0, Math.min(100000, Math.round(input.quantity)));

    await setDoc(doc(db, 'inventoryBatches', id), {
      medicineName: input.medicineName.trim().slice(0, 120),
      genericName: input.genericName.trim().slice(0, 140),
      dosageForm: input.dosageForm,
      packSize: input.packSize.trim().slice(0, 60),
      barcode: input.barcode.trim().replace(/[^0-9A-Za-z-]/g, '').slice(0, 24),
      batchCode: input.batchCode.trim().toUpperCase().replace(/[^0-9A-Za-z-]/g, '').slice(0, 32),
      rackLocation: input.rackLocation.trim().slice(0, 32),
      supplier: input.supplier.trim().slice(0, 80),
      quantity: clampedQty,
      reorderThreshold: clampedThreshold,
      maxStock: clampedMax,
      unitPrice: Math.max(0, Math.min(100000, Number(input.unitPrice) || 0)),
      expiryDate: input.expiryDate,
      prescriptionRequired: input.prescriptionRequired,
      reorderStatus: clampedQty <= clampedThreshold ? 'flagged' : 'none',
      batchStatus: 'active',
      createdBy: profile.uid,
      updatedBy: profile.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'inventoryLogs', logId), {
      batchId: id,
      batchCode: input.batchCode.trim().toUpperCase().slice(0, 32),
      medicineName: input.medicineName.trim().slice(0, 120),
      action: 'created' as InventoryLogAction,
      delta: clampedQty,
      newQuantity: clampedQty,
      note: 'Initial batch received into pharmacy stock',
      actorUid: profile.uid,
      actorName: profile.displayName.slice(0, 80),
      actorRole: profile.role,
      createdAt: serverTimestamp(),
    });

    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function adjustBatchQuantity(
  batch: InventoryBatch,
  delta: number,
  reason: string,
  profile: StaffProfile,
  action: InventoryLogAction = 'stock_adjust'
): Promise<number> {
  const newQuantity = Math.max(0, Math.min(100000, batch.quantity + delta));
  const actualDelta = newQuantity - batch.quantity;
  if (actualDelta === 0) return batch.quantity;

  const path = `inventoryBatches/${batch.id}`;
  try {
    await updateDoc(doc(db, 'inventoryBatches', batch.id), {
      quantity: newQuantity,
      updatedBy: profile.uid,
      updatedAt: serverTimestamp(),
    });

    const logId = makeSafeId('log');
    await setDoc(doc(db, 'inventoryLogs', logId), {
      batchId: batch.id,
      batchCode: batch.batchCode.slice(0, 32),
      medicineName: batch.medicineName.slice(0, 120),
      action,
      delta: actualDelta,
      newQuantity,
      note: (reason.trim() || (actualDelta > 0 ? 'Stock received' : 'Dispensed / adjusted')).slice(0, 200),
      actorUid: profile.uid,
      actorName: profile.displayName.slice(0, 80),
      actorRole: profile.role,
      createdAt: serverTimestamp(),
    });
    return newQuantity;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateBatchReorderStatus(
  batch: InventoryBatch,
  reorderStatus: ReorderStatus,
  note: string,
  profile: StaffProfile
): Promise<void> {
  const path = `inventoryBatches/${batch.id}`;
  try {
    await updateDoc(doc(db, 'inventoryBatches', batch.id), {
      reorderStatus,
      updatedBy: profile.uid,
      updatedAt: serverTimestamp(),
    });

    const action: InventoryLogAction =
      reorderStatus === 'ordered' ? 'reorder_ordered' : 'reorder_flag';
    await setDoc(doc(db, 'inventoryLogs', makeSafeId('log')), {
      batchId: batch.id,
      batchCode: batch.batchCode.slice(0, 32),
      medicineName: batch.medicineName.slice(0, 120),
      action,
      delta: 0,
      newQuantity: batch.quantity,
      note: note.slice(0, 200),
      actorUid: profile.uid,
      actorName: profile.displayName.slice(0, 80),
      actorRole: profile.role,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function receiveBatchRestock(
  batch: InventoryBatch,
  receivedQty: number,
  profile: StaffProfile
): Promise<void> {
  const add = Math.max(1, Math.min(10000, Math.round(receivedQty)));
  const newQty = Math.min(100000, batch.quantity + add);
  const path = `inventoryBatches/${batch.id}`;
  try {
    await updateDoc(doc(db, 'inventoryBatches', batch.id), {
      quantity: newQty,
      reorderStatus: 'none',
      updatedBy: profile.uid,
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'inventoryLogs', makeSafeId('log')), {
      batchId: batch.id,
      batchCode: batch.batchCode.slice(0, 32),
      medicineName: batch.medicineName.slice(0, 120),
      action: 'reorder_received' as InventoryLogAction,
      delta: newQty - batch.quantity,
      newQuantity: newQty,
      note: `Received ${add} packs from ${batch.supplier}`,
      actorUid: profile.uid,
      actorName: profile.displayName.slice(0, 80),
      actorRole: profile.role,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateBatchStatus(
  batch: InventoryBatch,
  batchStatus: BatchStatus,
  note: string,
  profile: StaffProfile
): Promise<void> {
  const path = `inventoryBatches/${batch.id}`;
  try {
    await updateDoc(doc(db, 'inventoryBatches', batch.id), {
      batchStatus,
      updatedBy: profile.uid,
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'inventoryLogs', makeSafeId('log')), {
      batchId: batch.id,
      batchCode: batch.batchCode.slice(0, 32),
      medicineName: batch.medicineName.slice(0, 120),
      action: 'status_change' as InventoryLogAction,
      delta: 0,
      newQuantity: batch.quantity,
      note: note.slice(0, 200),
      actorUid: profile.uid,
      actorName: profile.displayName.slice(0, 80),
      actorRole: profile.role,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateBatchThresholdAndRack(
  batch: InventoryBatch,
  reorderThreshold: number,
  rackLocation: string,
  profile: StaffProfile
): Promise<void> {
  const clamped = Math.max(0, Math.min(batch.maxStock, Math.round(reorderThreshold)));
  const path = `inventoryBatches/${batch.id}`;
  try {
    await updateDoc(doc(db, 'inventoryBatches', batch.id), {
      reorderThreshold: clamped,
      rackLocation: rackLocation.trim().slice(0, 32),
      updatedBy: profile.uid,
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'inventoryLogs', makeSafeId('log')), {
      batchId: batch.id,
      batchCode: batch.batchCode.slice(0, 32),
      medicineName: batch.medicineName.slice(0, 120),
      action: 'threshold_edit' as InventoryLogAction,
      delta: 0,
      newQuantity: batch.quantity,
      note: `Reorder threshold set to ${clamped} · Rack ${rackLocation.trim()}`,
      actorUid: profile.uid,
      actorName: profile.displayName.slice(0, 80),
      actorRole: profile.role,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteInventoryBatch(batchId: string): Promise<void> {
  const path = `inventoryBatches/${batchId}`;
  try {
    await deleteDoc(doc(db, 'inventoryBatches', batchId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateStaffRole(
  target: StaffProfile,
  newRole: StaffRole,
  actorUid: string
): Promise<void> {
  const path = `staffProfiles/${target.uid}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'staffProfiles', target.uid), {
      role: newRole,
      updatedAt: serverTimestamp(),
    });
    if (newRole === 'admin') {
      batch.set(doc(db, 'admins', target.uid), {
        uid: target.uid,
        grantedBy: actorUid,
        createdAt: serverTimestamp(),
      });
    } else if (target.role === 'admin') {
      batch.delete(doc(db, 'admins', target.uid));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
