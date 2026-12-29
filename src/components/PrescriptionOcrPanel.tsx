import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  Minus,
  Plus,
  ScanText,
  ShoppingBag,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatINR } from '../data/pharmacyData';
import type { Medicine } from '../types/pharmacy';
import {
  matchExtractedToCatalog,
  readPrescriptionWithOcr,
  type OcrPrescriptionResult,
} from '../utils/prescriptionOcrClient';
import { RxWarningTag } from './StatusTags';

interface PrescriptionOcrPanelProps {
  dataUrl: string;
  fileType: string;
  medicines: Medicine[];
  currentPatientName: string;
  onApplyPatientName: (name: string) => void;
  onAddItemsToCart: (entries: { medicine: Medicine; quantity: number }[]) => void;
}

export function PrescriptionOcrPanel({
  dataUrl,
  fileType,
  medicines,
  currentPatientName,
  onApplyPatientName,
  onAddItemsToCart,
}: PrescriptionOcrPanelProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<OcrPrescriptionResult | null>(null);
  const [selectedIndexes, setSelectedIndexes] = useState<Set<number>>(new Set());
  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const [showRawText, setShowRawText] = useState(false);

  const enrichedItems = useMemo(() => {
    if (!result) return [];
    return result.items.map((item, index) => ({
      index,
      item,
      matchedMed: matchExtractedToCatalog(item, medicines),
    }));
  }, [result, medicines]);

  const handleScan = async () => {
    setLoading(true);
    setError('');
    try {
      const ocr = await readPrescriptionWithOcr(dataUrl, fileType, medicines);
      setResult(ocr);

      const initialSelected = new Set<number>();
      const initialQty: Record<number, number> = {};
      ocr.items.forEach((item, idx) => {
        const med = matchExtractedToCatalog(item, medicines);
        initialQty[idx] = Math.max(1, Math.min(med?.stockCount || 1, item.suggestedQty || 1));
        if (med && med.stockStatus !== 'out_of_stock' && item.confidence !== 'low') {
          initialSelected.add(idx);
        }
      });
      setSelectedIndexes(initialSelected);
      setQuantities(initialQty);

      if (ocr.patientNameDetected && !currentPatientName.trim()) {
        onApplyPatientName(ocr.patientNameDetected);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to scan prescription right now.');
    } finally {
      setLoading(false);
    }
  };

  const toggleIndex = (idx: number) => {
    setSelectedIndexes((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const adjustQty = (idx: number, delta: number, maxStock: number) => {
    setQuantities((prev) => {
      const current = prev[idx] || 1;
      return {
        ...prev,
        [idx]: Math.max(1, Math.min(Math.max(1, maxStock), current + delta)),
      };
    });
  };

  const selectedEntries = enrichedItems
    .filter(
      (e) =>
        selectedIndexes.has(e.index) &&
        e.matchedMed &&
        e.matchedMed.stockStatus !== 'out_of_stock'
    )
    .map((e) => ({
      medicine: e.matchedMed!,
      quantity: quantities[e.index] || 1,
    }));

  const handleAddSelected = () => {
    if (selectedEntries.length === 0) return;
    onAddItemsToCart(selectedEntries);
  };

  return (
    <div className="rounded-2xl border border-primary-900/25 bg-surface p-3.5 sm:p-4 space-y-3">
      {/* Header + Scan CTA */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-start gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-primary-900 text-white flex items-center justify-center shrink-0">
            <ScanText className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs sm:text-sm font-bold text-[#0F172A]">
              Prescription Text Reader (OCR)
            </h3>
            <p className="text-[11px] text-[#526174]">
              Extracts medicine names &amp; dosages so you can review and add matched items to cart
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={handleScan}
          className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-primary-900 hover:bg-primary-800 disabled:opacity-60 text-white text-xs font-bold shrink-0 whitespace-nowrap transition-colors"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Reading...
            </>
          ) : (
            <>
              <ScanText className="w-4 h-4" />
              {result ? 'Re-scan Image' : 'Extract Medicines'}
            </>
          )}
        </button>
      </div>

      {/* Error State */}
      {error && (
        <div
          className="rounded-xl bg-red-50 border border-red-300 px-3 py-2.5 flex items-start gap-2 text-xs text-red-900"
          role="alert"
        >
          <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Results */}
      {result && (
        <div className="space-y-3">
          {/* Verification Cues */}
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-semibold ${
                result.doctorStampVisible
                  ? 'bg-[#E7F4EC] border-[#157A42]/30 text-[#0A4726]'
                  : 'bg-amber-100 border-amber-300 text-amber-950'
              }`}
            >
              {result.doctorStampVisible ? (
                <CheckCircle2 className="w-3 h-3" />
              ) : (
                <AlertTriangle className="w-3 h-3" />
              )}
              {result.doctorStampVisible ? 'Doctor Stamp Visible' : 'Stamp Unclear'}
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-semibold ${
                result.dateVisible
                  ? 'bg-[#E7F4EC] border-[#157A42]/30 text-[#0A4726]'
                  : 'bg-amber-100 border-amber-300 text-amber-950'
              }`}
            >
              {result.dateVisible ? (
                <CheckCircle2 className="w-3 h-3" />
              ) : (
                <AlertTriangle className="w-3 h-3" />
              )}
              {result.dateVisible ? 'Date Visible' : 'Date Missing/Unclear'}
            </span>
          </div>

          <p className="text-[11px] text-[#475569] leading-relaxed">{result.legibilityNote}</p>

          {/* Detected Patient Name Quick Fill */}
          {result.patientNameDetected &&
            currentPatientName.trim().toLowerCase() !==
              result.patientNameDetected.trim().toLowerCase() && (
              <div className="rounded-lg bg-white border border-line px-3 py-2 flex items-center justify-between gap-2 text-xs">
                <span className="text-[#334155] truncate">
                  Detected patient: <strong>{result.patientNameDetected}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => onApplyPatientName(result.patientNameDetected!)}
                  className="text-xs font-bold text-primary-900 hover:underline shrink-0"
                >
                  Use Name
                </button>
              </div>
            )}

          {/* Extracted Medicines Checklist */}
          {enrichedItems.length === 0 ? (
            <div className="rounded-xl bg-white border border-dashed border-line p-4 text-center text-xs text-[#526174]">
              No medicines were clearly readable in this image. Try retaking the photo with better
              lighting or submit directly for manual pharmacist review.
            </div>
          ) : (
            <div className="space-y-2">
              {enrichedItems.map(({ index, item, matchedMed }) => {
                const canAdd = Boolean(matchedMed && matchedMed.stockStatus !== 'out_of_stock');
                const checked = canAdd && selectedIndexes.has(index);
                const qty = quantities[index] || 1;
                const confBadge =
                  item.confidence === 'high'
                    ? 'bg-[#E7F4EC] border-[#157A42]/30 text-[#0A4726]'
                    : item.confidence === 'medium'
                      ? 'bg-amber-100 border-amber-300 text-amber-950'
                      : 'bg-red-50 border-red-300 text-red-900';

                return (
                  <div
                    key={`${item.medicineName}-${index}`}
                    className={`rounded-xl border p-3 bg-white space-y-1.5 ${
                      checked ? 'border-[#0E5A31]/55' : 'border-line'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={!canAdd}
                        onChange={() => toggleIndex(index)}
                        aria-label={`Select ${item.medicineName}`}
                        className="w-4 h-4 mt-0.5 accent-[#0E5A31] shrink-0 disabled:opacity-40"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs sm:text-sm font-bold text-[#0F172A]">
                            {item.medicineName}
                            {item.strength ? ` ${item.strength}` : ''}
                          </span>
                          <span
                            className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded border ${confBadge}`}
                          >
                            {item.confidence}
                          </span>
                          {matchedMed?.prescriptionRequired && <RxWarningTag label="Rx" />}
                        </div>

                        <p className="text-[11px] text-[#475569]">
                          {item.dosageInstruction}
                          {item.frequency ? ` · ${item.frequency}` : ''}
                        </p>

                        {item.note && (
                          <p className="text-[11px] text-amber-900 font-medium">{item.note}</p>
                        )}

                        {matchedMed ? (
                          <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                            <div className="text-[11px]">
                              {matchedMed.stockStatus === 'out_of_stock' ? (
                                <span className="font-semibold text-red-800">
                                  Matched: {matchedMed.name} (Out of stock)
                                </span>
                              ) : (
                                <span className="font-semibold text-[#0E5A31] tabular-nums">
                                  Matched: {matchedMed.name} · {formatINR(matchedMed.price)}
                                </span>
                              )}
                            </div>

                            {canAdd && (
                              <div className="inline-flex items-center rounded-lg border border-line bg-[#F8FAFC] h-7">
                                <button
                                  type="button"
                                  onClick={() => adjustQty(index, -1, matchedMed.stockCount)}
                                  aria-label="Decrease quantity"
                                  className="w-7 h-full flex items-center justify-center text-[#334155]"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="w-6 text-center font-mono text-xs font-bold tabular-nums">
                                  {qty}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => adjustQty(index, 1, matchedMed.stockCount)}
                                  aria-label="Increase quantity"
                                  className="w-7 h-full flex items-center justify-center text-[#334155]"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>
                            )}
                          </div>
                        ) : (
                          <p className="text-[11px] text-[#64748B] font-medium">
                            Not matched in catalog — pharmacist will review &amp; confirm availability
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              {selectedEntries.length > 0 && (
                <button
                  type="button"
                  onClick={handleAddSelected}
                  className="w-full min-h-[44px] rounded-xl bg-[#0E5A31] hover:bg-[#0A4726] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <ShoppingBag className="w-4 h-4" />
                  Add {selectedEntries.length} Selected Item
                  {selectedEntries.length === 1 ? '' : 's'} to Cart
                </button>
              )}
            </div>
          )}

          {/* Raw Extracted Text */}
          {result.rawText && (
            <div className="pt-1 border-t border-line">
              <button
                type="button"
                onClick={() => setShowRawText(!showRawText)}
                className="text-[11px] font-bold text-primary-900 inline-flex items-center gap-1 hover:underline"
              >
                {showRawText ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
                {showRawText ? 'Hide raw extracted text' : 'View raw extracted text'}
              </button>
              {showRawText && (
                <pre className="mt-2 rounded-lg bg-white border border-line p-2.5 text-[11px] font-mono text-[#334155] whitespace-pre-wrap break-words max-h-36 overflow-y-auto">
                  {result.rawText}
                </pre>
              )}
            </div>
          )}

          <p className="text-[11px] text-[#526174] leading-relaxed">
            Review every extracted name and dosage carefully. OCR only drafts your cart — licensed
            pharmacists verify the original prescription before dispensing.
          </p>
        </div>
      )}
    </div>
  );
}
