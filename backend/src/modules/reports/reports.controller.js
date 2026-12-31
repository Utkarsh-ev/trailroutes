const reportsService = require('./reports.service');

const createReport = async (req, res) => {
  try {
    const { report, isDuplicateRetry } = await reportsService.createReport(
      req.user.id,
      req.body,
      req.files || []
    );

    if (isDuplicateRetry) {
      return res.status(200).json({
        message: 'Duplicate retry detected. Returning existing ride report.',
        duplicateRetry: true,
        report,
      });
    }

    return res.status(201).json({
      message: 'Ride report submitted successfully.',
      duplicateRetry: false,
      report,
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ message: error.message });
    }
    const status = error.statusCode || 500;
    return res.status(status).json({
      message: error.message || 'Server error creating ride report',
    });
  }
};

const getReportsByRoute = async (req, res) => {
  try {
    const result = await reportsService.getReportsByRouteId(req.params.routeId, req.query);
    return res.status(200).json(result);
  } catch (error) {
    const status = error.statusCode || 500;
    return res.status(status).json({
      message: error.message || 'Server error fetching ride reports',
    });
  }
};

module.exports = {
  createReport,
  getReportsByRoute,
};
