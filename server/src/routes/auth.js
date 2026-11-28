import { Router } from 'express';
import bcrypt from 'bcryptjs';
import Business from '../models/Business.js';
import { signToken } from '../middleware/auth.js';
import { uploadLogo } from '../middleware/upload.js';
import { HttpError } from '../middleware/errors.js';
import { EMAIL_RE, clean, pickProfileFields, readLogo, toPublicBusiness } from '../utils/businessInput.js';

const router = Router();

// multipart/form-data: text fields + optional `logo` file
router.post('/register', uploadLogo, async (req, res) => {
  const body = req.body || {};
  const businessName = clean(body.businessName).slice(0, 120);
  const email = clean(body.email).toLowerCase();
  const password = String(body.password || '');

  const errors = [];
  if (!businessName) errors.push('Business name is required');
  if (!EMAIL_RE.test(email)) errors.push('A valid email is required');
  if (password.length < 8) errors.push('Password must be at least 8 characters');
  if (errors.length) throw new HttpError(400, errors[0], errors);

  if (await Business.exists({ email })) {
    throw new HttpError(409, 'An account with this email already exists');
  }

  const logo = readLogo(req.file);
  const created = await Business.create({
    businessName,
    email,
    password: await bcrypt.hash(password, 12),
    ...pickProfileFields(body),
    ...(logo || {}),
  });

  const business = await Business.findById(created._id).select('+logoData');
  res.status(201).json({ token: signToken(created._id), business: toPublicBusiness(business) });
});

router.post('/login', async (req, res) => {
  const email = clean(req.body?.email).toLowerCase();
  const password = String(req.body?.password || '');

  const business = await Business.findOne({ email }).select('+password +logoData');
  const ok = business && (await bcrypt.compare(password, business.password));
  if (!ok) throw new HttpError(401, 'Incorrect email or password');

  res.json({ token: signToken(business._id), business: toPublicBusiness(business) });
});

export default router;
