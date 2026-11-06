import express from "express";
import rateLimit from "express-rate-limit";
import {
  exportAdminManagementCsvController,
  getAdminManagementAdminController,
  getAdminManagementStatsController,
  listAdminManagementAdminsController,
  setAdminManagementStatusController,
  updateAdminManagementAdminController,
  acceptAdminInvitationController,
  changeAdminRoleController,
  createAdminAccountController,
  inviteAdminController,
  resendAdminInvitationController,
} from "../controllers/adminManagementController.js";
import { authenticate, authorize } from "../middlewares/auth.js";
import { ROLES } from "../utils/constants.js";
import { captureAdminAuditEvent } from "../middlewares/adminAudit.js";

const router = express.Router();
const superAdminOnly = [
  authenticate,
  authorize(ROLES.SUPER_ADMIN),
  captureAdminAuditEvent,
];
const invitationAcceptanceLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
});

router.post(
  "/invitations/accept",
  invitationAcceptanceLimiter,
  /*
    #swagger.tags = ['Admin Management']
    #swagger.summary = 'Accept an administrator invitation'
    #swagger.description = 'Creates an active administrator account from a valid, single-use 48-hour invitation token.'
    #swagger.security = []
    #swagger.responses[201] = { description: 'Administrator account activated' }
    #swagger.responses[409] = { description: 'Email or mobile number already in use' }
    #swagger.responses[410] = { description: 'Invitation expired or already used' }
  */
  acceptAdminInvitationController,
);

router.get(
  "/export.csv",
  ...superAdminOnly,
  /*
    #swagger.tags = ['Admin Management']
    #swagger.summary = 'Export administrator accounts as CSV'
    #swagger.description = 'Exports existing ADMIN accounts using the supplied search and status filters. CSV formula values are escaped.'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.parameters['search'] = { in: 'query', type: 'string', maxLength: 100 }
    #swagger.parameters['status'] = { in: 'query', type: 'string', enum: ['ALL', 'ACTIVE', 'SUSPENDED', 'BLOCKED'], default: 'ALL' }
    #swagger.responses[200] = { description: 'CSV stream' }
    #swagger.responses[400] = { description: 'Invalid export filters' }
  */
  exportAdminManagementCsvController,
);

router.get(
  "/stats",
  ...superAdminOnly,
  /*
    #swagger.tags = ['Admin Management']
    #swagger.summary = 'Get administrator account statistics'
    #swagger.description = 'Returns counts for ADMIN and SUPER_ADMIN accounts, including active, inactive, and blocked accounts.'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.responses[200] = { description: 'Administrator account counts' }
  */
  getAdminManagementStatsController,
);

router.get(
  "/",
  ...superAdminOnly,
  /*
    #swagger.tags = ['Admin Management']
    #swagger.summary = 'List administrator and Superadmin accounts'
    #swagger.description = 'Supports case-insensitive name/email search, status filtering, and pagination.'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.parameters['search'] = { in: 'query', type: 'string', maxLength: 100 }
    #swagger.parameters['status'] = { in: 'query', type: 'string', enum: ['ALL', 'ACTIVE', 'SUSPENDED', 'BLOCKED'], default: 'ALL' }
    #swagger.parameters['page'] = { in: 'query', type: 'integer', minimum: 1, default: 1 }
    #swagger.parameters['limit'] = { in: 'query', type: 'integer', minimum: 1, maximum: 100, default: 10 }
    #swagger.responses[200] = { description: 'Administrator rows and pagination metadata' }
    #swagger.responses[400] = { description: 'Invalid query parameters' }
  */
  listAdminManagementAdminsController,
);

router.post(
  "/admins",
  ...superAdminOnly,
  /*
    #swagger.tags = ['Admin Management']
    #swagger.summary = 'Create an administrator account'
    #swagger.description = 'Creates an active account with a temporary password and requires password change at first sign-in.'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.responses[201] = { description: 'Administrator account created' }
    #swagger.responses[409] = { description: 'Email or mobile number already in use' }
  */
  createAdminAccountController,
);

router.post(
  "/invitations",
  ...superAdminOnly,
  /*
    #swagger.tags = ['Admin Management']
    #swagger.summary = 'Invite an administrator by email'
    #swagger.description = 'Sends a single-use registration link that expires after 48 hours.'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.responses[201] = { description: 'Invitation email sent' }
    #swagger.responses[503] = { description: 'Invitation email could not be sent' }
  */
  inviteAdminController,
);

router.post(
  "/:id/invitation",
  ...superAdminOnly,
  /*
    #swagger.tags = ['Admin Management']
    #swagger.summary = 'Resend an administrator password-setup invitation'
    #swagger.description = 'Issues a new single-use invitation for an active account that still requires password setup.'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.responses[200] = { description: 'Invitation resent' }
    #swagger.responses[404] = { description: 'No eligible administrator account found' }
    #swagger.responses[503] = { description: 'Invitation email could not be sent' }
  */
  resendAdminInvitationController,
);

router.patch(
  "/:id/role",
  ...superAdminOnly,
  /*
    #swagger.tags = ['Admin Management']
    #swagger.summary = 'Change an administrator role'
    #swagger.description = 'Only a Superadmin can change roles. The final active Superadmin cannot be demoted.'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.responses[200] = { description: 'Administrator role changed' }
    #swagger.responses[409] = { description: 'The last active Superadmin cannot be demoted' }
  */
  changeAdminRoleController,
);

router.get(
  "/:id",
  ...superAdminOnly,
  /*
    #swagger.tags = ['Admin Management']
    #swagger.summary = 'Get administrator account details'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.responses[200] = { description: 'Safe administrator account details' }
    #swagger.responses[404] = { description: 'Administrator account not found' }
  */
  getAdminManagementAdminController,
);

router.patch(
  "/:id",
  ...superAdminOnly,
  /*
    #swagger.tags = ['Admin Management']
    #swagger.summary = 'Update an administrator display name'
    #swagger.description = 'Email and role changes are not supported here. Email changes must follow the account verification flow.'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.requestBody = {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            required: ['fullName'],
            properties: { fullName: { type: 'string', minLength: 1, maxLength: 100 } }
          }
        }
      }
    }
    #swagger.responses[200] = { description: 'Administrator updated' }
    #swagger.responses[400] = { description: 'Invalid display name' }
    #swagger.responses[404] = { description: 'Administrator account not found' }
  */
  updateAdminManagementAdminController,
);

router.patch(
  "/:id/status",
  ...superAdminOnly,
  /*
    #swagger.tags = ['Admin Management']
    #swagger.summary = 'Suspend or restore an administrator account'
    #swagger.description = 'Blocked accounts must be unblocked through user moderation.'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.requestBody = {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            required: ['isActive'],
            properties: { isActive: { type: 'boolean' } }
          }
        }
      }
    }
    #swagger.responses[200] = { description: 'Administrator status updated' }
    #swagger.responses[400] = { description: 'Invalid status' }
    #swagger.responses[404] = { description: 'Administrator account not found' }
    #swagger.responses[409] = { description: 'Administrator account is blocked and must be unblocked through user moderation' }
  */
  setAdminManagementStatusController,
);

export default router;
