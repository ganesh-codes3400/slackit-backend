import prisma from "../config/database.js";
import {
  loginAdmin,
} from "../services/adminAuthService.js";
import authService from "../services/authService.js";

const refreshCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict",
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

export const adminLogin = async (req, res, next) => {
  try {
    const result = await loginAdmin(req.body.email, req.body.password);
    res.cookie("refreshToken", result.refreshToken, refreshCookieOptions);
    return res.status(200).json({
      success: true,
      message: "Signed in successfully.",
      data: {
        user: result.user,
        accessToken: result.accessToken,
      },
    });
  } catch (error) {
    if (error.statusCode === 401) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }
    if (error.code === "ADMIN_SUSPENDED" || error.code === "ADMIN_RESTRICTED") {
      return res.status(error.statusCode).json({
        success: false,
        code: error.code,
        message: error.message,
      });
    }
    return next(error);
  }
};

export const getAdminSession = async (req, res, next) => {
  try {
    const admin = await prisma.user.findUnique({
      where: { id: req.userId },
      select: {
        id: true,
        fullName: true,
        userName: true,
        email: true,
        role: true,
        mustChangePassword: true,
      },
    });

    if (!admin || !["ADMIN", "SUPER_ADMIN"].includes(admin.role)) {
      return res.status(403).json({
        success: false,
        message: "Admin access is required.",
      });
    }

    return res.json({
      success: true,
      data: { user: admin },
    });
  } catch (error) {
    return next(error);
  }
};

export const adminLogout = async (req, res, next) => {
  try {
    await authService.logout(req.userId);
    res.clearCookie("refreshToken", refreshCookieOptions);

    return res.json({
      success: true,
      message: "Signed out successfully.",
    });
  } catch (error) {
    return next(error);
  }
};

export const changeAdminPassword = async (req, res, next) => {
  try {
    const result = await authService.changePassword(
      req.userId,
      req.body.currentPassword,
      req.body.newPassword,
    );
    return res.status(200).json({
      success: true,
      message: result.message,
    });
  } catch (error) {
    return next(error);
  }
};
