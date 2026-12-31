const express = require('express');
const groupsController = require('./groups.controller');
const { requireAuth } = require('../../middlewares/auth.middleware');

const router = express.Router();

router.post('/', requireAuth, groupsController.createGroup);
router.get('/', groupsController.getGroups);

module.exports = router;
