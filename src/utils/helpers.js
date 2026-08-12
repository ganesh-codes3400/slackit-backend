import bcrypt from 'bcryptjs';

export const hashPassword = async (password) => {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
};

export const comparePassword = async (password, hashedPassword) => {
  return bcrypt.compare(password, hashedPassword);
};

export const generateOTP = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

export const isEmail = (value) => {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
};

export const isMobile = (value) => {
  return /^\d{10}$/.test(value);
};

export const isUsername = (value) => {
  return /^[a-zA-Z0-9_]{3,20}$/.test(value);
};

export const sanitizeUser = (user) => {
  const { password, refreshToken, resetToken, resetTokenExpiry, otp, otpExpiry, ...sanitized } = user;
  return sanitized;
};

export const generateRandomString = (length = 32) => {
  return crypto.randomBytes(length).toString('hex');
};