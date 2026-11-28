import PDFDocument from 'pdfkit';
import { formatMoney, round2 } from './money.js';

const C = { ink: '#1b3350', muted: '#5b6979', line: '#dcd6c8', accent: '#1b3350', headBg: '#f0e8d8' };
const M = 50;
const PAGE_W = 595.28;
const RIGHT = PAGE_W - M;
const COL = {
  desc: { x: M, w: 225 },
  qty: { x: 280, w: 40 },
  unit: { x: 325, w: 105 },
  amt: { x: 435, w: RIGHT - 435 },
};

// Receipt dates are stored as UTC midnight of the chosen day, so format in UTC
// to print the same day the business owner picked, whatever the server's timezone.
const formatDate = (d) =>
  new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });

/**
 * Builds the receipt PDF and resolves with a Buffer.
 * `business` needs the profile fields plus (optionally) `logoData` (Buffer).
 */
export function buildReceiptPdf({ business, receipt }) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: M,
      info: { Title: `Receipt ${receipt.receiptNumber}`, Author: business.businessName },
    });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    try {
      render(doc, business, receipt);
      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

function tableHeader(doc, y) {
  doc.rect(M, y, RIGHT - M, 22).fill(C.headBg);
  doc.font('Helvetica-Bold').fontSize(8).fillColor(C.muted);
  doc.text('DESCRIPTION', COL.desc.x + 6, y + 7, { width: COL.desc.w });
  doc.text('QTY', COL.qty.x, y + 7, { width: COL.qty.w, align: 'right' });
  doc.text('UNIT PRICE', COL.unit.x, y + 7, { width: COL.unit.w, align: 'right' });
  doc.text('AMOUNT', COL.amt.x, y + 7, { width: COL.amt.w - 6, align: 'right' });
  return y + 30;
}

function render(doc, business, receipt) {
  const money = (n) => formatMoney(n, receipt.currency);
  const pageBottom = () => doc.page.height - 130;

  // Void watermark (first page)
  if (receipt.status === 'void') {
    doc.save();
    doc.rotate(-30, { origin: [PAGE_W / 2, 400] });
    doc.font('Helvetica-Bold').fontSize(110).fillColor('#dc2626').opacity(0.12);
    doc.text('VOID', 0, 340, { width: PAGE_W, align: 'center' });
    doc.restore();
  }

  // ---- Header: logo + business details (left), receipt title (right)
  let textX = M;
  let headerBottom = M + 60;
  if (business.logoData && business.logoData.length) {
    try {
      doc.image(business.logoData, M, M, { fit: [80, 80] });
      textX = M + 95;
      headerBottom = M + 85;
    } catch {
      // unreadable logo: fall back to a text-only header
    }
  }
  const blockW = 335 - textX;
  doc.font('Helvetica-Bold').fontSize(18).fillColor(C.ink).text(business.businessName, textX, M, { width: blockW });
  doc.font('Helvetica').fontSize(9).fillColor(C.muted);
  const details = [
    [business.address, business.city].filter(Boolean).join(', '),
    business.country,
    business.phone && `Tel: ${business.phone}`,
    business.email,
    business.website,
    business.taxId && `Reg / Tax ID: ${business.taxId}`,
  ].filter(Boolean);
  details.forEach((line) => doc.text(line, textX, undefined, { width: blockW }));
  const leftBottom = doc.y;

  doc.font('Helvetica-Bold').fontSize(22).fillColor(C.accent);
  doc.text('RECEIPT', 350, M, { width: RIGHT - 350, align: 'right' });
  doc.font('Helvetica').fontSize(10).fillColor(C.ink);
  doc.text(`No: ${receipt.receiptNumber}`, 350, M + 32, { width: RIGHT - 350, align: 'right' });
  doc.text(`Date: ${formatDate(receipt.date)}`, 350, undefined, { width: RIGHT - 350, align: 'right' });

  let y = Math.max(leftBottom, headerBottom) + 18;
  doc.moveTo(M, y).lineTo(RIGHT, y).lineWidth(1).strokeColor(C.line).stroke();
  y += 16;

  // ---- Billed to / payment method
  doc.font('Helvetica-Bold').fontSize(8).fillColor(C.muted).text('BILLED TO', M, y);
  doc.font('Helvetica-Bold').fontSize(11).fillColor(C.ink).text(receipt.customerName, M, y + 13, { width: 280 });
  doc.font('Helvetica').fontSize(9).fillColor(C.muted);
  [receipt.customerEmail, receipt.customerPhone]
    .filter(Boolean)
    .forEach((line) => doc.text(line, M, undefined, { width: 280 }));
  const billedBottom = doc.y;

  doc.font('Helvetica-Bold').fontSize(8).fillColor(C.muted);
  doc.text('PAYMENT METHOD', 350, y, { width: RIGHT - 350, align: 'right' });
  doc.font('Helvetica').fontSize(11).fillColor(C.ink);
  doc.text(receipt.paymentMethod, 350, y + 13, { width: RIGHT - 350, align: 'right' });

  y = Math.max(billedBottom, y + 40) + 22;

  // ---- Items table
  y = tableHeader(doc, y);
  for (const item of receipt.items) {
    doc.font('Helvetica').fontSize(10);
    const h = Math.max(doc.heightOfString(item.description, { width: COL.desc.w - 6 }), 12);
    if (y + h + 10 > pageBottom()) {
      doc.addPage();
      y = tableHeader(doc, M);
    }
    doc.fillColor(C.ink);
    doc.text(item.description, COL.desc.x + 6, y, { width: COL.desc.w - 6 });
    doc.text(String(item.quantity), COL.qty.x, y, { width: COL.qty.w, align: 'right' });
    doc.text(money(item.unitPrice), COL.unit.x, y, { width: COL.unit.w, align: 'right' });
    doc.text(money(round2(item.quantity * item.unitPrice)), COL.amt.x, y, { width: COL.amt.w - 6, align: 'right' });
    y += h + 10;
    doc.moveTo(M, y - 5).lineTo(RIGHT, y - 5).lineWidth(0.5).strokeColor(C.line).stroke();
  }

  // ---- Totals
  if (y + 110 > pageBottom()) {
    doc.addPage();
    y = M;
  }
  y += 8;
  const rows = [['Subtotal', money(receipt.subtotal)]];
  if (receipt.discount > 0) rows.push(['Discount', `-${money(receipt.discount)}`]);
  if (receipt.taxRate > 0) rows.push([`Tax (${receipt.taxRate}%)`, money(receipt.tax)]);
  for (const [label, value] of rows) {
    doc.font('Helvetica').fontSize(10).fillColor(C.muted).text(label, 330, y, { width: 100, align: 'right' });
    doc.fillColor(C.ink).text(value, COL.amt.x, y, { width: COL.amt.w - 6, align: 'right' });
    y += 18;
  }
  doc.rect(330, y + 2, RIGHT - 330, 30).fill(C.accent);
  doc.font('Helvetica-Bold').fontSize(11).fillColor('#ffffff');
  doc.text('TOTAL PAID', 340, y + 12, { width: 80 });
  doc.text(money(receipt.total), 410, y + 12, { width: RIGHT - 410 - 8, align: 'right' });
  y += 50;

  // ---- Notes
  if (receipt.notes) {
    doc.font('Helvetica').fontSize(9);
    const h = doc.heightOfString(receipt.notes, { width: 300 });
    if (y + h + 30 > pageBottom()) {
      doc.addPage();
      y = M;
    }
    doc.font('Helvetica-Bold').fontSize(8).fillColor(C.muted).text('NOTES', M, y);
    doc.font('Helvetica').fontSize(9).fillColor(C.ink).text(receipt.notes, M, y + 13, { width: 300 });
    y += h + 30;
  }

  // ---- Customer signature (only once the customer has signed)
  if (receipt.signatureData && receipt.signatureData.length) {
    if (y + 100 > pageBottom()) {
      doc.addPage();
      y = M;
    }
    doc.font('Helvetica-Bold').fontSize(8).fillColor(C.muted).text('CUSTOMER SIGNATURE', M, y);
    try {
      doc.image(receipt.signatureData, M, y + 12, { fit: [190, 56] });
    } catch {
      // unreadable image: leave the line empty rather than failing the whole receipt
    }
    doc.moveTo(M, y + 72).lineTo(M + 200, y + 72).lineWidth(0.75).strokeColor(C.line).stroke();
    const when = receipt.signedAt ? `  ·  ${formatDate(receipt.signedAt)}` : '';
    doc.font('Helvetica').fontSize(8).fillColor(C.muted).text(`${receipt.customerName}${when}`, M, y + 77, { width: 260 });
    y += 100;
  }

  // ---- Footer
  if (y > doc.page.height - 130) doc.addPage();
  const footer = business.footerNote || 'Thank you for your business!';
  doc.font('Helvetica').fontSize(9).fillColor(C.muted);
  doc.text(footer, M, doc.page.height - 100, { width: RIGHT - M, align: 'center' });
}
