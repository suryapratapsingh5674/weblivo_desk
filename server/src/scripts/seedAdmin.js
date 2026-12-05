import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { connectDB, disconnectDB } from '../config/db.js';
import { User } from '../models/User.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

async function seedAdmin() {
  const mongodbUri = process.env.MONGODB_URI?.trim();
  const name = process.env.ADMIN_NAME?.trim() || 'Agency Owner';
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const agencyName = process.env.AGENCY_NAME?.trim() || 'Weblivo Studio';

  if (!mongodbUri) {
    console.error('Error: MONGODB_URI is required in server/.env');
    process.exit(1);
  }

  if (!email || !password) {
    console.error('Error: ADMIN_EMAIL and ADMIN_PASSWORD must be set in server/.env');
    process.exit(1);
  }

  if (password.length < 8) {
    console.error('Error: ADMIN_PASSWORD must be at least 8 characters');
    process.exit(1);
  }

  await connectDB(mongodbUri);

  try {
    const existing = await User.findOne({ email });
    if (existing) {
      console.log(`Admin account already exists for ${email}. No changes made.`);
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);
    await User.create({
      name,
      email,
      passwordHash,
      role: 'admin',
      agencyName,
      currency: 'INR',
    });

    console.log(`Initial admin account created for ${email} (${agencyName}).`);
  } finally {
    await disconnectDB();
  }
}

seedAdmin().catch((err) => {
  console.error('Failed to seed admin user:', err.message);
  process.exit(1);
});
