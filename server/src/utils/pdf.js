import PDFDocument from 'pdfkit';
import { formatMoney, round2 } from './money.js';
import { docConfig, themeOf } from './docTypes.js';

// Three looks for every document. Colours and a few layout switches; the content is identical.
const THEMES = {
  // cream header row, navy total block: the house style
  classic: {
    ink: '#1b3350', muted: '#5b6979', line: '#dcd6c8', accent: '#1b3350',
    headBg: '#f0e8d8', headText: '#5b6979', zebra: null, band: false, totalBox: true, titleSize: 22,
  },
  // navy banner across the top, navy table header, striped rows
  modern: {
    ink: '#1b3350', muted: '#5b6979', line: '#dcd6c8', accent: '#1b3350',
    headBg: '#1b3350', headText: '#ffffff', zebra: '#f6f2e8', band: true, totalBox: true, titleSize: 26,
    bandText: '#ffffff', bandMuted: '#cfd8e3', stripe: '#f03a2a',
  },
  // white, thin rules, no fills: the quiet one
  minimal: {
    ink: '#111827', muted: '#6b7280', line: '#d1d5db', accent: '#111827',
    headBg: null, headText: '#6b7280', zebra: null, band: false, totalBox: false, titleSize: 26,
  },
};

const M = 50;
const PAGE_W = 595.28;
const RIGHT = PAGE_W - M;
const COL = {
  desc: { x: M, w: 205 },
  qty: { x: 260, w: 62 },
  unit: { x: 325, w: 105 },
  amt: { x: 435, w: RIGHT - 435 },
};
const POWERED_BY = 'Powered by Quanby Nig Ltd';

// Dates are stored as UTC midnight of the chosen day, so format in UTC
// to print the same day the business owner picked, whatever the server's timezone.
const formatDate = (d) =>
  new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });

/**
 * Builds the PDF (receipt, invoice or quotation, in the business's chosen theme) and resolves with a Buffer.
 * `business` needs the profile fields plus (optionally) `logoData` (Buffer) and `theme`.
 */
export function buildReceiptPdf({ business, receipt }) {
  return new Promise((resolve, reject) => {
    const cfg = docConfig(receipt);
    const doc = new PDFDocument({
      size: 'A4',
      margin: M,
      info: { Title: `${cfg.label} ${receipt.receiptNumber}`, Author: business.businessName },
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

function tableHeader(doc, T, y) {
  if (T.headBg) doc.rect(M, y, RIGHT - M, 22).fill(T.headBg);
  doc.font('Helvetica-Bold').fontSize(8).fillColor(T.headText);
  doc.text('DESCRIPTION', COL.desc.x + 6, y + 7, { width: COL.desc.w });
  doc.text('QTY', COL.qty.x, y + 7, { width: COL.qty.w, align: 'right' });
  doc.text('UNIT PRICE', COL.unit.x, y + 7, { width: COL.unit.w, align: 'right' });
  doc.text('AMOUNT', COL.amt.x, y + 7, { width: COL.amt.w - 6, align: 'right' });
  if (!T.headBg) doc.moveTo(M, y + 22).lineTo(RIGHT, y + 22).lineWidth(1).strokeColor(T.ink).stroke();
  return y + 30;
}

function detailLines(business) {
  return [
    [business.address, business.city].filter(Boolean).join(', '),
    business.country,
    business.phone && `Tel: ${business.phone}`,
    business.email,
    business.website,
    business.taxId && `Reg / Tax ID: ${business.taxId}`,
  ].filter(Boolean);
}

// Draws the logo (if readable) and returns the x where the business text can start.
function drawLogo(doc, business, x, y, size) {
  if (!(business.logoData && business.logoData.length)) return null;
  try {
    doc.image(business.logoData, x, y, { fit: [size, size] });
    return size;
  } catch {
    return null; // unreadable logo: fall back to a text-only header
  }
}

// Top of the page. Returns the y where the body starts.
function drawHeader(doc, T, cfg, business, receipt) {
  const rightX = 350;
  const rightW = RIGHT - rightX;
  const details = detailLines(business);

  if (T.band) {
    // navy banner, logo on a cream tile
    const lines = details.length;
    const bandH = Math.max(118, 40 + 24 + lines * 11.5);
    doc.rect(0, 0, PAGE_W, bandH).fill(T.accent);
    doc.rect(0, bandH, PAGE_W, 4).fill(T.stripe);
    let textX = M;
    const placed = (() => {
      if (!(business.logoData && business.logoData.length)) return false;
      doc.roundedRect(M, 22, 76, 76, 6).fill('#f0e8d8');
      return drawLogo(doc, business, M + 6, 28, 64) !== null;
    })();
    if (placed) textX = M + 92;
    const blockW = 335 - textX;
    doc.font('Helvetica-Bold').fontSize(17).fillColor(T.bandText).text(business.businessName, textX, 24, { width: blockW });
    doc.font('Helvetica').fontSize(9).fillColor(T.bandMuted);
    details.forEach((line) => doc.text(line, textX, undefined, { width: blockW }));
    doc.font('Helvetica-Bold').fontSize(T.titleSize).fillColor(T.bandText);
    doc.text(cfg.title, rightX, 24, { width: rightW, align: 'right' });
    doc.font('Helvetica').fontSize(10).fillColor(T.bandMuted);
    doc.text(`No: ${receipt.receiptNumber}`, rightX, 62, { width: rightW, align: 'right' });
    doc.text(`Date: ${formatDate(receipt.date)}`, rightX, undefined, { width: rightW, align: 'right' });
    return Math.max(bandH + 4, doc.y) + 26;
  }

  if (T === THEMES.minimal) {
    // title first, big and quiet; business block under it
    doc.font('Helvetica-Bold').fontSize(T.titleSize).fillColor(T.ink).text(cfg.title, M, M, { characterSpacing: 4 });
    doc.font('Helvetica').fontSize(10).fillColor(T.muted);
    doc.text(`${receipt.receiptNumber}   |   ${formatDate(receipt.date)}`, M, doc.y + 2);
    const afterTitle = doc.y + 18;

    const logoW = drawLogo(doc, business, RIGHT - 64, M, 64);
    void logoW;
    doc.font('Helvetica-Bold').fontSize(12).fillColor(T.ink).text(business.businessName, M, afterTitle, { width: 300 });
    doc.font('Helvetica').fontSize(9).fillColor(T.muted);
    details.forEach((line) => doc.text(line, M, undefined, { width: 300 }));
    const y = Math.max(doc.y, M + 70) + 16;
    doc.moveTo(M, y).lineTo(RIGHT, y).lineWidth(1.5).strokeColor(T.ink).stroke();
    return y + 16;
  }

  // classic: logo + business left, title right
  let textX = M;
  let headerBottom = M + 60;
  const placed = drawLogo(doc, business, M, M, 80);
  if (placed) {
    textX = M + 95;
    headerBottom = M + 85;
  }
  const blockW = 335 - textX;
  doc.font('Helvetica-Bold').fontSize(18).fillColor(T.ink).text(business.businessName, textX, M, { width: blockW });
  doc.font('Helvetica').fontSize(9).fillColor(T.muted);
  details.forEach((line) => doc.text(line, textX, undefined, { width: blockW }));
  const leftBottom = doc.y;

  doc.font('Helvetica-Bold').fontSize(T.titleSize).fillColor(T.accent);
  doc.text(cfg.title, rightX, M, { width: rightW, align: 'right' });
  doc.font('Helvetica').fontSize(10).fillColor(T.ink);
  doc.text(`No: ${receipt.receiptNumber}`, rightX, M + 32, { width: rightW, align: 'right' });
  doc.text(`Date: ${formatDate(receipt.date)}`, rightX, undefined, { width: rightW, align: 'right' });

  const y = Math.max(leftBottom, headerBottom) + 18;
  doc.moveTo(M, y).lineTo(RIGHT, y).lineWidth(1).strokeColor(T.line).stroke();
  return y + 16;
}

function render(doc, business, receipt) {
  const T = THEMES[themeOf(business)];
  const cfg = docConfig(receipt);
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

  let y = drawHeader(doc, T, cfg, business, receipt);

  // ---- Billed to / payment method (receipts) or due date (invoices, quotations)
  doc.font('Helvetica-Bold').fontSize(8).fillColor(T.muted).text(cfg.toLabel, M, y);
  doc.font('Helvetica-Bold').fontSize(11).fillColor(T.ink).text(receipt.customerName, M, y + 13, { width: 280 });
  doc.font('Helvetica').fontSize(9).fillColor(T.muted);
  [receipt.customerEmail, receipt.customerPhone]
    .filter(Boolean)
    .forEach((line) => doc.text(line, M, undefined, { width: 280 }));
  const billedBottom = doc.y;

  const sideLabel = cfg.dateLabel || 'PAYMENT METHOD';
  const sideValue = cfg.dateLabel ? (receipt.dueDate ? formatDate(receipt.dueDate) : null) : receipt.paymentMethod;
  if (sideValue) {
    doc.font('Helvetica-Bold').fontSize(8).fillColor(T.muted);
    doc.text(sideLabel, 350, y, { width: RIGHT - 350, align: 'right' });
    doc.font('Helvetica').fontSize(11).fillColor(T.ink);
    doc.text(sideValue, 350, y + 13, { width: RIGHT - 350, align: 'right' });
  }

  y = Math.max(billedBottom, y + 40) + 22;

  // ---- Items table
  y = tableHeader(doc, T, y);
  let rowNo = 0;
  for (const item of receipt.items) {
    doc.font('Helvetica').fontSize(10);
    const h = Math.max(doc.heightOfString(item.description, { width: COL.desc.w - 6 }), 12);
    if (y + h + 10 > pageBottom()) {
      doc.addPage();
      y = tableHeader(doc, T, M);
    }
    if (T.zebra && rowNo % 2 === 1) doc.rect(M, y - 5, RIGHT - M, h + 10).fill(T.zebra);
    doc.font('Helvetica').fontSize(10).fillColor(T.ink);
    doc.text(item.description, COL.desc.x + 6, y, { width: COL.desc.w - 6 });
    doc.text(item.unit ? `${item.quantity} ${item.unit}` : String(item.quantity), COL.qty.x, y, { width: COL.qty.w, align: 'right' });
    doc.text(money(item.unitPrice), COL.unit.x, y, { width: COL.unit.w, align: 'right' });
    doc.text(money(round2(item.quantity * item.unitPrice)), COL.amt.x, y, { width: COL.amt.w - 6, align: 'right' });
    y += h + 10;
    if (!T.zebra) doc.moveTo(M, y - 5).lineTo(RIGHT, y - 5).lineWidth(0.5).strokeColor(T.line).stroke();
    rowNo += 1;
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
    doc.font('Helvetica').fontSize(10).fillColor(T.muted).text(label, 330, y, { width: 100, align: 'right' });
    doc.fillColor(T.ink).text(value, COL.amt.x, y, { width: COL.amt.w - 6, align: 'right' });
    y += 18;
  }
  if (T.totalBox) {
    doc.rect(330, y + 2, RIGHT - 330, 30).fill(T.accent);
    doc.font('Helvetica-Bold').fontSize(11).fillColor('#ffffff');
    doc.text(cfg.totalLabel, 340, y + 12, { width: 90 });
    doc.text(money(receipt.total), 420, y + 12, { width: RIGHT - 420 - 8, align: 'right' });
    y += 50;
  } else {
    doc.moveTo(330, y + 4).lineTo(RIGHT, y + 4).lineWidth(1).strokeColor(T.ink).stroke();
    doc.font('Helvetica-Bold').fontSize(9).fillColor(T.muted).text(cfg.totalLabel, 330, y + 14, { width: 100 });
    doc.font('Helvetica-Bold').fontSize(16).fillColor(T.ink);
    doc.text(money(receipt.total), 400, y + 11, { width: RIGHT - 400, align: 'right' });
    doc.moveTo(330, y + 36).lineTo(RIGHT, y + 36).lineWidth(1).strokeColor(T.ink).stroke();
    y += 54;
  }

  // ---- Notes
  if (receipt.notes) {
    doc.font('Helvetica').fontSize(9);
    const h = doc.heightOfString(receipt.notes, { width: 300 });
    if (y + h + 30 > pageBottom()) {
      doc.addPage();
      y = M;
    }
    doc.font('Helvetica-Bold').fontSize(8).fillColor(T.muted).text('NOTES', M, y);
    doc.font('Helvetica').fontSize(9).fillColor(T.ink).text(receipt.notes, M, y + 13, { width: 300 });
    y += h + 30;
  }

  // ---- Customer signature (only once the customer has signed)
  if (receipt.signatureData && receipt.signatureData.length) {
    if (y + 100 > pageBottom()) {
      doc.addPage();
      y = M;
    }
    doc.font('Helvetica-Bold').fontSize(8).fillColor(T.muted).text(cfg.signLabel, M, y);
    try {
      doc.image(receipt.signatureData, M, y + 12, { fit: [190, 56] });
    } catch {
      // unreadable image: leave the line empty rather than failing the whole document
    }
    doc.moveTo(M, y + 72).lineTo(M + 200, y + 72).lineWidth(0.75).strokeColor(T.line).stroke();
    const when = receipt.signedAt ? `  ·  ${formatDate(receipt.signedAt)}` : '';
    doc.font('Helvetica').fontSize(8).fillColor(T.muted).text(`${receipt.customerName}${when}`, M, y + 77, { width: 260 });
    y += 100;
  }

  // ---- Footer
  if (y > doc.page.height - 130) doc.addPage();
  const footer = business.footerNote || 'Thank you for your business!';
  doc.font('Helvetica').fontSize(9).fillColor(T.muted);
  doc.text(footer, M, doc.page.height - 105, { width: RIGHT - M, align: 'center' });
  doc.font('Helvetica').fontSize(7.5).fillColor(T.muted).opacity(0.8);
  doc.text(POWERED_BY, M, doc.page.height - 82, { width: RIGHT - M, align: 'center' });
  doc.opacity(1);
}
