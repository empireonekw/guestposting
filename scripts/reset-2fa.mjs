// Turns two-step login off for one account, for when the phone and the
// backup codes are both lost. Every sign-in on that account ends; the
// person signs in with the password only and can set it up again.
//
//   npm run 2fa:reset -- someone@example.com
//
// It uses MONGO_URI from .env.local / .env like the app, so run it on the
// server to fix the live site. The site owner can only be reset this way.
import nextEnv from '@next/env';
import mongoose from 'mongoose';

nextEnv.loadEnvConfig(process.cwd());

const email = String(process.argv[2] || '').trim().toLowerCase();
if (!email.includes('@')) {
  console.error('Give the email address: npm run 2fa:reset -- someone@example.com');
  process.exit(1);
}
if (!process.env.MONGO_URI) {
  console.error('MONGO_URI is not set. Add it to .env.local (development) or .env (server).');
  process.exit(1);
}

try {
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 15000 });
  const users = mongoose.connection.db.collection('users');
  const user = await users.findOne({ email }, { collation: { locale: 'en', strength: 2 } });
  console.log(`Database: ${mongoose.connection.db.databaseName}`);
  if (!user) {
    console.log(`There is no ${email} account in this database.`);
    process.exitCode = 1;
  } else if (!user.twoFactor?.enabled) {
    console.log(`${user.email} doesn't have two-step login on. Nothing was changed.`);
  } else {
    await users.updateOne({ _id: user._id }, { $set: { twoFactor: { enabled: false }, updatedAt: new Date() }, $inc: { tokenVersion: 1 } });
    await mongoose.connection.db.collection('activitylogs').insertOne({
      user: user._id, action: '2FA_RESET_SCRIPT', targetId: String(user._id), details: 'Two-step login turned off from the server', createdAt: new Date(), updatedAt: new Date(),
    });
    console.log(`Two-step login is off for ${user.email}. They can sign in with the password and set it up again.`);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
