const mongoose = require('mongoose');
const routesRepository = require('./routes.repository');
const usersRepository = require('../users/users.repository');

const ALLOWED_DIFFICULTIES = ['easy', 'moderate', 'hard', 'extreme'];
const ALLOWED_VEHICLES = [
  'scooter',
  'street_bike',
  'cruiser',
  'adv_offroad',
  'any_motorcycle',
];
const DUPLICATE_RADIUS_METERS = 1000;
const DEFAULT_SEARCH_RADIUS_KM = 30;
const MAX_SEARCH_RADIUS_KM = 500;
const MAX_VIEWPOINTS = 20;
const MAX_PENDING_ROUTES = 3;
const PENDING_EXPIRY_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const createPendingExpiryDate = () => new Date(Date.now() + PENDING_EXPIRY_MS);

const createHttpError = (statusCode, message, extra = {}) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  Object.assign(error, extra);
  return error;
};

const isValidLngLat = (coordinates) => {
  if (!Array.isArray(coordinates) || coordinates.length !== 2) return false;
  const [lng, lat] = coordinates;
  if (typeof lng !== 'number' || typeof lat !== 'number') return false;
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return false;
  return lng >= -180 && lng <= 180 && lat >= -90 && lat <= 90;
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

const slugifyTitle = (title) => {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
};

const generateUniqueSlug = async (title) => {
  const baseSlug = slugifyTitle(title);
  if (!baseSlug) {
    throw createHttpError(400, 'Title must contain at least one alphanumeric character.');
  }

  let candidate = baseSlug;
  let existing = await routesRepository.findBySlug(candidate);
  if (!existing) return candidate;

  for (let i = 2; i <= 10; i += 1) {
    candidate = `${baseSlug}-${i}`;
    existing = await routesRepository.findBySlug(candidate);
    if (!existing) return candidate;
  }

  return `${baseSlug}-${Date.now().toString(36)}`;
};

const validateViewpoint = (vp, label = 'viewpoint') => {
  if (!vp || typeof vp !== 'object') {
    throw createHttpError(400, `${label} must be an object.`);
  }
  const name = typeof vp.name === 'string' ? vp.name.trim() : '';
  if (!name || name.length > 80) {
    throw createHttpError(400, `${label}.name is required and must be at most 80 characters.`);
  }
  let note = '';
  if (vp.note !== undefined) {
    if (typeof vp.note !== 'string') {
      throw createHttpError(400, `${label}.note must be a string.`);
    }
    note = vp.note.trim();
    if (note.length > 200) {
      throw createHttpError(400, `${label}.note must be at most 200 characters.`);
    }
  }
  if (!vp.location || typeof vp.location !== 'object') {
    throw createHttpError(400, `${label}.location is required as GeoJSON Point.`);
  }
  if (vp.location.type !== undefined && vp.location.type !== 'Point') {
    throw createHttpError(400, `${label}.location.type must be 'Point'.`);
  }
  if (!isValidLngLat(vp.location.coordinates)) {
    throw createHttpError(
      400,
      `${label}.location.coordinates must be valid [longitude, latitude] numbers.`
    );
  }
  return {
    name,
    note,
    location: {
      type: 'Point',
      coordinates: [vp.location.coordinates[0], vp.location.coordinates[1]],
    },
  };
};

const validateAndNormalizeCreatePayload = (payload = {}) => {
  if (!payload || typeof payload !== 'object') {
    throw createHttpError(400, 'Invalid request body.');
  }

  const title = typeof payload.title === 'string' ? payload.title.trim() : '';
  if (title.length < 3 || title.length > 100) {
    throw createHttpError(400, 'Title must be between 3 and 100 characters.');
  }

  const region = typeof payload.region === 'string' ? payload.region.trim() : '';
  if (!region || region.length > 80) {
    throw createHttpError(400, 'Region is required and must be at most 80 characters.');
  }

  let description = '';
  if (payload.description !== undefined) {
    if (typeof payload.description !== 'string') {
      throw createHttpError(400, 'Description must be a string.');
    }
    description = payload.description.trim();
    if (description.length > 1000) {
      throw createHttpError(400, 'Description must be at most 1000 characters.');
    }
  }

  let distanceKm = null;
  if (payload.distanceKm !== undefined && payload.distanceKm !== null) {
    if (
      typeof payload.distanceKm !== 'number' ||
      !Number.isFinite(payload.distanceKm) ||
      payload.distanceKm < 0.1 ||
      payload.distanceKm > 2000
    ) {
      throw createHttpError(400, 'distanceKm must be a number between 0.1 and 2000.');
    }
    distanceKm = payload.distanceKm;
  }

  const difficulty = payload.difficulty !== undefined ? payload.difficulty : 'moderate';
  if (!ALLOWED_DIFFICULTIES.includes(difficulty)) {
    throw createHttpError(
      400,
      `difficulty must be one of: ${ALLOWED_DIFFICULTIES.join(', ')}.`
    );
  }

  let suitableVehicles = ['any_motorcycle'];
  if (payload.suitableVehicles !== undefined) {
    if (!Array.isArray(payload.suitableVehicles) || payload.suitableVehicles.length === 0) {
      throw createHttpError(400, 'suitableVehicles must be a non-empty array.');
    }
    const uniqueVehicles = [...new Set(payload.suitableVehicles)];
    const hasInvalidVehicle = uniqueVehicles.some((v) => !ALLOWED_VEHICLES.includes(v));
    if (hasInvalidVehicle) {
      throw createHttpError(
        400,
        `suitableVehicles entries must be from: ${ALLOWED_VEHICLES.join(', ')}.`
      );
    }
    suitableVehicles = uniqueVehicles;
  }

  if (!payload.startPoint || typeof payload.startPoint !== 'object') {
    throw createHttpError(
      400,
      'startPoint is required as GeoJSON Point with coordinates: [longitude, latitude].'
    );
  }
  if (payload.startPoint.type !== undefined && payload.startPoint.type !== 'Point') {
    throw createHttpError(400, "startPoint.type must be 'Point'.");
  }
  if (!isValidLngLat(payload.startPoint.coordinates)) {
    throw createHttpError(
      400,
      'startPoint.coordinates must be valid [longitude, latitude] numbers (lng -180..180, lat -90..90).'
    );
  }
  const startPoint = {
    type: 'Point',
    coordinates: [payload.startPoint.coordinates[0], payload.startPoint.coordinates[1]],
  };

  // Optional GeoJSON LineString
  let path;
  if (payload.path !== undefined && payload.path !== null) {
    if (typeof payload.path !== 'object') {
      throw createHttpError(400, 'path must be a GeoJSON LineString object.');
    }
    if (payload.path.type !== undefined && payload.path.type !== 'LineString') {
      throw createHttpError(400, "path.type must be 'LineString'.");
    }
    if (!Array.isArray(payload.path.coordinates) || payload.path.coordinates.length < 2) {
      throw createHttpError(
        400,
        'path.coordinates must be an array of at least 2 [longitude, latitude] pairs.'
      );
    }
    const allPointsValid = payload.path.coordinates.every(isValidLngLat);
    if (!allPointsValid) {
      throw createHttpError(
        400,
        'All path.coordinates entries must be valid [longitude, latitude] numbers.'
      );
    }
    path = {
      type: 'LineString',
      coordinates: payload.path.coordinates.map(([lng, lat]) => [lng, lat]),
    };
  }

  // Optional bounded viewpoints[]
  let viewpoints = [];
  if (payload.viewpoints !== undefined) {
    if (!Array.isArray(payload.viewpoints)) {
      throw createHttpError(400, 'viewpoints must be an array.');
    }
    if (payload.viewpoints.length > MAX_VIEWPOINTS) {
      throw createHttpError(400, `A route can have at most ${MAX_VIEWPOINTS} viewpoints.`);
    }
    viewpoints = payload.viewpoints.map((vp, index) =>
      validateViewpoint(vp, `viewpoints[${index}]`)
    );
  }

  return {
    title,
    description,
    region,
    distanceKm,
    difficulty,
    suitableVehicles,
    startPoint,
    ...(path ? { path } : {}),
    viewpoints,
  };
};

const formatCreatedRoute = (route) => ({
  id: route._id,
  title: route.title,
  slug: route.slug,
  description: route.description,
  region: route.region,
  distanceKm: route.distanceKm,
  difficulty: route.difficulty,
  suitableVehicles: route.suitableVehicles,
  startPoint: route.startPoint,
  path: route.path || null,
  viewpoints: route.viewpoints,
  approvalStatus: route.approvalStatus,
  expiresAt: route.expiresAt || null,
  latestStatus: route.latestStatus,
  lastReportDate: route.lastReportDate,
  reportCount: route.reportCount,
  createdAt: route.createdAt,
});

const formatMyRoute = (route) => ({
  id: route._id,
  title: route.title,
  slug: route.slug,
  region: route.region,
  distanceKm: route.distanceKm,
  difficulty: route.difficulty,
  suitableVehicles: route.suitableVehicles,
  startPoint: route.startPoint,
  approvalStatus: route.approvalStatus,
  expiresAt: route.expiresAt || null,
  latestStatus: route.latestStatus,
  lastReportDate: route.lastReportDate,
  reportCount: route.reportCount,
  createdAt: route.createdAt,
  updatedAt: route.updatedAt,
});

const formatRouteSummary = (route) => ({
  id: route._id,
  title: route.title,
  slug: route.slug,
  region: route.region,
  distanceKm: route.distanceKm,
  difficulty: route.difficulty,
  suitableVehicles: route.suitableVehicles,
  startPoint: route.startPoint,
  latestStatus: route.latestStatus,
  lastReportDate: route.lastReportDate,
  reportCount: route.reportCount,
});

const formatRouteDetail = (route) => {
  const creator = route.createdBy;
  return {
    id: route._id,
    title: route.title,
    slug: route.slug,
    description: route.description,
    region: route.region,
    distanceKm: route.distanceKm,
    difficulty: route.difficulty,
    suitableVehicles: route.suitableVehicles,
    startPoint: route.startPoint,
    path: route.path || null,
    viewpoints: route.viewpoints,
    approvalStatus: route.approvalStatus,
    latestStatus: route.latestStatus,
    lastReportDate: route.lastReportDate,
    reportCount: route.reportCount,
    createdBy: creator
      ? {
          id: creator._id,
          name: creator.name,
          trustScore: creator.trustScore,
          isTrailScout: Boolean(creator.isTrailScout),
          creatorStatus: creator.creatorProfile?.status || 'none',
        }
      : null,
    createdAt: route.createdAt,
    updatedAt: route.updatedAt,
  };
};

const createRoute = async (userId, payload = {}) => {
  const normalized = validateAndNormalizeCreatePayload(payload);

  const user = await usersRepository.findById(userId);
  if (!user) {
    throw createHttpError(404, 'Authenticated user not found.');
  }

  // 1 km spatial duplicate check against non-rejected routes
  const existingRoute = await routesRepository.findDuplicateWithinMeters(
    normalized.startPoint.coordinates,
    DUPLICATE_RADIUS_METERS
  );
  if (existingRoute) {
    throw createHttpError(
      409,
      'A trail already exists within 1 km of this start point.',
      {
        existingRoute: {
          id: existingRoute._id,
          title: existingRoute.title,
          slug: existingRoute.slug,
          region: existingRoute.region,
        },
      }
    );
  }

  // Pending Approval gatekeeping based on live DB trust/role flags
  const isAutoApproved =
    user.role === 'admin' ||
    user.isTrailScout === true ||
    user.creatorProfile?.status === 'verified';
  const approvalStatus = isAutoApproved ? 'approved' : 'pending';

  // Enforce max 3 pending routes per rider (after lazily expiring overdue drafts)
  let expiresAt = null;
  if (approvalStatus === 'pending') {
    await routesRepository.expireOverduePendingByCreator(userId);
    const pendingCount = await routesRepository.countPendingByCreator(userId);
    if (pendingCount >= MAX_PENDING_ROUTES) {
      throw createHttpError(
        429,
        'Maximum 3 pending routes allowed at once. Wait for approval or expiry before submitting another.'
      );
    }
    expiresAt = createPendingExpiryDate();
  }

  const slug = await generateUniqueSlug(normalized.title);

  // Server-controlled fields override any client input (prevents Mass Assignment)
  const route = await routesRepository.createRoute({
    ...normalized,
    slug,
    createdBy: userId,
    approvalStatus,
    expiresAt,
    latestStatus: 'unknown',
    lastReportDate: null,
    reportCount: 0,
  });

  return formatCreatedRoute(route);
};

const listApprovedRoutes = async (query = {}) => {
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
    // Strictly [longitude, latitude] for MongoDB GeoJSON
    coordinates = [lng, lat];
  }

  const parsedRadiusKm = parseQueryNumber(query.radiusKm, 'radiusKm');
  const radiusKm = parsedRadiusKm === null ? DEFAULT_SEARCH_RADIUS_KM : parsedRadiusKm;
  if (radiusKm <= 0 || radiusKm > MAX_SEARCH_RADIUS_KM) {
    throw createHttpError(
      400,
      `Query parameter radiusKm must be between 0 (exclusive) and ${MAX_SEARCH_RADIUS_KM}.`
    );
  }

  const region = typeof query.region === 'string' ? query.region.trim() : '';

  const difficulty = typeof query.difficulty === 'string' ? query.difficulty.trim() : '';
  if (difficulty && !ALLOWED_DIFFICULTIES.includes(difficulty)) {
    throw createHttpError(
      400,
      `Query parameter difficulty must be one of: ${ALLOWED_DIFFICULTIES.join(', ')}.`
    );
  }

  const vehicle = typeof query.vehicle === 'string' ? query.vehicle.trim() : '';
  if (vehicle && !ALLOWED_VEHICLES.includes(vehicle)) {
    throw createHttpError(
      400,
      `Query parameter vehicle must be one of: ${ALLOWED_VEHICLES.join(', ')}.`
    );
  }

  const routes = await routesRepository.findApprovedRoutes({
    coordinates,
    maxDistanceMeters: radiusKm * 1000,
    region,
    difficulty,
    vehicle,
  });

  return routes.map(formatRouteSummary);
};

const getApprovedRouteBySlug = async (slug) => {
  const cleanSlug = typeof slug === 'string' ? slug.trim().toLowerCase() : '';
  if (!cleanSlug) {
    throw createHttpError(400, 'Route slug is required.');
  }

  const route = await routesRepository.findApprovedBySlug(cleanSlug);
  if (!route) {
    throw createHttpError(404, 'Route not found');
  }

  return formatRouteDetail(route);
};

const getMyRoutes = async (userId) => {
  await routesRepository.expireOverduePendingByCreator(userId, new Date());
  const routes = await routesRepository.findByCreator(userId);
  return routes.map(formatMyRoute);
};

const resubmitRoute = async (userId, routeId) => {
  if (!mongoose.Types.ObjectId.isValid(routeId)) {
    throw createHttpError(400, 'Invalid routeId.');
  }

  const route = await routesRepository.findById(routeId);
  if (!route) {
    throw createHttpError(404, 'Route not found.');
  }

  if (route.createdBy.toString() !== userId.toString()) {
    throw createHttpError(403, 'You can only resubmit your own routes.');
  }

  if (route.approvalStatus !== 'expired') {
    throw createHttpError(400, 'Only expired routes can be resubmitted.');
  }

  // Lazily expire overdue pending routes before enforcing the max-3 pending quota
  await routesRepository.expireOverduePendingByCreator(userId, new Date());
  const pendingCount = await routesRepository.countPendingByCreator(userId);
  if (pendingCount >= MAX_PENDING_ROUTES) {
    throw createHttpError(
      429,
      'Maximum 3 pending routes allowed at once. Wait for approval or expiry before submitting another.'
    );
  }

  const updated = await routesRepository.resubmitExpiredRoute(
    routeId,
    createPendingExpiryDate()
  );
  return formatMyRoute(updated);
};

const addViewpoint = async (userId, routeId, payload = {}) => {
  if (!mongoose.Types.ObjectId.isValid(routeId)) {
    throw createHttpError(400, 'Invalid routeId.');
  }

  const viewpointData = validateViewpoint(payload, 'viewpoint');

  const route = await routesRepository.findById(routeId);
  if (!route) {
    throw createHttpError(404, 'Route not found.');
  }

  if (route.approvalStatus !== 'approved') {
    throw createHttpError(400, 'Viewpoints can only be added to approved routes.');
  }

  if (Array.isArray(route.viewpoints) && route.viewpoints.length >= MAX_VIEWPOINTS) {
    throw createHttpError(400, `Maximum ${MAX_VIEWPOINTS} viewpoints allowed per route.`);
  }

  const updated = await routesRepository.appendViewpoint(routeId, viewpointData);
  if (!updated) {
    throw createHttpError(400, `Maximum ${MAX_VIEWPOINTS} viewpoints allowed per route.`);
  }

  return {
    viewpoint: viewpointData,
    route: formatCreatedRoute(updated),
  };
};

module.exports = {
  createRoute,
  listApprovedRoutes,
  getApprovedRouteBySlug,
  getMyRoutes,
  resubmitRoute,
  addViewpoint,
};
