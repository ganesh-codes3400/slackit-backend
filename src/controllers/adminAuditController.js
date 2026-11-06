import { once } from "node:events";
import Joi from "joi";
import {
  getAdminAuditEvent,
  listAdminAuditEvents,
  streamAdminAuditCsv,
} from "../services/adminAuditService.js";

const filterSchema = Joi.object({
  search: Joi.string().trim().max(100).allow("").default(""),
  category: Joi.string().trim().max(80).allow(""),
  action: Joi.string().trim().max(100).allow(""),
  severity: Joi.string().valid("Info", "Warning", "Critical"),
  actorId: Joi.string().trim().max(64).allow(""),
  from: Joi.string().isoDate().raw(),
  to: Joi.string().isoDate().raw(),
}).unknown(false);
const listSchema = filterSchema.keys({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(8),
});

const validate = (schema, input, res) => {
  const { error, value } = schema.validate(input, {
    abortEarly: false,
    convert: true,
    allowUnknown: false,
  });
  if (error) {
    res.status(400).json({
      success: false,
      message: "Invalid audit log filters.",
      errors: error.details.map(({ message }) => message),
    });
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

export const getAdminAuditEventsController = async (req, res, next) => {
  try {
    const filters = validate(listSchema, req.query, res);
    if (!filters) return;
    const result = await listAdminAuditEvents(filters);
    return res.status(200).json({
      success: true,
      message: "Audit events retrieved successfully.",
      data: result.events,
      pagination: result.pagination,
      stats: result.stats,
      filters: result.filters,
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminAuditEventController = async (req, res, next) => {
  try {
    const event = await getAdminAuditEvent(req.params.id);
    if (!event) {
      return res.status(404).json({
        success: false,
        message: "Audit event not found.",
      });
    }
    return res.status(200).json({
      success: true,
      message: "Audit event retrieved successfully.",
      data: event,
    });
  } catch (error) {
    next(error);
  }
};

export const exportAdminAuditEventsController = async (req, res, next) => {
  try {
    const filters = validate(filterSchema, req.query, res);
    if (!filters) return;
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="slackit-audit-log-${filters.from || "all"}-to-${filters.to || "all"}.csv"`,
    );
    res.write("\uFEFF");
    const completed = once(res, "finish");
    await streamAdminAuditCsv(filters, res);
    await completed;
  } catch (error) {
    if (res.headersSent) return res.destroy(error);
    next(error);
  }
};
