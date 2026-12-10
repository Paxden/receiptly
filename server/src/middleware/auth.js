import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import Business from '../models/Business.js';
import User from '../models/User.js';
import { HttpError } from './errors.js';

export const signToken = (id) => jwt.sign({ sub: String(id) }, process.env.JWT_SECRET, { expiresIn: '7d' });

// Who is signed in. Sets req.user.
export async function requireAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw new HttpError(401, 'Please sign in');

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    throw new HttpError(401, 'Session expired, please sign in again');
  }

  const user = await User.findById(payload.sub);
  if (!user) throw new HttpError(401, 'Account not found');
  req.user = user;
  next();
}

// Which company the request is for. The app sends it in X-Business-Id; it must belong to the signed-in user.
// Without the header the user's first company is used. Sets req.business.
export async function requireBusiness(req, _res, next) {
  const id = req.headers['x-business-id'];
  let business;
  if (id) {
    if (!mongoose.isValidObjectId(id)) throw new HttpError(400, 'Company is not valid');
    business = await Business.findOne({ _id: id, owner: req.user._id });
    if (!business) throw new HttpError(404, 'Company not found');
  } else {
    business = await Business.findOne({ owner: req.user._id }).sort({ createdAt: 1 });
    if (!business) throw new HttpError(409, 'Create a company first');
  }
  req.business = business;
  next();
}
