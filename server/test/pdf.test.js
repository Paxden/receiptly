import test from 'node:test';
import assert from 'node:assert/strict';
import { buildReceiptPdf } from '../src/utils/pdf.js';
import { computeTotals } from '../src/utils/money.js';
import { detectImageType } from '../src/middleware/upload.js';

// 1x1 PNG
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

const business = {
  businessName: 'Amaka Fabrics & Sons Ltd',
  email: 'amaka@example.com',
  phone: '+234 800 000 0000',
  address: '12 Market Road',
  city: 'Ibadan',
  country: 'Nigeria',
  taxId: 'RC 123456',
  footerNote: 'Goods sold are not returnable after 7 days.',
};

function makeReceipt(itemCount, extra = {}) {
  const items = Array.from({ length: itemCount }, (_, i) => ({
    description: `Ankara fabric, design ${i + 1} (6 yards, premium cotton)`,
    quantity: 1 + (i % 3),
    unitPrice: 4500 + i * 100,
  }));
  return {
    receiptNumber: 'AMK-00001',
    date: new Date('2026-11-23'),
    customerName: 'Ada Obi',
    customerEmail: 'ada@example.com',
    items,
    taxRate: 7.5,
    discount: 1000,
    currency: 'NGN',
    paymentMethod: 'Cash',
    notes: 'Delivered to the shop.',
    status: 'issued',
    ...computeTotals(items, { discount: 1000, taxRate: 7.5 }),
    ...extra,
  };
}

const pageCount = (pdf) => (pdf.toString('latin1').match(/\/Type \/Page\b(?!s)/g) || []).length;

test('buildReceiptPdf returns a valid one-page PDF without a logo', async () => {
  const pdf = await buildReceiptPdf({ business, receipt: makeReceipt(3) });
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
  assert.ok(pdf.length > 1500);
  assert.equal(pageCount(pdf), 1);
});

test('buildReceiptPdf embeds a logo and marks void receipts', async () => {
  const withLogo = await buildReceiptPdf({ business: { ...business, logoData: PNG }, receipt: makeReceipt(2) });
  const without = await buildReceiptPdf({ business, receipt: makeReceipt(2) });
  assert.ok(withLogo.length > without.length);

  const voided = await buildReceiptPdf({ business, receipt: makeReceipt(2, { status: 'void' }) });
  assert.equal(voided.subarray(0, 5).toString(), '%PDF-');
});

test('buildReceiptPdf paginates long receipts', async () => {
  const pdf = await buildReceiptPdf({ business, receipt: makeReceipt(50) });
  assert.ok(pageCount(pdf) >= 2, `expected multiple pages, got ${pageCount(pdf)}`);
});

test('buildReceiptPdf survives a corrupt logo', async () => {
  const pdf = await buildReceiptPdf({
    business: { ...business, logoData: Buffer.from('not an image') },
    receipt: makeReceipt(1),
  });
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
});

test('detectImageType checks magic bytes, not the filename', () => {
  assert.equal(detectImageType(PNG), 'image/png');
  assert.equal(detectImageType(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0])), 'image/jpeg');
  assert.equal(detectImageType(Buffer.from('<svg></svg>')), null);
});
