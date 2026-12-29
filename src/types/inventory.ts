import type { Timestamp } from 'firebase/firestore';

export type StaffRole = 'admin' | 'pharmacist' | 'staff';

export type InventoryDosageForm =
  | 'Tablets'
  | 'Capsules'
  | 'Syrup'
  | 'Cream'
  | 'Inhaler'
  | 'Eye Drops'
  | 'Sachet'
  | 'Spray'
  | 'Injection';

export type ReorderStatus = 'none' | 'flagged' | 'ordered';
export type BatchStatus = 'active' | 'quarantined' | 'return_pending';

export type ExpiryWindow = 'expired' | '30' | '60' | '90' | 'safe';

export interface StaffProfile {
  uid: string;
  displayName: string;
  email: string;
  role: StaffRole;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface InventoryBatch {
  id: string;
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
  expiryDate: string; // YYYY-MM-DD
  prescriptionRequired: boolean;
  reorderStatus: ReorderStatus;
  batchStatus: BatchStatus;
  createdBy: string;
  updatedBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type InventoryLogAction =
  | 'created'
  | 'stock_adjust'
  | 'reorder_flag'
  | 'reorder_ordered'
  | 'reorder_received'
  | 'status_change'
  | 'threshold_edit';

export interface InventoryLog {
  id: string;
  batchId: string;
  batchCode: string;
  medicineName: string;
  action: InventoryLogAction;
  delta: number;
  newQuantity: number;
  note: string;
  actorUid: string;
  actorName: string;
  actorRole: StaffRole;
  createdAt?: Timestamp | null;
}

export function getDaysUntilExpiry(expiryDate: string): number {
  const parts = expiryDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return 999;
  const expiry = new Date(parts[0], parts[1] - 1, parts[2], 23, 59, 59);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
  return Math.ceil((expiry.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function getExpiryWindow(expiryDate: string): ExpiryWindow {
  const days = getDaysUntilExpiry(expiryDate);
  if (days < 0) return 'expired';
  if (days <= 30) return '30';
  if (days <= 60) return '60';
  if (days <= 90) return '90';
  return 'safe';
}

export function isLowStock(batch: InventoryBatch): boolean {
  return batch.quantity <= batch.reorderThreshold;
}

export function formatRoleLabel(role: StaffRole): string {
  if (role === 'admin') return 'Owner / Admin';
  if (role === 'pharmacist') return 'Pharmacist';
  return 'Technician';
}
