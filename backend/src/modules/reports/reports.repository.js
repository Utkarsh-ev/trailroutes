const mongoose = require('mongoose');
const Report = require('./report.model');

const AUTHOR_PUBLIC_FIELDS = 'name isTrailScout creatorProfile.status';

const findByAuthorAndDraftId = async (authorId, draftId) => {
  if (!mongoose.Types.ObjectId.isValid(authorId)) return null;
  return Report.findOne({ author: authorId, draftId }).populate(
    'author',
    AUTHOR_PUBLIC_FIELDS
  );
};

const createReport = async (reportData) => {
  await Report.init();
  return Report.create(reportData);
};

const deleteById = async (reportId) => {
  if (!mongoose.Types.ObjectId.isValid(reportId)) return null;
  return Report.findByIdAndDelete(reportId);
};

const findPaginatedByRouteId = async (routeId, { page = 1, limit = 5 } = {}) => {
  if (!mongoose.Types.ObjectId.isValid(routeId)) {
    return { reports: [], total: 0 };
  }

  const skip = (page - 1) * limit;
  const [reports, total] = await Promise.all([
    Report.find({ routeId })
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .populate('author', AUTHOR_PUBLIC_FIELDS),
    Report.countDocuments({ routeId }),
  ]);

  return { reports, total };
};

const findById = async (reportId) => {
  if (!mongoose.Types.ObjectId.isValid(reportId)) return null;
  return Report.findById(reportId);
};

const incrementHelpfulCount = async (reportId) => {
  if (!mongoose.Types.ObjectId.isValid(reportId)) return null;
  return Report.findByIdAndUpdate(
    reportId,
    { $inc: { helpfulCount: 1 } },
    { new: true }
  );
};

const incrementFlagCount = async (reportId) => {
  if (!mongoose.Types.ObjectId.isValid(reportId)) return null;
  return Report.findByIdAndUpdate(
    reportId,
    { $inc: { flagCount: 1 } },
    { new: true }
  );
};

module.exports = {
  findByAuthorAndDraftId,
  findById,
  createReport,
  deleteById,
  incrementHelpfulCount,
  incrementFlagCount,
  findPaginatedByRouteId,
};
