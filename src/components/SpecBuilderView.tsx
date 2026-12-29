import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Code2,
  Copy,
  Database,
  Download,
  FileSpreadsheet,
  Loader2,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { formatINR } from '../data/pharmacyData';
import {
  getExpiryWindow,
  type InventoryDosageForm,
  type StaffRole,
} from '../types/inventory';
import { ExpiryStatusBadge } from './InventoryBadges';

export interface GeneratedBatch {
  medicineName: string;
  genericName: string;
  dosageForm: InventoryDosageForm;
  packSize: string;
  barcode: string;
  batchCode: string;
  rackLocation: string;
  supplier: string;
  quantity: number;
  reorderThreshold: number;
  maxStock: number;
  unitPrice: number;
  expiryDate: string;
  prescriptionRequired: boolean;
  notes?: string;
}

export interface GeneratedRule {
  id: string;
  name: string;
  category: 'expiry' | 'reorder' | 'cold_chain' | 'compliance';
  triggerDays: number | null;
  condition: string;
  action: string;
  severity: 'critical' | 'warning' | 'watch';
  ownerRole: StaffRole;
  enabled: boolean;
}

export interface GeneratedCustomField {
  fieldName: string;
  type: string;
  purpose: string;
}

export interface SpecParseResult {
  summary: string;
  batches: GeneratedBatch[];
  rules: GeneratedRule[];
  customFields: GeneratedCustomField[];
}

interface SpecBuilderViewProps {
  canImportLive: boolean;
  isSignedIn: boolean;
  onImportBatches: (batches: GeneratedBatch[]) => Promise<void>;
  onSwitchToLiveAuth: () => void;
  onToast: (message: string, tone?: 'success' | 'info') => void;
}

type ArtifactTab = 'table' | 'rules' | 'schema';

const EXAMPLE_PROMPTS = [
  {
    label: 'Cold-chain & antibiotics',
    text: `Track 12 vials of Human Insulin Glargine 100 IU/ml stored in Fridge F1-02 (2°C to 8°C), batch INS-2601A, barcode 8904567123401, expires in 25 days, reorder at 8 vials, max 30, Rx required, supplier BioCold Pharma, ₹640/vial.
Also track 18 strips of Cefixime 200mg tablets (Rx), batch CFX-2509B, expires in 55 days, reorder at 20, supplier PrimeMed, ₹112/strip.
Rules: Quarantine any insulin within 30 days of expiry and require Admin review. Flag fridge stock daily to Pharmacist. At 60 days, move antibiotics to FEFO front shelf and alert distributor for credit return.`,
  },
  {
    label: 'OTC seasonal restock',
    text: `We received 40 bottles of Cetirizine Pediatric Syrup 60ml (batch CET-S26, expires in 82 days, reorder at 15, max 80, rack B2-01, ₹58) and 22 packs of Vitamin C + Zinc effervescent tablets (batch VZC-112, expires in 240 days, reorder at 12, max 60, rack C1-04, ₹145).
Rules: Alert technicians when OTC stock falls below reorder threshold. At 90 days before expiry mark batch for seasonal counter promotion. Export low-stock items for Monday supplier PO.`,
  },
  {
    label: 'Chronic cardiac & BP',
    text: `Add 9 strips of Amlodipine 5mg tablets (Rx, batch AML-2408, expires in 14 days, reorder at 25, max 100, rack A3-02, ₹38) and 35 strips of Atorvastatin 10mg (Rx, batch ATR-2510, expires in 180 days, reorder at 20, max 100, rack A3-03, ₹94).
Rules: Any chronic Rx medicine within 30 days triggers urgent replacement order and blocks auto-refill dispensing. At 60 days notify pharmacist to review supplier swap.`,
  },
];

function buildTypeScriptArtifact(
  batches: GeneratedBatch[],
  customFields: GeneratedCustomField[]
): string {
  const extra = customFields
    .map(
      (f) =>
        `  ${f.fieldName.replace(/[^a-zA-Z0-9_]/g, '') || 'customField'}?: ${
          /num|int|float/i.test(f.type)
            ? 'number'
            : /bool/i.test(f.type)
              ? 'boolean'
              : 'string'
        }; // ${f.purpose}`
    )
    .join('\n');

  return `// Generated back-office model (${batches.length} sample batch${batches.length === 1 ? '' : 'es'})
export interface PharmacyBatchRecord {
  medicineName: string;
  genericName: string;
  dosageForm: 'Tablets' | 'Capsules' | 'Syrup' | 'Cream' | 'Inhaler' | 'Eye Drops' | 'Sachet' | 'Spray' | 'Injection';
  packSize: string;
  barcode: string;
  batchCode: string;
  rackLocation: string;
  supplier: string;
  quantity: number;
  reorderThreshold: number;
  maxStock: number;
  unitPrice: number;
  expiryDate: string; // YYYY-MM-DD
  prescriptionRequired: boolean;
${extra ? extra + '\n' : ''}}`;
}

function buildCsvArtifact(batches: GeneratedBatch[]): string {
  const headers = [
    'medicineName',
    'genericName',
    'dosageForm',
    'packSize',
    'barcode',
    'batchCode',
    'rackLocation',
    'supplier',
    'quantity',
    'reorderThreshold',
    'maxStock',
    'unitPrice',
    'expiryDate',
    'prescriptionRequired',
  ];
  const rows = batches.map((b) =>
    [
      `"${b.medicineName.replace(/"/g, '""')}"`,
      `"${b.genericName.replace(/"/g, '""')}"`,
      b.dosageForm,
      `"${b.packSize.replace(/"/g, '""')}"`,
      b.barcode,
      b.batchCode,
      b.rackLocation,
      `"${b.supplier.replace(/"/g, '""')}"`,
      b.quantity,
      b.reorderThreshold,
      b.maxStock,
      b.unitPrice,
      b.expiryDate,
      b.prescriptionRequired,
    ].join(',')
  );
  return [headers.join(','), ...rows].join('\n');
}

export function SpecBuilderView({
  canImportLive,
  isSignedIn,
  onImportBatches,
  onSwitchToLiveAuth,
  onToast,
}: SpecBuilderViewProps) {
  const [description, setDescription] = useState(EXAMPLE_PROMPTS[0].text);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<SpecParseResult | null>(null);
  const [artifactTab, setArtifactTab] = useState<ArtifactTab>('table');
  const [importing, setImporting] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleGenerate = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!description.trim()) {
      setError('Enter a plain-English description of medicines, batches, or expiry rules.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const resp = await fetch('/api/inventory/parse-spec', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: description.trim() }),
      });
      const data = (await resp.json()) as SpecParseResult & { error?: string };
      if (!resp.ok) {
        throw new Error(data.error || `Request failed (${resp.status})`);
      }
      setResult(data);
      setArtifactTab('table');
      onToast(
        `Generated ${data.batches.length} batch record${data.batches.length === 1 ? '' : 's'} and ${data.rules.length} expiry/reorder rule${data.rules.length === 1 ? '' : 's'}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to parse description.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
      onToast('Copied to clipboard.');
    } catch {
      onToast('Copy blocked by browser permissions.', 'info');
    }
  };

  const handleDownload = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    onToast(`Downloaded ${filename}.`);
  };

  const handleImport = async () => {
    if (!result || result.batches.length === 0) return;
    setImporting(true);
    try {
      await onImportBatches(result.batches);
    } finally {
      setImporting(false);
    }
  };

  const updateBatchField = <K extends keyof GeneratedBatch>(
    idx: number,
    key: K,
    value: GeneratedBatch[K]
  ) => {
    setResult((prev) =>
      prev
        ? {
            ...prev,
            batches: prev.batches.map((b, i) => (i === idx ? { ...b, [key]: value } : b)),
          }
        : prev
    );
  };

  const removeBatch = (idx: number) => {
    setResult((prev) =>
      prev ? { ...prev, batches: prev.batches.filter((_, i) => i !== idx) } : prev
    );
  };

  const toggleRule = (id: string) => {
    setResult((prev) =>
      prev
        ? {
            ...prev,
            rules: prev.rules.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r)),
          }
        : prev
    );
  };

  const tsCode = useMemo(
    () => (result ? buildTypeScriptArtifact(result.batches, result.customFields) : ''),
    [result]
  );
  const csvCode = useMemo(() => (result ? buildCsvArtifact(result.batches) : ''), [result]);
  const jsonCode = useMemo(() => (result ? JSON.stringify(result, null, 2) : ''), [result]);

  return (
    <div className="space-y-6">
      {/* Intro & Input Panel */}
      <form
        onSubmit={handleGenerate}
        className="rounded-2xl border border-[#DFE7E2] bg-white p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-lg sm:text-xl font-bold text-[#111C16]">
              Plain-English Spec & Rule Builder
            </h2>
            <p className="text-xs sm:text-sm text-[#46584E]">
              Describe medicines, stock batches, storage rules, and expiry windows in plain English to generate working tables, policy rules, and exportable schemas.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#E7F4EC] text-[#0A4726] text-[11px] font-bold whitespace-nowrap shrink-0 self-start">
            <Sparkles className="w-3.5 h-3.5" />
            Back-Office Web Tool
          </span>
        </div>

        {/* Starter Templates */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-[#697B71]">Templates:</span>
          {EXAMPLE_PROMPTS.map((tpl) => (
            <button
              key={tpl.label}
              type="button"
              onClick={() => setDescription(tpl.text)}
              className="px-3 min-h-[34px] rounded-lg border border-[#DFE7E2] bg-[#F5F8F6] hover:bg-[#E7F4EC] hover:border-[#157A42]/45 text-xs font-semibold text-[#111C16] transition-colors"
            >
              {tpl.label}
            </button>
          ))}
        </div>

        <textarea
          rows={5}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Example: Add 20 strips of Azithromycin 500mg (Rx), batch AZ-2601, expires in 45 days, reorder at 15, supplier PrimeMed, rack A2-05. Alert pharmacist at 60 days and quarantine below 15 days..."
          className="w-full rounded-xl border border-[#DFE7E2] bg-[#F8FAF9] focus:bg-white p-4 text-sm text-[#111C16] leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#157A42]/25 focus:border-[#157A42] resize-y"
        />

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-medium text-red-900">
            {error}
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <p className="text-[11px] text-[#697B71] flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5 text-amber-700 shrink-0" />
            Built for back-office prototyping — always review extracted batch dates, doses, and policies before clinical use.
          </p>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-5 min-h-[46px] rounded-xl bg-[#0E5A31] hover:bg-[#0A4726] text-white text-sm font-bold transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Converting Spec...
              </>
            ) : (
              <>
                <Database className="w-4 h-4" />
                Generate Data & Rules
              </>
            )}
          </button>
        </div>
      </form>

      {/* Output Workspace */}
      {result && (
        <div className="space-y-4 animate-fade-in">
          {/* Summary + Import Action */}
          <div className="rounded-2xl border border-[#DFE7E2] bg-[#F3F9F5] p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-bold text-[#0E5A31]">
                Generated · {result.batches.length} batches · {result.rules.length} rules ·{' '}
                {result.customFields.length} extended field
                {result.customFields.length === 1 ? '' : 's'}
              </p>
              <p className="text-sm text-[#111C16] leading-relaxed">{result.summary}</p>
            </div>

            {result.batches.length > 0 && (
              <div className="shrink-0">
                {canImportLive ? (
                  <button
                    type="button"
                    disabled={importing}
                    onClick={() => void handleImport()}
                    className="inline-flex items-center gap-2 px-4 min-h-[44px] rounded-xl bg-[#0E5A31] hover:bg-[#0A4726] text-white text-xs sm:text-sm font-bold disabled:opacity-60 whitespace-nowrap"
                  >
                    {importing ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <ArrowRight className="w-4 h-4" />
                    )}
                    Import {result.batches.length} Batches to Live Stock
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onSwitchToLiveAuth}
                    className="inline-flex items-center gap-2 px-4 min-h-[44px] rounded-xl bg-white border border-[#157A42]/45 text-[#0A4726] hover:bg-[#E7F4EC] text-xs font-bold whitespace-nowrap"
                  >
                    {isSignedIn
                      ? 'Pharmacist/Admin required to import'
                      : 'Sign in to import to Live Firestore'}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Result Tabs */}
          <div className="flex items-center p-1 rounded-xl bg-[#F5F8F6] border border-[#DFE7E2] gap-1 w-full sm:w-fit overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setArtifactTab('table')}
              className={`inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-lg text-xs font-bold whitespace-nowrap ${
                artifactTab === 'table'
                  ? 'bg-white text-[#0A4726] shadow-xs border border-[#DFE7E2]'
                  : 'text-[#46584E]'
              }`}
            >
              <FileSpreadsheet className="w-4 h-4" />
              Batch Table ({result.batches.length})
            </button>
            <button
              type="button"
              onClick={() => setArtifactTab('rules')}
              className={`inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-lg text-xs font-bold whitespace-nowrap ${
                artifactTab === 'rules'
                  ? 'bg-white text-[#0A4726] shadow-xs border border-[#DFE7E2]'
                  : 'text-[#46584E]'
              }`}
            >
              <Clock className="w-4 h-4" />
              Expiry & Reorder Rules ({result.rules.length})
            </button>
            <button
              type="button"
              onClick={() => setArtifactTab('schema')}
              className={`inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-lg text-xs font-bold whitespace-nowrap ${
                artifactTab === 'schema'
                  ? 'bg-white text-[#0A4726] shadow-xs border border-[#DFE7E2]'
                  : 'text-[#46584E]'
              }`}
            >
              <Code2 className="w-4 h-4" />
              Data Layer & Exports
            </button>
          </div>

          {/* TAB 1: Editable Generated Batch Table */}
          {artifactTab === 'table' && (
            <div className="rounded-2xl border border-[#DFE7E2] bg-white overflow-hidden">
              {result.batches.length === 0 ? (
                <div className="p-8 text-center text-sm text-[#697B71]">
                  No specific medicine batches were described — check the Rules tab or add a batch line above.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-[#F5F8F6] border-b border-[#DFE7E2] text-[11px] font-bold text-[#46584E]">
                      <tr>
                        <th className="px-4 py-3">Medicine & Form</th>
                        <th className="px-3 py-3">Barcode / Batch</th>
                        <th className="px-3 py-3">Rack / Supplier</th>
                        <th className="px-3 py-3">Expiry</th>
                        <th className="px-3 py-3 text-right">Qty / Min</th>
                        <th className="px-3 py-3 text-right">Unit ₹</th>
                        <th className="px-3 py-3 text-right">Remove</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EEF3F0]">
                      {result.batches.map((b, idx) => {
                        const isLow = b.quantity <= b.reorderThreshold;
                        const expWin = getExpiryWindow(b.expiryDate);
                        return (
                          <tr
                            key={`${b.batchCode}-${idx}`}
                            className={expWin === '30' || expWin === 'expired' ? 'bg-red-50/25' : ''}
                          >
                            <td className="px-4 py-3">
                              <input
                                type="text"
                                value={b.medicineName}
                                onChange={(e) =>
                                  updateBatchField(idx, 'medicineName', e.target.value)
                                }
                                className="font-bold text-[#111C16] bg-transparent border-b border-transparent focus:border-[#157A42] focus:outline-none w-44"
                              />
                              <p className="text-[11px] text-[#697B71] mt-0.5">
                                {b.dosageForm} · {b.packSize}{' '}
                                {b.prescriptionRequired && (
                                  <span className="ml-1 inline-block rounded bg-amber-100 border border-amber-400 px-1 text-[10px] font-bold text-amber-950">
                                    Rx
                                  </span>
                                )}
                              </p>
                            </td>
                            <td className="px-3 py-3 font-mono whitespace-nowrap">
                              <p className="font-bold text-[#111C16]">{b.batchCode}</p>
                              <p className="text-[11px] text-[#697B71]">{b.barcode}</p>
                            </td>
                            <td className="px-3 py-3 whitespace-nowrap">
                              <p className="font-mono font-semibold text-[#111C16]">
                                {b.rackLocation}
                              </p>
                              <p className="text-[11px] text-[#697B71] truncate max-w-[140px]">
                                {b.supplier}
                              </p>
                            </td>
                            <td className="px-3 py-3 whitespace-nowrap space-y-1">
                              <ExpiryStatusBadge expiryDate={b.expiryDate} />
                              <input
                                type="date"
                                value={b.expiryDate}
                                onChange={(e) =>
                                  updateBatchField(idx, 'expiryDate', e.target.value)
                                }
                                className="block font-mono text-[11px] text-[#46584E] bg-transparent border-b border-[#DFE7E2] focus:border-[#157A42] focus:outline-none"
                              />
                            </td>
                            <td className="px-3 py-3 text-right whitespace-nowrap font-mono tabular-nums">
                              <div className="inline-flex items-center gap-1">
                                <input
                                  type="number"
                                  min="0"
                                  value={b.quantity}
                                  onChange={(e) =>
                                    updateBatchField(
                                      idx,
                                      'quantity',
                                      Math.max(0, Number(e.target.value) || 0)
                                    )
                                  }
                                  className={`w-12 text-right font-bold rounded border border-[#DFE7E2] px-1 py-0.5 ${
                                    isLow ? 'text-amber-900 bg-amber-50' : 'text-[#111C16]'
                                  }`}
                                />
                                <span className="text-[#697B71]">/ {b.reorderThreshold}</span>
                              </div>
                            </td>
                            <td className="px-3 py-3 text-right font-mono font-bold text-[#111C16] tabular-nums whitespace-nowrap">
                              {formatINR(b.unitPrice)}
                            </td>
                            <td className="px-3 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => removeBatch(idx)}
                                aria-label={`Remove ${b.medicineName}`}
                                className="p-1.5 rounded-lg text-[#697B71] hover:text-red-700 hover:bg-red-50"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: Extracted Policy Rules */}
          {artifactTab === 'rules' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {result.rules.map((rule) => (
                <article
                  key={rule.id}
                  className={`rounded-2xl border p-4 space-y-2.5 transition-opacity ${
                    rule.enabled
                      ? 'bg-white border-[#DFE7E2]'
                      : 'bg-[#F8FAF9] border-[#E5ECE8] opacity-65'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {rule.severity === 'critical' ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-red-700 text-white px-2 py-0.5 text-[11px] font-bold">
                          <AlertOctagon className="w-3 h-3" />
                          Critical
                        </span>
                      ) : rule.severity === 'warning' ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-amber-200 border border-amber-500 text-amber-950 px-2 py-0.5 text-[11px] font-bold">
                          <AlertTriangle className="w-3 h-3 text-amber-800" />
                          Warning
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#E7F4EC] border border-[#157A42]/35 text-[#0A4726] px-2 py-0.5 text-[11px] font-bold">
                          <CheckCircle2 className="w-3 h-3 text-[#157A42]" />
                          Watch
                        </span>
                      )}
                      {rule.triggerDays !== null && (
                        <span className="font-mono text-[11px] font-semibold text-[#46584E] tabular-nums">
                          {rule.triggerDays}d window
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleRule(rule.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                        rule.enabled
                          ? 'bg-[#E7F4EC] border-[#157A42]/30 text-[#0A4726]'
                          : 'bg-white border-[#DFE7E2] text-[#697B71]'
                      }`}
                    >
                      {rule.enabled ? 'Active' : 'Paused'}
                    </button>
                  </div>

                  <h3 className="text-sm font-bold text-[#111C16]">{rule.name}</h3>
                  <p className="text-xs text-[#46584E]">
                    <strong>When:</strong> {rule.condition}
                  </p>
                  <p className="text-xs text-[#111C16] bg-[#F5F8F6] rounded-lg px-3 py-2">
                    <strong>Action:</strong> {rule.action}
                  </p>
                  <p className="text-[11px] text-[#697B71]">
                    Category: {rule.category.replace('_', ' ')} · Owner role:{' '}
                    <span className="font-semibold text-[#111C16]">{rule.ownerRole}</span>
                  </p>
                </article>
              ))}
            </div>
          )}

          {/* TAB 3: Data Layer & Export Artifacts */}
          {artifactTab === 'schema' && (
            <div className="space-y-4">
              {result.customFields.length > 0 && (
                <div className="rounded-2xl border border-[#DFE7E2] bg-white p-4 space-y-2.5">
                  <h3 className="text-sm font-bold text-[#111C16]">Suggested Extended Fields</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                    {result.customFields.map((cf) => (
                      <div key={cf.fieldName} className="rounded-xl bg-[#F5F8F6] p-3">
                        <p className="font-mono font-bold text-[#0A4726]">
                          {cf.fieldName}: <span className="text-[#46584E]">{cf.type}</span>
                        </p>
                        <p className="text-[#46584E] mt-1">{cf.purpose}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-[#DFE7E2] bg-white overflow-hidden">
                  <div className="px-4 py-3 border-b border-[#DFE7E2] bg-[#F8FAF9] flex items-center justify-between">
                    <span className="text-xs font-bold text-[#111C16]">TypeScript Interface</span>
                    <button
                      type="button"
                      onClick={() => void handleCopy('ts', tsCode)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#DFE7E2] bg-white text-[11px] font-semibold text-[#111C16]"
                    >
                      {copiedKey === 'ts' ? (
                        <Check className="w-3.5 h-3.5 text-[#157A42]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      Copy
                    </button>
                  </div>
                  <pre className="p-4 text-[11px] font-mono text-[#111C16] overflow-x-auto max-h-72 leading-relaxed">
                    {tsCode}
                  </pre>
                </div>

                <div className="rounded-2xl border border-[#DFE7E2] bg-white overflow-hidden">
                  <div className="px-4 py-3 border-b border-[#DFE7E2] bg-[#F8FAF9] flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#111C16]">JSON & CSV Export</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          handleDownload(
                            'pharmacy-batches.csv',
                            csvCode,
                            'text/csv;charset=utf-8;'
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#DFE7E2] bg-white text-[11px] font-semibold text-[#111C16]"
                      >
                        <Download className="w-3.5 h-3.5" />
                        CSV
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleDownload('pharmacy-spec.json', jsonCode, 'application/json')
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0E5A31] text-white text-[11px] font-semibold"
                      >
                        <Download className="w-3.5 h-3.5" />
                        JSON
                      </button>
                    </div>
                  </div>
                  <pre className="p-4 text-[11px] font-mono text-[#111C16] overflow-x-auto max-h-72 leading-relaxed">
                    {jsonCode}
                  </pre>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
