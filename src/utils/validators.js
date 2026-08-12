import validator from 'validator';

export const validateEmail = (email) => {
  return validator.isEmail(email);
};

export const validateMobile = (mobile) => {
  return /^\d{10}$/.test(mobile);
};

export const validateUsername = (username) => {
  return /^[a-z0-9_]{3,40}$/.test(username);
};

export const validatePassword = (password) => {
  return password.length >= 6;
};

export const validateFullName = (name) => {
  return name.trim().length >= 2;
};