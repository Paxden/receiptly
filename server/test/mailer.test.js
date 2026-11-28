import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { isMailConfigured, sendReceiptEmail } from '../src/utils/mailer.js';
import { HttpError } from '../src/middleware/errors.js';

const KEYS = ['GMAIL_CLIENT_ID', 'GMAIL_CLIENT_SECRET', 'GMAIL_REFRESH_TOKEN', 'GMAIL_USER', 'BREVO_API_KEY', 'MAIL_FROM', 'SMTP_HOST', 'SMTP_USER', 'SMTP_PASS'];
const savedEnv = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));
const realFetch = globalThis.fetch;

function resetEnv(values = {}) {
  for (const k of KEYS) delete process.env[k];
  Object.assign(process.env, values);
}
afterEach(() => {
  globalThis.fetch = realFetch;
  for (const k of KEYS) {
    if (savedEnv[k] === undefined) delete process.env[k];
    else process.env[k] = savedEnv[k];
  }
});

const business = { businessName: 'Amaka <Fabrics> & Sons', email: 'amaka@example.com' };
const receipt = { receiptNumber: 'AMK-00001', customerName: 'Ada "Obi"', total: 1500, currency: 'NGN' };
const pdf = Buffer.from('%PDF-1.3 fake pdf bytes');

test('isMailConfigured needs a complete set of settings', () => {
  resetEnv();
  assert.equal(isMailConfigured(), false);
  resetEnv({ BREVO_API_KEY: 'k' });
  assert.equal(isMailConfigured(), false, 'API key without a sender address is not enough');
  resetEnv({ BREVO_API_KEY: 'k', MAIL_FROM: 'noreply@example.com' });
  assert.equal(isMailConfigured(), true);
  resetEnv({ SMTP_HOST: 'h', SMTP_USER: 'u', SMTP_PASS: 'p' });
  assert.equal(isMailConfigured(), true);
});

test('Brevo: sends the right request with the PDF attached', async () => {
  resetEnv({ BREVO_API_KEY: 'secret-key', MAIL_FROM: 'Receiptly <noreply@example.com>' });
  let seen;
  globalThis.fetch = async (url, init) => {
    seen = { url, init, body: JSON.parse(init.body) };
    return new Response(JSON.stringify({ messageId: '<1@x>' }), { status: 201 });
  };

  await sendReceiptEmail({ to: 'ada@example.com', business, receipt, pdf });

  assert.equal(seen.url, 'https://api.brevo.com/v3/smtp/email');
  assert.equal(seen.init.method, 'POST');
  assert.equal(seen.init.headers['api-key'], 'secret-key');
  assert.deepEqual(seen.body.sender, { email: 'noreply@example.com', name: 'Amaka <Fabrics> & Sons' });
  assert.deepEqual(seen.body.to, [{ email: 'ada@example.com' }]);
  assert.deepEqual(seen.body.replyTo, { email: 'amaka@example.com' });
  assert.match(seen.body.subject, /AMK-00001/);
  assert.equal(seen.body.attachment[0].name, 'Receipt-AMK-00001.pdf');
  assert.equal(Buffer.from(seen.body.attachment[0].content, 'base64').toString(), pdf.toString());
  // HTML body must escape names so a business name cannot inject markup
  assert.ok(seen.body.htmlContent.includes('Ada &quot;Obi&quot;'));
  assert.ok(!seen.body.htmlContent.includes('<Fabrics>'));
});

test('Brevo: provider errors become a 502 with a readable message', async () => {
  resetEnv({ BREVO_API_KEY: 'k', MAIL_FROM: 'noreply@example.com' });

  globalThis.fetch = async () =>
    new Response(JSON.stringify({ code: 'invalid_parameter', message: 'Sender is not valid' }), { status: 400 });
  await assert.rejects(
    () => sendReceiptEmail({ to: 'a@b.co', business, receipt, pdf }),
    (e) => e instanceof HttpError && e.status === 502 && /Sender is not valid/.test(e.message),
  );

  globalThis.fetch = async () => new Response('{}', { status: 401 });
  await assert.rejects(
    () => sendReceiptEmail({ to: 'a@b.co', business, receipt, pdf }),
    (e) => e instanceof HttpError && e.status === 502 && /API key/.test(e.message),
  );

  globalThis.fetch = async () => {
    throw new Error('network down');
  };
  await assert.rejects(
    () => sendReceiptEmail({ to: 'a@b.co', business, receipt, pdf }),
    (e) => e instanceof HttpError && e.status === 502,
  );
});

const GMAIL = {
  GMAIL_CLIENT_ID: 'cid',
  GMAIL_CLIENT_SECRET: 'csecret',
  GMAIL_REFRESH_TOKEN: 'rtoken',
  GMAIL_USER: 'shop@gmail.com',
};

test('Gmail API: refreshes a token, then sends a raw MIME message with the PDF over HTTPS', async () => {
  resetEnv(GMAIL);
  assert.equal(isMailConfigured(), true);
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init });
    if (String(url).includes('oauth2.googleapis.com')) {
      return new Response(JSON.stringify({ access_token: 'tok-1', expires_in: 3600 }), { status: 200 });
    }
    return new Response(JSON.stringify({ id: 'm1' }), { status: 200 });
  };

  await sendReceiptEmail({ to: 'ada@example.com', business, receipt, pdf });

  const token = calls.find((c) => c.url.includes('oauth2.googleapis.com'));
  assert.match(String(token.init.body), /grant_type=refresh_token/);
  assert.match(String(token.init.body), /refresh_token=rtoken/);
  const send = calls.find((c) => c.url.includes('gmail.googleapis.com'));
  assert.equal(send.init.headers.authorization, 'Bearer tok-1');
  const raw = Buffer.from(JSON.parse(send.init.body).raw, 'base64url').toString();
  assert.match(raw, /To: ada@example.com/);
  assert.match(raw, /Reply-To: amaka@example.com/);
  assert.match(raw, /filename="?Receipt-AMK-00001\.pdf"?/);
  assert.match(raw, /shop@gmail.com/);
});

test('Gmail API: errors become a readable 502', async () => {
  resetEnv(GMAIL);
  globalThis.fetch = async (url) =>
    String(url).includes('oauth2')
      ? new Response(JSON.stringify({ access_token: 't', expires_in: 3600 }), { status: 200 })
      : new Response(JSON.stringify({ error: { message: 'Daily user sending limit exceeded' } }), { status: 429 });
  await assert.rejects(
    () => sendReceiptEmail({ to: 'a@b.co', business, receipt, pdf }),
    (e) => e instanceof HttpError && e.status === 502 && /sending limit exceeded/.test(e.message),
  );
});
