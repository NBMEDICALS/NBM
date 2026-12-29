import { AlertTriangle, Plus, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CATEGORIES, formatINR } from '../data/pharmacyData';
import type { Medicine } from '../types/pharmacy';
import { useLanguage } from '../utils/i18n';
import { MedicineIllustration } from './MedicineIllustration';
import { PharmacistDisclaimerBanner, RxWarningTag, StockStatusLine } from './StatusTags';

interface CatalogViewProps {
  medicines: Medicine[];
  initialCategoryId: string;
  initialSearch: string;
  onChangeCategory: (categoryId: string) => void;
  onSelectMedicine: (medicine: Medicine) => void;
  onAddToCart: (medicine: Medicine) => void;
  onAskPharmacist: () => void;
}

type TypeFilter = 'all' | 'otc' | 'rx' | 'in_stock';

export function CatalogView({
  medicines,
  initialCategoryId,
  initialSearch,
  onChangeCategory,
  onSelectMedicine,
  onAddToCart,
  onAskPharmacist,
}: CatalogViewProps) {
  const { t } = useLanguage();
  const [search, setSearch] = useState(initialSearch);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return medicines.filter((m) => {
      if (initialCategoryId && initialCategoryId !== 'all' && m.categoryId !== initialCategoryId) {
        return false;
      }
      if (typeFilter === 'otc' && m.prescriptionRequired) return false;
      if (typeFilter === 'rx' && !m.prescriptionRequired) return false;
      if (typeFilter === 'in_stock' && m.stockStatus === 'out_of_stock') return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.genericName.toLowerCase().includes(q) ||
        m.dosageForm.toLowerCase().includes(q) ||
        m.manufacturer.toLowerCase().includes(q) ||
        m.uses.some((u) => u.toLowerCase().includes(q))
      );
    });
  }, [medicines, initialCategoryId, search, typeFilter]);

  const activeCategoryLabel =
    initialCategoryId && initialCategoryId !== 'all'
      ? CATEGORIES.find((c) => c.id === initialCategoryId)?.label || t('catalogTitle')
      : t('catalogTitle');

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 sm:pt-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">{activeCategoryLabel}</h1>
          <p className="text-xs sm:text-sm text-[#526174] mt-1 tabular-nums">
            {filtered.length} / {medicines.length} · {t('catalogSubtitle')}
          </p>
        </div>

        <div className="relative sm:w-88">
          <div className="flex items-center h-12 rounded-xl bg-surface border border-line focus-within:border-primary-900 focus-within:bg-white px-3.5 gap-2.5">
            <Search className="w-4 h-4 text-primary-900 shrink-0" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('catalogSearchPlaceholder')}
              className="w-full bg-transparent text-sm text-[#0F172A] placeholder:text-[#526174] focus:outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear filter search"
                className="p-1 text-[#526174] hover:text-[#0F172A]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Category & Type Filter Controls */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 pb-1">
          <button
            type="button"
            onClick={() => onChangeCategory('all')}
            className={`px-3.5 min-h-[40px] rounded-xl text-xs font-bold border whitespace-nowrap shrink-0 transition-colors ${
              !initialCategoryId || initialCategoryId === 'all'
                ? 'bg-primary-900 text-white border-primary-900'
                : 'bg-white text-[#334155] border-line hover:border-primary-900/60'
            }`}
          >
            {t('catalogAllCategories')}
          </button>
          {CATEGORIES.map((cat) => {
            const active = initialCategoryId === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onChangeCategory(cat.id)}
                className={`px-3.5 min-h-[40px] rounded-xl text-xs font-bold border whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-primary-900 text-white border-primary-900'
                    : 'bg-white text-[#334155] border-line hover:border-primary-900/60'
                }`}
              >
                {cat.shortLabel}
              </button>
            );
          })}
        </div>

        <div className="inline-flex items-center p-1 rounded-xl bg-surface border border-line gap-1">
          {(
            [
              ['all', 'All'],
              ['otc', 'OTC Only'],
              ['rx', 'Rx Required'],
              ['in_stock', 'In Stock'],
            ] as [TypeFilter, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTypeFilter(id)}
              className={`px-3 min-h-[36px] rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                typeFilter === id
                  ? 'bg-white text-primary-900 shadow-xs border border-line'
                  : 'text-[#334155] hover:text-[#0F172A]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-line bg-[#F8FAFC] py-14 px-6 text-center space-y-3">
          <AlertTriangle className="w-8 h-8 text-amber-700 mx-auto" />
          <p className="text-base font-bold text-[#0F172A]">No matching medicines found</p>
          <p className="text-sm text-[#526174] max-w-md mx-auto">
            Check the spelling of the brand or generic salt, reset filters, or ask our licensed pharmacist for equivalent alternatives.
          </p>
          <div className="flex flex-wrap justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setTypeFilter('all');
                onChangeCategory('all');
              }}
              className="px-4 min-h-[44px] rounded-xl bg-primary-900 text-white text-sm font-bold hover:bg-primary-950"
            >
              Reset Filters
            </button>
            <button
              type="button"
              onClick={onAskPharmacist}
              className="px-4 min-h-[44px] rounded-xl bg-white border border-line text-sm font-bold text-primary-900 hover:bg-primary-50"
            >
              Ask Pharmacist
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((med) => (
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
                  <h2 className="text-[15px] font-bold text-[#0F172A] group-hover:text-primary-900 transition-colors leading-snug">
                    {med.name}
                  </h2>
                  <p className="text-xs font-medium text-[#334155] truncate">
                    Salt: {med.genericName}
                  </p>
                  <p className="text-xs text-[#526174]">
                    {med.dosageForm} · {med.packSize}
                  </p>
                  <div className="pt-0.5">
                    <StockStatusLine status={med.stockStatus} count={med.stockCount} compact />
                  </div>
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
                    Restock info
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onAddToCart(med)}
                    className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-xl bg-[#0E5A31] hover:bg-[#0A4726] text-white text-xs font-bold transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {t('catalogAddToCart')}
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      <PharmacistDisclaimerBanner />
    </div>
  );
}
