import express from "express";
import {
  exportAdminReportCsvController,
  getAdminReportController,
  getAdminReportOrdersController,
} from "../controllers/adminReportController.js";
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
  "/export.csv",
  ...adminOnly,
  /*
    #swagger.tags = ['Admin Reports']
    #swagger.summary = 'Stream an order report CSV for a date range'
    #swagger.description = 'Exports persisted orders and item snapshots. Spreadsheet formulas are escaped. Revenue/payment method, advertising engagement, and business revenue are only exported if represented by order facts; this system does not track those other metrics.'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.parameters['startDate'] = { in: 'query', required: true, type: 'string', format: 'date', example: '2026-10-01' }
    #swagger.parameters['endDate'] = { in: 'query', required: true, type: 'string', format: 'date', example: '2026-10-27' }
    #swagger.responses[200] = { description: 'CSV stream' }
    #swagger.responses[400] = { description: 'Invalid date range; maximum 366 days inclusive' }
  */
  exportAdminReportCsvController,
);

router.get(
  "/orders",
  ...adminOnly,
  /*
    #swagger.tags = ['Admin Reports']
    #swagger.summary = 'List order-level report rows for a selected date range'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.parameters['startDate'] = { in: 'query', required: true, type: 'string', format: 'date', example: '2026-10-01' }
    #swagger.parameters['endDate'] = { in: 'query', required: true, type: 'string', format: 'date', example: '2026-10-27' }
    #swagger.parameters['page'] = { in: 'query', type: 'integer', minimum: 1, default: 1 }
    #swagger.parameters['limit'] = { in: 'query', type: 'integer', minimum: 1, maximum: 100, default: 10 }
    #swagger.responses[200] = { description: 'Report order rows with pagination' }
    #swagger.responses[400] = { description: 'Invalid date range or pagination' }
  */
  getAdminReportOrdersController,
);

router.get(
  "/",
  ...adminOnly,
  /*
    #swagger.tags = ['Admin Reports']
    #swagger.summary = 'Get admin sales, customer, and card-order analytics'
    #swagger.description = 'Returns paid revenue for PAID orders excluding cancelled orders, total orders, registered USER account counts, comparable previous-period metrics, revenue/order/customer trends, order/payment status counts, top-selling order items, recent new customers, and five recent orders. Payment method, business sales, inventory, and advertisement engagement are not tracked.'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.parameters['startDate'] = { in: 'query', required: true, type: 'string', format: 'date', example: '2026-10-01' }
    #swagger.parameters['endDate'] = { in: 'query', required: true, type: 'string', format: 'date', example: '2026-10-27' }
    #swagger.responses[200] = { description: 'Date-scoped report metrics and summaries' }
    #swagger.responses[400] = { description: 'Invalid date range; maximum 366 days inclusive' }
  */
  getAdminReportController,
);

export default router;
