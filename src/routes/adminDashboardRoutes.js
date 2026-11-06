import express from "express";
import { getAdminDashboardController } from "../controllers/adminDashboardController.js";
import { authenticate, authorize } from "../middlewares/auth.js";
import { ROLES } from "../utils/constants.js";
import { captureAdminAuditEvent } from "../middlewares/adminAudit.js";

const router = express.Router();

router.get(
  "/",
  authenticate,
  authorize(ROLES.ADMIN),
  captureAdminAuditEvent,
  /*
    #swagger.tags = ['Admin Dashboard']
    #swagger.summary = 'Get live SlackIt platform dashboard metrics'
    #swagger.description = 'Returns cumulative user, business, and order totals; paid non-cancelled revenue; month-over-month newly created entity comparisons; the last 12 months of user registrations; all-time order status counts; five recent orders; and five recent platform events.'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.responses[200] = { description: 'Live dashboard metrics and recent activity', schema: { success: true, message: 'Admin dashboard retrieved successfully.', data: { generatedAt: '2026-10-28T08:30:00.000Z', monthLabel: 'October 2026', stats: { users: { total: 12845, currentMonth: 320, previousMonth: 290, change: 10.3448 }, businesses: { total: 2486, currentMonth: 80, previousMonth: 75, change: 6.6667 }, orders: { total: 3642, currentMonth: 150, previousMonth: 120, change: 25 }, revenue: { total: 842650, currentMonth: 32500, previousMonth: 30000, change: 8.3333 } }, userGrowth: [{ date: '2025-11', label: 'Nov', value: 420 }], orders: { total: 3642, statuses: { CREATED: 10, PENDING_PAYMENT: 5, CONFIRMED: 100, PROCESSING: 200, READY_FOR_DISPATCH: 50, SHIPPED: 150, DELIVERED: 2500, CANCELLED: 600, REFUNDED: 27 } }, recentOrders: [{ id: 'SLACKIT-1729000000000', orderId: 'order-id', customer: 'Customer Name', date: '2026-10-28T08:20:00.000Z', total: 2199, status: 'PROCESSING', product: 'PVC NFC Card' }], recentActivity: [{ id: 'user-user-id', type: 'USER_REGISTERED', title: 'New user registered', detail: 'Customer Name created an account', createdAt: '2026-10-28T08:10:00.000Z' }], availability: { revenueIncludesOnlyPaidNonCancelledOrders: true, paymentMethodTrackingAvailable: false, advertisementEngagementTrackingAvailable: false } } } }
    #swagger.responses[401] = { description: 'Missing, invalid, or expired administrator access token' }
    #swagger.responses[403] = { description: 'The current account is not an active administrator' }
  */
  getAdminDashboardController,
);

export default router;
