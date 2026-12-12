const express = require('express');
const mongoose = require('mongoose');
const VendorApplication = require('../models/VendorApplication');
const Event = require('../models/Event');
const Booth = require('../models/Booth');
const {
  verifyToken,
  requireVendor,
  requireOrganizer,
  isOwnerOrAdmin,
} = require('../middleware/authMiddleware');
const { serializeApplication, serializeBooth } = require('../utils/serializers');

const router = express.Router();

async function reviewApplication(req, res, next, overrideStatus = null) {
  try {
    const application = await VendorApplication.findById(req.params.id).populate(
      'vendorId',
      'name email'
    );
    if (!application) {
      return res.status(404).json({ message: 'Vendor application not found.' });
    }

    const event = await Event.findById(application.eventId);
    if (!event) {
      return res.status(404).json({ message: 'Associated event not found.' });
    }

    if (!isOwnerOrAdmin(event.organizerId, req.user)) {
      return res.status(403).json({ message: 'You do not manage this event.' });
    }

    const decision = overrideStatus || req.body?.status;
    if (!['approved', 'rejected'].includes(decision)) {
      return res.status(400).json({ message: "Decision status must be 'approved' or 'rejected'." });
    }

    if (decision === 'rejected') {
      application.status = 'rejected';
      await application.save();
      return res.json({ application: serializeApplication(application) });
    }

    const stallCode = String(
      req.body?.assignedStallCode ||
        req.body?.stallCode ||
        application.assignedStallCode ||
        (application.stallOptions?.[0] || 'B-09').split(' ')[0]
    )
      .trim()
      .toUpperCase();

    const zone = stallCode.includes('-') ? stallCode.split('-')[0] : 'B';

    application.status = 'approved';
    application.assignedStallCode = stallCode;
    await application.save();

    const slugBase = `${application.businessName}-${stallCode}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    let booth = await Booth.findOne({
      eventId: application.eventId,
      vendorId: application.vendorId._id || application.vendorId,
    });

    if (!booth) {
      booth = await Booth.create({
        eventId: application.eventId,
        vendorId: application.vendorId._id || application.vendorId,
        slug: `${slugBase}-${Date.now().toString(36)}`,
        stallCode,
        shortStall: `Stall ${stallCode}`,
        zone,
        displayName: application.businessName,
        category: application.category,
        description: application.summary || `${application.businessName} digital booth`,
        bannerImage: '/images/booth-bombay-smash.jpg',
        avgPrepMinutes: 4,
        isAcceptingOrders: true,
      });
    } else {
      booth.stallCode = stallCode;
      booth.shortStall = `Stall ${stallCode}`;
      booth.zone = zone;
      booth.isArchived = false;
      await booth.save();
    }

    return res.json({
      application: serializeApplication(application),
      booth: serializeBooth(booth, [], event),
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({
        message: 'That stall code is already assigned to another booth in this event.',
      });
    }
    return next(err);
  }
}

router.post('/', verifyToken, requireVendor, async (req, res, next) => {
  try {
    const { eventId, businessName, category, requestedZone, summary } = req.body || {};
    if (!eventId || !businessName) {
      return res.status(400).json({ message: 'eventId and businessName are required.' });
    }

    if (!mongoose.Types.ObjectId.isValid(eventId)) {
      return res.status(400).json({ message: 'Invalid eventId.' });
    }
    const event = await Event.findById(eventId);
    if (!event) {
      return res.status(404).json({ message: 'Event not found.' });
    }

    const existing = await VendorApplication.findOne({
      eventId: event._id,
      vendorId: req.user._id,
    });
    if (existing) {
      return res.status(409).json({
        message: 'You have already submitted a stall application for this event.',
      });
    }

    const app = await VendorApplication.create({
      eventId: event._id,
      vendorId: req.user._id,
      businessName: String(businessName).trim(),
      category: String(category || 'Food & Beverage').trim(),
      summary: String(summary || '').trim(),
      requestedZone: String(requestedZone || 'Zone B').trim(),
      status: 'pending',
    });

    await app.populate('vendorId', 'name email');
    return res.status(201).json({ application: serializeApplication(app) });
  } catch (err) {
    return next(err);
  }
});

router.get(
  '/event/:eventId',
  verifyToken,
  requireOrganizer,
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
  '/:id/review',
  verifyToken,
  requireOrganizer,
  async (req, res, next) => reviewApplication(req, res, next)
);

module.exports = router;
module.exports.reviewApplication = reviewApplication;
