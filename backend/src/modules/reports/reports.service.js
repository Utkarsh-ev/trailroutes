const mongoose = require('mongoose');
const reportsRepository = require('./reports.repository');
const routesRepository = require('../routes/routes.repository');
const { uploadImageBuffer, deleteImage } = require('../../config/cloudinary');
const { MAX_FILES, verifyReportPhotosExif } = require('../../utils/exifHelper');

const ALLOWED_RIDE_TYPES = ['solo', 'group'];
const ALLOWED_TRAIL_STATUSES = ['clear', 'caution', 'blocked'];
const MAX_ROAD_CONDITIONS = 10;
const MAX_CO_RIDER_ATTACHMENTS = 5;
const WEBP_UPLOAD_OPTIONS = {
  folder: 'trailroutes/reports',
  format: 'webp',
  transformation: [
    { width: 1600, crop: 'limit' },
    { quality: 'auto', fetch_format: 'webp' },
  ],
};

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const parseRoadConditions = (rawConditions) => {
  if (rawConditions === undefined || rawConditions === null || rawConditions === '') {
    return [];
  }

  let parsed = rawConditions;
  if (typeof rawConditions === 'string') {
    const trimmed = rawConditions.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      try {
        parsed = JSON.parse(trimmed);
      } catch {
        throw createHttpError(400, 'roadConditions must be a valid array or comma-separated list.');
      }
    } else {
      parsed = trimmed.split(',');
    }
  }

  if (!Array.isArray(parsed)) {
    throw createHttpError(400, 'roadConditions must be an array of strings.');
  }

  const cleaned = [...new Set(parsed.map((item) => String(item).trim()).filter(Boolean))];
  if (cleaned.length > MAX_ROAD_CONDITIONS) {
    throw createHttpError(
      400,
      `roadConditions can contain at most ${MAX_ROAD_CONDITIONS} items.`
    );
  }
  return cleaned;
};

const cleanupCloudinaryUploads = async (publicIds) => {
  if (!publicIds.length) return;
  try {
    const outcomes = await Promise.allSettled(
      publicIds.map((publicId) => deleteImage(publicId))
    );
    outcomes.forEach((outcome, index) => {
      if (outcome.status === 'rejected') {
        console.error(
          `Cloudinary rollback failed for ${publicIds[index]}:`,
          outcome.reason?.message || outcome.reason
        );
      }
    });
  } catch (cleanupError) {
    // Never mask the original database or upload error
    console.error('Unexpected Cloudinary rollback error:', cleanupError.message);
  }
};

const formatAuthor = (author) => {
  if (!author || typeof author !== 'object' || !author.name) return author || null;
  return {
    id: author._id,
    name: author.name,
    isTrailScout: Boolean(author.isTrailScout),
    creatorStatus: author.creatorProfile?.status || 'none',
  };
};

const formatReport = (report) => ({
  id: report._id,
  routeId: report.routeId,
  author: formatAuthor(report.author),
  draftId: report.draftId,
  dateRidden: report.dateRidden,
  rideType: report.rideType,
  vehicleTaken: report.vehicleTaken,
  roadConditions: report.roadConditions || [],
  trailStatus: report.trailStatus,
  localTurnTip: report.localTurnTip || '',
  photos: (report.photos || []).map((photo) => ({
    url: photo.url,
    publicId: photo.publicId,
  })),
  capturedAt: report.capturedAt || null,
  verificationStatus: report.verificationStatus,
  helpfulCount: report.helpfulCount,
  flagCount: report.flagCount,
  coRiderCount: report.coRiderCount || 0,
  coRiderUserIds: report.coRiderUserIds || [],
  coRiders: (report.coRiders || []).map((entry) => ({
    userId: entry.userId,
    note: entry.note || '',
    photo: entry.photo?.url
      ? { url: entry.photo.url, publicId: entry.photo.publicId }
      : null,
  })),
  createdAt: report.createdAt,
});

const createReport = async (userId, payload = {}, files = []) => {
  const routeId = typeof payload.routeId === 'string' ? payload.routeId.trim() : '';
  if (!mongoose.Types.ObjectId.isValid(routeId)) {
    throw createHttpError(400, 'A valid routeId is required.');
  }

  const draftId = typeof payload.draftId === 'string' ? payload.draftId.trim() : '';
  if (!draftId || draftId.length > 100) {
    throw createHttpError(400, 'draftId is required (1–100 characters) for idempotency.');
  }

  const rawDateRidden = payload.dateRidden;
  const dateRidden = rawDateRidden ? new Date(rawDateRidden) : null;
  if (!dateRidden || Number.isNaN(dateRidden.getTime())) {
    throw createHttpError(400, 'dateRidden is required and must be a valid ISO date.');
  }

  const rideType =
    payload.rideType !== undefined && String(payload.rideType).trim() !== ''
      ? String(payload.rideType).trim()
      : 'solo';
  if (!ALLOWED_RIDE_TYPES.includes(rideType)) {
    throw createHttpError(400, `rideType must be one of: ${ALLOWED_RIDE_TYPES.join(', ')}.`);
  }

  const vehicleTaken =
    typeof payload.vehicleTaken === 'string' ? payload.vehicleTaken.trim() : '';
  if (!vehicleTaken || vehicleTaken.length > 80) {
    throw createHttpError(400, 'vehicleTaken is required and must be at most 80 characters.');
  }

  const roadConditions = parseRoadConditions(payload.roadConditions);

  const trailStatus =
    typeof payload.trailStatus === 'string' ? payload.trailStatus.trim() : '';
  if (!ALLOWED_TRAIL_STATUSES.includes(trailStatus)) {
    throw createHttpError(
      400,
      `trailStatus must be one of: ${ALLOWED_TRAIL_STATUSES.join(', ')}.`
    );
  }

  let localTurnTip = '';
  if (payload.localTurnTip !== undefined) {
    if (typeof payload.localTurnTip !== 'string') {
      throw createHttpError(400, 'localTurnTip must be a string.');
    }
    localTurnTip = payload.localTurnTip.trim();
    if (localTurnTip.length > 200) {
      throw createHttpError(400, 'localTurnTip must be at most 200 characters.');
    }
  }

  if (!Array.isArray(files) || files.length > MAX_FILES) {
    throw createHttpError(400, `You can upload at most ${MAX_FILES} photos per report.`);
  }

  // Step 1: Idempotency check BEFORE Cloudinary upload (saves bandwidth & quota)
  const existing = await reportsRepository.findByAuthorAndDraftId(userId, draftId);
  if (existing) {
    return { report: formatReport(existing), isDuplicateRetry: true };
  }

  // Step 2: Verify parent route exists and is approved
  const trail = await routesRepository.findById(routeId);
  if (!trail || trail.approvalStatus !== 'approved') {
    throw createHttpError(404, 'Approved route not found.');
  }

  // Step 3: Run RAM EXIF verification BEFORE uploading to Cloudinary (30-day cutoff, 12-day + 2 km)
  const { capturedAt, verificationStatus } = await verifyReportPhotosExif(files, trail);

  // Step 4: Upload image buffers to Cloudinary; track publicIds for compensating rollback
  const uploadedPhotos = [];
  const uploadedPublicIds = [];
  try {
    for (const file of files) {
      const uploaded = await uploadImageBuffer(file.buffer, WEBP_UPLOAD_OPTIONS);
      uploadedPublicIds.push(uploaded.publicId);
      uploadedPhotos.push({
        url: uploaded.url,
        publicId: uploaded.publicId,
      });
    }
  } catch (uploadError) {
    await cleanupCloudinaryUploads(uploadedPublicIds);
    throw uploadError;
  }

  // Step 5: Save report + atomically update parent Route; compensate on failure
  let savedReport = null;
  try {
    savedReport = await reportsRepository.createReport({
      routeId,
      author: userId, // Always derived from verified JWT (req.user.id)
      draftId,
      dateRidden,
      rideType,
      vehicleTaken,
      roadConditions,
      trailStatus,
      localTurnTip,
      photos: uploadedPhotos,
      capturedAt,
      verificationStatus,
    });

    await routesRepository.recordNewReportStats(routeId, {
      latestStatus: savedReport.trailStatus,
      lastReportDate: savedReport.dateRidden,
    });
  } catch (dbError) {
    let reportRolledBack = !savedReport?._id;
    if (savedReport?._id) {
      try {
        await reportsRepository.deleteById(savedReport._id);
        reportRolledBack = true;
      } catch (rollbackError) {
        // Keep Cloudinary photos intact if the saved report could not be deleted
        console.error(
          `MongoDB report rollback failed for ${savedReport._id}:`,
          rollbackError.message
        );
      }
    }

    if (reportRolledBack) {
      await cleanupCloudinaryUploads(uploadedPublicIds);
    }

    // Handle concurrent retry race hitting unique index { author: 1, draftId: 1 }
    if (dbError.code === 11000) {
      const winner = await reportsRepository.findByAuthorAndDraftId(userId, draftId);
      if (winner) {
        return { report: formatReport(winner), isDuplicateRetry: true };
      }
    }

    throw dbError;
  }

  await savedReport.populate('author', 'name isTrailScout creatorProfile.status');

  return { report: formatReport(savedReport), isDuplicateRetry: false };
};

const getReportsByRouteId = async (routeId, query = {}) => {
  if (!mongoose.Types.ObjectId.isValid(routeId)) {
    throw createHttpError(400, 'Invalid routeId.');
  }

  const trail = await routesRepository.findById(routeId);
  if (!trail || trail.approvalStatus !== 'approved') {
    throw createHttpError(404, 'Approved route not found.');
  }

  const parsedPage = query.page === undefined ? 1 : Number(query.page);
  const parsedLimit = query.limit === undefined ? 5 : Number(query.limit);

  if (!Number.isInteger(parsedPage) || parsedPage < 1) {
    throw createHttpError(400, 'Query parameter page must be a positive integer.');
  }
  if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > 20) {
    throw createHttpError(400, 'Query parameter limit must be an integer between 1 and 20.');
  }

  const { reports, total } = await reportsRepository.findPaginatedByRouteId(routeId, {
    page: parsedPage,
    limit: parsedLimit,
  });

  return {
    page: parsedPage,
    limit: parsedLimit,
    total,
    hasMore: parsedPage * parsedLimit < total,
    reports: reports.map(formatReport),
  };
};

const checkInCoRider = async (userId, reportId, payload = {}, file = null) => {
  if (!mongoose.Types.ObjectId.isValid(reportId)) {
    throw createHttpError(400, 'Invalid reportId.');
  }

  let note = '';
  if (payload?.note !== undefined) {
    if (typeof payload.note !== 'string') {
      throw createHttpError(400, 'note must be a string.');
    }
    note = payload.note.trim();
    if (note.length > 200) {
      throw createHttpError(400, 'note must be at most 200 characters.');
    }
  }

  const report = await reportsRepository.findById(reportId);
  if (!report) {
    throw createHttpError(404, 'Ride report not found.');
  }

  if (report.rideType !== 'group') {
    throw createHttpError(400, 'Co-rider check-ins are only allowed on group ride reports.');
  }

  if (report.author.toString() === userId.toString()) {
    throw createHttpError(403, 'You cannot check in as a co-rider on your own report.');
  }

  const alreadyCheckedIn = (report.coRiderUserIds || []).some(
    (id) => id.toString() === userId.toString()
  );
  if (alreadyCheckedIn) {
    throw createHttpError(409, 'You have already checked in on this ride report.');
  }

  const hasAttachmentInput = Boolean(note || file);
  const isAlreadyCapped = (report.coRiders?.length || 0) >= MAX_CO_RIDER_ATTACHMENTS;

  let uploadedPhoto = null;
  if (file && !isAlreadyCapped) {
    uploadedPhoto = await uploadImageBuffer(file.buffer, WEBP_UPLOAD_OPTIONS);
  }

  const attachment =
    hasAttachmentInput && !isAlreadyCapped
      ? {
          userId,
          note,
          ...(uploadedPhoto ? { photo: uploadedPhoto } : {}),
        }
      : null;

  let result;
  try {
    result = await reportsRepository.addCoRiderCheckIn(reportId, userId, attachment);
  } catch (dbError) {
    if (uploadedPhoto?.publicId) {
      await cleanupCloudinaryUploads([uploadedPhoto.publicId]);
    }
    throw dbError;
  }

  if (!result.report) {
    if (uploadedPhoto?.publicId) {
      await cleanupCloudinaryUploads([uploadedPhoto.publicId]);
    }
    throw createHttpError(409, 'You have already checked in on this ride report.');
  }

  // If a concurrent request filled the 5th slot during our upload, remove the unused asset
  if (uploadedPhoto?.publicId && !result.attachmentAdded) {
    await cleanupCloudinaryUploads([uploadedPhoto.publicId]);
  }

  const attachmentCapped = hasAttachmentInput && !result.attachmentAdded;
  return {
    coRiderCount: result.report.coRiderCount,
    attachmentCapped,
    report: formatReport(result.report),
  };
};

module.exports = {
  createReport,
  getReportsByRouteId,
  checkInCoRider,
};
