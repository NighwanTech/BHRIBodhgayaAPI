const multer = require('multer');
const multerS3 = require('multer-s3');
const path = require('path');
const fs = require('fs');
const { DeleteObjectCommand } = require('@aws-sdk/client-s3');
const { s3Client, bucket, region, endpoint, isS3Configured } = require('../config/s3');

/**
 * Sanitize filename to prevent special characters and collisions
 */
function sanitizeFilename(originalName) {
  const ext = path.extname(originalName).toLowerCase();
  const base = path.basename(originalName, ext)
    .replace(/\s+/g, '-')
    .replace(/[^a-zA-Z0-9._-]/g, '');
  return `${Date.now()}-${base}${ext}`;
}

/**
 * Construct public S3 URL for a given S3 key
 */
function buildS3Url(key) {
  if (endpoint) {
    const base = endpoint.replace(/\/$/, '');
    return `${base}/${bucket}/${key}`;
  }
  return `https://${bucket}.s3.${region}.amazonaws.com/${key}`;
}

/**
 * Get Multer storage engine — automatically uses S3 if configured, else local disk
 * @param {string} folder - Subdirectory name in uploads (e.g. 'doctors', 'notices')
 * @param {string} prefix - Optional filename prefix (e.g. 'doctor', 'faculty')
 */
function getStorage(folder, prefix = '') {
  if (isS3Configured && s3Client) {
    return multerS3({
      s3: s3Client,
      bucket: bucket,
      contentType: multerS3.AUTO_CONTENT_TYPE,
      key: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        const base = path.basename(file.originalname, ext)
          .replace(/\s+/g, '-')
          .replace(/[^a-zA-Z0-9._-]/g, '');
        const pfx = prefix ? `${prefix}-` : '';
        const filename = `${pfx}${Date.now()}-${base}${ext}`;
        file.filename = filename; // Ensure filename is available on req.file
        const key = `uploads/${folder}/${filename}`;
        cb(null, key);
      },
    });
  }

  // Fallback to local disk storage
  const uploadDir = path.join(__dirname, '..', 'uploads', folder);
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }

  return multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDir),
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const base = path.basename(file.originalname, ext)
        .replace(/\s+/g, '-')
        .replace(/[^a-zA-Z0-9._-]/g, '');
      const pfx = prefix ? `${prefix}-` : '';
      const filename = `${pfx}${Date.now()}-${base}${ext}`;
      cb(null, filename);
    },
  });
}

/**
 * Helper to get the public URL from a file object
 * Returns S3 URL if uploaded to S3, or relative /uploads/ path if local
 */
function getFileUrl(file, folder) {
  if (!file) return null;
  if (file.location) return file.location;
  if (file.key) return buildS3Url(file.key);
  if (file.filename) return `/uploads/${folder}/${file.filename}`;
  return null;
}

/**
 * Smart delete helper: Deletes from S3 if external URL, or local disk if legacy /uploads/ path
 * @param {string} fileUrlOrPath - Full URL or relative /uploads/... path
 */
async function deleteFromStorage(fileUrlOrPath) {
  if (!fileUrlOrPath) return;

  try {
    if (fileUrlOrPath.startsWith('http://') || fileUrlOrPath.startsWith('https://')) {
      if (isS3Configured && s3Client) {
        const parsed = new URL(fileUrlOrPath);
        let key = parsed.pathname.replace(/^\//, '');
        // If path starts with bucket name (path-style URLs e.g. /my-bucket/uploads/...)
        if (bucket && key.startsWith(bucket + '/')) {
          key = key.replace(bucket + '/', '');
        }
        await s3Client.send(
          new DeleteObjectCommand({
            Bucket: bucket,
            Key: key,
          })
        );
        console.log(`[Storage] Deleted S3 object: s3://${bucket}/${key}`);
      }
    } else if (fileUrlOrPath.startsWith('/uploads/') || fileUrlOrPath.startsWith('uploads/')) {
      const relativePath = fileUrlOrPath.replace(/^\//, '');
      const absolutePath = path.join(__dirname, '..', relativePath);
      if (fs.existsSync(absolutePath)) {
        fs.unlinkSync(absolutePath);
        console.log(`[Storage] Deleted local file: ${absolutePath}`);
      }
    }
  } catch (err) {
    console.warn(`[Storage] Could not delete ${fileUrlOrPath}:`, err.message);
  }
}

module.exports = {
  getStorage,
  getFileUrl,
  deleteFromStorage,
  buildS3Url,
  isS3Configured,
};
