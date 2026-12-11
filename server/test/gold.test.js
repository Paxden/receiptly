import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildReceiptPdf } from '../src/utils/pdf.js';
import { computeTotals } from '../src/utils/money.js';
import { parseReceiptInput } from '../src/utils/receiptInput.js';
import { pickProfileFields, readOwnerSignature, toPublicBusiness } from '../src/utils/businessInput.js';

// The rows from the boss's own invoice sheet: weight (g), karat, price per karat 7,250.
const SHEET = [
  [990.24, 21.85], [203.74, 22.46], [210.19, 22.59], [996.89, 22.4],
  [964.74, 22.32], [318.98, 20.71], [175.86, 22.5], [523.29, 22.45],
];
const goldBody = (extra = {}) => ({
  docType: 'invoice',
  itemMode: 'gold',
  customerName: 'Buyer',
  items: SHEET.map(([weight, karat], i) => ({ description: i === 0 ? 'DORE GOLD BARS' : '', weight, karat, rate: 7250 })),
  ...extra,
});

test('gold invoice reproduces the spreadsheet total to the kobo', () => {
  const input = parseReceiptInput(goldBody());
  const totals = computeTotals(input.items, input);
  assert.equal(totals.subtotal, 704229153.1);
  assert.equal(totals.total, 704229153.1);
  assert.equal(input.items.reduce((s, i) => s + i.quantity, 0).toFixed(2), '4383.93'); // "Total Grm"
});

test('gold rows inherit the description above and keep karat and rate', () => {
  const { items } = parseReceiptInput(goldBody());
  assert.equal(items[3].description, 'DORE GOLD BARS');
  assert.deepEqual([items[1].karat, items[1].rate, items[1].unit], [22.46, 7250, 'g']);
});

test('there is no tax: total equals subtotal less discount', () => {
  const input = parseReceiptInput(goldBody({ taxRate: 7.5 })); // an old client sending a rate is ignored
  const t = computeTotals(input.items, input);
  assert.equal(t.total, 704229153.1);
  assert.equal(t.tax, undefined);
});

test('gold rows need weight, karat and a first description', () => {
  assert.throws(() => parseReceiptInput(goldBody({ items: [{ description: 'Bar', weight: 0, karat: 22, rate: 1 }] })), /weight/);
  assert.throws(() => parseReceiptInput(goldBody({ items: [{ description: 'Bar', weight: 5, karat: 0, rate: 1 }] })), /karat/);
  assert.throws(() => parseReceiptInput(goldBody({ items: [{ description: '', weight: 5, karat: 22, rate: 1 }] })), /description/);
});

test('company profile: item mode, bank details and signatory are kept', () => {
  const p = pickProfileFields({ itemMode: 'GOLD', bankName: 'Fidelity', accountNumber: '5080281025', accountName: 'Zaki And Sons', ownerName: 'A. Zaki', signatoryTitle: 'Managing Director' });
  assert.equal(p.itemMode, 'gold');
  assert.equal(p.bankName, 'Fidelity');
  assert.equal(pickProfileFields({ itemMode: 'x' }).itemMode, 'standard');
  const pub = toPublicBusiness({ _id: 1, businessName: 'Z', signatureData: Buffer.from('x'), ...p });
  assert.equal(pub.hasSignature, true);
  assert.match(pub.signatureDataUrl, /^data:image\/png;base64,/);
  assert.equal(pub.accountNumber, '5080281025');
});

test('owner signature: only a PNG data URL is accepted', () => {
  assert.equal(readOwnerSignature({}), null);
  assert.deepEqual(readOwnerSignature({ removeSignature: 'true' }), { unset: true });
  assert.throws(() => readOwnerSignature({ signature: 'data:image/jpeg;base64,AAAA' }), /signature/i);
});

// a real 1x1 PNG is enough for PDFKit to place
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

test('gold invoice PDF renders in every theme with bank details and signatures', async () => {
  const input = parseReceiptInput(goldBody({ customerCompany: 'Bullion Co', customerAddress: '5 Marina, Lagos', notes: 'Delivery by arrangement' }));
  const business = { businessName: 'Zaki And Sons Enterprise', ownerName: 'A. Zaki', signatoryTitle: 'Managing Director', signatureData: PNG, bankName: 'Fidelity', accountNumber: '5080281025', accountName: 'Zaki And Sons Enterprise', footerNote: 'Questions about this invoice? Call us.' };
  const receipt = { ...input, ...computeTotals(input.items, input), receiptNumber: 'INV-00001', date: new Date('2026-12-03T00:00:00Z'), currency: 'NGN', status: 'issued', signatureData: PNG, signedAt: new Date('2026-12-04T00:00:00Z') };
  for (const theme of ['classic', 'modern', 'minimal']) {
    const pdf = await buildReceiptPdf({ business: { ...business, theme }, receipt });
    assert.equal(pdf.subarray(0, 5).toString(), '%PDF-', theme);
    if (process.env.SAVE_SAMPLES) fs.writeFileSync(`${process.env.SAVE_SAMPLES}/gold-${theme}.pdf`, pdf);
  }
});

test('PDF_CREDIT can remove or change the credit line', async () => {
  const input = parseReceiptInput({ customerName: 'A', items: [{ description: 'x', quantity: 1, unitPrice: 5 }] });
  const receipt = { ...input, ...computeTotals(input.items, input), receiptNumber: 'R-1', date: new Date(), currency: 'NGN', status: 'issued' };
  const withCredit = await buildReceiptPdf({ business: { businessName: 'B' }, receipt });
  process.env.PDF_CREDIT = '';
  const without = await buildReceiptPdf({ business: { businessName: 'B' }, receipt });
  delete process.env.PDF_CREDIT;
  assert.ok(withCredit.length > without.length);
});
