import bcrypt from 'bcryptjs';
import User from '../models/User';
import { readLoginTicket } from '../auth';
import { json, readBody, serverError } from '../http';
import { str } from '../validate';
import { rateLimit, firstLimited, clientIp, MINUTE } from '../rateLimit';
import logActivity from '../logger';
import { getSecurity } from '../staff';
import {
  newSecret, checkCode, sealSecret, openSecret, newBackupCodes, backupHash, otpauthUrl, qrSvg,
} from '../twoFactor';
import { finishLogin, sessionPayload } from './authController';

// Module 11: two-step login. Anyone can turn it on in Settings → Security;
// the super admin can make it required for our team.

const SETUP_MINUTES = 15;
const SECRET_FIELDS = '+password +twoFactor.secret +twoFactor.pendingSecret +twoFactor.backupCodes +twoFactor.lastStep';
const bad = (message, field = 'code', status = 400) => json({ message, field }, status);

const withSecrets = (id) => User.findById(id).select(SECRET_FIELDS);

// Checks an app code (6 digits) or a backup code, and uses it up so it can't
// be used again. Returns 'app', 'backup' or null.
const useCode = async (user, code) => {
  const tf = user.twoFactor || {};
  if (/^\s*\d{3}\s?\d{3}\s*$/.test(String(code || ''))) {
    const secret = openSecret(tf.secret);
    const step = secret && checkCode(secret, code, tf.lastStep ?? -1);
    if (step === null || step === undefined || step === false) return null;
    const res = await User.updateOne(
      { _id: user._id, $or: [{ 'twoFactor.lastStep': { $lt: step } }, { 'twoFactor.lastStep': { $exists: false } }] },
      { $set: { 'twoFactor.lastStep': step } },
      { timestamps: false },
    );
    return res.modifiedCount ? 'app' : null;
  }
  const hash = backupHash(code);
  if (!hash) return null;
  const res = await User.updateOne({ _id: user._id, 'twoFactor.backupCodes': hash }, { $pull: { 'twoFactor.backupCodes': hash } }, { timestamps: false });
  return res.modifiedCount ? 'backup' : null;
};

const passwordOk = async (user, password) => !!user.password && typeof password === 'string' && bcrypt.compare(password, user.password);

const status = async (user) => {
  const fresh = await User.findById(user._id).select('role twoFactor.enabled twoFactor.enabledAt +twoFactor.backupCodes');
  const required = fresh.role === 'admin' && (await getSecurity()).requireStaff2fa;
  return {
    enabled: !!fresh.twoFactor?.enabled,
    enabledAt: fresh.twoFactor?.enabledAt || null,
    backupCodesLeft: fresh.twoFactor?.backupCodes?.length || 0,
    required,
  };
};

// POST /api/auth/login/2fa { ticket, code }: the second step of signing in.
export const loginSecondStep = async (request) => {
  try {
    const body = await readBody(request);
    const ticket = readLoginTicket(body.ticket);
    if (!ticket) return json({ message: 'That took too long. Sign in again.', expired: true }, 401);
    const limited = firstLimited(
      rateLimit('2fa-ip', clientIp(request), { limit: 30, windowMs: 15 * MINUTE }),
      rateLimit('2fa-account', ticket.id, { limit: 6, windowMs: 10 * MINUTE }),
    );
    if (limited) return limited;
    const user = await withSecrets(ticket.id);
    if (!user || (user.tokenVersion || 0) !== (ticket.v ?? 0) || !user.twoFactor?.enabled) {
      return json({ message: 'That took too long. Sign in again.', expired: true }, 401);
    }
    if (user.isSuspended) return json({ message: 'Your account has been suspended. Please contact support.' }, 403);
    const used = await useCode(user, str(body.code, 'code', 'Code', { max: 20 }));
    if (!used) return bad('That code isn’t right. Check the time on your phone, or use a backup code.');
    if (used === 'backup') await logActivity(user._id, '2FA_BACKUP_USED', user._id, 'Signed in with a backup code');
    const left = used === 'backup' ? Math.max(0, (user.twoFactor.backupCodes?.length || 1) - 1) : undefined;
    return json({ ...(await finishLogin(user)), ...(left !== undefined ? { backupCodesLeft: left } : {}) });
  } catch (error) {
    return serverError(error);
  }
};

// GET /api/auth/2fa
export const getTwoFactor = async (request, params, user) => {
  try {
    return json(await status(user));
  } catch (error) {
    return serverError(error);
  }
};

// POST /api/auth/2fa/setup { password }: a new secret and its QR code.
// Nothing changes until a code from the app is confirmed.
export const startSetup = async (request, params, user) => {
  try {
    const limited = rateLimit('2fa-setup', user.id, { limit: 10, windowMs: 15 * MINUTE });
    if (limited) return limited;
    const body = await readBody(request);
    const me = await withSecrets(user._id);
    if (me.twoFactor?.enabled) return bad('Two-step login is already on.', 'password', 409);
    if (!(await passwordOk(me, body.password))) return bad('That password isn’t right.', 'password');
    const secret = newSecret();
    await User.updateOne({ _id: me._id }, { $set: { 'twoFactor.pendingSecret': sealSecret(secret), 'twoFactor.pendingAt': new Date() } }, { timestamps: false });
    const url = otpauthUrl(secret, me.email);
    return json({ secret: secret.replace(/(.{4})/g, '$1 ').trim(), otpauthUrl: url, qr: await qrSvg(url), minutes: SETUP_MINUTES });
  } catch (error) {
    return serverError(error);
  }
};

// POST /api/auth/2fa/enable { code }: turns it on. Returns the backup codes
// (shown once) and a new session: every other sign-in on the account ends.
export const enableTwoFactor = async (request, params, user) => {
  try {
    const limited = rateLimit('2fa-enable', user.id, { limit: 10, windowMs: 15 * MINUTE });
    if (limited) return limited;
    const body = await readBody(request);
    const me = await withSecrets(user._id);
    if (me.twoFactor?.enabled) return bad('Two-step login is already on.', 'code', 409);
    const pending = openSecret(me.twoFactor?.pendingSecret);
    const fresh = me.twoFactor?.pendingAt && Date.now() - new Date(me.twoFactor.pendingAt).getTime() < SETUP_MINUTES * MINUTE;
    if (!pending || !fresh) return bad('The setup expired. Start again.', 'code', 410);
    const step = checkCode(pending, str(body.code, 'code', 'Code', { max: 20 }));
    if (step === null) return bad('That code isn’t right. Type the 6 digits the app shows now.');
    const { codes, hashes } = newBackupCodes();
    const updated = await User.findOneAndUpdate(
      { _id: me._id, 'twoFactor.enabled': { $ne: true } },
      {
        $set: {
          'twoFactor.enabled': true, 'twoFactor.secret': sealSecret(pending), 'twoFactor.lastStep': step, 'twoFactor.backupCodes': hashes, 'twoFactor.enabledAt': new Date(),
        },
        $unset: { 'twoFactor.pendingSecret': 1, 'twoFactor.pendingAt': 1 },
        $inc: { tokenVersion: 1 },
      },
      { new: true },
    );
    if (!updated) return bad('Two-step login is already on.', 'code', 409);
    await logActivity(me._id, '2FA_ENABLED', me._id, 'Two-step login turned on');
    return json({ backupCodes: codes, session: sessionPayload(updated), ...(await status(updated)) });
  } catch (error) {
    return serverError(error);
  }
};

// POST /api/auth/2fa/disable { password, code }
export const disableTwoFactor = async (request, params, user) => {
  try {
    const limited = rateLimit('2fa-disable', user.id, { limit: 10, windowMs: 15 * MINUTE });
    if (limited) return limited;
    const body = await readBody(request);
    const me = await withSecrets(user._id);
    if (!me.twoFactor?.enabled) return bad('Two-step login is already off.', 'code', 409);
    if (me.role === 'admin' && (await getSecurity()).requireStaff2fa) {
      return bad('Two-step login is required for team accounts, so it can’t be turned off.', 'code', 403);
    }
    if (!(await passwordOk(me, body.password))) return bad('That password isn’t right.', 'password');
    if (!(await useCode(me, body.code))) return bad('That code isn’t right.');
    await User.updateOne({ _id: me._id }, { $set: { 'twoFactor.enabled': false }, $unset: { 'twoFactor.secret': 1, 'twoFactor.backupCodes': 1, 'twoFactor.lastStep': 1, 'twoFactor.enabledAt': 1 } });
    await logActivity(me._id, '2FA_DISABLED', me._id, 'Two-step login turned off');
    return json(await status(me));
  } catch (error) {
    return serverError(error);
  }
};

// POST /api/auth/2fa/backup-codes { code }: ten new codes; the old ones stop.
export const newCodes = async (request, params, user) => {
  try {
    const limited = rateLimit('2fa-codes', user.id, { limit: 10, windowMs: 15 * MINUTE });
    if (limited) return limited;
    const body = await readBody(request);
    const me = await withSecrets(user._id);
    if (!me.twoFactor?.enabled) return bad('Turn two-step login on first.', 'code', 409);
    if (!(await useCode(me, body.code))) return bad('That code isn’t right.');
    const { codes, hashes } = newBackupCodes();
    await User.updateOne({ _id: me._id }, { $set: { 'twoFactor.backupCodes': hashes } });
    await logActivity(me._id, '2FA_CODES', me._id, 'New backup codes made');
    return json({ backupCodes: codes, ...(await status(me)) });
  } catch (error) {
    return serverError(error);
  }
};
