import express from "express";
import {
  createAdminAdvertisementExportController,
  downloadAdminAdvertisementExportController,
  getAdminAdvertisementByIdController,
  getAdminAdvertisementExportStatusController,
  getAdminAdvertisementStatsController,
  getAdminAdvertisements,
  updateAdminAdvertisementStatusController,
} from "../controllers/adminAdvertisementController.js";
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
    #swagger.tags = ['Admin Advertisements']
    #swagger.summary = 'Queue a CSV export of admin advertisements'
    #swagger.description = 'Payment, spend, and engagement fields are omitted because those data are not tracked.'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.requestBody = {
      required: false,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            properties: {
              search: { type: 'string', minLength: 3, maxLength: 100 },
              status: { type: 'string', enum: ['ALL', 'DRAFT', 'ACTIVE', 'SCHEDULED', 'PAUSED', 'INACTIVE', 'STOPPED', 'COMPLETED'], default: 'ALL' },
              type: { type: 'string', enum: ['ALL', 'PRODUCT', 'SERVICE'], default: 'ALL' },
              period: { type: 'string', enum: ['ALL', 'UPCOMING', 'PAST'], default: 'ALL' }
            }
          }
        }
      }
    }
    #swagger.responses[202] = { description: 'Export queued' }
    #swagger.responses[400] = { description: 'Invalid export filters' }
  */
  createAdminAdvertisementExportController,
);

router.get(
  "/exports/:jobId",
  ...adminOnly,
  /*
    #swagger.tags = ['Admin Advertisements']
    #swagger.summary = 'Get admin advertisement export status'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.responses[200] = { description: 'Export state and download URL when ready' }
    #swagger.responses[404] = { description: 'Export job not found for this administrator' }
    #swagger.responses[410] = { description: 'Export expired' }
  */
  getAdminAdvertisementExportStatusController,
);

router.get(
  "/exports/:jobId/download",
  ...adminOnly,
  /*
    #swagger.tags = ['Admin Advertisements']
    #swagger.summary = 'Download a completed admin advertisement CSV export'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.responses[200] = { description: 'CSV file' }
    #swagger.responses[404] = { description: 'Export job not found for this administrator' }
    #swagger.responses[409] = { description: 'Export is not ready' }
    #swagger.responses[410] = { description: 'Export file expired or unavailable' }
  */
  downloadAdminAdvertisementExportController,
);

router.get(
  "/stats",
  ...adminOnly,
  /*
    #swagger.tags = ['Admin Advertisements']
    #swagger.summary = 'Get persisted advertisement campaign statistics'
    #swagger.description = 'Payment attention, spend, and engagement counts are null/unavailable because the system does not track those values.'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.responses[200] = { description: 'Campaign counts and tracking availability flags' }
  */
  getAdminAdvertisementStatsController,
);

router.get(
  "/",
  ...adminOnly,
  /*
    #swagger.tags = ['Admin Advertisements']
    #swagger.summary = 'List advertisements for the admin dashboard'
    #swagger.description = 'Supports search, campaign status, promoted type, campaign period, and hybrid pagination. Numbered pages are limited to 1-50; use nextCursor for deeper pagination. Payment status, spend, and engagement are not tracked and therefore cannot be filtered or reported.'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.parameters['search'] = { in: 'query', type: 'string', description: 'Optional; minimum 3 characters, maximum 100' }
    #swagger.parameters['status'] = { in: 'query', type: 'string', enum: ['ALL', 'DRAFT', 'ACTIVE', 'SCHEDULED', 'PAUSED', 'INACTIVE', 'STOPPED', 'COMPLETED'], default: 'ALL' }
    #swagger.parameters['type'] = { in: 'query', type: 'string', enum: ['ALL', 'PRODUCT', 'SERVICE'], default: 'ALL' }
    #swagger.parameters['period'] = { in: 'query', type: 'string', enum: ['ALL', 'UPCOMING', 'PAST'], default: 'ALL' }
    #swagger.parameters['page'] = { in: 'query', type: 'integer', description: 'Numbered page from 1 to 50', default: 1 }
    #swagger.parameters['limit'] = { in: 'query', type: 'integer', description: 'Rows per page from 1 to 100', default: 10 }
    #swagger.parameters['cursor'] = { in: 'query', type: 'string', description: 'nextCursor returned by the previous response; do not combine with page greater than 1' }
    #swagger.responses[200] = { description: 'Admin advertisements and pagination metadata' }
    #swagger.responses[400] = { description: 'Invalid filters or cursor' }
  */
  getAdminAdvertisements,
);

router.get(
  "/:id",
  ...adminOnly,
  /*
    #swagger.tags = ['Admin Advertisements']
    #swagger.summary = 'Get safe advertisement details for admin review'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.responses[200] = { description: 'Advertisement details with business and owner summary; payment and engagement values are unavailable' }
    #swagger.responses[404] = { description: 'Advertisement not found' }
  */
  getAdminAdvertisementByIdController,
);

router.patch(
  "/:id/status",
  ...adminOnly,
  /*
    #swagger.tags = ['Admin Advertisements']
    #swagger.summary = 'Pause or stop an advertisement'
    #swagger.description = 'Resume is rejected with 409 until payment verification is integrated; no payment status is currently persisted. Pause only applies to active campaigns. Stop is recorded separately from natural expiration and owner deletion.'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.requestBody = {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            required: ['action'],
            properties: {
              action: { type: 'string', enum: ['PAUSE', 'RESUME', 'STOP'], example: 'PAUSE' },
              reason: { type: 'string', maxLength: 1000, example: 'Campaign requires review' }
            }
          }
        }
      }
    }
    #swagger.responses[200] = { description: 'Moderation action applied' }
    #swagger.responses[400] = { description: 'Invalid action or payload' }
    #swagger.responses[404] = { description: 'Advertisement not found' }
    #swagger.responses[409] = { description: 'Action conflicts with the campaign state or resume is unavailable without payment verification' }
  */
  updateAdminAdvertisementStatusController,
);

export default router;
