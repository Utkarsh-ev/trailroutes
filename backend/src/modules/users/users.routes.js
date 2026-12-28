const express = require('express');
const usersController = require('./users.controller');
const { requireAuth, optionalAuth } = require('../../middlewares/auth.middleware');

const router = express.Router();

router.get('/me', requireAuth, usersController.getMe);
router.patch('/me/privacy', requireAuth, usersController.updatePrivacy);
router.get('/search', usersController.searchUsers);
router.get('/:id', optionalAuth, usersController.getProfileById);

module.exports = router;