const express = require('express');
const Booth = require('../models/Booth');
const Product = require('../models/Product');
const Order = require('../models/Order');
const VendorApplication = require('../models/VendorApplication');
const { verifyToken, requireVendor, isOwnerOrAdmin } = require('../middleware/authMiddleware');
const { serializeBooth, serializeApplication } = require('../utils/serializers');

const router = express.Router();

router.use(verifyToken, requireVendor);

router.get('/booth', async (req, res, next) => {
  try {
    const booths = await Booth.find({ vendorId: req.user._id, isArchived: false })
      .populate('eventId', 'title shortVenue venueName city dateLabel status')
      .sort({ createdAt: -1 });

    if (!booths.length) {
      return res.json({ booth: null, booths: [] });
    }

    const boothIds = booths.map((b) => b._id);
    const [allProducts, paidOrders] = await Promise.all([
      Product.find({ boothId: { $in: boothIds } }).sort({ createdAt: 1 }),
      Order.find({
        boothId: { $in: boothIds },
        paymentStatus: 'paid',
        status: { $ne: 'cancelled' },
      }),
    ]);

    const productsByBooth = new Map();
    allProducts.forEach((p) => {
      const k = p.boothId.toString();
      if (!productsByBooth.has(k)) productsByBooth.set(k, []);
      productsByBooth.get(k).push(p);
    });

    const ordersByBooth = new Map();
    paidOrders.forEach((o) => {
      const k = o.boothId.toString();
      if (!ordersByBooth.has(k)) ordersByBooth.set(k, []);
      ordersByBooth.get(k).push(o);
    });

    const serializedBooths = booths.map((b) => {
      const k = b._id.toString();
      const bProducts = productsByBooth.get(k) || [];
      const bOrders = ordersByBooth.get(k) || [];
      const grossSales = bOrders.reduce((sum, ord) => sum + (ord.amounts?.subtotal || 0), 0);
      const collectedCount = bOrders.filter((o) => o.status === 'collected').length;
      const netEarnings = Math.round(grossSales * 0.94);

      const s = serializeBooth(b, bProducts, b.eventId);
      s.grossSales = grossSales;
      s.netEarnings = netEarnings;
      s.completedOrdersCount = collectedCount;
      s.paidOrdersCount = bOrders.length;
      s.avgPrepTime = `${b.avgPrepMinutes || 4} mins`;
      return s;
    });

    return res.json({
      booth: serializedBooths[0],
      booths: serializedBooths,
    });
  } catch (err) {
    return next(err);
  }
});

router.patch('/booth/:id', async (req, res, next) => {
  try {
    const booth = await Booth.findById(req.params.id).populate(
      'eventId',
      'title shortVenue venueName city dateLabel'
    );
    if (!booth) {
      return res.status(404).json({ message: 'Booth not found.' });
    }
    if (!isOwnerOrAdmin(booth.vendorId, req.user)) {
      return res.status(403).json({ message: 'You do not own this booth.' });
    }

    const { displayName, category, description, bannerImage, avgPrepMinutes, isAcceptingOrders, acceptingOrders } =
      req.body || {};

    if (displayName !== undefined && String(displayName).trim()) {
      booth.displayName = String(displayName).trim();
    }
    if (category !== undefined) booth.category = String(category).trim();
    if (description !== undefined) booth.description = String(description).trim();
    if (bannerImage !== undefined && String(bannerImage).trim()) {
      booth.bannerImage = String(bannerImage).trim();
    }
    if (avgPrepMinutes !== undefined && !Number.isNaN(Number(avgPrepMinutes))) {
      booth.avgPrepMinutes = Math.max(1, Number(avgPrepMinutes));
    }
    if (acceptingOrders !== undefined || isAcceptingOrders !== undefined) {
      booth.isAcceptingOrders = Boolean(acceptingOrders ?? isAcceptingOrders);
    }

    await booth.save();
    const products = await Product.find({ boothId: booth._id }).sort({ createdAt: 1 });
    return res.json({ booth: serializeBooth(booth, products, booth.eventId) });
  } catch (err) {
    return next(err);
  }
});

router.get('/applications', async (req, res, next) => {
  try {
    const apps = await VendorApplication.find({ vendorId: req.user._id })
      .populate('eventId', 'title shortVenue venueName city dateLabel status')
      .sort({ createdAt: -1 });

    const serialized = apps.map((app) => {
      const base = serializeApplication(app);
      const ev = app.eventId && app.eventId.title ? app.eventId : null;
      return {
        ...base,
        eventId: ev ? ev._id.toString() : base.eventId,
        eventTitle: ev?.title || '',
        eventVenue: ev?.shortVenue || ev?.venueName || '',
        eventCity: ev?.city || '',
        eventDate: ev?.dateLabel || '',
        eventStatus: ev?.status || '',
      };
    });

    return res.json({ applications: serialized });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
