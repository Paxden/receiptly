import test from 'node:test';
import assert from 'node:assert/strict';
import { parseReceiptInput } from '../src/utils/receiptInput.js';
import { HttpError } from '../src/middleware/errors.js';

const valid = {
  customerName: '  Ada Obi ',
  customerEmail: 'ADA@Example.com',
  items: [{ description: 'Rice (50kg)', quantity: '2', unitPrice: '75000' }],
  paymentMethod: 'Bank Transfer',
};

test('parseReceiptInput cleans and converts a valid body', () => {
  const r = parseReceiptInput(valid);
  assert.equal(r.customerName, 'Ada Obi');
  assert.equal(r.customerEmail, 'ada@example.com');
  assert.deepEqual(r.items, [{ description: 'Rice (50kg)', quantity: 2, unitPrice: 75000, unit: '' }]);
  assert.equal(r.paymentMethod, 'Bank Transfer');
  assert.ok(r.date instanceof Date);
});

test('parseReceiptInput rejects bad input with a 400', () => {
  const bad = [
    {},
    { ...valid, customerName: '' },
    { ...valid, customerEmail: 'not-an-email' },
    { ...valid, items: [] },
    { ...valid, items: [{ description: 'x', quantity: 0, unitPrice: 10 }] },
    { ...valid, items: [{ description: 'x', quantity: 1, unitPrice: -5 }] },
    { ...valid, items: [{ description: '', quantity: 1, unitPrice: 5 }] },
    { ...valid, taxRate: 150 },
    { ...valid, paymentMethod: 'Bitcoin' },
    { ...valid, date: 'not a date' },
  ];
  for (const body of bad) {
    assert.throws(
      () => parseReceiptInput(body),
      (err) => err instanceof HttpError && err.status === 400,
      JSON.stringify(body),
    );
  }
});
