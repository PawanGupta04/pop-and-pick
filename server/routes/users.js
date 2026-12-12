const express = require('express');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { verifyToken } = require('../middleware/authMiddleware');
const { normalizePhone } = require('../utils/phone');

const router = express.Router();

router.use(verifyToken);

router.get('/profile', async (req, res) => {
  return res.json({ user: req.user.toSafeObject() });
});

router.put('/profile', async (req, res, next) => {
  try {
    const { name, username, avatarUrl, bio, phone } = req.body || {};

    if (name !== undefined) {
      const trimmed = String(name).trim();
      if (!trimmed) {
        return res.status(400).json({ message: 'Display name cannot be empty.' });
      }
      req.user.name = trimmed;
    }

    if (username !== undefined) {
      const cleanUsername = String(username)
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_.-]/g, '');
      if (cleanUsername) {
        const conflict = await User.findOne({
          username: cleanUsername,
          _id: { $ne: req.user._id },
        });
        if (conflict) {
          return res.status(409).json({ message: 'That username is already taken.' });
        }
        req.user.username = cleanUsername;
      } else {
        req.user.username = undefined;
      }
    }

    if (avatarUrl !== undefined) {
      req.user.avatarUrl = String(avatarUrl).trim();
    }
    if (bio !== undefined) {
      req.user.bio = String(bio).trim().slice(0, 300);
    }
    if (phone !== undefined) {
      const rawPhone = String(phone).trim();
      if (!rawPhone) {
        req.user.phone = undefined;
      } else {
        const clean10 = normalizePhone(rawPhone);
        if (!/^\d{10}$/.test(clean10)) {
          return res.status(400).json({ message: 'Please enter a valid 10-digit mobile number.' });
        }
        const phoneConflict = await User.findOne({
          phone: clean10,
          _id: { $ne: req.user._id },
        });
        if (phoneConflict) {
          return res.status(409).json({
            message: 'An account with this mobile number already exists.',
          });
        }
        req.user.phone = clean10;
      }
    }

    await req.user.save();
    return res.json({ user: req.user.toSafeObject() });
  } catch (err) {
    return next(err);
  }
});

router.put('/password', async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (!newPassword || String(newPassword).length < 8) {
      return res.status(400).json({ message: 'New password must be at least 8 characters long.' });
    }
    if (req.user.passwordHash) {
      if (!currentPassword) {
        return res.status(400).json({ message: 'Current password is required.' });
      }
      const matches = await bcrypt.compare(String(currentPassword), req.user.passwordHash);
      if (!matches) {
        return res.status(401).json({ message: 'Current password is incorrect.' });
      }
    }
    req.user.passwordHash = await bcrypt.hash(String(newPassword), 10);
    await req.user.save();
    return res.json({ success: true, message: 'Password updated successfully.' });
  } catch (err) {
    return next(err);
  }
});

router.post('/addresses', async (req, res, next) => {
  try {
    const {
      fullName,
      phone,
      streetAddress,
      landmark,
      city,
      state,
      pinCode,
      addressType,
      isDefault,
    } = req.body || {};

    if (!fullName || !phone || !streetAddress || !city || !state || !pinCode) {
      return res.status(400).json({
        message: 'Full name, phone, street address, city, state, and PIN code are required.',
      });
    }

    const shouldBeDefault = Boolean(isDefault) || req.user.addresses.length === 0;
    if (shouldBeDefault) {
      req.user.addresses.forEach((a) => {
        a.isDefault = false;
      });
    }

    req.user.addresses.push({
      fullName: String(fullName).trim(),
      phone: String(phone).trim(),
      streetAddress: String(streetAddress).trim(),
      landmark: String(landmark || '').trim(),
      city: String(city).trim(),
      state: String(state).trim(),
      pinCode: String(pinCode).trim(),
      addressType: ['Home', 'Work', 'Other'].includes(addressType) ? addressType : 'Home',
      isDefault: shouldBeDefault,
    });

    await req.user.save();
    const safe = req.user.toSafeObject();
    return res.status(201).json({ addresses: safe.addresses, user: safe });
  } catch (err) {
    return next(err);
  }
});

router.put('/addresses/:addressId', async (req, res, next) => {
  try {
    const addr = req.user.addresses.id(req.params.addressId);
    if (!addr) {
      return res.status(404).json({ message: 'Saved address not found.' });
    }

    const {
      fullName,
      phone,
      streetAddress,
      landmark,
      city,
      state,
      pinCode,
      addressType,
      isDefault,
    } = req.body || {};

    if (fullName !== undefined) addr.fullName = String(fullName).trim();
    if (phone !== undefined) addr.phone = String(phone).trim();
    if (streetAddress !== undefined) addr.streetAddress = String(streetAddress).trim();
    if (landmark !== undefined) addr.landmark = String(landmark).trim();
    if (city !== undefined) addr.city = String(city).trim();
    if (state !== undefined) addr.state = String(state).trim();
    if (pinCode !== undefined) addr.pinCode = String(pinCode).trim();
    if (addressType !== undefined && ['Home', 'Work', 'Other'].includes(addressType)) {
      addr.addressType = addressType;
    }

    if (isDefault === true) {
      req.user.addresses.forEach((a) => {
        a.isDefault = a._id.toString() === addr._id.toString();
      });
    }

    await req.user.save();
    const safe = req.user.toSafeObject();
    return res.json({ addresses: safe.addresses, user: safe });
  } catch (err) {
    return next(err);
  }
});

router.delete('/addresses/:addressId', async (req, res, next) => {
  try {
    const addr = req.user.addresses.id(req.params.addressId);
    if (!addr) {
      return res.status(404).json({ message: 'Saved address not found.' });
    }

    const wasDefault = Boolean(addr.isDefault);
    addr.deleteOne();

    if (wasDefault && req.user.addresses.length > 0) {
      req.user.addresses[0].isDefault = true;
    }

    await req.user.save();
    const safe = req.user.toSafeObject();
    return res.json({ addresses: safe.addresses, user: safe });
  } catch (err) {
    return next(err);
  }
});

router.post('/wishlist', async (req, res, next) => {
  try {
    const { itemId, boothId, boothName, eventId, title, price, imageUrl, kind } = req.body || {};
    if (!itemId || !title) {
      return res.status(400).json({ message: 'itemId and title are required.' });
    }

    const existingIdx = req.user.wishlist.findIndex((w) => w.itemId === String(itemId));
    if (existingIdx >= 0) {
      req.user.wishlist.splice(existingIdx, 1);
    } else {
      req.user.wishlist.unshift({
        itemId: String(itemId),
        boothId: String(boothId || ''),
        boothName: String(boothName || ''),
        eventId: String(eventId || ''),
        title: String(title).trim(),
        price: Number(price || 0),
        imageUrl: String(imageUrl || ''),
        kind: kind === 'event' ? 'event' : 'product',
      });
    }

    await req.user.save();
    const safe = req.user.toSafeObject();
    return res.json({ wishlist: safe.wishlist, user: safe });
  } catch (err) {
    return next(err);
  }
});

router.delete('/wishlist/:itemId', async (req, res, next) => {
  try {
    req.user.wishlist = req.user.wishlist.filter((w) => w.itemId !== req.params.itemId);
    await req.user.save();
    const safe = req.user.toSafeObject();
    return res.json({ wishlist: safe.wishlist, user: safe });
  } catch (err) {
    return next(err);
  }
});

router.post('/organizer-request', async (req, res, next) => {
  try {
    if (req.user.role === 'organizer' || req.user.role === 'admin') {
      return res.status(400).json({ message: 'Your account already has Organizer Studio access.' });
    }

    const { organizationName, city, notes } = req.body || {};
    if (!organizationName || !String(organizationName).trim()) {
      return res.status(400).json({ message: 'Organization or collective name is required.' });
    }

    req.user.organizerApplication = {
      status: 'pending',
      organizationName: String(organizationName).trim(),
      city: String(city || '').trim(),
      notes: String(notes || '').trim(),
      requestedAt: new Date(),
    };

    await req.user.save();
    return res.json({
      message: 'Organizer Studio request submitted for Admin review.',
      user: req.user.toSafeObject(),
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
