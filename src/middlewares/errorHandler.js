import { HTTP_STATUS } from '../utils/constants.js';

export const errorHandler = (err, req, res, next) => {
  if (err.name === 'BusinessDuplicateFieldError') {
    return res.status(HTTP_STATUS.CONFLICT).json({
      success: false,
      message: err.message,
      field: err.field,
      errors: err.fieldErrors,
    });
  }

  if (err.name === 'MulterError') {
    return res.status(HTTP_STATUS.BAD_REQUEST).json({
      success: false,
      message:
        err.code === 'LIMIT_FILE_SIZE'
          ? 'Logo must be 10 MB or smaller'
          : 'Invalid logo upload'
    });
  }

if (err.code === 'P2002') {
    const target = Array.isArray(err.meta?.target)
      ? err.meta.target.join(' ')
      : String(err.meta?.target || '');
    const duplicateField = Object.keys({
      businessUserName: true,
      email: true,
      phone: true,
    }).find((field) => target.toLowerCase().includes(field.toLowerCase()));
    const fieldLabels = {
      businessUserName: 'Business username',
      email: 'Business email',
      phone: 'Business mobile number',
    };
    const message = duplicateField
      ? `${fieldLabels[duplicateField]} is already in use.`
      : 'Duplicate entry found';
    return res.status(HTTP_STATUS.CONFLICT).json({
      success: false,
      message,
      ...(duplicateField
        ? {
            field: duplicateField,
            errors: { [duplicateField]: message },
          }
        : { field: err.meta?.target?.[0] }),
    });
  }

  if (err.code === 'P2025') {
    return res.status(HTTP_STATUS.NOT_FOUND).json({
      success: false,
      message: 'Record not found'
    });
  }

  if (err.code === 'P2003') {
    return res.status(HTTP_STATUS.BAD_REQUEST).json({
      success: false,
      message: 'A referenced template or business does not exist or is not available to this user',
    });
  }

  if (err.name === 'PrismaClientValidationError') {
    if (process.env.NODE_ENV !== 'production') {
      console.error('Prisma request validation failed:', err.message);
    }
    return res.status(HTTP_STATUS.BAD_REQUEST).json({
      success: false,
      message: 'Invalid request data'
    });
  }

 if (err.name === 'JsonWebTokenError') {
    return res.status(HTTP_STATUS.UNAUTHORIZED).json({
      success: false,
      message: 'Invalid token'
    });
  }

  if (err.name === 'TokenExpiredError') {
    return res.status(HTTP_STATUS.UNAUTHORIZED).json({
      success: false,
      message: 'Token expired'
    });
  }
  const statusCode = err.statusCode || HTTP_STATUS.INTERNAL_SERVER;
  if (statusCode >= HTTP_STATUS.INTERNAL_SERVER) {
    console.error("Unhandled API error:", {
      method: req.method,
      path: req.originalUrl?.split("?")[0],
      name: err.name,
      code: err.code,
      message: err.message,
      stack: err.stack,
    });
  }
  const message =
    statusCode >= HTTP_STATUS.INTERNAL_SERVER
      ? 'Internal server error'
      : err.message || 'Request failed';

  return res.status(statusCode).json({
    success: false,
    message,
    ...(Array.isArray(err.priceChanges)
      ? { priceChanges: err.priceChanges }
      : {}),
  });
};
