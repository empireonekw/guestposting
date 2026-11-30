import mongoose from 'mongoose';

// Register every model up front so populate() works from any route,
// the same way the Express server had them all loaded at startup.
import './models/User';
import './models/Listing';
import './models/Order';
import './models/Message';
import './models/Notification';
import './models/Review';
import './models/ActivityLog';
import './models/JobRun';
import './models/Niche';
import './models/Country';
import './models/Conversation';
import './models/ChatMessage';
import './models/SavedItem';
import './models/Coupon';
import './models/CouponRedemption';
import './models/SavedSearch';
import './models/LinkCheck';
import './models/BadgeRule';
import './models/Service';
import './models/Partner';
import './models/ServiceOrder';
import './models/Agency';
import './models/Project';
import './models/AgencyTier';
import './models/Setting';
import './models/Post';
import './models/ContactMessage';
import './models/Referral';

// One connection per mongoose copy, shared across route handlers and
// surviving dev hot reloads. The cache lives on the mongoose object, not on
// globalThis: the scheduled-job runner (instrumentation.js) can get its own
// copy of mongoose, and a shared "already connecting" flag made that copy
// skip connecting, so every job query timed out.
const cache = mongoose.__lrConnection || (mongoose.__lrConnection = { promise: null });

const connectDB = async () => {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI is not set. Add it to .env.local (development) or .env (server) and restart.');
  }
  if (!cache.promise) {
    cache.promise = mongoose
      .connect(process.env.MONGO_URI)
      .then((conn) => {
        console.log('MongoDB Successfully Connected');
        return conn;
      })
      .catch((error) => {
        cache.promise = null;
        console.error(`Error: ${error.message}`);
        throw error;
      });
  }
  return cache.promise;
};

export default connectDB;
