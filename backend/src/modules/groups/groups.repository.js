const Group = require('./group.model');

const CREATOR_PUBLIC_FIELDS = 'name isTrailScout creatorProfile.status';
const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const createGroup = async (groupData) => {
  await Group.init();
  const created = await Group.create(groupData);
  await created.populate('createdBy', CREATOR_PUBLIC_FIELDS);
  return created;
};

const findGroups = async ({
  q = '',
  region = '',
  coordinates = null,
  maxDistanceMeters = null,
  groupTypes = [],
  paces = [],
  vehicles = [],
  beginnerFriendly = null,
  limit = 50,
} = {}) => {
  const andConditions = [];

  if (q) {
    const regex = new RegExp(escapeRegex(q), 'i');
    andConditions.push({
      $or: [{ name: regex }, { description: regex }],
    });
  }

  if (groupTypes.length > 0) {
    andConditions.push({ groupTypes: { $in: groupTypes } });
  }

  if (paces.length > 0) {
    andConditions.push({ 'preferences.paces': { $in: paces } });
  }

  if (vehicles.length > 0) {
    andConditions.push({ 'preferences.allowedVehicles': { $in: vehicles } });
  }

  if (typeof beginnerFriendly === 'boolean') {
    andConditions.push({ 'preferences.beginnerFriendly': beginnerFriendly });
  }

  // 3-Tier Location Fallback:
  // Tier 1: region text match -> newest first
  // Tier 2: lat/lng $near -> nearest first (do not override sort)
  // Tier 3: no location filter -> newest first
  let locationTier = 'all';
  if (region) {
    locationTier = 'region';
    andConditions.push({ region: new RegExp(escapeRegex(region), 'i') });
  } else if (coordinates) {
    locationTier = 'geo';
    await Group.init();
    const nearClause = {
      $geometry: {
        type: 'Point',
        coordinates, // Strictly [longitude, latitude]
      },
    };
    if (maxDistanceMeters !== null) {
      nearClause.$maxDistance = maxDistanceMeters;
    }
    andConditions.push({ baseLocation: { $near: nearClause } });
  }

  const filter = andConditions.length > 0 ? { $and: andConditions } : {};
  const query = Group.find(filter)
    .populate('createdBy', CREATOR_PUBLIC_FIELDS)
    .limit(limit);

  if (locationTier !== 'geo') {
    query.sort({ createdAt: -1, _id: -1 });
  }

  const groups = await query;
  return { locationTier, groups };
};

module.exports = {
  createGroup,
  findGroups,
};
