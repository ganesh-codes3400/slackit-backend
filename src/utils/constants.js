export const ROLES = {
  USER: 'USER',
  ADMIN: 'ADMIN',
  SUPER_ADMIN: 'SUPER_ADMIN',
  INSTRUCTOR: 'INSTRUCTOR'
};

export const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  INTERNAL_SERVER: 500
};

export const MESSAGES = {
  USER_EXISTS: 'User already exists with this email, username, or mobile number',
  USER_NOT_FOUND: 'User not found',
  INVALID_CREDENTIALS: 'Invalid credentials',
  INVALID_TOKEN: 'Invalid or expired token',
  INVALID_OTP: 'Invalid or expired OTP',
  OTP_SENT: 'OTP sent successfully to your email',
  OTP_VERIFIED: 'OTP verified successfully',
  PASSWORD_RESET: 'Password reset successfully',
  LOGIN_SUCCESS: 'Login successful',
  REGISTER_SUCCESS: 'Registration successful',
  LOGOUT_SUCCESS: 'Logout successful',
  EMAIL_REQUIRED: 'Email is required',
  EMAIL_INVALID: 'Invalid email format',
  USERNAME_REQUIRED: 'Username is required',
  USERNAME_INVALID: 'Username must be 3-40 characters (alphanumeric and underscore only)',
  MOBILE_REQUIRED: 'Mobile number is required',
  MOBILE_INVALID: 'Invalid mobile number (must be 10 digits)',
  PASSWORD_REQUIRED: 'Password is required',
  PASSWORD_MIN_LENGTH: 'Password must be at least 6 characters',
  FULLNAME_REQUIRED: 'Full name is required'
};