const groupsRepository = require('./groups.repository');

const WHATSAPP_INVITE_REGEX = /^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9_-]+(\?.*)?$/;
const MAX_ARRAY_ITEMS = 15;
const MAX_SEARCH_RADIUS_KM = 500;

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const isValidLngLat = (coordinates) => {
  if (!Array.isArray(coordinates) || coordinates.length !== 2) return false;
  const [lng, lat] = coordinates;
  if (typeof lng !== 'number' || typeof lat !== 'number') return false;
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return false;
  return lng >= -180 && lng <= 180 && lat >= -90 && lat <= 90;
};

const cleanStringArray = (raw, fieldName) => {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) {
    throw createHttpError(400, `${fieldName} must be an array of strings.`);
  }
  const unique = [...new Set(raw.map((item) => String(item).trim()).filter(Boolean))];
  if (unique.length > MAX_ARRAY_ITEMS) {
    throw createHttpError(400, `${fieldName} can contain at most ${MAX_ARRAY_ITEMS} items.`);
  }
  return unique;
};

const parseCsvQuery = (raw) => {
  if (typeof raw !== 'string') return [];
  return [...new Set(raw.split(',').map((item) => item.trim()).filter(Boolean))];
};

const parseQueryNumber = (rawValue, fieldName) => {
  if (rawValue === undefined || rawValue === null) return null;
  const trimmed = String(rawValue).trim();
  if (trimmed === '') return null;
  const num = Number(trimmed);
  if (!Number.isFinite(num)) {
    throw createHttpError(400, `Query parameter '${fieldName}' must be a valid number.`);
  }
  return num;
};

const formatCreator = (creator) => {
  if (!creator || typeof creator !== 'object' || !creator.name) return creator || null;
  return {
    id: creator._id,
    name: creator.name,
    isTrailScout: Boolean(creator.isTrailScout),
    creatorStatus: creator.creatorProfile?.status || 'none',
  };
};

const formatGroup = (group) => ({
  id: group._id,
  name: group.name,
  description: group.description,
  rules: group.rules || '',
  whatsappLink: group.whatsappLink,
  region: group.region,
  baseLocation: group.baseLocation?.coordinates?.length === 2 ? group.baseLocation : null,
  groupTypes: group.groupTypes || [],
  preferences: {
    paces: group.preferences?.paces || [],
    allowedVehicles: group.preferences?.allowedVehicles || [],
    beginnerFriendly: Boolean(group.preferences?.beginnerFriendly),
  },
  createdBy: formatCreator(group.createdBy),
  createdAt: group.createdAt,
  updatedAt: group.updatedAt,
});

const createGroup = async (userId, payload = {}) => {
  if (!payload || typeof payload !== 'object') {
    throw createHttpError(400, 'Invalid request body.');
  }

  const name = typeof payload.name === 'string' ? payload.name.trim() : '';
  if (name.length < 2 || name.length > 100) {
    throw createHttpError(400, 'Group name is required (2–100 characters).');
  }

  const description = typeof payload.description === 'string' ? payload.description.trim() : '';
  if (!description || description.length > 500) {
    throw createHttpError(400, 'Description is required and must be at most 500 characters.');
  }

  let rules = '';
  if (payload.rules !== undefined) {
    if (typeof payload.rules !== 'string') {
      throw createHttpError(400, 'Rules must be a string.');
    }
    rules = payload.rules.trim();
    if (rules.length > 500) {
      throw createHttpError(400, 'Rules must be at most 500 characters.');
    }
  }

  const whatsappLink =
    typeof payload.whatsappLink === 'string' ? payload.whatsappLink.trim() : '';
  if (!WHATSAPP_INVITE_REGEX.test(whatsappLink)) {
    throw createHttpError(
      400,
      'Invalid WhatsApp invite link. Must match https://chat.whatsapp.com/<code>.'
    );
  }

  const region = typeof payload.region === 'string' ? payload.region.trim() : '';
  if (!region || region.length > 80) {
    throw createHttpError(400, 'Region is required and must be at most 80 characters.');
  }

  let baseLocation;
  if (payload.baseLocation !== undefined && payload.baseLocation !== null) {
    if (typeof payload.baseLocation !== 'object') {
      throw createHttpError(400, 'baseLocation must be a GeoJSON Point object.');
    }
    if (payload.baseLocation.type !== undefined && payload.baseLocation.type !== 'Point') {
      throw createHttpError(400, "baseLocation.type must be 'Point'.");
    }
    if (!isValidLngLat(payload.baseLocation.coordinates)) {
      throw createHttpError(
        400,
        'baseLocation.coordinates must be valid [longitude, latitude] numbers (lng -180..180, lat -90..90).'
      );
    }
    baseLocation = {
      type: 'Point',
      coordinates: [payload.baseLocation.coordinates[0], payload.baseLocation.coordinates[1]],
    };
  }

  const groupTypes = cleanStringArray(payload.groupTypes, 'groupTypes');

  const rawPrefs = payload.preferences && typeof payload.preferences === 'object'
    ? payload.preferences
    : {};
  const paces = cleanStringArray(rawPrefs.paces, 'preferences.paces');
  const allowedVehicles = cleanStringArray(
    rawPrefs.allowedVehicles,
    'preferences.allowedVehicles'
  );

  let beginnerFriendly = false;
  if (rawPrefs.beginnerFriendly !== undefined) {
    if (typeof rawPrefs.beginnerFriendly !== 'boolean') {
      throw createHttpError(400, 'preferences.beginnerFriendly must be a boolean.');
    }
    beginnerFriendly = rawPrefs.beginnerFriendly;
  }

  const group = await groupsRepository.createGroup({
    name,
    description,
    rules,
    whatsappLink,
    region,
    ...(baseLocation ? { baseLocation } : {}),
    groupTypes,
    preferences: {
      paces,
      allowedVehicles,
      beginnerFriendly,
    },
    createdBy: userId, // Strictly from verified JWT (req.user.id)
  });

  return formatGroup(group);
};

const listGroups = async (query = {}) => {
  const q = typeof query.q === 'string' ? query.q.trim() : '';
  const region = typeof query.region === 'string' ? query.region.trim() : '';

  const lat = parseQueryNumber(query.lat, 'lat');
  const lng = parseQueryNumber(query.lng, 'lng');
  if ((lat === null) !== (lng === null)) {
    throw createHttpError(400, 'Provide both lat and lng query parameters together.');
  }

  let coordinates = null;
  if (lat !== null && lng !== null) {
    if (lat < -90 || lat > 90) {
      throw createHttpError(400, 'Query parameter lat must be between -90 and 90.');
    }
    if (lng < -180 || lng > 180) {
      throw createHttpError(400, 'Query parameter lng must be between -180 and 180.');
    }
    coordinates = [lng, lat]; // Strictly [longitude, latitude]
  }

  const radiusKm = parseQueryNumber(query.radiusKm, 'radiusKm');
  let maxDistanceMeters = null;
  if (radiusKm !== null) {
    if (radiusKm <= 0 || radiusKm > MAX_SEARCH_RADIUS_KM) {
      throw createHttpError(
        400,
        `Query parameter radiusKm must be between 0 (exclusive) and ${MAX_SEARCH_RADIUS_KM}.`
      );
    }
    maxDistanceMeters = radiusKm * 1000;
  }

  const groupTypes = parseCsvQuery(query.groupTypes);
  const paces = parseCsvQuery(query.paces);
  const vehicles = parseCsvQuery(query.vehicles);

  let beginnerFriendly = null;
  if (query.beginnerFriendly !== undefined && String(query.beginnerFriendly).trim() !== '') {
    const val = String(query.beginnerFriendly).trim().toLowerCase();
    if (val === 'true') beginnerFriendly = true;
    else if (val === 'false') beginnerFriendly = false;
    else {
      throw createHttpError(400, "Query parameter beginnerFriendly must be 'true' or 'false'.");
    }
  }

  const { locationTier, groups } = await groupsRepository.findGroups({
    q,
    region,
    coordinates,
    maxDistanceMeters,
    groupTypes,
    paces,
    vehicles,
    beginnerFriendly,
  });

  return {
    count: groups.length,
    locationTier,
    groups: groups.map(formatGroup),
  };
};

module.exports = {
  createGroup,
  listGroups,
};
