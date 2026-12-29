import { jsPDF } from 'jspdf';
import type { OrderItem } from '../types/pharmacy';

export interface ReceiptStoreSettings {
  storeName: string;
  storePhone: string;
  upiId: string;
  gstin: string;
  drugLicenseNo: string;
  storeAddress: string;
}

export interface ReceiptOrderInput {
  orderNumber: string;
  dateLabel: string;
  customerName: string;
  customerPhone?: string;
  deliveryMode: 'delivery' | 'pickup';
  addressOrStore: string;
  paymentMethod?: string;
  paymentStatus?: string;
  hasRxItem?: boolean;
  rxStatus?: string;
  pharmacistNote?: string;
  items: OrderItem[];
  deliveryFee: number;
  total: number;
}

function formatInr(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `Rs. ${safe.toFixed(2)}`;
}

/**
 * Generates and downloads a GST-ready retail pharmacy tax invoice PDF.
 * Assumes medicine unit prices are GST-inclusive at 12% (6% CGST + 6% SGST)
 * as standard for most retail Indian pharmaceuticals.
 */
export function generateOrderReceiptPdf(
  order: ReceiptOrderInput,
  store: ReceiptStoreSettings
): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = 210;
  const margin = 14;
  const rightX = pageWidth - margin;
  let y = 16;

  // Store Header Band
  doc.setFillColor(15, 107, 110);
  doc.rect(margin, y - 6, pageWidth - margin * 2, 24, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(store.storeName || 'New Barakkath Medicals', margin + 5, y + 2);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  const addrLine = store.storeAddress || 'Retail Pharmacy & Surgical Counter';
  doc.text(addrLine.slice(0, 88), margin + 5, y + 8);
  const metaLine = [
    store.storePhone ? `Ph: ${store.storePhone}` : '',
    store.gstin ? `GSTIN: ${store.gstin}` : 'GSTIN: On Request',
    store.drugLicenseNo ? `DL No: ${store.drugLicenseNo}` : 'DL No: Active Counter License',
  ]
    .filter(Boolean)
    .join('   |   ');
  doc.text(metaLine, margin + 5, y + 13.5);

  y += 26;

  // Invoice Title
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('TAX INVOICE / PHARMACY CASH MEMO', margin, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Invoice #: ${order.orderNumber}`, rightX, y, { align: 'right' });
  y += 6;

  // Subtle divider
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.line(margin, y, rightX, y);
  y += 6;

  // Two-column metadata block
  const colMid = pageWidth / 2 + 4;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('BILLED TO / PATIENT', margin, y);
  doc.text('ORDER DETAILS', colMid, y);
  y += 5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text((order.customerName || 'Walk-in / App Customer').slice(0, 42), margin, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Date: ${order.dateLabel || 'Today'}`, colMid, y);
  y += 5;

  if (order.customerPhone) {
    doc.text(`Phone: ${order.customerPhone}`, margin, y);
  } else {
    doc.text(
      `Fulfilment: ${order.deliveryMode === 'pickup' ? 'Counter Pickup' : 'Home Delivery'}`,
      margin,
      y
    );
  }
  const paymentLabel =
    order.paymentMethod === 'cod'
      ? 'Cash on Delivery / Pickup'
      : order.paymentMethod === 'card'
        ? 'Card'
        : 'UPI';
  doc.text(
    `Payment: ${paymentLabel}${order.paymentStatus ? ` (${order.paymentStatus.toUpperCase()})` : ''}`,
    colMid,
    y
  );
  y += 5;

  const addrLines = doc.splitTextToSize(order.addressOrStore || 'Store Counter', 84);
  doc.text(addrLines.slice(0, 2), margin, y);

  if (order.hasRxItem) {
    const rxLabel =
      order.rxStatus === 'verified'
        ? 'Verified by Pharmacist'
        : order.rxStatus === 'needs_clarification'
          ? 'Needs Clarification'
          : 'Pending Verification';
    doc.text(`Rx Status: ${rxLabel}`, colMid, y);
  } else {
    doc.text('Rx Status: OTC / Non-Rx Order', colMid, y);
  }
  y += Math.max(addrLines.slice(0, 2).length * 4.5, 6) + 4;

  // Table header
  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y - 4.5, pageWidth - margin * 2, 8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(30, 41, 59);

  const colIdx = margin + 2;
  const colName = margin + 10;
  const colQty = 104;
  const colRate = 118;
  const colTaxable = 138;
  const colGst = 160;
  const colAmt = rightX - 2;

  doc.text('#', colIdx, y + 0.5);
  doc.text('Medicine & Pack Size', colName, y + 0.5);
  doc.text('Qty', colQty, y + 0.5, { align: 'right' });
  doc.text('Rate', colRate, y + 0.5, { align: 'right' });
  doc.text('Taxable', colTaxable, y + 0.5, { align: 'right' });
  doc.text('GST 12%', colGst, y + 0.5, { align: 'right' });
  doc.text('Amount', colAmt, y + 0.5, { align: 'right' });
  y += 8;

  // Table rows
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);

  let computedSubtotal = 0;
  order.items.forEach((item, index) => {
    if (y > 245) {
      doc.addPage();
      y = 20;
    }
    const qty = Math.max(1, Number(item.quantity) || 1);
    const rate = Math.max(0, Number(item.price) || 0);
    const lineAmt = qty * rate;
    computedSubtotal += lineAmt;
    const taxable = lineAmt / 1.12;
    const gst = lineAmt - taxable;

    doc.text(String(index + 1), colIdx, y);
    const nameText = `${item.name}${item.prescriptionRequired ? ' (Rx)' : ''}`;
    const wrappedName = doc.splitTextToSize(nameText, 82);
    doc.text(wrappedName[0], colName, y);
    doc.setFontSize(7.4);
    doc.setTextColor(100, 116, 139);
    doc.text(item.packSize || 'Standard pack', colName, y + 3.5);

    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text(String(qty), colQty, y, { align: 'right' });
    doc.text(rate.toFixed(2), colRate, y, { align: 'right' });
    doc.text(taxable.toFixed(2), colTaxable, y, { align: 'right' });
    doc.text(gst.toFixed(2), colGst, y, { align: 'right' });
    doc.text(lineAmt.toFixed(2), colAmt, y, { align: 'right' });

    y += 8;
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y - 2.5, rightX, y - 2.5);
  });

  if (order.items.length === 0) {
    doc.text('Prescription medicines to be confirmed at counter.', colName, y);
    y += 8;
  }

  // Totals summary box
  y += 4;
  const effectiveDelivery = Math.max(0, Number(order.deliveryFee) || 0);
  const effectiveTotal =
    order.total > 0 ? order.total : Math.max(0, computedSubtotal + effectiveDelivery);
  const goodsBase = Math.max(0, effectiveTotal - effectiveDelivery);
  const totalTaxable = goodsBase / 1.12;
  const totalGst = goodsBase - totalTaxable;
  const halfGst = totalGst / 2;

  const summaryX = 122;
  doc.setFontSize(8.8);
  doc.setTextColor(71, 85, 105);
  doc.text('Taxable Value (Excl. GST)', summaryX, y);
  doc.setTextColor(15, 23, 42);
  doc.text(formatInr(totalTaxable), rightX - 2, y, { align: 'right' });
  y += 5.2;

  doc.setTextColor(71, 85, 105);
  doc.text('CGST (6%)', summaryX, y);
  doc.setTextColor(15, 23, 42);
  doc.text(formatInr(halfGst), rightX - 2, y, { align: 'right' });
  y += 5.2;

  doc.setTextColor(71, 85, 105);
  doc.text('SGST (6%)', summaryX, y);
  doc.setTextColor(15, 23, 42);
  doc.text(formatInr(halfGst), rightX - 2, y, { align: 'right' });
  y += 5.2;

  doc.setTextColor(71, 85, 105);
  doc.text('Delivery Fee', summaryX, y);
  doc.setTextColor(15, 23, 42);
  doc.text(effectiveDelivery === 0 ? 'FREE' : formatInr(effectiveDelivery), rightX - 2, y, {
    align: 'right',
  });
  y += 6.5;

  doc.setFillColor(231, 244, 236);
  doc.rect(summaryX - 3, y - 4.5, rightX - summaryX + 3, 9, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(14, 90, 49);
  doc.text('Grand Total', summaryX, y + 1.2);
  doc.text(formatInr(effectiveTotal), rightX - 2, y + 1.2, { align: 'right' });

  // Pharmacist note & UPI info on the left side
  let noteY = y - 18;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(71, 85, 105);
  if (store.upiId) {
    doc.text(`UPI Pay ID: ${store.upiId}`, margin, noteY);
    noteY += 4.5;
  }
  if (order.pharmacistNote) {
    const noteLines = doc.splitTextToSize(`Note: ${order.pharmacistNote}`, 95);
    doc.text(noteLines.slice(0, 3), margin, noteY);
  }

  y += 18;

  // Signatory & Disclaimer
  doc.setDrawColor(203, 213, 225);
  doc.line(margin, y, rightX, y);
  y += 6;
  doc.setFontSize(7.8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'Prices shown are inclusive of applicable GST (estimated 12% slab; exact HSN/batch rates verified at counter).',
    margin,
    y
  );
  doc.text('Subject to local jurisdiction. Retain this invoice for returns.', margin, y + 4);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(`For ${store.storeName || 'New Barakkath Medicals'}`, rightX, y, {
    align: 'right',
  });
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text('Authorized Pharmacist / Signatory', rightX, y + 10, { align: 'right' });

  const safeNum = (order.orderNumber || 'bill').replace(/[^a-zA-Z0-9_-]/g, '');
  doc.save(`${safeNum}-gst-bill.pdf`);
}
