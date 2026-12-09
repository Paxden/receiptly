// Mirrors server/src/utils/docTypes.js: the three documents and the three PDF styles.
export const DOC_TYPES = {
  receipt: {
    label: 'Receipt',
    plural: 'Receipts',
    noun: 'receipt',
    icon: 'receipt',
    blurb: 'Proof of payment. Give it to a customer who has paid.',
    totalLabel: 'Total paid',
    dateLabel: null,
    defaultDays: null,
    sent: 'Share it with your customer below.',
  },
  invoice: {
    label: 'Invoice',
    plural: 'Invoices',
    noun: 'invoice',
    icon: 'invoice',
    blurb: 'A request for payment, with a due date.',
    totalLabel: 'Amount due',
    dateLabel: 'Due date',
    defaultDays: 7,
    sent: 'Send it to your customer below.',
  },
  quotation: {
    label: 'Quotation',
    plural: 'Quotations',
    noun: 'quotation',
    icon: 'quote',
    blurb: 'A price offer before the customer decides to buy.',
    totalLabel: 'Quote total',
    dateLabel: 'Valid until',
    defaultDays: 14,
    sent: 'Send it to your customer below.',
  },
};
export const DOC_TYPE_KEYS = Object.keys(DOC_TYPES);
export const docTypeOf = (doc) => (DOC_TYPES[doc?.docType] ? doc.docType : 'receipt');
export const docConfig = (doc) => DOC_TYPES[docTypeOf(doc)];
export const pdfName = (doc) => `${docConfig(doc).label}-${doc.receiptNumber}.pdf`;

export const THEMES = [
  { key: 'classic', name: 'Classic', blurb: 'Cream header row and a navy total block.' },
  { key: 'modern', name: 'Modern', blurb: 'Navy banner across the top and striped rows.' },
  { key: 'minimal', name: 'Minimal', blurb: 'White page, thin rules and no fills.' },
];

const fmtDay = (iso) =>
  new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });

// Same wording as the server's buildFileMessage, for guest mode where the server stores nothing.
export function fileMessage({ businessName, docType, number, customerName, total, dueDate }) {
  const hello = `Hello ${customerName},\n\n`;
  if (docType === 'invoice') {
    const due = dueDate ? ` Payment is due on ${fmtDay(dueDate)}.` : '';
    return `${hello}Here is invoice ${number} (${total}) from ${businessName}.${due}\nThe PDF is attached.`;
  }
  if (docType === 'quotation') {
    const valid = dueDate ? ` It is valid until ${fmtDay(dueDate)}.` : '';
    return `${hello}Here is our quotation ${number} (${total}) from ${businessName}.${valid}\nThe PDF is attached.`;
  }
  return `${hello}Thank you for your purchase from ${businessName}. Your receipt ${number} (${total}) is attached.`;
}
