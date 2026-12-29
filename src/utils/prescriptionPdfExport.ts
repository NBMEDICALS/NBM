import { jsPDF } from 'jspdf';
import { evaluateVitalStatus, formatSugarContext } from '../data/pharmacyData';
import type { HealthLogEntry, OrderRecord, PrescriptionRecord } from '../types/pharmacy';

export interface PdfExportOptions {
  prescriptions: PrescriptionRecord[];
  orders: OrderRecord[];
  healthLogs: HealthLogEntry[];
  verifiedOnly: boolean;
  includeLinkedOrders: boolean;
  includeVitalsSummary: boolean;
  maskPatientNames: boolean;
  passwordProtect: boolean;
  password: string;
}

export interface PdfExportResult {
  fileName: string;
  referenceId: string;
  checksum: string;
  exportedCount: number;
  passwordProtected: boolean;
}

function pdfSafeText(input: string): string {
  return input
    .replace(/₹/g, 'Rs. ')
    .replace(/·/g, '|')
    .replace(/—|–/g, '-')
    .replace(/×/g, 'x')
    .replace(/[^\x20-\x7E\n]/g, ' ')
    .trim();
}

function maskName(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .map((part) => (part.length <= 1 ? part : `${part[0]}${'*'.repeat(Math.min(5, part.length - 1))}`))
    .join(' ');
}

function generateReferenceId(): string {
  const bytes = new Uint8Array(4);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 4; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  return `NBM-EXP-${datePart}-${hex}`;
}

function generateOwnerPassword(): string {
  const bytes = new Uint8Array(12);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 12; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function computeChecksum(payload: string): Promise<string> {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(payload);
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();
  }
  return 'UNAVAILABLE-IN-INSECURE-CONTEXT';
}

function statusLabel(status: PrescriptionRecord['status']): string {
  if (status === 'verified') return 'VERIFIED BY PHARMACIST';
  if (status === 'needs_clarification') return 'NEEDS CLARIFICATION';
  return 'UNDER PHARMACIST REVIEW';
}

function formatPayment(method?: OrderRecord['paymentMethod']): string {
  if (method === 'card') return 'Card';
  if (method === 'cod') return 'Cash on Delivery';
  return 'UPI';
}

export async function exportPrescriptionHistoryPdf(
  options: PdfExportOptions
): Promise<PdfExportResult> {
  const targetPrescriptions = options.verifiedOnly
    ? options.prescriptions.filter((rx) => rx.status === 'verified')
    : options.prescriptions;

  if (targetPrescriptions.length === 0) {
    throw new Error(
      options.verifiedOnly
        ? 'No verified prescriptions are available to export yet.'
        : 'No prescriptions are available to export.'
    );
  }

  const rxIds = new Set(targetPrescriptions.map((r) => r.id));
  const linkedOrders = options.includeLinkedOrders
    ? options.orders.filter((o) => o.prescriptionId && rxIds.has(o.prescriptionId))
    : [];
  const recentVitals = options.includeVitalsSummary
    ? [...options.healthLogs]
        .sort((a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime())
        .slice(0, 6)
    : [];

  const referenceId = generateReferenceId();
  const generatedAt = new Date().toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const canonicalPayload = JSON.stringify({
    referenceId,
    generatedAt,
    verifiedOnly: options.verifiedOnly,
    prescriptions: targetPrescriptions.map((r) => ({
      id: r.id,
      status: r.status,
      submittedAt: r.submittedAt,
      fileName: r.fileName,
      patientName: options.maskPatientNames ? maskName(r.patientName) : r.patientName,
    })),
    linkedOrderIds: linkedOrders.map((o) => o.id),
    vitalsCount: recentVitals.length,
  });

  const checksum = await computeChecksum(canonicalPayload);

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
    ...(options.passwordProtect && options.password.trim()
      ? {
          encryption: {
            userPassword: options.password.trim(),
            ownerPassword: generateOwnerPassword(),
            userPermissions: ['print'],
          },
        }
      : {}),
  });

  doc.setProperties({
    title: `New Barakkath Medicals - Prescription Summary (${referenceId})`,
    subject: 'Patient Prescription History Summary',
    author: 'New Barakkath Medicals',
    keywords: 'pharmacy, prescription, patient record, verified summary',
    creator: 'New Barakkath Medicals Patient App',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;
  const bottomLimit = pageHeight - 24;

  const drawWatermark = () => {
    doc.saveGraphicsState();
    doc.setTextColor(232, 238, 246);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(34);
    doc.text('CONFIDENTIAL - PATIENT RECORD', pageWidth / 2, pageHeight / 2, {
      align: 'center',
      angle: 35,
    });
    doc.restoreGraphicsState();
  };

  const drawHeader = (isFirstPage: boolean) => {
    doc.setFillColor(15, 61, 122); // Deep Blue #0F3D7A
    doc.rect(0, 0, pageWidth, isFirstPage ? 26 : 16, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(isFirstPage ? 15 : 10);
    doc.text('NEW BARAKKATH MEDICALS', margin, isFirstPage ? 11 : 10);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(isFirstPage ? 9 : 8);
    if (isFirstPage) {
      doc.text(
        options.verifiedOnly
          ? 'Verified Prescription History Summary - Patient Record Copy'
          : 'Complete Prescription History Summary - Patient Record Copy',
        margin,
        17.5
      );
      doc.text(`Ref: ${referenceId}`, pageWidth - margin, 11, { align: 'right' });
      doc.text(`Issued: ${pdfSafeText(generatedAt)}`, pageWidth - margin, 17.5, {
        align: 'right',
      });
    } else {
      doc.text(`Ref: ${referenceId}`, pageWidth - margin, 10, { align: 'right' });
    }
  };

  let y = 34;

  const ensureSpace = (needed: number) => {
    if (y + needed <= bottomLimit) return;
    doc.addPage();
    drawWatermark();
    drawHeader(false);
    y = 24;
  };

  drawWatermark();
  drawHeader(true);

  // Summary Metadata Strip
  doc.setFillColor(244, 247, 251);
  doc.setDrawColor(213, 221, 231);
  doc.roundedRect(margin, y, contentWidth, 18, 2.5, 2.5, 'FD');

  doc.setTextColor(82, 97, 116);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('SCOPE', margin + 4, y + 6);
  doc.text('RECORDS', margin + 52, y + 6);
  doc.text('LINKED ORDERS', margin + 88, y + 6);
  doc.text('PROTECTION', margin + 132, y + 6);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(options.verifiedOnly ? 'Verified Only' : 'All Statuses', margin + 4, y + 12.5);
  doc.text(`${targetPrescriptions.length} Prescription(s)`, margin + 52, y + 12.5);
  doc.text(`${linkedOrders.length} Order(s)`, margin + 88, y + 12.5);
  doc.setTextColor(options.passwordProtect ? 14 : 180, options.passwordProtect ? 90 : 83, options.passwordProtect ? 49 : 9);
  doc.text(options.passwordProtect ? 'Password Locked' : 'Unencrypted PDF', margin + 132, y + 12.5);

  y += 26;

  // Section 1: Prescription Records
  doc.setTextColor(15, 61, 122);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('1. Prescription History', margin, y);
  y += 4;
  doc.setDrawColor(15, 61, 122);
  doc.setLineWidth(0.4);
  doc.line(margin, y, margin + contentWidth, y);
  y += 6;

  targetPrescriptions.forEach((rx) => {
    const displayPatient = options.maskPatientNames ? maskName(rx.patientName) : rx.patientName;
    const notesLines = rx.notes ? doc.splitTextToSize(`Patient Notes: ${pdfSafeText(rx.notes)}`, contentWidth - 10) : [];
    const phNoteLines = rx.pharmacistNote
      ? doc.splitTextToSize(`Pharmacist Verification: ${pdfSafeText(rx.pharmacistNote)}`, contentWidth - 10)
      : [];
    const cardHeight = 26 + notesLines.length * 4.2 + phNoteLines.length * 4.2;

    ensureSpace(cardHeight + 4);

    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(213, 221, 231);
    doc.setLineWidth(0.3);
    doc.roundedRect(margin, y, contentWidth, cardHeight, 2, 2, 'FD');

    // Rx ID + Status badge
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text(pdfSafeText(rx.id), margin + 5, y + 7);

    const badgeText = statusLabel(rx.status);
    const badgeWidth = doc.getTextWidth(badgeText) + 1;
    if (rx.status === 'verified') {
      doc.setFillColor(231, 244, 236);
      doc.setTextColor(10, 71, 38);
    } else if (rx.status === 'needs_clarification') {
      doc.setFillColor(254, 242, 242);
      doc.setTextColor(153, 27, 27);
    } else {
      doc.setFillColor(254, 243, 199);
      doc.setTextColor(146, 64, 14);
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.roundedRect(pageWidth - margin - badgeWidth - 10, y + 2.8, badgeWidth + 5, 5.8, 1.2, 1.2, 'F');
    doc.text(badgeText, pageWidth - margin - badgeWidth - 7.5, y + 6.8);

    // Core details
    doc.setTextColor(51, 65, 85);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(`Patient: ${pdfSafeText(displayPatient)}`, margin + 5, y + 13.5);
    doc.text(`Submitted: ${pdfSafeText(rx.submittedAt)}`, margin + 88, y + 13.5);

    doc.text(`Source File: ${pdfSafeText(rx.fileName)}`, margin + 5, y + 19);
    doc.text(
      `Fulfillment: ${rx.deliveryMode === 'pickup' ? 'Store Pickup' : 'Home Delivery'}`,
      margin + 88,
      y + 19
    );

    let lineY = y + 24.5;
    if (notesLines.length > 0) {
      doc.setTextColor(71, 85, 105);
      doc.setFontSize(8);
      doc.text(notesLines, margin + 5, lineY);
      lineY += notesLines.length * 4.2;
    }
    if (phNoteLines.length > 0) {
      doc.setTextColor(rx.status === 'verified' ? 14 : 146, rx.status === 'verified' ? 90 : 64, rx.status === 'verified' ? 49 : 14);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.text(phNoteLines, margin + 5, lineY);
    }

    y += cardHeight + 4;
  });

  // Section 2: Linked Orders (Optional)
  if (linkedOrders.length > 0) {
    ensureSpace(24);
    y += 3;
    doc.setTextColor(15, 61, 122);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('2. Linked Dispensed & Active Orders', margin, y);
    y += 4;
    doc.setDrawColor(15, 61, 122);
    doc.line(margin, y, margin + contentWidth, y);
    y += 6;

    linkedOrders.forEach((order) => {
      const itemSummary = order.items
        .map((it) => `${it.quantity}x ${it.name} (${it.packSize})`)
        .join('; ');
      const itemLines = doc.splitTextToSize(pdfSafeText(itemSummary), contentWidth - 10);
      const boxH = 18 + itemLines.length * 4.2;
      ensureSpace(boxH + 4);

      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(213, 221, 231);
      doc.roundedRect(margin, y, contentWidth, boxH, 2, 2, 'FD');

      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.text(`Order #${order.id} (Linked to ${order.prescriptionId})`, margin + 5, y + 6.5);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.text(
        order.total > 0 ? pdfSafeText(`Total: Rs. ${order.total.toFixed(0)}`) : 'Total: Pending Verification',
        pageWidth - margin - 5,
        y + 6.5,
        { align: 'right' }
      );

      doc.setTextColor(82, 97, 116);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.text(
        pdfSafeText(`${order.date} | ${formatPayment(order.paymentMethod)} | Stage: ${order.stage.replace(/_/g, ' ')}`),
        margin + 5,
        y + 12
      );

      doc.setTextColor(51, 65, 85);
      doc.text(itemLines, margin + 5, y + 17);

      y += boxH + 4;
    });
  }

  // Section 3: Recent Daily Health Vitals (Optional)
  if (recentVitals.length > 0) {
    ensureSpace(26);
    y += 3;
    const sectionNum = linkedOrders.length > 0 ? 3 : 2;
    doc.setTextColor(15, 61, 122);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(`${sectionNum}. Recent Daily Health Log Snapshot`, margin, y);
    y += 4;
    doc.setDrawColor(15, 61, 122);
    doc.line(margin, y, margin + contentWidth, y);
    y += 6;

    doc.setFillColor(244, 247, 251);
    doc.rect(margin, y, contentWidth, 7, 'F');
    doc.setTextColor(51, 65, 85);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text('DATE & TIME', margin + 3, y + 4.8);
    doc.text('METRIC', margin + 45, y + 4.8);
    doc.text('READING', margin + 88, y + 4.8);
    doc.text('STATUS', margin + 124, y + 4.8);
    doc.text('LINKED MED', margin + 148, y + 4.8);
    y += 7;

    recentVitals.forEach((v) => {
      ensureSpace(9);
      const d = new Date(v.recordedAt);
      const dtLabel = Number.isNaN(d.getTime())
        ? v.recordedAt
        : d.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
      const metricLabel =
        v.type === 'blood_pressure'
          ? 'Blood Pressure'
          : v.type === 'blood_sugar'
            ? `Sugar (${formatSugarContext(v.sugarContext)})`
            : v.type === 'heart_rate'
              ? 'Heart Rate'
              : 'Weight';
      const readingLabel =
        v.type === 'blood_pressure'
          ? `${v.systolic}/${v.diastolic} mmHg`
          : v.type === 'blood_sugar'
            ? `${v.value} mg/dL`
            : v.type === 'heart_rate'
              ? `${v.value} bpm`
              : `${v.value?.toFixed(1)} kg`;
      const evalRes = evaluateVitalStatus(v);

      doc.setDrawColor(230, 236, 242);
      doc.line(margin, y + 7, margin + contentWidth, y + 7);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(51, 65, 85);
      doc.text(pdfSafeText(dtLabel), margin + 3, y + 4.8);
      doc.text(pdfSafeText(metricLabel), margin + 45, y + 4.8);
      doc.setFont('helvetica', 'bold');
      doc.text(pdfSafeText(readingLabel), margin + 88, y + 4.8);
      doc.setTextColor(evalRes.status === 'normal' ? 14 : evalRes.status === 'high_alert' ? 153 : 146, evalRes.status === 'normal' ? 90 : evalRes.status === 'high_alert' ? 27 : 64, evalRes.status === 'normal' ? 49 : evalRes.status === 'high_alert' ? 27 : 14);
      doc.text(pdfSafeText(evalRes.label), margin + 124, y + 4.8);
      doc.setTextColor(71, 85, 105);
      doc.setFont('helvetica', 'normal');
      const medLabel = v.linkedMedicineName ? pdfSafeText(v.linkedMedicineName).slice(0, 18) : '-';
      doc.text(medLabel, margin + 148, y + 4.8);
      y += 7;
    });
    y += 5;
  }

  // Verification & Security Footer Block on last page
  ensureSpace(26);
  y += 4;
  doc.setFillColor(254, 243, 199);
  doc.setDrawColor(245, 158, 11);
  doc.roundedRect(margin, y, contentWidth, 21, 2, 2, 'FD');

  doc.setTextColor(120, 53, 15);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('DOCUMENT INTEGRITY & PHARMACY DISCLAIMER', margin + 4, y + 5.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  const checksumText = `SHA-256 Digest: ${checksum.slice(0, 32)}...${checksum.slice(-12)}`;
  doc.text(checksumText, margin + 4, y + 10.2);
  const disclaimerLines = doc.splitTextToSize(
    'Generated locally in the patient browser for personal record keeping. Licensed pharmacists verify all prescription medicines before dispensing. This prototype summary is informational and not a digitally signed regulatory prescription substitute.',
    contentWidth - 8
  );
  doc.text(disclaimerLines, margin + 4, y + 14.4);

  // Page numbering footer across every page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(213, 221, 231);
    doc.line(margin, pageHeight - 13, margin + contentWidth, pageHeight - 13);
    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.text(
      `New Barakkath Medicals | Patient Record Export | ${referenceId}`,
      margin,
      pageHeight - 8
    );
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - margin, pageHeight - 8, {
      align: 'right',
    });
  }

  const fileName = `NBM-Prescription-Summary-${new Date().toISOString().slice(0, 10)}.pdf`;
  doc.save(fileName);

  return {
    fileName,
    referenceId,
    checksum,
    exportedCount: targetPrescriptions.length,
    passwordProtected: Boolean(options.passwordProtect && options.password.trim()),
  };
}
