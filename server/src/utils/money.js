export const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export function computeTotals(items, { discount = 0, taxRate = 0 } = {}) {
  const subtotal = round2(items.reduce((sum, i) => sum + Number(i.quantity) * Number(i.unitPrice), 0));
  const appliedDiscount = Math.min(round2(discount), subtotal);
  const taxable = subtotal - appliedDiscount;
  const tax = round2((taxable * taxRate) / 100);
  return { subtotal, discount: appliedDiscount, tax, total: round2(taxable + tax) };
}

// Currency is printed as a code (NGN 1,500.00) because PDF standard fonts
// cannot draw symbols such as the Naira sign.
export function formatMoney(amount, currency = 'NGN') {
  const n = Number(amount) || 0;
  return `${currency} ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
