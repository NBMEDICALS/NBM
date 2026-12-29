import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Crop,
  Focus,
  Stamp,
  SunMedium,
  ZapOff,
} from 'lucide-react';
import { useState } from 'react';

type GuideScenario = 'good' | 'dark' | 'glare' | 'cropped';
type FocusZone = 'all' | 'header' | 'rx' | 'stamp';

interface PrescriptionCaptureGuideProps {
  onOpenCamera?: () => void;
  compact?: boolean;
}

const SCENARIOS: {
  id: GuideScenario;
  label: string;
  badge: string;
  isGood: boolean;
  tipTitle: string;
  tipBody: string;
}[] = [
  {
    id: 'good',
    label: 'Ideal Shot',
    badge: 'Fast Verification',
    isGood: true,
    tipTitle: 'All 4 edges & stamp clearly visible',
    tipBody:
      'Place the prescription flat on a dark table near a window. Keep phone parallel to the paper so text stays sharp from top to bottom.',
  },
  {
    id: 'dark',
    label: 'Shadow / Dim',
    badge: 'Slows Review',
    isGood: false,
    tipTitle: 'Overhead shadow hides medicine strength',
    tipBody:
      'Step slightly to the side of ceiling lights or move near natural daylight. Avoid leaning directly over the prescription.',
  },
  {
    id: 'glare',
    label: 'Flash Glare',
    badge: 'Hard to Read',
    isGood: false,
    tipTitle: 'Direct camera flash washes out ink',
    tipBody:
      'Turn off camera flash on glossy clinic pads. Tilt the paper slightly away from bright bulbs until there are no white hotspots.',
  },
  {
    id: 'cropped',
    label: 'Cut-Off Stamp',
    badge: 'Needs Retake',
    isGood: false,
    tipTitle: 'Doctor stamp & registration # cut off',
    tipBody:
      'Pull your phone back 4–6 inches so the clinic header, date, medicine list, signature, and round registration stamp all fit inside the frame.',
  },
];

const ZONES: { id: FocusZone; label: string; detail: string }[] = [
  {
    id: 'all',
    label: 'Full Page',
    detail: 'Include all 4 corners so nothing is clipped during pharmacist verification.',
  },
  {
    id: 'header',
    label: 'Patient & Date',
    detail: 'Pharmacists verify the patient name and prescription date (within valid window).',
  },
  {
    id: 'rx',
    label: 'Rx & Dosage',
    detail: 'Brand/generic name, strength (mg/mcg), and duration must stay sharp and glare-free.',
  },
  {
    id: 'stamp',
    label: 'Doctor Stamp',
    detail: 'Clear signature, clinic stamp, and medical council Reg. # speed up approval.',
  },
];

export function PrescriptionCaptureGuide({
  onOpenCamera,
  compact = false,
}: PrescriptionCaptureGuideProps) {
  const [scenario, setScenario] = useState<GuideScenario>('good');
  const [focusZone, setFocusZone] = useState<FocusZone>('all');
  const [checks, setChecks] = useState({
    flat: false,
    lighting: false,
    stamp: false,
  });

  const activeScenario = SCENARIOS.find((s) => s.id === scenario) || SCENARIOS[0];
  const activeZone = ZONES.find((z) => z.id === focusZone) || ZONES[0];
  const completedChecks = Object.values(checks).filter(Boolean).length;

  const cornerColor = activeScenario.isGood ? '#157A42' : '#D97706';

  return (
    <div
      className={`rounded-2xl border border-line bg-surface ${
        compact ? 'p-3.5 space-y-3' : 'p-4 space-y-3.5'
      }`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-xs sm:text-sm font-bold text-[#0F172A] flex items-center gap-1.5">
            <Focus className="w-4 h-4 text-primary-900 shrink-0" />
            Interactive Framing &amp; Lighting Guide
          </h3>
          <p className="text-[11px] text-[#526174] mt-0.5">
            Tap examples below to see what helps pharmacists verify faster
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border whitespace-nowrap shrink-0 ${
            activeScenario.isGood
              ? 'bg-[#E7F4EC] border-[#157A42]/30 text-[#0A4726]'
              : 'bg-amber-100 border-amber-300 text-amber-950'
          }`}
        >
          {activeScenario.isGood ? (
            <CheckCircle2 className="w-3 h-3 shrink-0" />
          ) : (
            <AlertTriangle className="w-3 h-3 shrink-0" />
          )}
          {activeScenario.badge}
        </span>
      </div>

      {/* Scenario Selector Pills */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5" role="tablist" aria-label="Prescription photo examples">
        {SCENARIOS.map((item) => {
          const selected = scenario === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => {
                setScenario(item.id);
                if (item.id !== 'good') setFocusZone('all');
              }}
              className={`min-h-[38px] px-2 rounded-xl border text-[11px] font-bold transition-colors flex items-center justify-center gap-1 ${
                selected
                  ? item.isGood
                    ? 'bg-[#0E5A31] border-[#0E5A31] text-white'
                    : 'bg-amber-600 border-amber-600 text-white'
                  : 'bg-white border-line text-[#334155] hover:border-primary-900/40'
              }`}
            >
              {item.id === 'good' && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
              {item.id === 'dark' && <SunMedium className="w-3.5 h-3.5 shrink-0" />}
              {item.id === 'glare' && <ZapOff className="w-3.5 h-3.5 shrink-0" />}
              {item.id === 'cropped' && <Crop className="w-3.5 h-3.5 shrink-0" />}
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Interactive Camera Viewfinder Preview */}
      <div className="rounded-xl bg-[#1E293B] p-3 relative overflow-hidden">
        <div className="relative mx-auto max-w-[300px] aspect-[4/3] flex items-center justify-center">
          {/* Corner Viewfinder Brackets */}
          <svg
            viewBox="0 0 300 225"
            className="w-full h-full"
            role="img"
            aria-label={`Sample prescription viewfinder demonstrating ${activeScenario.label}`}
          >
            {/* Dark table surface backdrop */}
            <rect x="0" y="0" width="300" height="225" rx="8" fill="#334155" />

            {/* Prescription Paper */}
            <g
              transform={
                scenario === 'cropped' ? 'translate(22, 18) scale(1.18)' : 'translate(46, 14)'
              }
            >
              <rect
                x="0"
                y="0"
                width="208"
                height="196"
                rx="4"
                fill="#FFFFFF"
                stroke={scenario === 'good' ? '#CBD5E1' : '#94A3B8'}
                strokeWidth="1"
              />

              {/* Clinic Header Zone */}
              <rect
                x="6"
                y="6"
                width="196"
                height="44"
                rx="3"
                fill={focusZone === 'header' && scenario === 'good' ? 'var(--color-primary-100)' : '#F8FAFC'}
                stroke={focusZone === 'header' && scenario === 'good' ? 'var(--color-primary-900)' : 'none'}
                strokeWidth="1.5"
              />
              <rect x="14" y="14" width="96" height="6" rx="2" fill="var(--color-primary-900)" />
              <rect x="14" y="24" width="68" height="4" rx="1.5" fill="#64748B" />
              <rect x="14" y="34" width="120" height="4" rx="1.5" fill="#334155" />
              <rect x="148" y="14" width="46" height="5" rx="1.5" fill="#94A3B8" />
              <text
                x="148"
                y="37"
                fontSize="7"
                fontWeight="700"
                fill="var(--color-primary-900)"
                fontFamily="ui-monospace, monospace"
              >
                29/12/26
              </text>

              {/* Rx Body Zone */}
              <rect
                x="6"
                y="56"
                width="196"
                height="78"
                rx="3"
                fill={focusZone === 'rx' && scenario === 'good' ? '#E7F4EC' : 'transparent'}
                stroke={focusZone === 'rx' && scenario === 'good' ? '#0E5A31' : 'none'}
                strokeWidth="1.5"
              />
              <text
                x="14"
                y="72"
                fontSize="13"
                fontWeight="700"
                fill="var(--color-primary-900)"
                fontFamily="Georgia, serif"
              >
                Rx
              </text>
              <text x="34" y="72" fontSize="8" fontWeight="700" fill="#0F172A">
                1. Metformin SR 500mg
              </text>
              <rect x="34" y="77" width="92" height="3.5" rx="1.5" fill="#64748B" />
              <text x="34" y="96" fontSize="8" fontWeight="700" fill="#0F172A">
                2. Cetirizine 10mg
              </text>
              <rect x="34" y="101" width="76" height="3.5" rx="1.5" fill="#64748B" />
              <text x="34" y="119" fontSize="8" fontWeight="700" fill="#0F172A">
                3. Vitamin D3 60K
              </text>
              <rect x="34" y="124" width="64" height="3.5" rx="1.5" fill="#64748B" />

              {/* Signature & Stamp Zone */}
              <rect
                x="6"
                y="140"
                width="196"
                height="50"
                rx="3"
                fill={focusZone === 'stamp' && scenario === 'good' ? '#FEF3C7' : '#FFFFFF'}
                stroke={focusZone === 'stamp' && scenario === 'good' ? '#B45309' : '#E2E8F0'}
                strokeWidth={focusZone === 'stamp' && scenario === 'good' ? '1.5' : '0.8'}
                strokeDasharray={focusZone === 'stamp' && scenario === 'good' ? 'none' : '3 2'}
              />
              {/* Signature squiggle */}
              <path
                d="M16 172 C24 158, 32 180, 42 164 C50 156, 56 175, 68 166 C74 162, 78 168, 86 164"
                fill="none"
                stroke="var(--color-primary-900)"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              <text x="16" y="182" fontSize="6.5" fill="#475569">
                Dr. Sign · Reg #TN-48219
              </text>

              {/* Round Doctor Stamp */}
              <g transform="translate(158, 165)">
                <circle
                  cx="0"
                  cy="0"
                  r="20"
                  fill="var(--color-primary-100)"
                  fillOpacity="0.65"
                  stroke="var(--color-primary-900)"
                  strokeWidth="1.6"
                  strokeDasharray="2 1"
                />
                <circle cx="0" cy="0" r="14.5" fill="none" stroke="var(--color-primary-900)" strokeWidth="0.8" />
                <text
                  x="0"
                  y="-1"
                  textAnchor="middle"
                  fontSize="5.2"
                  fontWeight="700"
                  fill="var(--color-primary-900)"
                >
                  CITY CLINIC
                </text>
                <text
                  x="0"
                  y="6"
                  textAnchor="middle"
                  fontSize="4.8"
                  fontWeight="700"
                  fill="var(--color-primary-900)"
                >
                  VERIFIED
                </text>
              </g>
            </g>

            {/* Dark shadow overlay */}
            {scenario === 'dark' && (
              <g>
                <rect x="0" y="0" width="300" height="225" rx="8" fill="#0F172A" opacity="0.52" />
                <path
                  d="M0 0 L220 0 L150 225 L0 225 Z"
                  fill="#020617"
                  opacity="0.32"
                />
              </g>
            )}

            {/* Flash glare hotspot */}
            {scenario === 'glare' && (
              <g>
                <defs>
                  <radialGradient id="rx-glare-grad" cx="52%" cy="46%" r="36%">
                    <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.98" />
                    <stop offset="48%" stopColor="#FFFFFF" stopOpacity="0.72" />
                    <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                  </radialGradient>
                </defs>
                <rect x="0" y="0" width="300" height="225" fill="url(#rx-glare-grad)" />
              </g>
            )}

            {/* Cropped edge warning band */}
            {scenario === 'cropped' && (
              <g>
                <rect x="0" y="196" width="300" height="29" fill="#991B1B" opacity="0.78" />
                <text
                  x="150"
                  y="214"
                  textAnchor="middle"
                  fontSize="9"
                  fontWeight="700"
                  fill="#FFFFFF"
                >
                  DOCTOR STAMP &amp; SIGNATURE CUT OFF
                </text>
              </g>
            )}

            {/* Corner brackets */}
            <path d="M18 42 L18 16 L44 16" fill="none" stroke={cornerColor} strokeWidth="3.5" strokeLinecap="round" />
            <path d="M256 16 L282 16 L282 42" fill="none" stroke={cornerColor} strokeWidth="3.5" strokeLinecap="round" />
            <path d="M18 183 L18 209 L44 209" fill="none" stroke={cornerColor} strokeWidth="3.5" strokeLinecap="round" />
            <path d="M256 209 L282 209 L282 183" fill="none" stroke={cornerColor} strokeWidth="3.5" strokeLinecap="round" />
          </svg>
        </div>

        {/* Highlight Zone Buttons (interactive when viewing Ideal Shot) */}
        {scenario === 'good' && (
          <div className="mt-2.5 flex items-center justify-center gap-1.5 flex-wrap">
            {ZONES.map((zone) => {
              const active = focusZone === zone.id;
              return (
                <button
                  key={zone.id}
                  type="button"
                  onClick={() => setFocusZone(zone.id)}
                  className={`min-h-[30px] px-2.5 rounded-lg text-[10px] font-bold transition-colors ${
                    active
                      ? 'bg-[#157A42] text-white'
                      : 'bg-white/15 text-white/90 hover:bg-white/25'
                  }`}
                >
                  {zone.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Contextual Tip Box */}
      <div
        className={`rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed ${
          activeScenario.isGood
            ? 'bg-white border-line text-[#334155]'
            : 'bg-amber-50 border-amber-300 text-amber-950'
        }`}
      >
        <p className="font-bold text-[#0F172A] mb-0.5 flex items-center gap-1.5">
          {scenario === 'good' && focusZone === 'stamp' && (
            <Stamp className="w-3.5 h-3.5 text-[#B45309] shrink-0" />
          )}
          {activeScenario.isGood && focusZone !== 'all'
            ? activeZone.label
            : activeScenario.tipTitle}
        </p>
        <p>
          {activeScenario.isGood && focusZone !== 'all'
            ? activeZone.detail
            : activeScenario.tipBody}
        </p>
      </div>

      {/* Interactive Pre-Upload Checklist */}
      <div className="rounded-xl bg-white border border-line p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-[#0F172A]">Quick Photo Checklist</span>
          <span
            className={`text-[11px] font-bold tabular-nums ${
              completedChecks === 3 ? 'text-[#0E5A31]' : 'text-[#526174]'
            }`}
          >
            {completedChecks}/3 ready
          </span>
        </div>

        <div className="space-y-1.5">
          {(
            [
              { key: 'flat', label: 'Paper laid flat with all 4 corners visible' },
              { key: 'lighting', label: 'Bright even light, flash off, no shadows' },
              { key: 'stamp', label: 'Date, Rx strength & doctor stamp sharp' },
            ] as const
          ).map((item) => (
            <label
              key={item.key}
              className="flex items-center gap-2 text-xs text-[#334155] cursor-pointer min-h-[30px]"
            >
              <input
                type="checkbox"
                checked={checks[item.key]}
                onChange={() =>
                  setChecks((prev) => ({ ...prev, [item.key]: !prev[item.key] }))
                }
                className="w-4 h-4 accent-[#0E5A31] shrink-0"
              />
              <span className={checks[item.key] ? 'line-through text-[#64748B]' : ''}>
                {item.label}
              </span>
            </label>
          ))}
        </div>

        {onOpenCamera && (
          <button
            type="button"
            onClick={onOpenCamera}
            className="mt-1 w-full min-h-[42px] rounded-xl bg-primary-900 hover:bg-primary-800 text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Camera className="w-4 h-4" />
            {completedChecks === 3 ? 'Ready — Open Camera' : 'Open Camera to Capture'}
          </button>
        )}
      </div>
    </div>
  );
}
