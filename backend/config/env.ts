import crypto from 'node:crypto';
import dotenv from 'dotenv';

dotenv.config();

// Ephemeral fallback JWT secret per server run if JWT_SECRET is not configured in env
const runtimeFallbackSecret = crypto.randomBytes(32).toString('hex');

export const env = {
  port: Number(process.env.PORT || 3000),
  nodeEnv: process.env.NODE_ENV || 'development',
  mongodbUri: (process.env.MONGODB_URI || '').trim(),
  jwtSecret: (process.env.JWT_SECRET || '').trim() || runtimeFallbackSecret,
  clientUrl: (process.env.CLIENT_URL || process.env.APP_URL || 'http://localhost:3000').trim(),
  emailHost: (process.env.EMAIL_HOST || '').trim(),
  emailPort: Number(process.env.EMAIL_PORT || 587),
  emailUser: (process.env.EMAIL_USER || '').trim(),
  emailPass: (process.env.EMAIL_PASS || '').trim(),
  adminEmail: (process.env.ADMIN_EMAIL || 'admin@fornacepizza.com').trim(),
  razorpayKeyId: (process.env.RAZORPAY_KEY_ID || process.env.VITE_RAZORPAY_KEY_ID || '').trim(),
  razorpayKeySecret: (process.env.RAZORPAY_KEY_SECRET || '').trim(),
  seedAdminEmail: (process.env.SEED_ADMIN_EMAIL || 'admin@fornacepizza.com').trim(),
  seedAdminPassword: (process.env.SEED_ADMIN_PASSWORD || '').trim(),
};

export function hasRealRazorpayKeys(): boolean {
  return Boolean(
    env.razorpayKeyId &&
      env.razorpayKeySecret &&
      env.razorpayKeyId.startsWith('rzp_')
  );
}
