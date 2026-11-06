import express from "express";
import {
  getAdminBusinesses,
  getAdminBusinessById,
  getAdminBusinessStats,
  updateAdminBusinessStatus,
  createAdminBusinessExportJob,
  getAdminBusinessExportStatus,
  downloadAdminBusinessExport,
} from "../controllers/businessController.js";
import { authenticate, authorize } from "../middlewares/auth.js";
import { ROLES } from "../utils/constants.js";
import { captureAdminAuditEvent } from "../middlewares/adminAudit.js";

const router = express.Router();
const adminOnly = [
  authenticate,
  authorize(ROLES.ADMIN),
  captureAdminAuditEvent,
];

router.post(
  "/exports",
  ...adminOnly,
  /*
    #swagger.tags = ['Admin Businesses']
    #swagger.summary = 'Queue a CSV export of admin businesses'
    #swagger.description = 'Accepts the same search, status, and category filters as the business list. CSV files are retained for 48 hours after completion.'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.requestBody = {
      required: false,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            properties: {
              search: { type: 'string', minLength: 3, maxLength: 100 },
              status: { type: 'string', enum: ['ALL', 'ACTIVE', 'SUSPENDED', 'UNDER_REVIEW'], default: 'ALL' },
              category: { type: 'string', maxLength: 100 }
            }
          }
        }
      }
    }
    #swagger.responses[202] = { description: 'Export queued' }
    #swagger.responses[400] = { description: 'Invalid export filters' }
  */
  createAdminBusinessExportJob,
);

router.get(
  "/exports/:jobId",
  ...adminOnly,
  /*
    #swagger.tags = ['Admin Businesses']
    #swagger.summary = 'Get the status of an admin business export'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.responses[200] = { description: 'Export state and download URL when ready' }
    #swagger.responses[404] = { description: 'Export job not found for this administrator' }
    #swagger.responses[410] = { description: 'Export expired' }
  */
  getAdminBusinessExportStatus,
);

router.get(
  "/exports/:jobId/download",
  ...adminOnly,
  /*
    #swagger.tags = ['Admin Businesses']
    #swagger.summary = 'Download a completed admin business CSV export'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.responses[200] = { description: 'CSV file' }
    #swagger.responses[404] = { description: 'Export job not found for this administrator' }
    #swagger.responses[409] = { description: 'Export is not ready' }
    #swagger.responses[410] = { description: 'Export file expired or unavailable' }
  */
  downloadAdminBusinessExport,
);

router.get(
  "/stats",
  ...adminOnly,
  /*
    #swagger.tags = ['Admin Businesses']
    #swagger.summary = 'Get business admin statistics'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.responses[200] = { description: 'Counts for total, active, suspended, and review businesses' }
  */
  getAdminBusinessStats,
);

router.get(
  "/",
  ...adminOnly,
  /*
    #swagger.tags = ['Admin Businesses']
    #swagger.summary = 'List businesses for the admin dashboard'
    #swagger.description = 'Supports search, category filtering, status filtering, and hybrid pagination. Numbered pages are limited to pages 1-50; use nextCursor for deeper pagination. Businesses deleted by their owner are excluded.'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.parameters['search'] = { in: 'query', type: 'string', description: 'Optional; minimum 3 characters, maximum 100' }
    #swagger.parameters['status'] = { in: 'query', type: 'string', enum: ['ALL', 'ACTIVE', 'SUSPENDED', 'UNDER_REVIEW'], default: 'ALL' }
    #swagger.parameters['category'] = { in: 'query', type: 'string', description: 'Optional category match' }
    #swagger.parameters['page'] = { in: 'query', type: 'integer', description: 'Numbered page from 1 to 50', default: 1 }
    #swagger.parameters['limit'] = { in: 'query', type: 'integer', description: 'Rows per page from 1 to 100', default: 10 }
    #swagger.parameters['cursor'] = { in: 'query', type: 'string', description: 'nextCursor returned by the previous response; do not combine with page greater than 1' }
    #swagger.responses[200] = { description: 'Admin business list and pagination metadata' }
    #swagger.responses[400] = { description: 'Invalid filters or cursor' }
  */
  getAdminBusinesses,
);

router.get(
  "/:id",
  ...adminOnly,
  /*
    #swagger.tags = ['Admin Businesses']
    #swagger.summary = 'Get business details for admin review'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.responses[200] = { description: 'Safe business details with owner summary and counts' }
    #swagger.responses[404] = { description: 'Business not found' }
  */
  getAdminBusinessById,
);

router.patch(
  "/:id/status",
  ...adminOnly,
  /*
    #swagger.tags = ['Admin Businesses']
    #swagger.summary = 'Set business moderation status'
    #swagger.description = 'Status is stored independently from the business owner soft-delete flag. Set ACTIVE to reactivate, SUSPENDED to suspend, or UNDER_REVIEW to return it to review.'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.requestBody = {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            required: ['status'],
            properties: {
              status: { type: 'string', enum: ['ACTIVE', 'SUSPENDED', 'UNDER_REVIEW'], example: 'SUSPENDED' },
              reason: { type: 'string', maxLength: 1000, example: 'Violation of platform policies' }
            }
          }
        }
      }
    }
    #swagger.responses[200] = { description: 'Business status updated' }
    #swagger.responses[400] = { description: 'Invalid payload' }
    #swagger.responses[404] = { description: 'Business not found' }
  */
  updateAdminBusinessStatus,
);

export default router;
