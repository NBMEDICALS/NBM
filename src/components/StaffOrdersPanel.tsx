import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileText,
  History,
  Info,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  Printer,
  Search,
  Settings,
  ShieldCheck,
  Store,
  Truck,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { formatINR } from '../data/pharmacyData';
import {
  deductInventoryForOrderFefo,
  fetchOrderRxAttachment,
  staffUpdateCustomerOrder,
  type CustomerOrderLog,
  type LiveCustomerOrder,
  type LiveOrderStage,
  type LivePaymentStatus,
  type StoreSettings,
} from '../services/orderService';
import type { InventoryBatch, StaffProfile } from '../types/inventory';
import { generateOrderReceiptPdf } from '../utils/orderReceiptPdf';
import { playNewOrderChime } from '../utils/soundAlert';
import { RxPhotoModal } from './RxPhotoModal';
import { buildWhatsAppHref } from './UpiQrCard';

interface StaffOrdersPanelProps {
  orders: LiveCustomerOrder[];
  orderLogs: CustomerOrderLog[];
  batches: InventoryBatch[];
  profile: StaffProfile;
  storeSettings: StoreSettings;
  soundEnabled: boolean;
  loading: boolean;
  onToggleSound: () => void;
  onReloadBatches: () => Promise<void>;
  onSaveStoreSettings: (next: StoreSettings) => Promise<void>;
  onRefreshLogs: () => void;
  onToast: (message: string, tone?: 'success' | 'info') => void;
}

type OrderFilter =
  | 'all'
  | 'pharmacist_review'
  | 'placed'
  | 'packed'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled';

function formatDate(ts?: { toDate?: () => Date } | null): string {
  if (!ts || typeof ts.toDate !== 'function') return 'Just now';
  return ts.toDate().toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

function getStageBadge(stage: LiveOrderStage, mode: 'delivery' | 'pickup') {
  switch (stage) {
    case 'pharmacist_review':
      return {
        label: 'Rx Review',
        cls: 'bg-amber-100 border-amber-400 text-amber-950',
      };
    case 'placed':
      return {
        label: 'New Placed',
        cls: 'bg-primary-100 border-primary-900/30 text-primary-900',
      };
    case 'packed':
      return {
        label: 'Packed',
        cls: 'bg-[#E7F4EC] border-[#157A42]/35 text-[#0A4726]',
      };
    case 'out_for_delivery':
      return {
        label: mode === 'pickup' ? 'Ready Pickup' : 'Out for Delivery',
        cls: 'bg-primary-900 border-primary-900 text-white',
      };
    case 'delivered':
      return {
        label: mode === 'pickup' ? 'Picked Up' : 'Delivered',
        cls: 'bg-[#0E5A31] border-[#0E5A31] text-white',
      };
    case 'cancelled':
      return {
        label: 'Cancelled',
        cls: 'bg-red-50 border-red-300 text-red-900',
      };
  }
}

export function StaffOrdersPanel({
  orders,
  orderLogs,
  batches,
  profile,
  storeSettings,
  soundEnabled,
  loading,
  onToggleSound,
  onReloadBatches,
  onSaveStoreSettings,
  onRefreshLogs,
  onToast,
}: StaffOrdersPanelProps) {
  const [filter, setFilter] = useState<OrderFilter>('all');
  const [search, setSearch] = useState('');
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [billDrafts, setBillDrafts] = useState<Record<string, string>>({});
  const [showLogs, setShowLogs] = useState(false);
  const [showSetupGuide, setShowSetupGuide] = useState(false);
  const [showBillingSettings, setShowBillingSettings] = useState(false);
  const [settingsDraft, setSettingsDraft] = useState<StoreSettings>(storeSettings);
  const [savingSettings, setSavingSettings] = useState(false);
  const [actionError, setActionError] = useState('');

  const [rxModalState, setRxModalState] = useState<{
    open: boolean;
    orderNumber: string;
    fileName: string;
    dataUrl: string | null;
    loading: boolean;
    error: string | null;
  }>({
    open: false,
    orderNumber: '',
    fileName: '',
    dataUrl: null,
    loading: false,
    error: null,
  });

  useEffect(() => {
    setSettingsDraft(storeSettings);
  }, [storeSettings]);

  const isAdmin = profile.role === 'admin';
  const isPharmacistOrAdmin = profile.role === 'admin' || profile.role === 'pharmacist';

  const counts = useMemo(() => {
    const map: Record<OrderFilter, number> = {
      all: orders.length,
      pharmacist_review: 0,
      placed: 0,
      packed: 0,
      out_for_delivery: 0,
      delivered: 0,
      cancelled: 0,
    };
    orders.forEach((o) => {
      map[o.stage] = (map[o.stage] || 0) + 1;
    });
    return map;
  }, [orders]);

  const visibleOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (filter !== 'all' && o.stage !== filter) return false;
      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q) ||
        o.addressOrStore.toLowerCase().includes(q) ||
        o.items.some((i) => i.name.toLowerCase().includes(q))
      );
    });
  }, [orders, filter, search]);

  const runUpdate = async (
    order: LiveCustomerOrder,
    fields: Parameters<typeof staffUpdateCustomerOrder>[1],
    action: Parameters<typeof staffUpdateCustomerOrder>[3],
    logNote: string,
    toastMsg: string
  ) => {
    setBusyOrderId(order.id);
    setActionError('');
    try {
      await staffUpdateCustomerOrder(order, fields, profile, action, logNote);

      let finalToast = toastMsg;
      // FEFO auto-deduct active non-expired batch stock when transitioning into 'packed'
      if (fields.stage === 'packed' && order.stage !== 'packed') {
        try {
          const result = await deductInventoryForOrderFefo(order, batches, profile);
          if (result.deducted.length > 0) {
            await onReloadBatches();
            finalToast = `${toastMsg} Stock deducted (FEFO): ${result.deducted.join(', ')}.`;
            if (result.skipped.length > 0) {
              finalToast += ` Unmatched: ${result.skipped.join(', ')}.`;
            }
          } else if (result.skipped.length > 0) {
            finalToast = `${toastMsg} (No matching active stock batch to auto-deduct.)`;
          }
        } catch {
          finalToast = `${toastMsg} (Stock auto-deduct skipped — check Stock Table manually.)`;
        }
      }

      onRefreshLogs();
      onToast(finalToast);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update order.');
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleOpenRxPhoto = async (order: LiveCustomerOrder) => {
    setRxModalState({
      open: true,
      orderNumber: order.orderNumber,
      fileName: order.prescriptionFileName || 'prescription.jpg',
      dataUrl: null,
      loading: true,
      error: null,
    });
    try {
      const att = await fetchOrderRxAttachment(order.id);
      setRxModalState((prev) => ({
        ...prev,
        loading: false,
        fileName: att?.fileName || prev.fileName,
        dataUrl: att?.dataUrl || null,
        error: null,
      }));
    } catch (err) {
      setRxModalState((prev) => ({
        ...prev,
        loading: false,
        error: err instanceof Error ? err.message : 'Unable to load prescription photo.',
      }));
    }
  };

  const handlePrintBill = (order: LiveCustomerOrder) => {
    generateOrderReceiptPdf(
      {
        orderNumber: order.orderNumber,
        dateLabel: formatDate(order.createdAt),
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        deliveryMode: order.deliveryMode,
        addressOrStore: order.addressOrStore,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        hasRxItem: order.hasRxItem,
        rxStatus: order.prescriptionStatus,
        pharmacistNote: order.pharmacistNote,
        items: order.items,
        deliveryFee: order.deliveryFee,
        total: order.total,
      },
      storeSettings
    );
    onToast(`Downloaded GST bill PDF for #${order.orderNumber}.`);
  };

  const handleSaveSettingsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setSavingSettings(true);
    setActionError('');
    try {
      await onSaveStoreSettings(settingsDraft);
      setShowBillingSettings(false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to save store settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleExportOrdersCsv = () => {
    const header = [
      'Order Number',
      'Date',
      'Customer',
      'Phone',
      'Mode',
      'Address / Store',
      'Payment',
      'Payment Status',
      'Stage',
      'Rx Status',
      'Total INR',
      'Items',
    ];
    const rows = orders.map((o) => [
      o.orderNumber,
      formatDate(o.createdAt),
      o.customerName,
      o.customerPhone,
      o.deliveryMode,
      o.addressOrStore,
      o.paymentMethod.toUpperCase(),
      o.paymentStatus,
      o.stage,
      o.prescriptionStatus,
      String(o.total),
      o.items.map((i) => `${i.quantity}x ${i.name}`).join('; '),
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `new-barakkath-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onToast('Exported customer orders CSV.');
  };

  return (
    <div className="space-y-4">
      {/* Header Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4">
        <div className="space-y-0.5">
          <h2 className="text-sm sm:text-base font-bold text-[#0F172A] flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-primary-900" />
            Live Incoming Customer Orders
          </h2>
          <p className="text-xs text-[#526174]">
            Orders placed by signed-in customers appear here in real time. Updates push straight to their Orders screen.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleSound}
            className={`inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-xl border text-xs font-bold ${
              soundEnabled
                ? 'border-[#157A42]/40 bg-[#E7F4EC] text-[#0A4726]'
                : 'border-line bg-white text-[#526174]'
            }`}
            title="Toggle chime when a new customer order arrives"
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            {soundEnabled ? 'Chime On' : 'Muted'}
          </button>
          <button
            type="button"
            onClick={() => {
              const ok = playNewOrderChime();
              onToast(
                ok
                  ? 'Played test order chime.'
                  : 'Audio blocked by browser — tap once inside the app first.',
                'info'
              );
            }}
            className="inline-flex items-center gap-1.5 px-2.5 min-h-[40px] rounded-xl border border-line bg-white text-xs font-semibold text-[#334155] hover:bg-primary-50"
            title="Test new-order sound alert"
            aria-label="Test sound chime"
          >
            <Bell className="w-3.5 h-3.5" />
            Test
          </button>
          <button
            type="button"
            onClick={() => setShowBillingSettings((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-xl border border-primary-900/30 bg-white text-xs font-bold text-primary-900 hover:bg-primary-50"
          >
            <Settings className="w-3.5 h-3.5" />
            Billing & UPI
          </button>
          <button
            type="button"
            onClick={() => setShowSetupGuide((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-xl border border-line bg-white text-xs font-semibold text-[#334155] hover:bg-primary-50"
          >
            <Info className="w-3.5 h-3.5" />
            Checklist
          </button>
          <button
            type="button"
            onClick={() => setShowLogs((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-xl border border-line bg-white text-xs font-semibold text-[#334155] hover:bg-primary-50"
          >
            <History className="w-3.5 h-3.5" />
            Audit ({orderLogs.length})
          </button>
          {orders.length > 0 && (
            <button
              type="button"
              onClick={handleExportOrdersCsv}
              className="inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-xl border border-line bg-white text-xs font-semibold text-[#334155] hover:bg-primary-50"
            >
              <Download className="w-3.5 h-3.5" />
              CSV
            </button>
          )}
        </div>
      </div>

      {/* Store Billing, GST & UPI Settings */}
      {showBillingSettings && (
        <form
          onSubmit={(e) => void handleSaveSettingsSubmit(e)}
          className="rounded-2xl border border-primary-900/25 bg-white p-4 sm:p-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-primary-900 flex items-center gap-2">
                <Settings className="w-4 h-4" />
                Store UPI, WhatsApp & GST Bill Header
              </h3>
              <p className="text-xs text-[#526174]">
                Shared publicly so patients see your live UPI QR code, WhatsApp store link, and GST invoice details.
              </p>
            </div>
            {!isAdmin && (
              <span className="rounded-lg bg-amber-50 border border-amber-300 px-2.5 py-1 text-[11px] font-bold text-amber-950">
                Read-only (Owner / Admin edits)
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <label className="space-y-1 text-xs font-semibold text-[#334155]">
              <span>Store Name</span>
              <input
                type="text"
                disabled={!isAdmin}
                value={settingsDraft.storeName}
                onChange={(e) =>
                  setSettingsDraft((prev) => ({ ...prev, storeName: e.target.value }))
                }
                placeholder="New Barakkath Medicals"
                className="w-full h-10 px-3 rounded-xl border border-line bg-white text-xs text-[#0F172A] disabled:bg-surface"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-[#334155]">
              <span>Store WhatsApp Phone</span>
              <input
                type="tel"
                disabled={!isAdmin}
                value={settingsDraft.storePhone}
                onChange={(e) =>
                  setSettingsDraft((prev) => ({ ...prev, storePhone: e.target.value }))
                }
                placeholder="919876543210"
                className="w-full h-10 px-3 rounded-xl border border-line bg-white font-mono text-xs text-[#0F172A] disabled:bg-surface"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-[#334155]">
              <span>Store UPI ID (for QR Pay)</span>
              <input
                type="text"
                disabled={!isAdmin}
                value={settingsDraft.upiId}
                onChange={(e) =>
                  setSettingsDraft((prev) => ({ ...prev, upiId: e.target.value }))
                }
                placeholder="newbarakkath@upi"
                className="w-full h-10 px-3 rounded-xl border border-line bg-white font-mono text-xs text-[#0F172A] disabled:bg-surface"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-[#334155]">
              <span>GSTIN</span>
              <input
                type="text"
                disabled={!isAdmin}
                value={settingsDraft.gstin}
                onChange={(e) =>
                  setSettingsDraft((prev) => ({ ...prev, gstin: e.target.value }))
                }
                placeholder="33ABCDE1234F1Z5"
                className="w-full h-10 px-3 rounded-xl border border-line bg-white font-mono text-xs uppercase text-[#0F172A] disabled:bg-surface"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-[#334155]">
              <span>Drug License No. (DL No.)</span>
              <input
                type="text"
                disabled={!isAdmin}
                value={settingsDraft.drugLicenseNo}
                onChange={(e) =>
                  setSettingsDraft((prev) => ({ ...prev, drugLicenseNo: e.target.value }))
                }
                placeholder="TN-20B/21B-XXXX"
                className="w-full h-10 px-3 rounded-xl border border-line bg-white font-mono text-xs text-[#0F172A] disabled:bg-surface"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-[#334155]">
              <span>Counter Address (on Bill)</span>
              <input
                type="text"
                disabled={!isAdmin}
                value={settingsDraft.storeAddress}
                onChange={(e) =>
                  setSettingsDraft((prev) => ({ ...prev, storeAddress: e.target.value }))
                }
                placeholder="Main Road, Opp. Bus Stand..."
                className="w-full h-10 px-3 rounded-xl border border-line bg-white text-xs text-[#0F172A] disabled:bg-surface"
              />
            </label>
          </div>
          {isAdmin && (
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setSettingsDraft(storeSettings);
                  setShowBillingSettings(false);
                }}
                className="px-3.5 min-h-[38px] rounded-xl border border-line text-xs font-semibold text-[#334155]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingSettings}
                className="px-4 min-h-[38px] rounded-xl bg-primary-900 hover:bg-primary-950 text-white text-xs font-bold disabled:opacity-50"
              >
                {savingSettings ? 'Saving...' : 'Save Billing & UPI Settings'}
              </button>
            </div>
          )}
        </form>
      )}

      {/* Store Setup & Go-Live Checklist */}
      {showSetupGuide && (
        <div className="rounded-2xl border border-primary-900/25 bg-primary-50 p-4 sm:p-5 space-y-3 text-xs text-[#0F172A]">
          <h3 className="text-sm font-bold text-primary-900 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4" />
            Complete Store Setup & Go-Live Checklist
          </h3>
          <ul className="space-y-2 leading-relaxed">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#0E5A31] shrink-0 mt-0.5" />
              <span>
                <strong>Live Order Database & Alerts (Ready):</strong> Orders sync to Firestore with a gentle sound chime on arrival and immutable verification logs.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#0E5A31] shrink-0 mt-0.5" />
              <span>
                <strong>FEFO Auto-Deduction & GST Bills (Ready):</strong> Marking an order packed automatically deducts earliest-expiry active stock and logs the change. Download GST-ready PDF bills from any order card.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#0E5A31] shrink-0 mt-0.5" />
              <span>
                <strong>Prescription Photo Previews (Ready):</strong> Uploaded prescription photos are compressed (&lt;250KB) into a private owner/staff subcollection for zoom & rotate inspection.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#0E5A31] shrink-0 mt-0.5" />
              <span>
                <strong>UPI QR & WhatsApp Slip (Ready):</strong> Add your store UPI ID, GSTIN, DL number, and WhatsApp phone inside <strong>Billing & UPI</strong> above.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <Clock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>
                <strong>Before Automated Payment Verification:</strong> Confirm incoming UPI transfers in your bank app before marking Paid, or wire a verified payment gateway webhook later.
              </span>
            </li>
          </ul>
        </div>
      )}

      {actionError && (
        <div className="rounded-xl bg-red-50 border border-red-300 px-4 py-3 flex items-start gap-2 text-xs font-medium text-red-900">
          <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Search + Filter Chips */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order ID, customer name, phone, or medicine..."
            className="w-full h-11 pl-10 pr-4 rounded-xl border border-line bg-white text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-primary-900/20 focus:border-primary-900"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {(
            [
              ['all', 'All'],
              ['pharmacist_review', 'Rx Review'],
              ['placed', 'New Placed'],
              ['packed', 'Packed'],
              ['out_for_delivery', 'Out / Ready'],
              ['delivered', 'Delivered'],
              ['cancelled', 'Cancelled'],
            ] as [OrderFilter, string][]
          ).map(([id, label]) => {
            const active = filter === id;
            const urgent = id === 'pharmacist_review' && counts[id] > 0;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setFilter(id)}
                className={`px-3.5 min-h-[38px] rounded-xl border text-xs font-bold whitespace-nowrap shrink-0 tabular-nums transition-colors ${
                  active
                    ? 'bg-primary-900 border-primary-900 text-white'
                    : urgent
                      ? 'bg-amber-50 border-amber-400 text-amber-950'
                      : 'bg-white border-line text-[#334155] hover:border-primary-900/40'
                }`}
              >
                {label} ({counts[id]})
              </button>
            );
          })}
        </div>
      </div>

      {/* Collapsible Order Audit Log */}
      {showLogs && (
        <div className="rounded-2xl border border-line bg-white overflow-hidden">
          <div className="px-4 py-3 border-b border-line bg-surface flex items-center justify-between">
            <h3 className="text-xs font-bold text-[#0F172A]">Order Verification & Dispatch Log</h3>
            <span className="text-[11px] text-[#526174] tabular-nums">{orderLogs.length} entries</span>
          </div>
          {orderLogs.length === 0 ? (
            <p className="p-5 text-xs text-[#64748B] text-center">No order updates logged yet.</p>
          ) : (
            <div className="divide-y divide-[#E2E8F0] max-h-64 overflow-y-auto">
              {orderLogs.map((log) => (
                <div key={log.id} className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                  <div>
                    <span className="font-mono font-bold text-primary-900">{log.orderNumber}</span>
                    <span className="mx-1.5 text-[#94A3B8]">·</span>
                    <span className="font-semibold text-[#0F172A]">{log.note}</span>
                  </div>
                  <div className="text-[11px] text-[#64748B] whitespace-nowrap">
                    {log.actorName} ({log.actorRole}) · {formatDate(log.createdAt)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Orders List */}
      {loading && orders.length === 0 ? (
        <div className="rounded-2xl border border-line bg-white p-8 text-center text-sm text-[#526174]">
          Listening for live customer orders...
        </div>
      ) : visibleOrders.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface p-10 text-center space-y-2">
          <Package className="w-9 h-9 text-primary-900 mx-auto" />
          <p className="text-base font-bold text-[#0F172A]">
            {orders.length === 0 ? 'No customer orders received yet' : 'No orders match this filter'}
          </p>
          <p className="text-xs sm:text-sm text-[#526174] max-w-md mx-auto">
            {orders.length === 0
              ? 'Ask a customer to sign in with Google at checkout (Cart → Send Live Order) or upload a prescription. It will appear here immediately.'
              : 'Try switching filter chips or clearing your search.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleOrders.map((order) => {
            const badge = getStageBadge(order.stage, order.deliveryMode);
            const busy = busyOrderId === order.id;
            const isTerminal = order.stage === 'delivered' || order.stage === 'cancelled';
            const rxBlocked =
              order.prescriptionStatus === 'under_review' ||
              order.prescriptionStatus === 'needs_clarification';
            const noteValue = noteDrafts[order.id] ?? order.pharmacistNote;
            const billValue = billDrafts[order.id] ?? String(order.total || '');
            const canAdvanceStage =
              !isTerminal && (isPharmacistOrAdmin || !rxBlocked);

            const nextStageInfo: { stage: LiveOrderStage; label: string; eta: string } | null =
              order.stage === 'placed'
                ? {
                    stage: 'packed',
                    label: 'Mark Packed',
                    eta: order.deliveryMode === 'pickup' ? 'Packing for pickup (~15 mins)' : 'Packed — awaiting dispatch',
                  }
                : order.stage === 'pharmacist_review' && order.prescriptionStatus === 'verified'
                  ? {
                      stage: 'packed',
                      label: 'Mark Packed',
                      eta: order.deliveryMode === 'pickup' ? 'Ready for pickup soon' : 'Packed — awaiting dispatch',
                    }
                  : order.stage === 'packed'
                    ? {
                        stage: 'out_for_delivery',
                        label: order.deliveryMode === 'pickup' ? 'Mark Ready Pickup' : 'Out for Delivery',
                        eta: order.deliveryMode === 'pickup' ? 'Ready at New Barakkath Counter' : 'Rider is on the way',
                      }
                    : order.stage === 'out_for_delivery'
                      ? {
                          stage: 'delivered',
                          label: order.deliveryMode === 'pickup' ? 'Mark Picked Up' : 'Mark Delivered',
                          eta: order.deliveryMode === 'pickup' ? 'Picked up' : 'Delivered',
                        }
                      : null;

            return (
              <article
                key={order.id}
                className="rounded-2xl border border-line bg-white p-4 sm:p-5 space-y-4"
              >
                {/* Top Row */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold text-[#0F172A] tabular-nums">
                        #{order.orderNumber}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-bold ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#526174]">
                        {order.deliveryMode === 'pickup' ? (
                          <Store className="w-3.5 h-3.5" />
                        ) : (
                          <Truck className="w-3.5 h-3.5" />
                        )}
                        {order.deliveryMode === 'pickup' ? 'Counter Pickup' : 'Home Delivery'}
                      </span>
                      {order.hasRxItem && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 border border-amber-300 px-2 py-0.5 text-[11px] font-bold text-amber-950">
                          <FileText className="w-3 h-3" />
                          Rx: {order.prescriptionStatus.replace('_', ' ')}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#334155]">
                      <strong>{order.customerName}</strong>
                      {order.customerPhone && (
                        <a
                          href={`tel:${order.customerPhone.replace(/[^\d+]/g, '')}`}
                          className="inline-flex items-center gap-1 font-mono font-semibold text-primary-900 hover:underline"
                        >
                          <Phone className="w-3 h-3" />
                          {order.customerPhone}
                        </a>
                      )}
                      <span className="text-[#64748B]">{formatDate(order.createdAt)}</span>
                    </div>

                    <p className="text-xs text-[#526174] flex items-start gap-1.5">
                      <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5 text-primary-900" />
                      <span>{order.addressOrStore}</span>
                    </p>
                    {order.prescriptionFileName && (
                      <p className="text-[11px] text-amber-950 font-medium">
                        Attached Rx reference: <span className="font-mono">{order.prescriptionFileName}</span>
                      </p>
                    )}
                  </div>

                  <div className="sm:text-right shrink-0 space-y-1.5">
                    <p className="font-mono text-xl font-bold text-[#0F172A] tabular-nums">
                      {order.total > 0 ? formatINR(order.total) : 'TBD'}
                    </p>
                    <p className="text-[11px] font-semibold text-[#526174]">
                      {order.paymentMethod.toUpperCase()} · {order.paymentStatus.replace('_', ' ').toUpperCase()}
                    </p>
                    <div className="flex flex-wrap sm:justify-end gap-1.5 pt-0.5">
                      {(order.hasRxItem || order.prescriptionFileName) && (
                        <button
                          type="button"
                          onClick={() => void handleOpenRxPhoto(order)}
                          className="inline-flex items-center gap-1 px-2.5 min-h-[34px] rounded-lg border border-amber-300 bg-amber-50 text-[11px] font-bold text-amber-950 hover:bg-amber-100"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          View Rx Photo
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handlePrintBill(order)}
                        className="inline-flex items-center gap-1 px-2.5 min-h-[34px] rounded-lg border border-line bg-white text-[11px] font-bold text-primary-900 hover:bg-primary-50"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        GST Bill
                      </button>
                      {(() => {
                        const custWa = buildWhatsAppHref(
                          order.customerPhone,
                          `Hello ${order.customerName}, update from ${storeSettings.storeName || 'New Barakkath Medicals'} for Order #${order.orderNumber}: Status is ${order.stage.replace('_', ' ')}.${order.total > 0 ? ` Bill Total: Rs.${order.total}.` : ''}${order.pharmacistNote ? ` Note: ${order.pharmacistNote}` : ''}`
                        );
                        if (!custWa) return null;
                        return (
                          <a
                            href={custWa}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 min-h-[34px] rounded-lg bg-[#0E5A31] text-white text-[11px] font-bold hover:bg-[#0A4726]"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            WhatsApp
                          </a>
                        );
                      })()}
                    </div>
                  </div>
                </div>

                {/* Items */}
                <div className="rounded-xl bg-surface border border-line px-3.5 py-2.5 space-y-1.5">
                  {order.items.map((item, idx) => (
                    <div
                      key={`${item.name}-${idx}`}
                      className="flex justify-between gap-3 text-xs sm:text-sm"
                    >
                      <span className="text-[#0F172A]">
                        <span className="font-mono text-[#526174] mr-1.5">{item.quantity}×</span>
                        <strong>{item.name}</strong>{' '}
                        <span className="text-xs text-[#526174]">· {item.packSize}</span>
                        {item.prescriptionRequired && (
                          <span className="ml-1.5 text-[10px] font-bold text-amber-900 bg-amber-100 px-1.5 py-0.5 rounded">
                            Rx
                          </span>
                        )}
                      </span>
                      <span className="font-mono tabular-nums text-[#0F172A] shrink-0">
                        {item.price > 0 ? formatINR(item.price * item.quantity) : 'Quote'}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Pharmacist / Admin Controls */}
                {isPharmacistOrAdmin && !isTerminal && (
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-1">
                    <div className="md:col-span-5 space-y-1">
                      <label className="text-[11px] font-bold text-[#334155] block">
                        Pharmacist Note (Visible to Customer)
                      </label>
                      <input
                        type="text"
                        value={noteValue}
                        onChange={(e) =>
                          setNoteDrafts((prev) => ({ ...prev, [order.id]: e.target.value }))
                        }
                        placeholder="e.g. Call confirmed, ready in 20 mins"
                        className="w-full h-10 px-3 rounded-xl border border-line text-xs text-[#0F172A]"
                      />
                    </div>

                    <div className="md:col-span-3 space-y-1">
                      <label className="text-[11px] font-bold text-[#334155] block">
                        Bill Total (₹)
                      </label>
                      <div className="flex gap-1.5">
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={billValue}
                          onChange={(e) =>
                            setBillDrafts((prev) => ({ ...prev, [order.id]: e.target.value }))
                          }
                          placeholder="0"
                          className="w-full h-10 px-2.5 rounded-xl border border-line font-mono text-xs font-bold tabular-nums"
                        />
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            const nextTotal = Math.max(0, Number.parseFloat(billValue) || 0);
                            const nextSub = Math.max(0, nextTotal - order.deliveryFee);
                            void runUpdate(
                              order,
                              {
                                subtotal: nextSub,
                                total: nextTotal,
                                pharmacistNote: noteValue,
                              },
                              'bill_updated',
                              `Updated bill total to ₹${nextTotal}`,
                              `Saved bill ₹${nextTotal} for #${order.orderNumber}.`
                            );
                          }}
                          className="px-3 min-h-[40px] rounded-xl bg-primary-100 hover:brightness-95 text-primary-900 text-xs font-bold shrink-0"
                        >
                          Save
                        </button>
                      </div>
                    </div>

                    <div className="md:col-span-4 space-y-1">
                      <label className="text-[11px] font-bold text-[#334155] block">
                        Payment Status
                      </label>
                      <select
                        value={order.paymentStatus}
                        disabled={busy}
                        onChange={(e) => {
                          const nextPay = e.target.value as LivePaymentStatus;
                          void runUpdate(
                            order,
                            { paymentStatus: nextPay, pharmacistNote: noteValue },
                            'payment_updated',
                            `Payment marked ${nextPay}`,
                            `Payment status updated for #${order.orderNumber}.`
                          );
                        }}
                        className="w-full h-10 px-2.5 rounded-xl border border-line bg-white text-xs font-semibold text-[#0F172A]"
                      >
                        <option value="pending">Pending Verification</option>
                        <option value="cod_due">Cash / QR Due on Delivery</option>
                        <option value="paid">Paid / Received</option>
                      </select>
                    </div>
                  </div>
                )}

                {/* Action Buttons */}
                {!isTerminal && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0]">
                    <div className="flex flex-wrap items-center gap-2">
                      {isPharmacistOrAdmin && order.hasRxItem && order.prescriptionStatus !== 'verified' && (
                        <>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void runUpdate(
                                order,
                                {
                                  prescriptionStatus: 'verified',
                                  stage: 'packed',
                                  eta:
                                    order.deliveryMode === 'pickup'
                                      ? 'Rx verified · Ready in ~20 mins'
                                      : 'Rx verified · Packing for delivery',
                                  pharmacistNote:
                                    noteValue || 'Prescription verified by licensed pharmacist.',
                                },
                                'rx_verified',
                                'Prescription verified and moved to packing',
                                `Rx verified for #${order.orderNumber}.`
                              )
                            }
                            className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-xl bg-[#0E5A31] hover:bg-[#0A4726] text-white text-xs font-bold disabled:opacity-50"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Verify Rx & Pack
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void runUpdate(
                                order,
                                {
                                  prescriptionStatus: 'needs_clarification',
                                  stage: 'pharmacist_review',
                                  eta: 'Clarification requested',
                                  pharmacistNote:
                                    noteValue || 'Please upload a clearer photo or call our counter.',
                                },
                                'rx_clarification',
                                'Requested clarification on prescription',
                                `Clarification sent for #${order.orderNumber}.`
                              )
                            }
                            className="inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-xl bg-amber-100 border border-amber-400 text-amber-950 text-xs font-bold disabled:opacity-50"
                          >
                            <AlertTriangle className="w-3.5 h-3.5" />
                            Need Clarification
                          </button>
                        </>
                      )}

                      {canAdvanceStage && nextStageInfo && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void runUpdate(
                              order,
                              {
                                stage: nextStageInfo.stage,
                                eta: nextStageInfo.eta,
                                ...(isPharmacistOrAdmin ? { pharmacistNote: noteValue } : {}),
                              },
                              'stage_update',
                              `Moved order to ${nextStageInfo.stage}`,
                              `Order #${order.orderNumber} → ${nextStageInfo.label}.`
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-xl bg-primary-900 hover:bg-primary-800 text-white text-xs font-bold disabled:opacity-50"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          {nextStageInfo.label}
                        </button>
                      )}

                      {!isPharmacistOrAdmin && rxBlocked && (
                        <span className="text-[11px] font-semibold text-amber-900">
                          Waiting for Pharmacist Rx sign-off
                        </span>
                      )}
                    </div>

                    {isPharmacistOrAdmin && (
                      confirmCancelId === order.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              setConfirmCancelId(null);
                              void runUpdate(
                                order,
                                {
                                  stage: 'cancelled',
                                  eta: 'Cancelled by pharmacy',
                                  pharmacistNote:
                                    noteValue || 'Order cancelled by store desk. Please contact us for details.',
                                },
                                'cancelled',
                                'Order cancelled by pharmacy staff',
                                `Order #${order.orderNumber} cancelled.`
                              );
                            }}
                            className="px-3 min-h-[38px] rounded-xl bg-red-700 text-white text-xs font-bold"
                          >
                            Confirm Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmCancelId(null)}
                            className="px-2.5 min-h-[38px] rounded-xl border border-line text-xs font-semibold text-[#334155]"
                          >
                            Keep
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmCancelId(order.id)}
                          className="inline-flex items-center gap-1 px-3 min-h-[38px] rounded-xl border border-line text-xs font-semibold text-red-800 hover:bg-red-50"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Cancel
                        </button>
                      )
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      <RxPhotoModal
        open={rxModalState.open}
        onClose={() => setRxModalState((prev) => ({ ...prev, open: false }))}
        orderNumber={rxModalState.orderNumber}
        fileName={rxModalState.fileName}
        dataUrl={rxModalState.dataUrl}
        loading={rxModalState.loading}
        error={rxModalState.error}
      />
    </div>
  );
}
