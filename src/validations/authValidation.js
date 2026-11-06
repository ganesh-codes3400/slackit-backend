import { validateEmail, validateMobile, validateUsername, validatePassword, validateFullName } from '../utils/validators.js';
import { MESSAGES } from '../utils/constants.js';

export const validateRegister = (data) => {
  const errors = {};
  const validGenders = ['MALE', 'FEMALE', 'OTHER', 'NOT_DISCLOSED'];

  if (!data || typeof data !== 'object') {
    errors.body = 'Request body is required';
    return {
      isValid: false,
      errors
    };
  }

  if (!data.fullName || !validateFullName(data.fullName)) {
    errors.fullName = MESSAGES.FULLNAME_REQUIRED;
  }

  if (!data.userName || !validateUsername(data.userName)) {
    errors.userName = MESSAGES.USERNAME_INVALID;
  }

  if (!data.email || !validateEmail(data.email)) {
    errors.email = MESSAGES.EMAIL_INVALID;
  }

  if (!data.mobileNumber || !validateMobile(data.mobileNumber)) {
    errors.mobileNumber = MESSAGES.MOBILE_INVALID;
  }

  if (!data.password || !validatePassword(data.password)) {
    errors.password = MESSAGES.PASSWORD_MIN_LENGTH;
  }

  if (!validGenders.includes(data.gender)) {
    errors.gender = 'Please select a valid gender option';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors
  };
};

export const validateLogin = (data) => {
  const errors = {};

  if (!data.identifier || data.identifier.trim().length === 0) {
    errors.identifier = 'Email, username, or mobile number is required';
  }

  if (!data.password || !validatePassword(data.password)) {
    errors.password = MESSAGES.PASSWORD_MIN_LENGTH;
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors
  };
};

export const validateOTP = (data) => {
  const errors = {};

  if (!data.identifier || data.identifier.trim().length === 0) {
    errors.identifier =
      "Email, Username or Mobile Number is required";
  }

  if (!data.otp || !/^\d{6}$/.test(data.otp)) {
    errors.otp = "OTP must be 6 digits";
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors
  };
};

export const validateResetPassword = (data) => {
  const errors = {};

  if (!data.identifier || data.identifier.trim().length === 0) {
  errors.identifier =
    "Email, Username or Mobile Number is required";
}

  if (!data.newPassword || !validatePassword(data.newPassword)) {
    errors.newPassword = MESSAGES.PASSWORD_MIN_LENGTH;
  }

  if (!data.resetToken) {
    errors.resetToken = 'Reset token is required';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors
  };
};

export const validateChangePassword = (data) => {
  const errors = {};

  if (!data || typeof data !== "object") {
    return { isValid: false, errors: { body: "Request body is required" } };
  }
  if (typeof data.currentPassword !== "string" || !data.currentPassword) {
    errors.currentPassword = "Current password is required";
  }
  if (
    typeof data.newPassword !== "string" ||
    data.newPassword.length < 8 ||
    !/[A-Z]/.test(data.newPassword) ||
    !/[0-9]/.test(data.newPassword)
  ) {
    errors.newPassword =
      "New password must be at least 8 characters and include an uppercase letter and a number";
  }

  return { isValid: Object.keys(errors).length === 0, errors };
};