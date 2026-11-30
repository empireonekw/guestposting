import crypto from 'node:crypto';
import QRCode from 'qrcode';
import BRAND from '@/data/brand';

// Module 11: two-step login with an authenticator app (Google
// Authenticator, Microsoft Authenticator, 1Password...). Standard TOTP
// (RFC 6238): 6 digits, 30-second steps, SHA-1. One step either side is
// accepted for clock drift, and a step can only be used once.

const STEP = 30;
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

const toBase32 = (buf) => {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
};

const fromBase32 = (text) => {
  const clean = String(text).toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const out = [];
  for (const ch of clean) {
    value = (value << 5) | B32.indexOf(ch);
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
};

const codeAt = (secret, step) => {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const hmac = crypto.createHmac('sha1', fromBase32(secret)).update(counter).digest();
  const offset = hmac[hmac.length - 1] & 15;
  const n = ((hmac[offset] & 127) << 24) | (hmac[offset + 1] << 16) | (hmac[offset + 2] << 8) | hmac[offset + 3];
  return String(n % 1_000_000).padStart(6, '0');
};

export const newSecret = () => toBase32(crypto.randomBytes(20));

// The step the code belongs to, or null. Steps at or before `lastStep`
// were already used.
export const checkCode = (secret, code, lastStep = -1, now = Date.now()) => {
  const clean = String(code || '').replace(/\s+/g, '');
  if (!/^\d{6}$/.test(clean)) return null;
  const current = Math.floor(now / 1000 / STEP);
  for (const step of [current - 1, current, current + 1]) {
    if (step > lastStep && crypto.timingSafeEqual(Buffer.from(codeAt(secret, step)), Buffer.from(clean))) return step;
  }
  return null;
};

// For tests and the setup screen's check.
export const currentCode = (secret, now = Date.now()) => codeAt(secret, Math.floor(now / 1000 / STEP));

// ---------- secrets at rest ----------

// The authenticator secret is encrypted with a key from TWO_FACTOR_KEY (or,
// if that isn't set, JWT_SECRET). Changing that key turns two-step login
// off for everyone (they set it up again).
const key = () => crypto.createHash('sha256').update(`2fa:${process.env.TWO_FACTOR_KEY || process.env.JWT_SECRET || ''}`).digest();

export const sealSecret = (secret) => {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const body = Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()]);
  return ['v1', iv.toString('base64'), cipher.getAuthTag().toString('base64'), body.toString('base64')].join(':');
};

export const openSecret = (sealed) => {
  try {
    const [v, iv, tag, body] = String(sealed || '').split(':');
    if (v !== 'v1') return null;
    const decipher = crypto.createDecipheriv('aes-256-gcm', key(), Buffer.from(iv, 'base64'));
    decipher.setAuthTag(Buffer.from(tag, 'base64'));
    return Buffer.concat([decipher.update(Buffer.from(body, 'base64')), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
};

// ---------- backup codes ----------

// Ten one-time codes like "k7qd-2mxp" for when the phone is lost.
const ABC = 'abcdefghjkmnpqrstuvwxyz23456789';
const hashBackup = (code) => crypto.createHash('sha256').update(`backup:${String(code).toLowerCase().replace(/[^a-z0-9]/g, '')}`).digest('hex');

export const newBackupCodes = () => {
  const codes = Array.from({ length: 10 }, () => {
    const bytes = crypto.randomBytes(8);
    const s = [...bytes].map((b) => ABC[b % ABC.length]).join('');
    return `${s.slice(0, 4)}-${s.slice(4)}`;
  });
  return { codes, hashes: codes.map(hashBackup) };
};

// The stored hash for a typed backup code, or null when it can't be one.
export const backupHash = (code) => {
  const clean = String(code || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  return clean.length === 8 ? hashBackup(clean) : null;
};

// ---------- the setup QR code ----------

export const otpauthUrl = (secret, email) => {
  const issuer = BRAND.name;
  const label = encodeURIComponent(`${issuer}:${email}`);
  return `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=${STEP}`;
};

export const qrSvg = (text) => QRCode.toString(text, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#111111', light: '#ffffff' } });
