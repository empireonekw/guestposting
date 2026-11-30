import mongoose from 'mongoose';
import defineModel from './defineModel';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Please add a name'],
    },
    email: {
      type: String,
      required: [true, 'Please add an email'],
      unique: true,
      match: [
        /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/,
        'Please add a valid email',
      ],
    },
    password: {
      type: String,
      required: [true, 'Please add a password'],
      minlength: 6,
      select: false, 
    },
    role: {
      type: String,
      enum: ['buyer', 'seller', 'admin'],
      default: 'buyer',
    },
    stripeAccountId: {
      type: String, 
    },
    isStripeConnected: {
      type: Boolean,
      default: false,
    },
    isSuspended: { 
      type: Boolean, 
      default: false 
    },
    // Sellers: 'pending' until an admin approves them, 'blocked' when an
    // admin stops them selling (they can still buy and chat). Sellers from
    // before this field existed count as approved.
    sellerStatus: {
      type: String,
      enum: ['pending', 'approved', 'blocked'],
    },
    sellerStatusReason: { type: String, maxlength: 500 },
    
    // --- SELLER REPUTATION (Module 7, server/reputation.js) ---
    // Worked out from orders, link checks, reviews and messages; never typed.
    sellerStats: {
      rating: Number, // average of visible reviews, 1 decimal
      reviews: Number,
      completed: Number,
      buyers: Number, // different buyers with a completed order
      deliveries: Number, // in the last STATS_WINDOW_DAYS
      onTimePct: Number,
      deliveryDays: Number,
      cancelPct: Number,
      responses: Number,
      responseHours: Number,
      linksTracked: Number,
      linksLivePct: Number,
      badges: { type: [String], default: undefined },
      updatedAt: Date,
    },
    // Vacation mode: the seller's sites can't be ordered until `until` (or
    // until they switch it off). See vacationOf().
    vacation: {
      on: { type: Boolean, default: false },
      until: Date,
      message: { type: String, maxlength: 200 },
      startedAt: Date,
    },

    // --- PASSWORD RECOVERY FIELDS ---
    // HMAC of the 6-digit code, never the code itself, and never sent to clients.
    resetPasswordOtp: { 
      type: String,
      select: false
    },
    resetPasswordExpire: { 
      type: Date 
    },
    resetPasswordAttempts: {
      type: Number,
      default: 0
    },
    // Goes up when the password is reset; logins issued before that stop
    // working (the number is inside each login token).
    tokenVersion: { type: Number, default: 0 },

    // Module 9: the agency this person belongs to (owner, manager or member).
    // The agency's members list is the source of truth; this mirrors it.
    agency: { type: mongoose.Schema.Types.ObjectId, ref: 'Agency' },
    agencyRole: { type: String, enum: ['owner', 'manager', 'member'] },

    // Module 11: our team. staffRole says which admin areas this admin opens
    // (src/data/staff.js); empty on older admins means super admin.
    staffRole: { type: String, enum: ['super_admin', 'manager', 'support', 'moderator', 'finance'] },
    // Module 12: the referral program. Everyone gets a code on first use of
    // the Refer a friend page; referredBy is who brought this person in.
    referralCode: { type: String, uppercase: true, trim: true },
    referredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    lastLoginAt: Date,
    // Two-step login with an authenticator app. The secret is encrypted
    // (src/server/twoFactor.js); backup codes are stored only as hashes.
    twoFactor: {
      enabled: { type: Boolean, default: false },
      secret: { type: String, select: false },
      pendingSecret: { type: String, select: false },
      pendingAt: Date,
      backupCodes: { type: [String], select: false, default: undefined },
      // The last 30-second step used, so a code can't be used twice.
      lastStep: { type: Number, select: false },
      enabledAt: Date,
    },

    // --- FINANCIAL WALLET FIELDS ---
    balance: { 
      type: Number, 
      default: 0 
    }, 
    payoutDetails: { 
      type: String, 
      default: '' 
    }
  },
  {
    timestamps: true, 
  }
);

// Admin user list: newest first, filtered by role.
userSchema.index({ role: 1, createdAt: -1 });
userSchema.index({ role: 1, sellerStatus: 1 });

// A seller's effective status (older sellers have none and are approved).
export const sellerStatusOf = (user) => (user?.role === 'seller' ? user.sellerStatus || 'approved' : null);

// { until, message } while a seller is away, otherwise null. A return date
// that has passed ends it by itself.
export const vacationOf = (user, now = new Date()) => {
  const v = user?.vacation;
  if (!v?.on || (v.until && new Date(v.until) <= now)) return null;
  return { until: v.until || null, message: v.message || '' };
};

userSchema.index({ referralCode: 1 }, { unique: true, partialFilterExpression: { referralCode: { $type: 'string' } } });

export default defineModel('User', userSchema);