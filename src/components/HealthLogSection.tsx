import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Droplets,
  HeartPulse,
  MessageSquareHeart,
  Pill,
  Plus,
  Scale,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { evaluateVitalStatus, formatSugarContext } from '../data/pharmacyData';
import type {
  HealthLogEntry,
  RefillReminder,
  SugarContext,
  VitalStatus,
  VitalType,
} from '../types/pharmacy';

interface HealthLogSectionProps {
  logs: HealthLogEntry[];
  refills: RefillReminder[];
  onAddLog: (entry: Omit<HealthLogEntry, 'id'>) => void;
  onDeleteLog: (id: string) => void;
  onAskPharmacist: (contextNote?: string) => void;
  openAddTrigger?: number;
}

const VITAL_META: Record<
  VitalType,
  {
    label: string;
    shortLabel: string;
    unit: string;
    icon: typeof Activity;
    accentText: string;
    accentBg: string;
  }
> = {
  blood_pressure: {
    label: 'Blood Pressure',
    shortLabel: 'BP',
    unit: 'mmHg',
    icon: HeartPulse,
    accentText: 'text-primary-900',
    accentBg: 'bg-primary-100',
  },
  blood_sugar: {
    label: 'Blood Sugar',
    shortLabel: 'Sugar',
    unit: 'mg/dL',
    icon: Droplets,
    accentText: 'text-[#0E5A31]',
    accentBg: 'bg-[#E7F4EC]',
  },
  heart_rate: {
    label: 'Heart Rate',
    shortLabel: 'Pulse',
    unit: 'bpm',
    icon: Activity,
    accentText: 'text-primary-900',
    accentBg: 'bg-primary-100',
  },
  weight: {
    label: 'Weight',
    shortLabel: 'Weight',
    unit: 'kg',
    icon: Scale,
    accentText: 'text-[#334155]',
    accentBg: 'bg-[#F1F5F9]',
  },
};

function currentLocalDateTimeInput(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatDayHeading(isoDateTime: string): string {
  const d = new Date(isoDateTime);
  if (Number.isNaN(d.getTime())) return 'Recent';
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatTimeShort(isoDateTime: string): string {
  const d = new Date(isoDateTime);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatShortDate(isoDateTime: string): string {
  const d = new Date(isoDateTime);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function statusBadgeClasses(status: VitalStatus): string {
  switch (status) {
    case 'high_alert':
      return 'bg-red-50 border-red-300 text-red-900';
    case 'elevated':
    case 'low':
      return 'bg-amber-50 border-amber-300 text-amber-950';
    default:
      return 'bg-[#E7F4EC] border-[#157A42]/30 text-[#0A4726]';
  }
}

function formatEntryValue(entry: HealthLogEntry): string {
  if (entry.type === 'blood_pressure') {
    return `${entry.systolic ?? '—'}/${entry.diastolic ?? '—'}`;
  }
  if (entry.type === 'weight') {
    return entry.value != null ? entry.value.toFixed(1) : '—';
  }
  return entry.value != null ? String(entry.value) : '—';
}

function TrendChart({
  entries,
  chartType,
}: {
  entries: HealthLogEntry[];
  chartType: 'blood_pressure' | 'blood_sugar';
}) {
  const recent = useMemo(() => {
    return [...entries]
      .filter((e) => e.type === chartType)
      .sort((a, b) => new Date(a.recordedAt).getTime() - new Date(b.recordedAt).getTime())
      .slice(-7);
  }, [entries, chartType]);

  if (recent.length < 2) {
    return (
      <div className="rounded-xl bg-surface border border-dashed border-line p-5 text-center text-xs text-[#526174]">
        Log at least 2 {chartType === 'blood_pressure' ? 'blood pressure' : 'blood sugar'} readings
        to view your trend chart.
      </div>
    );
  }

  const width = 520;
  const height = 160;
  const padX = 36;
  const padY = 20;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const values =
    chartType === 'blood_pressure'
      ? recent.flatMap((e) => [e.systolic ?? 120, e.diastolic ?? 80])
      : recent.map((e) => e.value ?? 100);

  const minVal = Math.max(40, Math.floor((Math.min(...values) - 12) / 10) * 10);
  const maxVal = Math.ceil((Math.max(...values) + 12) / 10) * 10;
  const span = Math.max(20, maxVal - minVal);

  const getX = (idx: number) => padX + (recent.length === 1 ? plotW / 2 : (idx / (recent.length - 1)) * plotW);
  const getY = (val: number) => padY + plotH - ((val - minVal) / span) * plotH;

  const primaryPoints = recent.map((e, i) => ({
    x: getX(i),
    y: getY(chartType === 'blood_pressure' ? (e.systolic ?? 120) : (e.value ?? 100)),
    label: chartType === 'blood_pressure' ? `${e.systolic}/${e.diastolic}` : `${e.value}`,
    date: formatShortDate(e.recordedAt),
  }));

  const secondaryPoints =
    chartType === 'blood_pressure'
      ? recent.map((e, i) => ({
          x: getX(i),
          y: getY(e.diastolic ?? 80),
        }))
      : [];

  const primaryPath = primaryPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const secondaryPath = secondaryPoints
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
    .join(' ');

  const refBandY =
    chartType === 'blood_pressure'
      ? { top: getY(Math.min(maxVal, 130)), bottom: getY(Math.max(minVal, 90)) }
      : { top: getY(Math.min(maxVal, 140)), bottom: getY(Math.max(minVal, 70)) };

  return (
    <div className="space-y-2">
      <div className="w-full overflow-x-auto no-scrollbar">
        <svg
          viewBox={`0 0 ${width} ${height + 24}`}
          className="w-full min-w-[320px] h-auto"
          role="img"
          aria-label={
            chartType === 'blood_pressure'
              ? 'Blood pressure trend chart showing systolic and diastolic values'
              : 'Blood sugar trend chart in mg/dL'
          }
        >
          {/* Reference zone */}
          {refBandY.bottom > refBandY.top && (
            <rect
              x={padX}
              y={refBandY.top}
              width={plotW}
              height={Math.max(0, refBandY.bottom - refBandY.top)}
              fill="#E7F4EC"
              opacity="0.55"
              rx="4"
            />
          )}

          {/* Horizontal grid lines */}
          {[0, 0.5, 1].map((t) => {
            const val = Math.round(minVal + span * (1 - t));
            const y = padY + plotH * t;
            return (
              <g key={t}>
                <line
                  x1={padX}
                  x2={width - padX}
                  y1={y}
                  y2={y}
                  stroke="var(--color-line-strong)"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
                <text
                  x={padX - 6}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="10"
                  fill="#64748B"
                  fontFamily="ui-monospace, monospace"
                >
                  {val}
                </text>
              </g>
            );
          })}

          {/* Secondary BP Diastolic Line */}
          {chartType === 'blood_pressure' && secondaryPath && (
            <>
              <path d={secondaryPath} fill="none" stroke="#157A42" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              {secondaryPoints.map((p, idx) => (
                <circle key={`d-${idx}`} cx={p.x} cy={p.y} r="3.5" fill="#157A42" stroke="#FFFFFF" strokeWidth="1.5" />
              ))}
            </>
          )}

          {/* Primary Line */}
          <path
            d={primaryPath}
            fill="none"
            stroke={chartType === 'blood_pressure' ? 'var(--color-primary-900)' : '#0E5A31'}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {primaryPoints.map((p, idx) => (
            <g key={`p-${idx}`}>
              <circle
                cx={p.x}
                cy={p.y}
                r="4"
                fill={chartType === 'blood_pressure' ? 'var(--color-primary-900)' : '#0E5A31'}
                stroke="#FFFFFF"
                strokeWidth="1.5"
              />
              <text
                x={p.x}
                y={Math.max(12, p.y - 8)}
                textAnchor="middle"
                fontSize="10"
                fontWeight="700"
                fill="#0F172A"
                fontFamily="ui-monospace, monospace"
              >
                {p.label}
              </text>
              <text
                x={p.x}
                y={height + 14}
                textAnchor="middle"
                fontSize="10"
                fill="#526174"
              >
                {p.date}
              </text>
            </g>
          ))}
        </svg>
      </div>

      <div className="flex items-center justify-between gap-3 flex-wrap text-[11px] text-[#526174] px-1">
        <div className="flex items-center gap-3 flex-wrap">
          {chartType === 'blood_pressure' ? (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-primary-900" />
                Systolic (mmHg)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#157A42]" />
                Diastolic (mmHg)
              </span>
            </>
          ) : (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#0E5A31]" />
              Blood Sugar (mg/dL)
            </span>
          )}
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-2.5 rounded-xs bg-[#E7F4EC] border border-[#157A42]/30" />
            Typical reference zone
          </span>
        </div>
        <span>Last {recent.length} readings</span>
      </div>
    </div>
  );
}

export function HealthLogSection({
  logs,
  refills,
  onAddLog,
  onDeleteLog,
  onAskPharmacist,
}: HealthLogSectionProps) {
  const [filter, setFilter] = useState<'all' | VitalType>('all');
  const [chartType, setChartType] = useState<'blood_pressure' | 'blood_sugar'>('blood_pressure');
  const [showAdd, setShowAdd] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Form state
  const [metricType, setMetricType] = useState<VitalType>('blood_pressure');
  const [systolic, setSystolic] = useState('120');
  const [diastolic, setDiastolic] = useState('80');
  const [valueInput, setValueInput] = useState('110');
  const [sugarContext, setSugarContext] = useState<SugarContext>('fasting');
  const [recordedAt, setRecordedAt] = useState(currentLocalDateTimeInput);
  const [linkedReminderId, setLinkedReminderId] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  const sortedLogs = useMemo(
    () =>
      [...logs].sort(
        (a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime()
      ),
    [logs]
  );

  const filteredLogs = useMemo(
    () => (filter === 'all' ? sortedLogs : sortedLogs.filter((l) => l.type === filter)),
    [sortedLogs, filter]
  );

  const latestBP = useMemo(
    () => sortedLogs.find((l) => l.type === 'blood_pressure') || null,
    [sortedLogs]
  );

  const latestSugar = useMemo(
    () => sortedLogs.find((l) => l.type === 'blood_sugar') || null,
    [sortedLogs]
  );

  const readingsToday = useMemo(() => {
    const todayStr = new Date().toDateString();
    return logs.filter((l) => new Date(l.recordedAt).toDateString() === todayStr).length;
  }, [logs]);

  const alertEntry = useMemo(() => {
    const twoDaysMs = 1000 * 60 * 60 * 48;
    const now = Date.now();
    return sortedLogs.find((entry) => {
      const ts = new Date(entry.recordedAt).getTime();
      if (Number.isNaN(ts) || now - ts > twoDaysMs) return false;
      return evaluateVitalStatus(entry).status === 'high_alert';
    });
  }, [sortedLogs]);

  const groupedLogs = useMemo(() => {
    const map = new Map<string, HealthLogEntry[]>();
    filteredLogs.forEach((entry) => {
      const heading = formatDayHeading(entry.recordedAt);
      const list = map.get(heading) || [];
      list.push(entry);
      map.set(heading, list);
    });
    return Array.from(map.entries());
  }, [filteredLogs]);

  const openModalWithType = (type: VitalType = 'blood_pressure') => {
    setMetricType(type);
    setRecordedAt(currentLocalDateTimeInput());
    setFormError('');
    if (type === 'blood_sugar') setValueInput('110');
    if (type === 'heart_rate') setValueInput('72');
    if (type === 'weight') setValueInput('68.0');
    setShowAdd(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!recordedAt) {
      setFormError('Select the date and time for this reading.');
      return;
    }

    const linkedReminder = refills.find((r) => r.id === linkedReminderId);

    if (metricType === 'blood_pressure') {
      const sys = Number(systolic);
      const dia = Number(diastolic);
      if (!Number.isFinite(sys) || sys < 50 || sys > 280) {
        setFormError('Enter a valid systolic reading between 50 and 280 mmHg.');
        return;
      }
      if (!Number.isFinite(dia) || dia < 30 || dia > 180) {
        setFormError('Enter a valid diastolic reading between 30 and 180 mmHg.');
        return;
      }
      if (sys <= dia) {
        setFormError('Systolic (top number) must be higher than diastolic (bottom number).');
        return;
      }
      onAddLog({
        type: 'blood_pressure',
        recordedAt,
        systolic: Math.round(sys),
        diastolic: Math.round(dia),
        linkedReminderId: linkedReminder?.id,
        linkedMedicineName: linkedReminder?.medicineName,
        notes: notes.trim() || undefined,
      });
    } else if (metricType === 'blood_sugar') {
      const val = Number(valueInput);
      if (!Number.isFinite(val) || val < 25 || val > 700) {
        setFormError('Enter a valid blood sugar reading between 25 and 700 mg/dL.');
        return;
      }
      onAddLog({
        type: 'blood_sugar',
        recordedAt,
        value: Math.round(val),
        sugarContext,
        linkedReminderId: linkedReminder?.id,
        linkedMedicineName: linkedReminder?.medicineName,
        notes: notes.trim() || undefined,
      });
    } else if (metricType === 'heart_rate') {
      const bpm = Number(valueInput);
      if (!Number.isFinite(bpm) || bpm < 30 || bpm > 230) {
        setFormError('Enter a valid heart rate between 30 and 230 bpm.');
        return;
      }
      onAddLog({
        type: 'heart_rate',
        recordedAt,
        value: Math.round(bpm),
        linkedReminderId: linkedReminder?.id,
        linkedMedicineName: linkedReminder?.medicineName,
        notes: notes.trim() || undefined,
      });
    } else {
      const kg = Number(valueInput);
      if (!Number.isFinite(kg) || kg < 10 || kg > 300) {
        setFormError('Enter a valid weight between 10 and 300 kg.');
        return;
      }
      onAddLog({
        type: 'weight',
        recordedAt,
        value: Number(kg.toFixed(1)),
        linkedReminderId: linkedReminder?.id,
        linkedMedicineName: linkedReminder?.medicineName,
        notes: notes.trim() || undefined,
      });
    }

    setNotes('');
    setLinkedReminderId('');
    setFormError('');
    setShowAdd(false);
  };

  const latestBPStatus = latestBP ? evaluateVitalStatus(latestBP) : null;
  const latestSugarStatus = latestSugar ? evaluateVitalStatus(latestSugar) : null;

  return (
    <section className="space-y-5">
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-[#0F172A]">Daily Health Log</h2>
          <p className="text-xs text-[#526174]">
            Track blood pressure, blood sugar, pulse & weight alongside your medication schedule
          </p>
        </div>
        <button
          type="button"
          onClick={() => openModalWithType('blood_pressure')}
          className="inline-flex items-center justify-center gap-2 px-4 min-h-[44px] rounded-xl bg-[#0E5A31] hover:bg-[#0A4726] text-white text-sm font-bold shrink-0 whitespace-nowrap transition-colors"
        >
          <Plus className="w-4 h-4" />
          Log Vital
        </button>
      </div>

      {/* Urgent Reading Warning (only when a recent alert reading exists) */}
      {alertEntry && (
        <div
          className="rounded-2xl bg-red-50 border border-red-300 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          role="alert"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
            <div className="space-y-0.5 text-xs text-red-950">
              <p className="font-bold">
                Recent {VITAL_META[alertEntry.type].label.toLowerCase()} reading outside typical range (
                {formatEntryValue(alertEntry)} {VITAL_META[alertEntry.type].unit})
              </p>
              <p>
                Re-check after resting 5 minutes. If you feel unwell, dizzy, or experience chest
                pain, seek urgent medical care immediately.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              onAskPharmacist(
                `${VITAL_META[alertEntry.type].label}: ${formatEntryValue(alertEntry)} ${VITAL_META[alertEntry.type].unit}`
              )
            }
            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-white border border-red-300 hover:bg-red-100 text-xs font-bold text-red-900 shrink-0 whitespace-nowrap"
          >
            <MessageSquareHeart className="w-4 h-4" />
            Ask Pharmacist
          </button>
        </div>
      )}

      {/* Summary Vital Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => openModalWithType('blood_pressure')}
          className="text-left rounded-2xl border border-line hover:border-primary-900/40 bg-white p-4 transition-colors space-y-1.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#526174] inline-flex items-center gap-1.5">
              <HeartPulse className="w-4 h-4 text-primary-900" />
              Blood Pressure
            </span>
            {latestBPStatus && (
              <span
                className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${statusBadgeClasses(
                  latestBPStatus.status
                )}`}
              >
                {latestBPStatus.label}
              </span>
            )}
          </div>
          <p className="font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
            {latestBP ? `${latestBP.systolic}/${latestBP.diastolic}` : '—'}
            <span className="text-xs font-sans font-medium text-[#64748B] ml-1.5">mmHg</span>
          </p>
          <p className="text-[11px] text-[#64748B]">
            {latestBP
              ? `${formatDayHeading(latestBP.recordedAt)} · ${formatTimeShort(latestBP.recordedAt)}`
              : 'Tap to log first reading'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => openModalWithType('blood_sugar')}
          className="text-left rounded-2xl border border-line hover:border-[#0E5A31]/40 bg-white p-4 transition-colors space-y-1.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#526174] inline-flex items-center gap-1.5">
              <Droplets className="w-4 h-4 text-[#0E5A31]" />
              Blood Sugar
            </span>
            {latestSugarStatus && (
              <span
                className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${statusBadgeClasses(
                  latestSugarStatus.status
                )}`}
              >
                {latestSugarStatus.label}
              </span>
            )}
          </div>
          <p className="font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
            {latestSugar?.value ?? '—'}
            <span className="text-xs font-sans font-medium text-[#64748B] ml-1.5">mg/dL</span>
          </p>
          <p className="text-[11px] text-[#64748B]">
            {latestSugar
              ? `${formatSugarContext(latestSugar.sugarContext)} · ${formatDayHeading(
                  latestSugar.recordedAt
                )}`
              : 'Tap to log first reading'}
          </p>
        </button>

        <div className="rounded-2xl border border-line bg-surface p-4 space-y-1.5 flex flex-col justify-between">
          <span className="text-xs font-medium text-[#526174] inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-[#0E5A31]" />
            Readings Today
          </span>
          <p className="font-mono text-2xl font-bold text-primary-900 tabular-nums">
            {readingsToday}
            <span className="text-xs font-sans font-medium text-[#526174] ml-1.5">
              of {logs.length} total
            </span>
          </p>
          <div className="flex items-center gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => openModalWithType('heart_rate')}
              className="text-[11px] font-semibold text-primary-900 hover:underline"
            >
              + Pulse
            </button>
            <span className="text-[#94A3B8]">·</span>
            <button
              type="button"
              onClick={() => openModalWithType('weight')}
              className="text-[11px] font-semibold text-primary-900 hover:underline"
            >
              + Weight
            </button>
          </div>
        </div>
      </div>

      {/* Mini Trend Chart */}
      <div className="rounded-2xl border border-line bg-white p-4 sm:p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-primary-900" />
            <h3 className="text-sm font-bold text-[#0F172A]">7-Reading Trend</h3>
          </div>
          <div className="inline-flex p-1 rounded-xl bg-surface border border-line gap-1 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setChartType('blood_pressure')}
              className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors ${
                chartType === 'blood_pressure'
                  ? 'bg-white text-primary-900 shadow-xs border border-line'
                  : 'text-[#526174]'
              }`}
            >
              Blood Pressure
            </button>
            <button
              type="button"
              onClick={() => setChartType('blood_sugar')}
              className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors ${
                chartType === 'blood_sugar'
                  ? 'bg-white text-[#0E5A31] shadow-xs border border-line'
                  : 'text-[#526174]'
              }`}
            >
              Blood Sugar
            </button>
          </div>
        </div>

        <TrendChart entries={logs} chartType={chartType} />
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {(
          [
            { id: 'all', label: 'All Metrics' },
            { id: 'blood_pressure', label: 'Blood Pressure' },
            { id: 'blood_sugar', label: 'Blood Sugar' },
            { id: 'heart_rate', label: 'Heart Rate' },
            { id: 'weight', label: 'Weight' },
          ] as { id: 'all' | VitalType; label: string }[]
        ).map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`min-h-[38px] px-3.5 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-primary-900 border-primary-900 text-white'
                  : 'bg-white border-line text-[#334155] hover:border-primary-900/40'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Entries Timeline */}
      {groupedLogs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-[#F8FAFC] py-12 px-6 text-center space-y-3">
          <HeartPulse className="w-8 h-8 text-primary-900 mx-auto" />
          <p className="text-base font-bold text-[#0F172A]">
            {filter === 'all' ? 'No health readings logged yet' : `No ${VITAL_META[filter].label.toLowerCase()} entries yet`}
          </p>
          <p className="text-xs sm:text-sm text-[#526174] max-w-md mx-auto">
            Log daily blood pressure, blood sugar, pulse, or weight to spot trends alongside your
            prescribed medicines.
          </p>
          <button
            type="button"
            onClick={() => openModalWithType(filter === 'all' ? 'blood_pressure' : filter)}
            className="inline-flex items-center gap-2 px-5 min-h-[44px] rounded-xl bg-[#0E5A31] text-white text-sm font-bold"
          >
            <Plus className="w-4 h-4" />
            Log Reading
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedLogs.map(([day, entries]) => (
            <div key={day} className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B] px-1">
                {day}
              </h3>
              <div className="rounded-2xl border border-line bg-white divide-y divide-[#EEF2F6] overflow-hidden">
                {entries.map((entry) => {
                  const meta = VITAL_META[entry.type];
                  const Icon = meta.icon;
                  const evalResult = evaluateVitalStatus(entry);
                  return (
                    <div
                      key={entry.id}
                      className="p-3.5 sm:p-4 flex items-start justify-between gap-3"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-xl ${meta.accentBg} ${meta.accentText} flex items-center justify-center shrink-0`}
                        >
                          <Icon className="w-5 h-5" />
                        </div>

                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-base font-bold text-[#0F172A] tabular-nums">
                              {formatEntryValue(entry)}{' '}
                              <span className="text-xs font-sans font-medium text-[#64748B]">
                                {meta.unit}
                              </span>
                            </span>
                            <span
                              className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${statusBadgeClasses(
                                evalResult.status
                              )}`}
                            >
                              {evalResult.label}
                            </span>
                            {entry.type === 'blood_sugar' && entry.sugarContext && (
                              <span className="text-[11px] font-medium text-[#475569] bg-surface border border-line px-2 py-0.5 rounded-md">
                                {formatSugarContext(entry.sugarContext)}
                              </span>
                            )}
                          </div>

                          <p className="text-xs text-[#64748B] tabular-nums">
                            {meta.label} · {formatTimeShort(entry.recordedAt)}
                          </p>

                          {entry.linkedMedicineName && (
                            <p className="text-xs font-medium text-primary-900 inline-flex items-center gap-1">
                              <Pill className="w-3.5 h-3.5 shrink-0" />
                              Linked to {entry.linkedMedicineName}
                            </p>
                          )}

                          {entry.notes && (
                            <p className="text-xs text-[#475569] leading-relaxed">{entry.notes}</p>
                          )}
                        </div>
                      </div>

                      <div className="shrink-0">
                        {confirmDeleteId === entry.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteLog(entry.id);
                                setConfirmDeleteId(null);
                              }}
                              className="min-h-[34px] px-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-semibold"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="min-h-[34px] px-2 rounded-lg text-[11px] font-semibold text-[#475569] hover:bg-surface"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(entry.id)}
                            aria-label={`Delete ${meta.label} reading`}
                            className="min-w-[38px] min-h-[38px] rounded-lg flex items-center justify-center text-[#64748B] hover:text-red-700 hover:bg-red-50 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Non-diagnostic Reference Note */}
      <p className="text-[11px] text-[#64748B] leading-relaxed px-1">
        Informational note: Reference ranges (typical BP &lt; 130/85 mmHg, fasting sugar 70–125
        mg/dL, post-meal &lt; 180 mg/dL) are general guides only. Always confirm personal targets
        with your doctor or a licensed pharmacist.
      </p>

      {/* Log Vital Modal */}
      {showAdd && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0F172A]/55 backdrop-blur-[2px] animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-label="Log vital reading"
          onClick={() => setShowAdd(false)}
        >
          <div
            className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-line overflow-hidden max-h-[92dvh] flex flex-col animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-line flex items-center justify-between shrink-0">
              <h2 className="text-lg font-bold text-[#0F172A]">Log Health Reading</h2>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                aria-label="Close modal"
                className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-xl text-[#334155] hover:bg-surface"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
              {/* Metric Type Selector */}
              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(VITAL_META) as VitalType[]).map((t) => {
                  const m = VITAL_META[t];
                  const Icon = m.icon;
                  const active = metricType === t;
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        setMetricType(t);
                        setFormError('');
                        if (t === 'blood_sugar') setValueInput('110');
                        if (t === 'heart_rate') setValueInput('72');
                        if (t === 'weight') setValueInput('68.0');
                      }}
                      className={`min-h-[46px] px-3 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors ${
                        active
                          ? 'bg-primary-100 border-primary-900 text-primary-900'
                          : 'bg-white border-line text-[#475569] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      {m.label}
                    </button>
                  );
                })}
              </div>

              {/* Numeric inputs */}
              {metricType === 'blood_pressure' ? (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="hl-sys" className="block text-xs font-bold text-[#0F172A] mb-1">
                      Systolic (top, mmHg)
                    </label>
                    <input
                      id="hl-sys"
                      type="number"
                      inputMode="numeric"
                      value={systolic}
                      onChange={(e) => setSystolic(e.target.value)}
                      placeholder="120"
                      className="w-full h-11 px-3.5 rounded-xl border border-line text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="hl-dia" className="block text-xs font-bold text-[#0F172A] mb-1">
                      Diastolic (bottom)
                    </label>
                    <input
                      id="hl-dia"
                      type="number"
                      inputMode="numeric"
                      value={diastolic}
                      onChange={(e) => setDiastolic(e.target.value)}
                      placeholder="80"
                      className="w-full h-11 px-3.5 rounded-xl border border-line text-sm font-mono tabular-nums"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label htmlFor="hl-val" className="block text-xs font-bold text-[#0F172A] mb-1">
                      {VITAL_META[metricType].label} ({VITAL_META[metricType].unit})
                    </label>
                    <input
                      id="hl-val"
                      type="number"
                      step={metricType === 'weight' ? '0.1' : '1'}
                      inputMode="decimal"
                      value={valueInput}
                      onChange={(e) => setValueInput(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-xl border border-line text-sm font-mono tabular-nums"
                    />
                  </div>

                  {metricType === 'blood_sugar' && (
                    <div>
                      <span className="block text-xs font-bold text-[#0F172A] mb-1.5">
                        Reading Context
                      </span>
                      <div className="grid grid-cols-3 gap-2">
                        {(['fasting', 'post_meal', 'random'] as SugarContext[]).map((ctx) => (
                          <button
                            key={ctx}
                            type="button"
                            onClick={() => setSugarContext(ctx)}
                            className={`min-h-[40px] rounded-xl border text-xs font-semibold transition-colors ${
                              sugarContext === ctx
                                ? 'bg-[#E7F4EC] border-[#0E5A31] text-[#0A4726]'
                                : 'bg-white border-line text-[#475569]'
                            }`}
                          >
                            {formatSugarContext(ctx)}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div>
                <label htmlFor="hl-time" className="block text-xs font-bold text-[#0F172A] mb-1">
                  Date & Time
                </label>
                <input
                  id="hl-time"
                  type="datetime-local"
                  value={recordedAt}
                  onChange={(e) => setRecordedAt(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-line text-sm font-mono"
                />
              </div>

              {refills.length > 0 && (
                <div>
                  <label htmlFor="hl-med" className="block text-xs font-bold text-[#0F172A] mb-1">
                    Linked Medication <span className="font-normal text-[#64748B]">(optional)</span>
                  </label>
                  <select
                    id="hl-med"
                    value={linkedReminderId}
                    onChange={(e) => setLinkedReminderId(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-line text-sm bg-white"
                  >
                    <option value="">None</option>
                    {refills.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.medicineName} ({r.reminderTime})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label htmlFor="hl-notes" className="block text-xs font-bold text-[#0F172A] mb-1">
                  Notes <span className="font-normal text-[#64748B]">(optional)</span>
                </label>
                <textarea
                  id="hl-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g., Seated 5 mins, before breakfast, felt well..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line text-sm resize-none"
                />
              </div>

              {formError && (
                <div className="rounded-xl bg-red-50 border border-red-300 px-3.5 py-2.5 flex items-center gap-2 text-xs font-medium text-red-900">
                  <AlertTriangle className="w-4 h-4 text-red-700 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-[#0E5A31] hover:bg-[#0A4726] text-white text-sm font-bold transition-colors"
              >
                Save Reading
              </button>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
