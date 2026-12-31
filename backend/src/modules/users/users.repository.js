const mongoose = require('mongoose');
const User = require('./user.model');

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const findById = async (userId) => {
  if (!isValidObjectId(userId)) return null;
  return User.findById(userId);
};

const updatePrivacyById = async (userId, privacyPatch) => {
  const setFields = {};
  for (const [key, value] of Object.entries(privacyPatch)) {
    setFields[`privacy.${key}`] = value;
  }

  return User.findByIdAndUpdate(
    userId,
    { $set: setFields },
    { new: true, runValidators: true }
  );
};

const searchPublicRiders = async ({ q, region, limit = 20 }) => {
  const andConditions = [];

  if (q) {
    const cleanQuery = q.replace(/^@+/, '').trim();
    if (cleanQuery) {
      const regex = new RegExp(escapeRegex(cleanQuery), 'i');

      andConditions.push({
        $or: [
          { name: regex },
          {
            'creatorProfile.instagramHandle': regex,
            'privacy.isPrivate': { $ne: true },
            'privacy.showInstagram': true,
          },
        ],
      });
    } else if (!region) {
      return [];
    }
  }

  if (region) {
    const regionRegex = new RegExp(escapeRegex(region), 'i');
    andConditions.push({
      homeRegion: regionRegex,
      'privacy.isPrivate': { $ne: true },
      'privacy.showHomeRegion': true,
    });
  }

  if (andConditions.length === 0) {
    return [];
  }

  const filter = { $and: andConditions };

  return User.find(filter)
    .select(
      'name bikeModel homeRegion trustScore isTrailScout privacy creatorProfile.status creatorProfile.instagramHandle'
    )
    .sort({ isTrailScout: -1, trustScore: -1, createdAt: -1 })
    .limit(limit);
};

const incrementTrustScoreAndCheckScout = async (userId, points = 5) => {
  if (!isValidObjectId(userId)) return null;

  const updated = await User.findByIdAndUpdate(
    userId,
    { $inc: { trustScore: points } },
    { new: true }
  ).select('trustScore isTrailScout');

  if (!updated) return null;

  if (updated.trustScore >= 100 && !updated.isTrailScout) {
    const promoted = await User.findOneAndUpdate(
      { _id: userId, trustScore: { $gte: 100 }, isTrailScout: false },
      { $set: { isTrailScout: true } },
      { new: true }
    ).select('trustScore isTrailScout');
    return promoted || updated;
  }

  return updated;
};

const applyCreatorProfile = async (userId, { instagramHandle, verificationCode }) => {
  if (!isValidObjectId(userId)) return null;
  return User.findByIdAndUpdate(
    userId,
    {
      $set: {
        'creatorProfile.instagramHandle': instagramHandle,
        'creatorProfile.status': 'pending',
        'creatorProfile.verificationCode': verificationCode,
      },
    },
    { new: true, runValidators: true }
  );
};

const updateCreatorVerificationStatus = async (userId, status) => {
  if (!isValidObjectId(userId)) return null;
  return User.findByIdAndUpdate(
    userId,
    {
      $set: {
        'creatorProfile.status': status,
        'creatorProfile.verificationCode': null,
      },
    },
    { new: true, runValidators: true }
  );
};

module.exports = {
  findById,
  updatePrivacyById,
  searchPublicRiders,
  incrementTrustScoreAndCheckScout,
  applyCreatorProfile,
  updateCreatorVerificationStatus,
};