// The three documents a business can write. Everything that differs between them lives here,
// so the PDF, messages, numbering and screens all read the same wording.
export const DOC_TYPE_KEYS = ['receipt', 'invoice', 'quotation'];
export const THEME_KEYS = ['classic', 'modern', 'minimal'];

export const DOC_TYPES = {
  receipt: {
    label: 'Receipt',
    noun: 'receipt',
    title: 'RECEIPT',
    toLabel: 'BILLED TO',
    totalLabel: 'TOTAL PAID',
    signLabel: 'CUSTOMER SIGNATURE',
    counterField: 'receiptCounter',
    prefixField: 'receiptPrefix',
    defaultPrefix: 'RCT',
    dateLabel: null,
  },
  invoice: {
    label: 'Invoice',
    noun: 'invoice',
    title: 'INVOICE',
    toLabel: 'BILL TO',
    totalLabel: 'AMOUNT DUE',
    signLabel: 'CUSTOMER SIGNATURE',
    counterField: 'invoiceCounter',
    prefixField: 'invoicePrefix',
    defaultPrefix: 'INV',
    dateLabel: 'DUE DATE',
  },
  quotation: {
    label: 'Quotation',
    noun: 'quotation',
    title: 'QUOTATION',
    toLabel: 'PREPARED FOR',
    totalLabel: 'QUOTE TOTAL',
    signLabel: 'ACCEPTED BY (CUSTOMER)',
    counterField: 'quotationCounter',
    prefixField: 'quotationPrefix',
    defaultPrefix: 'QUO',
    dateLabel: 'VALID UNTIL',
  },
};

// Old receipts were saved before document types existed and have no docType.
export const docTypeOf = (doc) => (DOC_TYPES[doc?.docType] ? doc.docType : 'receipt');
export const docConfig = (doc) => DOC_TYPES[docTypeOf(doc)];

export const themeOf = (business) => (THEME_KEYS.includes(business?.theme) ? business.theme : 'classic');

export const prefixFor = (business, docType) => {
  const cfg = DOC_TYPES[docType] || DOC_TYPES.receipt;
  return business?.[cfg.prefixField] || cfg.defaultPrefix;
};

export const formatNumber = (prefix, n) => `${prefix}-${String(n).padStart(5, '0')}`;

export const pdfFilename = (doc) => `${docConfig(doc).label}-${doc.receiptNumber}.pdf`;
