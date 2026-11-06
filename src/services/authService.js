import prisma from '../config/database.js';
import { hashPassword, comparePassword, generateOTP, sanitizeUser } from '../utils/helpers.js';
import { validateEmail, validateMobile, validateUsername, validatePassword } from '../utils/validators.js';
import tokenService from './tokenService.js';
import emailService from './emailService.js';
import notificationService from './notificationService.js';
import { MESSAGES } from '../utils/constants.js';
import { getEffectiveAdminSettings } from './adminSettingsService.js';

class AuthService {
  getLoginFingerprint(metadata = {}) {
    return [
      metadata.userAgent || 'unknown-agent',
      metadata.acceptLanguage || 'unknown-language'
    ].join('|');
  }

  async sendSecurityEmail(user, settingKey, sender) {
    try {
      const canSendEmail = await notificationService.canSendSecurityEmail(user.id, settingKey);

      if (canSendEmail) {
        await sender();
      }
    } catch (error) {
      console.error("Security email failed:", error);
    }
  }

  async register(userData) {
    const { fullName, userName, email, mobileNumber, password, gender } = userData;
    const settings = await getEffectiveAdminSettings();


    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [
          { email },
          { userName },
          { mobileNumber }
        ]
      }
    });

    if (existingUser) {
      throw new Error(MESSAGES.USER_EXISTS);
    }


    const hashedPassword = await hashPassword(password);


    const user = await prisma.user.create({
      data: {
        fullName,
        userName,
        email,
        mobileNumber,
        password: hashedPassword,
        mustChangePassword: false,
        gender,
        role: settings.platform.defaultUserRole,
        isVerified: !settings.platform.requireEmailVerification,
        notificationPreference: {
          create: {
            emailNotifications: true,
            smsNotifications: false,
            pushNotifications: true,

            unusualActivity: true,
            newBrowserSignIn: true,
          },
        },
      }
    });


  emailService.sendWelcomeEmail(email, fullName)
  .catch((error) => {
    console.error("Welcome email failed:", error);
  });

    return sanitizeUser(user);
  }

  async login(identifier, password, metadata = {}) {

    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: identifier },
          { userName: identifier },
          { mobileNumber: identifier }
        ]
      }
    });

    if (!user) {
      throw new Error(MESSAGES.USER_NOT_FOUND);
    }


    const isPasswordValid = await comparePassword(password, user.password);
    if (!isPasswordValid) {
      const updatedUser = await prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: { increment: 1 },
          lastFailedLoginAt: new Date(),
        },
      });

      await this.sendSecurityEmail(user, 'unusualActivity', async () => {
        await emailService.sendFailedLoginAlertEmail(
          user.email,
          user.fullName,
          metadata
        );
      });

      if (updatedUser.failedLoginAttempts >= 3) {
        await this.sendSecurityEmail(user, 'unusualActivity', async () => {
          await emailService.sendMultipleFailedLoginAttemptsEmail(
            user.email,
            user.fullName,
            {
              ...metadata,
              attempts: updatedUser.failedLoginAttempts,
            }
          );
        });
      }

      throw new Error(MESSAGES.INVALID_CREDENTIALS);
    }

    if (user.adminBlocked) {
      const error = new Error("Your account has been restricted by an administrator.");
      error.statusCode = 403;
      error.code = "USER_BLOCKED";
      error.userId = user.id;
      throw error;
    }

    if (!user.isActive) {
      const error = new Error("Your account has been deactivated.");
      error.statusCode = 403;
      error.code = "ACCOUNT_DEACTIVATED";
      error.userId = user.id;
      throw error;
    }
    const loginFingerprint = this.getLoginFingerprint(metadata);
    const isNewBrowser = Boolean(
      user.lastLoginFingerprint &&
      user.lastLoginFingerprint !== loginFingerprint
    );

    if (isNewBrowser) {
      await this.sendSecurityEmail(user, 'newBrowserSignIn', async () => {
        await emailService.sendNewBrowserLoginEmail(
          user.email,
          user.fullName,
          metadata
        );
      });
    }

    if (user.failedLoginAttempts >= 3) {
      await this.sendSecurityEmail(user, 'unusualActivity', async () => {
        await emailService.sendUnusualActivityEmail(
          user.email,
          user.fullName,
          {
            ...metadata,
            activity: `${user.failedLoginAttempts} failed login attempts before successful sign-in`,
          }
        );
      });
    }


    const accessToken = tokenService.generateAccessToken(user.id);
    const refreshToken = tokenService.generateRefreshToken(user.id);
    await tokenService.saveRefreshToken(user.id, refreshToken);


    await prisma.user.update({
      where: { id: user.id },
      data: {
        refreshToken,
        failedLoginAttempts: 0,
        lastFailedLoginAt: null,
        lastLoginAt: new Date(),
        lastLoginFingerprint: loginFingerprint,
      }
    });

    return {
      user: sanitizeUser(user),
      accessToken,
      refreshToken
    };
  }

  async logout(userId) {
    await tokenService.revokeRefreshToken(userId);
    await prisma.user.update({
      where: { id: userId },
      data: { refreshToken: null }
    });
    return { message: MESSAGES.LOGOUT_SUCCESS };
  }

  async refreshToken(refreshToken) {
    const newAccessToken = await tokenService.refreshAccessToken(refreshToken);
    return { accessToken: newAccessToken };
  }

  async generateOTP(identifier) {
    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: identifier },
          { userName: identifier },
          { mobileNumber: identifier }
        ]
      }
    });

    if (!user) {
      throw new Error(MESSAGES.USER_NOT_FOUND);
    }

    const otp = generateOTP();


    const otpExpiry = new Date(Date.now() + 10 * 60 * 1000);

    await prisma.user.update({
      where: { id: user.id },
      data: {
        otp,
        otpExpiry,
      },
    });

    await emailService.sendOTP(user.email, otp, user.fullName);

    return {
      message: "OTP sent successfully.",
    };
  }

  async verifyOTP(identifier, otp) {
    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: identifier },
          { userName: identifier },
          { mobileNumber: identifier }
        ]
      }
    });

    if (!user) {
      throw new Error(MESSAGES.USER_NOT_FOUND);
    }

    if (!user.otp || !user.otpExpiry) {
      throw new Error("No OTP found. Please request a new OTP.");
    }


    if (new Date() > new Date(user.otpExpiry)) {
      await prisma.user.update({
        where: { id: user.id },
        data: {
          otp: null,
          otpExpiry: null,
        },
      });

      throw new Error("OTP has expired. Please request a new OTP.");
    }


    if (user.otp !== otp) {
      throw new Error("You entered an incorrect OTP.");
    }

    const resetToken = tokenService.generateAccessToken(user.id);

    await prisma.user.update({
      where: { id: user.id },
      data: {
        otp: null,
        otpExpiry: null,
        resetToken,
        resetTokenExpiry: new Date(Date.now() + 15 * 60 * 1000),
      },
    });

    return {
      message: "OTP verified successfully.",
      resetToken,
    };
  }



  async resetPassword(identifier, newPassword, resetToken) {
    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: identifier },
          { userName: identifier },
          { mobileNumber: identifier }
        ]
      }
    });

    if (!user) {
      throw new Error(MESSAGES.USER_NOT_FOUND);
    }

    if (!user.resetToken || !user.resetTokenExpiry) {
      throw new Error(MESSAGES.INVALID_TOKEN);
    }

    if (user.resetToken !== resetToken) {
      throw new Error(MESSAGES.INVALID_TOKEN);
    }

    if (new Date() > user.resetTokenExpiry) {
      throw new Error(MESSAGES.INVALID_TOKEN);
    }

    const hashedPassword = await hashPassword(newPassword);

    await prisma.user.update({
      where: { id: user.id },
      data: {
        password: hashedPassword,
        resetToken: null,
        resetTokenExpiry: null,
        refreshToken: null,
      },
    });


    await prisma.refreshToken.deleteMany({
      where: {
        userId: user.id,
      },
    });

    return { message: MESSAGES.PASSWORD_RESET };
  }

  async changePassword(userId, currentPassword, newPassword) {
    const user = await prisma.user.findUnique({
      where: {
        id: userId,
      },
    });

    if (!user) {
      throw new Error(MESSAGES.USER_NOT_FOUND);
    }

    const isPasswordValid = await comparePassword(
      currentPassword,
      user.password
    );

    if (!isPasswordValid) {
      const error = new Error("Current password is incorrect");
      error.statusCode = 400;
      throw error;
    }

    if (await comparePassword(newPassword, user.password)) {
      const error = new Error("Your new password must be different from your current password.");
      error.statusCode = 400;
      throw error;
    }

    const hashedPassword = await hashPassword(newPassword);

    await prisma.user.update({
      where: {
        id: userId,
      },
      data: {
        password: hashedPassword,
        refreshToken: null,
        mustChangePassword: false,
      },
    });

    await prisma.refreshToken.deleteMany({
      where: {
        userId,
      },
    });

    try {
      const canSendEmail = await notificationService.canSendEmail(userId);
      console.log("Password change email notifications:", canSendEmail);

      if (canSendEmail) {
        await emailService.sendPasswordChangedEmail(user.email, user.fullName);
      } else {
        console.log("Password changed email skipped: email notifications disabled");
      }
    } catch (error) {
      console.error("Password changed email failed:", error);
    }

    return {
      message: "Password changed successfully.",
    };
  }

  async getProfile(userId) {
    const user = await prisma.user.findUnique({
      where: { id: userId }
    });

    if (!user) {
      throw new Error(MESSAGES.USER_NOT_FOUND);
    }

    return sanitizeUser(user);
  }


  async updateSocialProfiles(userId, socialData) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new Error(MESSAGES.USER_NOT_FOUND);
    }

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: {
        twitter: socialData.twitter,
        facebook: socialData.facebook,
        instagram: socialData.instagram,
        linkedin: socialData.linkedin,
        youtube: socialData.youtube,
      },
    });

    return sanitizeUser(updatedUser);
  }
}

export default new AuthService();
