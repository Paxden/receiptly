import { Router } from 'express';
import Business from '../models/Business.js';
import Receipt from '../models/Receipt.js';
import { HttpError } from '../middleware/errors.js';
import { buildReceiptPdf } from '../utils/pdf.js';
import { parseSignature } from '../utils/signature.js';
import { docConfig, docTypeOf, pdfFilename } from '../utils/docTypes.js';

// No sign-in here: access is by the long random token in the link the business owner shares.
const router = Router();
const TOKEN_RE = /^[A-Za-z0-9_-]{20,64}$/;
const checkToken = (token) => {
  if (!TOKEN_RE.test(token)) throw new HttpError(404, 'Not found');
};

export async function servePublicPdf(req, res) {
  const { token } = req.params;
  checkToken(token);

  const receipt = await Receipt.findOne({ shareToken: token }).select('+signatureData');
  if (!receipt) throw new HttpError(404, 'Document not found');

  const business = await Business.findById(receipt.business).select('+logoData +signatureData');
  const pdf = await buildReceiptPdf({ business, receipt });

  res.set({
    'Content-Type': 'application/pdf',
    'Content-Length': pdf.length,
    'Content-Disposition': `inline; filename="${pdfFilename(receipt)}"`,
    'Cache-Control': 'private, no-store',
    'X-Robots-Tag': 'noindex, nofollow',
  });
  res.send(pdf);
}

router.get('/receipts/:token/receipt.pdf', servePublicPdf);

// What the customer sees on the signing page (no contact details, no tokens).
router.get('/sign/:token', async (req, res) => {
  checkToken(req.params.token);
  const receipt = await Receipt.findOne({ signToken: req.params.token });
  if (!receipt) throw new HttpError(404, 'This signing link is not valid');
  const business = await Business.findById(receipt.business);

  res.json({
    businessName: business?.businessName || '',
    docType: docTypeOf(receipt),
    docLabel: docConfig(receipt).label,
    receiptNumber: receipt.receiptNumber,
    customerName: receipt.customerName,
    date: receipt.date,
    items: receipt.items.map((i) => ({ description: i.description, quantity: i.quantity, unit: i.unit || '', unitPrice: i.unitPrice })),
    subtotal: receipt.subtotal,
    discount: receipt.discount,
    total: receipt.total,
    currency: receipt.currency,
    status: receipt.status,
    signed: Boolean(receipt.signedAt),
    signedAt: receipt.signedAt || null,
  });
});

router.post('/sign/:token', async (req, res) => {
  const { token } = req.params;
  checkToken(token);
  const png = parseSignature(req.body?.signature);

  // one atomic step: only an unsigned, valid receipt can take a signature, and only once
  const updated = await Receipt.findOneAndUpdate(
    { signToken: token, signedAt: { $exists: false }, status: 'issued' },
    { $set: { signatureData: png, signedAt: new Date(), signedVia: 'link' } },
  );
  if (!updated) {
    const existing = await Receipt.findOne({ signToken: token });
    if (!existing) throw new HttpError(404, 'This signing link is not valid');
    if (existing.status === 'void') throw new HttpError(400, `This ${docConfig(existing).noun} has been voided and can no longer be signed`);
    throw new HttpError(409, `This ${docConfig(existing).noun} has already been signed`);
  }
  res.json({ message: `Thank you. Your signature has been added to the ${docConfig(updated).noun}.` });
});

export default router;
