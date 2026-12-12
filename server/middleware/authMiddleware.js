const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { isAdminEmail } = require('../utils/adminPromotion');

const EPHEMERAL_DEV_SECRET = crypto.randomBytes(32).toString('hex');

function getJwtSecret() {
  const configured = String(process.env.JWT_SECRET || '').trim();
  if (configured) return configured;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET environment variable must be set in production.');
  }
  return EPHEMERAL_DEV_SECRET;
}

function extractToken(req) {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

function isAdmin(user) {
  return Boolean(user && user.role === 'admin' && isAdminEmail(user.email));
}

function isOwnerOrAdmin(ownerRef, user) {
  if (!user) return false;
  if (isAdmin(user)) return true;
  if (!ownerRef) return false;
  const ownerId = ownerRef._id ? ownerRef._id.toString() : ownerRef.toString();
  return ownerId === user._id.toString();
}

async function verifyToken(req, res, next) {
  try {
    const token = extractToken(req);
    if (!token) {
      return res.status(401).json({ message: 'Authentication required. Please sign in.' });
    }

    const decoded = jwt.verify(token, getJwtSecret());
    const user = await User.findById(decoded.userId);
    if (!user) {
      return res.status(401).json({ message: 'Invalid session. User no longer exists.' });
    }
    if (user.isSuspended) {
      return res.status(403).json({
        code: 'ACCOUNT_SUSPENDED',
        message: 'Your account has been suspended by a platform administrator.',
      });
    }

    req.user = user;
    req.tokenPayload = decoded;
    return next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired authentication token.' });
  }
}

async function optionalAuth(req, _res, next) {
  try {
    const token = extractToken(req);
    if (token) {
      const decoded = jwt.verify(token, getJwtSecret());
      const user = await User.findById(decoded.userId);
      if (user && !user.isSuspended) {
        req.user = user;
      }
    }
  } catch {
    // Ignore optional auth failures
  }
  return next();
}

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication required.' });
    }
    if (req.user.isSuspended) {
      return res.status(403).json({
        code: 'ACCOUNT_SUSPENDED',
        message: 'Your account has been suspended by a platform administrator.',
      });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: `Access forbidden. Required role: ${allowedRoles.join(' or ')}.`,
      });
    }
    if (req.user.role === 'admin' && !isAdminEmail(req.user.email)) {
      return res.status(403).json({
        message: 'Access forbidden. Admin privileges restricted to authorized accounts.',
      });
    }
    return next();
  };
}

/**
 * Superuser access: bypasses ownership checks across all resources.
 */
function requireAdmin(req, res, next) {
  return requireRole('admin')(req, res, next);
}

/**
 * Organizer workspace access: organizer (scoped to own events) or admin (superuser).
 */
function requireOrganizer(req, res, next) {
  return requireRole('organizer', 'admin')(req, res, next);
}

/**
 * Vendor workspace access: vendor (scoped to own booth/products/orders) or admin (superuser).
 */
function requireVendor(req, res, next) {
  return requireRole('vendor', 'admin')(req, res, next);
}

/**
 * Default authenticated attendee/customer access for orders, QR passes, wishlist, and reviews.
 */
function requireAttendee(req, res, next) {
  return requireRole('attendee', 'vendor', 'organizer', 'admin')(req, res, next);
}

function signToken(user) {
  return jwt.sign(
    {
      userId: user._id.toString(),
      role: user.role,
      email: user.email,
    },
    getJwtSecret(),
    { expiresIn: '7d' }
  );
}

module.exports = {
  verifyToken,
  optionalAuth,
  requireRole,
  requireAdmin,
  requireOrganizer,
  requireVendor,
  requireAttendee,
  isAdmin,
  isOwnerOrAdmin,
  signToken,
  getJwtSecret,
};
