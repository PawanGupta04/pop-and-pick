const mongoose = require('mongoose');
const { normalizePhone } = require('../utils/phone');

const addressSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    streetAddress: { type: String, required: true, trim: true },
    landmark: { type: String, trim: true, default: '' },
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    pinCode: { type: String, required: true, trim: true },
    addressType: {
      type: String,
      enum: ['Home', 'Work', 'Other'],
      default: 'Home',
    },
    isDefault: { type: Boolean, default: false },
  },
  { _id: true }
);

const wishlistItemSchema = new mongoose.Schema(
  {
    itemId: { type: String, required: true, trim: true },
    boothId: { type: String, trim: true, default: '' },
    boothName: { type: String, trim: true, default: '' },
    eventId: { type: String, trim: true, default: '' },
    title: { type: String, required: true, trim: true },
    price: { type: Number, default: 0 },
    imageUrl: { type: String, trim: true, default: '' },
    kind: { type: String, enum: ['product', 'event'], default: 'product' },
    addedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    username: {
      type: String,
      trim: true,
      lowercase: true,
      unique: true,
      sparse: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      trim: true,
      unique: true,
      sparse: true,
      set: (val) => {
        const clean = normalizePhone(val);
        return clean || undefined;
      },
    },
    avatarUrl: {
      type: String,
      trim: true,
      default: '',
    },
    bio: {
      type: String,
      trim: true,
      default: '',
      maxlength: 300,
    },
    passwordHash: {
      type: String,
      default: '',
    },
    googleId: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },
    role: {
      type: String,
      enum: ['attendee', 'vendor', 'organizer', 'admin'],
      default: 'attendee',
    },
    isVerified: {
      type: Boolean,
      default: function defaultVerified() {
        return this.role === 'attendee' || this.role === 'admin';
      },
    },
    razorpayAccountId: {
      type: String,
      trim: true,
      default: '',
    },
    verificationStatus: {
      type: String,
      enum: ['pending', 'verified', 'rejected'],
      default: function defaultVerificationStatus() {
        return this.role === 'attendee' || this.role === 'admin' ? 'verified' : 'pending';
      },
    },
    organizerApplication: {
      status: {
        type: String,
        enum: ['none', 'pending', 'approved', 'rejected'],
        default: 'none',
      },
      organizationName: { type: String, trim: true, default: '' },
      city: { type: String, trim: true, default: '' },
      notes: { type: String, trim: true, default: '' },
      requestedAt: { type: Date, default: null },
    },
    addresses: {
      type: [addressSchema],
      default: [],
    },
    wishlist: {
      type: [wishlistItemSchema],
      default: [],
    },
    slaFlagged: {
      type: Boolean,
      default: false,
    },
    slaFlagReason: {
      type: String,
      default: '',
    },
    isSuspended: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

userSchema.methods.toSafeObject = function toSafeObject() {
  return {
    id: this._id.toString(),
    name: this.name,
    username: this.username || '',
    email: this.email,
    phone: this.phone || '',
    avatarUrl: this.avatarUrl || '',
    bio: this.bio || '',
    role: this.role,
    isVerified: this.isVerified,
    isSuspended: Boolean(this.isSuspended),
    verificationStatus: this.verificationStatus,
    razorpayAccountId: this.razorpayAccountId,
    googleLinked: Boolean(this.googleId),
    organizerApplication: this.organizerApplication || { status: 'none' },
    addresses: Array.isArray(this.addresses)
      ? this.addresses.map((a) => ({
          id: a._id.toString(),
          fullName: a.fullName,
          phone: a.phone,
          streetAddress: a.streetAddress,
          landmark: a.landmark || '',
          city: a.city,
          state: a.state,
          pinCode: a.pinCode,
          addressType: a.addressType || 'Home',
          isDefault: Boolean(a.isDefault),
        }))
      : [],
    wishlist: Array.isArray(this.wishlist) ? this.wishlist : [],
    createdAt: this.createdAt,
  };
};

module.exports = mongoose.model('User', userSchema);
