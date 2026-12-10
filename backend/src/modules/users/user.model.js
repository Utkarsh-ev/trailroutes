const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      index: true,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: ['rider', 'admin'],
      default: 'rider',
    },
    bikeModel: {
      type: String,
      trim: true,
      default: '',
    },
    homeRegion: {
      type: String,
      trim: true,
      default: '',
    },
    trustScore: {
      type: Number,
      default: 0,
    },
    isTrailScout: {
      type: Boolean,
      default: false,
    },
    privacy: {
      isPrivate: { type: Boolean, default: false },
      showBike: { type: Boolean, default: true },
      showHomeRegion: { type: Boolean, default: true },
      showRideHistory: { type: Boolean, default: true },
      showInstagram: { type: Boolean, default: true },
    },
    creatorProfile: {
      status: {
        type: String,
        enum: ['none', 'pending', 'verified', 'rejected'],
        default: 'none',
      },
      instagramHandle: {
        type: String,
        trim: true,
        lowercase: true,
        default: '',
        index: true,
      },
      verificationCode: {
        type: String,
        default: null,
        select: false,
      },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);

