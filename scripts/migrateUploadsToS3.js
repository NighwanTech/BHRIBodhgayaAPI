/**
 * Migration Script: Upload all local uploads/ files to S3 Object Storage
 * Usage:
 *   node scripts/migrateUploadsToS3.js            # Runs upload to S3
 *   node scripts/migrateUploadsToS3.js --dry-run  # Lists files without uploading
 */

const fs = require('fs');
const path = require('path');
const { PutObjectCommand, HeadObjectCommand } = require('@aws-sdk/client-s3');
const { s3Client, bucket, isS3Configured } = require('../config/s3');

const isDryRun = process.argv.includes('--dry-run');

const MIME_TYPES = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.pdf': 'application/pdf',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.xls': 'application/vnd.ms-excel',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.mp4': 'video/mp4',
};

function getMimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return MIME_TYPES[ext] || 'application/octet-stream';
}

function getAllFiles(dir, baseDir = dir) {
  let results = [];
  if (!fs.existsSync(dir)) return results;

  const list = fs.readdirSync(dir);
  for (const item of list) {
    if (item === '.gitkeep') continue;
    const fullPath = path.join(dir, item);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      results = results.concat(getAllFiles(fullPath, baseDir));
    } else if (stat.isFile()) {
      const relative = path.relative(baseDir, fullPath).replace(/\\/g, '/');
      results.push({ fullPath, relative, size: stat.size });
    }
  }
  return results;
}

async function fileExistsInS3(key) {
  try {
    await s3Client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    return true;
  } catch (err) {
    if (err.name === 'NotFound' || err.$metadata?.httpStatusCode === 404) {
      return false;
    }
    // Any permission error or network issue
    return false;
  }
}

async function run() {
  console.log('====================================================');
  console.log('   BHRI Bodhgaya - Local Uploads to S3 Migration');
  console.log('====================================================\n');

  if (isDryRun) {
    console.log('[MODE] DRY RUN ONLY — No files will be uploaded to S3.\n');
  }

  if (!isS3Configured && !isDryRun) {
    console.error('❌ Error: AWS S3 credentials are not configured in .env!');
    console.error('Please set AWS_REGION, AWS_BUCKET_NAME, AWS_ACCESS_KEY_ID, and AWS_SECRET_ACCESS_KEY in .env first.\n');
    process.exit(1);
  }

  const uploadsDir = path.join(__dirname, '..', 'uploads');
  const files = getAllFiles(uploadsDir);

  console.log(`Found ${files.length} files in local uploads/ directory.\n`);

  let uploaded = 0;
  let skipped = 0;
  let failed = 0;

  for (let i = 0; i < files.length; i++) {
    const { fullPath, relative, size } = files[i];
    const s3Key = `uploads/${relative}`;
    const mime = getMimeType(fullPath);
    const progress = `[${i + 1}/${files.length}]`;

    if (isDryRun) {
      console.log(`${progress} [DRY-RUN] Would upload ${relative} -> s3://${bucket || 'bucket'}/${s3Key} (${mime}, ${(size / 1024).toFixed(1)} KB)`);
      continue;
    }

    try {
      const alreadyExists = await fileExistsInS3(s3Key);
      if (alreadyExists) {
        console.log(`${progress} [SKIPPED] Already exists in S3: ${s3Key}`);
        skipped++;
        continue;
      }

      const fileBuffer = fs.readFileSync(fullPath);
      await s3Client.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: s3Key,
          Body: fileBuffer,
          ContentType: mime,
        })
      );

      console.log(`${progress} [SUCCESS] Uploaded ${relative} -> s3://${bucket}/${s3Key}`);
      uploaded++;
    } catch (err) {
      console.error(`${progress} [FAILED] Could not upload ${relative}: ${err.message}`);
      failed++;
    }
  }

  console.log('\n====================================================');
  console.log('                 Migration Summary');
  console.log('====================================================');
  console.log(`Total files processed: ${files.length}`);
  if (!isDryRun) {
    console.log(`Successfully uploaded: ${uploaded}`);
    console.log(`Skipped (already on S3): ${skipped}`);
    console.log(`Failed: ${failed}`);
  }
  console.log('====================================================\n');
}

run().catch((err) => {
  console.error('Fatal migration error:', err);
  process.exit(1);
});
