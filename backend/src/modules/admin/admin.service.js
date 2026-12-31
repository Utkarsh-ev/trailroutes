const mongoose = require('mongoose');
const usersRepository = require('../users/users.repository');
const routesRepository = require('../routes/routes.repository');

const ALLOWED_CREATOR_REVIEW_STATUSES = ['verified', 'rejected'];

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const reviewCreatorApplication = async (targetUserId, status) => {
  if (!mongoose.Types.ObjectId.isValid(targetUserId)) {
    throw createHttpError(400, 'Invalid userId.');
  }

  const normalizedStatus = typeof status === 'string' ? status.trim() : '';
  if (!ALLOWED_CREATOR_REVIEW_STATUSES.includes(normalizedStatus)) {
    throw createHttpError(400, "status must be either 'verified' or 'rejected'.");
  }

  const user = await usersRepository.findById(targetUserId);
  if (!user) {
    throw createHttpError(404, 'User not found.');
  }

  if (user.creatorProfile?.status !== 'pending') {
    throw createHttpError(400, 'User does not have a pending creator application.');
  }

  const updated = await usersRepository.updateCreatorVerificationStatus(
    targetUserId,
    normalizedStatus
  );

  return {
    id: updated._id,
    name: updated.name,
    creatorProfile: {
      status: updated.creatorProfile.status,
      instagramHandle: updated.creatorProfile.instagramHandle,
      verificationCode: null,
    },
  };
};

const approveRoute = async (routeId) => {
  if (!mongoose.Types.ObjectId.isValid(routeId)) {
    throw createHttpError(400, 'Invalid routeId.');
  }

  const route = await routesRepository.findById(routeId);
  if (!route) {
    throw createHttpError(404, 'Route not found.');
  }

  if (route.approvalStatus === 'approved') {
    throw createHttpError(400, 'Route is already approved.');
  }

  const updated = await routesRepository.approveRouteById(routeId);

  return {
    id: updated._id,
    title: updated.title,
    slug: updated.slug,
    region: updated.region,
    approvalStatus: updated.approvalStatus,
    expiresAt: updated.expiresAt,
  };
};

module.exports = {
  reviewCreatorApplication,
  approveRoute,
};
