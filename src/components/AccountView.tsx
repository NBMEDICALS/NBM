import {
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  Download,
  FileText,
  Globe,
  Image as ImageIcon,
  Lock,
  MapPin,
  Package,
  Palette,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Type,
  Warehouse,
} from 'lucide-react';
import { useState } from 'react';
import { formatINR } from '../data/pharmacyData';
import type {
  ConsentSettings,
  FontScale,
  HealthLogEntry,
  OrderRecord,
  PrescriptionRecord,
  SavedAddress,
} from '../types/pharmacy';
import { useLanguage } from '../utils/i18n';
import type { PdfExportResult } from '../utils/prescriptionPdfExport';
import { APP_THEMES, type AppThemeId } from '../utils/themeManager';
import { PrescriptionExportModal } from './PrescriptionExportModal';
import { PharmacistDisclaimerBanner, PrescriptionStatusTag } from './StatusTags';

interface AccountViewProps {
  fontScale: FontScale;
  onChangeFontScale: (scale: FontScale) => void;
  appTheme: AppThemeId;
  onChangeAppTheme: (theme: AppThemeId) => void;
  prescriptions: PrescriptionRecord[];
  orders: OrderRecord[];
  healthLogs: HealthLogEntry[];
  addresses: SavedAddress[];
  consent: ConsentSettings;
  onToggleConsent: (key: keyof ConsentSettings) => void;
  onDeletePrescription: (id: string) => void;
  onDeleteAddress: (id: string) => void;
  onOpenUploadRx: (source?: 'camera' | 'gallery' | null) => void;
  onReorder: (order: OrderRecord) => void;
  onResetDemoData: () => void;
  onOpenInventoryPortal: () => void;
  onOpenPharmacistChat: () => void;
  onExportPdfSuccess: (result: PdfExportResult) => void;
}

const FONT_SCALE_OPTIONS: { id: FontScale; label: string; sample: string; pct: string }[] = [
  { id: 'standard', label: 'Standard', sample: 'A', pct: '100%' },
  { id: 'large', label: 'Large', sample: 'A', pct: '115%' },
  { id: 'xlarge', label: 'Extra Large', sample: 'A', pct: '130%' },
];

const CONSENT_ROWS: {
  key: keyof ConsentSettings;
  title: string;
  description: string;
}[] = [
  {
    key: 'storePrescriptions',
    title: 'Store Uploaded Prescriptions Locally',
    description: 'Keep prescription copies on this device for faster pharmacist re-verification and repeat orders.',
  },
  {
    key: 'refillReminders',
    title: 'Medication & Refill Reminders',
    description: 'Show on-device low-stock warnings and daily pill-count reminders inside the Refills tab.',
  },
  {
    key: 'pharmacistCallbacks',
    title: 'Pharmacist Callback Permissions',
    description: 'Allow our licensed pharmacy desk to contact you by phone regarding Rx verification or stock holds.',
  },
  {
    key: 'diagnosticsOptIn',
    title: 'Anonymous App Diagnostics',
    description: 'Optional toggle (off by default). No personal health data or prescriptions are shared.',
  },
];

function formatPaymentLabel(method?: OrderRecord['paymentMethod']): string {
  if (method === 'card') return 'Card (Demo)';
  if (method === 'cod') return 'Cash on Delivery';
  return 'UPI (Demo)';
}

export function AccountView({
  fontScale,
  onChangeFontScale,
  appTheme,
  onChangeAppTheme,
  prescriptions,
  orders,
  healthLogs,
  addresses,
  consent,
  onToggleConsent,
  onDeletePrescription,
  onDeleteAddress,
  onOpenUploadRx,
  onReorder,
  onResetDemoData,
  onOpenInventoryPortal,
  onOpenPharmacistChat,
  onExportPdfSuccess,
}: AccountViewProps) {
  const { lang, setLang, t } = useLanguage();
  const [confirmDeleteRxId, setConfirmDeleteRxId] = useState<string | null>(null);
  const [confirmDeleteAddrId, setConfirmDeleteAddrId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const verifiedRxCount = prescriptions.filter((rx) => rx.status === 'verified').length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 sm:pt-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">{t('accountTitle')}</h1>
          <p className="text-xs sm:text-sm text-[#64748B]">{t('accountSubtitle')}</p>
        </div>
        <button
          type="button"
          onClick={onOpenPharmacistChat}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-white border border-line hover:border-primary-900/40 text-xs sm:text-sm font-semibold text-primary-900 transition-colors self-start sm:self-auto"
        >
          <ShieldCheck className="w-4 h-4" />
          Message Pharmacist
        </button>
      </div>

      {/* Patient Profile + Quick Summary */}
      <section className="rounded-2xl border border-line bg-surface p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-primary-900 text-white font-bold text-lg flex items-center justify-center shrink-0">
            PR
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-bold text-[#0F172A] truncate">Patient Demo Profile</h2>
            <p className="text-xs text-[#475569] tabular-nums">
              Chennai · Local browser session (no real patient data stored on cloud)
            </p>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3 sm:gap-5 border-t sm:border-t-0 border-line pt-3 sm:pt-0">
          <div>
            <p className="text-lg font-bold text-primary-900 tabular-nums leading-none">
              {prescriptions.length}
            </p>
            <p className="text-[11px] text-[#64748B] mt-1">Saved Rx</p>
          </div>
          <div>
            <p className="text-lg font-bold text-[#0F172A] tabular-nums leading-none">
              {orders.length}
            </p>
            <p className="text-[11px] text-[#64748B] mt-1">Orders</p>
          </div>
          <div>
            <p className="text-lg font-bold text-[#0E5A31] tabular-nums leading-none">
              {addresses.length}
            </p>
            <p className="text-[11px] text-[#64748B] mt-1">Addresses</p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Column */}
        <div className="lg:col-span-7 space-y-6">
          {/* Language / மொழி Switcher */}
          <section className="rounded-2xl border border-line bg-white p-4 sm:p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-primary-100 text-primary-900 flex items-center justify-center shrink-0">
                  <Globe className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#0F172A]">
                    {t('accountLanguageTitle')}
                  </h2>
                  <p className="text-xs text-[#64748B]">{t('accountLanguageDesc')}</p>
                </div>
              </div>
              <span className="text-xs font-semibold text-primary-900 shrink-0">
                {lang === 'ta' ? 'தமிழ்' : 'English'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="Language">
              {(
                [
                  ['en', 'English', 'Default patient labels'],
                  ['ta', 'தமிழ் (Tamil)', 'பயனர் திரை தமிழில்'],
                ] as const
              ).map(([code, label, desc]) => {
                const active = lang === code;
                return (
                  <button
                    key={code}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setLang(code)}
                    className={`min-h-[60px] rounded-xl border p-3 flex items-center justify-between gap-2 text-left transition-colors ${
                      active
                        ? 'bg-primary-50 border-primary-900 ring-1 ring-primary-900/20'
                        : 'bg-white border-line hover:border-primary-900/40'
                    }`}
                  >
                    <div className="min-w-0">
                      <span className="block text-sm font-bold text-[#0F172A]">{label}</span>
                      <span className="block text-[11px] text-[#64748B]">{desc}</span>
                    </div>
                    {active && <Check className="w-4 h-4 text-primary-900 shrink-0 stroke-[3]" />}
                  </button>
                );
              })}
            </div>
          </section>

          {/* App Color Theme Picker */}
          <section className="rounded-2xl border border-line bg-white p-4 sm:p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-primary-100 text-primary-900 flex items-center justify-center shrink-0">
                  <Palette className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#0F172A]">{t('accountThemeTitle')}</h2>
                  <p className="text-xs text-[#64748B]">
                    Choose the primary color scheme used across buttons, tabs, and headers
                  </p>
                </div>
              </div>
              <span className="text-xs font-semibold text-primary-900 shrink-0">
                {APP_THEMES.find((tItem) => tItem.id === appTheme)?.name}
              </span>
            </div>

            <div
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5"
              role="radiogroup"
              aria-label="App color theme"
            >
              {APP_THEMES.map((theme) => {
                const active = appTheme === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => onChangeAppTheme(theme.id)}
                    className={`min-h-[60px] rounded-xl border p-3 flex items-center gap-3 text-left transition-colors ${
                      active
                        ? 'bg-primary-50 border-primary-900 ring-1 ring-primary-900/20'
                        : 'bg-white border-line hover:border-primary-900/40'
                    }`}
                  >
                    <span
                      className="w-9 h-9 rounded-lg shrink-0 flex items-center justify-center border border-black/10"
                      style={{ backgroundColor: theme.primaryHex }}
                      aria-hidden="true"
                    >
                      {active && <Check className="w-4 h-4 text-white stroke-[3]" />}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs font-bold text-[#0F172A] truncate">
                        {theme.name}
                      </span>
                      <span className="block text-[11px] text-[#64748B] truncate">
                        {theme.description}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Accessible Font Scaling */}
          <section className="rounded-2xl border border-line bg-white p-4 sm:p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-primary-100 text-primary-900 flex items-center justify-center shrink-0">
                  <Type className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#0F172A]">{t('accountFontTitle')}</h2>
                  <p className="text-xs text-[#64748B]">
                    Adjust medicine labels, dosage notes, and buttons across the app
                  </p>
                </div>
              </div>
              <span className="text-xs font-semibold text-primary-900 tabular-nums shrink-0">
                {FONT_SCALE_OPTIONS.find((o) => o.id === fontScale)?.pct}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2.5" role="radiogroup" aria-label="Text size">
              {FONT_SCALE_OPTIONS.map((opt) => {
                const active = fontScale === opt.id;
                const sampleSize =
                  opt.id === 'xlarge' ? 'text-xl' : opt.id === 'large' ? 'text-lg' : 'text-base';
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => onChangeFontScale(opt.id)}
                    className={`min-h-[68px] rounded-xl border p-3 flex flex-col items-center justify-center gap-0.5 transition-colors ${
                      active
                        ? 'bg-primary-100 border-primary-900 text-primary-900'
                        : 'bg-white border-line text-[#475569] hover:border-primary-900/40'
                    }`}
                  >
                    <span className={`font-bold leading-none ${sampleSize}`}>{opt.sample}</span>
                    <span className="text-xs font-semibold">{opt.label}</span>
                    <span className="text-[11px] opacity-75 tabular-nums">{opt.pct}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Saved Prescriptions */}
          <section className="rounded-2xl border border-line bg-white p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#0F172A]">Saved Prescriptions</h2>
                <p className="text-xs text-[#64748B]">
                  Verified copies speed up repeat prescription checkout
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => onOpenUploadRx('camera')}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 rounded-xl bg-primary-900 hover:bg-primary-800 text-white text-xs font-semibold transition-colors"
                >
                  <Camera className="w-3.5 h-3.5" />
                  Camera
                </button>
                <button
                  type="button"
                  onClick={() => onOpenUploadRx('gallery')}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 rounded-xl bg-white border border-line hover:border-primary-900/40 text-primary-900 text-xs font-semibold transition-colors"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  Gallery
                </button>
              </div>
            </div>

            {/* Secure PDF Export Strip */}
            {prescriptions.length > 0 && (
              <div className="rounded-xl bg-surface border border-line p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="space-y-0.5">
                  <p className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-[#0E5A31]" />
                    Patient Record Export
                  </p>
                  <p className="text-[11px] text-[#526174]">
                    {verifiedRxCount} verified prescription{verifiedRxCount === 1 ? '' : 's'} ready
                    for password-protected PDF summary
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setExportOpen(true)}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-[#0E5A31] hover:bg-[#0A4726] text-white text-xs font-bold shrink-0 whitespace-nowrap transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export PDF
                </button>
              </div>
            )}

            {prescriptions.length === 0 ? (
              <div className="rounded-xl bg-surface border border-dashed border-line p-6 text-center space-y-2">
                <FileText className="w-7 h-7 text-[#64748B] mx-auto" />
                <p className="text-sm font-semibold text-[#0F172A]">No saved prescriptions</p>
                <p className="text-xs text-[#64748B]">
                  Upload a photo or PDF of your doctor&apos;s prescription to keep it ready for review.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#EEF2F6]">
                {prescriptions.map((rx) => (
                  <div key={rx.id} className="py-3.5 first:pt-0 last:pb-0 flex items-start gap-3">
                    <div className="w-12 h-12 rounded-xl border border-line bg-surface overflow-hidden flex items-center justify-center shrink-0">
                      {rx.previewUrl && rx.fileType.startsWith('image/') ? (
                        <img
                          src={rx.previewUrl}
                          alt={rx.fileName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <FileText className="w-5 h-5 text-primary-900" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-bold text-[#0F172A]">{rx.id}</span>
                        <PrescriptionStatusTag status={rx.status} />
                      </div>
                      <p className="text-xs font-semibold text-[#0F172A] truncate">
                        {rx.fileName} · {rx.patientName}
                      </p>
                      <p className="text-[11px] text-[#64748B]">{rx.submittedAt}</p>
                      {rx.pharmacistNote && (
                        <p className="text-xs text-[#475569] leading-relaxed">{rx.pharmacistNote}</p>
                      )}
                    </div>

                    <div className="shrink-0">
                      {confirmDeleteRxId === rx.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onDeletePrescription(rx.id);
                              setConfirmDeleteRxId(null);
                            }}
                            className="min-h-[34px] px-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-semibold"
                          >
                            Remove
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteRxId(null)}
                            className="min-h-[34px] px-2 rounded-lg text-[11px] font-semibold text-[#475569] hover:bg-surface"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteRxId(rx.id)}
                          aria-label={`Remove prescription ${rx.id}`}
                          className="min-w-[38px] min-h-[38px] rounded-lg flex items-center justify-center text-[#64748B] hover:text-red-700 hover:bg-red-50 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Order History */}
          <section className="rounded-2xl border border-line bg-white p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#0F172A]">Order History</h2>
                <p className="text-xs text-[#64748B]">
                  Review past & active medicine orders and reorder in one tap
                </p>
              </div>
              <Package className="w-5 h-5 text-primary-900 shrink-0" />
            </div>

            {orders.length === 0 ? (
              <div className="rounded-xl bg-surface border border-dashed border-line p-6 text-center space-y-1.5">
                <p className="text-sm font-semibold text-[#0F172A]">No orders recorded yet</p>
                <p className="text-xs text-[#64748B]">
                  Orders placed from checkout or prescription upload will appear here.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#EEF2F6]">
                {orders.map((order) => (
                  <div key={order.id} className="py-3.5 first:pt-0 last:pb-0 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs font-bold text-[#0F172A]">
                            #{order.id}
                          </span>
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                              order.stage === 'delivered'
                                ? 'bg-[#E7F4EC] text-[#0A4726]'
                                : 'bg-primary-100 text-primary-900'
                            }`}
                          >
                            {order.stage === 'delivered'
                              ? order.deliveryMode === 'pickup'
                                ? 'Picked Up'
                                : 'Delivered'
                              : order.stage === 'pharmacist_review'
                                ? 'Rx Review'
                                : 'Active'}
                          </span>
                        </div>
                        <p className="text-xs text-[#64748B]">
                          {order.date} · {formatPaymentLabel(order.paymentMethod)}
                        </p>
                      </div>
                      <p className="text-sm font-bold text-[#0F172A] tabular-nums shrink-0">
                        {order.total > 0 ? formatINR(order.total) : 'TBD'}
                      </p>
                    </div>

                    <p className="text-xs text-[#475569] leading-relaxed">
                      {order.items.map((item) => `${item.quantity}× ${item.name}`).join(', ')}
                    </p>

                    <div className="flex items-center justify-between gap-3 pt-0.5">
                      <span className="text-[11px] text-[#64748B] truncate">
                        {order.addressOrStore}
                      </span>
                      {order.items.some((item) => item.medicineId) && (
                        <button
                          type="button"
                          onClick={() => onReorder(order)}
                          className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-lg bg-[#E7F4EC] hover:bg-[#D5ECDE] text-[#0A4726] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          Reorder
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Side Column */}
        <div className="lg:col-span-5 space-y-6">
          {/* Saved Delivery Addresses */}
          <section className="rounded-2xl border border-line bg-white p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center gap-2.5">
              <MapPin className="w-5 h-5 text-primary-900 shrink-0" />
              <div>
                <h2 className="text-base font-bold text-[#0F172A]">Saved Addresses</h2>
                <p className="text-xs text-[#64748B]">Add new addresses during checkout</p>
              </div>
            </div>

            {addresses.length === 0 ? (
              <p className="text-xs text-[#64748B] bg-surface rounded-xl p-3.5">
                No saved addresses yet. Add a delivery address inside the cart checkout drawer.
              </p>
            ) : (
              <div className="space-y-2.5">
                {addresses.map((addr) => (
                  <div
                    key={addr.id}
                    className="rounded-xl border border-line bg-[#F8FAFC] p-3 flex items-start justify-between gap-2.5"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <p className="text-xs font-bold text-[#0F172A]">{addr.label}</p>
                      <p className="text-xs text-[#475569]">
                        {addr.recipientName} · <span className="tabular-nums">{addr.phone}</span>
                      </p>
                      <p className="text-xs text-[#64748B] leading-snug">
                        {addr.line1}
                        {addr.landmark ? `, ${addr.landmark}` : ''}, {addr.city} –{' '}
                        <span className="font-mono tabular-nums">{addr.pincode}</span>
                      </p>
                    </div>
                    {confirmDeleteAddrId === addr.id ? (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteAddress(addr.id);
                            setConfirmDeleteAddrId(null);
                          }}
                          className="min-h-[30px] px-2 rounded-lg bg-red-600 text-white text-[11px] font-semibold"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteAddrId(null)}
                          className="min-h-[30px] px-1.5 text-[11px] font-semibold text-[#475569]"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteAddrId(addr.id)}
                        aria-label={`Remove address ${addr.label}`}
                        className="min-w-[34px] min-h-[34px] rounded-lg flex items-center justify-center text-[#64748B] hover:text-red-700 hover:bg-red-50 shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Privacy & Consent Controls */}
          <section className="rounded-2xl border border-line bg-white p-4 sm:p-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-primary-100 text-primary-900 flex items-center justify-center shrink-0">
                <Lock className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#0F172A]">Privacy & Consent</h2>
                <p className="text-xs text-[#64748B]">
                  DPDP-aligned preferences for this demo session
                </p>
              </div>
            </div>

            <div className="divide-y divide-[#EEF2F6]">
              {CONSENT_ROWS.map((row) => {
                const enabled = consent[row.key];
                return (
                  <div key={row.key} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                    <div className="space-y-0.5">
                      <p className="text-xs font-semibold text-[#0F172A]">{row.title}</p>
                      <p className="text-[11px] text-[#64748B] leading-relaxed">{row.description}</p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={enabled}
                      aria-label={row.title}
                      onClick={() => onToggleConsent(row.key)}
                      className={`relative w-11 h-6 rounded-full transition-colors shrink-0 mt-0.5 ${
                        enabled ? 'bg-[#0E5A31]' : 'bg-[#CBD5E1]'
                      }`}
                    >
                      <span
                        className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                          enabled ? 'translate-x-[22px]' : 'translate-x-[2px]'
                        }`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="rounded-xl bg-surface border border-line p-3 text-[11px] text-[#475569] leading-relaxed flex items-start gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#0E5A31] shrink-0 mt-0.5" />
              <span>
                This prototype stores patient items locally in your browser. Real deployments in
                India require encrypted cloud storage, audit trails, DPDP consent logs, and licensed
                pharmacist sign-off.
              </span>
            </div>

            <div className="pt-1 border-t border-[#EEF2F6]">
              {confirmReset ? (
                <div className="rounded-xl bg-amber-50 border border-amber-300/80 p-3 space-y-2.5">
                  <p className="text-xs font-semibold text-amber-950">
                    Reset all local cart items, reminders, prescriptions, orders, and preferences?
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onResetDemoData();
                        setConfirmReset(false);
                      }}
                      className="min-h-[38px] px-3.5 rounded-lg bg-amber-800 hover:bg-amber-900 text-white text-xs font-semibold"
                    >
                      Yes, Reset Demo Data
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="min-h-[38px] px-3 rounded-lg bg-white border border-amber-300 text-amber-950 text-xs font-semibold"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="w-full min-h-[42px] rounded-xl border border-line hover:border-amber-400 hover:bg-amber-50/60 text-xs font-semibold text-[#475569] hover:text-amber-950 inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset Local Demo Data
                </button>
              )}
            </div>
          </section>

          {/* Staff Inventory Portal Entry */}
          <button
            type="button"
            onClick={onOpenInventoryPortal}
            className="w-full text-left rounded-2xl border border-primary-900/25 bg-primary-100 hover:bg-[#DFEAF8] p-4 sm:p-5 transition-colors flex items-center justify-between gap-3 group"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary-900 text-white flex items-center justify-center shrink-0">
                <Warehouse className="w-5 h-5" />
              </div>
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-[#0F172A]">Staff Inventory & Expiry Portal</p>
                <p className="text-xs text-[#475569] leading-snug">
                  Role-based batch tracking, barcode lookup, 30/60/90-day expiry alerts & spec rule
                  builder
                </p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-primary-900 shrink-0 group-hover:translate-x-0.5 transition-transform" />
          </button>
        </div>
      </div>

      <PharmacistDisclaimerBanner />

      <PrescriptionExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        prescriptions={prescriptions}
        orders={orders}
        healthLogs={healthLogs}
        onExportSuccess={onExportPdfSuccess}
      />
    </div>
  );
}
