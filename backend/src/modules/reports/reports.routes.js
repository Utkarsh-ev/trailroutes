const express = require('express');
const reportsController = require('./reports.controller');
const votesController = require('../votes/votes.controller');
const { requireAuth } = require('../../middlewares/auth.middleware');
const { handlePhotoUpload, handleSinglePhotoUpload } = require('../../utils/exifHelper');

const router = express.Router();

router.post('/', requireAuth, handlePhotoUpload, reportsController.createReport);
router.post('/:reportId/vote', requireAuth, votesController.castVote);
router.post(
  '/:reportId/co-riders',
  requireAuth,
  handleSinglePhotoUpload,
  reportsController.checkInCoRider
);

module.exports = router;
