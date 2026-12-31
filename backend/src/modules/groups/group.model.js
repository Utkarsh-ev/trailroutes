const mongoose = require('mongoose');

const groupSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Group name is required'],
      trim: true,
      maxlength: 100,
    },
    description: {
      type: String,
      required: [true, 'Group description is required'],
      trim: true,
      maxlength: 500,
    },
    rules: {
      type: String,
      trim: true,
      default: '',
      maxlength: 500,
    },
    whatsappLink: {
      type: String,
      required: [true, 'WhatsApp invite link is required'],
      trim: true,
    },
    region: {
      type: String,
      required: [true, 'Region is required'],
      trim: true,
      maxlength: 80,
    },
    baseLocation: {
      type: {
        type: String,
        enum: ['Point'],
      },
      coordinates: {
        type: [Number], // Strictly [longitude, latitude]
        default: undefined,
      },
    },
    groupTypes: {
      type: [String],
      default: [],
    },
    preferences: {
      paces: {
        type: [String],
        default: [],
      },
      allowedVehicles: {
        type: [String],
        default: [],
      },
      beginnerFriendly: {
        type: Boolean,
        default: false,
      },
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
    collection: 'groups',
  }
);

groupSchema.index({ baseLocation: '2dsphere' }, { sparse: true });
groupSchema.index({ region: 1 });
groupSchema.index({ groupTypes: 1 });
groupSchema.index({ 'preferences.paces': 1 });
groupSchema.index({ 'preferences.allowedVehicles': 1 });

module.exports = mongoose.model('Group', groupSchema);
