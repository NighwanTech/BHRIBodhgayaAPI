const { S3Client } = require('@aws-sdk/client-s3');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

// Support both S3_* (MinIO / custom) and AWS_* variable naming
const endpoint = process.env.S3_ENDPOINT || process.env.AWS_ENDPOINT || null;
const region = process.env.S3_REGION || process.env.AWS_REGION || 'us-east-1';
const bucket = process.env.S3_BUCKET || process.env.AWS_BUCKET_NAME || process.env.AWS_BUCKET;
const accessKeyId = process.env.S3_ACCESS_KEY || process.env.AWS_ACCESS_KEY_ID;
const secretAccessKey = process.env.S3_SECRET_KEY || process.env.AWS_SECRET_ACCESS_KEY;

const isS3Configured = Boolean(
  bucket &&
  accessKeyId &&
  secretAccessKey &&
  !accessKeyId.includes('your_') &&
  !secretAccessKey.includes('your_')
);

let s3Client = null;
if (isS3Configured) {
  const clientConfig = {
    region,
    credentials: {
      accessKeyId: accessKeyId.trim(),
      secretAccessKey: secretAccessKey.trim(),
    },
  };

  if (endpoint) {
    clientConfig.endpoint = endpoint.trim();
    // MinIO and custom S3-compatible providers require path-style routing
    clientConfig.forcePathStyle = true;
  }

  s3Client = new S3Client(clientConfig);
  console.log(`[S3/MinIO] Client initialized for bucket: "${bucket}" at endpoint: "${endpoint || 'AWS S3'}"`);
} else {
  console.log('[S3/MinIO] Credentials not configured. Falling back to local disk storage.');
}

module.exports = {
  s3Client,
  bucket,
  region,
  endpoint,
  isS3Configured,
};
