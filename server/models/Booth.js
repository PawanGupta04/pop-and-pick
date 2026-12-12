const mongoose = require('mongoose');

const boothSchema = new mongoose.Schema(
  {
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
    },
    vendorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    slug: {
      type: String,
      trim: true,
      unique: true,
      sparse: true,
    },
    stallCode: {
      type: String,
      required: true,
      trim: true,
    },
    shortStall: {
      type: String,
      trim: true,
      default: '',
    },
    zone: {
      type: String,
      required: true,
      trim: true,
      default: 'B',
    },
    displayName: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      trim: true,
      default: 'Artisanal Food',
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    bannerImage: {
      type: String,
      default: '/images/booth-bombay-smash.jpg',
    },
    avgPrepMinutes: {
      type: Number,
      default: 4,
    },
    isAcceptingOrders: {
      type: Boolean,
      default: true,
    },
    isArchived: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

boothSchema.index({ eventId: 1, stallCode: 1 }, { unique: true });

module.exports = mongoose.model('Booth', boothSchema);
