import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  Box,
  Calculator,
  Calendar,
  Check,
  FlaskConical,
  MessageSquareHeart,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  ThermometerSnowflake,
  UploadCloud,
} from 'lucide-react';
import { useState } from 'react';
import { CATEGORIES, formatINR } from '../data/pharmacyData';
import type { Medicine } from '../types/pharmacy';
import { DosageCalculatorModal } from './DosageCalculatorModal';
import { MedicineIllustration } from './MedicineIllustration';
import { PharmacistDisclaimerBanner, RxWarningTag, StockStatusLine } from './StatusTags';

interface MedicineDetailViewProps {
  medicine: Medicine;
  onBack: () => void;
  onAddToCart: (medicine: Medicine, qty: number) => void;
  onAskPharmacist: (medicine: Medicine) => void;
  onUploadRx: (medicine: Medicine) => void;
  onAddRefillReminder: (medicine: Medicine) => void;
}

type InfoTab = 'dosage' | 'overview' | 'safety';

export function MedicineDetailView({
  medicine,
  onBack,
  onAddToCart,
  onAskPharmacist,
  onUploadRx,
  onAddRefillReminder,
}: MedicineDetailViewProps) {
  const [qty, setQty] = useState(1);
  const [infoTab, setInfoTab] = useState<InfoTab>('dosage');
  const [notifyRequested, setNotifyRequested] = useState(false);
  const [calcOpen, setCalcOpen] = useState(false);

  const category = CATEGORIES.find((c) => c.id === medicine.categoryId);
  const maxQty = Math.max(1, Math.min(medicine.stockCount || 1, 10));
  const discountPct =
    medicine.mrp > medicine.price
      ? Math.round(((medicine.mrp - medicine.price) / medicine.mrp) * 100)
      : 0;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-4 sm:pt-7 pb-10 space-y-6 animate-fade-in">
      <button
        type="button"
        onClick={onBack}
        className="hidden lg:inline-flex items-center gap-2 text-sm font-bold text-primary-900 hover:underline min-h-[40px]"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to medicine search
      </button>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 lg:gap-8 items-start">
        <div className="md:col-span-5 flex flex-col items-center justify-center rounded-2xl border border-line bg-surface p-8 sm:p-10 gap-4">
          <MedicineIllustration
            form={medicine.dosageForm}
            color={medicine.packColor}
            accent={medicine.packAccent}
            label={medicine.strength}
            size="lg"
          />
          <div className="text-center space-y-0.5">
            <p className="font-mono text-xs text-[#334155] tabular-nums">
              Batch {medicine.batchCode} · Exp {medicine.expiryDate}
            </p>
            <p className="text-xs text-[#526174]">{medicine.manufacturer}</p>
          </div>
        </div>

        <div className="md:col-span-7 space-y-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#526174]">
              <span>{category?.label || 'Pharmacy'}</span>
              <span aria-hidden="true">·</span>
              <span>{medicine.dosageForm}</span>
              {medicine.prescriptionRequired ? (
                <RxWarningTag label="Rx Required" />
              ) : (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-bold text-[#0E5A31]">OTC Medicine</span>
                </>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A] leading-tight">
              {medicine.name}
            </h1>

            {/* Generic / Brand Salt Composition Box */}
            <div className="rounded-xl bg-primary-50 border border-primary-900/20 px-3.5 py-2.5 flex items-start gap-2.5 text-xs sm:text-sm">
              <FlaskConical className="w-4 h-4 text-primary-900 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-primary-900">Generic Salt Composition: </span>
                <span className="font-medium text-[#0F172A]">{medicine.genericName}</span>
                <p className="text-[11px] text-[#526174] mt-0.5">
                  Brand / Marketed by {medicine.manufacturer}
                </p>
              </div>
            </div>
          </div>

          {/* Core Specs Grid: Dosage Form, Pack Size, Stock Status */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-2xl border border-line bg-white p-4">
            <div className="space-y-1">
              <p className="text-xs text-[#526174] flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-primary-900" />
                Dosage Form
              </p>
              <p className="text-sm font-bold text-[#0F172A]">
                {medicine.dosageForm} · {medicine.strength}
              </p>
            </div>
            <div className="space-y-1 sm:border-l sm:border-[#E2E8F0] sm:pl-4">
              <p className="text-xs text-[#526174] flex items-center gap-1.5">
                <Box className="w-3.5 h-3.5 text-primary-900" />
                Pack Size
              </p>
              <p className="text-sm font-bold text-[#0F172A]">{medicine.packSize}</p>
            </div>
            <div className="space-y-1 sm:border-l sm:border-[#E2E8F0] sm:pl-4">
              <p className="text-xs text-[#526174] flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-primary-900" />
                Stock Status
              </p>
              <StockStatusLine status={medicine.stockStatus} count={medicine.stockCount} />
            </div>
          </div>

          {/* Pricing + Primary Pharmacy Green Confirmed Action */}
          <div className="rounded-2xl border border-line bg-surface p-4 sm:p-5 space-y-4">
            <div className="flex items-baseline justify-between gap-4 flex-wrap">
              <div className="flex items-baseline gap-2.5">
                <span className="font-mono text-2xl sm:text-3xl font-bold text-[#0F172A] tabular-nums">
                  {formatINR(medicine.price)}
                </span>
                {medicine.mrp > medicine.price && (
                  <span className="font-mono text-sm text-[#526174] line-through tabular-nums">
                    MRP {formatINR(medicine.mrp)}
                  </span>
                )}
                {discountPct > 0 && (
                  <span className="text-xs font-bold text-[#0E5A31] tabular-nums">
                    Save {discountPct}%
                  </span>
                )}
              </div>
              <span className="text-xs text-[#526174]">Incl. all taxes (GST)</span>
            </div>

            {medicine.stockStatus === 'out_of_stock' ? (
              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={() => setNotifyRequested(true)}
                  disabled={notifyRequested}
                  className={`flex-1 min-h-[48px] px-4 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
                    notifyRequested
                      ? 'bg-[#E7F4EC] text-[#0A4726] border border-[#157A42]/35'
                      : 'bg-primary-900 hover:bg-primary-950 text-white'
                  }`}
                >
                  {notifyRequested ? (
                    <>
                      <Check className="w-4 h-4" />
                      Restock Alert Enabled
                    </>
                  ) : (
                    <>
                      <Bell className="w-4 h-4" />
                      Notify When Back in Stock
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onAskPharmacist(medicine)}
                  className="min-h-[48px] px-4 rounded-xl bg-white border border-line text-sm font-bold text-primary-900 hover:bg-primary-50 flex items-center justify-center gap-2"
                >
                  <MessageSquareHeart className="w-4 h-4" />
                  Ask Salt Alternative
                </button>
                <button
                  type="button"
                  onClick={() => setCalcOpen(true)}
                  className="min-h-[48px] px-4 rounded-xl bg-white border border-primary-900/30 text-sm font-bold text-primary-900 hover:bg-primary-100 flex items-center justify-center gap-2 transition-colors"
                >
                  <Calculator className="w-4 h-4" />
                  Dosage Calculator
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="inline-flex items-center rounded-xl border border-line bg-white h-12">
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                      className="w-11 h-full flex items-center justify-center text-[#334155] hover:text-[#0F172A]"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-9 text-center font-mono text-sm font-bold tabular-nums">
                      {qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
                      aria-label="Increase quantity"
                      className="w-11 h-full flex items-center justify-center text-[#334155] hover:text-[#0F172A]"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onAddToCart(medicine, qty)}
                    className="flex-1 min-h-[48px] px-5 rounded-xl bg-[#0E5A31] hover:bg-[#0A4726] text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors active:scale-[0.99]"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    Add to Cart ·{' '}
                    <span className="font-mono tabular-nums">{formatINR(medicine.price * qty)}</span>
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  {medicine.prescriptionRequired && (
                    <button
                      type="button"
                      onClick={() => onUploadRx(medicine)}
                      className="inline-flex items-center gap-2 px-3.5 min-h-[40px] rounded-xl bg-amber-100 border border-amber-400 text-amber-950 text-xs font-bold hover:bg-amber-200 transition-colors"
                    >
                      <UploadCloud className="w-4 h-4 text-amber-800" />
                      Upload Prescription
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onAddRefillReminder(medicine)}
                    className="inline-flex items-center gap-2 px-3.5 min-h-[40px] rounded-xl bg-white border border-line text-[#0F172A] text-xs font-bold hover:bg-primary-50 transition-colors"
                  >
                    <Bell className="w-4 h-4 text-primary-900" />
                    Track Refill
                  </button>
                  <button
                    type="button"
                    onClick={() => setCalcOpen(true)}
                    className="inline-flex items-center gap-2 px-3.5 min-h-[40px] rounded-xl bg-primary-100 border border-primary-900/25 text-primary-900 text-xs font-bold hover:bg-primary-100 transition-colors"
                  >
                    <Calculator className="w-4 h-4" />
                    Dosage Calculator
                  </button>
                  <button
                    type="button"
                    onClick={() => onAskPharmacist(medicine)}
                    className="inline-flex items-center gap-2 px-3.5 min-h-[40px] rounded-xl bg-white border border-line text-[#0F172A] text-xs font-bold hover:bg-primary-50 transition-colors"
                  >
                    <MessageSquareHeart className="w-4 h-4 text-primary-900" />
                    Ask Pharmacist
                  </button>
                </div>
              </div>
            )}
          </div>

          {medicine.warnings.length > 0 && (
            <div className="rounded-2xl bg-amber-50 border border-amber-300 p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-950">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                Amber Safety & Rx Warnings
              </div>
              <ul className="space-y-1.5 text-xs sm:text-[13px] text-amber-950 leading-relaxed pl-6 list-disc">
                {medicine.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* Tabbed Dosage Notes & Clinical Details */}
      <section className="rounded-2xl border border-line bg-white overflow-hidden">
        <div className="flex items-center border-b border-line px-2 sm:px-4 bg-surface overflow-x-auto no-scrollbar">
          {(
            [
              ['dosage', 'Dosage Notes & Storage'],
              ['overview', 'Uses & Overview'],
              ['safety', 'Side Effects & Batch'],
            ] as [InfoTab, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setInfoTab(id)}
              className={`relative px-4 py-3.5 min-h-[48px] text-sm font-bold whitespace-nowrap shrink-0 transition-colors ${
                infoTab === id ? 'text-primary-900' : 'text-[#526174] hover:text-[#0F172A]'
              }`}
            >
              {label}
              {infoTab === id && (
                <span className="absolute bottom-0 left-4 right-4 h-0.5 bg-primary-900 rounded-full" />
              )}
            </button>
          ))}
        </div>

        <div className="p-5 sm:p-6 space-y-4">
          {infoTab === 'dosage' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h2 className="text-sm font-bold text-[#0F172A]">Dosage Notes</h2>
                  <button
                    type="button"
                    onClick={() => setCalcOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-xl bg-primary-100 border border-primary-900/25 text-primary-900 text-xs font-bold hover:bg-primary-100 transition-colors"
                  >
                    <Calculator className="w-3.5 h-3.5" />
                    Open Dosage Calculator
                  </button>
                </div>
                <p className="text-sm text-[#334155] leading-relaxed">{medicine.dosageGuidance}</p>
              </div>
              <div className="rounded-xl bg-surface border border-line p-4 space-y-2">
                <h2 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
                  <ThermometerSnowflake className="w-4 h-4 text-primary-900" />
                  Storage Guidance
                </h2>
                <p className="text-sm text-[#334155] leading-relaxed">{medicine.storage}</p>
              </div>
            </div>
          )}

          {infoTab === 'overview' && (
            <>
              <p className="text-sm sm:text-[15px] text-[#0F172A] leading-relaxed max-w-3xl">
                {medicine.summary}
              </p>
              <div className="space-y-2 pt-1">
                <h2 className="text-sm font-bold text-[#0F172A]">Common Uses</h2>
                <ul className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-sm text-[#334155]">
                  {medicine.uses.map((u) => (
                    <li
                      key={u}
                      className="rounded-xl bg-primary-50 px-3.5 py-2.5 flex items-center gap-2"
                    >
                      <Check className="w-4 h-4 text-[#157A42] shrink-0" />
                      <span>{u}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}

          {infoTab === 'safety' && (
            <div className="space-y-4">
              <div>
                <h2 className="text-sm font-bold text-[#0F172A] mb-2">Possible Side Effects</h2>
                <ul className="list-disc pl-5 space-y-1 text-sm text-[#334155]">
                  {medicine.sideEffects.map((se) => (
                    <li key={se}>{se}</li>
                  ))}
                </ul>
              </div>
              <div className="pt-3 border-t border-[#E2E8F0] grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <p className="text-[#526174]">Manufacturer</p>
                  <p className="font-bold text-[#0F172A] mt-0.5">{medicine.manufacturer}</p>
                </div>
                <div>
                  <p className="text-[#526174]">Dosage Form</p>
                  <p className="font-bold text-[#0F172A] mt-0.5">{medicine.dosageForm}</p>
                </div>
                <div>
                  <p className="text-[#526174]">Batch Code</p>
                  <p className="font-mono font-bold text-[#0F172A] mt-0.5 tabular-nums">
                    {medicine.batchCode}
                  </p>
                </div>
                <div>
                  <p className="text-[#526174]">Expiry Date</p>
                  <p className="font-mono font-bold text-[#0F172A] mt-0.5 tabular-nums">
                    {medicine.expiryDate}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      <PharmacistDisclaimerBanner />

      <DosageCalculatorModal
        open={calcOpen}
        onClose={() => setCalcOpen(false)}
        medicine={medicine}
        onAskPharmacist={onAskPharmacist}
      />
    </div>
  );
}
