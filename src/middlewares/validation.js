import { validateRegister, validateLogin, validateOTP, validateResetPassword } from '../validations/authValidation.js';
import { HTTP_STATUS } from '../utils/constants.js';

export const validateRegistration = (req, res, next) => {
  const { isValid, errors } = validateRegister(req.body);
  
  if (!isValid) {
    return res.status(HTTP_STATUS.BAD_REQUEST).json({
      success: false,
      errors
    });
  }
  
  next();
};

export const validateLoginInput = (req, res, next) => {
  const { isValid, errors } = validateLogin(req.body);
  
  if (!isValid) {
    return res.status(HTTP_STATUS.BAD_REQUEST).json({
      success: false,
      errors
    });
  }
  
  next();
};

export const validateOTPInput = (req, res, next) => {
  const { isValid, errors } = validateOTP(req.body);
  
  if (!isValid) {
    return res.status(HTTP_STATUS.BAD_REQUEST).json({
      success: false,
      errors
    });
  }
  
  next();
};

export const validateResetPasswordInput = (req, res, next) => {
  const { isValid, errors } = validateResetPassword(req.body);
  
  if (!isValid) {
    return res.status(HTTP_STATUS.BAD_REQUEST).json({
      success: false,
      errors
    });
  }
  
  next();
};