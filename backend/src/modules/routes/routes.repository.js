const Route = require('./route.model');

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const MAP_PIN_PROJECTION =
  'title slug region distanceKm difficulty suitableVehicles startPoint latestStatus lastReportDate reportCount';

const findDuplicateWithinMeters = async (coordinates, maxDistanceMeters = 1000) => {
  // Guarantees the 2dsphere index exists before the first $near query runs
  await Route.init();

  return Route.findOne({
    approvalStatus: { $ne: 'rejected' },
    startPoint: {
      $near: {
        $geometry: {
          type: 'Point',
          coordinates, // [longitude, latitude]
        },
        $maxDistance: maxDistanceMeters,
      },
    },
  }).select('title slug region approvalStatus startPoint');
};

const findBySlug = async (slug) => {
  return Route.findOne({ slug }).select('_id slug');
};

const findApprovedRoutes = async ({
  coordinates = null,
  maxDistanceMeters = 30000,
  region = '',
  difficulty = '',
  vehicle = '',
  limit = 50,
} = {}) => {
  const filter = {
    approvalStatus: 'approved',
  };

  if (region) {
    filter.region = new RegExp(escapeRegex(region), 'i');
  }

  if (difficulty) {
    filter.difficulty = difficulty;
  }

  if (vehicle) {
    filter.suitableVehicles =
      vehicle === 'any_motorcycle' ? 'any_motorcycle' : { $in: [vehicle, 'any_motorcycle'] };
  }

  if (coordinates) {
    await Route.init();
    filter.startPoint = {
      $near: {
        $geometry: {
          type: 'Point',
          coordinates, // Strictly [longitude, latitude]
        },
        $maxDistance: maxDistanceMeters,
      },
    };
  }

  const query = Route.find(filter).select(MAP_PIN_PROJECTION).limit(limit);

  // $near automatically sorts nearest-first; only apply default sort when no geo filter is active
  if (!coordinates) {
    query.sort({ lastReportDate: -1, createdAt: -1 });
  }

  return query;
};

const findApprovedBySlug = async (slug) => {
  return Route.findOne({ slug, approvalStatus: 'approved' }).populate(
    'createdBy',
    'name trustScore isTrailScout creatorProfile.status'
  );
};

const createRoute = async (routeData) => {
  return Route.create(routeData);
};

module.exports = {
  findDuplicateWithinMeters,
  findBySlug,
  findApprovedRoutes,
  findApprovedBySlug,
  createRoute,
};