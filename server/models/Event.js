const mongoose = require('mongoose');

const performerSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    stageRole: {
      type: String,
      trim: true,
      default: 'Headliner',
    },
    genre: {
      type: String,
      trim: true,
      default: '',
    },
    credentials: {
      type: String,
      trim: true,
      default: '',
    },
    bio: {
      type: String,
      trim: true,
      default: '',
    },
    photoUrl: {
      type: String,
      trim: true,
      default: '/images/hero-karan-aujla.jpg',
    },
    setTime: {
      type: String,
      trim: true,
      default: '',
    },
    videoUrl: {
      type: String,
      trim: true,
      default: '',
    },
    isVerified: {
      type: Boolean,
      default: true,
    },
    socials: {
      instagram: { type: String, trim: true, default: '' },
      spotify: { type: String, trim: true, default: '' },
      youtube: { type: String, trim: true, default: '' },
    },
  },
  { _id: true }
);

const eventSchema = new mongoose.Schema(
  {
    slug: {
      type: String,
      trim: true,
      unique: true,
      sparse: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    category: {
      type: String,
      required: true,
      trim: true,
      enum: ['Concerts', 'College Festivals', 'Food Festivals', 'Exhibitions & Flea Markets'],
      default: 'Concerts',
    },
    categoryLabel: {
      type: String,
      trim: true,
      default: '',
    },
    bannerImage: {
      type: String,
      default: '/images/event-hero-wide.jpg',
    },
    heroImage: {
      type: String,
      default: '',
    },
    trailerUrl: {
      type: String,
      trim: true,
      default: '',
    },
    promoVideoUrl: {
      type: String,
      trim: true,
      default: '',
    },
    performers: {
      type: [performerSchema],
      default: [],
    },
    organizerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    venueName: {
      type: String,
      required: true,
      trim: true,
    },
    shortVenue: {
      type: String,
      trim: true,
      default: '',
    },
    city: {
      type: String,
      required: true,
      trim: true,
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number],
        default: [72.8687, 19.0653], // [lng, lat]
      },
    },
    coordinatesText: {
      type: String,
      default: '',
    },
    pinX: {
      type: Number,
      default: 46,
    },
    pinY: {
      type: Number,
      default: 48,
    },
    startTime: {
      type: Date,
      required: true,
    },
    endTime: {
      type: Date,
      required: true,
    },
    dateLabel: {
      type: String,
      default: '',
    },
    timeWindow: {
      type: String,
      default: '',
    },
    avgWait: {
      type: String,
      default: '3–5 mins',
    },
    featured: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ['pending', 'upcoming', 'live', 'archived'],
      default: 'pending',
    },
    autoCloseEnabled: {
      type: Boolean,
      default: true,
    },
    onsiteQrEnabled: {
      type: Boolean,
      default: true,
    },
    totalSlots: {
      type: Number,
      default: 50,
    },
    adminNotes: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

eventSchema.index({ location: '2dsphere' });
eventSchema.index({ city: 1, category: 1, status: 1 });

module.exports = mongoose.model('Event', eventSchema);
