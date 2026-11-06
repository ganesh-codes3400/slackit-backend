import { once } from "node:events";
import Joi from "joi";
import {
  ADMIN_REPORT_CSV_HEADERS,
  getAdminReport,
  listAdminReportOrders,
  streamAdminReportCsv,
} from "../services/adminReportService.js";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const dateSchema = Joi.string()
  .pattern(DATE_PATTERN)
  .custom((value, helpers) => {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) &&
      parsed.toISOString().slice(0, 10) === value
      ? value
      : helpers.error("date.format");
  }, "calendar date validation")
  .messages({ "date.format": "{{#label}} must be a valid calendar date in YYYY-MM-DD format" });

const rangeSchema = Joi.object({
  startDate: dateSchema.required(),
  endDate: dateSchema.required(),
})
  .custom((value, helpers) => {
    if (value.startDate > value.endDate) {
      return helpers.error("date.range");
    }
    const start = new Date(`${value.startDate}T00:00:00.000Z`);
    const end = new Date(`${value.endDate}T00:00:00.000Z`);
    if ((end - start) / 86400000 >= 366) {
      return helpers.error("date.range.max");
    }
    return value;
  })
  .messages({
    "date.range": "'startDate' must be earlier than or equal to 'endDate'.",
    "date.range.max": "Date ranges are limited to 366 days.",
  });

const reportOrdersQuerySchema = rangeSchema
  .keys({
    page: Joi.number().integer().min(1).max(1000000).default(1),
    limit: Joi.number().integer().min(1).max(100).default(10),
  })
  .unknown(false);

const sendValidationError = (res, message, error) =>
  res.status(400).json({
    success: false,
    message,
    errors: error.details.map(({ message: detail }) => detail),
  });

const validateRange = (schema, query, res, message) => {
  const { error, value } = schema.validate(query, {
    abortEarly: false,
    convert: true,
    allowUnknown: false,
  });
  if (error) {
    sendValidationError(res, message, error);
    return null;
  }
  return value;
};

export const getAdminReportController = async (req, res, next) => {
  try {
    const range = validateRange(rangeSchema, req.query, res, "Invalid report date range.");
    if (!range) return;
    const report = await getAdminReport(range);
    return res.status(200).json({
      success: true,
      message: "Admin report retrieved successfully.",
      data: report,
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminReportOrdersController = async (req, res, next) => {
  try {
    const query = validateRange(
      reportOrdersQuerySchema,
      req.query,
      res,
      "Invalid report order query.",
    );
    if (!query) return;
    const result = await listAdminReportOrders(query);
    return res.status(200).json({
      success: true,
      message: "Report orders retrieved successfully.",
      data: result.orders,
      pagination: result.pagination,
      range: { startDate: query.startDate, endDate: query.endDate },
    });
  } catch (error) {
    next(error);
  }
};

export const exportAdminReportCsvController = async (req, res, next) => {
  const range = validateRange(rangeSchema, req.query, res, "Invalid report date range.");
  if (!range) return;

  res.status(200);
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="slackit-report-${range.startDate}-to-${range.endDate}.csv"`,
  );
  res.write(`\uFEFF${ADMIN_REPORT_CSV_HEADERS}\r\n`);
  try {
    for await (const row of streamAdminReportCsv(range)) {
      if (!res.write(`${row}\r\n`)) await once(res, "drain");
    }
    return res.end();
  } catch (error) {
    if (res.headersSent) {
      console.error("Admin report CSV export failed after response started:", error);
      return res.destroy(error);
    }
    return next(error);
  }
};
