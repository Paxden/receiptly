import { Router } from 'express';
import Business from '../models/Business.js';
import Receipt from '../models/Receipt.js';
import { HttpError } from '../middleware/errors.js';
import { buildReceiptPdf } from '../utils/pdf.js';

// No sign-in here: access is by the long random token in the link the business owner shares.
const router = Router();
const TOKEN_RE = /^[A-Za-z0-9_-]{20,64}$/;

router.get('/receipts/:token/receipt.pdf', async (req, res) => {
  const { token } = req.params;
  if (!TOKEN_RE.test(token)) throw new HttpError(404, 'Receipt not found');

  const receipt = await Receipt.findOne({ shareToken: token });
  if (!receipt) throw new HttpError(404, 'Receipt not found');

  const business = await Business.findById(receipt.business).select('+logoData');
  const pdf = await buildReceiptPdf({ business, receipt });

  res.set({
    'Content-Type': 'application/pdf',
    'Content-Length': pdf.length,
    'Content-Disposition': `inline; filename="Receipt-${receipt.receiptNumber}.pdf"`,
    'Cache-Control': 'private, no-store',
    'X-Robots-Tag': 'noindex, nofollow',
  });
  res.send(pdf);
});

export default router;
