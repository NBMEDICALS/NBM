import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileText,
  Focus,
  Image as ImageIcon,
  LogIn,
  ShieldCheck,
  Store,
  Truck,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react';
import type { Medicine, PrescriptionRecord } from '../types/pharmacy';
import { compressRxImage, type CompressedRxImage } from '../utils/imageCompress';
import { PrescriptionCaptureGuide } from './PrescriptionCaptureGuide';
import { PrescriptionOcrPanel } from './PrescriptionOcrPanel';
import { PharmacistDisclaimerBanner } from './StatusTags';

interface PrescriptionUploadModalProps {
  open: boolean;
  onClose: () => void;
  medicines: Medicine[];
  onSubmitPrescription: (
    record: Omit<PrescriptionRecord, 'id' | 'status' | 'submittedAt' | 'pharmacistNote'>,
    compressedAttachment?: CompressedRxImage | null
  ) => void;
  onAddOcrItemsToCart: (entries: { medicine: Medicine; quantity: number }[]) => void;
  initialNote?: string;
  initialSource?: 'camera' | 'gallery' | null;
  initialShowGuide?: boolean;
  currentUserEmail?: string | null;
  onSignInGoogle?: () => void;
}

export function PrescriptionUploadModal({
  open,
  onClose,
  medicines,
  onSubmitPrescription,
  onAddOcrItemsToCart,
  initialNote = '',
  initialSource = null,
  initialShowGuide = false,
  currentUserEmail,
  onSignInGoogle,
}: PrescriptionUploadModalProps) {
  const [patientName, setPatientName] = useState('');
  const [notes, setNotes] = useState(initialNote);
  const [deliveryMode, setDeliveryMode] = useState<'delivery' | 'pickup'>('delivery');
  const [fileName, setFileName] = useState('');
  const [fileType, setFileType] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string | undefined>(undefined);
  const [ocrDataUrl, setOcrDataUrl] = useState<string | undefined>(undefined);
  const [compressedAttachment, setCompressedAttachment] = useState<CompressedRxImage | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [showGuide, setShowGuide] = useState(initialShowGuide);
  const [showFrameCheck, setShowFrameCheck] = useState(false);
  const [error, setError] = useState('');
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open || !initialSource) return;
    const t = window.setTimeout(() => {
      if (initialSource === 'camera') cameraInputRef.current?.click();
      if (initialSource === 'gallery') galleryInputRef.current?.click();
    }, 120);
    return () => window.clearTimeout(t);
  }, [open, initialSource]);

  if (!open) return null;

  const processFile = (file: File) => {
    setError('');
    if (file.size > 6 * 1024 * 1024) {
      setError('File exceeds 6 MB limit. Please retake a smaller photo or compress the PDF.');
      return;
    }
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowed.includes(file.type)) {
      setError('Unsupported file format. Please upload a JPG, PNG, WebP photo, or PDF.');
      return;
    }
    setFileName(file.name);
    setFileType(file.type);
    setCompressedAttachment(null);
    if (file.type.startsWith('image/')) {
      setCompressing(true);
      void compressRxImage(file).then((compressed) => {
        setCompressedAttachment(compressed);
        setCompressing(false);
      });
    } else {
      setCompressing(false);
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setOcrDataUrl(reader.result);
        setPreviewUrl(file.type.startsWith('image/') ? reader.result : undefined);
      }
    };
    reader.onerror = () => setError('Could not read the selected file. Please try again.');
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!fileName) {
      setError('Attach a prescription photo or PDF using Camera or Gallery before submitting.');
      return;
    }
    if (!patientName.trim()) {
      setError('Enter the patient name printed on the prescription.');
      return;
    }
    onSubmitPrescription(
      {
        fileName,
        fileType: fileType || 'image/jpeg',
        previewUrl,
        patientName: patientName.trim(),
        notes: notes.trim(),
        deliveryMode,
      },
      compressedAttachment
    );
    setPatientName('');
    setNotes('');
    setFileName('');
    setFileType('');
    setPreviewUrl(undefined);
    setOcrDataUrl(undefined);
    setCompressedAttachment(null);
    setError('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0F172A]/55 backdrop-blur-[2px] animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-rx-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl max-h-[92vh] flex flex-col overflow-hidden border border-line animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 bg-[#CBD5E1] rounded-full mx-auto mt-2.5 sm:hidden" />

        <div className="px-5 py-4 border-b border-line flex items-center justify-between gap-3">
          <div>
            <h2 id="upload-rx-title" className="text-lg font-bold text-[#0F172A]">
              Upload Prescription
            </h2>
            <p className="text-xs text-[#526174] mt-0.5">
              Camera photo, Gallery image, or PDF · Verified by a licensed pharmacist
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close upload dialog"
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-xl text-[#334155] hover:bg-surface"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-5 py-5 space-y-4">
          {/* Hidden Native Inputs */}
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handleFileChange}
          />
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            className="hidden"
            onChange={handleFileChange}
          />

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`rounded-2xl border border-dashed p-5 text-center transition-colors ${
              isDragging
                ? 'border-primary-900 bg-primary-50'
                : fileName
                  ? 'border-[#157A42]/60 bg-[#F3F9F5]'
                  : 'border-[#94A3B8] bg-[#F8FAFC]'
            }`}
          >
            {fileName ? (
              <div className="space-y-3 text-left">
                <div className="flex items-center gap-3">
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt="Uploaded prescription preview"
                      className="w-16 h-16 rounded-xl object-cover border border-line shrink-0"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-xl bg-white border border-line flex items-center justify-center shrink-0">
                      <FileText className="w-7 h-7 text-primary-900" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-[#0F172A] truncate">{fileName}</p>
                    <p className="text-xs text-[#0E5A31] font-medium mt-0.5 flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                      {compressing
                        ? 'Preparing compact preview for pharmacist…'
                        : compressedAttachment
                          ? `Ready · Staff preview (${Math.round(compressedAttachment.sizeBytes / 1024)} KB)`
                          : 'Attached · Ready for pharmacist review'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => galleryInputRef.current?.click()}
                    className="px-3 py-2 min-h-[40px] text-xs font-bold text-primary-900 hover:bg-white rounded-lg border border-line shrink-0"
                  >
                    Replace
                  </button>
                </div>

                {previewUrl && (
                  <div className="space-y-2 pt-1 border-t border-[#157A42]/20">
                    <button
                      type="button"
                      onClick={() => setShowFrameCheck(!showFrameCheck)}
                      className="text-xs font-bold text-primary-900 inline-flex items-center gap-1.5 hover:underline"
                    >
                      <Focus className="w-3.5 h-3.5" />
                      {showFrameCheck ? 'Hide Corner & Stamp Check' : 'Check Corners & Stamp Visibility'}
                    </button>
                    {showFrameCheck && (
                      <div className="relative rounded-xl overflow-hidden bg-[#1E293B] border border-line">
                        <img
                          src={previewUrl}
                          alt="Prescription framing verification preview"
                          className="w-full max-h-60 object-contain mx-auto"
                        />
                        {/* Corner framing guides over patient's actual photo */}
                        <span className="pointer-events-none absolute top-2.5 left-2.5 w-6 h-6 border-t-[3px] border-l-[3px] border-[#4ADE80] rounded-tl-md" />
                        <span className="pointer-events-none absolute top-2.5 right-2.5 w-6 h-6 border-t-[3px] border-r-[3px] border-[#4ADE80] rounded-tr-md" />
                        <span className="pointer-events-none absolute bottom-2.5 left-2.5 w-6 h-6 border-b-[3px] border-l-[3px] border-[#4ADE80] rounded-bl-md" />
                        <span className="pointer-events-none absolute bottom-2.5 right-2.5 w-6 h-6 border-b-[3px] border-r-[3px] border-[#4ADE80] rounded-br-md" />
                        <div className="px-3 py-2 bg-[#0F172A]/85 text-[11px] text-white text-center">
                          Confirm patient name, date, medicine strength &amp; doctor stamp are legible inside the corners.
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-sm font-bold text-[#0F172A]">
                  Capture or pick a clear prescription
                </p>
                <p className="text-xs text-[#526174]">
                  Include doctor name, registration number, date, and medicine strength clearly.
                </p>
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => cameraInputRef.current?.click()}
                    className="inline-flex items-center justify-center gap-2 px-3 min-h-[46px] rounded-xl bg-primary-900 hover:bg-primary-950 text-white text-xs font-bold transition-colors"
                  >
                    <Camera className="w-4 h-4 shrink-0" />
                    Take Photo
                  </button>
                  <button
                    type="button"
                    onClick={() => galleryInputRef.current?.click()}
                    className="inline-flex items-center justify-center gap-2 px-3 min-h-[46px] rounded-xl bg-white border border-primary-900/40 text-primary-900 hover:bg-primary-50 text-xs font-bold transition-colors"
                  >
                    <ImageIcon className="w-4 h-4 shrink-0" />
                    Gallery / PDF
                  </button>
                </div>
              </div>
            )}
          </div>

          {ocrDataUrl && (
            <PrescriptionOcrPanel
              key={fileName}
              dataUrl={ocrDataUrl}
              fileType={fileType || 'image/jpeg'}
              medicines={medicines}
              currentPatientName={patientName}
              onApplyPatientName={(detected) => setPatientName(detected)}
              onAddItemsToCart={(entries) => {
                onAddOcrItemsToCart(entries);
                onClose();
              }}
            />
          )}

          {/* Interactive Capture Guide Toggle */}
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => setShowGuide(!showGuide)}
              aria-expanded={showGuide}
              className="w-full min-h-[44px] px-4 rounded-xl bg-primary-100 hover:brightness-95 border border-primary-900/20 text-xs font-bold text-primary-900 flex items-center justify-between gap-2 transition-all"
            >
              <span className="inline-flex items-center gap-2">
                <Focus className="w-4 h-4 shrink-0" />
                {showGuide
                  ? 'Hide Framing & Lighting Guide'
                  : 'How to capture a clear photo & doctor stamp'}
              </span>
              {showGuide ? (
                <ChevronUp className="w-4 h-4 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 shrink-0" />
              )}
            </button>

            {showGuide && (
              <PrescriptionCaptureGuide
                compact
                onOpenCamera={() => cameraInputRef.current?.click()}
              />
            )}
          </div>

          <div>
            <label htmlFor="rx-patient-name" className="block text-xs font-bold text-[#0F172A] mb-1.5">
              Patient Name
            </label>
            <input
              id="rx-patient-name"
              type="text"
              value={patientName}
              onChange={(e) => setPatientName(e.target.value)}
              placeholder="Name printed on the prescription"
              className="w-full h-11 px-3.5 rounded-xl border border-line bg-white text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-primary-900/25 focus:border-primary-900"
            />
          </div>

          <div>
            <span className="block text-xs font-bold text-[#0F172A] mb-1.5">Delivery Option</span>
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-surface border border-line">
              <button
                type="button"
                onClick={() => setDeliveryMode('delivery')}
                className={`flex items-center justify-center gap-2 min-h-[40px] rounded-lg text-xs font-bold transition-colors ${
                  deliveryMode === 'delivery'
                    ? 'bg-white text-primary-900 shadow-xs border border-line'
                    : 'text-[#334155]'
                }`}
              >
                <Truck className="w-4 h-4" />
                Home Delivery
              </button>
              <button
                type="button"
                onClick={() => setDeliveryMode('pickup')}
                className={`flex items-center justify-center gap-2 min-h-[40px] rounded-lg text-xs font-bold transition-colors ${
                  deliveryMode === 'pickup'
                    ? 'bg-white text-primary-900 shadow-xs border border-line'
                    : 'text-[#334155]'
                }`}
              >
                <Store className="w-4 h-4" />
                Store Pickup
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="rx-notes" className="block text-xs font-bold text-[#0F172A] mb-1.5">
              Pharmacist Notes <span className="text-[#526174] font-normal">(optional)</span>
            </label>
            <textarea
              id="rx-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Allergies, preferred pack size, or generic alternative request..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-white text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-primary-900/25 focus:border-primary-900 resize-none"
            />
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-300 px-3.5 py-2.5 flex items-start gap-2 text-xs font-medium text-red-900">
              <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <PharmacistDisclaimerBanner text="Placeholder notice: Licensed pharmacists in India verify every Rx prescription before dispensing or confirming final payable total." />

          {currentUserEmail ? (
            <div className="rounded-xl bg-[#E7F4EC] border border-[#157A42]/30 px-3 py-2 flex items-center gap-2 text-[11px] font-semibold text-[#0A4726]">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span className="truncate">
                Sending live Rx request to store as {currentUserEmail}
              </span>
            </div>
          ) : (
            onSignInGoogle && (
              <button
                type="button"
                onClick={onSignInGoogle}
                className="w-full min-h-[40px] px-3 rounded-xl bg-primary-100 hover:brightness-95 border border-primary-900/25 text-xs font-bold text-primary-900 flex items-center justify-center gap-2 transition-all"
              >
                <LogIn className="w-3.5 h-3.5" />
                Sign in with Google to send Rx directly to pharmacy
              </button>
            )
          )}

          <div className="pt-1 flex gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 min-h-[48px] rounded-xl border border-line text-sm font-bold text-[#334155] hover:bg-surface"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 min-h-[48px] rounded-xl bg-[#0E5A31] hover:bg-[#0A4726] text-white text-sm font-bold transition-colors"
            >
              {currentUserEmail ? 'Send Live Rx to Store' : 'Save Local Demo Rx'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
