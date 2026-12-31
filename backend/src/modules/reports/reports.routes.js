const express = require('express');
const reportsController = require('./reports.controller');
const { requireAuth } = require('../../middlewares/auth.middleware');
const { handlePhotoUpload } = require('../../utils/exifHelper');

const router = express.Router();

router.post('/', requireAuth, handlePhotoUpload, reportsController.createReport);

module.exports = router;
