import React, { useEffect, useState } from 'react';
import { RotateCw, X, ZoomIn, ZoomOut, FileImage } from 'lucide-react';

interface RxPhotoModalProps {
  open: boolean;
  onClose: () => void;
  orderNumber: string;
  fileName: string;
  dataUrl: string | null;
  loading: boolean;
  error?: string | null;
}

export const RxPhotoModal: React.FC<RxPhotoModalProps> = ({
  open,
  onClose,
  orderNumber,
  fileName,
  dataUrl,
  loading,
  error,
}) => {
  const [zoom, setZoom] = useState<number>(1);
  const [rotation, setRotation] = useState<number>(0);

  useEffect(() => {
    if (!open) return;
    setZoom(1);
    setRotation(0);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={`Prescription photo for ${orderNumber}`}
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <h2 className="truncate text-base font-extrabold text-slate-900">
              Prescription Preview · #{orderNumber}
            </h2>
            <p className="truncate text-xs text-slate-500">
              {fileName || 'Attached prescription photo'}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(1, Number((z - 0.5).toFixed(1))))}
              disabled={!dataUrl || zoom <= 1}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-white text-slate-700 hover:bg-surface disabled:opacity-40"
              aria-label="Zoom out"
              title="Zoom out"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <span className="min-w-[3.2rem] text-center text-xs font-bold tabular-nums text-slate-700">
              {zoom.toFixed(1)}×
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.5).toFixed(1))))}
              disabled={!dataUrl || zoom >= 2.5}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-white text-slate-700 hover:bg-surface disabled:opacity-40"
              aria-label="Zoom in"
              title="Zoom in"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setRotation((r) => (r + 90) % 360)}
              disabled={!dataUrl}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-white text-slate-700 hover:bg-surface disabled:opacity-40"
              aria-label="Rotate 90 degrees"
              title="Rotate 90°"
            >
              <RotateCw className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="ml-1 flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200"
              aria-label="Close prescription preview"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex min-h-[300px] flex-1 items-center justify-center overflow-auto bg-slate-100 p-4">
          {loading ? (
            <div className="flex flex-col items-center gap-2 text-sm font-semibold text-slate-600">
              <div className="h-8 w-8 animate-spin rounded-full border-3 border-primary-900 border-t-transparent" />
              <span>Loading encrypted prescription image…</span>
            </div>
          ) : error ? (
            <div className="max-w-sm rounded-xl border border-amber-200 bg-amber-50 p-4 text-center text-sm text-amber-900">
              <FileImage className="mx-auto mb-2 h-6 w-6 text-amber-700" />
              <p className="font-bold">Preview unavailable</p>
              <p className="mt-1 text-xs">{error}</p>
            </div>
          ) : dataUrl ? (
            <div className="flex items-center justify-center p-2">
              <img
                src={dataUrl}
                alt={`Prescription for order ${orderNumber}`}
                className="max-h-[70vh] w-auto rounded-lg border border-slate-200 bg-white shadow-md transition-transform duration-150"
                style={{
                  transform: `scale(${zoom}) rotate(${rotation}deg)`,
                  transformOrigin: 'center center',
                }}
              />
            </div>
          ) : (
            <div className="max-w-sm rounded-xl border border-line bg-white p-5 text-center text-sm text-slate-600">
              <FileImage className="mx-auto mb-2 h-7 w-7 text-slate-400" />
              <p className="font-bold text-slate-800">No compressed photo attached</p>
              <p className="mt-1 text-xs">
                PDF uploads or older orders may not include a quick photo preview. Confirm medicine
                details directly with the customer.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
