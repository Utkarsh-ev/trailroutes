const express = require('express');
const routesController = require('./routes.controller');
const { requireAuth } = require('../../middlewares/auth.middleware');

const router = express.Router();

router.post('/', requireAuth, routesController.createRoute);
router.get('/', routesController.getRoutes);
router.get('/:slug', routesController.getRouteBySlug);

module.exports = router;
