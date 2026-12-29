import {
  AlertTriangle,
  Calculator,
  Droplets,
  Info,
  MessageSquareHeart,
  ShieldAlert,
  Tablets,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { Medicine } from '../types/pharmacy';

interface DosageCalculatorModalProps {
  open: boolean;
  onClose: () => void;
  medicine: Medicine;
  onAskPharmacist: (medicine: Medicine) => void;
}

type CalcMode = 'tablet' | 'liquid';
type LiquidTool = 'syringe' | 'dropper';
type LiquidInputMode = 'by_dose' | 'by_volume';

interface ParsedStrength {
  value: number;
  unit: string;
}

interface SplitSafetyCheck {
  level: 'ok' | 'caution' | 'do_not_split';
  title: string;
  detail: string;
}

function parseStrength(strengthStr: string): ParsedStrength | null {
  const cleaned = strengthStr.replace(/,/g, '').trim();
  const match = cleaned.match(/^(\d+(?:\.\d+)?)\s*(mg|mcg|g|iu|ml|%)/i);
  if (!match) return null;
  const value = Number.parseFloat(match[1]);
  if (!Number.isFinite(value) || value <= 0) return null;
  return { value, unit: match[2].toUpperCase() === 'IU' ? 'IU' : match[2].toLowerCase() };
}

function detectSplitSafety(medicine: Medicine): SplitSafetyCheck {
  const haystack = [
    medicine.name,
    medicine.genericName,
    medicine.dosageForm,
    medicine.dosageGuidance,
    ...medicine.warnings,
  ].join(' ');

  if (medicine.dosageForm === 'Capsules') {
    return {
      level: 'do_not_split',
      title: 'Capsule — Do Not Split',
      detail:
        'Capsules cannot be halved evenly. Ask your doctor or pharmacist for a lower strength or whether the capsule contents may be mixed with food.',
    };
  }

  if (
    /\b(sr|er|xr|cr|mr|pr|dr|ec|xl)\b|sustained[- ]release|extended[- ]release|controlled[- ]release|delayed[- ]release|enteric[- ]coated|modified[- ]release|do not crush|do not split|swallow whole/i.test(
      haystack,
    )
  ) {
    return {
      level: 'do_not_split',
      title: 'Do Not Split or Crush — Swallow Whole',
      detail:
        'This medicine appears to have a special release or protective coating. Splitting or crushing it can release too much medicine at once or irritate your stomach.',
    };
  }

  if (/chewable/i.test(haystack)) {
    return {
      level: 'caution',
      title: 'Chewable Tablet — Check Score Line',
      detail:
        'Chewable tablets are designed to be chewed whole. Only split if your tablet has a clear manufacturer score line and your pharmacist confirms it.',
    };
  }

  if (medicine.dosageForm !== 'Tablets') {
    return {
      level: 'caution',
      title: `Current form is ${medicine.dosageForm}`,
      detail:
        'You can still preview split-tablet math here for comparison. Switch to Liquid / Dropper mode if measuring syrups or drops.',
    };
  }

  return {
    level: 'ok',
    title: 'Check for a physical score line first',
    detail:
      'Only split plain immediate-release tablets that have a center groove (score line). Use a clean pill splitter for even halves.',
  };
}

function formatFractionLabel(qty: number): string {
  const whole = Math.floor(qty + 1e-6);
  const frac = qty - whole;
  const roundedFrac = Math.round(frac * 4) / 4;
  const isCloseToQuarter = Math.abs(frac - roundedFrac) < 0.03;

  if (isCloseToQuarter) {
    if (roundedFrac === 0) return `${whole} ${whole === 1 ? 'tablet' : 'tablets'}`;
    if (roundedFrac === 1) return `${whole + 1} ${whole + 1 === 1 ? 'tablet' : 'tablets'}`;
    const fracChar = roundedFrac === 0.25 ? '¼' : roundedFrac === 0.5 ? '½' : '¾';
    return whole === 0 ? `${fracChar} tablet` : `${whole}${fracChar} tablets`;
  }

  return `${qty.toFixed(2).replace(/\.?0+$/, '')} tablets`;
}

function formatNumber(n: number, maxDecimals = 2): string {
  if (!Number.isFinite(n)) return '0';
  return n.toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  });
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function buildSectorPath(cx: number, cy: number, r: number, fraction: number): string {
  const clamped = Math.max(0, Math.min(1, fraction));
  if (clamped <= 0) return '';
  if (clamped >= 0.9999) {
    return `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx} ${cy + r} A ${r} ${r} 0 1 1 ${cx} ${cy - r} Z`;
  }
  const endAngle = clamped * 360;
  const start = polarToCartesian(cx, cy, r, 0);
  const end = polarToCartesian(cx, cy, r, endAngle);
  const largeArc = endAngle > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 1 ${end.x} ${end.y} Z`;
}

function SingleTabletGraphic({
  fillFraction,
  index,
  danger,
}: {
  fillFraction: number;
  index: number;
  danger: boolean;
}) {
  const activeColor = danger ? '#B45309' : 'var(--color-primary-900)';
  const activeStroke = danger ? '#92400E' : 'var(--color-primary-800)';
  const r = 34;
  const cx = 44;
  const cy = 44;
  const clamped = Math.max(0, Math.min(1, fillFraction));

  return (
    <div className="flex flex-col items-center gap-1">
      <svg
        width="88"
        height="88"
        viewBox="0 0 88 88"
        role="img"
        aria-label={`Tablet ${index + 1}: ${Math.round(clamped * 100)} percent selected`}
        className="shrink-0"
      >
        {/* Outer bevel / unused portion */}
        <circle cx={cx} cy={cy} r={r + 3} fill="#E2E8F0" />
        <circle cx={cx} cy={cy} r={r} fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.5" />

        {/* Active dose wedge */}
        {clamped > 0 && (
          <path
            d={buildSectorPath(cx, cy, r, clamped)}
            fill={activeColor}
            fillOpacity={danger ? 0.25 : 0.88}
            stroke={activeStroke}
            strokeWidth="1.5"
          />
        )}

        {/* Quarter score lines */}
        <line
          x1={cx}
          y1={cy - r}
          x2={cx}
          y2={cy + r}
          stroke={clamped > 0 && !danger ? '#FFFFFF' : '#94A3B8'}
          strokeWidth="1.5"
          strokeDasharray="3 3"
          opacity={0.75}
        />
        <line
          x1={cx - r}
          y1={cy}
          x2={cx + r}
          y2={cy}
          stroke={clamped > 0 && !danger ? '#FFFFFF' : '#94A3B8'}
          strokeWidth="1.5"
          strokeDasharray="3 3"
          opacity={0.75}
        />
        {/* Outer crisp ring */}
        <circle cx={cx} cy={cy} r={r} fill="none" stroke={danger ? '#B45309' : '#64748B'} strokeWidth="1.2" opacity={0.4} />
      </svg>
      <span className="font-mono text-[11px] font-bold text-[#334155] tabular-nums">
        {clamped >= 0.99
          ? '1 full'
          : clamped === 0.75
            ? '¾'
            : clamped === 0.5
              ? '½'
              : clamped === 0.25
                ? '¼'
                : `${Math.round(clamped * 100)}%`}
      </span>
    </div>
  );
}

function OralSyringeGraphic({ volumeMl }: { volumeMl: number }) {
  const safeVol = Math.max(0, volumeMl);
  const maxScale = safeVol <= 5 ? 5 : safeVol <= 10 ? 10 : safeVol <= 15 ? 15 : 20;
  const displayVol = Math.min(safeVol, maxScale);
  const fillPct = maxScale > 0 ? displayVol / maxScale : 0;

  const barrelX = 68;
  const barrelW = 240;
  const barrelY = 44;
  const barrelH = 52;
  const fillW = barrelW * fillPct;
  const tipStart = barrelX + barrelW;
  const majorStep = maxScale === 5 ? 1 : maxScale === 10 ? 2 : maxScale === 15 ? 3 : 5;
  const minorDiv = maxScale === 5 ? 5 : maxScale === 10 ? 2 : 1;
  const totalTicks = maxScale * minorDiv;

  const meniscusX = barrelX + fillW;

  return (
    <div className="space-y-2">
      <div className="overflow-x-auto pb-1">
        <svg
          viewBox="0 0 380 128"
          className="w-full min-w-[300px] max-w-[520px] mx-auto block"
          role="img"
          aria-label={`Calibrated oral syringe filled to ${formatNumber(safeVol, 2)} mL out of ${maxScale} mL`}
        >
          {/* Floating badge pointing to meniscus */}
          <g transform={`translate(${Math.max(46, Math.min(314, meniscusX))}, 18)`}>
            <rect x="-36" y="-13" width="72" height="22" rx="6" fill="var(--color-primary-900)" />
            <text
              x="0"
              y="2"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="11"
              fontWeight="700"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            >
              {formatNumber(safeVol, 2)} mL
            </text>
            <polygon points="-5,9 5,9 0,15" fill="var(--color-primary-900)" />
          </g>

          {/* Plunger thumb flange & rod (behind stopper, extending left) */}
          <rect
            x={Math.max(4, barrelX - 38)}
            y={barrelY + 12}
            width={Math.max(8, fillW + 24)}
            height={barrelH - 24}
            rx="3"
            fill="#CBD5E1"
          />
          <rect
            x={Math.max(2, barrelX - 42)}
            y={barrelY + 2}
            width="8"
            height={barrelH - 4}
            rx="3"
            fill="#64748B"
          />

          {/* Syringe barrel flange */}
          <rect x={barrelX - 8} y={barrelY - 12} width="8" height={barrelH + 24} rx="3" fill="#94A3B8" />

          {/* Clear syringe barrel background */}
          <rect
            x={barrelX}
            y={barrelY}
            width={barrelW}
            height={barrelH}
            rx="4"
            fill="#F8FAFC"
            stroke="#64748B"
            strokeWidth="2"
          />

          {/* Measured liquid fill (from tip backwards or 0-mark forward) */}
          {fillW > 0 && (
            <rect
              x={barrelX}
              y={barrelY + 2}
              width={Math.max(0, fillW)}
              height={barrelH - 4}
              fill="#0E5A31"
              fillOpacity="0.24"
            />
          )}

          {/* Rubber plunger stopper aligned to exact fill mark */}
          <rect
            x={Math.max(barrelX, meniscusX - 8)}
            y={barrelY + 3}
            width="8"
            height={barrelH - 6}
            rx="2"
            fill="var(--color-primary-900)"
          />

          {/* Tip nozzle */}
          <rect
            x={tipStart}
            y={barrelY + 15}
            width="28"
            height={barrelH - 30}
            rx="3"
            fill="#E2E8F0"
            stroke="#64748B"
            strokeWidth="1.5"
          />
          <rect
            x={tipStart + 28}
            y={barrelY + 20}
            width="12"
            height={barrelH - 40}
            rx="2"
            fill="#CBD5E1"
          />

          {/* Graduated scale ticks */}
          {Array.from({ length: totalTicks + 1 }).map((_, idx) => {
            const val = idx / minorDiv;
            const x = barrelX + (val / maxScale) * barrelW;
            const isMajor = Math.abs(val % majorStep) < 1e-6 || idx === 0 || idx === totalTicks;
            const tickH = isMajor ? 14 : 7;
            return (
              <g key={idx}>
                <line
                  x1={x}
                  y1={barrelY + barrelH}
                  x2={x}
                  y2={barrelY + barrelH - tickH}
                  stroke={isMajor ? '#0F172A' : '#64748B'}
                  strokeWidth={isMajor ? 1.8 : 1}
                />
                {isMajor && (
                  <text
                    x={x}
                    y={barrelY + barrelH + 17}
                    textAnchor="middle"
                    fill="#0F172A"
                    fontSize="11"
                    fontWeight="700"
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  >
                    {formatNumber(val, 0)}
                  </text>
                )}
              </g>
            );
          })}

          <text
            x={tipStart + 18}
            y={barrelY + barrelH + 17}
            textAnchor="start"
            fill="#526174"
            fontSize="10"
            fontWeight="700"
          >
            mL
          </text>
        </svg>
      </div>
      <p className="text-center text-xs text-[#526174]">
        Showing scale <span className="font-mono font-bold text-[#0F172A]">0–{maxScale} mL</span> ·
        Align the dark plunger ring right on the{' '}
        <span className="font-mono font-bold text-primary-900">{formatNumber(safeVol, 2)} mL</span>{' '}
        mark.
      </p>
    </div>
  );
}

function DropperGraphic({ drops, dropsPerMl }: { drops: number; dropsPerMl: number }) {
  const roundedDrops = Math.max(0, Math.round(drops));
  const maxVisualDrops = 24;
  const shown = Math.min(roundedDrops, maxVisualDrops);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-center gap-2 min-h-[56px] px-2">
        {roundedDrops === 0 ? (
          <p className="text-xs text-[#526174]">Enter a dose above to preview drops.</p>
        ) : (
          Array.from({ length: shown }).map((_, i) => (
            <svg
              key={i}
              width="22"
              height="28"
              viewBox="0 0 24 30"
              aria-hidden="true"
              className="shrink-0"
            >
              <path
                d="M12 2 C12 2 3 13 3 19.5 C3 24.5 7 28 12 28 C17 28 21 24.5 21 19.5 C21 13 12 2 12 2 Z"
                fill="var(--color-primary-900)"
                fillOpacity="0.9"
              />
              <ellipse cx="8.5" cy="18.5" rx="2" ry="3.5" fill="#FFFFFF" fillOpacity="0.4" />
            </svg>
          ))
        )}
      </div>
      {roundedDrops > maxVisualDrops && (
        <p className="text-center text-xs font-bold text-primary-900 tabular-nums">
          +{roundedDrops - maxVisualDrops} more drops ({roundedDrops} total drops)
        </p>
      )}
      <p className="text-center text-xs text-[#526174] tabular-nums">
        Estimated at <span className="font-mono font-bold text-[#0F172A]">{dropsPerMl} drops = 1 mL</span>.
        Always check the calibrated dropper supplied with your bottle.
      </p>
    </div>
  );
}

const SPLIT_PRESETS = [
  { label: '¼', value: 0.25 },
  { label: '½', value: 0.5 },
  { label: '¾', value: 0.75 },
  { label: '1', value: 1 },
  { label: '1½', value: 1.5 },
  { label: '2', value: 2 },
];

export function DosageCalculatorModal({
  open,
  onClose,
  medicine,
  onAskPharmacist,
}: DosageCalculatorModalProps) {
  const parsedStrength = useMemo(() => parseStrength(medicine.strength), [medicine.strength]);
  const splitSafety = useMemo(() => detectSplitSafety(medicine), [medicine]);
  const isLiquidForm =
    medicine.dosageForm === 'Syrup' ||
    medicine.dosageForm === 'Eye Drops' ||
    medicine.dosageForm === 'Spray';

  const [mode, setMode] = useState<CalcMode>(isLiquidForm ? 'liquid' : 'tablet');
  // Tablet state
  const [tabletStrength, setTabletStrength] = useState<string>(
    parsedStrength && parsedStrength.unit !== '%' && parsedStrength.unit !== 'ml'
      ? String(parsedStrength.value)
      : '500',
  );
  const [strengthUnit, setStrengthUnit] = useState<string>(
    parsedStrength && parsedStrength.unit !== '%' && parsedStrength.unit !== 'ml'
      ? parsedStrength.unit
      : 'mg',
  );
  const [tabletCount, setTabletCount] = useState<string>('0.5');
  const [dosesPerDay, setDosesPerDay] = useState<number>(2);

  // Liquid / Dropper state
  const [liquidTool, setLiquidTool] = useState<LiquidTool>(
    medicine.dosageForm === 'Eye Drops' ? 'dropper' : 'syringe',
  );
  const [liquidInputMode, setLiquidInputMode] = useState<LiquidInputMode>(
    medicine.dosageForm === 'Eye Drops' ? 'by_volume' : 'by_dose',
  );
  const [concMg, setConcMg] = useState<string>('100');
  const [concMl, setConcMl] = useState<string>('5');
  const [targetMg, setTargetMg] = useState<string>('100');
  const [targetVolumeMl, setTargetVolumeMl] = useState<string>(
    medicine.dosageForm === 'Eye Drops' ? '0.1' : '5',
  );
  const [dropsPerMl, setDropsPerMl] = useState<number>(20);

  useEffect(() => {
    if (!open) return;
    const defaultLiquid =
      medicine.dosageForm === 'Syrup' ||
      medicine.dosageForm === 'Eye Drops' ||
      medicine.dosageForm === 'Spray';
    setMode(defaultLiquid ? 'liquid' : 'tablet');
    setLiquidTool(medicine.dosageForm === 'Eye Drops' ? 'dropper' : 'syringe');
    setLiquidInputMode(medicine.dosageForm === 'Eye Drops' ? 'by_volume' : 'by_dose');
    setTabletCount('0.5');
    setDosesPerDay(2);
    if (parsedStrength && parsedStrength.unit !== '%' && parsedStrength.unit !== 'ml') {
      setTabletStrength(String(parsedStrength.value));
      setStrengthUnit(parsedStrength.unit);
    } else {
      setTabletStrength('500');
      setStrengthUnit('mg');
    }
    setConcMg('100');
    setConcMl('5');
    setTargetMg('100');
    setTargetVolumeMl(medicine.dosageForm === 'Eye Drops' ? '0.1' : '5');
    setDropsPerMl(20);
  }, [open, medicine.id, medicine.dosageForm, parsedStrength]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  // Derived tablet metrics
  const numericTabletStrength = Math.max(0, Number.parseFloat(tabletStrength) || 0);
  const numericTabletCount = Math.max(0, Math.min(4, Number.parseFloat(tabletCount) || 0));
  const calculatedTabletDose = numericTabletStrength * numericTabletCount;
  const isCleanQuarter =
    Math.abs(numericTabletCount * 4 - Math.round(numericTabletCount * 4)) < 0.03;
  const fractionalRemainder =
    numericTabletCount - Math.floor(numericTabletCount) > 0.01
      ? 1 - (numericTabletCount - Math.floor(numericTabletCount))
      : 0;
  const wholeTabsVisual = Math.ceil(numericTabletCount);
  const daysSupply =
    numericTabletCount > 0 && dosesPerDay > 0
      ? medicine.unitsPerPack / (numericTabletCount * dosesPerDay)
      : 0;

  // Derived liquid metrics
  const numericConcMg = Math.max(0, Number.parseFloat(concMg) || 0);
  const numericConcMl = Math.max(0.01, Number.parseFloat(concMl) || 5);
  const mgPerMl = numericConcMg / numericConcMl;

  const computedMl =
    liquidInputMode === 'by_dose'
      ? mgPerMl > 0
        ? Math.max(0, Number.parseFloat(targetMg) || 0) / mgPerMl
        : 0
      : Math.max(0, Number.parseFloat(targetVolumeMl) || 0);

  const computedMg =
    liquidInputMode === 'by_dose'
      ? Math.max(0, Number.parseFloat(targetMg) || 0)
      : computedMl * mgPerMl;

  const computedDrops = computedMl * dropsPerMl;

  const handleTabletDoseInput = (raw: string) => {
    const val = Number.parseFloat(raw);
    if (!Number.isFinite(val) || val < 0 || numericTabletStrength <= 0) {
      setTabletCount('0');
      return;
    }
    const tabs = Math.min(4, val / numericTabletStrength);
    setTabletCount(tabs.toFixed(2).replace(/\.?0+$/, ''));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0F172A]/60 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dosage-calc-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-xl max-h-[92vh] bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-line flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-line flex items-start justify-between gap-3 bg-surface">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-primary-900 text-white flex items-center justify-center shrink-0">
              <Calculator className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 id="dosage-calc-title" className="text-base sm:text-lg font-bold text-[#0F172A]">
                Visual Dosage Calculator
              </h2>
              <p className="text-xs text-[#526174] truncate">
                {medicine.name} · {medicine.dosageForm} ({medicine.strength})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dosage calculator"
            className="w-10 h-10 rounded-xl bg-white border border-line text-[#334155] hover:text-[#0F172A] hover:bg-primary-50 flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {/* Primary Mode Segmented Switch */}
          <div
            className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-primary-100 border border-primary-900/15"
            role="tablist"
            aria-label="Calculator mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'tablet'}
              onClick={() => setMode('tablet')}
              className={`min-h-[44px] px-3 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
                mode === 'tablet'
                  ? 'bg-primary-900 text-white shadow-sm'
                  : 'text-primary-900 hover:bg-white/70'
              }`}
            >
              <Tablets className="w-4 h-4 shrink-0" />
              Split Tablet
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'liquid'}
              onClick={() => setMode('liquid')}
              className={`min-h-[44px] px-3 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
                mode === 'liquid'
                  ? 'bg-primary-900 text-white shadow-sm'
                  : 'text-primary-900 hover:bg-white/70'
              }`}
            >
              <Droplets className="w-4 h-4 shrink-0" />
              Liquid / Dropper
            </button>
          </div>

          {mode === 'tablet' ? (
            <div className="space-y-4">
              {/* Split Safety Warning */}
              <div
                className={`rounded-xl border p-3.5 flex items-start gap-2.5 text-xs ${
                  splitSafety.level === 'do_not_split'
                    ? 'bg-red-50 border-red-300 text-red-950'
                    : splitSafety.level === 'caution'
                      ? 'bg-amber-50 border-amber-300 text-amber-950'
                      : 'bg-[#E7F4EC] border-[#157A42]/30 text-[#0A4726]'
                }`}
              >
                {splitSafety.level === 'do_not_split' ? (
                  <ShieldAlert className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                ) : splitSafety.level === 'caution' ? (
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                ) : (
                  <Info className="w-4 h-4 text-[#0E5A31] shrink-0 mt-0.5" />
                )}
                <div className="space-y-0.5">
                  <p className="font-bold">{splitSafety.title}</p>
                  <p className="leading-relaxed">{splitSafety.detail}</p>
                </div>
              </div>

              {/* Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1.5 block">
                  <span className="text-xs font-bold text-[#334155]">
                    Tablet Strength ({strengthUnit})
                  </span>
                  <div className="flex items-center rounded-xl border border-line bg-white overflow-hidden focus-within:ring-2 focus-within:ring-primary-900/30 focus-within:border-primary-900">
                    <input
                      type="number"
                      min="1"
                      step="any"
                      value={tabletStrength}
                      onChange={(e) => setTabletStrength(e.target.value)}
                      className="w-full min-h-[44px] px-3 font-mono text-sm font-bold text-[#0F172A] focus:outline-none tabular-nums"
                    />
                    <span className="px-3 text-xs font-bold text-[#526174] bg-surface self-stretch flex items-center border-l border-line">
                      {strengthUnit}
                    </span>
                  </div>
                </label>

                <label className="space-y-1.5 block">
                  <span className="text-xs font-bold text-[#334155]">
                    Prescribed Dose ({strengthUnit})
                  </span>
                  <div className="flex items-center rounded-xl border border-line bg-white overflow-hidden focus-within:ring-2 focus-within:ring-primary-900/30 focus-within:border-primary-900">
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={calculatedTabletDose ? Number(calculatedTabletDose.toFixed(2)) : ''}
                      onChange={(e) => handleTabletDoseInput(e.target.value)}
                      placeholder="e.g. 325"
                      className="w-full min-h-[44px] px-3 font-mono text-sm font-bold text-[#0F172A] focus:outline-none tabular-nums"
                    />
                    <span className="px-3 text-xs font-bold text-[#526174] bg-surface self-stretch flex items-center border-l border-line">
                      {strengthUnit}
                    </span>
                  </div>
                </label>
              </div>

              {/* Quick Split Presets */}
              <div className="space-y-2">
                <span className="text-xs font-bold text-[#334155] block">
                  Quick Tablet Fraction
                </span>
                <div className="grid grid-cols-6 gap-1.5">
                  {SPLIT_PRESETS.map((preset) => {
                    const active = Math.abs(numericTabletCount - preset.value) < 0.01;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setTabletCount(String(preset.value))}
                        className={`min-h-[44px] rounded-xl border text-sm font-bold transition-colors tabular-nums ${
                          active
                            ? 'bg-primary-900 border-primary-900 text-white'
                            : 'bg-white border-line text-[#0F172A] hover:bg-primary-50'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Visual Scored Tablet Graphic */}
              <div className="rounded-2xl border border-line bg-surface p-4 space-y-3">
                <div className="flex items-baseline justify-between gap-2 flex-wrap">
                  <p className="text-sm font-bold text-[#0F172A] tabular-nums">
                    Take{' '}
                    <span className={splitSafety.level === 'do_not_split' ? 'text-red-800' : 'text-primary-900'}>
                      {formatFractionLabel(numericTabletCount)}
                    </span>
                  </p>
                  <p className="font-mono text-sm font-bold text-[#0E5A31] tabular-nums">
                    {formatNumber(calculatedTabletDose, 2)} {strengthUnit} / dose
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3 py-1">
                  {numericTabletCount <= 0 ? (
                    <p className="text-xs text-[#526174] py-4">
                      Select a fraction or enter a prescribed dose above.
                    </p>
                  ) : (
                    Array.from({ length: Math.min(4, Math.max(1, wholeTabsVisual)) }).map((_, i) => {
                      const fill = Math.max(0, Math.min(1, numericTabletCount - i));
                      return (
                        <SingleTabletGraphic
                          key={i}
                          index={i}
                          fillFraction={fill}
                          danger={splitSafety.level === 'do_not_split' && !Number.isInteger(numericTabletCount)}
                        />
                      );
                    })
                  )}
                </div>

                {!isCleanQuarter && numericTabletCount > 0 && (
                  <div className="rounded-xl bg-amber-50 border border-amber-300 px-3 py-2 flex items-start gap-2 text-xs text-amber-950">
                    <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <p>
                      Uneven split ({numericTabletCount.toFixed(2)} tablets) cannot be divided accurately
                      with a standard pill cutter. Confirm exact tablet strength with your pharmacist.
                    </p>
                  </div>
                )}

                {fractionalRemainder > 0.01 && isCleanQuarter && (
                  <p className="text-xs text-[#526174] text-center">
                    Remaining{' '}
                    <span className="font-bold text-[#0F172A]">
                      {formatFractionLabel(fractionalRemainder)}
                    </span>
                    : keep dry in the original blister pocket away from heat and moisture.
                  </p>
                )}
              </div>

              {/* Pack Duration Estimator */}
              <div className="rounded-xl border border-line bg-white p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-xs font-bold text-[#334155]">
                    Estimated Pack Supply ({medicine.unitsPerPack} units/pack)
                  </p>
                  <p className="text-sm font-bold text-[#0E5A31] tabular-nums">
                    {daysSupply > 0 ? `~${formatNumber(daysSupply, 1)} days` : '—'}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4].map((freq) => (
                    <button
                      key={freq}
                      type="button"
                      onClick={() => setDosesPerDay(freq)}
                      className={`min-w-[44px] min-h-[38px] px-2.5 rounded-lg border text-xs font-bold tabular-nums transition-colors ${
                        dosesPerDay === freq
                          ? 'bg-primary-100 border-primary-900 text-primary-900'
                          : 'bg-white border-line text-[#526174] hover:text-[#0F172A]'
                      }`}
                    >
                      {freq}×/day
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Liquid Tool Toggle: Oral Syringe vs Dropper */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setLiquidTool('syringe')}
                  className={`min-h-[44px] px-3 rounded-xl border text-xs sm:text-sm font-bold transition-colors ${
                    liquidTool === 'syringe'
                      ? 'bg-[#E7F4EC] border-[#0E5A31] text-[#0A4726]'
                      : 'bg-white border-line text-[#334155] hover:bg-surface'
                  }`}
                >
                  Oral Syringe (mL)
                </button>
                <button
                  type="button"
                  onClick={() => setLiquidTool('dropper')}
                  className={`min-h-[44px] px-3 rounded-xl border text-xs sm:text-sm font-bold transition-colors ${
                    liquidTool === 'dropper'
                      ? 'bg-[#E7F4EC] border-[#0E5A31] text-[#0A4726]'
                      : 'bg-white border-line text-[#334155] hover:bg-surface'
                  }`}
                >
                  Dropper (Drops)
                </button>
              </div>

              {/* Input Method Switch */}
              <div className="flex items-center gap-2 text-xs">
                <span className="font-bold text-[#526174]">Calculate from:</span>
                <button
                  type="button"
                  onClick={() => setLiquidInputMode('by_dose')}
                  className={`px-3 min-h-[36px] rounded-lg border font-bold ${
                    liquidInputMode === 'by_dose'
                      ? 'bg-primary-900 border-primary-900 text-white'
                      : 'bg-white border-line text-[#334155]'
                  }`}
                >
                  Target mg
                </button>
                <button
                  type="button"
                  onClick={() => setLiquidInputMode('by_volume')}
                  className={`px-3 min-h-[36px] rounded-lg border font-bold ${
                    liquidInputMode === 'by_volume'
                      ? 'bg-primary-900 border-primary-900 text-white'
                      : 'bg-white border-line text-[#334155]'
                  }`}
                >
                  Direct mL
                </button>
              </div>

              {/* Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {liquidInputMode === 'by_dose' ? (
                  <>
                    <div className="space-y-1.5">
                      <span className="text-xs font-bold text-[#334155] block">
                        Bottle Concentration
                      </span>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={concMg}
                          onChange={(e) => setConcMg(e.target.value)}
                          aria-label="Concentration in mg"
                          className="w-full min-h-[44px] px-2.5 rounded-xl border border-line font-mono text-sm font-bold text-[#0F172A] tabular-nums focus:outline-none focus:border-primary-900"
                        />
                        <span className="text-xs font-bold text-[#526174] shrink-0">mg /</span>
                        <input
                          type="number"
                          min="0.1"
                          step="any"
                          value={concMl}
                          onChange={(e) => setConcMl(e.target.value)}
                          aria-label="Concentration volume in mL"
                          className="w-20 min-h-[44px] px-2.5 rounded-xl border border-line font-mono text-sm font-bold text-[#0F172A] tabular-nums focus:outline-none focus:border-primary-900"
                        />
                        <span className="text-xs font-bold text-[#526174] shrink-0">mL</span>
                      </div>
                    </div>

                    <label className="space-y-1.5 block">
                      <span className="text-xs font-bold text-[#334155]">
                        Prescribed Dose (mg)
                      </span>
                      <div className="flex items-center rounded-xl border border-line bg-white overflow-hidden focus-within:border-primary-900">
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={targetMg}
                          onChange={(e) => setTargetMg(e.target.value)}
                          className="w-full min-h-[44px] px-3 font-mono text-sm font-bold text-[#0F172A] focus:outline-none tabular-nums"
                        />
                        <span className="px-3 text-xs font-bold text-[#526174] bg-surface self-stretch flex items-center border-l border-line">
                          mg
                        </span>
                      </div>
                    </label>
                  </>
                ) : (
                  <label className="space-y-1.5 block sm:col-span-2">
                    <span className="text-xs font-bold text-[#334155]">
                      Prescribed Volume (mL)
                    </span>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 flex items-center rounded-xl border border-line bg-white overflow-hidden focus-within:border-primary-900">
                        <input
                          type="number"
                          min="0"
                          step="0.05"
                          value={targetVolumeMl}
                          onChange={(e) => setTargetVolumeMl(e.target.value)}
                          className="w-full min-h-[44px] px-3 font-mono text-sm font-bold text-[#0F172A] focus:outline-none tabular-nums"
                        />
                        <span className="px-3 text-xs font-bold text-[#526174] bg-surface self-stretch flex items-center border-l border-line">
                          mL
                        </span>
                      </div>
                      <div className="hidden sm:flex items-center gap-1">
                        {[0.1, 2.5, 5, 10].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setTargetVolumeMl(String(preset))}
                            className="min-h-[44px] px-2.5 rounded-xl border border-line bg-white text-xs font-bold text-[#0F172A] hover:bg-primary-50 tabular-nums"
                          >
                            {preset} mL
                          </button>
                        ))}
                      </div>
                    </div>
                  </label>
                )}
              </div>

              {liquidTool === 'dropper' && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3.5 py-2.5">
                  <span className="text-xs font-bold text-[#334155]">Dropper Calibration</span>
                  <div className="flex items-center gap-1.5">
                    {[15, 20, 25].map((factor) => (
                      <button
                        key={factor}
                        type="button"
                        onClick={() => setDropsPerMl(factor)}
                        className={`min-h-[36px] px-2.5 rounded-lg border text-xs font-bold tabular-nums ${
                          dropsPerMl === factor
                            ? 'bg-primary-900 border-primary-900 text-white'
                            : 'bg-white border-line text-[#334155]'
                        }`}
                      >
                        {factor}/mL
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Visual Liquid Measurement Panel */}
              <div className="rounded-2xl border border-line bg-surface p-4 space-y-3">
                <div className="grid grid-cols-2 gap-3 text-center">
                  <div className="rounded-xl bg-white border border-line p-2.5">
                    <p className="text-[11px] text-[#526174]">Volume to Draw</p>
                    <p className="font-mono text-lg font-bold text-primary-900 tabular-nums">
                      {formatNumber(computedMl, 2)} mL
                    </p>
                  </div>
                  <div className="rounded-xl bg-white border border-line p-2.5">
                    <p className="text-[11px] text-[#526174]">
                      {liquidTool === 'dropper' ? 'Estimated Drops' : 'Dose Delivered'}
                    </p>
                    <p className="font-mono text-lg font-bold text-[#0E5A31] tabular-nums">
                      {liquidTool === 'dropper'
                        ? `~${Math.round(computedDrops)} drops`
                        : `${formatNumber(computedMg, 1)} mg`}
                    </p>
                  </div>
                </div>

                {liquidTool === 'syringe' ? (
                  <OralSyringeGraphic volumeMl={computedMl} />
                ) : (
                  <DropperGraphic drops={computedDrops} dropsPerMl={dropsPerMl} />
                )}
              </div>

              {computedMl > 10 && liquidTool === 'syringe' && (
                <div className="rounded-xl bg-amber-50 border border-amber-300 px-3 py-2.5 flex items-start gap-2 text-xs text-amber-950">
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <p>
                    <strong>Large volume ({formatNumber(computedMl, 1)} mL):</strong> This exceeds a
                    standard 10 mL oral syringe. Measure in two smaller draws or use a calibrated dosing
                    cup and confirm with your pharmacist.
                  </p>
                </div>
              )}

              <div className="rounded-xl bg-amber-50/80 border border-amber-200 px-3.5 py-2.5 flex items-start gap-2 text-xs text-amber-950">
                <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <p>
                  {medicine.dosageForm === 'Eye Drops'
                    ? 'Avoid touching the dropper tip to your eye, lashes, or fingers. Keep the cap closed immediately after use.'
                    : 'Never use kitchen teaspoons — always measure with the provided oral syringe, dropper, or calibrated cup. Shake liquid suspensions well before drawing.'}
                </p>
              </div>
            </div>
          )}

          {/* Clinical Disclaimer */}
          <p className="text-[11px] text-[#526174] leading-relaxed border-t border-[#E2E8F0] pt-3">
            <strong>Informational aid only:</strong> This visual calculator helps illustrate tablet
            fractions and liquid increments. It does not replace your doctor&apos;s prescription or
            verification by a licensed pharmacist.
          </p>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-line bg-surface flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-xl bg-white border border-line text-sm font-bold text-[#334155] hover:bg-primary-50"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onAskPharmacist(medicine);
            }}
            className="min-h-[44px] px-4 rounded-xl bg-primary-900 hover:bg-primary-800 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
          >
            <MessageSquareHeart className="w-4 h-4" />
            Ask Pharmacist to Confirm
          </button>
        </div>
      </div>
    </div>
  );
}
