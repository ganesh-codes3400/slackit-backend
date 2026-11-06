import express from "express";
import {
  getProfile,
  updateProfile,
  requestEmailChange,
  verifyEmailChange,
  uploadProfileImage,
  deleteProfileImage,
  changePassword,
  getAllUsers,
  updateAdminUserStatus,
  createAdminUserExportJob,
  getAdminUserExportStatus,
  downloadAdminUserExport,
  getUserById,
  deleteUser,
  activateUser,
  verifyUser,
  searchUsers,
  getUserStats,
  getUserByUsername,
  toggleFollowUser,
  deactivateMyAccount,
  reactivateMyAccount,
  permanentlyDeleteMyAccount,
  getPrivacySettings,
  updatePrivacySettings,
} from "../controllers/userController.js";
import {
  getNotificationSettings,
  updateNotificationSettings,
  unsubscribeAllNotifications,
} from "../controllers/notificationController.js";
import { authenticate, authenticateForAccountDeletion, authorize } from "../middlewares/auth.js";
import { optionalAuthenticate } from "../middlewares/optionalAuth.js";
import { ROLES } from "../utils/constants.js";
import upload from "../middlewares/upload.js";
import { captureAdminAuditEvent } from "../middlewares/adminAudit.js";

const router = express.Router();
const adminOnly = [
  authenticate,
  authorize(ROLES.ADMIN),
  captureAdminAuditEvent,
];
router.patch("/profile/reactivate", reactivateMyAccount);
router.get("/profile", authenticate, getProfile);
router.put("/profile", authenticate, updateProfile);
router.post("/profile/email-change/request", authenticate, requestEmailChange);
router.post("/profile/email-change/verify", authenticate, verifyEmailChange);
router.post("/change-password", authenticate, changePassword);
router.post(
  "/profile/image",
  authenticate,
  upload.single("profileImage"),
  uploadProfileImage
);
router.delete("/profile/image", authenticate, deleteProfileImage);
router.delete("/profile/deactivate", authenticate, deactivateMyAccount);
router.delete("/profile/delete", authenticateForAccountDeletion, permanentlyDeleteMyAccount);

router.get("/profile/privacy", authenticate, getPrivacySettings);
router.patch("/profile/privacy", authenticate, updatePrivacySettings);

router.get(
  "/profile/notifications",
  authenticate,
  getNotificationSettings
);
router.patch(
  "/profile/notifications",
  authenticate,
  updateNotificationSettings
);
router.patch(
  "/profile/notifications/unsubscribe-all",
  authenticate,
  unsubscribeAllNotifications
);
router.post(
  "/exports",
  ...adminOnly,
  /*
    #swagger.tags = ['Admin Users']
    #swagger.summary = 'Queue a CSV export of admin users'
    #swagger.description = 'Accepts the same search, status, and role filters as the user list. CSV files are retained for 48 hours after completion.'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.requestBody = {
      required: false,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            properties: {
              search: { type: 'string', minLength: 3, maxLength: 100 },
              status: { type: 'string', enum: ['ALL', 'ACTIVE', 'BLOCKED', 'INACTIVE'], default: 'ALL' },
              role: { type: 'string', enum: ['ALL', 'USER', 'BUSINESS', 'INSTRUCTOR', 'ADMIN'], default: 'ALL' }
            }
          }
        }
      }
    }
    #swagger.responses[202] = { description: 'Export queued', schema: { success: true, message: 'User export queued.', data: { id: 'job-id', status: 'QUEUED', createdAt: '2026-01-01T00:00:00.000Z', expiresAt: '2026-01-03T00:00:00.000Z' } } }
    #swagger.responses[400] = { description: 'Invalid export filters' }
    #swagger.responses[401] = { description: 'Authentication required' }
    #swagger.responses[403] = { description: 'Admin access required' }
  */
  createAdminUserExportJob,
);
router.get(
  "/exports/:jobId",
  ...adminOnly,
  /*
    #swagger.tags = ['Admin Users']
    #swagger.summary = 'Get the status of an admin user export'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.responses[200] = { description: 'Export state and download URL when ready' }
    #swagger.responses[404] = { description: 'Export job not found for this administrator' }
    #swagger.responses[410] = { description: 'Export expired' }
  */
  getAdminUserExportStatus,
);
router.get(
  "/exports/:jobId/download",
  ...adminOnly,
  /*
    #swagger.tags = ['Admin Users']
    #swagger.summary = 'Download a completed admin user CSV export'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.responses[200] = { description: 'CSV file' }
    #swagger.responses[404] = { description: 'Export job not found for this administrator' }
    #swagger.responses[409] = { description: 'Export is not ready' }
    #swagger.responses[410] = { description: 'Export file expired or unavailable' }
  */
  downloadAdminUserExport,
);
router.get(
  "/stats",
  ...adminOnly,
  /*
    #swagger.tags = ['Admin Users']
    #swagger.summary = 'Get admin user dashboard statistics'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.responses[200] = { description: 'Exact user totals including active, blocked, inactive, verified, unverified, and new this month' }
  */
  getUserStats,
);
router.get("/search", ...adminOnly, searchUsers);
router.get(
  "/",
  ...adminOnly,
  /*
    #swagger.tags = ['Admin Users']
    #swagger.summary = 'List users with combined filters and hybrid pagination'
    #swagger.description = 'Numbered pages are limited to pages 1-50. Use nextCursor for deeper cursor navigation. BUSINESS means the user owns a non-deleted business. Search is a case-insensitive substring with a minimum length of 3.'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.parameters['search'] = { in: 'query', type: 'string', description: 'Optional; minimum 3 characters, maximum 100' }
    #swagger.parameters['status'] = { in: 'query', type: 'string', enum: ['ALL', 'ACTIVE', 'BLOCKED', 'INACTIVE'] }
    #swagger.parameters['role'] = { in: 'query', type: 'string', enum: ['ALL', 'USER', 'BUSINESS', 'INSTRUCTOR', 'ADMIN'] }
    #swagger.parameters['page'] = { in: 'query', type: 'integer', description: 'Numbered page from 1 to 50' }
    #swagger.parameters['limit'] = { in: 'query', type: 'integer', description: 'Rows per page from 5 to 100' }
    #swagger.parameters['cursor'] = { in: 'query', type: 'string', description: 'Cursor from previous response; switches to cursor pagination' }
    #swagger.responses[200] = { description: 'Safe user summaries and pagination metadata' }
    #swagger.responses[400] = { description: 'Invalid filters or cursor' }
  */
  getAllUsers,
);
router.get(
  "/:id",
  ...adminOnly,
  /*
    #swagger.tags = ['Admin Users']
    #swagger.summary = 'Get safe admin details for a user'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.responses[200] = { description: 'Safe user details; password, tokens, OTPs, and security fingerprints are excluded' }
    #swagger.responses[404] = { description: 'User not found' }
  */
  getUserById,
);
router.delete("/:id", ...adminOnly, deleteUser);
router.post("/:id/activate", ...adminOnly, activateUser);
router.post("/:id/verify", ...adminOnly, verifyUser);
router.patch(
  "/:id/status",
  ...adminOnly,
  /*
    #swagger.tags = ['Admin Users']
    #swagger.summary = 'Block or unblock a user and revoke refresh sessions'
    #swagger.description = 'Blocked users cannot sign in, refresh sessions, or call authenticated APIs. Administrator accounts cannot be changed through this endpoint.'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.requestBody = {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            required: ['blocked'],
            properties: {
              blocked: { type: 'boolean', example: true },
              reason: { type: 'string', maxLength: 1000, example: 'Policy violation' }
            }
          }
        }
      }
    }
    #swagger.responses[200] = { description: 'User status updated' }
    #swagger.responses[400] = { description: 'Invalid request body' }
    #swagger.responses[403] = { description: 'Target is an administrator' }
    #swagger.responses[404] = { description: 'User not found' }
  */
  updateAdminUserStatus,
);
router.post("/profile/:username/follow", authenticate, toggleFollowUser);
router.delete("/profile/:username/follow", authenticate, toggleFollowUser);
router.get("/profile/:username", optionalAuthenticate, getUserByUsername);

export default router;
