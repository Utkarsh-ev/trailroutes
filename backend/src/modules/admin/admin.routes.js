const express = require('express');
const adminController = require('./admin.controller');
const { requireAuth } = require('../../middlewares/auth.middleware');
const { requireAdmin } = require('../../middlewares/admin.middleware');

const router = express.Router();

// Protect every admin endpoint with JWT verification + role check
router.use(requireAuth, requireAdmin);

router.patch('/creators/:userId', adminController.reviewCreator);
router.patch('/routes/:routeId/approve', adminController.approveRoute);

module.exports = router;
