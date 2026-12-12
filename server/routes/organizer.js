const express = require('express');
const mongoose = require('mongoose');
const Event = require('../models/Event');
const Booth = require('../models/Booth');
const Order = require('../models/Order');
const VendorApplication = require('../models/VendorApplication');
const { verifyToken, requireOrganizer, isAdmin, isOwnerOrAdmin } = require('../middleware/authMiddleware');
const { serializeEvent, serializeApplication, serializeOrder, serializeBooth } = require('../utils/serializers');
const { reviewApplication } = require('./applications');

const router = express.Router();

router.use(verifyToken, requireOrganizer);

router.get('/events', async (req, res, next) => {
  try {
    const filter = isAdmin(req.user) ? {} : { organizerId: req.user._id };
    const events = await Event.find(filter).sort({ createdAt: -1 });
    const eventIds = events.map((e) => e._id);

    const [boothCounts, orderStats] = await Promise.all([
      Booth.aggregate([
        { $match: { eventId: { $in: eventIds }, isArchived: false } },
        { $group: { _id: '$eventId', count: { $sum: 1 } } },
      ]),
      Order.aggregate([
        { $match: { eventId: { $in: eventIds }, status: { $ne: 'cancelled' } } },
        {
          $group: {
            _id: '$eventId',
            ordersCount: { $sum: 1 },
            collectedCount: {
              $sum: { $cond: [{ $eq: ['$status', 'collected'] }, 1, 0] },
            },
            activePassesCount: {
              $sum: { $cond: [{ $in: ['$status', ['placed', 'preparing', 'ready']] }, 1, 0] },
            },
            totalGmv: { $sum: '$amounts.total' },
          },
        },
      ]),
    ]);

    const boothMap = new Map(boothCounts.map((b) => [b._id.toString(), b.count]));
    const orderMap = new Map(orderStats.map((o) => [o._id.toString(), o]));

    const serialized = events.map((ev) => {
      const k = ev._id.toString();
      const stats = orderMap.get(k);
      const totalGmv = stats?.totalGmv || 0;
      const earnings = Math.round(totalGmv * 0.08);
      const base = serializeEvent(ev, {
        boothsCount: boothMap.get(k) || 0,
        ordersCount: stats?.ordersCount || 0,
        gmv: `₹${totalGmv.toLocaleString('en-IN')}`,
        organizerEarnings: `₹${earnings.toLocaleString('en-IN')}`,
      });
      return {
        ...base,
        passesCount: stats?.ordersCount || 0,
        activePassesCount: stats?.activePassesCount || 0,
        collectedPassesCount: stats?.collectedCount || 0,
      };
    });

    return res.json({ events: serialized });
  } catch (err) {
    return next(err);
  }
});

router.get(
  '/events/:eventId/applications',
  async (req, res, next) => {
    try {
      const event = mongoose.Types.ObjectId.isValid(req.params.eventId)
        ? await Event.findById(req.params.eventId)
        : await Event.findOne({ slug: req.params.eventId });
      if (!event) {
        return res.status(404).json({ message: 'Event not found.' });
      }
      if (!isOwnerOrAdmin(event.organizerId, req.user)) {
        return res.status(403).json({ message: 'You do not manage this event.' });
      }

      const apps = await VendorApplication.find({ eventId: event._id })
        .populate('vendorId', 'name email')
        .sort({ createdAt: -1 });
      return res.json({ applications: apps.map(serializeApplication) });
    } catch (err) {
      return next(err);
    }
  }
);

router.patch(
  '/applications/:id/approve',
  (req, res, next) => reviewApplication(req, res, next, 'approved')
);

router.patch(
  '/applications/:id/decline',
  (req, res, next) => reviewApplication(req, res, next, 'rejected')
);

router.get(
  '/events/:eventId/orders',
  async (req, res, next) => {
    try {
      const event = mongoose.Types.ObjectId.isValid(req.params.eventId)
        ? await Event.findById(req.params.eventId)
        : await Event.findOne({ slug: req.params.eventId });
      if (!event) {
        return res.status(404).json({ message: 'Event not found.' });
      }
      if (!isOwnerOrAdmin(event.organizerId, req.user)) {
        return res.status(403).json({ message: 'You do not manage this event.' });
      }

      const orders = await Order.find({
        eventId: event._id,
        status: { $ne: 'cancelled' },
      })
        .populate('customerId', 'name email phone')
        .populate('boothId', 'displayName stallCode zone')
        .populate('eventId', 'title shortVenue venueName')
        .sort({ createdAt: -1 })
        .limit(50);

      return res.json({ orders: orders.map(serializeOrder) });
    } catch (err) {
      return next(err);
    }
  }
);

router.post(
  '/events/:eventId/booths',
  async (req, res, next) => {
    try {
      const event = mongoose.Types.ObjectId.isValid(req.params.eventId)
        ? await Event.findById(req.params.eventId)
        : await Event.findOne({ slug: req.params.eventId });
      if (!event) {
        return res.status(404).json({ message: 'Event not found.' });
      }
      if (!isOwnerOrAdmin(event.organizerId, req.user)) {
        return res.status(403).json({ message: 'You do not manage this event.' });
      }

      const { displayName, stallCode, zone, category, description, bannerImage, avgPrepMinutes } =
        req.body || {};
      if (!displayName || !stallCode) {
        return res.status(400).json({ message: 'Booth displayName and stallCode are required.' });
      }

      const cleanCode = String(stallCode).trim().toUpperCase();
      const slugBase = `${displayName}-${cleanCode}`
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

      const booth = await Booth.create({
        eventId: event._id,
        vendorId: req.user._id,
        slug: `${slugBase}-${Date.now().toString(36)}`,
        stallCode: cleanCode,
        shortStall: `Stall ${cleanCode}`,
        zone: String(zone || cleanCode.split('-')[0] || 'B').trim().toUpperCase(),
        displayName: String(displayName).trim(),
        category: String(category || 'Artisanal Booth').trim(),
        description: String(description || 'Curated event showcase booth.').trim(),
        bannerImage: String(bannerImage || '/images/booth-bombay-smash.jpg').trim(),
        avgPrepMinutes: Number(avgPrepMinutes ?? 4),
        isAcceptingOrders: true,
      });

      return res.status(201).json({ booth: serializeBooth(booth, [], event) });
    } catch (err) {
      if (err.code === 11000) {
        return res.status(409).json({ message: 'That stall code already exists in this event.' });
      }
      return next(err);
    }
  }
);

module.exports = router;
