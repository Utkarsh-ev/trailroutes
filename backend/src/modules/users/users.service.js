const usersRepository = require('./users.repository');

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

module.exports = {
  getMyProfile,
  updateMyPrivacy,
  getPublicProfile,
  searchRiders,
};