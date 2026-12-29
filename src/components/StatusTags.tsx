import { AlertTriangle, CheckCircle2, Clock, ShieldAlert, XCircle } from 'lucide-react';
import type { PrescriptionRecord, StockStatus } from '../types/pharmacy';
import { PHARMACIST_DISCLAIMER } from '../data/pharmacyData';

export function RxWarningTag({ label = 'Rx Required' }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 border border-amber-300/80 px-1.5 py-0.5 text-[11px] font-semibold text-amber-900 whitespace-nowrap shrink-0">
      <AlertTriangle className="w-3 h-3 text-amber-700 shrink-0" />
      {label}
    </span>
  );
}

export function StockStatusLine({
  status,
  count,
  compact = false,
}: {
  status: StockStatus;
  count: number;
  compact?: boolean;
}) {
  if (status === 'in_stock') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0E5A31] whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 text-[#157A42] shrink-0" />
        <span className="tabular-nums">
          {compact ? 'In stock' : `In stock · ${count} packs ready`}
        </span>
      </span>
    );
  }
  if (status === 'low_stock') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-900 whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0" />
        <span className="tabular-nums">
          {compact ? `Low stock (${count})` : `Low stock · ${count} left`}
        </span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7F2D27] whitespace-nowrap">
      <XCircle className="w-3.5 h-3.5 text-[#B43D33] shrink-0" />
      <span>{compact ? 'Out of stock' : 'Out of stock · Restocking tomorrow'}</span>
    </span>
  );
}

export function PrescriptionStatusTag({ status }: { status: PrescriptionRecord['status'] }) {
  if (status === 'verified') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-[#E7F4EC] border border-[#157A42]/25 px-2 py-0.5 text-[11px] font-semibold text-[#0A4726] whitespace-nowrap">
        <CheckCircle2 className="w-3 h-3 text-[#157A42] shrink-0" />
        Verified by Pharmacist
      </span>
    );
  }
  if (status === 'needs_clarification') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-red-50 border border-red-200 px-2 py-0.5 text-[11px] font-semibold text-red-800 whitespace-nowrap">
        <AlertTriangle className="w-3 h-3 text-red-700 shrink-0" />
        Needs Clarification
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 border border-amber-300/80 px-2 py-0.5 text-[11px] font-semibold text-amber-900 whitespace-nowrap">
      <Clock className="w-3 h-3 text-amber-700 shrink-0" />
      Under Pharmacist Review
    </span>
  );
}

export function PharmacistDisclaimerBanner({
  text = PHARMACIST_DISCLAIMER,
  className = '',
}: {
  text?: string;
  className?: string;
}) {
  return (
    <div
      className={`rounded-xl bg-amber-50/80 border border-amber-200/90 p-3.5 flex items-start gap-2.5 text-xs leading-relaxed text-amber-950 ${className}`}
      role="note"
    >
      <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
      <p>{text}</p>
    </div>
  );
}
