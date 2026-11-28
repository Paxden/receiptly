import { HttpError } from '../middleware/errors.js';

// The JSON body limit is 100kb, so keep the decoded PNG well under that (base64 adds a third).
export const MAX_SIGNATURE_BYTES = 60 * 1024;
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** Accepts "data:image/png;base64,..." and returns the PNG bytes, or throws a 400. */
export function parseSignature(dataUrl) {
  const match = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
  if (!match) throw new HttpError(400, 'Please draw a signature first');
  const png = Buffer.from(match[1], 'base64');
  if (png.length > MAX_SIGNATURE_BYTES) throw new HttpError(400, 'That signature image is too large');
  if (png.length < 60 || !png.subarray(0, 8).equals(PNG_MAGIC)) throw new HttpError(400, 'That signature image is not valid');
  return png;
}
