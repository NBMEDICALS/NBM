import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  MessageSquareHeart,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import type { InteractionWarning } from '../utils/drugInteractionChecker';

interface InteractionAlertPanelProps {
  warnings: InteractionWarning[];
  itemCount: number;
  contextLabel: string;
  onAskPharmacist: (contextNote: string) => void;
  compact?: boolean;
}

export function InteractionAlertPanel({
  warnings,
  itemCount,
  contextLabel,
  onAskPharmacist,
  compact = false,
}: InteractionAlertPanelProps) {
  const [expanded, setExpanded] = useState(true);

  if (itemCount < 2) return null;

  if (warnings.length === 0) {
    return (
      <div
        className={`rounded-xl bg-[#E7F4EC] border border-[#157A42]/25 ${
          compact ? 'px-3.5 py-2.5' : 'px-4 py-3'
        } flex items-start gap-2.5 text-xs text-[#0A4726]`}
        role="status"
      >
        <ShieldCheck className="w-4 h-4 text-[#0E5A31] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong>No known interactions flagged</strong> across your {itemCount} {contextLabel}.
          Screening covers common salts only — licensed pharmacists still perform a full check
          before dispensing.
        </p>
      </div>
    );
  }

  const majorCount = warnings.filter((w) => w.severity === 'major').length;
  const hasMajor = majorCount > 0;

  return (
    <div
      className={`rounded-2xl border overflow-hidden ${
        hasMajor
          ? 'bg-red-50/90 border-red-300'
          : 'bg-amber-50/90 border-amber-300'
      }`}
      role="alert"
    >
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        aria-expanded={expanded}
        className={`w-full ${
          compact ? 'px-3.5 py-3' : 'px-4 py-3.5'
        } flex items-center justify-between gap-3 text-left`}
      >
        <div className="flex items-start gap-2.5 min-w-0">
          <ShieldAlert
            className={`w-5 h-5 shrink-0 mt-0.5 ${
              hasMajor ? 'text-red-700' : 'text-amber-700'
            }`}
          />
          <div className="min-w-0">
            <p
              className={`text-xs sm:text-sm font-bold ${
                hasMajor ? 'text-red-950' : 'text-amber-950'
              }`}
            >
              {warnings.length} Interaction Warning{warnings.length === 1 ? '' : 's'} Found
            </p>
            <p
              className={`text-[11px] ${
                hasMajor ? 'text-red-900/90' : 'text-amber-900/90'
              }`}
            >
              {hasMajor
                ? `${majorCount} major warning — review with a pharmacist before taking together`
                : 'Review spacing, duplicate ingredients, or drowsiness notes'}
            </p>
          </div>
        </div>
        {expanded ? (
          <ChevronUp className={`w-4 h-4 shrink-0 ${hasMajor ? 'text-red-800' : 'text-amber-800'}`} />
        ) : (
          <ChevronDown className={`w-4 h-4 shrink-0 ${hasMajor ? 'text-red-800' : 'text-amber-800'}`} />
        )}
      </button>

      {expanded && (
        <div className={`space-y-2.5 ${compact ? 'px-3.5 pb-3.5' : 'px-4 pb-4'}`}>
          {warnings.map((w) => {
            const isMajor = w.severity === 'major';
            const isMod = w.severity === 'moderate';
            return (
              <div
                key={w.id}
                className="rounded-xl bg-white border border-line p-3 space-y-1.5"
              >
                <div className="flex items-start justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide border ${
                        isMajor
                          ? 'bg-red-50 border-red-300 text-red-900'
                          : isMod
                            ? 'bg-amber-100 border-amber-300 text-amber-950'
                            : 'bg-surface border-[#CBD5E1] text-[#334155]'
                      }`}
                    >
                      <AlertTriangle className="w-3 h-3 shrink-0" />
                      {w.severity === 'major'
                        ? 'Major'
                        : w.severity === 'moderate'
                          ? 'Moderate'
                          : 'Caution'}
                    </span>
                    <span className="text-[11px] font-semibold text-[#64748B]">
                      {w.sourceLabel}
                    </span>
                  </div>
                </div>

                <p className="text-xs font-bold text-[#0F172A]">{w.title}</p>
                <p className="text-[11px] font-semibold text-primary-900">
                  {w.itemA} + {w.itemB}
                </p>
                <p className="text-xs text-[#475569] leading-relaxed">{w.summary}</p>
                <p className="text-xs font-medium text-[#0F172A] leading-relaxed">{w.guidance}</p>

                <button
                  type="button"
                  onClick={() =>
                    onAskPharmacist(
                      `Interaction check: ${w.itemA} + ${w.itemB} (${w.title})`
                    )
                  }
                  className="inline-flex items-center gap-1.5 mt-0.5 min-h-[34px] px-3 rounded-lg bg-primary-100 hover:brightness-95 text-primary-900 text-[11px] font-bold transition-all"
                >
                  <MessageSquareHeart className="w-3.5 h-3.5" />
                  Verify with Pharmacist
                </button>
              </div>
            );
          })}

          <p className="text-[11px] text-[#526174] leading-relaxed pt-0.5">
            Automated check is informational only and does not replace a full clinical review by a
            licensed pharmacist or doctor.
          </p>
        </div>
      )}
    </div>
  );
}
