const mongoose = require('mongoose');

const viewpointSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Viewpoint name is required'],
      trim: true,
      maxlength: 80,
    },
    note: {
      type: String,
      trim: true,
      maxlength: 200,
      default: '',
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
        required: true,
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        required: true,
      },
    },
  },
  { _id: false }
);

const routeSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Trail title is required'],
      trim: true,
      minlength: 3,
      maxlength: 100,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    region: {
      type: String,
      required: [true, 'Region is required'],
      trim: true,
      maxlength: 80,
    },
    distanceKm: {
      type: Number,
      min: 0.1,
      max: 2000,
      default: null,
    },
    difficulty: {
      type: String,
      enum: ['easy', 'moderate', 'hard', 'extreme'],
      default: 'moderate',
    },
    suitableVehicles: {
      type: [String],
      enum: ['scooter', 'street_bike', 'cruiser', 'adv_offroad', 'any_motorcycle'],
      default: ['any_motorcycle'],
    },
    startPoint: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
        required: true,
      },
      coordinates: {
        type: [Number], // Strictly [longitude, latitude]
        required: true,
      },
    },
    path: {
      type: {
        type: String,
        enum: ['LineString'],
      },
      coordinates: {
        type: [[Number]], // Array of [longitude, latitude] pairs
        default: undefined,
      },
    },
    viewpoints: {
      type: [viewpointSchema],
      default: [],
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    approvalStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'expired'],
      default: 'pending',
    },
    expiresAt: {
      type: Date,
      default: null,
    },
    // Intentional Denormalization: updated whenever a new Ride Report is posted
    latestStatus: {
      type: String,
      enum: [
        'open',
        'caution',
        'muddy',
        'waterlogged',
        'closed',
        'unknown',
        'clear',
        'blocked',
        'unverified',
      ],
      default: 'unknown',
    },
    lastReportDate: {
      type: Date,
      default: null,
    },
    reportCount: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { timestamps: true }
);

routeSchema.index({ startPoint: '2dsphere' });
routeSchema.index({ approvalStatus: 1 });
routeSchema.index({ region: 1 });
// Keep expired drafts recoverable for 30 days before MongoDB purges them
routeSchema.index(
  { expiresAt: 1 },
  {
    expireAfterSeconds: 30 * 24 * 60 * 60,
    partialFilterExpression: { approvalStatus: 'expired' },
  }
);

module.exports = mongoose.model('Route', routeSchema);