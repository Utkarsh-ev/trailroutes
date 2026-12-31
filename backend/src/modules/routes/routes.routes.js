const express = require('express');
const routesController = require('./routes.controller');
const reportsController = require('../reports/reports.controller');
const { requireAuth } = require('../../middlewares/auth.middleware');

const router = express.Router();

router.post('/', requireAuth, routesController.createRoute);
router.get('/', routesController.getRoutes);
// Static /mine and nested /:routeId routes MUST stay strictly above parameterized /:slug
router.get('/mine', requireAuth, routesController.getMyRoutes);
router.get('/:routeId/reports', reportsController.getReportsByRoute);
router.patch('/:routeId/resubmit', requireAuth, routesController.resubmitRoute);
router.post('/:routeId/viewpoints', requireAuth, routesController.addViewpoint);
router.get('/:slug', routesController.getRouteBySlug);

module.exports = router;
