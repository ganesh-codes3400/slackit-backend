import express from "express";
import rateLimit from "express-rate-limit";
import {
  adminLogin,
  adminLogout,
  getAdminSession,
  changeAdminPassword,
} from "../controllers/adminAuthController.js";
import {
  validateAdminLogin,
} from "../validations/adminAuthValidation.js";
import { authenticate, authorize } from "../middlewares/auth.js";
import { ROLES } from "../utils/constants.js";
import { captureAdminAuditEvent } from "../middlewares/adminAudit.js";
import { validateChangePasswordInput } from "../middlewares/validation.js";

const router = express.Router();

const adminLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many sign-in attempts. Try again later.",
  },
});

router.post(
  "/login",
  /*
    #swagger.tags = ['Admin Authentication']
    #swagger.summary = 'Sign in an active Admin or Superadmin'
    #swagger.description = 'Signs in an active ADMIN or SUPER_ADMIN account. Public administrator registration is not available.'
    #swagger.security = []
    #swagger.requestBody = {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            required: ['email', 'password'],
            properties: {
              email: { type: 'string', format: 'email', example: 'admin@example.com' },
              password: { type: 'string', format: 'password', minLength: 8, maxLength: 128, example: 'Admin@123' }
            }
          }
        }
      }
    }
    #swagger.responses[200] = { description: 'Admin signed in. Refresh token is set as an HttpOnly cookie.' }
    #swagger.responses[400] = { description: 'Invalid login request' }
    #swagger.responses[401] = { description: 'Invalid credentials' }
    #swagger.responses[429] = { description: 'Too many sign-in attempts' }
  */
  adminLoginLimiter,
  validateAdminLogin,
  adminLogin,
);

// All routes below this point require an active ADMIN or SUPER_ADMIN session.
router.use(authenticate, authorize(ROLES.ADMIN, ROLES.SUPER_ADMIN), captureAdminAuditEvent);

router.get(
  "/me",
  /*
    #swagger.tags = ['Admin Authentication']
    #swagger.summary = 'Get the current administrator session'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.responses[200] = { description: 'Current admin identity', schema: { success: true, data: { user: { id: 'user-id', fullName: 'SlackIt Admin', userName: 'slackit_admin', email: 'admin@example.com', role: 'ADMIN' } } } }
    #swagger.responses[401] = { description: 'Missing, invalid, expired, or inactive session' }
    #swagger.responses[403] = { description: 'The signed-in user is not an administrator' }
  */
  getAdminSession,
);
router.patch(
  "/change-password",
  validateChangePasswordInput,
  changeAdminPassword,
);
router.post(
  "/logout",
  /*
    #swagger.tags = ['Admin Authentication']
    #swagger.summary = 'Sign out the current administrator'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.responses[200] = { description: 'Refresh session revoked and cookie cleared', schema: { success: true, message: 'Signed out successfully.' } }
    #swagger.responses[401] = { description: 'Missing, invalid, expired, or inactive session' }
    #swagger.responses[403] = { description: 'The signed-in user is not an administrator' }
  */
  adminLogout,
);

export default router;