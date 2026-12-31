const votesService = require('./votes.service');

const castVote = async (req, res) => {
  try {
    const result = await votesService.castVote(
      req.user.id,
      req.params.reportId,
      req.body?.voteType
    );
    return res.status(201).json({
      message: `Vote recorded (${result.voteType}).`,
      ...result,
    });
  } catch (error) {
    const status = error.statusCode || 500;
    return res.status(status).json({
      message: error.message || 'Server error recording vote',
    });
  }
};

module.exports = {
  castVote,
};
