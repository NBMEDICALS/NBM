import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, ExternalLink, MessageCircle, Smartphone } from 'lucide-react';
import { useLanguage } from '../utils/i18n';

interface UpiQrCardProps {
  storeName: string;
  upiId: string;
  storePhone: string;
  orderNumber: string;
  amount: number;
  whatsappMessage?: string;
}

export function buildWhatsAppHref(phone: string, text: string): string | null {
  const digits = (phone || '').replace(/[^\d]/g, '');
  if (digits.length < 10) return null;
  const fullDigits = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${fullDigits}?text=${encodeURIComponent(text)}`;
}

export const UpiQrCard: React.FC<UpiQrCardProps> = ({
  storeName,
  upiId,
  storePhone,
  orderNumber,
  amount,
  whatsappMessage,
}) => {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);

  const cleanUpi = (upiId || '').trim();
  const hasUpi = cleanUpi.includes('@');
  const safeAmount = Math.max(0, Number(amount) || 0);

  const upiUri = hasUpi
    ? `upi://pay?pa=${encodeURIComponent(cleanUpi)}&pn=${encodeURIComponent(
        storeName || 'New Barakkath Medicals'
      )}${safeAmount > 0 ? `&am=${safeAmount.toFixed(2)}` : ''}&cu=INR&tn=${encodeURIComponent(
        `Order ${orderNumber}`
      )}`
    : '';

  const waHref = buildWhatsAppHref(
    storePhone,
    whatsappMessage ||
      `Hello ${storeName || 'New Barakkath Medicals'}, I have placed Order #${orderNumber}${
        safeAmount > 0 ? ` (₹${safeAmount.toFixed(2)})` : ''
      }. Please confirm.`
  );

  const handleCopy = async () => {
    if (!hasUpi) return;
    try {
      await navigator.clipboard.writeText(cleanUpi);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored in restricted frames
    }
  };

  if (!hasUpi && !waHref) return null;

  return (
    <div className="rounded-xl border border-primary-100 bg-primary-50/60 p-3.5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        {hasUpi && (
          <div className="flex shrink-0 items-center justify-center rounded-xl border border-line bg-white p-2 shadow-xs">
            <QRCodeSVG value={upiUri} size={92} level="M" includeMargin={false} />
          </div>
        )}
        <div className="min-w-0 flex-1 space-y-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-primary-900">
              {t('upiPayHeading')}
              {safeAmount > 0 && (
                <span className="ml-1.5 tabular-nums text-slate-900">
                  · ₹{safeAmount.toFixed(2)}
                </span>
              )}
            </p>
            {hasUpi ? (
              <p className="mt-0.5 truncate font-mono text-xs font-semibold text-slate-700">
                {cleanUpi}
              </p>
            ) : (
              <p className="mt-0.5 text-xs text-slate-600">
                Store UPI ID not yet configured — pay at counter or contact pharmacy on WhatsApp.
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {hasUpi && (
              <>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-line bg-white px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-surface"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-[#0E5A31]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-primary-900" />
                  )}
                  <span>{copied ? t('copiedLabel') : t('copyUpi')}</span>
                </button>
                <a
                  href={upiUri}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-primary-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-primary-950"
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  <span>{t('openUpiApp')}</span>
                </a>
              </>
            )}
            {waHref && (
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#0E5A31] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#0A4726]"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                <span>{t('sendOrderWhatsApp')}</span>
                <ExternalLink className="h-3 w-3 opacity-80" />
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
