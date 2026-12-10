import { Router } from 'express';
import mongoose from 'mongoose';
import Business from '../models/Business.js';
import { requireAuth } from '../middleware/auth.js';
import { uploadLogo } from '../middleware/upload.js';
import { HttpError } from '../middleware/errors.js';
import { clean, pickProfileFields, readLogo, readOwnerSignature, toPublicBusiness } from '../utils/businessInput.js';

const router = Router();
router.use(requireAuth);

export const MAX_COMPANIES = 10;
const withFiles = '+logoData +signatureData';

// The signed-in user and every company they own. The app calls this when it opens.
router.get('/', async (req, res) => {
  const list = await Business.find({ owner: req.user._id }).sort({ createdAt: 1 }).select(withFiles);
  res.json({
    user: { id: req.user._id, name: req.user.name, email: req.user.email },
    businesses: list.map(toPublicBusiness),
  });
});

// multipart/form-data: text fields + optional `logo` file + optional `signature` (PNG data URL)
router.post('/', uploadLogo, async (req, res) => {
  const body = req.body || {};
  const businessName = clean(body.businessName).slice(0, 120);
  if (!businessName) throw new HttpError(400, 'Company name is required');
  if ((await Business.countDocuments({ owner: req.user._id })) >= MAX_COMPANIES) {
    throw new HttpError(400, `You can have up to ${MAX_COMPANIES} companies`);
  }

  const logo = readLogo(req.file);
  const sig = readOwnerSignature(body);
  const created = await Business.create({
    owner: req.user._id,
    businessName,
    ...pickProfileFields(body),
    ...(logo || {}),
    ...(sig?.set ? { signatureData: sig.set } : {}),
  });
  const business = await Business.findById(created._id).select(withFiles);
  res.status(201).json({ business: toPublicBusiness(business) });
});

router.put('/:id', uploadLogo, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'Company not found');
  const body = req.body || {};
  const businessName = clean(body.businessName).slice(0, 120);
  if (!businessName) throw new HttpError(400, 'Company name is required');

  const update = { $set: { businessName, ...pickProfileFields(body) } };
  const unset = {};
  const logo = readLogo(req.file);
  if (logo) Object.assign(update.$set, logo);
  else if (body.removeLogo === 'true') Object.assign(unset, { logoData: 1, logoType: 1 });
  const sig = readOwnerSignature(body);
  if (sig?.set) update.$set.signatureData = sig.set;
  else if (sig?.unset) unset.signatureData = 1;
  if (Object.keys(unset).length) update.$unset = unset;

  // owner is part of the filter, so nobody can edit someone else's company
  const business = await Business.findOneAndUpdate({ _id: req.params.id, owner: req.user._id }, update, {
    new: true,
    runValidators: true,
  }).select(withFiles);
  if (!business) throw new HttpError(404, 'Company not found');
  res.json({ business: toPublicBusiness(business) });
});

export default router;
