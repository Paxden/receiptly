import test from 'node:test';
import assert from 'node:assert/strict';
import { computeTotals, formatMoney, round2 } from '../src/utils/money.js';

test('computeTotals: subtotal, discount and tax', () => {
  const items = [
    { quantity: 2, unitPrice: 1500 },
    { quantity: 1, unitPrice: 500.5 },
  ];
  const t = computeTotals(items, { discount: 500, taxRate: 7.5 });
  assert.equal(t.subtotal, 3500.5);
  assert.equal(t.discount, 500);
  assert.equal(t.tax, 225.04); // 3000.5 * 7.5% = 225.0375
  assert.equal(t.total, 3225.54);
});

test('computeTotals: discount can never exceed the subtotal', () => {
  const t = computeTotals([{ quantity: 1, unitPrice: 100 }], { discount: 999, taxRate: 10 });
  assert.equal(t.discount, 100);
  assert.equal(t.total, 0);
});

test('round2 avoids floating point drift', () => {
  assert.equal(round2(1.005), 1.01);
  assert.equal(round2(0.1 + 0.2), 0.3);
});

test('formatMoney prints currency code and two decimals', () => {
  assert.equal(formatMoney(1234567.5, 'NGN'), 'NGN 1,234,567.50');
  assert.equal(formatMoney(0, 'USD'), 'USD 0.00');
});
