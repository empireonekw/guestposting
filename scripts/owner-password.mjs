// Checks, and if you want changes, the site owner's admin password, from the
// terminal. Nothing you type is shown or saved anywhere except as a bcrypt
// hash on the account.
//
//   npm run owner:password
//
// 1. Type the password the way you type it on the sign-in page. It tells you
//    whether that is the account's password (so you know if the keyboard,
//    for example a "£" sign, is the problem).
// 2. Optionally set a new password. Every existing sign-in on the account
//    ends, like after "Forgot password".
//
// It uses MONGO_URI from .env.local / .env like the app, so run it on the
// server to fix the live site, or on your computer for the local database.
import nextEnv from '@next/env';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { OWNER_EMAIL } from '../src/server/owner.js';

nextEnv.loadEnvConfig(process.cwd());

// Reads one line without showing it.
const ask = (question, { hidden = true } = {}) => new Promise((resolve) => {
  const { stdin, stdout } = process;
  stdout.write(question);
  if (stdin.readableEnded) { stdout.write('\n'); resolve(''); return; }
  if (!hidden || !stdin.isTTY) {
    stdin.resume();
    stdin.setEncoding('utf8');
    const done = (d) => {
      stdin.off('data', done);
      stdin.off('end', done);
      stdin.pause();
      resolve(String(d ?? '').replace(/\r?\n$/, ''));
    };
    stdin.on('data', done);
    stdin.on('end', done); // no input at all (not a terminal)
    return;
  }
  let value = '';
  stdin.setRawMode(true);
  stdin.resume();
  stdin.setEncoding('utf8');
  const onData = (chunk) => {
    for (const ch of chunk) {
      if (ch === '\r' || ch === '\n') {
        stdin.setRawMode(false);
        stdin.pause();
        stdin.off('data', onData);
        stdout.write('\n');
        resolve(value);
        return;
      }
      if (ch === '\u0003') { stdout.write('\n'); process.exit(130); } // Ctrl+C
      if (ch === '\u007f' || ch === '\b') value = value.slice(0, -1);
      else value += ch;
    }
  };
  stdin.on('data', onData);
});

if (!process.env.MONGO_URI) {
  console.error('MONGO_URI is not set. Add it to .env.local (development) or .env (server).');
  process.exit(1);
}

try {
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 15000 });
  const users = mongoose.connection.db.collection('users');
  const user = await users.findOne({ email: OWNER_EMAIL }, { collation: { locale: 'en', strength: 2 } });
  console.log(`Database: ${mongoose.connection.db.databaseName}`);
  if (!user) {
    console.log(`There is no ${OWNER_EMAIL} account in this database yet. Run "npm run seed:admin" first.`);
    process.exit(1);
  }
  console.log(`Account: ${user.email} · role ${user.role}${user.isSuspended ? ' · SUSPENDED' : ''}`);

  const typed = await ask('Type the password as you type it on the sign-in page (hidden): ');
  const ok = !!user.password && await bcrypt.compare(typed.trim(), user.password);
  const odd = [...typed].filter((c) => c.charCodeAt(0) > 127).length;
  console.log(ok
    ? 'That IS the password. If the site still refuses it, wait 15 minutes (too many tries lock sign-in) and check you are on the right site.'
    : `That is NOT the password on this account.${odd ? '' : ' (What you typed has no special characters such as "£". On a US keyboard Shift+3 gives "#"; on a Mac type "£" with Option+3.)'}`);

  const change = (await ask('Set a new password now? Type yes to continue: ', { hidden: false })).trim().toLowerCase();
  if (change === 'yes') {
    const next = await ask('New password (at least 8 characters, hidden): ');
    if (next.trim().length < 8) throw new Error('The new password must be at least 8 characters.');
    const again = await ask('Type it again: ');
    if (next !== again) throw new Error('The two passwords are different. Nothing was changed.');
    await users.updateOne(
      { _id: user._id },
      {
        $set: { password: await bcrypt.hash(next.trim(), 12), updatedAt: new Date() },
        $inc: { tokenVersion: 1 },
        $unset: { resetPasswordOtp: 1, resetPasswordExpire: 1 },
      },
    );
    console.log('Password changed. Sign in with the new one; other sessions on this account were signed out.');
  } else {
    console.log('Nothing was changed.');
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
