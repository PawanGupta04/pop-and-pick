const mongoose = require('mongoose');

const platformConfigSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      unique: true,
      default: 'global',
    },
    commissionRate: {
      type: Number,
      default: 6.0,
    },
    proSubscriptionFee: {
      type: String,
      default: '₹4,999 / month',
    },
    policies: {
      requireApproval: { type: Boolean, default: true },
      autoArchive: { type: Boolean, default: true },
      enforceKyc: { type: Boolean, default: true },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('PlatformConfig', platformConfigSchema);
