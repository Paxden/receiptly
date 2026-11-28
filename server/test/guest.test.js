import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';

let server;
let base;
before(async () => {
  server = createApp().listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

const receipt = (over = {}) =>
  JSON.stringify({
    customerName: 'Ada Obi',
    items: [{ description: 'Ankara fabric', quantity: 2, unitPrice: 12500 }],
    paymentMethod: 'Cash',
    ...over,
  });

function form(fields) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.append(k, v);
  return fd;
}

test('guest: returns a PDF without any account', async () => {
  const res = await fetch(`${base}/api/guest/receipt`, {
    method: 'POST',
    body: form({ businessName: 'Amaka Fabrics', currency: 'NGN', receiptNumber: 'GST-1', receipt: receipt() }),
  });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'application/pdf');
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.equal(Buffer.from(await res.arrayBuffer()).subarray(0, 5).toString(), '%PDF-');
});

test('guest: validates input', async () => {
  const post = (fields) => fetch(`${base}/api/guest/receipt`, { method: 'POST', body: form(fields) });

  let res = await post({ receipt: receipt() });
  assert.equal(res.status, 400);
  assert.match((await res.json()).message, /Business name/);

  res = await post({ businessName: 'X', receipt: receipt({ items: [] }) });
  assert.equal(res.status, 400);

  res = await post({ businessName: 'X', receipt: '{not json' });
  assert.equal(res.status, 400);

  res = await post({ businessName: 'X', email: 'nope', receipt: receipt() });
  assert.equal(res.status, 400);
});

test('guest: rejects a fake logo (wrong magic bytes)', async () => {
  const fd = form({ businessName: 'X', receipt: receipt() });
  fd.append('logo', new Blob(['definitely not a png'], { type: 'image/png' }), 'logo.png');
  const res = await fetch(`${base}/api/guest/receipt`, { method: 'POST', body: fd });
  assert.equal(res.status, 400);
});
