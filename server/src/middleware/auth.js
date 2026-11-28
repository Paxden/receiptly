import jwt from 'jsonwebtoken';
import Business from '../models/Business.js';
import { HttpError } from './errors.js';

export const signToken = (id) => jwt.sign({ sub: String(id) }, process.env.JWT_SECRET, { expiresIn: '7d' });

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

  const business = await Business.findById(payload.sub);
  if (!business) throw new HttpError(401, 'Account not found');
  req.business = business;
  next();
}
