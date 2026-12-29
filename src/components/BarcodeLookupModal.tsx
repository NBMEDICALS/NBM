import { Camera, CameraOff, ScanBarcode, Search, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { InventoryBatch } from '../types/inventory';

interface BarcodeLookupModalProps {
  open: boolean;
  onClose: () => void;
  batches: InventoryBatch[];
  onMatch: (code: string) => void;
}

export function BarcodeLookupModal({
  open,
  onClose,
  batches,
  onMatch,
}: BarcodeLookupModalProps) {
  const [code, setCode] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      setCameraActive(false);
      setCameraError('');
      return;
    }
    const timer = window.setTimeout(() => inputRef.current?.focus(), 80);
    return () => window.clearTimeout(timer);
  }, [open]);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const startCamera = async () => {
    setCameraError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera preview is unavailable in this browser. Type or use a handheld USB/Bluetooth scanner below.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 40);
    } catch {
      setCameraError('Camera access was blocked or unavailable. Enter barcode or batch number directly below.');
      setCameraActive(false);
    }
  };

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    stopCamera();
    onMatch(code.trim());
    setCode('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#111C16]/55 backdrop-blur-[2px] animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="scan-modal-title"
      onClick={() => {
        stopCamera();
        onClose();
      }}
    >
      <div
        className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-[#DFE7E2] overflow-hidden animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#DFE7E2] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#E7F4EC] text-[#0E5A31] flex items-center justify-center">
              <ScanBarcode className="w-5 h-5" />
            </div>
            <div>
              <h2 id="scan-modal-title" className="text-base font-bold text-[#111C16]">
                Barcode / Batch Lookup
              </h2>
              <p className="text-xs text-[#697B71]">
                Supports handheld scanner input, typing, or camera preview
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            aria-label="Close scanner"
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-xl text-[#46584E] hover:bg-[#F5F8F6]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Camera preview area */}
          <div className="rounded-2xl border border-[#DFE7E2] bg-[#111C16] relative overflow-hidden h-44 flex flex-col items-center justify-center">
            {cameraActive ? (
              <>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-6 border-2 border-[#4ADE80] rounded-xl pointer-events-none" />
                <button
                  type="button"
                  onClick={stopCamera}
                  className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/70 text-white text-xs font-semibold"
                >
                  <CameraOff className="w-3.5 h-3.5" />
                  Stop Camera
                </button>
              </>
            ) : (
              <div className="text-center px-6 space-y-2.5">
                <ScanBarcode className="w-10 h-10 text-[#4ADE80] mx-auto opacity-85" />
                <p className="text-xs text-[#E3ECE7]">
                  Scan using a Bluetooth/USB barcode gun right into the input below, or open your device camera.
                </p>
                <button
                  type="button"
                  onClick={() => void startCamera()}
                  className="inline-flex items-center gap-2 px-4 min-h-[40px] rounded-xl bg-white text-[#0A4726] text-xs font-semibold hover:bg-[#F3F9F5]"
                >
                  <Camera className="w-4 h-4" />
                  Open Camera Preview
                </button>
              </div>
            )}
          </div>

          {cameraError && (
            <p className="text-xs text-amber-950 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5">
              {cameraError}
            </p>
          )}

          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#697B71] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                ref={inputRef}
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="EAN barcode or batch code (e.g., NBM-2502P)"
                className="w-full h-12 pl-10 pr-3 rounded-xl border border-[#DFE7E2] font-mono text-sm text-[#111C16] focus:outline-none focus:ring-2 focus:ring-[#157A42]/30 focus:border-[#157A42]"
              />
            </div>
            <button
              type="submit"
              className="h-12 px-5 rounded-xl bg-[#0E5A31] hover:bg-[#0A4726] text-white text-sm font-semibold shrink-0"
            >
              Lookup
            </button>
          </form>

          {batches.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#46584E]">Quick-jump recent batches</p>
              <div className="flex flex-wrap gap-1.5">
                {batches.slice(0, 5).map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => {
                      stopCamera();
                      onMatch(b.barcode);
                      onClose();
                    }}
                    className="px-2.5 min-h-[34px] rounded-lg border border-[#DFE7E2] bg-[#F5F8F6] hover:bg-[#E7F4EC] hover:border-[#157A42]/40 font-mono text-[11px] font-medium text-[#111C16]"
                  >
                    {b.batchCode} · {b.barcode.slice(-4)}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
