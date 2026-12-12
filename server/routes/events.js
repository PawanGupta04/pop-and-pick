const express = require('express');
const mongoose = require('mongoose');
const Event = require('../models/Event');
const Booth = require('../models/Booth');
const Product = require('../models/Product');
const VendorApplication = require('../models/VendorApplication');
const Review = require('../models/Review');
const {
  verifyToken,
  requireAdmin,
  requireOrganizer,
  requireAttendee,
  isOwnerOrAdmin,
} = require('../middleware/authMiddleware');
const { serializeEvent, serializeBooth, serializeReview } = require('../utils/serializers');

const router = express.Router();

async function cascadeDeleteEvent(eventId) {
  const booths = await Booth.find({ eventId }).select('_id');
  const boothIds = booths.map((b) => b._id);
  await Promise.all([
    boothIds.length > 0 ? Product.deleteMany({ boothId: { $in: boothIds } }) : Promise.resolve(),
    Booth.deleteMany({ eventId }),
    VendorApplication.deleteMany({ eventId }),
    Review.deleteMany({ eventId }),
  ]);
  await Event.deleteOne({ _id: eventId });
}

const LOCATION_PRESETS = {
  'kolkata, west bengal': [88.3639, 22.5726],
  'kolkata': [88.3639, 22.5726],
  'mumbai, mh': [72.8687, 19.0653],
  'bandra west, mumbai': [72.8295, 19.0596],
  'lower parel, mumbai': [72.8302, 18.9977],
  'new delhi, delhi': [77.2344, 28.5828],
  'delhi': [77.2344, 28.5828],
  'bangalore, ka': [77.5921, 13.0068],
  'bangalore': [77.5921, 13.0068],
  'pune, mh': [73.9041, 18.5567],
};

const CATEGORY_VALUES = [
  'Concerts',
  'College Festivals',
  'Food Festivals',
  'Exhibitions & Flea Markets',
];

const CATEGORY_ALIASES = {
  concerts: 'Concerts',
  'concerts & music': 'Concerts',
  college: 'College Festivals',
  'college festivals': 'College Festivals',
  food: 'Food Festivals',
  'food festivals': 'Food Festivals',
  flea: 'Exhibitions & Flea Markets',
  'exhibitions & flea markets': 'Exhibitions & Flea Markets',
};

function normalizeCategory(raw) {
  if (!raw || raw === 'all') return raw;
  const trimmed = String(raw).trim();
  if (CATEGORY_VALUES.includes(trimmed)) return trimmed;
  return CATEGORY_ALIASES[trimmed.toLowerCase()] || 'Concerts';
}

function haversineKm([lng1, lat1], [lng2, lat2]) {
  const toRad = (d) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Number((2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(1));
}

async function resolveEventByParam(idOrSlug) {
  if (mongoose.Types.ObjectId.isValid(idOrSlug)) {
    const byId = await Event.findById(idOrSlug);
    if (byId) return byId;
  }
  return Event.findOne({ slug: idOrSlug });
}

async function enrichEventsWithCounts(events, originCoords = null) {
  const eventIds = events.map((e) => e._id);
  const boothCounts = await Booth.aggregate([
    { $match: { eventId: { $in: eventIds }, isArchived: false } },
    { $group: { _id: '$eventId', count: { $sum: 1 } } },
  ]);
  const countMap = new Map(boothCounts.map((b) => [b._id.toString(), b.count]));

  return events.map((ev) => {
    const boothsCount = countMap.get(ev._id.toString()) || 0;
    const distanceKm = originCoords
      ? haversineKm(originCoords, ev.location?.coordinates || originCoords)
      : undefined;
    return serializeEvent(ev, { boothsCount, distanceKm });
  });
}

router.get('/', async (req, res, next) => {
  try {
    const { city, category, status, q, location, radius, lat, lng } = req.query;
    const filter = {
      status: status && status !== 'all' ? status : { $in: ['live', 'upcoming'] },
    };

    let originCoords = null;
    if (
      lat !== undefined &&
      lng !== undefined &&
      lat !== '' &&
      lng !== '' &&
      !Number.isNaN(Number(lat)) &&
      !Number.isNaN(Number(lng))
    ) {
      originCoords = [Number(lng), Number(lat)];
    } else if (location && typeof location === 'string') {
      const preset = LOCATION_PRESETS[location.trim().toLowerCase()];
      if (preset) originCoords = preset;
    }

    if (city && city !== 'all' && !originCoords) {
      filter.city = new RegExp(`^${city}$`, 'i');
    }

    if (category && category !== 'all') {
      filter.category = normalizeCategory(category);
    }

    if (q && String(q).trim()) {
      const regex = new RegExp(String(q).trim(), 'i');
      filter.$or = [
        { title: regex },
        { venueName: regex },
        { shortVenue: regex },
        { city: regex },
        { categoryLabel: regex },
      ];
    }

    const events = await Event.find(filter).sort({ featured: -1, status: 1, startTime: 1 });
    const serialized = await enrichEventsWithCounts(events, originCoords);

    if (originCoords) {
      const parsedRadius = radius !== undefined && radius !== '' ? parseFloat(radius) : 25;
      const radiusKm = Number.isNaN(parsedRadius) ? 25 : Math.max(1, parsedRadius);
      const sorted = [...serialized].sort(
        (a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity)
      );
      const withinRadius = sorted.filter((ev) => (ev.distanceKm ?? Infinity) <= radiusKm);
      const resultEvents = withinRadius.length >= 3 ? withinRadius : sorted;
      return res.json({
        events: resultEvents,
        origin: { lat: originCoords[1], lng: originCoords[0], radiusKm },
        withinRadiusCount: withinRadius.length,
      });
    }

    return res.json({ events: serialized });
  } catch (err) {
    return next(err);
  }
});

router.get('/nearby', async (req, res, next) => {
  try {
    const lat = parseFloat(req.query.lat ?? '22.5726');
    const lng = parseFloat(req.query.lng ?? '88.3639');
    const radiusKm = Math.max(1, parseFloat(req.query.radiusKm ?? req.query.radius ?? '25'));

    if (Number.isNaN(lat) || Number.isNaN(lng)) {
      return res.status(400).json({ message: 'Valid lat and lng coordinates are required.' });
    }

    const filter = {
      status: { $in: ['live', 'upcoming'] },
    };

    if (req.query.category && req.query.category !== 'all') {
      filter.category = normalizeCategory(req.query.category);
    }
    if (req.query.status && req.query.status !== 'all') {
      filter.status = req.query.status;
    }

    const events = await Event.find(filter);
    const serialized = await enrichEventsWithCounts(events, [lng, lat]);
    const sorted = [...serialized].sort(
      (a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity)
    );
    const withinRadius = sorted.filter((ev) => (ev.distanceKm ?? Infinity) <= radiusKm);
    return res.json({ events: withinRadius.length >= 3 ? withinRadius : sorted });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const event = await resolveEventByParam(req.params.id);
    if (!event) {
      return res.status(404).json({ message: 'Event not found.' });
    }
    const [enriched] = await enrichEventsWithCounts([event]);
    return res.json({ event: enriched });
  } catch (err) {
    return next(err);
  }
});

router.get('/:eventId/booths', async (req, res, next) => {
  try {
    const event = await resolveEventByParam(req.params.eventId);
    if (!event) {
      return res.status(404).json({ message: 'Event not found.' });
    }

    const { q, zone, sort } = req.query;
    const filter = { eventId: event._id, isArchived: false };

    if (zone && zone !== 'all') {
      if (zone === 'fast') {
        filter.avgPrepMinutes = { $lte: 3 };
      } else {
        filter.zone = zone;
      }
    }

    if (q && String(q).trim()) {
      const regex = new RegExp(String(q).trim(), 'i');
      filter.$or = [
        { displayName: regex },
        { category: regex },
        { description: regex },
        { stallCode: regex },
      ];
    }

    const sortQuery = sort === 'wait' ? { avgPrepMinutes: 1 } : { stallCode: 1 };
    const booths = await Booth.find(filter).sort(sortQuery);

    const boothIds = booths.map((b) => b._id);
    const products = await Product.find({ boothId: { $in: boothIds } });
    const productsByBooth = new Map();
    products.forEach((p) => {
      const k = p.boothId.toString();
      if (!productsByBooth.has(k)) productsByBooth.set(k, []);
      productsByBooth.get(k).push(p);
    });

    const serialized = booths.map((b) =>
      serializeBooth(b, productsByBooth.get(b._id.toString()) || [], event)
    );
    return res.json({ booths: serialized });
  } catch (err) {
    return next(err);
  }
});

router.post('/', verifyToken, requireOrganizer, async (req, res, next) => {
  try {
    const {
      title,
      description,
      category,
      bannerImage,
      trailerUrl,
      performers,
      venueName,
      venue,
      shortVenue,
      city,
      lat,
      lng,
      startTime,
      endTime,
      date,
      autoCloseEnabled,
    } = req.body || {};

    if (!title || !(venueName || venue)) {
      return res.status(400).json({ message: 'Event title and venueName are required.' });
    }

    const now = new Date();
    const start = startTime ? new Date(startTime) : now;
    const end = endTime ? new Date(endTime) : new Date(start.getTime() + 8 * 60 * 60 * 1000);
    const parsedLat = lat !== undefined ? Number(lat) : 19.0653;
    const parsedLng = lng !== undefined ? Number(lng) : 72.8687;
    const finalVenue = String(venueName || venue).trim();
    const inferredCity = city || (finalVenue.includes(',') ? finalVenue.split(',').pop().trim() : 'Mumbai');
    const slugBase = String(title)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    const resolvedCategory = normalizeCategory(category || 'Concerts');
    const created = await Event.create({
      slug: `${slugBase}-${Date.now().toString(36)}`,
      title: String(title).trim(),
      description: String(description || '').trim(),
      category: resolvedCategory,
      categoryLabel: resolvedCategory,
      bannerImage: bannerImage || '/images/event-indie-flea.jpg',
      heroImage: bannerImage || '/images/event-indie-flea.jpg',
      trailerUrl: String(trailerUrl || '').trim(),
      performers: Array.isArray(performers) ? performers : [],
      organizerId: req.user._id,
      venueName: finalVenue,
      shortVenue: shortVenue || finalVenue,
      city: inferredCity,
      location: {
        type: 'Point',
        coordinates: [parsedLng, parsedLat],
      },
      startTime: start,
      endTime: end,
      dateLabel: date || '',
      status: 'pending',
      autoCloseEnabled: autoCloseEnabled !== undefined ? Boolean(autoCloseEnabled) : true,
    });

    const [enriched] = await enrichEventsWithCounts([created]);
    return res.status(201).json({ event: enriched });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id/approve', verifyToken, requireAdmin, async (req, res, next) => {
  try {
    const event = await resolveEventByParam(req.params.id);
    if (!event) {
      return res.status(404).json({ message: 'Event not found.' });
    }
    const now = new Date();
    event.status =
      req.body?.status && ['upcoming', 'live'].includes(req.body.status)
        ? req.body.status
        : event.startTime <= now && event.endTime >= now
        ? 'live'
        : 'upcoming';
    await event.save();

    const [enriched] = await enrichEventsWithCounts([event]);
    return res.json({ event: enriched });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id', verifyToken, requireOrganizer, async (req, res, next) => {
  try {
    const event = await resolveEventByParam(req.params.id);
    if (!event) {
      return res.status(404).json({ message: 'Event not found.' });
    }
    if (!isOwnerOrAdmin(event.organizerId, req.user)) {
      return res.status(403).json({ message: 'You do not own this event.' });
    }

    const {
      title,
      description,
      category,
      venueName,
      venue,
      shortVenue,
      city,
      lat,
      lng,
      startTime,
      endTime,
      date,
      dateLabel,
      bannerImage,
      heroImage,
      trailerUrl,
      totalSlots,
    } = req.body || {};

    if (title !== undefined && String(title).trim()) event.title = String(title).trim();
    if (description !== undefined) event.description = String(description).trim();
    if (category !== undefined) {
      const resolvedCategory = normalizeCategory(category);
      event.category = resolvedCategory;
      event.categoryLabel = resolvedCategory;
    }
    if (venueName !== undefined || venue !== undefined) {
      const nextVenue = String(venueName ?? venue).trim();
      if (nextVenue) event.venueName = nextVenue;
    }
    if (shortVenue !== undefined) event.shortVenue = String(shortVenue).trim();
    if (city !== undefined && String(city).trim()) event.city = String(city).trim();
    if (lat !== undefined && lng !== undefined && !Number.isNaN(Number(lat)) && !Number.isNaN(Number(lng))) {
      event.location = { type: 'Point', coordinates: [Number(lng), Number(lat)] };
    }
    if (startTime !== undefined && !Number.isNaN(new Date(startTime).getTime())) {
      event.startTime = new Date(startTime);
    }
    if (endTime !== undefined && !Number.isNaN(new Date(endTime).getTime())) {
      event.endTime = new Date(endTime);
    }
    if (date !== undefined || dateLabel !== undefined) {
      event.dateLabel = String(dateLabel ?? date ?? '').trim();
    }
    if (bannerImage !== undefined) event.bannerImage = String(bannerImage).trim();
    if (heroImage !== undefined) event.heroImage = String(heroImage).trim();
    if (trailerUrl !== undefined) event.trailerUrl = String(trailerUrl).trim();
    if (totalSlots !== undefined && !Number.isNaN(Number(totalSlots))) {
      event.totalSlots = Math.max(1, Number(totalSlots));
    }

    await event.save();
    const [enriched] = await enrichEventsWithCounts([event]);
    return res.json({ event: enriched });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', verifyToken, requireOrganizer, async (req, res, next) => {
  try {
    const event = await resolveEventByParam(req.params.id);
    if (!event) {
      return res.status(404).json({ message: 'Event not found.' });
    }
    if (!isOwnerOrAdmin(event.organizerId, req.user)) {
      return res.status(403).json({ message: 'You do not own this event.' });
    }

    await cascadeDeleteEvent(event._id);
    return res.json({ deleted: true, id: event._id.toString() });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id/reviews', async (req, res, next) => {
  try {
    const event = await resolveEventByParam(req.params.id);
    if (!event) {
      return res.status(404).json({ message: 'Event not found.' });
    }
    const reviews = await Review.find({ eventId: event._id })
      .populate('userId', 'name avatarUrl')
      .sort({ createdAt: -1 });
    return res.json({ reviews: reviews.map(serializeReview) });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/reviews', verifyToken, requireAttendee, async (req, res, next) => {
  try {
    const event = await resolveEventByParam(req.params.id);
    if (!event) {
      return res.status(404).json({ message: 'Event not found.' });
    }
    const rating = Math.min(5, Math.max(1, Number(req.body?.rating || 5)));
    const comment = String(req.body?.comment || '').trim();
    if (!comment) {
      return res.status(400).json({ message: 'Please write a short review comment.' });
    }

    const created = await Review.create({
      eventId: event._id,
      userId: req.user._id,
      rating,
      comment,
    });
    await created.populate('userId', 'name avatarUrl');
    return res.status(201).json({ review: serializeReview(created) });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id/reviews/:reviewId', verifyToken, async (req, res, next) => {
  try {
    const review = await Review.findById(req.params.reviewId);
    if (!review) {
      return res.status(404).json({ message: 'Review not found.' });
    }
    if (!isOwnerOrAdmin(review.userId, req.user)) {
      return res.status(403).json({ message: 'You can only delete your own review.' });
    }
    await Review.deleteOne({ _id: review._id });
    return res.json({ deleted: true, id: review._id.toString() });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id/pin', verifyToken, requireOrganizer, async (req, res, next) => {
  try {
    const event = await resolveEventByParam(req.params.id);
    if (!event) {
      return res.status(404).json({ message: 'Event not found.' });
    }
    if (!isOwnerOrAdmin(event.organizerId, req.user)) {
      return res.status(403).json({ message: 'You do not own this event.' });
    }

    const { shortVenue, venue, venueName, coordinatesText, lat, lng } = req.body || {};
    if (shortVenue) event.shortVenue = String(shortVenue).trim();
    if (venue || venueName) event.venueName = String(venue || venueName).trim();
    if (coordinatesText) event.coordinatesText = String(coordinatesText).trim();
    if (lat !== undefined && lng !== undefined) {
      event.location = { type: 'Point', coordinates: [Number(lng), Number(lat)] };
    }
    await event.save();

    const [enriched] = await enrichEventsWithCounts([event]);
    return res.json({ event: enriched });
  } catch (err) {
    return next(err);
  }
});

router.patch(
  '/:id/automation',
  verifyToken,
  requireOrganizer,
  async (req, res, next) => {
    try {
      const event = await resolveEventByParam(req.params.id);
      if (!event) {
        return res.status(404).json({ message: 'Event not found.' });
      }
      if (!isOwnerOrAdmin(event.organizerId, req.user)) {
        return res.status(403).json({ message: 'You do not own this event.' });
      }

      const { autoCloseRule, autoCloseEnabled, onsiteQrRule, onsiteQrEnabled } = req.body || {};
      if (autoCloseRule !== undefined || autoCloseEnabled !== undefined) {
        event.autoCloseEnabled = Boolean(autoCloseEnabled ?? autoCloseRule);
      }
      if (onsiteQrRule !== undefined || onsiteQrEnabled !== undefined) {
        event.onsiteQrEnabled = Boolean(onsiteQrEnabled ?? onsiteQrRule);
      }
      await event.save();

      const [enriched] = await enrichEventsWithCounts([event]);
      return res.json({ event: enriched });
    } catch (err) {
      return next(err);
    }
  }
);

router.patch(
  '/:id/media',
  verifyToken,
  requireOrganizer,
  async (req, res, next) => {
    try {
      const event = await resolveEventByParam(req.params.id);
      if (!event) {
        return res.status(404).json({ message: 'Event not found.' });
      }
      if (!isOwnerOrAdmin(event.organizerId, req.user)) {
        return res.status(403).json({ message: 'You do not own this event.' });
      }

      const { bannerImage, heroImage, trailerUrl } = req.body || {};
      if (bannerImage !== undefined) event.bannerImage = String(bannerImage).trim();
      if (heroImage !== undefined) event.heroImage = String(heroImage).trim();
      if (trailerUrl !== undefined) event.trailerUrl = String(trailerUrl).trim();

      await event.save();
      const [enriched] = await enrichEventsWithCounts([event]);
      return res.json({ event: enriched });
    } catch (err) {
      return next(err);
    }
  }
);

router.post(
  '/:id/performers',
  verifyToken,
  requireOrganizer,
  async (req, res, next) => {
    try {
      const event = await resolveEventByParam(req.params.id);
      if (!event) {
        return res.status(404).json({ message: 'Event not found.' });
      }
      if (!isOwnerOrAdmin(event.organizerId, req.user)) {
        return res.status(403).json({ message: 'You do not own this event.' });
      }

      const {
        name,
        stageRole,
        genre,
        credentials,
        bio,
        photoUrl,
        setTime,
        videoUrl,
        isVerified,
        socials,
      } = req.body || {};
      if (!name || !String(name).trim()) {
        return res.status(400).json({ message: 'Performer name is required.' });
      }

      event.performers.push({
        name: String(name).trim(),
        stageRole: String(stageRole || 'Headliner').trim(),
        genre: String(genre || '').trim(),
        credentials: String(credentials || '').trim(),
        bio: String(bio || '').trim(),
        photoUrl: String(photoUrl || '/images/hero-karan-aujla.jpg').trim(),
        setTime: String(setTime || '').trim(),
        videoUrl: String(videoUrl || socials?.youtube || '').trim(),
        isVerified: req.user.role === 'admin' ? Boolean(isVerified ?? true) : Boolean(isVerified ?? true),
        socials: {
          instagram: String(socials?.instagram || '').trim(),
          spotify: String(socials?.spotify || '').trim(),
          youtube: String(socials?.youtube || videoUrl || '').trim(),
        },
      });

      await event.save();
      const [enriched] = await enrichEventsWithCounts([event]);
      const createdPerformer = enriched.performers[enriched.performers.length - 1];
      return res.status(201).json({ performer: createdPerformer, event: enriched });
    } catch (err) {
      return next(err);
    }
  }
);

router.patch(
  '/:id/performers/:performerId',
  verifyToken,
  requireOrganizer,
  async (req, res, next) => {
    try {
      const event = await resolveEventByParam(req.params.id);
      if (!event) {
        return res.status(404).json({ message: 'Event not found.' });
      }
      if (!isOwnerOrAdmin(event.organizerId, req.user)) {
        return res.status(403).json({ message: 'You do not own this event.' });
      }

      const performer = event.performers.id(req.params.performerId);
      if (!performer) {
        return res.status(404).json({ message: 'Performer not found in event lineup.' });
      }

      const {
        name,
        stageRole,
        genre,
        credentials,
        bio,
        photoUrl,
        setTime,
        videoUrl,
        isVerified,
        socials,
      } = req.body || {};
      if (name !== undefined) performer.name = String(name).trim();
      if (stageRole !== undefined) performer.stageRole = String(stageRole).trim();
      if (genre !== undefined) performer.genre = String(genre).trim();
      if (credentials !== undefined) performer.credentials = String(credentials).trim();
      if (bio !== undefined) performer.bio = String(bio).trim();
      if (photoUrl !== undefined) performer.photoUrl = String(photoUrl).trim();
      if (setTime !== undefined) performer.setTime = String(setTime).trim();
      if (videoUrl !== undefined) performer.videoUrl = String(videoUrl).trim();
      if (isVerified !== undefined) performer.isVerified = Boolean(isVerified);
      if (socials !== undefined) {
        performer.socials = {
          instagram:
            socials.instagram !== undefined
              ? String(socials.instagram).trim()
              : performer.socials?.instagram || '',
          spotify:
            socials.spotify !== undefined
              ? String(socials.spotify).trim()
              : performer.socials?.spotify || '',
          youtube:
            socials.youtube !== undefined
              ? String(socials.youtube).trim()
              : performer.socials?.youtube || '',
        };
      }

      await event.save();
      const [enriched] = await enrichEventsWithCounts([event]);
      const updatedPerformer = enriched.performers.find(
        (p) => p.id === req.params.performerId
      );
      return res.json({ performer: updatedPerformer, event: enriched });
    } catch (err) {
      return next(err);
    }
  }
);

router.delete(
  '/:id/performers/:performerId',
  verifyToken,
  requireOrganizer,
  async (req, res, next) => {
    try {
      const event = await resolveEventByParam(req.params.id);
      if (!event) {
        return res.status(404).json({ message: 'Event not found.' });
      }
      if (!isOwnerOrAdmin(event.organizerId, req.user)) {
        return res.status(403).json({ message: 'You do not own this event.' });
      }

      const performer = event.performers.id(req.params.performerId);
      if (!performer) {
        return res.status(404).json({ message: 'Performer not found in event lineup.' });
      }

      performer.deleteOne();
      await event.save();
      const [enriched] = await enrichEventsWithCounts([event]);
      return res.json({ event: enriched });
    } catch (err) {
      return next(err);
    }
  }
);

module.exports = router;
module.exports.cascadeDeleteEvent = cascadeDeleteEvent;
