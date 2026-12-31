const multer = require('multer');
const exifr = require('exifr');

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB per file
const MAX_FILES = 3;

const STALE_CUTOFF_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const VERIFIED_MAX_AGE_MS = 12 * 24 * 60 * 60 * 1000; // 12 days
const MAX_FUTURE_CLOCK_SKEW_MS = 60 * 60 * 1000; // 1 hour clock drift
const VERIFIED_MAX_DISTANCE_METERS = 2000; // ~2 km around trail startPoint / path vertices

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: MAX_FILES,
  },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      const error = new Error(
        `Unsupported file type '${file.mimetype}'. Allowed types: JPEG, PNG, WebP.`
      );
      error.statusCode = 400;
      return cb(error, false);
    }
    return cb(null, true);
  },
});

const formatMulterError = (err, res, fieldHint = "using field 'photos'") => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ message: 'Each photo must be 5 MB or smaller.' });
    }
    if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
      return res.status(400).json({
        message: `Invalid file count or field name (${fieldHint}).`,
      });
    }
    return res.status(400).json({ message: err.message });
  }

  return res
    .status(err.statusCode || 400)
    .json({ message: err.message || 'Invalid file upload.' });
};

const handlePhotoUpload = (req, res, next) => {
  upload.array('photos', MAX_FILES)(req, res, (err) => {
    if (!err) return next();
    return formatMulterError(err, res, `max ${MAX_FILES} files using field 'photos'`);
  });
};

const handleSinglePhotoUpload = (req, res, next) => {
  upload.single('photo')(req, res, (err) => {
    if (!err) return next();
    return formatMulterError(err, res, "single file using field 'photo'");
  });
};

const toRadians = (degrees) => (degrees * Math.PI) / 180;

// Haversine great-circle distance in meters between two [lng, lat] pairs
const distanceInMeters = ([lng1, lat1], [lng2, lat2]) => {
  const earthRadiusMeters = 6371000;
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return earthRadiusMeters * c;
};

const isValidLngLat = (lng, lat) => {
  return (
    typeof lng === 'number' &&
    typeof lat === 'number' &&
    Number.isFinite(lng) &&
    Number.isFinite(lat) &&
    lng >= -180 &&
    lng <= 180 &&
    lat >= -90 &&
    lat <= 90
  );
};

const getMinDistanceToTrail = (photoCoords, trail) => {
  const points = [];
  if (Array.isArray(trail.startPoint?.coordinates) && trail.startPoint.coordinates.length === 2) {
    points.push(trail.startPoint.coordinates);
  }
  if (Array.isArray(trail.path?.coordinates)) {
    for (const pt of trail.path.coordinates) {
      if (Array.isArray(pt) && pt.length === 2) {
        points.push(pt);
      }
    }
  }
  if (points.length === 0) return Infinity;

  let minDistance = Infinity;
  for (const trailPt of points) {
    const d = distanceInMeters(photoCoords, trailPt);
    if (d < minDistance) minDistance = d;
  }
  return minDistance;
};

const parseExifDate = (value) => {
  if (!value) return null;
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value;
  }
  if (typeof value === 'string') {
    const normalized = value.replace(/^(\d{4}):(\d{2}):(\d{2})/, '$1-$2-$3');
    const parsed = new Date(normalized);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return null;
};

/**
 * Inspect every uploaded image buffer in RAM BEFORE Cloudinary upload:
 * - Any photo with DateTimeOriginal older than 30 days -> throws 400.
 * - At least one photo with DateTimeOriginal within 12 days AND GPS within ~2 km -> 'verified'.
 * - Stripped/missing EXIF (e.g. WhatsApp/gallery) -> allowed as 'unverified' with capturedAt: null.
 */
const verifyReportPhotosExif = async (files = [], trail) => {
  let verified = false;
  let capturedAt = null;
  let verifiedCapturedAt = null;
  const nowMs = Date.now();

  for (const file of files) {
    let exifData = null;
    try {
      exifData = await exifr.parse(file.buffer, {
        tiff: true,
        exif: true,
        gps: true,
      });
    } catch {
      // Corrupt or stripped EXIF metadata is treated as missing (unverified)
      exifData = null;
    }

    if (!exifData) continue;

    const photoDate = parseExifDate(exifData.DateTimeOriginal);
    if (photoDate) {
      const ageMs = nowMs - photoDate.getTime();
      if (ageMs > STALE_CUTOFF_MS) {
        const error = new Error(
          'Photo was taken more than 30 days ago. Please upload terrain photos taken within 30 days of your ride.'
        );
        error.statusCode = 400;
        throw error;
      }

      if (!capturedAt) {
        capturedAt = photoDate;
      }

      const isWithin12Days = ageMs >= -MAX_FUTURE_CLOCK_SKEW_MS && ageMs <= VERIFIED_MAX_AGE_MS;
      const lng = exifData.longitude;
      const lat = exifData.latitude;
      const hasValidGps = isValidLngLat(lng, lat);

      if (isWithin12Days && hasValidGps) {
        const minDistance = getMinDistanceToTrail([lng, lat], trail);
        if (minDistance <= VERIFIED_MAX_DISTANCE_METERS) {
          verified = true;
          if (!verifiedCapturedAt) {
            verifiedCapturedAt = photoDate;
          }
        }
      }
    }
  }

  return {
    capturedAt: verifiedCapturedAt || capturedAt || null,
    verificationStatus: verified ? 'verified' : 'unverified',
  };
};

module.exports = {
  ALLOWED_MIME_TYPES,
  MAX_FILE_SIZE_BYTES,
  MAX_FILES,
  handlePhotoUpload,
  handleSinglePhotoUpload,
  distanceInMeters,
  verifyReportPhotosExif,
};
