import { Router } from 'express';
import Business from '../models/Business.js';
import { requireAuth } from '../middleware/auth.js';
import { uploadLogo } from '../middleware/upload.js';
import { HttpError } from '../middleware/errors.js';
import { clean, pickProfileFields, readLogo, toPublicBusiness } from '../utils/businessInput.js';

const router = Router();
router.use(requireAuth);

router.get('/me', async (req, res) => {
  const business = await Business.findById(req.business._id).select('+logoData');
  res.json({ business: toPublicBusiness(business) });
});

// multipart/form-data: text fields + optional `logo` file, or removeLogo=true
router.put('/me', uploadLogo, async (req, res) => {
  const body = req.body || {};
  const businessName = clean(body.businessName).slice(0, 120);
  if (!businessName) throw new HttpError(400, 'Business name is required');

  const update = { $set: { businessName, ...pickProfileFields(body) } };
  const logo = readLogo(req.file);
  if (logo) Object.assign(update.$set, logo);
  else if (body.removeLogo === 'true') update.$unset = { logoData: 1, logoType: 1 };

  const business = await Business.findByIdAndUpdate(req.business._id, update, {
    new: true,
    runValidators: true,
  }).select('+logoData');

  res.json({ business: toPublicBusiness(business) });
});

export default router;
