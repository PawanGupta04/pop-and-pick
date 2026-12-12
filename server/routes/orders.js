const express = require('express');
const mongoose = require('mongoose');
const { v4: uuidv4 } = require('uuid');
const Order = require('../models/Order');
const Booth = require('../models/Booth');
const Product = require('../models/Product');
const {
  verifyToken,
  requireVendor,
  requireAttendee,
  isAdmin,
  isOwnerOrAdmin,
} = require('../middleware/authMiddleware');
const { serializeOrder } = require('../utils/serializers');
const {
  isRazorpayConfigured,
  createRazorpayOrder,
  verifyRazorpaySignature,
} = require('../utils/razorpay');
const {
  emitOrderNew,
  emitOrderStatusUpdated,
  emitStockUpdated,
} = require('../sockets');

const router = express.Router();

const ALLOWED_TRANSITIONS = {
  placed: ['preparing'],
  preparing: ['ready'],
  ready: ['collected'],
};

async function generateUniqueOrderCode() {
  for (let i = 0; i < 8; i += 1) {
    const num = Math.floor(1000 + Math.random() * 9000);
    const code = `PP-${num}`;
    const exists = await Order.exists({ orderCode: code });
    if (!exists) return code;
  }
  return `PP-${Date.now().toString().slice(-6)}`;
}

async function rollbackReservedItems(reservedList, boothId) {
  for (const entry of reservedList) {
    const updated = await Product.findOneAndUpdate(
      { _id: entry.productId, reservedCount: { $gte: entry.quantity } },
      { $inc: { reservedCount: -entry.quantity } },
      { new: true }
    );
    if (updated) {
      const avail = Math.max(0, updated.stockCount - updated.reservedCount);
      emitStockUpdated(boothId, {
        boothId: boothId.toString(),
        itemId: updated._id.toString(),
        stock: avail,
        inStock: updated.isAvailable && avail > 0,
      });
    }
  }
}

async function commitCollectedStock(order) {
  if (order.stockCommitted) return;
  for (const item of order.items) {
    const updated = await Product.findOneAndUpdate(
      { _id: item.productId },
      [
        {
          $set: {
            stockCount: {
              $max: [0, { $subtract: ['$stockCount', item.quantity] }],
            },
            reservedCount: {
              $max: [0, { $subtract: ['$reservedCount', item.quantity] }],
            },
          },
        },
      ],
      { new: true }
    );
    if (updated) {
      const avail = Math.max(0, updated.stockCount - updated.reservedCount);
      emitStockUpdated(order.boothId, {
        boothId: order.boothId.toString(),
        itemId: updated._id.toString(),
        stock: avail,
        inStock: updated.isAvailable && avail > 0,
      });
    }
  }
  order.stockCommitted = true;
}

async function loadPopulatedOrder(orderIdOrCode) {
  const query = mongoose.Types.ObjectId.isValid(orderIdOrCode)
    ? { _id: orderIdOrCode }
    : { orderCode: orderIdOrCode };
  return Order.findOne(query)
    .populate('customerId', 'name email phone')
    .populate('boothId', 'displayName stallCode zone vendorId')
    .populate('eventId', 'title shortVenue venueName city location');
}

async function handleCheckout(req, res, next) {
  const reserved = [];
  let booth = null;

  try {
    if (!isRazorpayConfigured()) {
      return res.status(503).json({
        message: 'Razorpay API keys are not configured in server/.env',
      });
    }

    const { boothId, mode, orderMode, items } = req.body || {};
    if (!boothId || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'boothId and at least one item are required.' });
    }

    booth = mongoose.Types.ObjectId.isValid(boothId)
      ? await Booth.findById(boothId)
      : await Booth.findOne({ slug: boothId });

    if (!booth) {
      return res.status(404).json({ message: 'Digital booth not found.' });
    }
    if (booth.isArchived || !booth.isAcceptingOrders) {
      return res.status(400).json({ message: 'This booth is currently not accepting orders.' });
    }

    const orderItems = [];
    let subtotal = 0;

    for (const rawItem of items) {
      const targetId = rawItem.productId || rawItem.itemId || rawItem.id;
      const qty = Math.max(1, parseInt(rawItem.quantity ?? rawItem.qty ?? 1, 10));

      if (!mongoose.Types.ObjectId.isValid(targetId)) {
        await rollbackReservedItems(reserved, booth._id);
        return res.status(400).json({ message: 'Invalid product ID in cart.' });
      }

      const product = await Product.findOneAndUpdate(
        {
          _id: targetId,
          boothId: booth._id,
          isAvailable: true,
          $expr: {
            $gte: [{ $subtract: ['$stockCount', '$reservedCount'] }, qty],
          },
        },
        { $inc: { reservedCount: qty } },
        { new: true }
      );

      if (!product) {
        await rollbackReservedItems(reserved, booth._id);
        const existing = await Product.findById(targetId);
        const label = existing ? existing.name : 'Selected item';
        return res.status(409).json({
          message: `Insufficient stock for ${label}. Please refresh the booth menu.`,
        });
      }

      reserved.push({ productId: product._id, quantity: qty });
      subtotal += product.price * qty;
      orderItems.push({
        productId: product._id,
        name: product.name,
        price: product.price,
        quantity: qty,
      });

      const avail = Math.max(0, product.stockCount - product.reservedCount);
      emitStockUpdated(booth._id, {
        boothId: booth._id.toString(),
        itemId: product._id.toString(),
        stock: avail,
        inStock: product.isAvailable && avail > 0,
      });
    }

    const platformFee = 12;
    const gst = Math.round((subtotal + platformFee) * 0.05);
    const total = subtotal + platformFee + gst;

    const orderCode = await generateUniqueOrderCode();
    const pickupPin = String(Math.floor(1000 + Math.random() * 9000));
    const qrToken = uuidv4();
    const holdExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
    const normalizedMode =
      mode === 'onsite' || orderMode === 'onsite_qr' ? 'onsite_qr' : 'pre_order';

    const razorpayOrder = await createRazorpayOrder({
      amountInr: total,
      receipt: orderCode,
    });

    const created = await Order.create({
      orderCode,
      pickupPin,
      qrToken,
      customerId: req.user._id,
      eventId: booth.eventId,
      boothId: booth._id,
      items: orderItems,
      orderMode: normalizedMode,
      amounts: { subtotal, platformFee, gst, total },
      razorpayOrderId: razorpayOrder.id,
      razorpayPaymentId: '',
      paymentStatus: 'pending',
      status: 'placed',
      holdExpiresAt,
    });

    const populated = await loadPopulatedOrder(created._id);
    return res.status(201).json({
      order: serializeOrder(populated),
      razorpayOrder,
      razorpayKeyId: process.env.RAZORPAY_KEY_ID.trim(),
    });
  } catch (err) {
    if (booth && reserved.length > 0) {
      await rollbackReservedItems(reserved, booth._id);
    }
    return next(err);
  }
}

router.post('/checkout', verifyToken, requireAttendee, handleCheckout);
router.post('/', verifyToken, requireAttendee, handleCheckout);

router.post('/verify-payment', verifyToken, requireAttendee, async (req, res, next) => {
  try {
    if (!isRazorpayConfigured()) {
      return res.status(503).json({
        message: 'Razorpay API keys are not configured in server/.env',
      });
    }

    const orderId = req.body?.orderId;
    const razorpayOrderId = req.body?.razorpay_order_id || req.body?.razorpayOrderId;
    const razorpayPaymentId = req.body?.razorpay_payment_id || req.body?.razorpayPaymentId;
    const razorpaySignature = req.body?.razorpay_signature || req.body?.razorpaySignature;

    if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      return res.status(400).json({
        message: 'razorpay_order_id, razorpay_payment_id, and razorpay_signature are required.',
      });
    }

    const valid = verifyRazorpaySignature({
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
    });

    if (!valid) {
      return res.status(400).json({ message: 'Invalid Razorpay payment signature.' });
    }

    const query = orderId
      ? mongoose.Types.ObjectId.isValid(orderId)
        ? { _id: orderId }
        : { orderCode: orderId }
      : { razorpayOrderId };

    const order = await Order.findOne(query);
    if (!order) {
      return res.status(404).json({ message: 'Order not found.' });
    }
    if (
      req.user.role !== 'admin' &&
      order.customerId.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({ message: 'Access denied for this order.' });
    }
    if (order.razorpayOrderId && order.razorpayOrderId !== razorpayOrderId) {
      return res.status(400).json({ message: 'Razorpay order ID mismatch.' });
    }

    order.paymentStatus = 'paid';
    order.razorpayOrderId = razorpayOrderId;
    order.razorpayPaymentId = razorpayPaymentId;
    await order.save();

    const populated = await loadPopulatedOrder(order._id);
    const serialized = serializeOrder(populated);
    emitOrderNew(order.boothId.toString(), serialized);

    return res.json({ order: serialized });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', verifyToken, requireAttendee, async (req, res, next) => {
  try {
    const orders = await Order.find({ customerId: req.user._id, paymentStatus: 'paid' })
      .populate('customerId', 'name email phone')
      .populate('boothId', 'displayName stallCode zone')
      .populate('eventId', 'title shortVenue venueName city location')
      .sort({ createdAt: -1 });
    return res.json({ orders: orders.map(serializeOrder) });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', verifyToken, requireAttendee, async (req, res, next) => {
  try {
    const order = await loadPopulatedOrder(req.params.id);
    if (!order) {
      return res.status(404).json({ message: 'Order not found.' });
    }

    const isCustomer = order.customerId?._id?.toString() === req.user._id.toString();
    const isVendor = order.boothId?.vendorId?.toString() === req.user._id.toString();
    if (!isCustomer && !isVendor && !isAdmin(req.user)) {
      return res.status(403).json({ message: 'You are not authorized to view this pickup pass.' });
    }

    return res.json({ order: serializeOrder(order) });
  } catch (err) {
    return next(err);
  }
});

router.patch(
  '/:id/status',
  verifyToken,
  requireVendor,
  async (req, res, next) => {
    try {
      const order = await loadPopulatedOrder(req.params.id);
      if (!order) {
        return res.status(404).json({ message: 'Order not found.' });
      }
      if (!isOwnerOrAdmin(order.boothId?.vendorId, req.user)) {
        return res.status(403).json({ message: 'You do not own this booth.' });
      }
      if (order.paymentStatus !== 'paid') {
        return res.status(400).json({ message: 'Cannot advance an unpaid order.' });
      }

      const rawStatus = String(req.body?.status || '').toLowerCase();
      const targetStatus =
        rawStatus === 'new' ? 'placed' : rawStatus === 'completed' ? 'collected' : rawStatus;

      const allowedNext = ALLOWED_TRANSITIONS[order.status] || [];
      if (!allowedNext.includes(targetStatus)) {
        return res.status(400).json({
          message: `Cannot transition order from '${order.status}' to '${targetStatus}'.`,
        });
      }

      const now = new Date();
      order.status = targetStatus;
      if (targetStatus === 'preparing') order.prepStartedAt = now;
      if (targetStatus === 'ready') {
        order.readyAt = now;
        order.holdExpiresAt = new Date(now.getTime() + 15 * 60 * 1000);
      }
      if (targetStatus === 'collected') {
        order.collectedAt = now;
        await commitCollectedStock(order);
      }

      await order.save();
      const updatedPopulated = await loadPopulatedOrder(order._id);
      const serialized = serializeOrder(updatedPopulated);
      emitOrderStatusUpdated(updatedPopulated, serialized);

      return res.json({ order: serialized });
    } catch (err) {
      return next(err);
    }
  }
);

router.post(
  '/verify-handover',
  verifyToken,
  requireVendor,
  async (req, res, next) => {
    try {
      const { boothId, qrToken, orderCode, pin } = req.body || {};
      if (!qrToken && !pin && !orderCode) {
        return res.status(400).json({ message: 'Provide qrToken or 4-digit backup PIN.' });
      }

      const filter = {
        paymentStatus: 'paid',
        status: { $in: ['placed', 'preparing', 'ready'] },
      };

      if (boothId && mongoose.Types.ObjectId.isValid(boothId)) {
        if (!isAdmin(req.user)) {
          const targetBooth = await Booth.findById(boothId);
          if (!targetBooth) {
            return res.status(404).json({ message: 'Booth not found.' });
          }
          if (!isOwnerOrAdmin(targetBooth.vendorId, req.user)) {
            return res.status(403).json({ message: 'You do not own this booth.' });
          }
        }
        filter.boothId = boothId;
      } else if (!isAdmin(req.user)) {
        const myBooth = await Booth.findOne({ vendorId: req.user._id, isArchived: false });
        if (!myBooth) {
          return res.status(404).json({ message: 'No active booth found for vendor.' });
        }
        filter.boothId = myBooth._id;
      }

      if (qrToken) filter.qrToken = String(qrToken).trim();
      if (orderCode) filter.orderCode = String(orderCode).trim().toUpperCase();
      if (pin) filter.pickupPin = String(pin).trim();

      const order = await Order.findOne(filter)
        .populate('customerId', 'name email phone')
        .populate('boothId', 'displayName stallCode zone vendorId')
        .populate('eventId', 'title shortVenue venueName city location');

      if (!order) {
        return res.status(404).json({
          message: 'No active paid order matched that QR pass or 4-digit backup PIN.',
        });
      }

      if (!isOwnerOrAdmin(order.boothId?.vendorId, req.user)) {
        return res.status(403).json({ message: 'You do not own this booth.' });
      }

      order.status = 'collected';
      order.collectedAt = new Date();
      await commitCollectedStock(order);
      await order.save();

      const serialized = serializeOrder(order);
      emitOrderStatusUpdated(order, serialized);
      return res.json({ order: serialized });
    } catch (err) {
      return next(err);
    }
  }
);

module.exports = router;
