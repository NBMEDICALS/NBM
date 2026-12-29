import {
  AlertOctagon,
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  PackageCheck,
  Shield,
  ShoppingCart,
  UserCheck,
  Wrench,
} from 'lucide-react';
import {
  getDaysUntilExpiry,
  getExpiryWindow,
  isLowStock,
  type BatchStatus,
  type InventoryBatch,
  type ReorderStatus,
  type StaffRole,
} from '../types/inventory';

export function ExpiryStatusBadge({ expiryDate }: { expiryDate: string }) {
  const days = getDaysUntilExpiry(expiryDate);
  const windowKey = getExpiryWindow(expiryDate);

  if (windowKey === 'expired') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-red-700 text-white px-2 py-0.5 text-[11px] font-bold whitespace-nowrap tabular-nums">
        <AlertOctagon className="w-3 h-3 shrink-0" />
        EXPIRED ({Math.abs(days)}d)
      </span>
    );
  }
  if (windowKey === '30') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-red-100 border border-red-400 text-red-950 px-2 py-0.5 text-[11px] font-bold whitespace-nowrap tabular-nums">
        <AlertTriangle className="w-3 h-3 text-red-700 shrink-0" />
        ≤30d ({days}d left)
      </span>
    );
  }
  if (windowKey === '60') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-amber-200 border border-amber-500 text-amber-950 px-2 py-0.5 text-[11px] font-bold whitespace-nowrap tabular-nums">
        <Clock className="w-3 h-3 text-amber-800 shrink-0" />
        31–60d ({days}d)
      </span>
    );
  }
  if (windowKey === '90') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 border border-amber-400 text-amber-900 px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap tabular-nums">
        <Clock className="w-3 h-3 text-amber-700 shrink-0" />
        61–90d ({days}d)
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-[#E7F4EC] border border-[#157A42]/35 text-[#062F19] px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap tabular-nums">
      <CheckCircle2 className="w-3 h-3 text-[#157A42] shrink-0" />
      OK ({days}d)
    </span>
  );
}

export function StockHealthBadge({ batch }: { batch: InventoryBatch }) {
  if (batch.batchStatus === 'quarantined') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-slate-900 text-white px-2 py-0.5 text-[11px] font-bold whitespace-nowrap">
        <Ban className="w-3 h-3 shrink-0" />
        Quarantined
      </span>
    );
  }
  if (batch.batchStatus === 'return_pending') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-slate-200 border border-slate-400 text-slate-900 px-2 py-0.5 text-[11px] font-bold whitespace-nowrap">
        <AlertTriangle className="w-3 h-3 shrink-0" />
        Return Pending
      </span>
    );
  }
  if (batch.reorderStatus === 'ordered') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-sky-100 border border-sky-400 text-sky-950 px-2 py-0.5 text-[11px] font-bold whitespace-nowrap">
        <ShoppingCart className="w-3 h-3 text-sky-800 shrink-0" />
        PO Ordered
      </span>
    );
  }
  if (batch.quantity === 0) {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-red-700 text-white px-2 py-0.5 text-[11px] font-bold whitespace-nowrap">
        <AlertOctagon className="w-3 h-3 shrink-0" />
        Out of Stock
      </span>
    );
  }
  if (isLowStock(batch)) {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-amber-200 border border-amber-500 text-amber-950 px-2 py-0.5 text-[11px] font-bold whitespace-nowrap">
        <AlertTriangle className="w-3 h-3 text-amber-800 shrink-0" />
        {batch.reorderStatus === 'flagged' ? 'Reorder Flagged' : 'Low Stock'}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-[#E7F4EC] border border-[#157A42]/35 text-[#062F19] px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap">
      <PackageCheck className="w-3 h-3 text-[#157A42] shrink-0" />
      Healthy
    </span>
  );
}

export function RoleBadge({ role }: { role: StaffRole }) {
  if (role === 'admin') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-[#0A4726] text-white px-2.5 py-1 text-[11px] font-bold whitespace-nowrap">
        <Shield className="w-3 h-3 shrink-0" />
        Owner / Admin
      </span>
    );
  }
  if (role === 'pharmacist') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-[#E7F4EC] border border-[#157A42]/45 text-[#0A4726] px-2.5 py-1 text-[11px] font-bold whitespace-nowrap">
        <UserCheck className="w-3 h-3 shrink-0" />
        Pharmacist
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 border border-slate-300 text-slate-900 px-2.5 py-1 text-[11px] font-bold whitespace-nowrap">
      <Wrench className="w-3 h-3 shrink-0" />
      Technician
    </span>
  );
}

export function ReorderStatusText({ status }: { status: ReorderStatus }) {
  if (status === 'ordered') return <span className="font-semibold text-sky-900">PO Ordered</span>;
  if (status === 'flagged') return <span className="font-semibold text-amber-900">Flagged</span>;
  return <span className="text-[#697B71]">—</span>;
}

export function BatchStatusLabel({ status }: { status: BatchStatus }) {
  if (status === 'quarantined') return 'Quarantined';
  if (status === 'return_pending') return 'Return Pending';
  return 'Active';
}
