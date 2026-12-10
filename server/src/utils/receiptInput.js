import { HttpError } from '../middleware/errors.js';
import { PAYMENT_METHODS } from '../models/Receipt.js';
import { EMAIL_RE, clean } from './businessInput.js';
import { DOC_TYPE_KEYS } from './docTypes.js';

export function parseReceiptInput(body = {}) {
  const errors = [];

  const docType = clean(body.docType).toLowerCase() || 'receipt';
  if (!DOC_TYPE_KEYS.includes(docType)) errors.push('Document type is not valid');

  const customerName = clean(body.customerName).slice(0, 120);
  if (!customerName) errors.push('Customer name is required');

  const customerEmail = clean(body.customerEmail).toLowerCase();
  if (customerEmail && !EMAIL_RE.test(customerEmail)) errors.push('Customer email is not valid');

  const rawItems = Array.isArray(body.items) ? body.items : [];
  if (rawItems.length === 0) errors.push('Add at least one item');
  if (rawItems.length > 50) errors.push('A receipt can have at most 50 items');

  // gold: each row is weight (g) x karat x price per karat, with the description carried down from the row above
  const itemMode = clean(body.itemMode).toLowerCase() === 'gold' ? 'gold' : 'standard';
  const six = (n) => Math.round(n * 1e6) / 1e6;
  let lastDescription = '';
  const items = rawItems.slice(0, 50).map((i, idx) => {
    const n = idx + 1;
    if (itemMode === 'gold') {
      const description = clean(i?.description).slice(0, 200) || lastDescription;
      lastDescription = description;
      const weight = Number(i?.weight ?? i?.quantity);
      const karat = Number(i?.karat);
      const rate = Number(i?.rate);
      if (!description) errors.push(`Item ${n}: description is required`);
      if (!(weight > 0)) errors.push(`Item ${n}: weight must be greater than 0`);
      if (!(karat > 0)) errors.push(`Item ${n}: karat must be greater than 0`);
      if (!(rate >= 0)) errors.push(`Item ${n}: price per karat must be 0 or more`);
      // quantity and unitPrice stay the maths the rest of the app already uses: weight x (karat x rate)
      return { description, quantity: weight, unit: 'g', unitPrice: six(karat * rate), karat, rate };
    }
    const item = {
      description: clean(i?.description).slice(0, 200),
      quantity: Number(i?.quantity),
      unitPrice: Number(i?.unitPrice),
      unit: clean(i?.unit).slice(0, 20),
    };
    if (!item.description) errors.push(`Item ${n}: description is required`);
    if (!(item.quantity > 0)) errors.push(`Item ${n}: quantity must be greater than 0`);
    if (!(item.unitPrice >= 0)) errors.push(`Item ${n}: price must be 0 or more`);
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

  // optional: invoice due date / quotation valid-until
  let dueDate;
  if (clean(body.dueDate)) {
    dueDate = new Date(body.dueDate);
    if (Number.isNaN(dueDate.getTime())) errors.push('Due date is not valid');
  }

  if (errors.length) throw new HttpError(400, errors[0], errors);

  return {
    docType,
    customerName,
    customerEmail,
    customerPhone: clean(body.customerPhone).slice(0, 40),
    customerCompany: clean(body.customerCompany).slice(0, 120),
    customerAddress: clean(body.customerAddress).slice(0, 200),
    itemMode,
    items,
    discount,
    taxRate,
    paymentMethod,
    notes: clean(body.notes).slice(0, 500),
    date,
    ...(docType !== 'receipt' && dueDate ? { dueDate } : {}),
  };
}
