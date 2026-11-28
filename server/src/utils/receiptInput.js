import { HttpError } from '../middleware/errors.js';
import { PAYMENT_METHODS } from '../models/Receipt.js';
import { EMAIL_RE, clean } from './businessInput.js';

export function parseReceiptInput(body = {}) {
  const errors = [];

  const customerName = clean(body.customerName).slice(0, 120);
  if (!customerName) errors.push('Customer name is required');

  const customerEmail = clean(body.customerEmail).toLowerCase();
  if (customerEmail && !EMAIL_RE.test(customerEmail)) errors.push('Customer email is not valid');

  const rawItems = Array.isArray(body.items) ? body.items : [];
  if (rawItems.length === 0) errors.push('Add at least one item');
  if (rawItems.length > 50) errors.push('A receipt can have at most 50 items');

  const items = rawItems.slice(0, 50).map((i, idx) => {
    const item = {
      description: clean(i?.description).slice(0, 200),
      quantity: Number(i?.quantity),
      unitPrice: Number(i?.unitPrice),
    };
    if (!item.description) errors.push(`Item ${idx + 1}: description is required`);
    if (!(item.quantity > 0)) errors.push(`Item ${idx + 1}: quantity must be greater than 0`);
    if (!(item.unitPrice >= 0)) errors.push(`Item ${idx + 1}: price must be 0 or more`);
    return item;
  });

  const discount = Number(body.discount || 0);
  if (!(discount >= 0)) errors.push('Discount must be 0 or more');

  const taxRate = Number(body.taxRate || 0);
  if (!(taxRate >= 0 && taxRate <= 100)) errors.push('Tax rate must be between 0 and 100');

  const paymentMethod = clean(body.paymentMethod) || 'Cash';
  if (!PAYMENT_METHODS.includes(paymentMethod)) errors.push('Payment method is not valid');

  const date = body.date ? new Date(body.date) : new Date();
  if (Number.isNaN(date.getTime())) errors.push('Date is not valid');

  if (errors.length) throw new HttpError(400, errors[0], errors);

  return {
    customerName,
    customerEmail,
    customerPhone: clean(body.customerPhone).slice(0, 40),
    items,
    discount,
    taxRate,
    paymentMethod,
    notes: clean(body.notes).slice(0, 500),
    date,
  };
}
