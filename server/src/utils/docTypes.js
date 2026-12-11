// The two documents a business can write. Everything that differs between them lives here,
// so the PDF, messages, numbering and screens all read the same wording.
export const DOC_TYPE_KEYS = ['receipt', 'invoice'];
// Quotations are no longer created, but ones saved earlier still open, print and void.
export const LEGACY_DOC_TYPE_KEYS = ['quotation'];
export const THEME_KEYS = ['classic', 'modern', 'minimal'];

export const DOC_TYPES = {
  receipt: {
    label: 'Receipt',
    noun: 'receipt',
    title: 'RECEIPT',
    prefixField: 'receiptPrefix',
    defaultPrefix: 'RCT',
    toLabel: 'BILLED TO',
    totalLabel: 'TOTAL PAID',
    signLabel: 'CUSTOMER SIGNATURE',
    dateLabel: null,
  },
  invoice: {
    label: 'Invoice',
    noun: 'invoice',
    title: 'INVOICE',
    prefixField: 'invoicePrefix',
    defaultPrefix: 'INV',
    toLabel: 'BILL TO',
    totalLabel: 'AMOUNT DUE',
    signLabel: 'CUSTOMER SIGNATURE',
    dateLabel: 'DUE DATE',
  },
  quotation: {
    label: 'Quotation',
    noun: 'quotation',
    title: 'QUOTATION',
    toLabel: 'PREPARED FOR',
    totalLabel: 'QUOTE TOTAL',
    signLabel: 'ACCEPTED BY (CUSTOMER)',
    prefixField: 'receiptPrefix',
    defaultPrefix: 'QUO',
    dateLabel: 'VALID UNTIL',
  },
};

// Old receipts were saved before document types existed and have no docType.
export const docTypeOf = (doc) => (DOC_TYPES[doc?.docType] ? doc.docType : 'receipt');
export const docConfig = (doc) => DOC_TYPES[docTypeOf(doc)];

export const themeOf = (business) => (THEME_KEYS.includes(business?.theme) ? business.theme : 'classic');

// Receipts and invoices each have their own prefix (up to 9 letters or digits): ZSR-2026-00001 and ZSI-2026-00001.
// The year fills itself in and each count restarts at 1 every year.
export const MAX_PREFIX = 9;
export const prefixFor = (business, docType) => {
  const cfg = DOC_TYPES[docType] || DOC_TYPES.receipt;
  return business?.[cfg.prefixField] || cfg.defaultPrefix;
};

export const formatNumber = (prefix, year, n) => `${prefix}-${year}-${String(n).padStart(5, '0')}`;

export const pdfFilename = (doc) => `${docConfig(doc).label}-${doc.receiptNumber}.pdf`;
