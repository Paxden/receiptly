// Mirrors server/src/utils/whatsapp.js normalizePhone so guest receipts can open WhatsApp
// straight to the customer. Keep the two in step.
const COUNTRY_CODES = {
  nigeria: '234',
  ghana: '233',
  kenya: '254',
  'south africa': '27',
  'united kingdom': '44',
  uk: '44',
  'united states': '1',
  usa: '1',
  us: '1',
  cameroon: '237',
  tanzania: '255',
  uganda: '256',
};

export function normalizePhone(raw, country = 'Nigeria') {
  const input = String(raw ?? '').trim();
  let digits = input.replace(/\D/g, '');
  if (!digits) return null;
  const cc = COUNTRY_CODES[String(country ?? '').trim().toLowerCase()];

  if (input.startsWith('+')) {
    // already international
  } else if (digits.startsWith('00')) {
    digits = digits.slice(2);
  } else if (digits.startsWith('0')) {
    if (!cc) return null;
    digits = cc + digits.slice(1);
  } else if (cc && digits.length <= 10) {
    digits = cc + digits;
  }
  if (cc && digits.startsWith(`${cc}0`)) digits = cc + digits.slice(cc.length + 1);
  return digits.length >= 8 && digits.length <= 15 ? digits : null;
}
