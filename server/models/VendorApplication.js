const mongoose = require('mongoose');

const vendorApplicationSchema = new mongoose.Schema(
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
    businessName: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      trim: true,
      default: 'Food & Beverage',
    },
    summary: {
      type: String,
      trim: true,
      default: '',
    },
    requestedZone: {
      type: String,
      trim: true,
      default: 'Zone B',
    },
    assignedStallCode: {
      type: String,
      trim: true,
      default: '',
    },
    stallOptions: {
      type: [String],
      default: ['B-09 (Zone B)', 'B-12 (Zone B)', 'A-04 (Main Stage)'],
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },
  },
  { timestamps: true }
);

vendorApplicationSchema.index({ eventId: 1, vendorId: 1 }, { unique: true });

module.exports = mongoose.model('VendorApplication', vendorApplicationSchema);
