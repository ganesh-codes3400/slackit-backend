import { validateRegister, validateLogin, validateOTP, validateResetPassword, validateChangePassword } from '../validations/authValidation.js';
import {
  validateBusinessCreate,
  validateBusinessUpdate,
} from '../validations/businessValidation.js';
import { validateProduct } from '../validations/productValidation.js';
import { validateService } from '../validations/serviceValidation.js';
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

export const validateChangePasswordInput = (req, res, next) => {
  const { isValid, errors } = validateChangePassword(req.body);
  if (!isValid) {
    return res.status(HTTP_STATUS.BAD_REQUEST).json({
      success: false,
      message: "Invalid password change request.",
      errors,
    });
  }
  return next();
};

export const validateCreateBusiness = (req, res, next) => {
  const { isValid, errors } = validateBusinessCreate(req.body, req.file);

  if (!isValid) {
    return res.status(HTTP_STATUS.BAD_REQUEST).json({
      success: false,
      errors,
    });
  }

  next();
};

export const validateUpdateBusiness = (req, res, next) => {
  const { isValid, errors } = validateBusinessUpdate(req.body, req.file);

  if (!isValid) {
    return res.status(HTTP_STATUS.BAD_REQUEST).json({
      success: false,
      errors,
    });
  }

  next();
};

export const validateProductInput = (req, res, next) => {
  const errors = validateProduct(req.body || {});

  if (Object.keys(errors).length > 0) {
    return res.status(HTTP_STATUS.BAD_REQUEST).json({
      success: false,
      message: "Invalid product data",
      errors,
    });
  }

  next();
};

export const validateServiceInput = (req, res, next) => {
  const errors = validateService(req.body || {});

  if (Object.keys(errors).length > 0) {
    return res.status(HTTP_STATUS.BAD_REQUEST).json({
      success: false,
      message: "Invalid service data",
      errors,
    });
  }

  next();
};
