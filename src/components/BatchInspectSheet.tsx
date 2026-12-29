import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Flag,
  Minus,
  PackagePlus,
  Plus,
  RotateCcw,
  ShoppingCart,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { formatINR } from '../data/pharmacyData';
import type {
  BatchStatus,
  InventoryBatch,
  ReorderStatus,
  StaffRole,
} from '../types/inventory';
import { ExpiryStatusBadge, StockHealthBadge } from './InventoryBadges';

interface BatchInspectSheetProps {
  batch: InventoryBatch | null;
  role: StaffRole;
  onClose: () => void;
  onAdjustQty: (batch: InventoryBatch, delta: number, reason: string) => Promise<void>;
  onUpdateReorder: (batch: InventoryBatch, status: ReorderStatus, note: string) => Promise<void>;
  onReceiveRestock: (batch: InventoryBatch, qty: number) => Promise<void>;
  onUpdateBatchStatus: (batch: InventoryBatch, status: BatchStatus, note: string) => Promise<void>;
  onUpdateThresholdAndRack: (
    batch: InventoryBatch,
    threshold: number,
    rack: string
  ) => Promise<void>;
  onDelete: (batch: InventoryBatch) => Promise<void>;
}

export function BatchInspectSheet({
  batch,
  role,
  onClose,
  onAdjustQty,
  onUpdateReorder,
  onReceiveRestock,
  onUpdateBatchStatus,
  onUpdateThresholdAndRack,
  onDelete,
}: BatchInspectSheetProps) {
  const [delta, setDelta] = useState(1);
  const [reason, setReason] = useState('Routine counter dispense');
  const [restockQty, setRestockQty] = useState(20);
  const [threshold, setThreshold] = useState(0);
  const [rack, setRack] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (batch) {
      setThreshold(batch.reorderThreshold);
      setRack(batch.rackLocation);
      setRestockQty(Math.max(10, batch.maxStock - batch.quantity));
      setDelta(1);
      setReason('Routine counter dispense');
      setConfirmDelete(false);
    }
  }, [batch]);

  if (!batch) return null;

  const isAdmin = role === 'admin';
  const isPharmacistOrAdmin = role === 'admin' || role === 'pharmacist';
  const canAdjustQty =
    isPharmacistOrAdmin || batch.batchStatus === 'active';

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  };

  const handleSaveThreshold = (e: FormEvent) => {
    e.preventDefault();
    void run(() => onUpdateThresholdAndRack(batch, threshold, rack));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end bg-[#111C16]/45 backdrop-blur-[2px] animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label={`Inspect batch ${batch.batchCode}`}
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-none max-h-[92vh] sm:max-h-full sm:h-full flex flex-col overflow-hidden border-t sm:border-t-0 sm:border-l border-[#DFE7E2] animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 bg-[#D2DDD7] rounded-full mx-auto mt-2.5 sm:hidden" />

        <div className="px-5 py-4 border-b border-[#DFE7E2] flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <ExpiryStatusBadge expiryDate={batch.expiryDate} />
              <StockHealthBadge batch={batch} />
            </div>
            <h2 className="text-lg font-bold text-[#111C16] leading-snug">
              {batch.medicineName}
            </h2>
            <p className="text-xs text-[#697B71]">
              {batch.dosageForm} · {batch.packSize} · {batch.genericName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close inspector"
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-xl text-[#46584E] hover:bg-[#F5F8F6] shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Identifiers */}
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#DFE7E2] bg-[#F8FAF9] p-3.5 text-xs">
            <div>
              <p className="text-[#697B71]">EAN Barcode</p>
              <p className="font-mono font-bold text-[#111C16] mt-0.5 tabular-nums">{batch.barcode}</p>
            </div>
            <div>
              <p className="text-[#697B71]">Batch Code</p>
              <p className="font-mono font-bold text-[#111C16] mt-0.5 tabular-nums">{batch.batchCode}</p>
            </div>
            <div>
              <p className="text-[#697B71]">Expiry Date</p>
              <p className="font-mono font-bold text-[#111C16] mt-0.5 tabular-nums">{batch.expiryDate}</p>
            </div>
            <div>
              <p className="text-[#697B71]">Rack / Supplier</p>
              <p className="font-semibold text-[#111C16] mt-0.5 truncate">
                {batch.rackLocation} · {batch.supplier}
              </p>
            </div>
            <div>
              <p className="text-[#697B71]">On Hand / Reorder At</p>
              <p className="font-mono font-bold text-[#111C16] mt-0.5 tabular-nums">
                {batch.quantity} / {batch.reorderThreshold} packs
              </p>
            </div>
            <div>
              <p className="text-[#697B71]">Unit Price</p>
              <p className="font-mono font-bold text-[#111C16] mt-0.5 tabular-nums">
                {formatINR(batch.unitPrice)}
              </p>
            </div>
          </div>

          {/* Adjust Stock Quantity */}
          <section className="rounded-xl border border-[#DFE7E2] p-4 space-y-3">
            <h3 className="text-sm font-bold text-[#111C16]">Adjust Stock Count</h3>
            {!canAdjustQty ? (
              <p className="text-xs text-amber-950 bg-amber-50 border border-amber-200 rounded-lg p-3">
                This batch is quarantined. Only a Pharmacist or Admin can adjust quarantined inventory.
              </p>
            ) : (
              <>
                <div className="flex items-center gap-2.5">
                  <div className="inline-flex items-center rounded-xl border border-[#DFE7E2] bg-white h-11">
                    <button
                      type="button"
                      onClick={() => setDelta((d) => Math.max(1, d - 1))}
                      className="w-10 h-full flex items-center justify-center text-[#46584E]"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <input
                      type="number"
                      min="1"
                      value={delta}
                      onChange={(e) => setDelta(Math.max(1, Number(e.target.value) || 1))}
                      className="w-12 text-center font-mono text-sm font-bold tabular-nums focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setDelta((d) => d + 1)}
                      className="w-10 h-full flex items-center justify-center text-[#46584E]"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Reason note..."
                    className="flex-1 h-11 px-3 rounded-xl border border-[#DFE7E2] text-xs"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={busy || batch.quantity === 0}
                    onClick={() =>
                      void run(() => onAdjustQty(batch, -delta, reason || 'Dispensed'))
                    }
                    className="min-h-[42px] rounded-xl border border-[#DFE7E2] text-xs font-bold text-[#111C16] hover:bg-[#F5F8F6] disabled:opacity-50"
                  >
                    − Dispense ({delta})
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void run(() => onAdjustQty(batch, delta, reason || 'Stock received'))
                    }
                    className="min-h-[42px] rounded-xl bg-[#0E5A31] hover:bg-[#0A4726] text-white text-xs font-bold disabled:opacity-50"
                  >
                    + Add Stock ({delta})
                  </button>
                </div>
              </>
            )}
          </section>

          {/* Reorder Workflow */}
          <section className="rounded-xl border border-[#DFE7E2] p-4 space-y-3">
            <h3 className="text-sm font-bold text-[#111C16]">Reorder Workflow</h3>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy || batch.reorderStatus === 'flagged'}
                onClick={() =>
                  void run(() =>
                    onUpdateReorder(batch, 'flagged', `Flagged for reorder (on hand: ${batch.quantity})`)
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-xl bg-amber-100 border border-amber-400 text-amber-950 text-xs font-bold hover:bg-amber-200 disabled:opacity-50"
              >
                <Flag className="w-3.5 h-3.5" />
                Flag Reorder
              </button>

              {isPharmacistOrAdmin && (
                <button
                  type="button"
                  disabled={busy || batch.reorderStatus === 'ordered'}
                  onClick={() =>
                    void run(() =>
                      onUpdateReorder(batch, 'ordered', `PO placed with ${batch.supplier}`)
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-xl bg-sky-100 border border-sky-400 text-sky-950 text-xs font-bold hover:bg-sky-200 disabled:opacity-50"
                >
                  <ShoppingCart className="w-3.5 h-3.5" />
                  Mark PO Ordered
                </button>
              )}
            </div>

            {isPharmacistOrAdmin && (
              <div className="pt-2 border-t border-[#EEF3F0] flex items-center gap-2">
                <input
                  type="number"
                  min="1"
                  value={restockQty}
                  onChange={(e) => setRestockQty(Math.max(1, Number(e.target.value) || 1))}
                  className="w-20 h-10 px-2.5 rounded-lg border border-[#DFE7E2] font-mono text-xs font-bold tabular-nums"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void run(() => onReceiveRestock(batch, restockQty))}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-lg bg-[#E7F4EC] border border-[#157A42]/35 text-[#0A4726] text-xs font-bold hover:bg-[#D8EDE0]"
                >
                  <PackagePlus className="w-3.5 h-3.5" />
                  Receive Delivery & Clear Reorder
                </button>
              </div>
            )}
          </section>

          {/* Pharmacist / Admin Only: Expiry Quarantine + Thresholds */}
          {isPharmacistOrAdmin && (
            <>
              <section className="rounded-xl border border-[#DFE7E2] p-4 space-y-3">
                <h3 className="text-sm font-bold text-[#111C16]">Expiry & Batch Status</h3>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy || batch.batchStatus === 'active'}
                    onClick={() =>
                      void run(() =>
                        onUpdateBatchStatus(batch, 'active', 'Returned batch to active shelf stock')
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-lg bg-[#E7F4EC] border border-[#157A42]/35 text-[#0A4726] text-xs font-bold disabled:opacity-40"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Active
                  </button>
                  <button
                    type="button"
                    disabled={busy || batch.batchStatus === 'quarantined'}
                    onClick={() =>
                      void run(() =>
                        onUpdateBatchStatus(batch, 'quarantined', 'Quarantined due to expiry/quality review')
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-lg bg-slate-900 text-white text-xs font-bold disabled:opacity-40"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    Quarantine
                  </button>
                  <button
                    type="button"
                    disabled={busy || batch.batchStatus === 'return_pending'}
                    onClick={() =>
                      void run(() =>
                        onUpdateBatchStatus(batch, 'return_pending', 'Marked pending supplier return credit')
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-lg bg-amber-100 border border-amber-400 text-amber-950 text-xs font-bold disabled:opacity-40"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Return to Supplier
                  </button>
                </div>
              </section>

              <form onSubmit={handleSaveThreshold} className="rounded-xl border border-[#DFE7E2] p-4 space-y-3">
                <h3 className="text-sm font-bold text-[#111C16]">Threshold & Rack Location</h3>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#46584E] mb-1">
                      Reorder At (max {batch.maxStock})
                    </label>
                    <input
                      type="number"
                      min="0"
                      max={batch.maxStock}
                      value={threshold}
                      onChange={(e) => setThreshold(Number(e.target.value) || 0)}
                      className="w-full h-10 px-3 rounded-lg border border-[#DFE7E2] font-mono text-xs font-bold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#46584E] mb-1">
                      Rack / Bin
                    </label>
                    <input
                      type="text"
                      value={rack}
                      onChange={(e) => setRack(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-[#DFE7E2] font-mono text-xs font-bold"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full h-10 rounded-lg bg-[#0E5A31] hover:bg-[#0A4726] text-white text-xs font-bold disabled:opacity-50"
                >
                  Update Threshold & Rack
                </button>
              </form>
            </>
          )}

          {/* Admin Only: Delete Batch */}
          {isAdmin && (
            <div className="pt-2 border-t border-[#EEF3F0]">
              {confirmDelete ? (
                <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 space-y-2.5">
                  <p className="text-xs font-semibold text-red-950 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-red-700" />
                    Permanently delete batch {batch.batchCode}?
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="flex-1 h-9 rounded-lg border border-[#DFE7E2] bg-white text-xs font-semibold text-[#46584E]"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void run(async () => {
                        await onDelete(batch);
                        onClose();
                      })}
                      className="flex-1 h-9 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-bold"
                    >
                      Delete Batch
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="w-full inline-flex items-center justify-center gap-1.5 h-10 rounded-xl border border-red-200 text-red-800 hover:bg-red-50 text-xs font-bold"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete Batch Record (Admin)
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
