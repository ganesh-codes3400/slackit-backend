import tokenService from '../services/tokenService.js';
import prisma from '../config/database.js';
import { HTTP_STATUS, MESSAGES, ROLES } from '../utils/constants.js';

// export const authenticate = async (req, res, next) => {
//   try {
//     const authHeader = req.headers.authorization;

//     if (!authHeader || !authHeader.startsWith('Bearer ')) {
//       return res.status(HTTP_STATUS.UNAUTHORIZED).json({
//         success: false,
//         message: 'No token provided'
//       });
//     }

//     const token = authHeader.split(' ')[1];
//     const decoded = await tokenService.verifyAccessToken(token);

//     if (!decoded) {
//       return res.status(HTTP_STATUS.UNAUTHORIZED).json({
//         success: false,
//         message: MESSAGES.INVALID_TOKEN
//       });
//     }

//     req.userId = decoded.userId;
//     next();
//   } catch (error) {
//     return res.status(HTTP_STATUS.UNAUTHORIZED).json({
//       success: false,
//       message: error.message || MESSAGES.INVALID_TOKEN
//     });
//   }
// };


export const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;



    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "No token provided",
      });
    }

    const token = authHeader.split(" ")[1];
    const decoded = await tokenService.verifyAccessToken(token);
    if (!decoded) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired token",
      });
    }

    if (decoded.purpose) {
      return res.status(401).json({
        success: false,
        message: "This token cannot access this resource.",
      });
    }


    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        role: true,
        isActive: true,
        adminBlocked: true,
        mustChangePassword: true,
      },
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Your session is no longer valid. Please sign in again.",
      });
    }

    if (user.adminBlocked) {
      return res.status(403).json({
        success: false,
        code: "USER_BLOCKED",
        message: "Your account has been restricted by an administrator.",
      });
    }

    if (!user.isActive) {
      if (["ADMIN", "SUPER_ADMIN"].includes(user.role)) {
        return res.status(403).json({
          success: false,
          code: "ADMIN_SUSPENDED",
          message: "Your account has been suspended. Contact your Superadmin.",
        });
      }
      return res.status(401).json({
        success: false,
        message: "Your session is no longer valid. Please sign in again.",
      });
    }

    const adminPasswordChangeRoutes = new Set([
      "GET /api/admin/auth/me",
      "POST /api/admin/auth/logout",
      "PATCH /api/admin/auth/change-password",
    ]);
    if (
      user.mustChangePassword &&
      !adminPasswordChangeRoutes.has(`${req.method} ${req.originalUrl.split("?")[0]}`)
    ) {
      return res.status(403).json({
        success: false,
        code: "PASSWORD_CHANGE_REQUIRED",
        message: "Change your temporary password before continuing.",
      });
    }

    req.userId = user.id;
    req.userRole = user.role;
    req.mustChangePassword = user.mustChangePassword;

    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: error.message,
    });
  }
};


export const authenticateForAccountDeletion = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ success: false, message: "No token provided" });
    }

    const decoded = await tokenService.verifyAccessToken(authHeader.split(" ")[1]);
    if (!decoded || (decoded.purpose && decoded.purpose !== "account_deletion")) {
      return res.status(401).json({ success: false, message: "Invalid or expired token" });
    }

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: { id: true, adminBlocked: true },
    });

    if (!user) {
      return res.status(401).json({ success: false, message: "Invalid or expired token" });
    }

    if (user.adminBlocked) {
      return res.status(403).json({
        success: false,
        code: "USER_RESTRICTED",
        message: "Your account has been restricted by an administrator.",
      });
    }

    req.userId = decoded.userId;
    next();
  } catch (error) {
    return res.status(401).json({ success: false, message: "Invalid or expired token" });
  }
};

export const authorize = (...roles) => {
  return async (req, res, next) => {
    try {
      const user = await prisma.user.findUnique({
        where: { id: req.userId },
        select: { id: true, role: true, isActive: true, adminBlocked: true },
      });

      if (!user) {
        return res.status(HTTP_STATUS.UNAUTHORIZED).json({
          success: false,
          message: MESSAGES.USER_NOT_FOUND
        });
      }

      if (user.adminBlocked || !user.isActive) {
        return res.status(HTTP_STATUS.FORBIDDEN).json({
          success: false,
          code: user.adminBlocked ? "USER_RESTRICTED" : "ACCOUNT_DEACTIVATED",
          message: user.adminBlocked
            ? "Your account has been restricted by an administrator."
            : "Your account has been deactivated.",
        });
      }

      const permittedRoles = roles.includes(ROLES.ADMIN)
        ? [...roles, ROLES.SUPER_ADMIN]
        : roles;
      if (!permittedRoles.includes(user.role)) {
        return res.status(HTTP_STATUS.FORBIDDEN).json({
          success: false,
          message: 'Insufficient permissions'
        });
      }

      next();
    } catch (error) {
      return res.status(HTTP_STATUS.INTERNAL_SERVER).json({
        success: false,
        message: error.message
      });
    }
  };
};
