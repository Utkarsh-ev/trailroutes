const routesService = require('./routes.service');

const createRoute = async (req, res) => {
  try {
    const route = await routesService.createRoute(req.user.id, req.body);
    const message =
      route.approvalStatus === 'approved'
        ? 'Route created and published.'
        : 'Route submitted and is pending approval.';

    return res.status(201).json({ message, route });
  } catch (error) {
    if (error.statusCode === 409 && error.existingRoute) {
      return res.status(409).json({
        message: error.message,
        existingRoute: error.existingRoute,
      });
    }
    if (error.code === 11000) {
      return res.status(409).json({
        message: 'A route with this slug already exists. Please try again.',
      });
    }
    if (error.name === 'ValidationError') {
      return res.status(400).json({ message: error.message });
    }
    const status = error.statusCode || 500;
    return res.status(status).json({
      message: error.message || 'Server error creating route',
    });
  }
};

const getRoutes = async (req, res) => {
  try {
    const routes = await routesService.listApprovedRoutes(req.query);
    return res.status(200).json({ count: routes.length, routes });
  } catch (error) {
    const status = error.statusCode || 500;
    return res.status(status).json({
      message: error.message || 'Server error fetching routes',
    });
  }
};

const getRouteBySlug = async (req, res) => {
  try {
    const route = await routesService.getApprovedRouteBySlug(req.params.slug);
    return res.status(200).json({ route });
  } catch (error) {
    const status = error.statusCode || 500;
    return res.status(status).json({
      message: error.message || 'Server error fetching route details',
    });
  }
};

module.exports = {
  createRoute,
  getRoutes,
  getRouteBySlug,
};
