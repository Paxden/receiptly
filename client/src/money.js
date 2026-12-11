// Mirrors server/src/utils/money.js so the live totals match the PDF exactly.
export const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export function computeTotals(items, { discount = 0 } = {}) {
  const subtotal = round2(items.reduce((sum, i) => sum + (Number(i.quantity) || 0) * (Number(i.unitPrice) || 0), 0));
  const appliedDiscount = Math.min(round2(discount), subtotal);
  return { subtotal, discount: appliedDiscount, total: round2(subtotal - appliedDiscount) };
}

export function formatMoney(amount, currency = 'NGN') {
  const n = Number(amount) || 0;
  return `${currency} ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

// Receipt dates are stored as UTC midnight of the chosen day.
export const formatDate = (d) =>
  new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });

export function todayLocal() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// Today plus n days, as the yyyy-mm-dd string a date input wants.
export function addDaysLocal(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  const pad = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// Table cells have little room: past `from` the amount is shortened (704,229,153.10 -> NGN 704.23M).
// The full figure stays in the document itself and in the cell's tooltip.
export function formatMoneyShort(amount, currency, from = 1_000_000) {
  if (Math.abs(amount) < from) return formatMoney(amount, currency);
  const short = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 }).format(amount);
  return `${currency} ${short}`;
}
