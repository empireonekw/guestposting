import crypto from 'node:crypto';
import User from './models/User';
import Referral from './models/Referral';
import Setting from './models/Setting';
import Notification from './models/Notification';

// Module 12: the referral program. Each person has a code; someone who signs
// up through /register?ref=CODE is linked to them. The referrer earns the
// reward when that friend's first PAID order is completed, so nothing is
// earned while orders are free (before Module 3). Rewards are credited to the
// referrer's balance by our team in Admin → Referrals.

const KEY = 'referral';
export const DEFAULT_REFERRAL = { enabled: true, reward: 10 };
const cache = { value: null, at: 0 };

export const getReferralSettings = async () => {
  if (cache.value && Date.now() - cache.at < 30_000) return cache.value;
  const doc = await Setting.findOne({ key: KEY }).lean();
  cache.value = { ...DEFAULT_REFERRAL, ...(doc?.value || {}) };
  cache.at = Date.now();
  return cache.value;
};

export const setReferralSettings = async (changes, by) => {
  const next = { ...(await getReferralSettings()), ...changes };
  await Setting.updateOne({ key: KEY }, { $set: { value: next, updatedBy: by } }, { upsert: true });
  cache.value = next;
  cache.at = Date.now();
  return next;
};

// No 0/O or 1/I, so a code read aloud can't be mistaken.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => Array.from(crypto.randomBytes(7), (b) => ALPHABET[b % ALPHABET.length]).join('');
export const normalizeCode = (code) => String(code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);

// The person's code, made the first time it is needed.
export const ensureCode = async (userId) => {
  const user = await User.findById(userId).select('referralCode');
  if (user?.referralCode) return user.referralCode;
  for (let i = 0; i < 5; i += 1) {
    const code = newCode();
    try {
      const res = await User.updateOne({ _id: userId, referralCode: { $exists: false } }, { $set: { referralCode: code } }, { timestamps: false });
      if (res.modifiedCount) return code;
      return (await User.findById(userId).select('referralCode')).referralCode;
    } catch (err) {
      if (err.code !== 11000) throw err; // a clash with another code: try again
    }
  }
  throw new Error('Could not make a referral code');
};

// Called at sign-up. An unknown code, your own code or a switched-off
// program does nothing.
export const recordReferral = async (user, rawCode) => {
  const code = normalizeCode(rawCode);
  if (!code || !(await getReferralSettings()).enabled) return null;
  const referrer = await User.findOne({ referralCode: code }).select('_id name isSuspended');
  if (!referrer || referrer.isSuspended || String(referrer._id) === String(user._id)) return null;
  await User.updateOne({ _id: user._id }, { $set: { referredBy: referrer._id } }, { timestamps: false });
  const referral = await Referral.create({ referrer: referrer._id, referred: user._id });
  await Notification.create({
    recipient: referrer._id,
    sender: user._id,
    type: 'referral',
    message: `${user.name} signed up with your referral link. You earn your reward when their first paid order is completed.`,
    link: '/referrals',
  });
  return referral;
};

// Called when an order is completed: the friend's first paid order earns
// the referrer's reward.
export const referralOnCompleted = async (order) => {
  if (order.paymentStatus !== 'paid' || order.kind === 'self') return null;
  const { reward, enabled } = await getReferralSettings();
  if (!enabled) return null;
  const earned = await Referral.findOneAndUpdate(
    { referred: order.buyer?._id || order.buyer, status: 'signed_up' },
    { $set: { status: 'earned', reward, order: order._id, earnedAt: new Date() } },
    { returnDocument: 'after' },
  );
  if (earned) {
    await Notification.create({
      recipient: earned.referrer,
      type: 'referral',
      message: `You earned a $${reward} referral reward: a friend you referred completed their first order.`,
      link: '/referrals',
    });
  }
  return earned;
};
