import { once } from "node:events";
import Joi from "joi";
import {
  ADMIN_ORDER_CSV_HEADERS,
  ADMIN_ORDER_STATUSES,
  ADMIN_PAYMENT_STATUSES,
  getAdminOrderById,
  getAdminOrderStats,
  listAdminOrders,
  streamAdminOrdersCsv,
  updateAdminOrderPaymentStatus,
  updateAdminOrderStatus,
} from "../services/adminOrderService.js";

const FILTERS = {
  search: Joi.string().trim().max(100).allow("").default(""),
  status: Joi.string().uppercase().valid("ALL", ...ADMIN_ORDER_STATUSES).default("ALL"),
  paymentStatus: Joi.string().uppercase().valid("ALL", ...ADMIN_PAYMENT_STATUSES).default("ALL"),
  period: Joi.string().uppercase().valid("ALL", "7D", "30D").default("ALL"),
  from: Joi.date().iso(),
  to: Joi.date().iso(),
};
const listQuerySchema = Joi.object({
  ...FILTERS,
  page: Joi.number().integer().min(1).max(1000000).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
  sort: Joi.string().lowercase().valid("newest", "oldest").default("newest"),
}).unknown(false);
const exportQuerySchema = Joi.object(FILTERS).unknown(false);
const statusUpdateSchema = Joi.object({
  status: Joi.string().uppercase().valid(...ADMIN_ORDER_STATUSES).required(),
  reason: Joi.string().trim().max(1000).allow("").default(""),
  courierName: Joi.string().trim().max(120).when("status", {
    is: "SHIPPED",
    then: Joi.required(),
    otherwise: Joi.optional(),
  }),
  trackingNumber: Joi.string().trim().max(160).when("status", {
    is: "SHIPPED",
    then: Joi.required(),
    otherwise: Joi.optional(),
  }),
  estimatedDeliveryDate: Joi.date().iso().allow(null).optional(),
}).unknown(false);
const paymentStatusSchema = Joi.object({
  paymentStatus: Joi.string().uppercase().valid("PAID", "FAILED", "REFUNDED").required(),
  reason: Joi.string().trim().max(1000).allow("").default(""),
}).unknown(false);

const sendValidationError = (res, message, error) =>
  res.status(400).json({
    success: false,
    message,
    errors: error.details.map(({ message: detail }) => detail),
  });

const validateQuery = (schema, query, res, message) => {
  const { error, value } = schema.validate(query, {
    abortEarly: false,
    convert: true,
    allowUnknown: false,
  });
  if (error) {
    sendValidationError(res, message, error);
    return null;
  }
  if (value.from && value.to && value.from > value.to) {
    res.status(400).json({
      success: false,
      message: "'from' must be earlier than or equal to 'to'.",
    });
    return null;
  }
  return value;
};

export const getAdminOrders = async (req, res, next) => {
  try {
    const filters = validateQuery(
      listQuerySchema,
      req.query,
      res,
      "Invalid order filters.",
    );
    if (!filters) return;
    const result = await listAdminOrders(filters);
    return res.status(200).json({
      success: true,
      message: "Orders retrieved successfully.",
      data: result.orders,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminOrderStatsController = async (_req, res, next) => {
  try {
    const stats = await getAdminOrderStats();
    return res.status(200).json({
      success: true,
      message: "Order statistics retrieved successfully.",
      data: stats,
      availability: { paymentMethodTrackingAvailable: true },
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminOrderByIdController = async (req, res, next) => {
  try {
    const order = await getAdminOrderById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found." });
    }
    return res.status(200).json({
      success: true,
      message: "Order retrieved successfully.",
      data: order,
      availability: { paymentMethodTrackingAvailable: true },
    });
  } catch (error) {
    next(error);
  }
};

export const updateAdminOrderStatusController = async (req, res, next) => {
  try {
    const { error, value } = statusUpdateSchema.validate(req.body, {
      abortEarly: false,
      convert: true,
      allowUnknown: false,
    });
    if (error) return sendValidationError(res, "Invalid order status request.", error);
    const order = await updateAdminOrderStatus({
      orderId: req.params.id,
      status: value.status,
      reason: value.reason,
      adminId: req.userId,
      courierName: value.courierName,
      trackingNumber: value.trackingNumber,
      estimatedDeliveryDate: value.estimatedDeliveryDate,
    });
    return res.status(200).json({
      success: true,
      message: "Order status updated successfully.",
      data: order,
    });
  } catch (error) {
    if ([400, 404, 409].includes(error.statusCode)) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }
    next(error);
  }
};

export const updateAdminOrderPaymentStatusController = async (req, res, next) => {
  try {
    const { error, value } = paymentStatusSchema.validate(req.body, {
      abortEarly: false,
      convert: true,
      allowUnknown: false,
    });
    if (error) {
      return sendValidationError(res, "Invalid payment status request.", error);
    }

    const order = await updateAdminOrderPaymentStatus({
      orderId: req.params.id,
      paymentStatus: value.paymentStatus,
      reason: value.reason,
      adminId: req.userId,
    });
    return res.status(200).json({
      success: true,
      message: "Order payment status updated successfully.",
      data: order,
    });
  } catch (error) {
    if ([400, 404, 409].includes(error.statusCode)) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }
    next(error);
  }
};

export const exportAdminOrdersCsvController = async (req, res, next) => {
  const filters = validateQuery(
    exportQuerySchema,
    req.query,
    res,
    "Invalid order export filters.",
  );
  if (!filters) return;

  res.status(200);
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="slackit-orders.csv"');
  res.write(`\uFEFF${ADMIN_ORDER_CSV_HEADERS}\r\n`);
  try {
    for await (const row of streamAdminOrdersCsv(filters)) {
      if (!res.write(`${row}\r\n`)) await once(res, "drain");
    }
    return res.end();
  } catch (error) {
    if (res.headersSent) {
      console.error("Admin order CSV export failed after response started:", error);
      return res.destroy(error);
    }
    return next(error);
  }
};
