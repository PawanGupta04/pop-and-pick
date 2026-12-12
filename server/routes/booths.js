const express = require('express');
const mongoose = require('mongoose');
const Booth = require('../models/Booth');
const Event = require('../models/Event');
const Product = require('../models/Product');
const Order = require('../models/Order');
const {
  verifyToken,
  requireRole,
  requireVendor,
  isAdmin,
  isOwnerOrAdmin,
} = require('../middleware/authMiddleware');
const { serializeBooth, serializeProduct, serializeOrder } = require('../utils/serializers');
const { emitStockUpdated } = require('../sockets');

const router = express.Router();

async function resolveBooth(idOrSlug) {
  if (mongoose.Types.ObjectId.isValid(idOrSlug)) {
    const byId = await Booth.findById(idOrSlug).populate('eventId', 'title shortVenue venueName organizerId');
    if (byId) return byId;
  }
  return Booth.findOne({ slug: idOrSlug }).populate('eventId', 'title shortVenue venueName organizerId');
}

router.get('/event/:eventId', async (req, res, next) => {
  try {
    const event = mongoose.Types.ObjectId.isValid(req.params.eventId)
      ? await Event.findById(req.params.eventId)
      : await Event.findOne({ slug: req.params.eventId });
    if (!event) {
      return res.status(404).json({ message: 'Event not found.' });
    }

    const booths = await Booth.find({ eventId: event._id, isArchived: false }).sort({ stallCode: 1 });
    const products = await Product.find({ boothId: { $in: booths.map((b) => b._id) } });
    const byBooth = new Map();
    products.forEach((p) => {
      const k = p.boothId.toString();
      if (!byBooth.has(k)) byBooth.set(k, []);
      byBooth.get(k).push(p);
    });

    return res.json({
      booths: booths.map((b) => serializeBooth(b, byBooth.get(b._id.toString()) || [], event)),
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const booth = await resolveBooth(req.params.id);
    if (!booth) {
      return res.status(404).json({ message: 'Booth not found.' });
    }
    const products = await Product.find({ boothId: booth._id }).sort({ createdAt: 1 });
    return res.json({ booth: serializeBooth(booth, products, booth.eventId) });
  } catch (err) {
    return next(err);
  }
});

router.get(
  '/:boothId/orders',
  verifyToken,
  requireRole('vendor', 'organizer', 'admin'),
  async (req, res, next) => {
    try {
      const booth = await resolveBooth(req.params.boothId);
      if (!booth) {
        return res.status(404).json({ message: 'Booth not found.' });
      }
      if (!isAdmin(req.user)) {
        if (req.user.role === 'vendor' && !isOwnerOrAdmin(booth.vendorId, req.user)) {
          return res.status(403).json({ message: 'You do not own this booth.' });
        }
        if (req.user.role === 'organizer' && !isOwnerOrAdmin(booth.eventId?.organizerId, req.user)) {
          return res.status(403).json({ message: 'You do not manage this event.' });
        }
      }

      const orders = await Order.find({
        boothId: booth._id,
        status: { $ne: 'cancelled' },
      })
        .populate('customerId', 'name email')
        .populate('boothId', 'displayName stallCode zone')
        .populate('eventId', 'title shortVenue venueName')
        .sort({ createdAt: -1 });

      return res.json({ orders: orders.map(serializeOrder) });
    } catch (err) {
      return next(err);
    }
  }
);

router.patch('/:id', verifyToken, requireVendor, async (req, res, next) => {
  try {
    const booth = await resolveBooth(req.params.id);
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

router.patch('/:id/accepting', verifyToken, requireVendor, async (req, res, next) => {
  try {
    const booth = await resolveBooth(req.params.id);
    if (!booth) {
      return res.status(404).json({ message: 'Booth not found.' });
    }
    if (!isOwnerOrAdmin(booth.vendorId, req.user)) {
      return res.status(403).json({ message: 'You do not own this booth.' });
    }

    booth.isAcceptingOrders = Boolean(req.body?.acceptingOrders ?? req.body?.isAcceptingOrders);
    await booth.save();
    const products = await Product.find({ boothId: booth._id });
    return res.json({ booth: serializeBooth(booth, products, booth.eventId) });
  } catch (err) {
    return next(err);
  }
});

async function createProductHandler(req, res, next) {
  try {
    const booth = await resolveBooth(req.params.id);
    if (!booth) {
      return res.status(404).json({ message: 'Booth not found.' });
    }
    if (!isOwnerOrAdmin(booth.vendorId, req.user)) {
      return res.status(403).json({ message: 'You do not own this booth.' });
    }

    const { name, description, price, stockCount, stock, category, imageUrl, image, isAvailable } =
      req.body || {};
    if (!name || price === undefined) {
      return res.status(400).json({ message: 'Product name and price are required.' });
    }

    const product = await Product.create({
      boothId: booth._id,
      name: String(name).trim(),
      description: String(description || 'Fresh festival counter item prepared to order.').trim(),
      price: Math.max(0, Number(price)),
      stockCount: Math.max(0, Number(stockCount ?? stock ?? 25)),
      reservedCount: 0,
      category: String(category || 'specials').trim(),
      imageUrl: imageUrl || image || '/images/menu-classic-smash.jpg',
      isAvailable: isAvailable !== undefined ? Boolean(isAvailable) : true,
    });

    const serialized = serializeProduct(product);
    emitStockUpdated(booth._id, {
      boothId: booth._id.toString(),
      itemId: serialized.id,
      stock: serialized.availableStock,
      inStock: serialized.inStock,
    });

    return res.status(201).json({ product: serialized, item: serialized });
  } catch (err) {
    return next(err);
  }
}

router.post('/:id/products', verifyToken, requireVendor, createProductHandler);
router.post('/:id/items', verifyToken, requireVendor, createProductHandler);

async function updateProductStockHandler(req, res, next) {
  try {
    const productId = req.params.productId || req.params.itemId;
    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({ message: 'Product not found.' });
    }

    const booth = await Booth.findById(product.boothId);
    if (!booth) {
      return res.status(404).json({ message: 'Booth not found.' });
    }
    if (!isOwnerOrAdmin(booth.vendorId, req.user)) {
      return res.status(403).json({ message: 'You do not own this booth.' });
    }

    const { name, description, price, category, imageUrl, stockCount, stock, isAvailable, inStock } =
      req.body || {};
    if (name !== undefined && String(name).trim()) product.name = String(name).trim();
    if (description !== undefined) product.description = String(description).trim();
    if (price !== undefined && !Number.isNaN(Number(price))) {
      product.price = Math.max(0, Number(price));
    }
    if (category !== undefined) product.category = String(category).trim();
    if (imageUrl !== undefined) product.imageUrl = String(imageUrl).trim();
    if (stockCount !== undefined || stock !== undefined) {
      product.stockCount = Math.max(product.reservedCount, Number(stockCount ?? stock));
    }
    if (isAvailable !== undefined || inStock !== undefined) {
      product.isAvailable = Boolean(isAvailable ?? inStock);
    }
    await product.save();

    const serialized = serializeProduct(product);
    const boothProducts = await Product.find({ boothId: booth._id });
    const hasLowStock = boothProducts.some((p) => {
      const avail = Math.max(0, p.stockCount - p.reservedCount);
      return p.isAvailable && avail <= 5;
    });

    emitStockUpdated(booth._id, {
      boothId: booth._id.toString(),
      itemId: serialized.id,
      stock: serialized.availableStock,
      inStock: serialized.inStock,
      lowStock: hasLowStock,
    });

    return res.json({ product: serialized, item: serialized });
  } catch (err) {
    return next(err);
  }
}

router.patch('/products/:productId', verifyToken, requireVendor, updateProductStockHandler);
router.patch('/:id/items/:itemId/stock', verifyToken, requireVendor, updateProductStockHandler);

async function deleteProductHandler(req, res, next) {
  try {
    const productId = req.params.productId || req.params.itemId;
    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({ message: 'Product not found.' });
    }

    const booth = await Booth.findById(product.boothId);
    if (!booth) {
      return res.status(404).json({ message: 'Booth not found.' });
    }
    if (!isOwnerOrAdmin(booth.vendorId, req.user)) {
      return res.status(403).json({ message: 'You do not own this booth.' });
    }

    await Product.deleteOne({ _id: product._id });
    emitStockUpdated(booth._id, {
      boothId: booth._id.toString(),
      itemId: product._id.toString(),
      stock: 0,
      inStock: false,
      deleted: true,
    });

    return res.json({ deleted: true, id: product._id.toString() });
  } catch (err) {
    return next(err);
  }
}

router.delete('/products/:productId', verifyToken, requireVendor, deleteProductHandler);
router.delete('/:id/items/:itemId', verifyToken, requireVendor, deleteProductHandler);

module.exports = router;
