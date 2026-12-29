import type { DosageForm } from '../types/pharmacy';

interface MedicineIllustrationProps {
  form: DosageForm;
  color: string;
  accent: string;
  label?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function MedicineIllustration({
  form,
  color,
  accent,
  label,
  size = 'md',
}: MedicineIllustrationProps) {
  const dimensions =
    size === 'sm'
      ? 'w-14 h-14'
      : size === 'lg'
        ? 'w-44 h-44 sm:w-52 sm:h-52'
        : 'w-20 h-20';

  const shortLabel = (label || '').slice(0, 6).toUpperCase();

  return (
    <div
      className={`${dimensions} rounded-2xl flex items-center justify-center shrink-0 relative overflow-hidden border border-[#DFE7E2]/70`}
      style={{ backgroundColor: accent }}
      aria-hidden="true"
    >
      {form === 'Tablets' && (
        <svg viewBox="0 0 80 80" className="w-3/4 h-3/4">
          <rect x="14" y="12" width="52" height="56" rx="8" fill="#FFFFFF" stroke={color} strokeWidth="2.5" />
          <line x1="40" y1="16" x2="40" y2="64" stroke="#DFE7E2" strokeWidth="1.5" strokeDasharray="3 3" />
          {[24, 40, 56].map((cy) => (
            <g key={cy}>
              <circle cx="27" cy={cy} r="6.5" fill={color} fillOpacity="0.16" stroke={color} strokeWidth="1.8" />
              <line x1="23" y1={cy} x2="31" y2={cy} stroke={color} strokeWidth="1.4" strokeLinecap="round" />
              <circle cx="53" cy={cy} r="6.5" fill={color} fillOpacity="0.16" stroke={color} strokeWidth="1.8" />
              <line x1="49" y1={cy} x2="57" y2={cy} stroke={color} strokeWidth="1.4" strokeLinecap="round" />
            </g>
          ))}
        </svg>
      )}

      {form === 'Capsules' && (
        <svg viewBox="0 0 80 80" className="w-3/4 h-3/4">
          <rect x="26" y="14" width="28" height="10" rx="3" fill={color} />
          <rect x="22" y="24" width="36" height="42" rx="7" fill="#FFFFFF" stroke={color} strokeWidth="2.5" />
          <rect x="26" y="34" width="28" height="16" rx="2" fill={color} fillOpacity="0.14" />
          <rect x="30" y="39" width="20" height="3" rx="1.5" fill={color} />
          <rect x="30" y="44" width="12" height="2.5" rx="1.25" fill={color} fillOpacity="0.55" />
          <g transform="rotate(-32 52 60)">
            <rect x="44" y="55" width="16" height="8" rx="4" fill={color} />
            <rect x="52" y="55" width="8" height="8" rx="4" fill="#FFFFFF" stroke={color} strokeWidth="1.5" />
          </g>
        </svg>
      )}

      {form === 'Syrup' && (
        <svg viewBox="0 0 80 80" className="w-3/4 h-3/4">
          <rect x="31" y="10" width="18" height="10" rx="2.5" fill={color} />
          <path
            d="M32 20h16v6l7 8v28a6 6 0 0 1-6 6H31a6 6 0 0 1-6-6V34l7-8v-6z"
            fill="#FFFFFF"
            stroke={color}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <rect x="27" y="40" width="26" height="18" rx="2" fill={color} fillOpacity="0.15" />
          <path d="M40 44v10M35 49h10" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      )}

      {form === 'Cream' && (
        <svg viewBox="0 0 80 80" className="w-3/4 h-3/4">
          <rect x="32" y="10" width="16" height="10" rx="2" fill={color} />
          <path
            d="M30 20h20l6 44H24l6-44z"
            fill="#FFFFFF"
            stroke={color}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <rect x="22" y="62" width="36" height="6" rx="2" fill={color} />
          <path d="M40 34v12M34 40h12" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      )}

      {form === 'Inhaler' && (
        <svg viewBox="0 0 80 80" className="w-3/4 h-3/4">
          <rect x="30" y="12" width="16" height="22" rx="3" fill="#DDE5E0" stroke={color} strokeWidth="2" />
          <path
            d="M26 28h24v26h14a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H30a4 4 0 0 1-4-4V28z"
            fill={color}
          />
          <rect x="31" y="34" width="14" height="14" rx="2" fill="#FFFFFF" fillOpacity="0.92" />
          <path d="M38 38v6M35 41h6" stroke={color} strokeWidth="2" strokeLinecap="round" />
        </svg>
      )}

      {form === 'Eye Drops' && (
        <svg viewBox="0 0 80 80" className="w-3/4 h-3/4">
          <path d="M37 12h6l3 11H34l3-11z" fill={color} />
          <rect x="26" y="25" width="28" height="40" rx="8" fill="#FFFFFF" stroke={color} strokeWidth="2.5" />
          <path d="M40 37c-5 6-7 9-7 12a7 7 0 0 0 14 0c0-3-2-6-7-12z" fill={color} fillOpacity="0.22" stroke={color} strokeWidth="2" />
        </svg>
      )}

      {form === 'Sachet' && (
        <svg viewBox="0 0 80 80" className="w-3/4 h-3/4">
          <rect x="18" y="14" width="44" height="52" rx="4" fill="#FFFFFF" stroke={color} strokeWidth="2.5" />
          <line x1="18" y1="22" x2="62" y2="22" stroke={color} strokeWidth="1.8" strokeDasharray="3 3" />
          <line x1="18" y1="58" x2="62" y2="58" stroke={color} strokeWidth="1.8" strokeDasharray="3 3" />
          <circle cx="40" cy="40" r="10" fill={color} fillOpacity="0.16" />
          <path d="M40 34v12M34 40h12" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      )}

      {form === 'Spray' && (
        <svg viewBox="0 0 80 80" className="w-3/4 h-3/4">
          <path d="M35 12h10l2 14H33l2-14z" fill={color} />
          <rect x="26" y="26" width="28" height="40" rx="6" fill="#FFFFFF" stroke={color} strokeWidth="2.5" />
          <circle cx="54" cy="14" r="1.5" fill={color} />
          <circle cx="59" cy="10" r="1.3" fill={color} fillOpacity="0.7" />
          <circle cx="60" cy="17" r="1.3" fill={color} fillOpacity="0.7" />
          <rect x="31" y="37" width="18" height="16" rx="2" fill={color} fillOpacity="0.14" />
          <path d="M36 45h8" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      )}

      {size === 'lg' && shortLabel && (
        <span
          className="absolute bottom-2.5 right-3 font-mono text-[10px] font-medium tracking-wide opacity-70"
          style={{ color }}
        >
          {form}
        </span>
      )}
    </div>
  );
}
