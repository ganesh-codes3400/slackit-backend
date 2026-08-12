import tokenService from '../services/tokenService.js';
import prisma from '../config/database.js';
import { HTTP_STATUS, MESSAGES } from '../utils/constants.js';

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
      select: { id: true },
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Your session is no longer valid. Please sign in again.",
      });
    }

    req.userId = user.id;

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
        where: { id: req.userId }
      });

      if (!user) {
        return res.status(HTTP_STATUS.UNAUTHORIZED).json({
          success: false,
          message: MESSAGES.USER_NOT_FOUND
        });
      }

      if (!roles.includes(user.role)) {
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

