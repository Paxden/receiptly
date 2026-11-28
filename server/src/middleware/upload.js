import multer from 'multer';
import { HttpError } from './errors.js';

// Logo is kept in memory (max 1MB) and stored in MongoDB, so it survives
// hosts with ephemeral disks (Render, Railway, Heroku...).
export const uploadLogo = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (['image/png', 'image/jpeg'].includes(file.mimetype)) cb(null, true);
    else cb(new HttpError(400, 'Logo must be a PNG or JPG image'));
  },
}).single('logo');

// Never trust the client's mimetype: check the file's magic bytes.
export function detectImageType(buf) {
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return 'image/png';
  }
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  return null;
}
