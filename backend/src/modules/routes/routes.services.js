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
const MAX_VIEWPOINTS = 10;

const isValidCoordinatePair = (coords) => {
  if (!Array.isArray(coords) || coords.length !== 2) return false;
  const [lng, lat] = coords;
  return (
    typeof lng === 'number' &&
    typeof lat === 'number' &&
    Number.isFinite(lng) &&
    Number.isFinite(lat) &&
    lng >= -180 &&
    lng <= 180 &&
    lat >= -90 &&
    lat <= 90
  );
};

const slugify = (text) =>
  text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');

const generateUniqueSlug = async (title) => {
  const baseSlug = slugify(title) || 'trail';
  const existing = await routesRepository.findBySlug(baseSlug);
  if (!existing) return baseSlug;

  const suffix = Math.random().toString(36).slice(2, 6);
  return `${baseSlug}-${suffix}`;
};

const createNewRoute = async (userId, payload) => {
  const {
    title,
    description = '',
    region,
    distanceKm = null,
    difficulty = 'moderate',
    suitableVehicles = ['any_motorcycle'],
    startPoint,
    path,
    viewpoints = [],
  } = payload;

  // 1. Validate core text & GeoJSON coordinates
  if (!title || title.trim().length < 3) {
    const error = new Error('Trail title must be at least 3 characters');
    error.statusCode = 400;
    throw error;
  }

  if (!region || !region.trim()) {
    const error = new Error('Region is required');
    error.statusCode = 400;
    throw error;
  }

  if (!startPoint || !isValidCoordinatePair(startPoint.coordinates)) {
    const error = new Error(
      'startPoint.coordinates must be a valid [longitude, latitude] pair'
    );
    error.statusCode = 400;
    throw error;
  }

  if (!ALLOWED_DIFFICULTIES.includes(difficulty)) {
    const error = new Error(`difficulty must be one of: ${ALLOWED_DIFFICULTIES.join(', ')}`);
    error.statusCode = 400;
    throw error;
  }

  if (
    !Array.isArray(suitableVehicles) ||
    suitableVehicles.length === 0 ||
    !suitableVehicles.every((v) => ALLOWED_VEHICLES.includes(v))
  ) {
    const error = new Error(`suitableVehicles must use: ${ALLOWED_VEHICLES.join(', ')}`);
    error.statusCode = 400;
    throw error;
  }

  // Validate optional GPS LineString path
  let formattedPath;
  if (path && path.coordinates) {
    if (
      !Array.isArray(path.coordinates) ||
      path.coordinates.length < 2 ||
      !path.coordinates.every(isValidCoordinatePair)
    ) {
      const error = new Error(
        'path.coordinates must contain at least 2 valid [longitude, latitude] pairs'
      );
      error.statusCode = 400;
      throw error;
    }
    formattedPath = { type: 'LineString', coordinates: path.coordinates };
  }

  // Validate bounded embedded viewpoints
  if (!Array.isArray(viewpoints) || viewpoints.length > MAX_VIEWPOINTS) {
    const error = new Error(`You can add up to ${MAX_VIEWPOINTS} viewpoints per trail`);
    error.statusCode = 400;
    throw error;
  }

  const formattedViewpoints = viewpoints.map((vp, index) => {
    if (!vp.name || !vp.location || !isValidCoordinatePair(vp.location.coordinates)) {
      const error = new Error(
        `Viewpoint #${index + 1} requires a name and valid [longitude, latitude] coordinates`
      );
      error.statusCode = 400;
      throw error;
    }
    return {
      name: vp.name.trim(),
      note: typeof vp.note === 'string' ? vp.note.trim() : '',
      location: { type: 'Point', coordinates: vp.location.coordinates },
    };
  });

  // 2. 1 km Geospatial Duplicate Check (Canonical Route Rule)
  const nearbyDuplicate = await routesRepository.findDuplicateWithinMeters(
    startPoint.coordinates,
    1000
  );

  if (nearbyDuplicate) {
    const error = new Error(
      `A trail already exists within 1 km ("${nearbyDuplicate.title}"). Add a Ride Report there instead.`
    );
    error.statusCode = 409;
    error.existingRoute = {
      id: nearbyDuplicate._id,
      title: nearbyDuplicate.title,
      slug: nearbyDuplicate.slug,
      region: nearbyDuplicate.region,
    };
    throw error;
  }

  // 3. Pending Approval Gatekeeping (Trusted Scouts / Verified Creators auto-approve)
  const creator = await usersRepository.findById(userId);
  if (!creator) {
    const error = new Error('Creator account not found');
    error.statusCode = 404;
    throw error;
  }

  const isTrusted =
    creator.role === 'admin' ||
    creator.isTrailScout === true ||
    creator.creatorProfile?.status === 'verified';

  const approvalStatus = isTrusted ? 'approved' : 'pending';
  const slug = await generateUniqueSlug(title);

  // 4. Persist Route
  const routeDoc = await routesRepository.createRoute({
    title: title.trim(),
    slug,
    description: typeof description === 'string' ? description.trim() : '',
    region: region.trim(),
    distanceKm,
    difficulty,
    suitableVehicles,
    startPoint: { type: 'Point', coordinates: startPoint.coordinates },
    ...(formattedPath ? { path: formattedPath } : {}),
    viewpoints: formattedViewpoints,
    createdBy: userId,
    approvalStatus,
  });

  return {
    route: routeDoc,
    message:
      approvalStatus === 'approved'
        ? 'Trail published live on the map.'
        : 'Trail submitted for quick review before appearing publicly.',
  };
};

module.exports = {
  createNewRoute,
};