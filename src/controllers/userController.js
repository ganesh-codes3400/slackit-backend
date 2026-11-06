import userModel from '../models/usermodal.js';
import prisma from '../config/database.js';
import { HTTP_STATUS, MESSAGES } from '../utils/constants.js';
import { comparePassword, generateOTP, sanitizeUser } from '../utils/helpers.js';
import { validateEmail } from '../utils/validators.js';
import cloudinary from "../config/cloudinary.js";
import streamifier from "streamifier";
import { deactivateUser, reactivateUser, permanentlyDeleteUser, getProfilePrivacy, updateProfilePrivacy } from '../services/userServices.js';
import notificationService from "../services/notificationService.js";
import emailService from "../services/emailService.js";
import {
  createUserExportBodySchema,
  listUsersQuerySchema,
  updateUserStatusBodySchema,
} from "../validations/adminUserValidation.js";
import {
  createAdminUserExport,
  getAdminUserExport,
  getAdminUserExportFile,
} from "../services/adminUserExportService.js";


const sendAccountEmailIfAllowed = async (user, sendEmail) => {
  try {
    if (!user?.id) {
      return;
    }

    const canSendEmail = await notificationService.canSendEmail(user.id);

    if (canSendEmail) {
      await sendEmail();
    }
  } catch (error) {
    console.error("Account notification email failed:", error);
  }
};

export const getProfile = async (req, res, next) => {
  try {
    const user = await userModel.findById(req.userId);

    if (!user) {
      return res.status(HTTP_STATUS.NOT_FOUND).json({
        success: false,
        message: MESSAGES.USER_NOT_FOUND
      });
    }

    res.status(HTTP_STATUS.OK).json({
      success: true,
      data: sanitizeUser(user)
    });
  } catch (error) {
    next(error);
  }
};

export const updateProfile = async (req, res, next) => {
  try {
    const {
      fullName,
      userName,
      email,
      mobileNumber,
      birthday,
      country,
      state,
      city,
      bio,
    } = req.body;
    const userId = req.userId;


    const user = await userModel.findById(userId);
    if (!user) {
      return res.status(HTTP_STATUS.NOT_FOUND).json({
        success: false,
        message: MESSAGES.USER_NOT_FOUND
      });
    }

    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : null;
    if (normalizedEmail && normalizedEmail !== user.email.toLowerCase()) {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({
        success: false,
        message: 'Change your email address from the Security page and verify the OTP first.'
      });
    }


    if (email || userName || mobileNumber) {
      const existingUser = await userModel.findByIdentifier(
        email || userName || mobileNumber
      );

      if (existingUser && existingUser.id !== userId) {
        return res.status(HTTP_STATUS.CONFLICT).json({
          success: false,
          message: 'Email, username, or mobile number already in use'
        });
      }
    }


    const updatedUser = await userModel.update(userId, {
      fullName: fullName ?? user.fullName,
      userName: userName ?? user.userName,
      email: user.email,
      mobileNumber: mobileNumber ?? user.mobileNumber,
      birthday: birthday ? new Date(birthday) : null,
      country: country ?? user.country,
      state: state ?? user.state,
      city: city ?? user.city,
      bio: bio ?? user.bio,
    });

    await sendAccountEmailIfAllowed(updatedUser, async () => {
      await emailService.sendProfileUpdatedEmail(
        updatedUser.email,
        updatedUser.fullName
      );
    });

    res.status(HTTP_STATUS.OK).json({
      success: true,
      message: 'Profile updated successfully',
      data: sanitizeUser(updatedUser)
    });
  } catch (error) {
    next(error);
  }
};

export const requestEmailChange = async (req, res, next) => {
  try {
    const newEmail = typeof req.body.newEmail === 'string'
      ? req.body.newEmail.trim().toLowerCase()
      : '';

    if (!validateEmail(newEmail)) {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({ success: false, message: MESSAGES.EMAIL_INVALID });
    }

    const user = await userModel.findById(req.userId);
    if (!user) {
      return res.status(HTTP_STATUS.NOT_FOUND).json({ success: false, message: MESSAGES.USER_NOT_FOUND });
    }
    if (newEmail === user.email.toLowerCase()) {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({ success: false, message: 'Enter an email address different from your current email.' });
    }

    const emailInUse = await userModel.findByEmail(newEmail);
    if (emailInUse && emailInUse.id !== user.id) {
      return res.status(HTTP_STATUS.CONFLICT).json({ success: false, message: 'This email address is already in use.' });
    }

    const otp = generateOTP();
    await userModel.updateEmailChangeRequest(user.id, newEmail, otp, new Date(Date.now() + 10 * 60 * 1000));
    await emailService.sendEmailChangeOTP(newEmail, otp, user.fullName);

    return res.status(HTTP_STATUS.OK).json({ success: true, message: 'A verification code was sent to your new email address.' });
  } catch (error) {
    next(error);
  }
};

export const verifyEmailChange = async (req, res, next) => {
  try {
    const otp = String(req.body.otp || '').trim();
    if (!/^\d{6}$/.test(otp)) {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({ success: false, message: 'Enter the 6-digit verification code.' });
    }

    const user = await userModel.findById(req.userId);
    if (!user) {
      return res.status(HTTP_STATUS.NOT_FOUND).json({ success: false, message: MESSAGES.USER_NOT_FOUND });
    }
    if (!user.pendingEmail || !user.emailChangeOtp || !user.emailChangeOtpExpiry) {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({ success: false, message: 'No email change request was found. Request a new code.' });
    }
    if (new Date() > user.emailChangeOtpExpiry) {
      await userModel.clearEmailChangeRequest(user.id);
      return res.status(HTTP_STATUS.BAD_REQUEST).json({ success: false, message: 'The verification code has expired. Request a new code.' });
    }
    if (user.emailChangeOtp !== otp) {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({ success: false, message: 'The verification code is incorrect.' });
    }

    const emailInUse = await userModel.findByEmail(user.pendingEmail);
    if (emailInUse && emailInUse.id !== user.id) {
      return res.status(HTTP_STATUS.CONFLICT).json({ success: false, message: 'This email address is already in use.' });
    }

    const updatedUser = await userModel.confirmEmailChange(user.id, user.pendingEmail);
    try {
      await emailService.sendEmailChangedEmail(updatedUser.email, updatedUser.fullName);
    } catch (error) {
      console.error('Email change confirmation email failed:', error);
    }

    return res.status(HTTP_STATUS.OK).json({
      success: true,
      message: 'Email address updated successfully.',
      data: sanitizeUser(updatedUser)
    });
  } catch (error) {
    next(error);
  }
};

export const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const userId = req.userId;
    console.log("CHANGE PASSWORD CONTROLLER HIT");
    const user = await userModel.findById(userId);
    if (!user) {
      return res.status(HTTP_STATUS.NOT_FOUND).json({
        success: false,
        message: MESSAGES.USER_NOT_FOUND
      });
    }


    const isPasswordValid = await comparePassword(currentPassword, user.password);
    if (!isPasswordValid) {
      return res.status(HTTP_STATUS.UNAUTHORIZED).json({
        success: false,
        message: 'Current password is incorrect'
      });
    }

    await userModel.updatePassword(userId, newPassword);

    try {
      const canSendEmail = await notificationService.canSendEmail(userId);
      console.log("Email Notifications:", canSendEmail);

      if (canSendEmail) {
        console.log("Calling sendPasswordChangedEmail");
        await emailService.sendPasswordChangedEmail(user.email, user.fullName);
      } else {
        console.log("Password changed email skipped: email notifications disabled");
      }
    } catch (error) {
      console.error("Password changed email failed:", error);
    }

    res.status(HTTP_STATUS.OK).json({
      success: true,
      message: 'Password changed successfully'
    });
  } catch (error) {
    next(error);
  }
};

// export const getAllUsers = async (req, res, next) => {
//   try {
//     const { page = 1, limit = 10, role, isActive } = req.query;

//     const result = await userModel.getAll({
//       page: parseInt(page),
//       limit: parseInt(limit),
//       role,
//       isActive: isActive !== undefined ? isActive === 'true' : undefined
//     });

//     res.status(HTTP_STATUS.OK).json({
//       success: true,
//       data: result.users,
//       pagination: result.pagination
//     });
//   } catch (error) {
//     next(error);
//   }
// };

export const getUserById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const user = await userModel.getAdminUserDetails(id);
    if (!user) {
      return res.status(HTTP_STATUS.NOT_FOUND).json({
        success: false,
        message: MESSAGES.USER_NOT_FOUND
      });
    }

    res.status(HTTP_STATUS.OK).json({
      success: true,
      data: user
    });
  } catch (error) {
    next(error);
  }
};

export const deleteUser = async (req, res, next) => {
  try {
    const { id } = req.params;

    const user = await userModel.getAdminUserDetails(id);
    if (!user) {
      return res.status(HTTP_STATUS.NOT_FOUND).json({
        success: false,
        message: MESSAGES.USER_NOT_FOUND
      });
    }

    if (["ADMIN", "SUPER_ADMIN"].includes(user.role)) {
      return res.status(403).json({
        success: false,
        message: "Administrator accounts cannot be changed here.",
      });
    }


    await userModel.softDelete(id);

    res.status(HTTP_STATUS.OK).json({
      success: true,
      message: 'User deactivated successfully'
    });
  } catch (error) {
    next(error);
  }
};

export const activateUser = async (req, res, next) => {
  try {
    const { id } = req.params;

    const user = await userModel.getAdminUserDetails(id);
    if (!user) {
      return res.status(HTTP_STATUS.NOT_FOUND).json({
        success: false,
        message: MESSAGES.USER_NOT_FOUND
      });
    }

    if (["ADMIN", "SUPER_ADMIN"].includes(user.role)) {
      return res.status(403).json({
        success: false,
        message: "Administrator accounts cannot be changed here.",
      });
    }

    if (user.adminBlocked) {
      return res.status(409).json({
        success: false,
        message: "Unblock this account before activating it.",
      });
    }

    await userModel.activate(id);

    res.status(HTTP_STATUS.OK).json({
      success: true,
      message: 'User activated successfully'
    });
  } catch (error) {
    next(error);
  }
};

export const verifyUser = async (req, res, next) => {
  try {
    const { id } = req.params;

    const user = await userModel.getAdminUserDetails(id);
    if (!user) {
      return res.status(HTTP_STATUS.NOT_FOUND).json({
        success: false,
        message: MESSAGES.USER_NOT_FOUND
      });
    }

    if (["ADMIN", "SUPER_ADMIN"].includes(user.role)) {
      return res.status(403).json({
        success: false,
        message: "Administrator accounts cannot be verified through user management.",
      });
    }

    await userModel.verify(id);

    res.status(HTTP_STATUS.OK).json({
      success: true,
      message: 'User verified successfully'
    });
  } catch (error) {
    next(error);
  }
};

export const searchUsers = async (req, res, next) => {
  try {
    const query = typeof req.query.query === "string" ? req.query.query.trim() : "";
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 10);

    if (
      query.length < 3 ||
      query.length > 100 ||
      !Number.isInteger(page) ||
      page < 1 ||
      page > 50 ||
      !Number.isInteger(limit) ||
      limit < 5 ||
      limit > 100
    ) {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({
        success: false,
        message: "Search requires 3-100 characters, page 1-50, and limit 5-100.",
      });
    }

    const result = await userModel.search(query, {
      page,
      limit,
    });

    res.status(HTTP_STATUS.OK).json({
      success: true,
      data: result.users,
      pagination: result.pagination
    });
  } catch (error) {
    next(error);
  }
};

export const getUserStats = async (req, res, next) => {
  try {
    const stats = await userModel.getStats();

    res.status(HTTP_STATUS.OK).json({
      success: true,
      data: stats
    });
  } catch (error) {
    next(error);
  }
};

export const getUserByUsername = async (req, res, next) => {
  try {
    const { username } = req.params;
    const user = await userModel.findByUserName(username);

    if (!user) {
      return res.status(HTTP_STATUS.NOT_FOUND).json({
        success: false,
        message: "User not found",
      });
    }

    if (user.privacyLevel === "PRIVATE") {
      if (!req.userId || req.userId !== user.id) {
        return res.status(403).json({
          success: false,
          message: "This profile is private.",
        });
      }
    }

    const [followersCount, isFollowing] = await Promise.all([
      prisma.follow.count({
        where: { followingId: user.id },
      }),
      req.userId
        ? prisma.follow.findUnique({
            where: {
              followerId_followingId: {
                followerId: req.userId,
                followingId: user.id,
              },
            },
          })
        : Promise.resolve(null),
    ]);

    const publicUser = sanitizeUser(user);

    return res.status(HTTP_STATUS.OK).json({
      success: true,
      data: {
        ...publicUser,
        followersCount,
        isFollowing: Boolean(isFollowing),
      },
    });
  } catch (error) {
    console.error("Error in getUserByUsername:", error);
    next(error);
  }
};

export const toggleFollowUser = async (req, res, next) => {
  try {
    const { username } = req.params;
    const followerId = req.userId;

    if (!followerId) {
      return res.status(HTTP_STATUS.UNAUTHORIZED).json({
        success: false,
        message: "Please login or signup to follow this profile.",
      });
    }

    const targetUser = await userModel.findByUserName(username);

    if (!targetUser) {
      return res.status(HTTP_STATUS.NOT_FOUND).json({
        success: false,
        message: "User not found",
      });
    }

    if (targetUser.id === followerId) {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({
        success: false,
        message: "You cannot follow your own profile.",
      });
    }

    const existingFollow = await prisma.follow.findUnique({
      where: {
        followerId_followingId: {
          followerId,
          followingId: targetUser.id,
        },
      },
    });

    const isFollowing = !existingFollow;

    if (existingFollow) {
      await prisma.follow.delete({
        where: {
          followerId_followingId: {
            followerId,
            followingId: targetUser.id,
          },
        },
      });
    } else {
      await prisma.follow.create({
        data: {
          followerId,
          followingId: targetUser.id,
        },
      });
    }

    const followersCount = await prisma.follow.count({
      where: { followingId: targetUser.id },
    });

    return res.status(HTTP_STATUS.OK).json({
      success: true,
      message: isFollowing ? "Followed successfully" : "Unfollowed successfully",
      data: {
        followersCount,
        isFollowing,
      },
    });
  } catch (error) {
    console.error("Error in toggleFollowUser:", error);
    next(error);
  }
};

export const uploadProfileImage = async (req, res, next) => {
  try {
    const userId = req.userId;

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please upload an image",
      });
    }

    const user = await userModel.findById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const result = await new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder: "slackit/profile-images",
        },
        (error, result) => {
          if (error) return reject(error);
          resolve(result);
        }
      );

      streamifier.createReadStream(req.file.buffer).pipe(uploadStream);
    });

    const updatedUser = await userModel.updateProfileImage(
      userId,
      result.secure_url
    );

    res.status(200).json({
      success: true,
      message: "Profile image uploaded successfully",
      data: updatedUser,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteProfileImage = async (req, res, next) => {
  try {
    const userId = req.userId;

    const user = await userModel.findById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    await userModel.removeProfileImage(userId);

    res.status(200).json({
      success: true,
      message: "Profile image removed successfully",
    });
  } catch (error) {
    next(error);
  }
};


export const deactivateMyAccount = async (req, res) => {
  try {
    const user = await deactivateUser(req.userId);

    await sendAccountEmailIfAllowed(user, async () => {
      await emailService.sendAccountDeactivatedEmail(
        user.email,
        user.fullName
      );
    });

    return res.status(200).json({
      success: true,
      message: "Account deactivated successfully",
      data: sanitizeUser(user),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

export const reactivateMyAccount = async (req, res) => {
  try {

    const { identifier } = req.body;

    if (!identifier) {
      return res.status(400).json({
        success: false,
        message: "Identifier is required"
      });
    }

    const user = await reactivateUser(identifier);

    await sendAccountEmailIfAllowed(user, async () => {
      await emailService.sendAccountReactivatedEmail(
        user.email,
        user.fullName
      );
    });

    return res.status(200).json({
      success: true,
      message: "Account reactivated successfully",
      data: sanitizeUser(user)
    });

  } catch (error) {

    return res.status(error.statusCode || 400).json({
      success: false,
      ...(error.code ? { code: error.code } : {}),
      message: error.message
    });

  }
};

export const permanentlyDeleteMyAccount = async (req, res) => {

  try {
    const user = await userModel.findById(req.userId);
    const canSendEmail = user
      ? await notificationService.canSendEmail(user.id)
      : false;

    if (canSendEmail) {
      try {
        await emailService.sendAccountDeletedEmail(
          user.email,
          user.fullName
        );
      } catch (error) {
        console.error("Account deleted email failed:", error);
      }
    }

    await permanentlyDeleteUser(req.userId);

    return res.status(200).json({
      success: true,
      message: "Account permanently deleted."
    });

  } catch (error) {

    return res.status(500).json({
      success: false,
      message: error.message
    });

  }

};

export const getPrivacySettings = async (req, res, next) => {

  try {
    debugger;
    const data =
      await getProfilePrivacy(req.userId);

    return res.json({
      success: true,
      data
    });
    console.log("Controller executed");
    console.log(req.userId);

  } catch (err) {
    next(err);
  }

}


export const updatePrivacySettings = async (req, res) => {

  try {

    const { privacyLevel } = req.body;

    const updated = await updateProfilePrivacy(
      req.userId,
      privacyLevel
    );

    return res.status(200).json({
      success: true,
      message: "Privacy settings updated successfully",
      data: updated,
    });

  } catch (error) {

    return res.status(400).json({
      success: false,
      message: error.message,
    });

  }

};



export const getAllUsers = async (req, res, next) => {
  try {
    const { error, value } = listUsersQuerySchema.validate(req.query, {
      abortEarly: false,
      convert: true,
    });

    if (error) {
      return res.status(400).json({
        success: false,
        message: "Invalid user-list filters.",
        errors: error.details.map(({ message }) => message),
      });
    }

    const result = await userModel.listAdminUsers(value);

    return res.status(200).json({
      success: true,
      data: result.users,
      pagination: result.pagination,
    });
  } catch (error) {
    return next(error);
  }
};

export const updateAdminUserStatus = async (req, res, next) => {
  try {
    const { error, value } = updateUserStatusBodySchema.validate(req.body, {
      abortEarly: false,
      convert: true,
    });

    if (error) {
      return res.status(400).json({
        success: false,
        message: "Invalid user status request.",
        errors: error.details.map(({ message }) => message),
      });
    }

    const user = await userModel.setAdminUserBlocked(
      req.params.id,
      req.userId,
      value.blocked,
      value.reason,
    );

    return res.status(200).json({
      success: true,
      message: value.blocked ? "User restricted successfully." : "User unrestricted successfully.",
      data: user,
    });
  } catch (error) {
    return next(error);
  }
};

export const createAdminUserExportJob = async (req, res, next) => {
  try {
    const { error, value } = createUserExportBodySchema.validate(req.body, {
      abortEarly: false,
      convert: true,
    });

    if (error) {
      return res.status(400).json({
        success: false,
        message: "Invalid user export filters.",
        errors: error.details.map(({ message }) => message),
      });
    }

    const job = await createAdminUserExport(req.userId, {
      search: value.search || "",
      status: value.status,
      role: value.role,
    });

    return res.status(202).json({
      success: true,
      message: "User export queued.",
      data: job,
    });
  } catch (error) {
    return next(error);
  }
};

export const getAdminUserExportStatus = async (req, res, next) => {
  try {
    const job = await getAdminUserExport(req.params.jobId, req.userId);
    return res.status(200).json({ success: true, data: job });
  } catch (error) {
    return next(error);
  }
};

export const downloadAdminUserExport = async (req, res, next) => {
  try {
    const filePath = await getAdminUserExportFile(req.params.jobId, req.userId);
    return res.download(filePath, "slackit-users.csv", (error) => {
      if (error) {
        if (res.headersSent) {
          console.error("Admin user export download failed after response started:", error);
        } else {
          next(error);
        }
      }
    });
  } catch (error) {
    return next(error);
  }
};

export default {
  getProfile,
  updateProfile,
  changePassword,
  getAllUsers,
  updateAdminUserStatus,
  createAdminUserExportJob,
  getAdminUserExportStatus,
  downloadAdminUserExport,
  getUserById,
  deleteUser,
  activateUser,
  verifyUser,
  searchUsers,
  getUserStats,
  getUserByUsername,
  uploadProfileImage,
  deleteProfileImage,
  deactivateMyAccount,
  reactivateMyAccount,
  permanentlyDeleteMyAccount,
  updatePrivacySettings,
  getPrivacySettings
};
