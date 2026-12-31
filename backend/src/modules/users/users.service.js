const crypto = require('crypto');
const usersRepository = require('./users.repository');

const INSTAGRAM_HANDLE_REGEX = /^[A-Za-z0-9._]{1,30}$/;

const ALLOWED_PRIVACY_KEYS = [
  'isPrivate',
  'showBike',
  'showHomeRegion',
  'showRideHistory',
  'showInstagram',
];

const formatOwnProfile = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  bikeModel: user.bikeModel,
  homeRegion: user.homeRegion,
  trustScore: user.trustScore,
  isTrailScout: user.isTrailScout,
  privacy: user.privacy,
  creatorProfile: {
    status: user.creatorProfile.status,
    instagramHandle: user.creatorProfile.instagramHandle,
  },
});

const formatPublicProfile = (user, viewerId = null) => {
  if (viewerId && viewerId === user._id.toString()) {
    return formatOwnProfile(user);
  }

  const p = user.privacy || {};
  const isPrivate = Boolean(p.isPrivate);

  return {
    id: user._id,
    name: user.name,
    trustScore: user.trustScore,
    isTrailScout: user.isTrailScout,
    isPrivate,
    bikeModel: !isPrivate && p.showBike ? user.bikeModel : null,
    homeRegion: !isPrivate && p.showHomeRegion ? user.homeRegion : null,
    rideHistoryVisible: !isPrivate && Boolean(p.showRideHistory),
    creatorProfile: {
      status: user.creatorProfile.status,
      instagramHandle:
        !isPrivate && p.showInstagram ? user.creatorProfile.instagramHandle : null,
    },
  };
};

const getMyProfile = async (userId) => {
  const user = await usersRepository.findById(userId);
  if (!user) {
    const error = new Error('User not found');
    error.statusCode = 404;
    throw error;
  }
  return formatOwnProfile(user);
};

const updateMyPrivacy = async (userId, payload = {}) => {
  const privacyPatch = {};

  for (const key of ALLOWED_PRIVACY_KEYS) {
    if (key in payload) {
      if (typeof payload[key] !== 'boolean') {
        const error = new Error(`Privacy field '${key}' must be a boolean (true or false)`);
        error.statusCode = 400;
        throw error;
      }
      privacyPatch[key] = payload[key];
    }
  }

  if (Object.keys(privacyPatch).length === 0) {
    const error = new Error('Provide at least one valid privacy toggle to update');
    error.statusCode = 400;
    throw error;
  }

  const updatedUser = await usersRepository.updatePrivacyById(userId, privacyPatch);
  if (!updatedUser) {
    const error = new Error('User not found');
    error.statusCode = 404;
    throw error;
  }

  return formatOwnProfile(updatedUser);
};

const getPublicProfile = async (targetUserId, viewerId = null) => {
  const user = await usersRepository.findById(targetUserId);
  if (!user) {
    const error = new Error('Rider not found');
    error.statusCode = 404;
    throw error;
  }
  return formatPublicProfile(user, viewerId);
};

const searchRiders = async ({ q, region }) => {
  const trimmedQ = typeof q === 'string' ? q.trim() : '';
  const trimmedRegion = typeof region === 'string' ? region.trim() : '';

  if (!trimmedQ && !trimmedRegion) {
    const error = new Error('Provide a search query (q) or region filter');
    error.statusCode = 400;
    throw error;
  }

  const users = await usersRepository.searchPublicRiders({
    q: trimmedQ,
    region: trimmedRegion,
    limit: 20,
  });

  return users.map((user) => formatPublicProfile(user, null));
};

const applyForCreator = async (userId, payload = {}) => {
  const rawHandle = typeof payload?.instagramHandle === 'string' ? payload.instagramHandle : '';
  const normalizedHandle = rawHandle.trim().replace(/^@/, '').toLowerCase();

  if (!INSTAGRAM_HANDLE_REGEX.test(normalizedHandle)) {
    const error = new Error(
      'Invalid Instagram handle. Use 1–30 characters (letters, numbers, dots, or underscores).'
    );
    error.statusCode = 400;
    throw error;
  }

  const user = await usersRepository.findById(userId);
  if (!user) {
    const error = new Error('User not found');
    error.statusCode = 404;
    throw error;
  }

  if (user.creatorProfile?.status === 'verified') {
    const error = new Error('Your creator profile is already verified.');
    error.statusCode = 400;
    throw error;
  }

  const verificationCode = `TR-${crypto.randomInt(1000, 10000)}`;
  await usersRepository.applyCreatorProfile(userId, {
    instagramHandle: normalizedHandle,
    verificationCode,
  });

  return {
    status: 'pending',
    instagramHandle: normalizedHandle,
    verificationCode,
  };
};

module.exports = {
  getMyProfile,
  updateMyPrivacy,
  getPublicProfile,
  searchRiders,
  applyForCreator,
};