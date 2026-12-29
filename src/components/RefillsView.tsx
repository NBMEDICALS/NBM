import {
  AlertTriangle,
  Bell,
  BellOff,
  Check,
  Clock,
  HeartPulse,
  Pill,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { MEDICINES } from '../data/pharmacyData';
import type { HealthLogEntry, RefillReminder } from '../types/pharmacy';
import {
  buildCheckedItemsFromCartAndRefills,
  checkDrugInteractions,
} from '../utils/drugInteractionChecker';
import { HealthLogSection } from './HealthLogSection';
import { InteractionAlertPanel } from './InteractionAlertPanel';
import { PharmacistDisclaimerBanner, RxWarningTag } from './StatusTags';
import { VoiceDoseLogger } from './VoiceDoseLogger';

interface RefillsViewProps {
  refills: RefillReminder[];
  healthLogs: HealthLogEntry[];
  initialMode?: 'combined' | 'medications' | 'vitals';
  onToggleRefill: (id: string) => void;
  onMarkDoseTaken: (id: string) => void;
  onUndoDose: (id: string) => void;
  onRequestRefill: (refill: RefillReminder) => void;
  onDeleteRefill: (id: string) => void;
  onAddRefill: (refill: Omit<RefillReminder, 'id' | 'lastTakenLabel' | 'enabled'>) => void;
  onAddHealthLog: (entry: Omit<HealthLogEntry, 'id'>) => void;
  onDeleteHealthLog: (id: string) => void;
  onAskPharmacist: (contextNote?: string) => void;
}

function estimateDaysLeft(refill: RefillReminder): string {
  const perDay =
    refill.frequency === 'Three times daily'
      ? 3
      : refill.frequency === 'Twice daily'
        ? 2
        : refill.frequency === 'Once daily'
          ? 1
          : 0;
  if (perDay === 0) return 'As needed';
  const days = Math.floor(refill.unitsRemaining / (perDay * Math.max(1, refill.unitsPerDose)));
  return days <= 0 ? '0 days left' : `~${days} day${days === 1 ? '' : 's'} left`;
}

export function RefillsView({
  refills,
  healthLogs,
  initialMode = 'combined',
  onToggleRefill,
  onMarkDoseTaken,
  onUndoDose,
  onRequestRefill,
  onDeleteRefill,
  onAddRefill,
  onAddHealthLog,
  onDeleteHealthLog,
  onAskPharmacist,
}: RefillsViewProps) {
  const [viewMode, setViewMode] = useState<'combined' | 'medications' | 'vitals'>(initialMode);
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [dosage, setDosage] = useState('');
  const [frequency, setFrequency] = useState<RefillReminder['frequency']>('Once daily');
  const [totalUnits, setTotalUnits] = useState('30');
  const [unitsRemaining, setUnitsRemaining] = useState('12');
  const [reminderTime, setReminderTime] = useState('08:30');
  const [isRx, setIsRx] = useState(true);
  const [error, setError] = useState('');

  const activeAlerts = refills.filter((r) => r.enabled).length;
  const dueCount = refills.filter(
    (r) => r.unitsRemaining <= Math.max(3, Math.round(r.totalUnits * 0.25))
  ).length;

  const refillWarnings = useMemo(() => {
    const items = buildCheckedItemsFromCartAndRefills([], MEDICINES, refills, 'refills_only');
    return checkDrugInteractions(items);
  }, [refills]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Enter the medicine name.');
      return;
    }
    if (!dosage.trim()) {
      setError('Enter dosage notes (for example, "1 tablet after dinner").');
      return;
    }
    const tot = Math.max(1, Number(totalUnits) || 30);
    const rem = Math.min(tot, Math.max(0, Number(unitsRemaining) || 0));
    onAddRefill({
      medicineName: name.trim(),
      dosage: dosage.trim(),
      frequency,
      totalUnits: tot,
      unitsRemaining: rem,
      unitsPerDose: 1,
      reminderTime,
      prescriptionRequired: isRx,
    });
    setName('');
    setDosage('');
    setTotalUnits('30');
    setUnitsRemaining('12');
    setReminderTime('08:30');
    setError('');
    setShowAdd(false);
  };

  const showMeds = viewMode === 'combined' || viewMode === 'medications';
  const showVitals = viewMode === 'combined' || viewMode === 'vitals';

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-5 sm:pt-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">Refill & Health Log</h1>
          <p className="text-xs sm:text-sm text-[#526174] mt-1">
            Medication schedules, pill-count tracking, blood pressure, and blood sugar logs
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className="inline-flex items-center justify-center gap-2 px-4 min-h-[44px] rounded-xl bg-primary-900 hover:bg-primary-950 text-white text-sm font-bold shrink-0 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Add Reminder
        </button>
      </div>

      {/* View Mode Switcher */}
      <div
        className="grid grid-cols-3 p-1 rounded-xl bg-surface border border-line gap-1"
        role="tablist"
        aria-label="Adherence and health log views"
      >
        {(
          [
            { id: 'combined', label: 'Overview', icon: Pill },
            { id: 'medications', label: `Meds (${refills.length})`, icon: Bell },
            { id: 'vitals', label: `Health Log (${healthLogs.length})`, icon: HeartPulse },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = viewMode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setViewMode(tab.id)}
              className={`min-h-[42px] px-2 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                active
                  ? 'bg-white text-primary-900 shadow-xs border border-line'
                  : 'text-[#526174] hover:text-[#0F172A]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0 hidden sm:inline" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {showMeds && (
        <section className="space-y-4">
          {/* Summary Metrics */}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-2xl border border-line bg-white p-3.5 sm:p-4">
              <p className="text-xs font-medium text-[#526174]">Tracked Meds</p>
              <p className="font-mono text-2xl font-bold text-[#0F172A] mt-1 tabular-nums">
                {refills.length}
              </p>
            </div>
            <div className="rounded-2xl border border-line bg-white p-3.5 sm:p-4">
              <p className="text-xs font-medium text-[#526174]">Active Alerts</p>
              <p className="font-mono text-2xl font-bold text-primary-900 mt-1 tabular-nums">
                {activeAlerts}
              </p>
            </div>
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3.5 sm:p-4">
              <p className="text-xs font-bold text-amber-950">Refill Due</p>
              <p className="font-mono text-2xl font-bold text-amber-950 mt-1 tabular-nums">
                {dueCount}
              </p>
            </div>
          </div>

          <VoiceDoseLogger
            refills={refills}
            onMarkDoseTaken={onMarkDoseTaken}
            onUndoDose={onUndoDose}
            onRequestRefill={onRequestRefill}
          />

          <InteractionAlertPanel
            warnings={refillWarnings}
            itemCount={refills.length}
            contextLabel="refill reminders"
            onAskPharmacist={onAskPharmacist}
          />

          {viewMode === 'combined' && (
            <h2 className="text-lg sm:text-xl font-bold text-[#0F172A] pt-1">
              Medication Schedule
            </h2>
          )}

          {/* Empty State */}
          {refills.length === 0 ? (
        <div className="rounded-2xl border border-line bg-[#F8FAFC] py-14 px-6 text-center space-y-3">
          <Pill className="w-9 h-9 text-primary-900 mx-auto" />
          <p className="text-base font-bold text-[#0F172A]">No refill reminders yet</p>
          <p className="text-sm text-[#526174] max-w-md mx-auto">
            Add daily or weekly medicines to track your pill count, receive gentle schedule reminders, and reorder before you run out.
          </p>
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-2 px-5 min-h-[46px] rounded-xl bg-primary-900 text-white text-sm font-bold"
          >
            <Plus className="w-4 h-4" />
            Add First Reminder
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {refills.map((refill) => {
            const pct = Math.min(
              100,
              Math.round((refill.unitsRemaining / Math.max(1, refill.totalUnits)) * 100)
            );
            const isEmpty = refill.unitsRemaining === 0;
            const isLow =
              !isEmpty && refill.unitsRemaining <= Math.max(3, Math.round(refill.totalUnits * 0.25));

            return (
              <article
                key={refill.id}
                className="rounded-2xl border border-line bg-white p-4 sm:p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-base font-bold text-[#0F172A]">{refill.medicineName}</h2>
                        {refill.prescriptionRequired && <RxWarningTag label="Rx" />}
                      </div>
                      <p className="text-xs font-medium text-[#334155]">
                        {refill.dosage} · {refill.frequency}
                      </p>
                      <p className="text-xs text-[#526174] flex items-center gap-1.5 font-mono tabular-nums">
                        <Clock className="w-3.5 h-3.5 text-primary-900 shrink-0" />
                        {refill.reminderTime} · Last logged: {refill.lastTakenLabel}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleRefill(refill.id)}
                        aria-label={refill.enabled ? 'Mute reminder' : 'Enable reminder'}
                        className={`min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center border transition-colors ${
                          refill.enabled
                            ? 'bg-primary-100 border-primary-900/35 text-primary-900'
                            : 'bg-surface border-line text-[#526174]'
                        }`}
                      >
                        {refill.enabled ? (
                          <Bell className="w-4 h-4" />
                        ) : (
                          <BellOff className="w-4 h-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRefill(refill.id)}
                        aria-label={`Remove ${refill.medicineName}`}
                        className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[#526174] hover:text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Pill-Count Tracker Bar */}
                  <div className="space-y-1.5 rounded-xl bg-surface border border-line p-3">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span
                        className={`font-bold inline-flex items-center gap-1 ${
                          isEmpty
                            ? 'text-red-800'
                            : isLow
                              ? 'text-amber-950'
                              : 'text-[#0A4726]'
                        }`}
                      >
                        {(isEmpty || isLow) && (
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        )}
                        {isEmpty
                          ? 'Out of pills'
                          : isLow
                            ? 'Refill due soon'
                            : 'Supply on track'}
                      </span>
                      <span className="font-mono font-bold text-[#0F172A] tabular-nums">
                        {refill.unitsRemaining} / {refill.totalUnits} pills ·{' '}
                        <span className="text-[#526174] font-normal">
                          {estimateDaysLeft(refill)}
                        </span>
                      </span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-line-strong overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          isEmpty
                            ? 'bg-red-600'
                            : isLow
                              ? 'bg-amber-500'
                              : 'bg-[#157A42]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={refill.unitsRemaining === 0}
                    onClick={() => onMarkDoseTaken(refill.id)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 rounded-xl bg-primary-100 border border-primary-900/25 text-primary-900 hover:bg-[#D5E5F8] text-xs font-bold disabled:opacity-45"
                  >
                    <Check className="w-4 h-4" />
                    Take 1 Dose
                  </button>
                  <button
                    type="button"
                    disabled={refill.unitsRemaining >= refill.totalUnits}
                    onClick={() => onUndoDose(refill.id)}
                    aria-label="Add 1 pill back"
                    className="min-w-[44px] min-h-[44px] rounded-xl border border-line bg-white hover:bg-surface text-[#334155] flex items-center justify-center disabled:opacity-40"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRequestRefill(refill)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 rounded-xl bg-[#0E5A31] hover:bg-[#0A4726] text-white text-xs font-bold transition-colors"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    1-Tap Refill
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
        </section>
      )}

      {showVitals && (
        <div className={viewMode === 'combined' ? 'pt-3 border-t border-line' : ''}>
          <HealthLogSection
            logs={healthLogs}
            refills={refills}
            onAddLog={onAddHealthLog}
            onDeleteLog={onDeleteHealthLog}
            onAskPharmacist={onAskPharmacist}
          />
        </div>
      )}

      <PharmacistDisclaimerBanner text="Reminder schedules and vital logs are personal tracking aids. Always follow the exact dosage and health targets advised by your doctor or verified by a licensed pharmacist." />

      {/* Add Reminder Modal */}
      {showAdd && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0F172A]/55 backdrop-blur-[2px] animate-fade-in"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowAdd(false)}
        >
          <div
            className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-line overflow-hidden animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-line flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#0F172A]">Add Refill Reminder</h2>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                aria-label="Close modal"
                className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-xl text-[#334155] hover:bg-surface"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#0F172A] mb-1">Medicine Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Telmisartan 40mg"
                  className="w-full h-11 px-3.5 rounded-xl border border-line text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0F172A] mb-1">Dosage Notes</label>
                <input
                  type="text"
                  value={dosage}
                  onChange={(e) => setDosage(e.target.value)}
                  placeholder="e.g., 1 tablet after breakfast"
                  className="w-full h-11 px-3.5 rounded-xl border border-line text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#0F172A] mb-1">Frequency</label>
                  <select
                    value={frequency}
                    onChange={(e) => setFrequency(e.target.value as RefillReminder['frequency'])}
                    className="w-full h-11 px-3 rounded-xl border border-line text-sm bg-white"
                  >
                    <option value="Once daily">Once daily</option>
                    <option value="Twice daily">Twice daily</option>
                    <option value="Three times daily">Three times daily</option>
                    <option value="As needed">As needed</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0F172A] mb-1">Alert Time</label>
                  <input
                    type="time"
                    value={reminderTime}
                    onChange={(e) => setReminderTime(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-line text-sm font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#0F172A] mb-1">Pills Left</label>
                  <input
                    type="number"
                    min="0"
                    value={unitsRemaining}
                    onChange={(e) => setUnitsRemaining(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-line text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0F172A] mb-1">Total in Pack</label>
                  <input
                    type="number"
                    min="1"
                    value={totalUnits}
                    onChange={(e) => setTotalUnits(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-line text-sm font-mono tabular-nums"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2.5 text-xs font-medium text-[#334155] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isRx}
                  onChange={(e) => setIsRx(e.target.checked)}
                  className="w-4 h-4 accent-primary-900"
                />
                <span>Rx required (verified before dispensing refills)</span>
              </label>
              {error && (
                <div className="rounded-xl bg-red-50 border border-red-300 px-3.5 py-2.5 flex items-center gap-2 text-xs font-medium text-red-900">
                  <AlertTriangle className="w-4 h-4 text-red-700 shrink-0" />
                  <span>{error}</span>
                </div>
              )}
              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-[#0E5A31] hover:bg-[#0A4726] text-white text-sm font-bold"
              >
                Save Reminder
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
