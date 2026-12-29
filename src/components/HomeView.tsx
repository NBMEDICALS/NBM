import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bell,
  Camera,
  ChevronRight,
  Clock,
  Droplets,
  HeartPulse,
  Image as ImageIcon,
  Package,
  Pill,
  Plus,
  RefreshCw,
  Search,
  ShieldPlus,
  Sparkles,
  Thermometer,
  Truck,
  Wind,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { BRAND_LOGO_PATH, CATEGORIES, evaluateVitalStatus, formatINR } from '../data/pharmacyData';
import type {
  HealthLogEntry,
  Medicine,
  MedicineCategory,
  OrderRecord,
  RefillReminder,
} from '../types/pharmacy';
import { useLanguage } from '../utils/i18n';
import { MedicineIllustration } from './MedicineIllustration';
import { PharmacistDisclaimerBanner, RxWarningTag, StockStatusLine } from './StatusTags';

interface HomeViewProps {
  medicines: Medicine[];
  orders: OrderRecord[];
  refills: RefillReminder[];
  healthLogs: HealthLogEntry[];
  onSelectMedicine: (medicine: Medicine) => void;
  onAddToCart: (medicine: Medicine) => void;
  onOneTapRefill: (refill: RefillReminder) => void;
  onOpenCategory: (categoryId: string) => void;
  onOpenUploadRx: (source?: 'camera' | 'gallery' | null) => void;
  onOpenCaptureGuide: () => void;
  onGoToRefills: () => void;
  onGoToHealthLog: () => void;
  onGoToOrders: () => void;
  onGoToCatalog: (search?: string) => void;
  onOpenPharmacistChat: () => void;
}

export function CategoryIcon({
  name,
  color,
}: {
  name: MedicineCategory['iconName'];
  color: string;
}) {
  const props = { className: 'w-5 h-5', style: { color } };
  switch (name) {
    case 'thermometer':
      return <Thermometer {...props} />;
    case 'wind':
      return <Wind {...props} />;
    case 'droplets':
      return <Droplets {...props} />;
    case 'shield-plus':
      return <ShieldPlus {...props} />;
    case 'sparkles':
      return <Sparkles {...props} />;
    case 'heart-pulse':
      return <HeartPulse {...props} />;
    case 'activity':
      return <Activity {...props} />;
    case 'pill':
    default:
      return <Pill {...props} />;
  }
}

export function HomeView({
  medicines,
  orders,
  refills,
  healthLogs,
  onSelectMedicine,
  onAddToCart,
  onOneTapRefill,
  onOpenCategory,
  onOpenUploadRx,
  onOpenCaptureGuide,
  onGoToRefills,
  onGoToHealthLog,
  onGoToOrders,
  onGoToCatalog,
  onOpenPharmacistChat,
}: HomeViewProps) {
  const { t } = useLanguage();
  const [query, setQuery] = useState('');

  const filteredMatches = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return [];
    return medicines.filter(
      (m) =>
        m.name.toLowerCase().includes(trimmed) ||
        m.genericName.toLowerCase().includes(trimmed) ||
        m.dosageForm.toLowerCase().includes(trimmed) ||
        m.uses.some((u) => u.toLowerCase().includes(trimmed))
    );
  }, [medicines, query]);

  const activeOrders = useMemo(
    () => orders.filter((o) => o.stage !== 'delivered').slice(0, 2),
    [orders]
  );

  const dueRefills = useMemo(
    () =>
      refills
        .filter((r) => r.unitsRemaining <= Math.max(4, Math.round(r.totalUnits * 0.35)))
        .slice(0, 3),
    [refills]
  );

  const latestBP = useMemo(
    () =>
      [...healthLogs]
        .filter((l) => l.type === 'blood_pressure')
        .sort((a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime())[0] ||
      null,
    [healthLogs]
  );

  const latestSugar = useMemo(
    () =>
      [...healthLogs]
        .filter((l) => l.type === 'blood_sugar')
        .sort((a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime())[0] ||
      null,
    [healthLogs]
  );

  const featuredMedicines = useMemo(() => medicines.slice(0, 6), [medicines]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 sm:pt-8 space-y-7 sm:space-y-9">
      {/* Hero Band: Search + Quick Camera/Gallery Prescription Upload */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-7 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between space-y-5">
          <div className="space-y-2.5">
            <div className="flex items-center gap-3">
              <img
                src={BRAND_LOGO_PATH}
                alt="New Barakkath Medicals"
                referrerPolicy="no-referrer"
                className="w-11 h-11 rounded-full object-cover border border-line lg:hidden shrink-0"
              />
              <div>
                <p className="text-xs font-bold text-primary-900">
                  New Barakkath Medicals · Verified India Pharmacy Care
                </p>
                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-[#0F172A] leading-tight">
                  {t('homeHeroTitle')}
                </h1>
              </div>
            </div>
            <p className="text-sm text-[#334155] max-w-xl leading-relaxed">
              {t('homeHeroSubtitle')}
            </p>
          </div>

          {/* Search Bar */}
          <div className="relative">
            <div className="flex items-center h-13 sm:h-14 rounded-2xl bg-surface border border-line focus-within:border-primary-900 focus-within:bg-white focus-within:ring-2 focus-within:ring-primary-900/20 transition-all px-4 gap-3">
              <Search className="w-5 h-5 text-primary-900 shrink-0" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && query.trim()) onGoToCatalog(query.trim());
                }}
                placeholder={t('homeSearchPlaceholder')}
                aria-label="Search medicines by brand or salt"
                className="w-full bg-transparent text-sm sm:text-[15px] text-[#0F172A] placeholder:text-[#526174] focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="p-1.5 rounded-lg text-[#526174] hover:text-[#0F172A] hover:bg-[#E2E8F0]"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {query.trim().length > 0 && (
              <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 bg-white border border-line rounded-2xl shadow-lg shadow-primary-900/10 overflow-hidden max-h-[340px] overflow-y-auto">
                {filteredMatches.length === 0 ? (
                  <div className="p-5 text-center space-y-2">
                    <p className="text-sm font-bold text-[#0F172A]">
                      No matches for “{query}”
                    </p>
                    <p className="text-xs text-[#526174]">
                      Try searching by salt composition or ask our pharmacist directly.
                    </p>
                    <button
                      type="button"
                      onClick={onOpenPharmacistChat}
                      className="mt-1 inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl bg-primary-900 text-white text-xs font-bold"
                    >
                      Ask Pharmacist
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-[#E2E8F0]">
                    {filteredMatches.map((med) => (
                      <button
                        key={med.id}
                        type="button"
                        onClick={() => onSelectMedicine(med)}
                        className="w-full px-4 py-3 flex items-center gap-3 hover:bg-primary-50 text-left transition-colors"
                      >
                        <MedicineIllustration
                          form={med.dosageForm}
                          color={med.packColor}
                          accent={med.packAccent}
                          size="sm"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-bold text-[#0F172A] truncate">
                              {med.name}
                            </span>
                            {med.prescriptionRequired && <RxWarningTag />}
                          </div>
                          <p className="text-xs text-[#334155] truncate mt-0.5">
                            Salt: {med.genericName}
                          </p>
                          <p className="text-[11px] text-[#526174]">
                            {med.dosageForm} · {med.packSize}
                          </p>
                        </div>
                        <span className="font-mono text-sm font-bold text-primary-900 tabular-nums shrink-0">
                          {formatINR(med.price)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Quick Prescription Upload Card (Camera / Gallery) */}
        <div className="lg:col-span-5 rounded-2xl bg-primary-900 text-white p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <h2 className="text-lg sm:text-xl font-bold text-white leading-snug">
              Quick Prescription Upload
            </h2>
            <p className="text-xs sm:text-sm text-primary-100 leading-relaxed">
              Capture a clear photo or choose from your gallery/PDF. A licensed pharmacist verifies every medicine before packing.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onOpenUploadRx('camera')}
              className="min-h-[48px] px-3 rounded-xl bg-white text-primary-900 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 hover:bg-primary-50 active:scale-[0.99] transition-all"
            >
              <Camera className="w-4 h-4 shrink-0" />
              Camera
            </button>
            <button
              type="button"
              onClick={() => onOpenUploadRx('gallery')}
              className="min-h-[48px] px-3 rounded-xl bg-primary-800 border border-white/25 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 hover:bg-primary-700 active:scale-[0.99] transition-all"
            >
              <ImageIcon className="w-4 h-4 shrink-0" />
              Gallery / PDF
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 text-[11px] text-[#CBE0FA] flex-wrap">
            <span>JPG, PNG, or PDF up to 6 MB</span>
            <button
              type="button"
              onClick={onOpenCaptureGuide}
              className="font-bold text-white underline underline-offset-2 hover:text-primary-100"
            >
              Framing &amp; lighting guide
            </button>
          </div>
        </div>
      </section>

      {/* Active Orders & Reorder Reminders Split */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Active Orders */}
        <div className="rounded-2xl border border-line bg-white p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-bold text-[#0F172A] flex items-center gap-2">
              <Truck className="w-4 h-4 text-primary-900" />
              Active Orders
            </h2>
            <button
              type="button"
              onClick={onGoToOrders}
              className="text-xs font-bold text-primary-900 hover:underline inline-flex items-center gap-0.5 min-h-[36px]"
            >
              View all <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {activeOrders.length === 0 ? (
            <div className="rounded-xl bg-surface p-5 text-center space-y-1.5">
              <Package className="w-6 h-6 text-[#526174] mx-auto" />
              <p className="text-sm font-semibold text-[#0F172A]">No active orders right now</p>
              <p className="text-xs text-[#526174]">
                Search medicines or upload a prescription to place an order.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {activeOrders.map((order) => (
                <button
                  key={order.id}
                  type="button"
                  onClick={onGoToOrders}
                  className="w-full text-left rounded-xl border border-line hover:border-primary-900/60 bg-[#F8FAFC] p-3.5 flex items-center justify-between gap-3 transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#0F172A] tabular-nums">
                        #{order.id}
                      </span>
                      {order.stage === 'pharmacist_review' ? (
                        <span className="inline-flex items-center gap-1 rounded bg-amber-100 border border-amber-400 px-1.5 py-0.5 text-[10px] font-bold text-amber-950">
                          <AlertTriangle className="w-3 h-3 text-amber-700" />
                          Pharmacist Review
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded bg-[#E7F4EC] border border-[#157A42]/35 px-1.5 py-0.5 text-[10px] font-bold text-[#0A4726]">
                          <Clock className="w-3 h-3 text-[#157A42]" />
                          {order.stage.replace(/_/g, ' ')}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#334155] truncate">
                      {order.items[0]?.name}
                      {order.items.length > 1 ? ` +${order.items.length - 1} more` : ''}
                    </p>
                    <p className="text-[11px] font-medium text-primary-900">{order.eta}</p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#526174] shrink-0" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Reorder Reminders */}
        <div className="rounded-2xl border border-line bg-white p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-bold text-[#0F172A] flex items-center gap-2">
              <Bell className="w-4 h-4 text-amber-700" />
              Reorder Reminders
            </h2>
            <button
              type="button"
              onClick={onGoToRefills}
              className="text-xs font-bold text-primary-900 hover:underline inline-flex items-center gap-0.5 min-h-[36px]"
            >
              Manage <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {dueRefills.length === 0 ? (
            <div className="rounded-xl bg-surface p-5 text-center space-y-1.5">
              <Bell className="w-6 h-6 text-[#526174] mx-auto" />
              <p className="text-sm font-semibold text-[#0F172A]">All refills are well stocked</p>
              <p className="text-xs text-[#526174]">
                Add daily medicines in Refills to track pill counts.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {dueRefills.map((refill) => (
                <div
                  key={refill.id}
                  className="rounded-xl border border-line bg-[#F8FAFC] p-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="text-sm font-bold text-[#0F172A] truncate">
                        {refill.medicineName}
                      </p>
                      {refill.prescriptionRequired && <RxWarningTag label="Rx" />}
                    </div>
                    <p className="text-xs text-amber-900 font-semibold font-mono tabular-nums">
                      {refill.unitsRemaining} / {refill.totalUnits} left · {refill.reminderTime}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOneTapRefill(refill)}
                    className="inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-xl bg-[#0E5A31] hover:bg-[#0A4726] text-white text-xs font-bold shrink-0 whitespace-nowrap"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Refill
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Daily Health Log Snapshot */}
      <section className="rounded-2xl border border-line bg-surface p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2.5 flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <HeartPulse className="w-4 h-4 text-primary-900 shrink-0" />
            <h2 className="text-sm sm:text-base font-bold text-[#0F172A]">Daily Health Log</h2>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <div className="flex items-baseline gap-2">
              <span className="text-xs text-[#526174]">BP</span>
              <span className="font-mono text-base font-bold text-[#0F172A] tabular-nums">
                {latestBP ? `${latestBP.systolic}/${latestBP.diastolic}` : '—'}
              </span>
              <span className="text-[11px] text-[#64748B]">mmHg</span>
              {latestBP && (() => {
                const s = evaluateVitalStatus(latestBP);
                const cls =
                  s.status === 'high_alert'
                    ? 'text-red-800'
                    : s.status === 'elevated' || s.status === 'low'
                      ? 'text-amber-900'
                      : 'text-[#0A4726]';
                return <span className={`text-[11px] font-semibold ${cls}`}>{s.label}</span>;
              })()}
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-xs text-[#526174]">Blood Sugar</span>
              <span className="font-mono text-base font-bold text-[#0F172A] tabular-nums">
                {latestSugar?.value ?? '—'}
              </span>
              <span className="text-[11px] text-[#64748B]">mg/dL</span>
              {latestSugar && (() => {
                const s = evaluateVitalStatus(latestSugar);
                const cls =
                  s.status === 'high_alert'
                    ? 'text-red-800'
                    : s.status === 'elevated' || s.status === 'low'
                      ? 'text-amber-900'
                      : 'text-[#0A4726]';
                return <span className={`text-[11px] font-semibold ${cls}`}>{s.label}</span>;
              })()}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onGoToHealthLog}
          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-primary-900 hover:bg-primary-800 text-white text-xs sm:text-sm font-bold shrink-0 whitespace-nowrap transition-colors"
        >
          Log Vitals <ChevronRight className="w-4 h-4" />
        </button>
      </section>

      {/* Categories */}
      <section className="space-y-3.5">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-lg sm:text-xl font-bold text-[#0F172A]">
            {t('homeCategoriesHeading')}
          </h2>
          <button
            type="button"
            onClick={() => onGoToCatalog('')}
            className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-primary-900 whitespace-nowrap min-h-[40px]"
          >
            {t('homeViewAll')} <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex lg:grid lg:grid-cols-4 gap-3 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4 sm:mx-0 sm:px-0">
          {CATEGORIES.map((category) => {
            const count = medicines.filter((m) => m.categoryId === category.id).length;
            return (
              <button
                key={category.id}
                type="button"
                onClick={() => onOpenCategory(category.id)}
                className="min-w-[144px] sm:min-w-[172px] lg:min-w-0 rounded-2xl border border-line bg-white hover:border-primary-900/60 hover:bg-primary-50 p-3.5 text-left transition-colors flex flex-col gap-2.5 shrink-0"
              >
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center"
                  style={{ backgroundColor: category.bgHex }}
                >
                  <CategoryIcon name={category.iconName} color={category.accentHex} />
                </div>
                <div>
                  <p className="text-sm font-bold text-[#0F172A]">{category.shortLabel}</p>
                  <p className="text-xs text-[#526174] tabular-nums">{count} items</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Featured Medicines */}
      <section className="space-y-3.5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-[#0F172A]">
              {t('homeFeaturedHeading')}
            </h2>
            <p className="text-xs sm:text-sm text-[#526174]">
              Brand, generic salt composition, pack size & stock status
            </p>
          </div>
          <button
            type="button"
            onClick={() => onGoToCatalog('')}
            className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-primary-900 whitespace-nowrap min-h-[40px]"
          >
            {t('homeViewAll')} <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {featuredMedicines.map((med) => (
            <article
              key={med.id}
              className="rounded-2xl border border-line bg-white hover:border-primary-900/55 transition-colors p-4 flex flex-col gap-3.5"
            >
              <button
                type="button"
                onClick={() => onSelectMedicine(med)}
                className="flex items-start gap-3.5 text-left w-full group"
              >
                <MedicineIllustration
                  form={med.dosageForm}
                  color={med.packColor}
                  accent={med.packAccent}
                />
                <div className="min-w-0 flex-1 space-y-1">
                  {med.prescriptionRequired && (
                    <div className="mb-1">
                      <RxWarningTag label="Rx Required" />
                    </div>
                  )}
                  <h3 className="text-[15px] font-bold text-[#0F172A] group-hover:text-primary-900 leading-snug">
                    {med.name}
                  </h3>
                  <p className="text-xs font-medium text-[#334155] truncate">
                    Salt: {med.genericName}
                  </p>
                  <p className="text-xs text-[#526174]">
                    {med.dosageForm} · {med.packSize}
                  </p>
                  <StockStatusLine status={med.stockStatus} count={med.stockCount} compact />
                </div>
              </button>

              <div className="pt-3 border-t border-[#E2E8F0] flex items-center justify-between gap-3">
                <div className="flex items-baseline gap-2">
                  <span className="font-mono text-base font-bold text-[#0F172A] tabular-nums">
                    {formatINR(med.price)}
                  </span>
                  {med.mrp > med.price && (
                    <span className="font-mono text-xs text-[#64748B] line-through tabular-nums">
                      {formatINR(med.mrp)}
                    </span>
                  )}
                </div>

                {med.stockStatus === 'out_of_stock' ? (
                  <button
                    type="button"
                    onClick={() => onSelectMedicine(med)}
                    className="px-3.5 min-h-[40px] rounded-xl border border-line text-xs font-bold text-[#334155] hover:bg-surface"
                  >
                    Details
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onAddToCart(med)}
                    className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-xl bg-[#0E5A31] hover:bg-[#0A4726] text-white text-xs font-bold transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      <PharmacistDisclaimerBanner />
    </div>
  );
}
