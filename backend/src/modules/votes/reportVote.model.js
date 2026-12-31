const mongoose = require('mongoose');

const reportVoteSchema = new mongoose.Schema(
  {
    reportId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Report',
      required: [true, 'reportId is required'],
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'userId is required'],
    },
    voteType: {
      type: String,
      enum: ['helpful', 'flag'],
      required: [true, 'voteType is required'],
    },
  },
  {
    timestamps: true,
    collection: 'report_votes',
  }
);

// Guarantees each user can vote at most once per ride report at the DB level
reportVoteSchema.index({ reportId: 1, userId: 1 }, { unique: true });

module.exports = mongoose.model('ReportVote', reportVoteSchema);
