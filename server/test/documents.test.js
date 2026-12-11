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
  ...computeTotals(items, { discount: 0 }),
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

test('numbers read PREFIX-YEAR-00001, with a prefix per type', () => {
  const co = { receiptPrefix: 'ZSR', invoicePrefix: 'ZSI' };
  assert.equal(prefixFor(co, 'receipt'), 'ZSR');
  assert.equal(prefixFor(co, 'invoice'), 'ZSI');
  assert.equal(prefixFor({}, 'receipt'), 'RCT');
  assert.equal(prefixFor({}, 'invoice'), 'INV');
  assert.equal(formatNumber('ZSR', 2026, 1), 'ZSR-2026-00001');
  assert.equal(formatNumber('ZSR', 2027, 123), 'ZSR-2027-00123');
  assert.equal(pdfFilename({ docType: 'invoice', receiptNumber: 'ZSR-2026-00002' }), 'Invoice-ZSR-2026-00002.pdf');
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
  const p = pickProfileFields({ theme: 'MODERN', receiptPrefix: 'zsr-1!abcdefghij', invoicePrefix: '' });
  assert.equal(p.theme, 'modern');
  assert.equal(p.receiptPrefix, 'ZSR1ABCDE'); // letters and digits only, at most 9
  assert.equal(p.invoicePrefix, 'INV');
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
  const rec = make('receipt');
  const file = (r) => buildFileMessage({ business, receipt: r });
  assert.match(file(rec), /Thank you for your purchase/);
  assert.match(file(rec), /receipt .* is attached/);
  assert.match(file(inv), /invoice INV-00001/);
  assert.match(file(inv), /due on 20 Dec 2026/);
  assert.doesNotMatch(file(inv), /Thank you for your purchase/);
  assert.match(buildShareMessage({ business, receipt: inv, url: 'https://x/r/t' }), /https:\/\/x\/r\/t$/);
  assert.match(buildSignMessage({ business, receipt: rec, url: 'u' }), /confirm you received receipt/);
});

test('items keep an optional unit and the PDF prints it', async () => {
  const base = { customerName: 'Ngozi', items: [{ description: 'Scrap copper', quantity: 50, unitPrice: 4200, unit: ' kg ' }, { description: 'Delivery', quantity: 1, unitPrice: 5000 }] };
  const parsed = parseReceiptInput({ ...base, docType: 'invoice' });
  assert.equal(parsed.items[0].unit, 'kg');
  assert.equal(parsed.items[1].unit, '');
  const pdf = await buildReceiptPdf({
    business: { ...business, theme: 'classic' },
    receipt: make('invoice', { items: parsed.items }),
  });
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
});

test('conversion fields live on the receipt model', async () => {
  const { default: Receipt } = await import('../src/models/Receipt.js');
  for (const path of ['convertedTo', 'convertedFrom', 'convertedAt']) assert.ok(Receipt.schema.path(path), path);
});

test('quotations saved before the change still print and keep a label', async () => {
  const old = make('quotation', { dueDate: new Date('2026-12-31T00:00:00Z') });
  assert.equal(docTypeOf(old), 'quotation');
  assert.match(pdfFilename(old), /^Quotation-/);
  assert.ok((await buildReceiptPdf({ business, receipt: old, theme: 'classic' })).length > 1000);
  const taxed = make('receipt', { taxRate: 7.5, tax: 225.04 }); // older receipts keep their tax
  assert.ok((await buildReceiptPdf({ business, receipt: taxed, theme: 'classic' })).length > 1000);
});
