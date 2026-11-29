import { Router } from 'express';
import {
  register,
  verifyEmail,
  login,
  forgotPassword,
  resetPassword,
  getSession,
  getMe,
  updateProfile,
  logout,
} from '../controllers/authController';
import { authenticate, asyncHandler } from '../middleware/auth';
import { authRateLimiter } from '../middleware/rateLimit';

const router = Router();

router.post('/register', authRateLimiter, asyncHandler(register));
router.get('/verify-email/:token', asyncHandler(verifyEmail));
router.post('/login', authRateLimiter, asyncHandler(login));
router.post('/forgot-password', authRateLimiter, asyncHandler(forgotPassword));
router.post('/reset-password', authRateLimiter, asyncHandler(resetPassword));
router.get('/session', asyncHandler(getSession));
router.get('/me', authenticate, asyncHandler(getMe));
router.patch('/profile', authenticate, asyncHandler(updateProfile));
router.post('/logout', asyncHandler(logout));

export default router;
