import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import Business from '../src/models/Business.js';
import { createApp } from '../src/app.js';
import { createResetToken, hashToken } from '../src/utils/resetToken.js';

Object.assign(process.env, {
  GMAIL_CLIENT_ID: 'c',
  GMAIL_CLIENT_SECRET: 's',
  GMAIL_REFRESH_TOKEN: 'r',
  GMAIL_USER: 'shop@gmail.com',
  CLIENT_URL: 'https://app.example.com,http://localhost:5173',
});
delete process.env.APP_URL;

const realFetch = globalThis.fetch;
let server;
let base;
let sent;
let stored; // what the fake DB holds for the one account
let consumed;

before(async () => {
  server = createApp().listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;

  Business.findOne = async ({ email }) => (email === 'amaka@example.com' ? { _id: 'b1', email } : null);
  Business.updateOne = async (_f, update) => {
    stored = update.$set;
  };
  Business.findOneAndUpdate = async (filter, update) => {
    const ok = stored && filter.resetTokenHash === stored.resetTokenHash && stored.resetExpires > filter.resetExpires.$gt;
    if (!ok) return null;
    consumed = update;
    stored = null; // single use
    return { _id: 'b1' };
  };
});
beforeEach(() => {
  sent = [];
  stored = null;
  consumed = null;
  globalThis.fetch = async (url, init) => {
    if (String(url).startsWith(base)) return realFetch(url, init);
    if (String(url).includes('oauth2')) return new Response(JSON.stringify({ access_token: 't', expires_in: 3600 }));
    // mail clients undo quoted-printable (soft line breaks and =3D); do the same here
    sent.push(
      Buffer.from(JSON.parse(init.body).raw, 'base64url')
        .toString()
        .replace(/=\r?\n/g, '')
        .replace(/=3D/g, '='),
    );
    return new Response('{}', { status: 200 });
  };
});
after(() => {
  globalThis.fetch = realFetch;
  server.close();
});

const post = (path, body) =>
  realFetch(`${base}/api/auth/${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

test('resetToken: hash differs from token, expires in ~1 hour', () => {
  const { token, hash, expires } = createResetToken(1000);
  assert.notEqual(token, hash);
  assert.equal(hashToken(token), hash);
  assert.equal(expires.getTime(), 1000 + 3600 * 1000);
});

test('forgot: same reply for known and unknown emails; only known ones get a mail', async () => {
  const known = await post('forgot', { email: 'amaka@example.com' });
  const unknown = await post('forgot', { email: 'nobody@example.com' });
  assert.equal(known.status, 200);
  assert.deepEqual(await known.json(), await unknown.json());
  assert.equal(sent.length, 1);
  assert.match(sent[0], /To: amaka@example.com/);
  assert.match(sent[0], /https:\/\/app\.example\.com\/reset-password\?token=[0-9a-f]{64}/);
  assert.ok(stored.resetTokenHash && stored.resetExpires > new Date());
  // the raw token is only in the email, never stored
  const token = /token=([0-9a-f]{64})/.exec(sent[0])[1];
  assert.notEqual(stored.resetTokenHash, token);
  assert.equal(stored.resetTokenHash, hashToken(token));
});

test('reset: valid token sets a new password once, then the link is dead', async () => {
  await post('forgot', { email: 'amaka@example.com' });
  const token = /token=([0-9a-f]{64})/.exec(sent[0])[1];

  const bad = await post('reset', { token, password: 'short' });
  assert.equal(bad.status, 400);
  const mismatch = await post('reset', { token, password: 'longenough1', confirmPassword: 'different11' });
  assert.equal(mismatch.status, 400);

  const ok = await post('reset', { token, password: 'longenough1', confirmPassword: 'longenough1' });
  assert.equal(ok.status, 200);
  assert.ok(await bcrypt.compare('longenough1', consumed.$set.password));
  assert.deepEqual(consumed.$unset, { resetTokenHash: 1, resetExpires: 1 });

  const again = await post('reset', { token, password: 'longenough1' });
  assert.equal(again.status, 400);
  assert.match((await again.json()).message, /expired or was already used/);
});

test('reset: a made-up token is rejected', async () => {
  const res = await post('reset', { token: 'f'.repeat(64), password: 'longenough1' });
  assert.equal(res.status, 400);
});

test('register: mismatched confirm password is rejected before touching the database', async () => {
  const fd = new FormData();
  fd.append('businessName', 'X');
  fd.append('email', 'x@example.com');
  fd.append('password', 'longenough1');
  fd.append('confirmPassword', 'different11');
  const res = await realFetch(`${base}/api/auth/register`, { method: 'POST', body: fd });
  assert.equal(res.status, 400);
  assert.match((await res.json()).message, /do not match/);
});
