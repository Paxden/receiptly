import { createHash, randomBytes } from 'node:crypto';

export const RESET_TTL_MS = 60 * 60 * 1000; // 1 hour

export const hashToken = (token) => createHash('sha256').update(String(token)).digest('hex');

// The raw token goes in the email link; only its hash is saved, so a database leak can't be used to reset accounts.
export function createResetToken(now = Date.now()) {
  const token = randomBytes(32).toString('hex');
  return { token, hash: hashToken(token), expires: new Date(now + RESET_TTL_MS) };
}

// Where the reset link points: APP_URL, else the first CLIENT_URL entry.
export function appBaseUrl() {
  const first = (process.env.CLIENT_URL || 'http://localhost:5173').split(',')[0].trim();
  return (process.env.APP_URL || first).replace(/\/+$/, '');
}
