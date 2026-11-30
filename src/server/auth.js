import jwt from 'jsonwebtoken';
import User from './models/User';
import { json, route } from './http';
import { can, mustSetUp2fa } from './staff';
import { areaForApi } from '@/data/staff';

// Ports of the Express protect / seller / admin middleware. protect returns
// either the authenticated user or a ready-made error response; seller and
// admin return an error response or null. withAuth chains them like
// router.get(path, protect, admin, handler) did.

export const protect = async (request) => {
  const header = request.headers.get('authorization');
  if (header && header.startsWith('Bearer')) {
    try {
      const token = header.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('-password');
      if (!user) throw new Error('User not found');
      // A password reset ends every login made before it.
      if ((decoded.v ?? 0) !== (user.tokenVersion ?? 0)) {
        return { error: json({ message: 'Your session has ended. Please sign in again.', sessionEnded: true }, 401) };
      }
      if (user.isSuspended) {
        return { error: json({ message: 'Your account has been suspended.', suspended: true }, 403) };
      }
      // Login tickets for the second step (two-step login) aren't sessions.
      if (decoded.purpose) throw new Error('Not a session token');
      // Module 11: when two-step login is required for our team, a team
      // member without it can only set it up.
      const path = new URL(request.url).pathname;
      if (!path.startsWith('/api/auth/2fa') && (await mustSetUp2fa(user))) {
        return { error: json({ message: 'Set up two-step login to keep using the admin panel.', needsTwoFactor: true }, 403) };
      }
      return { user };
    } catch (error) {
      return { error: json({ message: 'Not authorized, token failed' }, 401) };
    }
  }
  return { error: json({ message: 'Not authorized, no token' }, 401) };
};

export const seller = (user) => {
  if (user?.role === 'seller' && user.sellerStatus === 'blocked') {
    return json({ message: 'Your seller account is blocked. Contact support to find out why.', sellerBlocked: true }, 403);
  }
  if (user && (user.role === 'seller' || user.role === 'admin')) return null;
  return json({ message: 'Access denied. Only sellers or admins can perform this action.' }, 403);
};

// Sellers (even blocked ones) and admins: for read-only seller pages, so a
// blocked seller can still see their sites and why they were blocked.
export const sellerAny = (user) => {
  if (user && (user.role === 'seller' || user.role === 'admin')) return null;
  return json({ message: 'Access denied. Only sellers or admins can view this.' }, 403);
};

// Admins, and (Module 11) only for the area of the admin panel this request
// belongs to (src/data/staff.js) that their staff role opens.
export const admin = (user, request) => {
  if (!user || user.role !== 'admin') return json({ message: 'Not authorized as an admin' }, 401);
  const area = request ? areaForApi(new URL(request.url).pathname) : '*';
  if (!can(user, area)) return json({ message: 'Your team role doesn’t open this part of the admin panel.', staffArea: area }, 403);
  return null;
};

export const withAuth = (handler, ...checks) =>
  route(async (request, params) => {
    const { user, error } = await protect(request);
    if (error) return error;
    for (const check of checks) {
      const denied = check(user, request);
      if (denied) return denied;
    }
    return handler(request, params, user);
  });

export const generateToken = (id, version = 0) => {
  return jwt.sign({ id, v: version }, process.env.JWT_SECRET, {
    expiresIn: '30d',
  });
};

// Module 11: proof that the password was right, for the second step of a
// two-step login. Good for 5 minutes and never accepted as a session.
export const generateLoginTicket = (id, version = 0) => jwt.sign({ id, v: version, purpose: '2fa' }, process.env.JWT_SECRET, { expiresIn: '5m' });

export const readLoginTicket = (ticket) => {
  try {
    const decoded = jwt.verify(String(ticket || ''), process.env.JWT_SECRET);
    return decoded.purpose === '2fa' ? decoded : null;
  } catch {
    return null;
  }
};
