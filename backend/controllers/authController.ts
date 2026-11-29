import { Request, Response } from 'express';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { User } from '../models/User';
import { EmailVerificationToken } from '../models/EmailVerificationToken';
import { PasswordResetToken } from '../models/PasswordResetToken';
import { env } from '../config/env';
import { validatePasswordStrength } from '../utils/pricing';
import { sendVerificationEmail, sendPasswordResetEmail } from '../services/emailService';
import { AuthenticatedRequest, AuthUser, extractAuthToken } from '../middleware/auth';

const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(100),
  email: z.string().trim().email('Please enter a valid email address.').toLowerCase(),
  phone: z
    .string()
    .trim()
    .regex(/^[+\d\s()-]{7,20}$/, 'Please enter a valid phone number.'),
  password: z.string(),
  confirmPassword: z.string(),
});

const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required.').toLowerCase(),
  password: z.string().min(1, 'Password is required.'),
});

const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address.').toLowerCase(),
});

const resetPasswordSchema = z.object({
  token: z.string().min(10, 'Invalid reset token.'),
  password: z.string(),
  confirmPassword: z.string(),
});

const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().regex(/^[+\d\s()-]{7,20}$/).optional(),
  address: z
    .object({
      street: z.string().trim().max(200).default(''),
      city: z.string().trim().max(80).default(''),
      postalCode: z.string().trim().max(20).default(''),
      instructions: z.string().trim().max(240).default(''),
    })
    .optional(),
});

export function signJwtToken(user: { _id: unknown; role: 'user' | 'admin'; email: string }): string {
  return jwt.sign(
    {
      userId: String(user._id),
      role: user.role,
      email: user.email,
    },
    env.jwtSecret,
    { expiresIn: '7d' }
  );
}

export function attachAuthCookie(req: Request, res: Response, token: string): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  res.cookie('fornace_token', token, {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? 'none' : 'lax',
    partitioned: isHttps ? true : undefined,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export function clearAuthCookie(req: Request, res: Response): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  res.clearCookie('fornace_token', {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? 'none' : 'lax',
    path: '/',
  });
}

export function serializeUser(user: {
  _id: unknown;
  fullName: string;
  email: string;
  phone: string;
  role: 'user' | 'admin';
  isVerified: boolean;
  address?: {
    street?: string;
    city?: string;
    postalCode?: string;
    instructions?: string;
  };
  createdAt?: Date;
}) {
  return {
    id: String(user._id),
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    role: user.role,
    isVerified: user.isVerified,
    address: user.address || { street: '', city: '', postalCode: '', instructions: '' },
    createdAt: user.createdAt,
  };
}

export async function register(req: Request, res: Response) {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration data.' });
  }

  const { fullName, email, phone, password, confirmPassword } = parsed.data;

  if (password !== confirmPassword) {
    return res.status(400).json({ error: 'Passwords do not match.' });
  }

  const strength = validatePasswordStrength(password);
  if (!strength.valid) {
    return res.status(400).json({ error: strength.message });
  }

  const existing = await User.findOne({ email }).lean();
  if (existing) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const passwordHash = await bcrypt.hash(password, 12);

  // Force role: 'user' unconditionally on public registration
  const user = await User.create({
    fullName,
    email,
    phone,
    passwordHash,
    role: 'user',
    isVerified: false,
  });

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

  await EmailVerificationToken.create({
    userId: user._id,
    tokenHash,
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
  });

  const verifyUrl = `${env.clientUrl}/verify-email/${rawToken}`;
  await sendVerificationEmail(user.email, user.fullName, verifyUrl);

  const token = signJwtToken(user);
  attachAuthCookie(req, res, token);

  return res.status(201).json({
    message: 'Account created! A verification link has been sent to your email.',
    accessToken: token,
    user: serializeUser(user),
  });
}

export async function verifyEmail(req: Request, res: Response) {
  const rawToken = String(req.params.token || '').trim();
  if (!rawToken || rawToken.length < 16) {
    return res.status(400).json({ error: 'Invalid verification token.' });
  }

  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  const record = await EmailVerificationToken.findOne({
    tokenHash,
    usedAt: { $exists: false },
    expiresAt: { $gt: new Date() },
  });

  if (!record) {
    return res.status(400).json({ error: 'Verification link is invalid or has expired.' });
  }

  await User.updateOne({ _id: record.userId }, { $set: { isVerified: true } });
  record.usedAt = new Date();
  await record.save();

  return res.json({ message: 'Email verified successfully. You are all set!' });
}

export async function login(req: Request, res: Response) {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid credentials.' });
  }

  const { email, password } = parsed.data;
  const user = await User.findOne({ email }).select('+passwordHash');

  if (!user || user.role !== 'user') {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const token = signJwtToken(user);
  attachAuthCookie(req, res, token);

  return res.json({
    accessToken: token,
    user: serializeUser(user),
  });
}

export async function forgotPassword(req: Request, res: Response) {
  const parsed = forgotPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Valid email is required.' });
  }

  const user = await User.findOne({ email: parsed.data.email });
  if (user) {
    await PasswordResetToken.deleteMany({ userId: user._id });
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

    await PasswordResetToken.create({
      userId: user._id,
      tokenHash,
      expiresAt: new Date(Date.now() + 30 * 60 * 1000),
    });

    const resetUrl = `${env.clientUrl}/reset-password/${rawToken}`;
    await sendPasswordResetEmail(user.email, user.fullName, resetUrl);
  }

  return res.json({
    message: 'If an account matches that email, a password reset link has been sent.',
  });
}

export async function resetPassword(req: Request, res: Response) {
  const parsed = resetPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid reset request.' });
  }

  const { token, password, confirmPassword } = parsed.data;
  if (password !== confirmPassword) {
    return res.status(400).json({ error: 'Passwords do not match.' });
  }

  const strength = validatePasswordStrength(password);
  if (!strength.valid) {
    return res.status(400).json({ error: strength.message });
  }

  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const record = await PasswordResetToken.findOne({
    tokenHash,
    usedAt: { $exists: false },
    expiresAt: { $gt: new Date() },
  });

  if (!record) {
    return res.status(400).json({ error: 'Password reset link is invalid or has expired.' });
  }

  const passwordHash = await bcrypt.hash(password, 12);
  await User.updateOne({ _id: record.userId }, { $set: { passwordHash } });
  record.usedAt = new Date();
  await record.save();

  return res.json({ message: 'Password updated successfully. You may now sign in.' });
}

export async function getSession(req: Request, res: Response) {
  const { token } = extractAuthToken(req);
  if (!token) {
    return res.json({ authenticated: false, accessToken: null, user: null });
  }
  try {
    const decoded = jwt.verify(token, env.jwtSecret) as AuthUser;
    const user = await User.findById(decoded.userId).lean();
    if (!user) {
      return res.json({ authenticated: false, accessToken: null, user: null });
    }
    const freshToken = signJwtToken(user);
    return res.json({
      authenticated: true,
      accessToken: freshToken,
      user: serializeUser(user),
    });
  } catch {
    return res.json({ authenticated: false, accessToken: null, user: null });
  }
}

export async function getMe(req: AuthenticatedRequest, res: Response) {
  const user = await User.findById(req.user?.userId).lean();
  if (!user) {
    return res.status(401).json({ error: 'Account not found.' });
  }
  const token = signJwtToken(user);
  return res.json({
    accessToken: token,
    user: serializeUser(user),
  });
}

export async function updateProfile(req: AuthenticatedRequest, res: Response) {
  const parsed = profileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile data.' });
  }

  const updated = await User.findByIdAndUpdate(
    req.user?.userId,
    { $set: parsed.data },
    { new: true, runValidators: true }
  ).lean();

  if (!updated) {
    return res.status(404).json({ error: 'User not found.' });
  }

  return res.json({ user: serializeUser(updated) });
}

export async function logout(req: Request, res: Response) {
  clearAuthCookie(req, res);
  return res.json({ message: 'Signed out successfully.' });
}
