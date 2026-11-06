import express from "express";
import {
  exportAdminOrdersCsvController,
  getAdminOrderByIdController,
  getAdminOrders,
  getAdminOrderStatsController,
  updateAdminOrderPaymentStatusController,
  updateAdminOrderStatusController,
} from "../controllers/adminOrderController.js";
import { authenticate, authorize } from "../middlewares/auth.js";
import { ROLES } from "../utils/constants.js";
import { captureAdminAuditEvent } from "../middlewares/adminAudit.js";

const router = express.Router();
const adminOnly = [
  authenticate,
  authorize(ROLES.ADMIN),
  captureAdminAuditEvent,
];

router.get(
  "/stats",
  ...adminOnly,
  /*
    #swagger.tags = ['Admin Orders']
    #swagger.summary = 'Get persisted order dashboard statistics'
    #swagger.description = 'Revenue includes only orders whose persisted payment status is PAID. Payment method is not persisted by checkout and is not reported as a verified method.'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.responses[200] = { description: 'Order counts and paid revenue' }
  */
  getAdminOrderStatsController,
);

router.get(
  "/export.csv",
  ...adminOnly,
  /*
    #swagger.tags = ['Admin Orders']
    #swagger.summary = 'Stream a filtered orders CSV export'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.parameters['search'] = { in: 'query', type: 'string', description: 'Search order ID, order number, customer, email, or phone' }
    #swagger.parameters['status'] = { in: 'query', type: 'string', enum: ['ALL', 'CREATED', 'PENDING_PAYMENT', 'PAYMENT_FAILED', 'CONFIRMED', 'PROCESSING', 'READY_FOR_DISPATCH', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'REFUNDED'], default: 'ALL' }
    #swagger.parameters['paymentStatus'] = { in: 'query', type: 'string', enum: ['ALL', 'NOT_REQUIRED', 'PENDING', 'AUTHORIZED', 'PAID', 'FAILED', 'REFUNDED'], default: 'ALL' }
    #swagger.parameters['period'] = { in: 'query', type: 'string', enum: ['ALL', '7D', '30D'], default: 'ALL' }
    #swagger.responses[200] = { description: 'CSV stream; formulas are escaped to prevent spreadsheet formula injection' }
    #swagger.responses[400] = { description: 'Invalid export filters' }
  */
  exportAdminOrdersCsvController,
);

router.get(
  "/",
  ...adminOnly,
  /*
    #swagger.tags = ['Admin Orders']
    #swagger.summary = 'List persisted orders for the admin dashboard'
    #swagger.description = 'Supports search, persisted order/payment status, date period or inclusive from/to timestamps, sorting, and numbered pagination.'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.parameters['search'] = { in: 'query', type: 'string', maxLength: 100 }
    #swagger.parameters['status'] = { in: 'query', type: 'string', enum: ['ALL', 'CREATED', 'PENDING_PAYMENT', 'PAYMENT_FAILED', 'CONFIRMED', 'PROCESSING', 'READY_FOR_DISPATCH', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'REFUNDED'], default: 'ALL' }
    #swagger.parameters['paymentStatus'] = { in: 'query', type: 'string', enum: ['ALL', 'NOT_REQUIRED', 'PENDING', 'AUTHORIZED', 'PAID', 'FAILED', 'REFUNDED'], default: 'ALL' }
    #swagger.parameters['period'] = { in: 'query', type: 'string', enum: ['ALL', '7D', '30D'], default: 'ALL' }
    #swagger.parameters['from'] = { in: 'query', type: 'string', format: 'date-time' }
    #swagger.parameters['to'] = { in: 'query', type: 'string', format: 'date-time' }
    #swagger.parameters['sort'] = { in: 'query', type: 'string', enum: ['newest', 'oldest'], default: 'newest' }
    #swagger.parameters['page'] = { in: 'query', type: 'integer', minimum: 1, default: 1 }
    #swagger.parameters['limit'] = { in: 'query', type: 'integer', minimum: 1, maximum: 100, default: 10 }
    #swagger.responses[200] = { description: 'Order data and pagination metadata' }
    #swagger.responses[400] = { description: 'Invalid filters' }
  */
  getAdminOrders,
);

router.get(
  "/:id",
  ...adminOnly,
  /*
    #swagger.tags = ['Admin Orders']
    #swagger.summary = 'Get an order by database ID or order number'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.responses[200] = { description: 'Order details with saved customer, address, item, and payment facts' }
    #swagger.responses[404] = { description: 'Order not found' }
  */
  getAdminOrderByIdController,
);

router.patch(
  "/:id/status",
  ...adminOnly,
  /*
    #swagger.tags = ['Admin Orders']
    #swagger.summary = 'Advance or cancel an order'
    #swagger.description = 'Enforces forward-only order transitions. Fulfillment requires paymentStatus PAID; confirmation requires PAID or NOT_REQUIRED. Cancellation requires a reason. Payment state cannot be changed through this endpoint.'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.requestBody = {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            required: ['status'],
            properties: {
              status: { type: 'string', enum: ['CONFIRMED', 'PROCESSING', 'READY_FOR_DISPATCH', 'SHIPPED', 'DELIVERED', 'CANCELLED'], example: 'CANCELLED' },
              reason: { type: 'string', maxLength: 1000, example: 'Customer requested cancellation' }
            }
          }
        }
      }
    }
    #swagger.responses[200] = { description: 'Order status updated and persisted' }
    #swagger.responses[400] = { description: 'Invalid status payload or missing cancellation reason' }
    #swagger.responses[404] = { description: 'Order not found' }
    #swagger.responses[409] = { description: 'Transition is not allowed or payment is not verified' }
  */
  updateAdminOrderStatusController,
);

router.patch(
  "/:id/payment-status",
  ...adminOnly,
  /*
    #swagger.tags = ['Admin Orders']
    #swagger.summary = 'Record a verified order payment status'
    #swagger.description = 'This is a manual placeholder until a payment gateway is integrated. Admins must verify payment externally before marking it paid.'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.requestBody = {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            required: ['paymentStatus'],
            properties: {
              paymentStatus: { type: 'string', enum: ['PAID', 'FAILED', 'REFUNDED'] },
              reason: { type: 'string', maxLength: 1000 }
            }
          }
        }
      }
    }
    #swagger.responses[200] = { description: 'Payment state and order timeline updated' }
    #swagger.responses[400] = { description: 'Invalid payment state or missing failure reason' }
    #swagger.responses[409] = { description: 'Payment state transition is not allowed' }
  */
  updateAdminOrderPaymentStatusController,
);

export default router;
