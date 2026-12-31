const adminService = require('./admin.service');

const reviewCreator = async (req, res) => {
  try {
    const user = await adminService.reviewCreatorApplication(
      req.params.userId,
      req.body?.status
    );
    return res.status(200).json({
      message: `Creator application marked as ${user.creatorProfile.status}.`,
      user,
    });
  } catch (error) {
    const status = error.statusCode || 500;
    return res.status(status).json({
      message: error.message || 'Server error reviewing creator application',
    });
  }
};

const approveRoute = async (req, res) => {
  try {
    const route = await adminService.approveRoute(req.params.routeId);
    return res.status(200).json({
      message: 'Route approved and published live.',
      route,
    });
  } catch (error) {
    const status = error.statusCode || 500;
    return res.status(status).json({
      message: error.message || 'Server error approving route',
    });
  }
};

module.exports = {
  reviewCreator,
  approveRoute,
};
