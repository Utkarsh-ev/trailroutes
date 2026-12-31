const mongoose = require('mongoose');
const ReportVote = require('./reportVote.model');

const createVote = async ({ reportId, userId, voteType }) => {
  await ReportVote.init();
  return ReportVote.create({ reportId, userId, voteType });
};

const deleteVoteById = async (voteId) => {
  if (!mongoose.Types.ObjectId.isValid(voteId)) return null;
  return ReportVote.findByIdAndDelete(voteId);
};

module.exports = {
  createVote,
  deleteVoteById,
};
