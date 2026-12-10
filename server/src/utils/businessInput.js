import { HttpError } from '../middleware/errors.js';
import { detectImageType } from '../middleware/upload.js';
import { THEME_KEYS } from './docTypes.js';
import { parseSignature } from './signature.js';

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const CURRENCIES = ['NGN', 'USD', 'GBP', 'EUR', 'GHS', 'KES', 'ZAR'];

export const clean = (v) => String(v ?? '').trim();

export function pickProfileFields(body) {
  const currency = clean(body.currency).toUpperCase();
  const prefixOf = (v, fallback) => clean(v).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || fallback;
  const theme = clean(body.theme).toLowerCase();
  return {
    ownerName: clean(body.ownerName).slice(0, 120),
    signatoryTitle: clean(body.signatoryTitle).slice(0, 80),
    email: clean(body.email).toLowerCase().slice(0, 120),
    itemMode: clean(body.itemMode).toLowerCase() === 'gold' ? 'gold' : 'standard',
    bankName: clean(body.bankName).slice(0, 80),
    accountNumber: clean(body.accountNumber).slice(0, 40),
    accountName: clean(body.accountName).slice(0, 120),
    phone: clean(body.phone).slice(0, 40),
    address: clean(body.address).slice(0, 200),
    city: clean(body.city).slice(0, 80),
    country: clean(body.country).slice(0, 80) || 'Nigeria',
    website: clean(body.website).slice(0, 100),
    taxId: clean(body.taxId).slice(0, 60),
    footerNote: clean(body.footerNote).slice(0, 300),
    currency: CURRENCIES.includes(currency) ? currency : 'NGN',
    receiptPrefix: prefixOf(body.receiptPrefix, 'RCT'),
    invoicePrefix: prefixOf(body.invoicePrefix, 'INV'),
    quotationPrefix: prefixOf(body.quotationPrefix, 'QUO'),
    theme: THEME_KEYS.includes(theme) ? theme : 'classic',
  };
}

// Returns { logoData, logoType } for an uploaded file, or null when none was sent.
export function readLogo(file) {
  if (!file) return null;
  const logoType = detectImageType(file.buffer);
  if (!logoType) throw new HttpError(400, 'Logo must be a valid PNG or JPG image');
  return { logoData: file.buffer, logoType };
}

// The owner's signature arrives as a PNG data URL in the `signature` field.
// Returns { set } to store a new one, { unset } to clear it, or null to leave it as it is.
export function readOwnerSignature(body) {
  if (clean(body.removeSignature) === 'true') return { unset: true };
  const raw = clean(body.signature);
  if (!raw) return null;
  return { set: parseSignature(raw) };
}

export function toPublicBusiness(b) {
  const out = {
    id: b._id,
    businessName: b.businessName,
    ownerName: b.ownerName,
    email: b.email,
    signatoryTitle: b.signatoryTitle,
    itemMode: b.itemMode === 'gold' ? 'gold' : 'standard',
    bankName: b.bankName,
    accountNumber: b.accountNumber,
    accountName: b.accountName,
    hasSignature: Boolean(b.signatureData && b.signatureData.length),
    phone: b.phone,
    address: b.address,
    city: b.city,
    country: b.country,
    website: b.website,
    taxId: b.taxId,
    footerNote: b.footerNote,
    currency: b.currency,
    receiptPrefix: b.receiptPrefix,
    invoicePrefix: b.invoicePrefix || 'INV',
    quotationPrefix: b.quotationPrefix || 'QUO',
    theme: THEME_KEYS.includes(b.theme) ? b.theme : 'classic',
    hasLogo: Boolean(b.logoType),
  };
  if (b.logoData && b.logoType) {
    out.logoDataUrl = `data:${b.logoType};base64,${b.logoData.toString('base64')}`;
  }
  if (b.signatureData && b.signatureData.length) {
    out.signatureDataUrl = `data:image/png;base64,${b.signatureData.toString('base64')}`;
  }
  return out;
}
