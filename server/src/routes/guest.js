import { Router } from 'express';
import { uploadLogo } from '../middleware/upload.js';
import { HttpError } from '../middleware/errors.js';
import { EMAIL_RE, clean, pickProfileFields, readLogo } from '../utils/businessInput.js';
import { computeTotals } from '../utils/money.js';
import { parseReceiptInput } from '../utils/receiptInput.js';
import { buildReceiptPdf } from '../utils/pdf.js';
import { pdfFilename, prefixFor } from '../utils/docTypes.js';

// Guest mode: no account, nothing is stored. Business details + receipt come in, a PDF goes straight back.
const router = Router();

router.post('/receipt', uploadLogo, async (req, res) => {
  const body = req.body || {};
  const businessName = clean(body.businessName).slice(0, 120);
  if (!businessName) throw new HttpError(400, 'Business name is required');

  const email = clean(body.email).toLowerCase();
  if (email && !EMAIL_RE.test(email)) throw new HttpError(400, 'Business email is not valid');

  let rawReceipt;
  try {
    rawReceipt = JSON.parse(body.receipt || '{}');
  } catch {
    throw new HttpError(400, 'Receipt details are not valid');
  }
  const input = parseReceiptInput(rawReceipt);
  const totals = computeTotals(input.items, input);

  const profile = pickProfileFields(body);
  const logo = readLogo(req.file);
  const receiptNumber =
    clean(body.receiptNumber).replace(/[^A-Za-z0-9-]/g, '').slice(0, 24) ||
    `${prefixFor(profile, input.docType)}-${Date.now().toString(36).toUpperCase()}`;

  const pdf = await buildReceiptPdf({
    business: { ...profile, businessName, email, ...(logo || {}) },
    receipt: { ...input, ...totals, receiptNumber, currency: profile.currency, status: 'issued' },
  });

  res.set({
    'Content-Type': 'application/pdf',
    'Content-Length': pdf.length,
    'Content-Disposition': `inline; filename="${pdfFilename({ docType: input.docType, receiptNumber })}"`,
    'Cache-Control': 'no-store',
  });
  res.send(pdf);
});

export default router;
