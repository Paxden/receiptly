import { Router } from 'express';
import bcrypt from 'bcryptjs';
import Business from '../models/Business.js';
import User from '../models/User.js';
import { signToken } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import { isMailConfigured, sendPasswordResetEmail } from '../utils/mailer.js';
import { appBaseUrl, createResetToken, hashToken } from '../utils/resetToken.js';
import { EMAIL_RE, clean, toPublicBusiness } from '../utils/businessInput.js';

const router = Router();

async function companiesOf(userId) {
  const list = await Business.find({ owner: userId }).sort({ createdAt: 1 }).select('+logoData +signatureData');
  return list.map(toPublicBusiness);
}

const publicUser = (u) => ({ id: u._id, name: u.name, email: u.email });

// Creating the account only needs who you are. Companies are added right after, inside the app.
router.post('/register', async (req, res) => {
  const body = req.body || {};
  const name = clean(body.name).slice(0, 120);
  const email = clean(body.email).toLowerCase();
  const password = String(body.password || '');

  const errors = [];
  if (!name) errors.push('Your name is required');
  if (!EMAIL_RE.test(email)) errors.push('A valid email is required');
  if (password.length < 8) errors.push('Password must be at least 8 characters');
  if (body.confirmPassword !== undefined && body.confirmPassword !== password) errors.push('Passwords do not match');
  if (errors.length) throw new HttpError(400, errors[0], errors);

  if (await User.exists({ email })) throw new HttpError(409, 'An account with this email already exists');

  const user = await User.create({ name, email, password: await bcrypt.hash(password, 12) });
  res.status(201).json({ token: signToken(user._id), user: publicUser(user), businesses: [] });
});

router.post('/login', async (req, res) => {
  const email = clean(req.body?.email).toLowerCase();
  const password = String(req.body?.password || '');

  const user = await User.findOne({ email }).select('+password');
  const ok = user && (await bcrypt.compare(password, user.password));
  if (!ok) throw new HttpError(401, 'Incorrect email or password');

  res.json({ token: signToken(user._id), user: publicUser(user), businesses: await companiesOf(user._id) });
});

const RESET_REPLY = {
  message: 'If an account exists for that email, a reset link is on its way. It expires in 1 hour.',
};

// Always the same reply, so the form can't be used to find out which emails are registered.
router.post('/forgot', async (req, res) => {
  const email = clean(req.body?.email).toLowerCase();
  if (EMAIL_RE.test(email)) {
    const account = await User.findOne({ email });
    if (account) {
      if (!isMailConfigured()) {
        console.warn('Password reset requested but email is not configured on the server.');
      } else {
        const { token, hash, expires } = createResetToken();
        await User.updateOne({ _id: account._id }, { $set: { resetTokenHash: hash, resetExpires: expires } });
        try {
          await sendPasswordResetEmail({ to: email, link: `${appBaseUrl()}/reset-password?token=${token}` });
        } catch (err) {
          console.error('Could not send reset email:', err.message);
        }
      }
    }
  }
  res.json(RESET_REPLY);
});

router.post('/reset', async (req, res) => {
  const token = clean(req.body?.token);
  const password = String(req.body?.password || '');
  if (password.length < 8) throw new HttpError(400, 'Password must be at least 8 characters');
  if (req.body?.confirmPassword !== undefined && req.body.confirmPassword !== password) {
    throw new HttpError(400, 'Passwords do not match');
  }
  if (!token) throw new HttpError(400, 'This reset link is not valid');

  // one atomic step: only a matching, unexpired token works, and it works once
  const updated = await User.findOneAndUpdate(
    { resetTokenHash: hashToken(token), resetExpires: { $gt: new Date() } },
    { $set: { password: await bcrypt.hash(password, 12) }, $unset: { resetTokenHash: 1, resetExpires: 1 } },
  );
  if (!updated) throw new HttpError(400, 'This reset link has expired or was already used. Request a new one.');
  res.json({ message: 'Password updated. You can sign in now.' });
});

export default router;
