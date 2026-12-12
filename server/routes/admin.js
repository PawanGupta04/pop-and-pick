const express = require('express');
const Event = require('../models/Event');
const Booth = require('../models/Booth');
const Product = require('../models/Product');
const VendorApplication = require('../models/VendorApplication');
const Review = require('../models/Review');
const User = require('../models/User');
const Order = require('../models/Order');
const PlatformConfig = require('../models/PlatformConfig');
const { verifyToken, requireAdmin } = require('../middleware/authMiddleware');
const { isAdminEmail } = require('../utils/adminPromotion');
const {
  serializeOrder,
  serializeEvent,
  serializeBooth,
  serializeReview,
} = require('../utils/serializers');
const { cascadeDeleteEvent } = require('./events');

const router = express.Router();

async function getOrCreateConfig() {
  let cfg = await PlatformConfig.findOne({ key: 'global' });
  if (!cfg) {
    cfg = await PlatformConfig.create({ key: 'global' });
  }
  return cfg;
}

router.use(verifyToken, requireAdmin);

router.get('/overview', async (_req, res, next) => {
  try {
    const [
      activeEventsCount,
      verifiedOrganizersCount,
      verifiedVendorsCount,
      totalPartnersCount,
      totalUsersCount,
      ordersSummary,
      cfg,
    ] = await Promise.all([
      Event.countDocuments({ status: { $in: ['live', 'upcoming'] } }),
      User.countDocuments({ role: 'organizer', isVerified: true }),
      User.countDocuments({ role: 'vendor', isVerified: true }),
      User.countDocuments({ role: { $in: ['organizer', 'vendor'] } }),
      User.countDocuments({}),
      Order.aggregate([
        { $match: { status: { $ne: 'cancelled' } } },
        {
          $group: {
            _id: null,
            orders30d: { $sum: 1 },
            gmv30d: { $sum: '$amounts.total' },
          },
        },
      ]),
      getOrCreateConfig(),
    ]);

    const gmv30d = ordersSummary[0]?.gmv30d || 0;
    const orders30d = ordersSummary[0]?.orders30d || 0;
    const commissionRevenue = Math.round((gmv30d * cfg.commissionRate) / 100);
    const verifiedPartnersCount = verifiedOrganizersCount + verifiedVendorsCount;
    const kycCompletionRate =
      totalPartnersCount > 0
        ? `${((verifiedPartnersCount / totalPartnersCount) * 100).toFixed(1)}%`
        : '100%';

    return res.json({
      overview: {
        activeEventsCount,
        verifiedOrganizersCount,
        verifiedVendorsCount,
        totalUsersCount,
        kycCompletionRate,
        gmv30d,
        orders30d,
        commissionRevenue,
        commissionRate: cfg.commissionRate,
        proSubscriptionFee: cfg.proSubscriptionFee,
        policies: cfg.policies,
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/queue', async (_req, res, next) => {
  try {
    const [events, organizers, flaggedVendors] = await Promise.all([
      Event.find({ status: { $in: ['pending', 'live'] } })
        .populate('organizerId', 'name email')
        .sort({ createdAt: -1 }),
      User.find({
        $or: [
          { role: 'organizer', verificationStatus: 'pending' },
          { 'organizerApplication.status': 'pending' },
        ],
      }).sort({ createdAt: -1 }),
      User.find({ role: 'vendor', slaFlagged: true }).sort({ createdAt: -1 }),
    ]);

    const items = [];

    events.forEach((ev) => {
      const isPending = ev.status === 'pending';
      items.push({
        id: `ev-${ev._id}`,
        entityId: ev._id.toString(),
        tab: isPending ? 'events' : 'live',
        status: isPending ? 'pending' : 'approved',
        title: ev.title,
        subtitleLabel: 'Organizer:',
        subtitleValue: ev.organizerId?.name || 'Event Partner',
        verifiedTag: ev.city,
        badgeTone: isPending ? 'amber' : 'forest',
        badgeText: isPending ? 'PENDING APPROVAL' : 'LIVE ON PLATFORM',
        details: `${ev.venueName} • Slots: ${ev.totalSlots} • Category: ${ev.categoryLabel || ev.category}`,
        inspectTitle: `Venue & Schedule — ${ev.title}`,
        inspectDesc: `${ev.venueName}, ${ev.city}. Auto-close: ${
          ev.autoCloseEnabled ? 'Enabled' : 'Disabled'
        }.`,
        secondaryLabel: isPending ? 'Request Changes' : 'View Live Event',
        secondaryTitle: isPending ? 'Request Documentation Updates' : ev.title,
        secondaryDesc: isPending
          ? `Organizer notified to update venue compliance documents for ${ev.title}.`
          : `${ev.title} is live at ${ev.venueName}.`,
        primaryLabel: isPending ? 'Approve & Publish Event' : null,
      });
    });

    organizers.forEach((org) => {
      items.push({
        id: `org-${org._id}`,
        entityId: org._id.toString(),
        tab: 'organizers',
        status: 'pending',
        title: org.name,
        subtitleLabel: 'Email:',
        subtitleValue: org.email,
        verifiedTag: org.phone || '',
        badgeTone: 'neutral',
        badgeText: 'KYC REVIEW',
        details: `Organizer account awaiting KYC & Razorpay Route onboarding verification.`,
        inspectTitle: `KYC Documents — ${org.name}`,
        inspectDesc: `Organizer contact ${org.email} (${org.phone || 'No phone provided'}).`,
        secondaryLabel: 'Decline',
        primaryLabel: 'Verify Organizer',
      });
    });

    flaggedVendors.forEach((v) => {
      items.push({
        id: `ven-${v._id}`,
        entityId: v._id.toString(),
        tab: 'vendors',
        status: 'flagged',
        title: v.name,
        subtitleLabel: 'Vendor:',
        subtitleValue: v.email,
        badgeTone: 'amber',
        badgeText: 'SLA FLAG',
        details: v.slaFlagReason || 'Flagged for manual operational SLA review.',
        inspectTitle: `SLA Audit — ${v.name}`,
        inspectDesc: v.slaFlagReason || 'Review prep time and handover completion history.',
        secondaryLabel: 'Inspect Details',
        primaryLabel: 'Clear SLA Flag',
      });
    });

    return res.json({ items });
  } catch (err) {
    return next(err);
  }
});

router.patch('/events/:id/approve', async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ message: 'Event not found.' });
    const now = new Date();
    event.status = event.startTime <= now && event.endTime >= now ? 'live' : 'upcoming';
    await event.save();
    return res.json({ event });
  } catch (err) {
    return next(err);
  }
});

router.patch('/events/:id/request-changes', async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ message: 'Event not found.' });
    event.adminNotes = String(req.body?.reason || 'Changes requested').trim();
    await event.save();
    return res.json({ event });
  } catch (err) {
    return next(err);
  }
});

router.get('/events', async (_req, res, next) => {
  try {
    const events = await Event.find({})
      .populate('organizerId', 'name email')
      .sort({ featured: -1, createdAt: -1 });
    const eventIds = events.map((e) => e._id);
    const boothCounts = await Booth.aggregate([
      { $match: { eventId: { $in: eventIds }, isArchived: false } },
      { $group: { _id: '$eventId', count: { $sum: 1 } } },
    ]);
    const countMap = new Map(boothCounts.map((b) => [b._id.toString(), b.count]));

    const serialized = events.map((ev) => {
      const base = serializeEvent(ev, { boothsCount: countMap.get(ev._id.toString()) || 0 });
      return {
        ...base,
        organizerName: ev.organizerId?.name || 'Event Partner',
        organizerEmail: ev.organizerId?.email || '',
      };
    });
    return res.json({ events: serialized });
  } catch (err) {
    return next(err);
  }
});

router.patch('/events/:id/feature', async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ message: 'Event not found.' });
    event.featured =
      req.body?.featured !== undefined ? Boolean(req.body.featured) : !event.featured;
    await event.save();
    return res.json({ event: serializeEvent(event) });
  } catch (err) {
    return next(err);
  }
});

router.delete('/events/:id', async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ message: 'Event not found.' });
    await cascadeDeleteEvent(event._id);
    return res.json({ deleted: true, id: event._id.toString() });
  } catch (err) {
    return next(err);
  }
});

router.patch('/organizers/:id/verify', async (req, res, next) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.params.id,
      {
        role: 'organizer',
        isVerified: true,
        verificationStatus: 'verified',
        'organizerApplication.status': 'approved',
      },
      { new: true }
    );
    if (!user) return res.status(404).json({ message: 'Organizer not found.' });
    return res.json({ user: user.toSafeObject() });
  } catch (err) {
    return next(err);
  }
});

router.patch('/organizers/:id/reject', async (req, res, next) => {
  try {
    const existing = await User.findById(req.params.id);
    if (!existing) return res.status(404).json({ message: 'Organizer not found.' });
    existing.verificationStatus = existing.role === 'organizer' ? 'rejected' : existing.verificationStatus;
    if (existing.role === 'organizer') existing.isVerified = false;
    if (existing.organizerApplication) {
      existing.organizerApplication.status = 'rejected';
    }
    await existing.save();
    return res.json({ user: existing.toSafeObject() });
  } catch (err) {
    return next(err);
  }
});

router.get('/users', async (_req, res, next) => {
  try {
    const users = await User.find({}).sort({ createdAt: -1 }).limit(100);
    return res.json({ users: users.map((u) => u.toSafeObject()) });
  } catch (err) {
    return next(err);
  }
});

router.patch('/users/:id/role', async (req, res, next) => {
  try {
    const nextRole = String(req.body?.role || '').toLowerCase();
    if (!['attendee', 'vendor', 'organizer', 'admin'].includes(nextRole)) {
      return res.status(400).json({ message: 'Invalid role specified.' });
    }
    const existing = await User.findById(req.params.id);
    if (!existing) return res.status(404).json({ message: 'User not found.' });
    if (nextRole === 'admin' && !isAdminEmail(existing.email)) {
      return res.status(403).json({
        message: 'Only configured ADMIN_EMAILS accounts can hold the admin role.',
      });
    }
    existing.role = nextRole;
    existing.isVerified = true;
    existing.verificationStatus = 'verified';
    if (nextRole === 'organizer') {
      existing.organizerApplication = {
        ...(existing.organizerApplication || {}),
        status: 'approved',
      };
    }
    await existing.save();
    return res.json({ user: existing.toSafeObject() });
  } catch (err) {
    return next(err);
  }
});

router.patch('/users/:id/status', async (req, res, next) => {
  try {
    const existing = await User.findById(req.params.id);
    if (!existing) return res.status(404).json({ message: 'User not found.' });
    if (existing._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: 'You cannot suspend your own active admin account.' });
    }

    const nextSuspended =
      req.body?.isSuspended !== undefined
        ? Boolean(req.body.isSuspended)
        : String(req.body?.status || '').toLowerCase() === 'suspended'
        ? true
        : String(req.body?.status || '').toLowerCase() === 'active'
        ? false
        : !existing.isSuspended;

    existing.isSuspended = nextSuspended;
    await existing.save();
    return res.json({ user: existing.toSafeObject() });
  } catch (err) {
    return next(err);
  }
});

router.get('/booths', async (_req, res, next) => {
  try {
    const booths = await Booth.find({})
      .populate('eventId', 'title shortVenue venueName city')
      .populate('vendorId', 'name email')
      .sort({ createdAt: -1 });
    const boothIds = booths.map((b) => b._id);
    const products = await Product.find({ boothId: { $in: boothIds } });
    const productsByBooth = new Map();
    products.forEach((p) => {
      const k = p.boothId.toString();
      if (!productsByBooth.has(k)) productsByBooth.set(k, []);
      productsByBooth.get(k).push(p);
    });

    const serialized = booths.map((b) => {
      const bProducts = productsByBooth.get(b._id.toString()) || [];
      const base = serializeBooth(b, bProducts, b.eventId);
      return {
        ...base,
        vendorName: b.vendorId?.name || 'Vendor Partner',
        vendorEmail: b.vendorId?.email || '',
        productsCount: bProducts.length,
      };
    });
    return res.json({ booths: serialized });
  } catch (err) {
    return next(err);
  }
});

router.delete('/booths/:id', async (req, res, next) => {
  try {
    const booth = await Booth.findById(req.params.id);
    if (!booth) return res.status(404).json({ message: 'Booth not found.' });
    await Promise.all([
      Product.deleteMany({ boothId: booth._id }),
      VendorApplication.deleteMany({ eventId: booth.eventId, vendorId: booth.vendorId }),
    ]);
    await Booth.deleteOne({ _id: booth._id });
    return res.json({ deleted: true, id: booth._id.toString() });
  } catch (err) {
    return next(err);
  }
});

router.get('/reviews', async (_req, res, next) => {
  try {
    const reviews = await Review.find({})
      .populate('userId', 'name avatarUrl')
      .populate('eventId', 'title')
      .sort({ createdAt: -1 })
      .limit(100);
    return res.json({ reviews: reviews.map(serializeReview) });
  } catch (err) {
    return next(err);
  }
});

router.delete('/reviews/:id', async (req, res, next) => {
  try {
    const review = await Review.findById(req.params.id);
    if (!review) return res.status(404).json({ message: 'Review not found.' });
    await Review.deleteOne({ _id: review._id });
    return res.json({ deleted: true, id: review._id.toString() });
  } catch (err) {
    return next(err);
  }
});

router.get('/orders', async (_req, res, next) => {
  try {
    const orders = await Order.find({ status: { $ne: 'cancelled' } })
      .populate('customerId', 'name email phone')
      .populate('boothId', 'displayName stallCode zone')
      .populate('eventId', 'title shortVenue venueName')
      .sort({ createdAt: -1 })
      .limit(50);
    return res.json({ orders: orders.map(serializeOrder) });
  } catch (err) {
    return next(err);
  }
});

router.patch('/vendors/:id/clear-flag', async (req, res, next) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { slaFlagged: false, slaFlagReason: '' },
      { new: true }
    );
    if (!user) return res.status(404).json({ message: 'Vendor not found.' });
    return res.json({ user: user.toSafeObject() });
  } catch (err) {
    return next(err);
  }
});

router.patch('/monetization', async (req, res, next) => {
  try {
    const cfg = await getOrCreateConfig();
    if (req.body?.commissionRate !== undefined) {
      cfg.commissionRate = Number(req.body.commissionRate);
    }
    await cfg.save();
    return res.json({ commissionRate: cfg.commissionRate });
  } catch (err) {
    return next(err);
  }
});

router.patch('/policies', async (req, res, next) => {
  try {
    const cfg = await getOrCreateConfig();
    cfg.policies = {
      requireApproval: req.body?.requireApproval ?? cfg.policies.requireApproval,
      autoArchive: req.body?.autoArchive ?? cfg.policies.autoArchive,
      enforceKyc: req.body?.enforceKyc ?? cfg.policies.enforceKyc,
    };
    await cfg.save();
    return res.json({ policies: cfg.policies });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
