import { formatMoney } from './money.js';
import { docConfig } from './docTypes.js';

// Calling codes for the countries the app offers plus a few neighbours. Used only to turn a
// local number such as 0803 000 0000 into the international form WhatsApp links require.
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

/**
 * Returns digits only, in international format without "+", or null when the number can't be
 * trusted (then WhatsApp simply asks the user to pick a contact).
 */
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
    if (!cc) return null; // local number in a country we don't know
    digits = cc + digits.slice(1);
  } else if (cc && digits.length <= 10) {
    digits = cc + digits;
  }

  // "+234 (0) 803..." style: drop the stray trunk zero after the country code
  if (cc && digits.startsWith(`${cc}0`)) digits = cc + digits.slice(cc.length + 1);

  return digits.length >= 8 && digits.length <= 15 ? digits : null;
}

const fmtDay = (d) =>
  new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });

// The sentence that says what the document is. Receipts thank for a purchase; invoices and quotations do not.
function intro({ business, receipt }) {
  const cfg = docConfig(receipt);
  const total = formatMoney(receipt.total, receipt.currency);
  const hello = `Hello ${receipt.customerName},\n\n`;
  if (cfg.label === 'Invoice') {
    const due = receipt.dueDate ? ` Payment is due on ${fmtDay(receipt.dueDate)}.` : '';
    return { hello, text: `Here is invoice ${receipt.receiptNumber} (${total}) from ${business.businessName}.${due}` };
  }
  if (cfg.label === 'Quotation') {
    const valid = receipt.dueDate ? ` It is valid until ${fmtDay(receipt.dueDate)}.` : '';
    return { hello, text: `Here is our quotation ${receipt.receiptNumber} (${total}) from ${business.businessName}.${valid}` };
  }
  return { hello, text: `Thank you for your purchase from ${business.businessName}. Your receipt ${receipt.receiptNumber} (${total})` };
}

export function buildShareMessage({ business, receipt, url }) {
  const { hello, text } = intro({ business, receipt });
  const tail = docConfig(receipt).label === 'Receipt' ? ` is ready:\n${url}` : `\n${url}`;
  return `${hello}${text}${tail}`;
}

// Used when the PDF itself is attached, so there is no link in the text.
export function buildFileMessage({ business, receipt }) {
  const { hello, text } = intro({ business, receipt });
  return `${hello}${text}${docConfig(receipt).label === 'Receipt' ? ' is attached.' : '\nThe PDF is attached.'}`;
}

export function buildSignMessage({ business, receipt, url }) {
  const total = formatMoney(receipt.total, receipt.currency);
  const cfg = docConfig(receipt);
  const ask =
    cfg.label === 'Quotation'
      ? `Please accept quotation ${receipt.receiptNumber} (${total}) by signing here:`
      : `Please confirm you received ${cfg.noun} ${receipt.receiptNumber} (${total}) by signing here:`;
  return `Hello ${receipt.customerName},\n\n${business.businessName} would like your signature. ${ask}\n${url}`;
}

export function buildWhatsAppUrl(phone, message) {
  return `https://wa.me/${phone || ''}?text=${encodeURIComponent(message)}`;
}

// Public address of this API as customers will see it. Set PUBLIC_API_URL if you use a custom domain.
export function publicBaseUrl(req) {
  const fixed = process.env.PUBLIC_API_URL;
  return (fixed || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
}
