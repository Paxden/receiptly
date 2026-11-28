import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFileMessage, buildShareMessage, buildSignMessage, buildWhatsAppUrl, normalizePhone } from '../src/utils/whatsapp.js';

test('normalizePhone: Nigerian formats become international digits', () => {
  assert.equal(normalizePhone('0803 000 0000', 'Nigeria'), '2348030000000');
  assert.equal(normalizePhone('08030000000', 'nigeria'), '2348030000000');
  assert.equal(normalizePhone('+234 803 000 0000', 'Nigeria'), '2348030000000');
  assert.equal(normalizePhone('234-803-000-0000', 'Nigeria'), '2348030000000');
  assert.equal(normalizePhone('8030000000', 'Nigeria'), '2348030000000');
  assert.equal(normalizePhone('+234 (0) 803 000 0000', 'Nigeria'), '2348030000000');
  assert.equal(normalizePhone('00234 803 000 0000', 'Nigeria'), '2348030000000');
});

test('normalizePhone: other countries and unknowns', () => {
  assert.equal(normalizePhone('024 123 4567', 'Ghana'), '233241234567');
  assert.equal(normalizePhone('+44 7123 456789', 'Nigeria'), '447123456789', 'explicit + wins over business country');
  assert.equal(normalizePhone('0712345678', 'Atlantis'), null, 'local number in an unknown country is not guessed');
  assert.equal(normalizePhone('+14155550123', 'Atlantis'), '14155550123');
});

test('normalizePhone: rejects empty and implausible numbers', () => {
  for (const bad of ['', '   ', null, undefined, 'abc', '12', '0803', '+1234567890123456789']) {
    assert.equal(normalizePhone(bad, 'Nigeria'), null, String(bad));
  }
});

test('buildShareMessage and buildWhatsAppUrl', () => {
  const msg = buildShareMessage({
    business: { businessName: 'Amaka Fabrics' },
    receipt: { customerName: 'Ada', receiptNumber: 'AMK-00001', total: 77938.04, currency: 'NGN' },
    url: 'https://api.example.com/api/public/receipts/abc/receipt.pdf',
  });
  assert.match(msg, /^Hello Ada,/);
  assert.match(msg, /Amaka Fabrics/);
  assert.match(msg, /receipt AMK-00001 \(NGN 77,938\.04\) is ready:/);
  assert.match(msg, /https:\/\/api\.example\.com\/api\/public\/receipts\/abc\/receipt\.pdf$/);

  const ask = buildSignMessage({
    business: { businessName: 'Amaka Fabrics' },
    receipt: { customerName: 'Ada', receiptNumber: 'AMK-00001', total: 500, currency: 'NGN' },
    url: 'https://app.example.com/sign/tok',
  });
  assert.match(ask, /Please confirm you received receipt AMK-00001 \(NGN 500\.00\) by signing here:/);
  assert.match(ask, /https:\/\/app\.example\.com\/sign\/tok$/);

  const file = buildFileMessage({
    business: { businessName: 'Amaka Fabrics' },
    receipt: { customerName: 'Ada', receiptNumber: 'AMK-00001', total: 500, currency: 'NGN' },
  });
  assert.match(file, /Your receipt AMK-00001 \(NGN 500\.00\) is attached\.$/);
  assert.ok(!/https?:/.test(file), 'file message has no link');

  const withPhone = buildWhatsAppUrl('2348030000000', msg);
  assert.ok(withPhone.startsWith('https://wa.me/2348030000000?text='));
  assert.equal(decodeURIComponent(withPhone.split('?text=')[1]), msg);

  assert.ok(buildWhatsAppUrl(null, msg).startsWith('https://wa.me/?text='), 'no phone: WhatsApp lets the user choose');
});
