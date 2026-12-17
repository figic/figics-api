/**
 * Inserts a single figicsAdmin when none exists.
 * Reads MONGODB_URI plus SEED_ADMIN_* from .env.local, then .env.
 */
const { config } = require('dotenv');
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

config({ path: '.env.local' });
config({ path: '.env' });

const uri = process.env.MONGODB_URI;
const email = (process.env.SEED_ADMIN_EMAIL || 'admin@figics.com').trim().toLowerCase();
const name = (process.env.SEED_ADMIN_NAME || 'Figics Admin').trim();
const password = process.env.SEED_ADMIN_PASSWORD;

async function main() {
  if (!uri) {
    throw new Error('MONGODB_URI is missing');
  }
  if (!password || password.length < 8) {
    throw new Error('SEED_ADMIN_PASSWORD must be set and at least 8 characters');
  }

  await mongoose.connect(uri);
  const users = mongoose.connection.collection('users');
  const existingAdmin = await users.findOne(
    { platformRole: 'figicsAdmin' },
    { projection: { email: 1, name: 1 } },
  );
  if (existingAdmin) {
    console.log(`figicsAdmin already exists: ${existingAdmin.email}`);
    return;
  }

  const now = new Date();
  const passwordHash = await bcrypt.hash(password, 12);
  await users.updateOne(
    { email },
    {
      $set: {
        email,
        name,
        passwordHash,
        platformRole: 'figicsAdmin',
        updatedAt: now,
      },
      $setOnInsert: { createdAt: now },
    },
    { upsert: true },
  );
  console.log(`Seeded figicsAdmin ${email}`);
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect().catch(() => undefined);
  });
