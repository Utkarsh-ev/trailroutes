const mongoose = require('mongoose');
const votesRepository = require('./votes.repository');
const reportsRepository = require('../reports/reports.repository');
const usersRepository = require('../users/users.repository');

const ALLOWED_VOTE_TYPES = ['helpful', 'flag'];
const HELPFUL_TRUST_POINTS = 5;

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const castVote = async (userId, reportId, voteType) => {
  if (!mongoose.Types.ObjectId.isValid(reportId)) {
    throw createHttpError(400, 'Invalid reportId.');
  }

  const normalizedVote = typeof voteType === 'string' ? voteType.trim() : '';
  if (!ALLOWED_VOTE_TYPES.includes(normalizedVote)) {
    throw createHttpError(400, "voteType must be either 'helpful' or 'flag'.");
  }

  const report = await reportsRepository.findById(reportId);
  if (!report) {
    throw createHttpError(404, 'Ride report not found.');
  }

  if (report.author.toString() === userId.toString()) {
    throw createHttpError(403, 'You cannot vote on your own ride report.');
  }

  // Insert vote first so unique compound index { reportId, userId } blocks duplicates atomically
  let createdVote;
  try {
    createdVote = await votesRepository.createVote({
      reportId,
      userId,
      voteType: normalizedVote,
    });
  } catch (error) {
    if (error.code === 11000) {
      throw createHttpError(409, 'You have already voted on this ride report.');
    }
    throw error;
  }

  if (normalizedVote === 'helpful') {
    const updatedReport = await reportsRepository.incrementHelpfulCount(reportId);
    const updatedAuthor = await usersRepository.incrementTrustScoreAndCheckScout(
      report.author,
      HELPFUL_TRUST_POINTS
    );

    return {
      voteId: createdVote._id,
      reportId,
      voteType: normalizedVote,
      helpfulCount: updatedReport ? updatedReport.helpfulCount : report.helpfulCount + 1,
      flagCount: updatedReport ? updatedReport.flagCount : report.flagCount,
      authorTrustScore: updatedAuthor ? updatedAuthor.trustScore : null,
      authorIsTrailScout: updatedAuthor ? Boolean(updatedAuthor.isTrailScout) : null,
    };
  }

  const updatedReport = await reportsRepository.incrementFlagCount(reportId);
  return {
    voteId: createdVote._id,
    reportId,
    voteType: normalizedVote,
    helpfulCount: updatedReport ? updatedReport.helpfulCount : report.helpfulCount,
    flagCount: updatedReport ? updatedReport.flagCount : report.flagCount + 1,
  };
};

module.exports = {
  castVote,
};
