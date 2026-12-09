import nodemailer from 'nodemailer';
import { HttpError } from '../middleware/errors.js';
import { formatMoney } from './money.js';
import { docConfig, pdfFilename } from './docTypes.js';

// Three ways to send, chosen by which settings exist (first match wins):
//  0. Gmail API (GMAIL_CLIENT_ID + GMAIL_CLIENT_SECRET + GMAIL_REFRESH_TOKEN + GMAIL_USER): HTTPS only,
//     so it works on Render's free tier. Plain Gmail SMTP does not (ports 465/587 are blocked there).
//  1. Brevo HTTP API (BREVO_API_KEY + MAIL_FROM): goes over HTTPS port 443, so it works on hosts
//     that block SMTP ports, including Render's free tier. Preferred.
//  2. SMTP (SMTP_HOST + SMTP_USER + SMTP_PASS): fine on a VPS, a paid Render instance, or locally.

const BREVO_URL = 'https://api.brevo.com/v3/smtp/email';
let transporter;

const gmailConfigured = () =>
  Boolean(
    process.env.GMAIL_CLIENT_ID &&
      process.env.GMAIL_CLIENT_SECRET &&
      process.env.GMAIL_REFRESH_TOKEN &&
      process.env.GMAIL_USER,
  );
const brevoConfigured = () => Boolean(process.env.BREVO_API_KEY && process.env.MAIL_FROM);
const smtpConfigured = () => Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

export const isMailConfigured = () => gmailConfigured() || brevoConfigured() || smtpConfigured();

// MAIL_FROM may be "name@example.com" or "Name <name@example.com>"; we only need the address.
const fromAddress = () => {
  const raw = process.env.MAIL_FROM || process.env.GMAIL_USER || process.env.SMTP_USER || '';
  const m = /<([^>]+)>/.exec(raw);
  return (m ? m[1] : raw).trim();
};

const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function buildMessage({ business, receipt }) {
  const total = formatMoney(receipt.total, receipt.currency);
  const name = business.businessName;
  const { label, noun } = docConfig(receipt);
  const lead = label === 'Receipt' ? 'Thank you for your purchase. ' : '';
  const line = `${lead}Your ${noun} ${receipt.receiptNumber} for ${total} is attached as a PDF.`;
  return {
    name,
    subject: `Your ${noun} ${receipt.receiptNumber} from ${name}`,
    text: `Hello ${receipt.customerName},\n\n${line}\n\n${name}`,
    html: `<p>Hello ${escapeHtml(receipt.customerName)},</p>
<p>${lead}Your ${noun} <strong>${escapeHtml(receipt.receiptNumber)}</strong> for <strong>${escapeHtml(total)}</strong> is attached as a PDF.</p>
<p>${escapeHtml(name)}</p>`,
    filename: pdfFilename(receipt),
  };
}

async function sendViaBrevo({ to, replyTo, msg, pdf }) {
  let res;
  try {
    res = await fetch(BREVO_URL, {
      method: 'POST',
      headers: { 'api-key': process.env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        sender: { email: fromAddress(), name: msg.name },
        to: [{ email: to }],
        ...(replyTo ? { replyTo: { email: replyTo } } : {}),
        subject: msg.subject,
        textContent: msg.text,
        htmlContent: msg.html,
        ...(pdf ? { attachment: [{ name: msg.filename, content: pdf.toString('base64') }] } : {}),
      }),
      signal: AbortSignal.timeout(20000),
    });
  } catch (err) {
    console.error('Brevo request failed:', err.message);
    throw new HttpError(502, 'Could not reach the email service. Please try again in a moment.');
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    console.error('Brevo rejected the email:', res.status, body);
    if (res.status === 401) {
      throw new HttpError(502, 'The email service rejected the server API key. Check BREVO_API_KEY.');
    }
    throw new HttpError(502, `The email service could not send this receipt${body.message ? `: ${body.message}` : '.'}`);
  }
}

const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GMAIL_SEND_URL = 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send';
let gmailToken = { value: null, expires: 0 };

async function gmailAccessToken() {
  if (gmailToken.value && Date.now() < gmailToken.expires - 60000) return gmailToken.value;
  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: process.env.GMAIL_CLIENT_ID,
      client_secret: process.env.GMAIL_CLIENT_SECRET,
      refresh_token: process.env.GMAIL_REFRESH_TOKEN,
      grant_type: 'refresh_token',
    }),
    signal: AbortSignal.timeout(15000),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.access_token) {
    console.error('Gmail token refresh failed:', res.status, body);
    throw new HttpError(502, 'Gmail rejected the server login. The refresh token may have expired; generate a new one.');
  }
  gmailToken = { value: body.access_token, expires: Date.now() + (body.expires_in || 3600) * 1000 };
  return gmailToken.value;
}

async function sendViaGmail({ to, replyTo, msg, pdf }) {
  try {
    // nodemailer only builds the MIME message here; nothing is sent over SMTP
    const builder = nodemailer.createTransport({ streamTransport: true, buffer: true, newline: 'unix' });
    const { message } = await builder.sendMail({
      from: `"${msg.name.replace(/["\r\n]/g, '')}" <${process.env.GMAIL_USER}>`,
      replyTo,
      to,
      subject: msg.subject,
      text: msg.text,
      html: msg.html,
      attachments: pdf ? [{ filename: msg.filename, content: pdf, contentType: 'application/pdf' }] : [],
    });

    const send = async (token) =>
      fetch(GMAIL_SEND_URL, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify({ raw: message.toString('base64url') }),
        signal: AbortSignal.timeout(20000),
      });

    let res = await send(await gmailAccessToken());
    if (res.status === 401) {
      gmailToken = { value: null, expires: 0 };
      res = await send(await gmailAccessToken());
    }
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      console.error('Gmail rejected the email:', res.status, body);
      throw new HttpError(502, `Gmail could not send this receipt${body.error?.message ? `: ${body.error.message}` : '.'}`);
    }
  } catch (err) {
    if (err instanceof HttpError) throw err;
    console.error('Gmail request failed:', err.message);
    throw new HttpError(502, 'Could not reach Gmail. Please try again in a moment.');
  }
}

async function sendViaSmtp({ to, replyTo, msg, pdf }) {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === 'true',
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      connectionTimeout: 15000,
      socketTimeout: 20000,
    });
  }
  try {
    await transporter.sendMail({
      from: `"${msg.name.replace(/["\r\n]/g, '')}" <${fromAddress()}>`,
      replyTo,
      to,
      subject: msg.subject,
      text: msg.text,
      html: msg.html,
      attachments: pdf ? [{ filename: msg.filename, content: pdf, contentType: 'application/pdf' }] : [],
    });
  } catch (err) {
    console.error('SMTP send failed:', err.message);
    throw new HttpError(502, 'Could not send the email. Please try again, or download the PDF and send it yourself.');
  }
}

async function sendEmail({ to, replyTo, msg, pdf }) {
  if (gmailConfigured()) return sendViaGmail({ to, replyTo, msg, pdf });
  if (brevoConfigured()) return sendViaBrevo({ to, replyTo, msg, pdf });
  return sendViaSmtp({ to, replyTo, msg, pdf });
}

export async function sendReceiptEmail({ to, business, receipt, pdf }) {
  return sendEmail({ to, replyTo: business.email, msg: buildMessage({ business, receipt }), pdf });
}

export async function sendPasswordResetEmail({ to, link }) {
  const safe = escapeHtml(link);
  return sendEmail({
    to,
    msg: {
      name: 'Receiptly',
      subject: 'Reset your Receiptly password',
      text: `Someone asked to reset the password for this account.\n\nChoose a new password here (the link works once and expires in 1 hour):\n${link}\n\nIf this was not you, ignore this email and your password stays the same.`,
      html: `<p>Someone asked to reset the password for this account.</p>
<p><a href="${safe}">Choose a new password</a></p>
<p>The link works once and expires in 1 hour. If this was not you, ignore this email and your password stays the same.</p>`,
    },
  });
}
