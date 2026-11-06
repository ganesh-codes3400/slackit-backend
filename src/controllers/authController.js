import authService from '../services/authService.js';
import tokenService from '../services/tokenService.js';
import { HTTP_STATUS, MESSAGES } from '../utils/constants.js';

export const register = async (req, res, next) => {
  try {
    const user = await authService.register(req.body);
    res.status(HTTP_STATUS.CREATED).json({
      success: true,
      message: MESSAGES.REGISTER_SUCCESS,
      data: user
    });
  } catch (error) {
    next(error);
  }
};

// export const login = async (req, res, next) => {
//   try {
//     const { identifier, password } = req.body;
//     const result = await authService.login(identifier, password);
    
//     // Set refresh token in httpOnly cookie
//     res.cookie('refreshToken', result.refreshToken, {
//       httpOnly: true,
//       secure: process.env.NODE_ENV === 'production',
//       sameSite: 'strict',
//       maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
//     });

//     res.status(HTTP_STATUS.OK).json({
//       success: true,
//       message: MESSAGES.LOGIN_SUCCESS,
//       data: {
//         user: result.user,
//         accessToken: result.accessToken
//       }
//     });
//   } catch (error) {
//     next(error);
//   }
// };


export const login = async (req, res, next) => {
  try {
    const { identifier, password } = req.body;

    const result = await authService.login(identifier, password, {
      ip: req.ip,
      userAgent: req.get("user-agent"),
      acceptLanguage: req.get("accept-language"),
    });

  
    res.cookie("refreshToken", result.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return res.status(HTTP_STATUS.OK).json({
      success: true,
      message: MESSAGES.LOGIN_SUCCESS,
      data: {
        user: result.user,
        accessToken: result.accessToken,
      },
    });
  } catch (error) {

  
    if (error.code === "USER_BLOCKED") {
      return res.status(HTTP_STATUS.FORBIDDEN).json({
        success: false,
        code: "USER_BLOCKED",
        message: error.message,
      });
    }

    if (error.code === "ACCOUNT_DEACTIVATED") {
      return res.status(HTTP_STATUS.FORBIDDEN).json({
        success: false,
        code: "ACCOUNT_DEACTIVATED",
        identifier: req.body.identifier,
       
        accountActionToken: tokenService.generateAccountActionToken(error.userId),
        message: error.message,
      });
    }

    next(error);
  }
};
export const logout = async (req, res, next) => {
  try {
    await authService.logout(req.userId);
    
    res.clearCookie('refreshToken');
    res.status(HTTP_STATUS.OK).json({
      success: true,
      message: MESSAGES.LOGOUT_SUCCESS
    });
  } catch (error) {
    next(error);
  }
};

export const refreshToken = async (req, res, next) => {
  try {
    const refreshToken = req.cookies.refreshToken || req.body.refreshToken;
    
    if (!refreshToken) {
      res.clearCookie("refreshToken", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
      });

      return res.status(HTTP_STATUS.UNAUTHORIZED).json({
        success: false,
        code: "SESSION_EXPIRED",
        message: "Your session has expired. Please sign in again."
      });
    }

    const result = await authService.refreshToken(refreshToken);
    res.status(HTTP_STATUS.OK).json({
      success: true,
      data: result
    });
  } catch (error) {
    res.clearCookie("refreshToken", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
    });

    return res.status(HTTP_STATUS.UNAUTHORIZED).json({
      success: false,
      code: "SESSION_EXPIRED",
      message: "Your session has expired. Please sign in again.",
    });
  }
};

export const generateOTP = async (req, res, next) => {
  try {
    const { identifier } = req.body;
    const result = await authService.generateOTP(identifier);
    res.status(HTTP_STATUS.OK).json({
      success: true,
      message: result.message
    });
  } catch (error) {
    next(error);
  }
};

export const verifyOTP = async (req, res, next) => {
  try {
    const { identifier, otp } = req.body;
    const result = await authService.verifyOTP(identifier, otp);
    res.status(HTTP_STATUS.OK).json({
      success: true,
      message: result.message,
      data: { resetToken: result.resetToken }
    });
  } catch (error) {
    next(error);
  }
};

export const resetPassword = async (req, res, next) => {
  try {
    const { identifier, newPassword, resetToken } = req.body;
    const result = await authService.resetPassword(identifier, newPassword, resetToken);
    res.status(HTTP_STATUS.OK).json({
      success: true,
      message: result.message
    });
  } catch (error) {
    next(error);
  }
};

export const getProfile = async (req, res, next) => {
  try {
    const user = await authService.getProfile(req.userId);
    res.status(HTTP_STATUS.OK).json({
      success: true,
      data: user
    });
  } catch (error) {
    next(error);
  }
};

export const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    const result = await authService.changePassword(
      req.userId,
      currentPassword,
      newPassword
    );

    res.status(HTTP_STATUS.OK).json({
      success: true,
      message: result.message,
    });
  } catch (error) {
    next(error);
  }
};

export const updateSocialProfiles = async (req, res, next) => {
  try {
    const user = await authService.updateSocialProfiles(
      req.userId,
      req.body
    );

    res.status(200).json({
      success: true,
      message: "Social profiles updated successfully.",
      data: user,
    });
  } catch (error) {
    next(error);
  }
};
