const mongoose = require('mongoose');

const photoSchema = new mongoose.Schema(
  {
    url: {
      type: String,
      required: true,
      trim: true,
    },
    publicId: {
      type: String,
      required: true,
      trim: true,
    },
  },
  { _id: false }
);

const coRiderAttachmentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    note: {
      type: String,
      trim: true,
      maxlength: 200,
      default: '',
    },
    photo: {
      url: { type: String, trim: true },
      publicId: { type: String, trim: true },
    },
  },
  { _id: false }
);

const reportSchema = new mongoose.Schema(
  {
    routeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Route',
      required: [true, 'routeId is required'],
      index: true,
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'author is required'],
    },
    draftId: {
      type: String,
      required: [true, 'draftId is required'],
      trim: true,
      maxlength: 100,
    },
    dateRidden: {
      type: Date,
      required: [true, 'dateRidden is required'],
    },
    rideType: {
      type: String,
      enum: ['solo', 'group'],
      default: 'solo',
    },
    vehicleTaken: {
      type: String,
      required: [true, 'vehicleTaken is required'],
      trim: true,
      maxlength: 80,
    },
    roadConditions: {
      type: [String],
      default: [],
    },
    trailStatus: {
      type: String,
      enum: ['clear', 'caution', 'blocked'],
      required: [true, 'trailStatus is required'],
    },
    localTurnTip: {
      type: String,
      trim: true,
      maxlength: 200,
      default: '',
    },
    photos: {
      type: [photoSchema],
      default: [],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length <= 3,
        message: 'A ride report can contain at most 3 photos.',
      },
    },
    capturedAt: {
      type: Date,
      default: null,
    },
    verificationStatus: {
      type: String,
      enum: ['verified', 'unverified'],
      default: 'unverified',
    },
    helpfulCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    flagCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    coRiderCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    coRiderUserIds: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
      ],
      default: [],
    },
    coRiders: {
      type: [coRiderAttachmentSchema],
      default: [],
    },
  },
  {
    timestamps: true,
    collection: 'ride_reports',
  }
);

reportSchema.index({ routeId: 1, createdAt: -1 });
reportSchema.index({ author: 1, draftId: 1 }, { unique: true });

module.exports = mongoose.model('Report', reportSchema);
