import express from 'express';
import {
  register,
  login,
  logout,
  refreshToken,
  generateOTP,
  verifyOTP,
  resetPassword,
  getProfile,
  changePassword,
  updateSocialProfiles
} from '../controllers/authController.js';
import {
  validateRegistration,
  validateLoginInput,
  validateOTPInput,
  validateResetPasswordInput,
  validateChangePasswordInput,
} from '../middlewares/validation.js';
import { authenticate } from '../middlewares/auth.js';
import { requirePlatformFeature } from '../middlewares/platformSettings.js';

const router = express.Router();

// Public routes
router.post('/register', requirePlatformFeature("allowRegistration"), validateRegistration, register);
router.post('/login', validateLoginInput, login);
router.post('/refresh-token', refreshToken);
router.post('/generate-otp', generateOTP);
router.post('/verify-otp', validateOTPInput, verifyOTP);
router.post('/reset-password', validateResetPasswordInput, resetPassword);

// Protected routes
router.post('/logout', authenticate, logout);
router.get('/profile', authenticate, getProfile);
router.patch("/change-password", authenticate, validateChangePasswordInput, changePassword);
router.patch("/social-profiles",authenticate,updateSocialProfiles
);
export default router;