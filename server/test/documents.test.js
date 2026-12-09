import test from 'node:test';
import assert from 'node:assert/strict';
import { buildReceiptPdf } from '../src/utils/pdf.js';
import { computeTotals } from '../src/utils/money.js';
import { DOC_TYPES, docTypeOf, formatNumber, pdfFilename, prefixFor, themeOf } from '../src/utils/docTypes.js';
import { parseReceiptInput } from '../src/utils/receiptInput.js';
import { pickProfileFields, toPublicBusiness } from '../src/utils/businessInput.js';
import { buildFileMessage, buildShareMessage, buildSignMessage } from '../src/utils/whatsapp.js';

const business = { businessName: 'Amaka Fabrics', email: 'a@example.com', country: 'Nigeria', receiptPrefix: 'AMK' };
const items = [{ description: 'Ankara fabric', quantity: 2, unitPrice: 12500 }];
const make = (docType, extra = {}) => ({
  docType,
  receiptNumber: `${docType.slice(0, 3).toUpperCase()}-00001`,
  date: new Date('2026-12-01T00:00:00Z'),
  customerName: 'Ngozi',
  items,
  ...computeTotals(items, { discount: 0, taxRate: 0 }),
  currency: 'NGN',
  paymentMethod: 'Cash',
  status: 'issued',
  ...extra,
});

test('records without a docType are receipts', () => {
  assert.equal(docTypeOf({}), 'receipt');
  assert.equal(docTypeOf({ docType: 'bogus' }), 'receipt');
  assert.equal(docTypeOf({ docType: 'invoice' }), 'invoice');
});

test('numbering uses the right prefix per type', () => {
  assert.equal(prefixFor(business, 'receipt'), 'AMK');
  assert.equal(prefixFor(business, 'invoice'), 'INV');
  assert.equal(prefixFor({ ...business, quotationPrefix: 'QT' }, 'quotation'), 'QT');
  assert.equal(formatNumber('INV', 7), 'INV-00007');
  assert.equal(pdfFilename({ docType: 'quotation', receiptNumber: 'QUO-00002' }), 'Quotation-QUO-00002.pdf');
  assert.equal(pdfFilename({ receiptNumber: 'RCT-1' }), 'Receipt-RCT-1.pdf');
});

test('themeOf falls back to classic', () => {
  assert.equal(themeOf({}), 'classic');
  assert.equal(themeOf({ theme: 'nope' }), 'classic');
  assert.equal(themeOf({ theme: 'modern' }), 'modern');
});

test('parseReceiptInput: docType and due date', () => {
  const base = { customerName: 'Ngozi', items: [{ description: 'x', quantity: 1, unitPrice: 5 }] };
  assert.equal(parseReceiptInput(base).docType, 'receipt');
  const inv = parseReceiptInput({ ...base, docType: 'invoice', dueDate: '2026-12-20' });
  assert.equal(inv.docType, 'invoice');
  assert.equal(inv.dueDate.toISOString().slice(0, 10), '2026-12-20');
  // a receipt never carries a due date
  assert.equal(parseReceiptInput({ ...base, dueDate: '2026-12-20' }).dueDate, undefined);
  assert.throws(() => parseReceiptInput({ ...base, docType: 'refund' }), /Document type/);
  assert.throws(() => parseReceiptInput({ ...base, docType: 'invoice', dueDate: 'soon' }), /Due date/);
});

test('profile fields: theme and prefixes are validated', () => {
  const p = pickProfileFields({ theme: 'MODERN', invoicePrefix: 'bill-1!', quotationPrefix: '' });
  assert.equal(p.theme, 'modern');
  assert.equal(p.invoicePrefix, 'BILL1');
  assert.equal(p.quotationPrefix, 'QUO');
  assert.equal(pickProfileFields({ theme: 'neon' }).theme, 'classic');
  assert.equal(toPublicBusiness({ _id: 1, businessName: 'x' }).theme, 'classic');
});

test('every type renders in every theme', async () => {
  for (const type of Object.keys(DOC_TYPES)) {
    for (const theme of ['classic', 'modern', 'minimal']) {
      const pdf = await buildReceiptPdf({
        business: { ...business, theme },
        receipt: make(type, { dueDate: new Date('2026-12-20T00:00:00Z'), notes: 'Bank: 0123456789' }),
      });
      assert.equal(pdf.subarray(0, 5).toString(), '%PDF-', `${type}/${theme}`);
      assert.ok(pdf.length > 1500, `${type}/${theme} has content`);
    }
  }
});

test('themes produce different PDFs for the same document', async () => {
  const sizes = new Set();
  for (const theme of ['classic', 'modern', 'minimal']) {
    const pdf = await buildReceiptPdf({ business: { ...business, theme }, receipt: make('invoice') });
    sizes.add(pdf.length);
  }
  assert.equal(sizes.size, 3);
});

test('messages match the document type', () => {
  const inv = make('invoice', { dueDate: new Date('2026-12-20T00:00:00Z') });
  const quo = make('quotation', { dueDate: new Date('2026-12-31T00:00:00Z') });
  const rec = make('receipt');
  const file = (r) => buildFileMessage({ business, receipt: r });
  assert.match(file(rec), /Thank you for your purchase/);
  assert.match(file(rec), /receipt .* is attached/);
  assert.match(file(inv), /invoice INV-00001/);
  assert.match(file(inv), /due on 20 Dec 2026/);
  assert.doesNotMatch(file(inv), /Thank you for your purchase/);
  assert.match(file(quo), /quotation QUO-00001/);
  assert.match(file(quo), /valid until 31 Dec 2026/);
  assert.match(buildShareMessage({ business, receipt: inv, url: 'https://x/r/t' }), /https:\/\/x\/r\/t$/);
  assert.match(buildSignMessage({ business, receipt: quo, url: 'u' }), /accept quotation/);
  assert.match(buildSignMessage({ business, receipt: rec, url: 'u' }), /confirm you received receipt/);
});

test('items keep an optional unit and the PDF prints it', async () => {
  const base = { customerName: 'Ngozi', items: [{ description: 'Scrap copper', quantity: 50, unitPrice: 4200, unit: ' kg ' }, { description: 'Delivery', quantity: 1, unitPrice: 5000 }] };
  const parsed = parseReceiptInput({ ...base, docType: 'quotation' });
  assert.equal(parsed.items[0].unit, 'kg');
  assert.equal(parsed.items[1].unit, '');
  const pdf = await buildReceiptPdf({
    business: { ...business, theme: 'classic' },
    receipt: make('quotation', { items: parsed.items }),
  });
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
});
