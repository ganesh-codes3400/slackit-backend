import prisma from "../config/database.js";
import { comparePassword } from "../utils/helpers.js";
import tokenService from "./tokenService.js";

const loginFailure = () => {
  const error = new Error("Invalid email or password.");
  error.statusCode = 401;
  return error;
};

export const loginAdmin = async (email, password) => {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: {
      id: true,
      fullName: true,
      userName: true,
      email: true,
      password: true,
      role: true,
      isVerified: true,
      isActive: true,
      adminBlocked: true,
      mustChangePassword: true,
    },
  });

  if (
    !user ||
    !["ADMIN", "SUPER_ADMIN"].includes(user.role) ||
    !(await comparePassword(password, user.password))
  ) {
    throw loginFailure();
  }
  if (user.adminBlocked) {
    const error = new Error("Your account is restricted. Contact your Superadmin.");
    error.statusCode = 403;
    error.code = "ADMIN_RESTRICTED";
    throw error;
  }
  if (!user.isActive) {
    const error = new Error("Your account has been suspended. Contact your Superadmin.");
    error.statusCode = 403;
    error.code = "ADMIN_SUSPENDED";
    throw error;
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
    },
  });

  return {
    accessToken,
    refreshToken,
    user: {
      id: user.id,
      fullName: user.fullName,
      userName: user.userName,
      email: user.email,
      role: user.role,
      isVerified: user.isVerified,
      mustChangePassword: user.mustChangePassword,
    },
  };
};
