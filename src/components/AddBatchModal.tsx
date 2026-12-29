import { X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { InventoryDosageForm } from '../types/inventory';
import type { CreateBatchInput } from '../services/inventoryService';

interface AddBatchModalProps {
  open: boolean;
  onClose: () => void;
  onSave: (input: CreateBatchInput) => Promise<void>;
}

const DOSAGE_FORMS: InventoryDosageForm[] = [
  'Tablets',
  'Capsules',
  'Syrup',
  'Cream',
  'Inhaler',
  'Eye Drops',
  'Sachet',
  'Spray',
  'Injection',
];

export function AddBatchModal({ open, onClose, onSave }: AddBatchModalProps) {
  const [medicineName, setMedicineName] = useState('');
  const [genericName, setGenericName] = useState('');
  const [dosageForm, setDosageForm] = useState<InventoryDosageForm>('Tablets');
  const [packSize, setPackSize] = useState('Strip of 10 tablets');
  const [barcode, setBarcode] = useState('');
  const [batchCode, setBatchCode] = useState('');
  const [rackLocation, setRackLocation] = useState('A1-01');
  const [supplier, setSupplier] = useState('');
  const [quantity, setQuantity] = useState('25');
  const [reorderThreshold, setReorderThreshold] = useState('15');
  const [maxStock, setMaxStock] = useState('80');
  const [unitPrice, setUnitPrice] = useState('85');
  const [expiryDate, setExpiryDate] = useState('2027-06-30');
  const [prescriptionRequired, setPrescriptionRequired] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!medicineName.trim() || !genericName.trim() || !supplier.trim()) {
      setError('Medicine name, generic name, and supplier are required.');
      return;
    }
    if (!/^[0-9A-Za-z-]{6,24}$/.test(barcode.trim())) {
      setError('Barcode must be 6–24 alphanumeric characters (no spaces).');
      return;
    }
    if (!/^[0-9A-Za-z-]{3,32}$/.test(batchCode.trim())) {
      setError('Batch code must be 3–32 alphanumeric characters (no spaces).');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(expiryDate)) {
      setError('Select a valid expiry date (YYYY-MM-DD).');
      return;
    }
    const maxVal = Number(maxStock);
    const thrVal = Number(reorderThreshold);
    if (thrVal > maxVal) {
      setError('Reorder threshold cannot exceed max stock.');
      return;
    }

    setError('');
    setSaving(true);
    try {
      await onSave({
        medicineName,
        genericName,
        dosageForm,
        packSize,
        barcode,
        batchCode,
        rackLocation,
        supplier,
        quantity: Number(quantity) || 0,
        reorderThreshold: thrVal || 0,
        maxStock: Math.max(1, maxVal || 100),
        unitPrice: Number(unitPrice) || 0,
        expiryDate,
        prescriptionRequired,
      });
      setMedicineName('');
      setGenericName('');
      setBarcode('');
      setBatchCode('');
      setSupplier('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save batch.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#111C16]/50 backdrop-blur-[2px] animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-batch-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-xl bg-white rounded-t-3xl sm:rounded-2xl border border-[#DFE7E2] max-h-[92vh] flex flex-col overflow-hidden animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#DFE7E2] flex items-center justify-between">
          <div>
            <h2 id="add-batch-title" className="text-lg font-bold text-[#111C16]">
              Receive New Inventory Batch
            </h2>
            <p className="text-xs text-[#697B71]">
              Barcode, batch code, expiry date, and reorder threshold are saved to Firestore.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close add batch modal"
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-xl text-[#46584E] hover:bg-[#F5F8F6]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-[#111C16] mb-1">Medicine Name</label>
              <input
                type="text"
                value={medicineName}
                onChange={(e) => setMedicineName(e.target.value)}
                placeholder="e.g., Azithromycin 500mg"
                className="w-full h-11 px-3 rounded-xl border border-[#DFE7E2] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#111C16] mb-1">Generic / Active</label>
              <input
                type="text"
                value={genericName}
                onChange={(e) => setGenericName(e.target.value)}
                placeholder="e.g., Azithromycin Dihydrate"
                className="w-full h-11 px-3 rounded-xl border border-[#DFE7E2] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#111C16] mb-1">EAN Barcode</label>
              <input
                type="text"
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                placeholder="8901234560111"
                className="w-full h-11 px-3 rounded-xl border border-[#DFE7E2] text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#111C16] mb-1">Batch Code</label>
              <input
                type="text"
                value={batchCode}
                onChange={(e) => setBatchCode(e.target.value)}
                placeholder="NBM-2601Z"
                className="w-full h-11 px-3 rounded-xl border border-[#DFE7E2] text-sm font-mono uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#111C16] mb-1">Dosage Form</label>
              <select
                value={dosageForm}
                onChange={(e) => setDosageForm(e.target.value as InventoryDosageForm)}
                className="w-full h-11 px-3 rounded-xl border border-[#DFE7E2] text-sm bg-white"
              >
                {DOSAGE_FORMS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#111C16] mb-1">Pack Size</label>
              <input
                type="text"
                value={packSize}
                onChange={(e) => setPackSize(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-[#DFE7E2] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#111C16] mb-1">Rack / Bin</label>
              <input
                type="text"
                value={rackLocation}
                onChange={(e) => setRackLocation(e.target.value)}
                placeholder="A2-01"
                className="w-full h-11 px-3 rounded-xl border border-[#DFE7E2] text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#111C16] mb-1">Supplier</label>
              <input
                type="text"
                value={supplier}
                onChange={(e) => setSupplier(e.target.value)}
                placeholder="PrimeMed Distributors"
                className="w-full h-11 px-3 rounded-xl border border-[#DFE7E2] text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#111C16] mb-1">Qty</label>
              <input
                type="number"
                min="0"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-[#DFE7E2] text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#111C16] mb-1">Reorder At</label>
              <input
                type="number"
                min="0"
                value={reorderThreshold}
                onChange={(e) => setReorderThreshold(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-[#DFE7E2] text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#111C16] mb-1">Max Stock</label>
              <input
                type="number"
                min="1"
                value={maxStock}
                onChange={(e) => setMaxStock(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-[#DFE7E2] text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#111C16] mb-1">Unit ₹</label>
              <input
                type="number"
                min="0"
                step="0.5"
                value={unitPrice}
                onChange={(e) => setUnitPrice(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-[#DFE7E2] text-sm font-mono tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
            <div>
              <label className="block text-xs font-semibold text-[#111C16] mb-1">Expiry Date</label>
              <input
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-[#DFE7E2] text-sm font-mono"
              />
            </div>
            <label className="flex items-center gap-2.5 text-xs font-medium text-[#111C16] pt-4 cursor-pointer">
              <input
                type="checkbox"
                checked={prescriptionRequired}
                onChange={(e) => setPrescriptionRequired(e.target.checked)}
                className="w-4 h-4 accent-[#0E5A31]"
              />
              <span>Prescription Required (Rx)</span>
            </label>
          </div>

          {error && (
            <p className="text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
              {error}
            </p>
          )}

          <div className="pt-1 flex gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 min-h-[46px] rounded-xl border border-[#DFE7E2] text-sm font-semibold text-[#46584E] hover:bg-[#F5F8F6]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 min-h-[46px] rounded-xl bg-[#0E5A31] hover:bg-[#0A4726] text-white text-sm font-semibold disabled:opacity-60"
            >
              {saving ? 'Saving batch...' : 'Save Batch'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
