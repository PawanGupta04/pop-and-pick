const mongoose = require('mongoose');

const productSchema = new mongoose.Schema(
  {
    boothId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booth',
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    stockCount: {
      type: Number,
      required: true,
      min: 0,
      default: 20,
    },
    reservedCount: {
      type: Number,
      min: 0,
      default: 0,
    },
    category: {
      type: String,
      trim: true,
      default: 'specials',
    },
    imageUrl: {
      type: String,
      default: '/images/menu-classic-smash.jpg',
    },
    isAvailable: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

productSchema.virtual('availableStock').get(function getAvailableStock() {
  return Math.max(0, (this.stockCount || 0) - (this.reservedCount || 0));
});

module.exports = mongoose.model('Product', productSchema);
