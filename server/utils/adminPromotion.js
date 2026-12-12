const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { normalizePhone } = require('./phone');

const PRIMARY_ADMIN_EMAIL = 'pawanprasadgupta821@gmail.com';

/**
 * Parse comma-separated ADMIN_EMAILS from environment configuration.
 */
function getAdminEmails() {
  return String(process.env.ADMIN_EMAILS || PRIMARY_ADMIN_EMAIL)
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Return true if the given email is an exact match in ADMIN_EMAILS.
 */
function isAdminEmail(email) {
  if (!email) return false;
  return getAdminEmails().includes(String(email).trim().toLowerCase());
}

/**
 * Normalize existing phone fields so the sparse unique index on User.phone stays clean.
 */
async function normalizeStoredPhones() {
  await User.updateMany(
    { $or: [{ phone: '' }, { phone: null }] },
    { $unset: { phone: '' } }
  );

  const usersWithPhones = await User.find({ phone: { $exists: true, $ne: '' } }).select('_id phone');
  const seenPhones = new Set();

  for (const doc of usersWithPhones) {
    const clean10 = normalizePhone(doc.phone);
    if (!/^\d{10}$/.test(clean10) || seenPhones.has(clean10)) {
      await User.updateOne({ _id: doc._id }, { $unset: { phone: '' } });
      continue;
    }
    seenPhones.add(clean10);
    if (doc.phone !== clean10) {
      await User.updateOne({ _id: doc._id }, { $set: { phone: clean10 } });
    }
  }

  await User.syncIndexes();
}

/**
 * On server startup:
 * 1) Normalize stored phones & ensure sparse unique index on non-empty phone.
 * 2) Reset pawanprasadgupta099@gmail.com & valid test users from 'admin' back to 'attendee'.
 * 3) Delete any other rogue/legacy 'admin' accounts whose email is not pawanprasadgupta821@gmail.com.
 * 4) Upsert pawanprasadgupta821@gmail.com with role: 'admin' and bcrypt-hashed ADMIN_INITIAL_PASSWORD.
 */
async function reconcileStartupDatabase() {
  await normalizeStoredPhones();

  const adminEmails = getAdminEmails();
  const primaryAdmin = adminEmails.includes(PRIMARY_ADMIN_EMAIL)
    ? PRIMARY_ADMIN_EMAIL
    : adminEmails[0] || PRIMARY_ADMIN_EMAIL;

  const knownTestAccountsToReset = [
    'pawanprasadgupta099@gmail.com',
    'admin@popandpick.in',
    'attendee@popandpick.in',
  ].filter((e) => e !== primaryAdmin);

  const demoteRes = await User.updateMany(
    { email: { $in: knownTestAccountsToReset }, role: 'admin' },
    {
      $set: {
        role: 'attendee',
        isVerified: true,
        verificationStatus: 'verified',
      },
    }
  );
  if (demoteRes.modifiedCount > 0) {
    console.log(`[Startup] Reset ${demoteRes.modifiedCount} test account(s) from admin to attendee.`);
  }

  const deleteRes = await User.deleteMany({
    role: 'admin',
    email: { $ne: primaryAdmin },
  });
  if (deleteRes.deletedCount > 0) {
    console.log(`[Startup] Deleted ${deleteRes.deletedCount} legacy/rogue admin account(s).`);
  }

  const initialPassword = String(process.env.ADMIN_INITIAL_PASSWORD || '').trim();
  const updateFields = {
    email: primaryAdmin,
    role: 'admin',
    isVerified: true,
    verificationStatus: 'verified',
  };
  if (initialPassword) {
    updateFields.passwordHash = await bcrypt.hash(initialPassword, 10);
  }

  const adminUser = await User.findOneAndUpdate(
    { email: primaryAdmin },
    {
      $set: updateFields,
      $setOnInsert: {
        name: 'POP & PICK Admin',
      },
    },
    { upsert: true, new: true }
  );

  if (!adminUser.passwordHash) {
    console.warn(
      `[Startup] Warning: ADMIN_INITIAL_PASSWORD is not set and ${primaryAdmin} has no passwordHash.`
    );
  }

  console.log(`[Startup] Admin account verified & ready for ${primaryAdmin}`);
}

module.exports = {
  PRIMARY_ADMIN_EMAIL,
  getAdminEmails,
  isAdminEmail,
  reconcileStartupDatabase,
};
