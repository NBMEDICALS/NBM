import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  FileText,
  Lock,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { HealthLogEntry, OrderRecord, PrescriptionRecord } from '../types/pharmacy';
import {
  exportPrescriptionHistoryPdf,
  type PdfExportResult,
} from '../utils/prescriptionPdfExport';

interface PrescriptionExportModalProps {
  open: boolean;
  onClose: () => void;
  prescriptions: PrescriptionRecord[];
  orders: OrderRecord[];
  healthLogs: HealthLogEntry[];
  onExportSuccess: (result: PdfExportResult) => void;
}

export function PrescriptionExportModal({
  open,
  onClose,
  prescriptions,
  orders,
  healthLogs,
  onExportSuccess,
}: PrescriptionExportModalProps) {
  const verifiedCount = prescriptions.filter((r) => r.status === 'verified').length;
  const [verifiedOnly, setVerifiedOnly] = useState(verifiedCount > 0);
  const [includeLinkedOrders, setIncludeLinkedOrders] = useState(true);
  const [includeVitalsSummary, setIncludeVitalsSummary] = useState(true);
  const [maskPatientNames, setMaskPatientNames] = useState(false);
  const [passwordProtect, setPasswordProtect] = useState(true);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);
  const [result, setResult] = useState<PdfExportResult | null>(null);

  if (!open) return null;

  const eligibleCount = verifiedOnly ? verifiedCount : prescriptions.length;

  const handleExport = async (e: FormEvent) => {
    e.preventDefault();
    if (eligibleCount === 0) {
      setError(
        verifiedOnly
          ? 'No verified prescriptions yet. Uncheck "Verified prescriptions only" to export all records.'
          : 'Upload at least one prescription before exporting a summary.'
      );
      return;
    }
    if (passwordProtect) {
      if (password.trim().length < 6) {
        setError('Use a PDF password of at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match. Please re-enter carefully.');
        return;
      }
    }

    setError('');
    setExporting(true);
    try {
      const exportResult = await exportPrescriptionHistoryPdf({
        prescriptions,
        orders,
        healthLogs,
        verifiedOnly,
        includeLinkedOrders,
        includeVitalsSummary,
        maskPatientNames,
        passwordProtect,
        password,
      });
      setResult(exportResult);
      onExportSuccess(exportResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate PDF summary right now.');
    } finally {
      setExporting(false);
    }
  };

  const resetAndClose = () => {
    setResult(null);
    setPassword('');
    setConfirmPassword('');
    setError('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0F172A]/55 backdrop-blur-[2px] animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="Export secure prescription PDF summary"
      onClick={resetAndClose}
    >
      <div
        className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-line overflow-hidden max-h-[92dvh] flex flex-col animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-line bg-surface flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-primary-900 text-white flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#0F172A]">
                Export Secure PDF Summary
              </h2>
              <p className="text-xs text-[#64748B]">
                Generated locally on your device — nothing leaves your browser
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Close export modal"
            className="min-w-[40px] min-h-[40px] rounded-xl bg-white border border-line flex items-center justify-center text-[#475569] hover:bg-[#F8FAFC]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {result ? (
          <div className="p-6 space-y-4 overflow-y-auto">
            <div className="rounded-2xl bg-[#E7F4EC] border border-[#157A42]/30 p-4 flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-[#0E5A31] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-sm font-bold text-[#0A4726]">PDF Summary Downloaded</p>
                <p className="text-xs text-[#0A4726]/90">
                  {result.exportedCount} prescription record{result.exportedCount === 1 ? '' : 's'}{' '}
                  saved to <strong className="font-mono">{result.fileName}</strong>.
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-line bg-[#F8FAFC] p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#64748B]">Reference ID</span>
                <span className="font-mono font-bold text-[#0F172A]">{result.referenceId}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#64748B]">PDF Encryption</span>
                <span
                  className={`font-semibold ${
                    result.passwordProtected ? 'text-[#0E5A31]' : 'text-amber-900'
                  }`}
                >
                  {result.passwordProtected ? 'Password Protected (Read-Only)' : 'Unencrypted'}
                </span>
              </div>
              <div className="space-y-0.5 pt-1 border-t border-[#E2E8F0]">
                <span className="text-[#64748B] block">SHA-256 Integrity Checksum</span>
                <p className="font-mono text-[11px] text-[#0F172A] break-all">
                  {result.checksum}
                </p>
              </div>
            </div>

            {result.passwordProtected && (
              <p className="text-xs text-[#475569] leading-relaxed">
                Keep the password you entered in a safe place — it is not stored by this app and will
                be required to open the PDF file.
              </p>
            )}

            <button
              type="button"
              onClick={resetAndClose}
              className="w-full min-h-[46px] rounded-xl bg-primary-900 hover:bg-primary-800 text-white text-sm font-bold"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleExport} className="p-5 space-y-4 overflow-y-auto">
            {/* Count Banner */}
            <div className="rounded-xl bg-primary-100 border border-primary-900/20 px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-primary-900">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>
                  {eligibleCount} record{eligibleCount === 1 ? '' : 's'} selected for export
                </span>
              </div>
              <span className="text-[11px] font-mono font-bold text-primary-900 tabular-nums">
                {verifiedCount} verified
              </span>
            </div>

            {/* Record Inclusion Options */}
            <div className="space-y-2.5">
              <label className="flex items-start gap-3 p-3 rounded-xl border border-line bg-white cursor-pointer hover:bg-[#F8FAFC]">
                <input
                  type="checkbox"
                  checked={verifiedOnly}
                  onChange={(e) => setVerifiedOnly(e.target.checked)}
                  className="w-4 h-4 mt-0.5 accent-[#0E5A31]"
                />
                <div className="space-y-0.5">
                  <p className="text-xs font-bold text-[#0F172A]">
                    Verified prescriptions only (Recommended)
                  </p>
                  <p className="text-[11px] text-[#64748B]">
                    Include only records cleared by a licensed pharmacist
                  </p>
                </div>
              </label>

              <label className="flex items-start gap-3 p-3 rounded-xl border border-line bg-white cursor-pointer hover:bg-[#F8FAFC]">
                <input
                  type="checkbox"
                  checked={includeLinkedOrders}
                  onChange={(e) => setIncludeLinkedOrders(e.target.checked)}
                  className="w-4 h-4 mt-0.5 accent-primary-900"
                />
                <div className="space-y-0.5">
                  <p className="text-xs font-bold text-[#0F172A]">Include linked orders & totals</p>
                  <p className="text-[11px] text-[#64748B]">
                    Attach medicine pack sizes, quantities, payment mode, and status
                  </p>
                </div>
              </label>

              <label className="flex items-start gap-3 p-3 rounded-xl border border-line bg-white cursor-pointer hover:bg-[#F8FAFC]">
                <input
                  type="checkbox"
                  checked={includeVitalsSummary}
                  onChange={(e) => setIncludeVitalsSummary(e.target.checked)}
                  className="w-4 h-4 mt-0.5 accent-primary-900"
                />
                <div className="space-y-0.5">
                  <p className="text-xs font-bold text-[#0F172A]">
                    Include recent daily vitals snapshot
                  </p>
                  <p className="text-[11px] text-[#64748B]">
                    Add up to 6 recent BP, blood sugar, pulse & weight logs for doctor visits
                  </p>
                </div>
              </label>

              <label className="flex items-start gap-3 p-3 rounded-xl border border-line bg-white cursor-pointer hover:bg-[#F8FAFC]">
                <input
                  type="checkbox"
                  checked={maskPatientNames}
                  onChange={(e) => setMaskPatientNames(e.target.checked)}
                  className="w-4 h-4 mt-0.5 accent-primary-900"
                />
                <div className="space-y-0.5">
                  <p className="text-xs font-bold text-[#0F172A]">Mask patient names</p>
                  <p className="text-[11px] text-[#64748B]">
                    Shows initials only (e.g., A**** F*****) for safer third-party sharing
                  </p>
                </div>
              </label>
            </div>

            {/* Password Encryption Section */}
            <div className="rounded-xl border border-line bg-surface p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Lock className="w-4 h-4 text-primary-900" />
                  <div>
                    <p className="text-xs font-bold text-[#0F172A]">Password-Protect PDF</p>
                    <p className="text-[11px] text-[#64748B]">
                      Encrypts the file & restricts editing/copying
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={passwordProtect}
                  aria-label="Password-protect PDF"
                  onClick={() => {
                    setPasswordProtect(!passwordProtect);
                    setError('');
                  }}
                  className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${
                    passwordProtect ? 'bg-[#0E5A31]' : 'bg-[#CBD5E1]'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                      passwordProtect ? 'translate-x-[22px]' : 'translate-x-[2px]'
                    }`}
                  />
                </button>
              </div>

              {passwordProtect && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <div>
                    <label
                      htmlFor="pdf-pw"
                      className="block text-[11px] font-bold text-[#0F172A] mb-1"
                    >
                      Open Password (min 6 chars)
                    </label>
                    <div className="relative">
                      <input
                        id="pdf-pw"
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter password"
                        autoComplete="new-password"
                        className="w-full h-10 pl-3 pr-9 rounded-lg border border-line bg-white text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A]"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label
                      htmlFor="pdf-pw-confirm"
                      className="block text-[11px] font-bold text-[#0F172A] mb-1"
                    >
                      Confirm Password
                    </label>
                    <input
                      id="pdf-pw-confirm"
                      type={showPassword ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repeat password"
                      autoComplete="new-password"
                      className="w-full h-10 px-3 rounded-lg border border-line bg-white text-xs"
                    />
                  </div>
                </div>
              )}
            </div>

            {error && (
              <div className="rounded-xl bg-red-50 border border-red-300 px-3.5 py-2.5 flex items-center gap-2 text-xs font-medium text-red-900">
                <AlertTriangle className="w-4 h-4 text-red-700 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={exporting}
              className="w-full min-h-[48px] rounded-xl bg-[#0E5A31] hover:bg-[#0A4726] disabled:opacity-60 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Download className="w-4 h-4" />
              {exporting ? 'Generating Secure PDF...' : 'Download Secure PDF Summary'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
