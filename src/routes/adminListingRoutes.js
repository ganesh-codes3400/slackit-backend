import express from "express";
import {
  createAdminListingExportController,
  downloadAdminListingExportController,
  getAdminListingByIdController,
  getAdminListingExportStatusController,
  getAdminListingStatsController,
  getAdminListings,
  updateAdminListingStatusController,
} from "../controllers/adminListingController.js";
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
    #swagger.tags = ['Admin Listings']
    #swagger.summary = 'Queue a CSV export of admin products and services'
    #swagger.description = 'Accepts the same search, type, category, and status filters as the listing endpoint. Export files are retained for 48 hours after completion.'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.requestBody = {
      required: false,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            properties: {
              search: { type: 'string', minLength: 3, maxLength: 100 },
              type: { type: 'string', enum: ['ALL', 'PRODUCT', 'SERVICE'], default: 'ALL' },
              category: { type: 'string', maxLength: 100 },
              status: { type: 'string', enum: ['ALL', 'ACTIVE', 'INACTIVE', 'UNDER_REVIEW'], default: 'ALL' }
            }
          }
        }
      }
    }
    #swagger.responses[202] = { description: 'Export queued' }
    #swagger.responses[400] = { description: 'Invalid export filters' }
  */
  createAdminListingExportController,
);

router.get(
  "/exports/:jobId",
  ...adminOnly,
  /*
    #swagger.tags = ['Admin Listings']
    #swagger.summary = 'Get the status of an admin listing export'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.responses[200] = { description: 'Export state and download URL when ready' }
    #swagger.responses[404] = { description: 'Export job not found for this administrator' }
    #swagger.responses[410] = { description: 'Export expired' }
  */
  getAdminListingExportStatusController,
);

router.get(
  "/exports/:jobId/download",
  ...adminOnly,
  /*
    #swagger.tags = ['Admin Listings']
    #swagger.summary = 'Download a completed admin listing CSV export'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.responses[200] = { description: 'CSV file' }
    #swagger.responses[404] = { description: 'Export job not found for this administrator' }
    #swagger.responses[409] = { description: 'Export is not ready' }
    #swagger.responses[410] = { description: 'Export file expired or unavailable' }
  */
  downloadAdminListingExportController,
);

router.get(
  "/stats",
  ...adminOnly,
  /*
    #swagger.tags = ['Admin Listings']
    #swagger.summary = 'Get product and service listing statistics'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.responses[200] = { description: 'Counts for total, products, services, and inactive listings' }
  */
  getAdminListingStatsController,
);

router.get(
  "/",
  ...adminOnly,
  /*
    #swagger.tags = ['Admin Listings']
    #swagger.summary = 'List products and services for the admin dashboard'
    #swagger.description = 'Supports search, listing type, business category, status, and hybrid pagination. Numbered pages are limited to pages 1-50; use nextCursor for deeper pagination. Soft-deleted listings and listings under deleted businesses are excluded.'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.parameters['search'] = { in: 'query', type: 'string', description: 'Optional; minimum 3 characters, maximum 100' }
    #swagger.parameters['type'] = { in: 'query', type: 'string', enum: ['ALL', 'PRODUCT', 'SERVICE'], default: 'ALL' }
    #swagger.parameters['category'] = { in: 'query', type: 'string', description: 'Optional exact business category match' }
    #swagger.parameters['status'] = { in: 'query', type: 'string', enum: ['ALL', 'ACTIVE', 'INACTIVE', 'UNDER_REVIEW'], default: 'ALL' }
    #swagger.parameters['page'] = { in: 'query', type: 'integer', description: 'Numbered page from 1 to 50', default: 1 }
    #swagger.parameters['limit'] = { in: 'query', type: 'integer', description: 'Rows per page from 1 to 100', default: 10 }
    #swagger.parameters['cursor'] = { in: 'query', type: 'string', description: 'nextCursor returned by the previous response; do not combine with page greater than 1' }
    #swagger.responses[200] = { description: 'Admin listing results and pagination metadata' }
    #swagger.responses[400] = { description: 'Invalid filters or cursor' }
  */
  getAdminListings,
);

router.get(
  "/:type/:id",
  ...adminOnly,
  /*
    #swagger.tags = ['Admin Listings']
    #swagger.summary = 'Get product or service details for admin review'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.parameters['type'] = { in: 'path', type: 'string', required: true, enum: ['PRODUCT', 'SERVICE'] }
    #swagger.responses[200] = { description: 'Safe listing details with business and owner summary' }
    #swagger.responses[400] = { description: 'Invalid listing type' }
    #swagger.responses[404] = { description: 'Listing not found' }
  */
  getAdminListingByIdController,
);

router.patch(
  "/:type/:id/status",
  ...adminOnly,
  /*
    #swagger.tags = ['Admin Listings']
    #swagger.summary = 'Set product or service moderation status'
    #swagger.description = 'Listing moderation status is independent from the listing soft-delete flag. Set ACTIVE to reactivate, INACTIVE to deactivate, or UNDER_REVIEW to return it to review.'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.parameters['type'] = { in: 'path', type: 'string', required: true, enum: ['PRODUCT', 'SERVICE'] }
    #swagger.requestBody = {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            required: ['status'],
            properties: {
              status: { type: 'string', enum: ['ACTIVE', 'INACTIVE', 'UNDER_REVIEW'], example: 'INACTIVE' },
              reason: { type: 'string', maxLength: 1000, example: 'Listing requires review' }
            }
          }
        }
      }
    }
    #swagger.responses[200] = { description: 'Listing status updated' }
    #swagger.responses[400] = { description: 'Invalid payload or listing type' }
    #swagger.responses[404] = { description: 'Listing not found' }
  */
  updateAdminListingStatusController,
);

export default router;
