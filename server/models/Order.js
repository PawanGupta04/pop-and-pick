const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    name: {
      type: String,
      required: true,
    },
    price: {
      type: Number,
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    pickupPin: {
      type: String,
      required: true,
      trim: true,
    },
    qrToken: {
      type: String,
      required: true,
      unique: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
    },
    boothId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booth',
      required: true,
    },
    items: {
      type: [orderItemSchema],
      required: true,
    },
    orderMode: {
      type: String,
      enum: ['pre_order', 'onsite_qr'],
      default: 'pre_order',
    },
    amounts: {
      subtotal: { type: Number, required: true },
      platformFee: { type: Number, required: true },
      gst: { type: Number, required: true },
      total: { type: Number, required: true },
    },
    razorpayOrderId: {
      type: String,
      default: '',
    },
    razorpayPaymentId: {
      type: String,
      default: '',
    },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'failed', 'refunded'],
      default: 'pending',
    },
    status: {
      type: String,
      enum: ['placed', 'preparing', 'ready', 'collected', 'cancelled'],
      default: 'placed',
    },
    holdExpiresAt: {
      type: Date,
      required: true,
    },
    stockCommitted: {
      type: Boolean,
      default: false,
    },
    prepStartedAt: {
      type: Date,
      default: null,
    },
    readyAt: {
      type: Date,
      default: null,
    },
    collectedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

orderSchema.index({ boothId: 1, status: 1, createdAt: -1 });
orderSchema.index({ holdExpiresAt: 1, status: 1, paymentStatus: 1 });

module.exports = mongoose.model('Order', orderSchema);
