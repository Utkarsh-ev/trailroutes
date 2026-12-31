const usersService = require('./users.service');

const getMe = async (req, res) => {
  try {
    const profile = await usersService.getMyProfile(req.user.id);
    return res.status(200).json({ user: profile });
  } catch (error) {
    const status = error.statusCode || 500;
    return res.status(status).json({ message: error.message || 'Server error fetching profile' });
  }
};

const updatePrivacy = async (req, res) => {
  try {
    const profile = await usersService.updateMyPrivacy(req.user.id, req.body);
    return res.status(200).json({ user: profile });
  } catch (error) {
    const status = error.statusCode || 500;
    return res.status(status).json({ message: error.message || 'Server error updating privacy' });
  }
};

const getProfileById = async (req, res) => {
  try {
    const viewerId = req.user ? req.user.id : null;
    const profile = await usersService.getPublicProfile(req.params.id, viewerId);
    return res.status(200).json({ user: profile });
  } catch (error) {
    const status = error.statusCode || 500;
    return res.status(status).json({ message: error.message || 'Server error fetching rider profile' });
  }
};

const searchUsers = async (req, res) => {
  try {
    const { q, region } = req.query;
    const users = await usersService.searchRiders({ q, region });
    return res.status(200).json({ count: users.length, users });
  } catch (error) {
    const status = error.statusCode || 500;
    return res.status(status).json({ message: error.message || 'Server error searching riders' });
  }
};

const applyCreator = async (req, res) => {
  try {
    const result = await usersService.applyForCreator(req.user.id, req.body);
    return res.status(200).json(result);
  } catch (error) {
    const status = error.statusCode || 500;
    return res.status(status).json({
      message: error.message || 'Server error submitting creator application',
    });
  }
};

module.exports = {
  getMe,
  updatePrivacy,
  getProfileById,
  searchUsers,
  applyCreator,
};