/**
 * Quick Connection Test for S3 / MinIO Object Storage
 * Run: node scripts/testS3Connection.js
 * (Does NOT expose or print any secret keys)
 */

const { PutObjectCommand, DeleteObjectCommand, ListObjectsV2Command } = require('@aws-sdk/client-s3');
const { s3Client, bucket, endpoint, isS3Configured } = require('../config/s3');

async function runTest() {
  console.log('\n==================================================');
  console.log('       S3 / MinIO Storage Connection Test');
  console.log('==================================================\n');

  if (!isS3Configured || !s3Client) {
    console.log('❌ Status: S3 credentials are NOT configured in .env');
    console.log('👉 Please add S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY, S3_SECRET_KEY in .env\n');
    return;
  }

  console.log(`Endpoint : ${endpoint || 'AWS S3 standard'}`);
  console.log(`Bucket   : ${bucket}`);
  console.log('Connecting...\n');

  try {
    // 1. Test Read / List Access
    await s3Client.send(
      new ListObjectsV2Command({
        Bucket: bucket,
        MaxKeys: 1,
      })
    );
    console.log('✅ Step 1: Read/List permission - SUCCESSFUL');

    // 2. Test Write / Upload Access
    const testKey = `test-connection-${Date.now()}.txt`;
    await s3Client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: testKey,
        Body: Buffer.from('BHRI S3 Connection Test OK'),
        ContentType: 'text/plain',
      })
    );
    console.log('✅ Step 2: Upload (Write) permission - SUCCESSFUL');

    // 3. Test Delete Access
    await s3Client.send(
      new DeleteObjectCommand({
        Bucket: bucket,
        Key: testKey,
      })
    );
    console.log('✅ Step 3: Delete permission - SUCCESSFUL');

    console.log('\n🎉 ALL TESTS PASSED! Aapka S3 / MinIO bucket 100% ready hai!\n');
  } catch (err) {
    console.error('\n❌ Connection Error:');
    console.error(`Message: ${err.message}`);
    if (err.name === 'InvalidAccessKeyId') {
      console.error('👉 Hint: Access Key ya Secret Key galat hai, check karein.');
    } else if (err.name === 'NoSuchBucket') {
      console.error(`👉 Hint: "${bucket}" naam ka bucket server par exist nahi karta.`);
    }
    console.log('');
  }
}

runTest();
