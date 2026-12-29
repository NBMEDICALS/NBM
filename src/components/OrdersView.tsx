import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  LogIn,
  MessageCircle,
  MessageSquareHeart,
  Package,
  PhoneCall,
  Printer,
  RefreshCw,
  ShoppingBag,
  Truck,
  XCircle,
} from 'lucide-react';
import { formatINR } from '../data/pharmacyData';
import type { StoreSettings } from '../services/orderService';
import type { OrderRecord, OrderStage } from '../types/pharmacy';
import { useLanguage } from '../utils/i18n';
import { generateOrderReceiptPdf } from '../utils/orderReceiptPdf';
import { PharmacistDisclaimerBanner, RxWarningTag } from './StatusTags';
import { buildWhatsAppHref, UpiQrCard } from './UpiQrCard';

interface OrdersViewProps {
  orders: OrderRecord[];
  storeSettings: StoreSettings;
  cartCount: number;
  onOpenCart: () => void;
  onAdvanceOrderStage: (orderId: string) => void;
  onReorder: (order: OrderRecord) => void;
  onOpenPharmacistChat: (orderId?: string) => void;
  onGoToCatalog: () => void;
  currentUserEmail?: string | null;
  onSignInGoogle?: () => void;
  onCancelLiveOrder?: (firestoreOrderId: string, orderNumber: string) => void;
}

const STAGE_ORDER: OrderStage[] = [
  'placed',
  'pharmacist_review',
  'packed',
  'out_for_delivery',
  'delivered',
];

function getStageLabel(stage: OrderStage, mode: 'delivery' | 'pickup'): string {
  switch (stage) {
    case 'placed':
      return 'Placed';
    case 'pharmacist_review':
      return 'Rx Review';
    case 'packed':
      return 'Packed';
    case 'out_for_delivery':
      return mode === 'pickup' ? 'Ready Pickup' : 'On the Way';
    case 'delivered':
      return mode === 'pickup' ? 'Picked Up' : 'Delivered';
  }
}

export function OrdersView({
  orders,
  storeSettings,
  cartCount,
  onOpenCart,
  onAdvanceOrderStage,
  onReorder,
  onOpenPharmacistChat,
  onGoToCatalog,
  currentUserEmail,
  onSignInGoogle,
  onCancelLiveOrder,
}: OrdersViewProps) {
  const { t } = useLanguage();
  const activeOrders = orders.filter((o) => o.stage !== 'delivered');
  const pastOrders = orders.filter((o) => o.stage === 'delivered');

  const handleDownloadBill = (order: OrderRecord) => {
    generateOrderReceiptPdf(
      {
        orderNumber: order.id,
        dateLabel: order.date,
        customerName: currentUserEmail ? currentUserEmail.split('@')[0] : 'Customer',
        deliveryMode: order.deliveryMode,
        addressOrStore: order.addressOrStore,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.livePaymentStatus,
        hasRxItem: order.hasRxItem,
        rxStatus: order.liveRxStatus,
        pharmacistNote: order.pharmacistNote,
        items: order.items,
        deliveryFee: order.deliveryFee,
        total: order.total,
      },
      storeSettings
    );
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-5 sm:pt-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">{t('ordersTitle')}</h1>
          <p className="text-xs sm:text-sm text-[#526174] mt-1">{t('ordersSubtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenPharmacistChat()}
            className="inline-flex items-center gap-2 px-4 min-h-[44px] rounded-xl border border-primary-900/35 bg-primary-50 hover:bg-primary-100 text-primary-900 text-xs sm:text-sm font-bold whitespace-nowrap"
          >
            <MessageSquareHeart className="w-4 h-4" />
            Pharmacist Chat / Call
          </button>
          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 px-4 min-h-[44px] rounded-xl bg-[#0E5A31] hover:bg-[#0A4726] text-white text-xs sm:text-sm font-bold whitespace-nowrap"
          >
            <ShoppingBag className="w-4 h-4" />
            Checkout ({cartCount})
          </button>
        </div>
      </div>

      {/* Live Store Sync Banner */}
      {currentUserEmail ? (
        <div className="rounded-xl bg-[#E7F4EC] border border-[#157A42]/30 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#0A4726]">
          <span className="inline-flex items-center gap-2 font-semibold">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            Live order updates active for <strong>{currentUserEmail}</strong>
          </span>
          <span className="text-[11px] opacity-85">Updates automatically from store desk</span>
        </div>
      ) : (
        onSignInGoogle && (
          <div className="rounded-2xl border border-primary-900/25 bg-primary-50 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-[#0F172A]">
              <strong>Want live order updates?</strong> Sign in with Google to send orders directly to New Barakkath Medicals and track real-time pharmacist updates.
            </p>
            <button
              type="button"
              onClick={onSignInGoogle}
              className="inline-flex items-center justify-center gap-2 px-4 min-h-[40px] rounded-xl bg-primary-900 hover:bg-primary-800 text-white text-xs font-bold shrink-0"
            >
              <LogIn className="w-3.5 h-3.5" />
              Sign in with Google
            </button>
          </div>
        )
      )}

      {/* Active Live Delivery Cards */}
      <section className="space-y-3.5">
        <h2 className="text-base font-bold text-[#0F172A]">
          Live Delivery Status ({activeOrders.length})
        </h2>

        {activeOrders.length === 0 ? (
          <div className="rounded-2xl border border-line bg-[#F8FAFC] py-12 px-6 text-center space-y-3">
            <Package className="w-9 h-9 text-primary-900 mx-auto" />
            <p className="text-base font-bold text-[#0F172A]">No orders currently in progress</p>
            <p className="text-sm text-[#526174] max-w-md mx-auto">
              Browse medicines or finish checkout to track delivery live here.
            </p>
            <button
              type="button"
              onClick={onGoToCatalog}
              className="px-5 min-h-[44px] rounded-xl bg-primary-900 text-white text-sm font-bold"
            >
              Browse Medicines
            </button>
          </div>
        ) : (
          activeOrders.map((order) => {
            const currentIdx = STAGE_ORDER.indexOf(order.stage);
            const isReview = order.stage === 'pharmacist_review';

            return (
              <article
                key={order.id}
                className="rounded-2xl border border-line bg-white p-5 space-y-5"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold text-[#0F172A] tabular-nums">
                        Order #{order.id}
                      </span>
                      {order.liveFirestoreId && (
                        <span className="inline-flex items-center rounded bg-primary-100 px-1.5 py-0.5 text-[10px] font-bold text-primary-900">
                          LIVE
                        </span>
                      )}
                      {order.liveStage === 'cancelled' ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-red-50 border border-red-300 px-2 py-0.5 text-[11px] font-bold text-red-900">
                          Cancelled
                        </span>
                      ) : isReview ? (
                        <RxWarningTag label="Pending Pharmacist Verification" />
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#E7F4EC] border border-[#157A42]/35 px-2 py-0.5 text-[11px] font-bold text-[#0A4726]">
                          <Truck className="w-3 h-3 text-[#157A42]" />
                          {getStageLabel(order.stage, order.deliveryMode)}
                        </span>
                      )}
                      {order.paymentMethod && (
                        <span className="font-mono text-[11px] font-semibold text-[#334155]">
                          · {order.paymentMethod.toUpperCase()}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#526174]">
                      {order.date} · {order.addressOrStore}
                    </p>
                  </div>
                  <div className="sm:text-right">
                    <p className="font-mono text-lg font-bold text-[#0F172A] tabular-nums">
                      {formatINR(order.total)}
                    </p>
                    <p className="text-xs font-bold text-primary-900">{order.eta}</p>
                  </div>
                </div>

                {/* 5-step Timeline */}
                <div className="grid grid-cols-5 gap-1 sm:gap-2">
                  {STAGE_ORDER.map((stage, idx) => {
                    const done = idx < currentIdx;
                    const active = idx === currentIdx;
                    return (
                      <div key={stage} className="flex flex-col items-center text-center gap-1.5">
                        <div className="w-full flex items-center">
                          <div
                            className={`h-1 flex-1 rounded-l-full ${
                              idx === 0
                                ? 'bg-transparent'
                                : done || active
                                  ? 'bg-[#157A42]'
                                  : 'bg-line-strong'
                            }`}
                          />
                          <div
                            className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 text-[10px] font-bold ${
                              done
                                ? 'bg-[#157A42] text-white'
                                : active
                                  ? isReview
                                    ? 'bg-amber-600 text-white'
                                    : 'bg-primary-900 text-white'
                                  : 'bg-[#E2E8F0] text-[#526174]'
                            }`}
                          >
                            {done ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : active ? (
                              <Clock className="w-3.5 h-3.5" />
                            ) : (
                              idx + 1
                            )}
                          </div>
                          <div
                            className={`h-1 flex-1 rounded-r-full ${
                              idx === STAGE_ORDER.length - 1
                                ? 'bg-transparent'
                                : done
                                  ? 'bg-[#157A42]'
                                  : 'bg-line-strong'
                            }`}
                          />
                        </div>
                        <span
                          className={`text-[10px] sm:text-[11px] leading-tight ${
                            active
                              ? isReview
                                ? 'font-bold text-amber-950'
                                : 'font-bold text-primary-900'
                              : done
                                ? 'font-semibold text-[#0F172A]'
                                : 'text-[#64748B]'
                          }`}
                        >
                          {getStageLabel(stage, order.deliveryMode)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {order.pharmacistNote && (
                  <div className="rounded-xl bg-amber-50 border border-amber-300 px-3.5 py-2.5 flex items-start gap-2 text-xs text-amber-950">
                    <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <span>{order.pharmacistNote}</span>
                  </div>
                )}

                <div className="border-t border-[#E2E8F0] pt-3 space-y-1.5">
                  {order.items.map((item, i) => (
                    <div key={`${item.name}-${i}`} className="flex justify-between gap-3 text-xs sm:text-sm">
                      <span className="text-[#0F172A]">
                        <span className="font-mono text-[#526174] mr-1.5">{item.quantity}×</span>
                        <strong>{item.name}</strong>{' '}
                        <span className="text-xs text-[#526174]">· {item.packSize}</span>
                      </span>
                      <span className="font-mono tabular-nums text-[#0F172A] shrink-0">
                        {formatINR(item.price * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>

                {order.liveStage !== 'cancelled' &&
                  order.total > 0 &&
                  order.livePaymentStatus !== 'paid' && (
                    <UpiQrCard
                      storeName={storeSettings.storeName}
                      upiId={storeSettings.upiId}
                      storePhone={storeSettings.storePhone}
                      orderNumber={order.id}
                      amount={order.total}
                    />
                  )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDownloadBill(order)}
                      className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-xl border border-line bg-white hover:bg-primary-50 text-xs font-bold text-primary-900"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      {t('ordersDownloadBill')}
                    </button>
                    {(() => {
                      const waHref = buildWhatsAppHref(
                        storeSettings.storePhone,
                        `Hello ${storeSettings.storeName || 'New Barakkath Medicals'}, checking on my Order #${order.id}${order.total > 0 ? ` (Rs.${order.total})` : ''}.`
                      );
                      if (!waHref) return null;
                      return (
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-xl bg-[#0E5A31] hover:bg-[#0A4726] text-white text-xs font-bold"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          {t('ordersWhatsAppStore')}
                        </a>
                      );
                    })()}
                    <button
                      type="button"
                      onClick={() => onOpenPharmacistChat(order.id)}
                      className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-xl border border-line bg-surface hover:bg-primary-100 text-xs font-bold text-primary-900"
                    >
                      <PhoneCall className="w-3.5 h-3.5" />
                      Chat / Callback
                    </button>
                  </div>

                  {order.liveFirestoreId ? (
                    onCancelLiveOrder &&
                    (order.liveStage === 'placed' || order.liveStage === 'pharmacist_review') && (
                      <button
                        type="button"
                        onClick={() => onCancelLiveOrder(order.liveFirestoreId!, order.id)}
                        className="inline-flex items-center gap-1 px-3 min-h-[38px] rounded-xl border border-red-200 text-[11px] font-semibold text-red-800 hover:bg-red-50"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        {t('ordersCancel')}
                      </button>
                    )
                  ) : (
                    <button
                      type="button"
                      onClick={() => onAdvanceOrderStage(order.id)}
                      className="px-3 min-h-[38px] rounded-xl border border-line text-[11px] font-semibold text-[#334155] hover:bg-surface"
                    >
                      Preview next stage →
                    </button>
                  )}
                </div>
              </article>
            );
          })
        )}
      </section>

      {/* Recent Delivered Orders */}
      {pastOrders.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-bold text-[#0F172A]">Delivered Orders</h2>
          <div className="space-y-3">
            {pastOrders.map((order) => (
              <div
                key={order.id}
                className="rounded-2xl border border-line bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-sm font-bold text-[#0F172A]">#{order.id}</span>
                    <span className="inline-flex items-center gap-1 rounded bg-[#E7F4EC] border border-[#157A42]/35 px-2 py-0.5 text-[11px] font-bold text-[#0A4726]">
                      <CheckCircle2 className="w-3 h-3 text-[#157A42]" />
                      Delivered
                    </span>
                    <span className="font-mono text-xs text-[#526174] tabular-nums">
                      {formatINR(order.total)}
                    </span>
                  </div>
                  <p className="text-xs text-[#334155]">
                    {order.date} · {order.items.map((i) => i.name).join(', ')}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleDownloadBill(order)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 min-h-[40px] rounded-xl border border-line bg-white hover:bg-primary-50 text-primary-900 text-xs font-bold shrink-0"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    {t('ordersDownloadBill')}
                  </button>
                  {order.items.some((i) => i.medicineId) && (
                    <button
                      type="button"
                      onClick={() => onReorder(order)}
                      className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[40px] rounded-xl bg-[#0E5A31] hover:bg-[#0A4726] text-white text-xs font-bold shrink-0"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      {t('ordersReorder')}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <PharmacistDisclaimerBanner />
    </div>
  );
}
