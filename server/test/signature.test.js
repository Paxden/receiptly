import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import Business from '../src/models/Business.js';
import Receipt from '../src/models/Receipt.js';
import { createApp } from '../src/app.js';
import { buildReceiptPdf } from '../src/utils/pdf.js';
import { MAX_SIGNATURE_BYTES, parseSignature } from '../src/utils/signature.js';

// A real, tiny PNG (1x1) is enough to exercise validation and PDF embedding.
const PNG_B64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const dataUrl = `data:image/png;base64,${PNG_B64}`;
const TOKEN = 'T'.repeat(32);

test('parseSignature: accepts a PNG data URL', () => {
  assert.equal(parseSignature(dataUrl).subarray(1, 4).toString(), 'PNG');
});

test('parseSignature: rejects everything else', () => {
  const bad = [
    undefined,
    '',
    'data:image/jpeg;base64,AAAA',
    'data:image/png;base64,!!!!',
    `data:image/png;base64,${Buffer.from('this is not a png at all, just text padded out to be long enough').toString('base64')}`,
    `data:image/png;base64,${Buffer.concat([Buffer.from(PNG_B64, 'base64'), Buffer.alloc(MAX_SIGNATURE_BYTES)]).toString('base64')}`,
  ];
  for (const b of bad) assert.throws(() => parseSignature(b), { status: 400 }, String(b).slice(0, 40));
});

test('pdf: a signed receipt is still a valid PDF and carries the image', async () => {
  const business = { businessName: 'Amaka Fabrics', country: 'Nigeria' };
  const base = {
    receiptNumber: 'AMK-00001',
    date: new Date('2026-11-28'),
    customerName: 'Ada Obi',
    items: [{ description: 'Ankara fabric', quantity: 2, unitPrice: 12500 }],
    subtotal: 25000,
    discount: 0,
    taxRate: 0,
    tax: 0,
    total: 25000,
    currency: 'NGN',
    paymentMethod: 'Cash',
    status: 'issued',
  };
  const plain = await buildReceiptPdf({ business, receipt: base });
  const signed = await buildReceiptPdf({
    business,
    receipt: { ...base, signatureData: parseSignature(dataUrl), signedAt: new Date('2026-11-28') },
  });
  assert.equal(signed.subarray(0, 5).toString(), '%PDF-');
  assert.ok(signed.length > plain.length, 'signature image adds to the PDF');
});

// ---- public signing endpoints (database calls stubbed)
let server;
let base;
let doc; // the one receipt in the fake database
const realFindOne = Receipt.findOne;
const query = (v) => {
  const p = Promise.resolve(v);
  p.select = () => p;
  return p;
};

before(async () => {
  server = createApp().listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
  Receipt.findOne = (f) => query(doc && (f.signToken === doc.signToken || f.shareToken === doc.shareToken) ? doc : null);
  Receipt.findOneAndUpdate = async (f, u) => {
    const ok = doc && f.signToken === doc.signToken && !doc.signedAt && doc.status === 'issued';
    if (!ok) return null;
    Object.assign(doc, u.$set);
    return doc;
  };
  Business.findById = () => query({ businessName: 'Amaka Fabrics', country: 'Nigeria' });
});
beforeEach(() => {
  doc = {
    signToken: TOKEN,
    shareToken: 'S'.repeat(32),
    status: 'issued',
    receiptNumber: 'AMK-00001',
    customerName: 'Ada Obi',
    customerEmail: 'secret@example.com',
    customerPhone: '08030000000',
    date: new Date(),
    items: [{ description: 'Ankara fabric', quantity: 2, unitPrice: 12500 }],
    subtotal: 25000,
    discount: 0,
    taxRate: 0,
    tax: 0,
    total: 25000,
    currency: 'NGN',
    paymentMethod: 'Cash',
  };
});
after(() => {
  Receipt.findOne = realFindOne;
  server.close();
});

const post = (path, body) =>
  fetch(`${base}/api/public/${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

test('sign page data: shows the receipt but not contact details or tokens', async () => {
  const res = await fetch(`${base}/api/public/sign/${TOKEN}`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.businessName, 'Amaka Fabrics');
  assert.equal(body.total, 25000);
  assert.equal(body.signed, false);
  const text = JSON.stringify(body);
  for (const secret of ['secret@example.com', '08030000000', doc.shareToken, TOKEN]) {
    assert.ok(!text.includes(secret), `${secret} must not leak`);
  }
});

test('sign: customer signs once, the second try is refused, the PDF then includes it', async () => {
  const ok = await post(`sign/${TOKEN}`, { signature: dataUrl });
  assert.equal(ok.status, 200);
  assert.equal(doc.signedVia, 'link');
  assert.ok(doc.signatureData.length > 0 && doc.signedAt);

  const again = await post(`sign/${TOKEN}`, { signature: dataUrl });
  assert.equal(again.status, 409);

  const pdf = await fetch(`${base}/r/${doc.shareToken}`);
  assert.equal(pdf.status, 200);
  assert.equal(pdf.headers.get('content-type'), 'application/pdf');
  assert.equal(Buffer.from(await pdf.arrayBuffer()).subarray(0, 5).toString(), '%PDF-');
});

test('sign: bad tokens, bad images and void receipts are refused', async () => {
  assert.equal((await post('sign/short', { signature: dataUrl })).status, 404);
  assert.equal((await post(`sign/${'X'.repeat(32)}`, { signature: dataUrl })).status, 404);
  assert.equal((await post(`sign/${TOKEN}`, { signature: 'nope' })).status, 400);
  doc.status = 'void';
  const res = await post(`sign/${TOKEN}`, { signature: dataUrl });
  assert.equal(res.status, 400);
  assert.match((await res.json()).message, /voided/);
});

test('short link /r/:token rejects junk tokens', async () => {
  assert.equal((await fetch(`${base}/r/abc`)).status, 404);
  assert.equal((await fetch(`${base}/r/${'Z'.repeat(32)}`)).status, 404);
});
