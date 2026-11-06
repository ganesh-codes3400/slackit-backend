import Joi from "joi";
import {
  getAdminAdvertisementById,
  getAdminAdvertisementStats,
  listAdminAdvertisements,
  updateAdminAdvertisementStatus,
} from "../services/adminAdvertisementService.js";
import {
  createAdminAdvertisementExport,
  getAdminAdvertisementExport,
  getAdminAdvertisementExportFile,
} from "../services/adminAdvertisementExportService.js";

const STATUSES = [
  "ALL",
  "DRAFT",
  "ACTIVE",
  "SCHEDULED",
  "PAUSED",
  "INACTIVE",
  "STOPPED",
  "COMPLETED",
];
const TYPES = ["ALL", "PRODUCT", "SERVICE"];
const PERIODS = ["ALL", "UPCOMING", "PAST"];
const advertisementFiltersSchema = Joi.object({
  search: Joi.string().trim().min(3).max(100).allow("").default(""),
  status: Joi.string().uppercase().valid(...STATUSES).default("ALL"),
  type: Joi.string().uppercase().valid(...TYPES).default("ALL"),
  period: Joi.string().uppercase().valid(...PERIODS).default("ALL"),
});
const advertisementQuerySchema = advertisementFiltersSchema
  .keys({
    page: Joi.number().integer().min(1).max(50).default(1),
    limit: Joi.number().integer().min(1).max(100).default(10),
    cursor: Joi.string().max(512).allow("").default(""),
  })
  .unknown(false);
const statusUpdateSchema = Joi.object({
  action: Joi.string().uppercase().valid("PAUSE", "RESUME", "STOP").required(),
  reason: Joi.string().trim().max(1000).allow("").default(""),
}).unknown(false);

const sendValidationError = (res, message, error) =>
  res.status(400).json({
    success: false,
    message,
    errors: error.details.map(({ message: detail }) => detail),
  });

export const getAdminAdvertisements = async (req, res, next) => {
  try {
    const { error, value } = advertisementQuerySchema.validate(req.query, {
      abortEarly: false,
      convert: true,
    });
    if (error) return sendValidationError(res, "Invalid advertisement filters.", error);
    if (value.cursor && value.page !== 1) {
      return res.status(400).json({
        success: false,
        message: "Do not combine cursor pagination with a numbered page.",
      });
    }

    const result = await listAdminAdvertisements(value);
    return res.status(200).json({
      success: true,
      message: "Advertisements retrieved successfully.",
      data: result.advertisements,
      pagination: result.pagination,
      availability: {
        paymentTrackingAvailable: false,
        spendTrackingAvailable: false,
        engagementTrackingAvailable: false,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminAdvertisementStatsController = async (req, res, next) => {
  try {
    const stats = await getAdminAdvertisementStats();
    return res.status(200).json({
      success: true,
      message: "Advertisement statistics retrieved successfully.",
      data: stats,
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminAdvertisementByIdController = async (req, res, next) => {
  try {
    const advertisement = await getAdminAdvertisementById(req.params.id);
    if (!advertisement) {
      return res.status(404).json({
        success: false,
        message: "Advertisement not found.",
      });
    }
    return res.status(200).json({
      success: true,
      message: "Advertisement retrieved successfully.",
      data: advertisement,
      availability: {
        paymentTrackingAvailable: false,
        spendTrackingAvailable: false,
        engagementTrackingAvailable: false,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const updateAdminAdvertisementStatusController = async (req, res, next) => {
  try {
    const { error, value } = statusUpdateSchema.validate(req.body, {
      abortEarly: false,
      convert: true,
    });
    if (error) return sendValidationError(res, "Invalid advertisement status request.", error);

    const advertisement = await updateAdminAdvertisementStatus({
      advertisementId: req.params.id,
      action: value.action,
      reason: value.reason,
      adminId: req.userId,
    });
    if (!advertisement) {
      return res.status(404).json({
        success: false,
        message: "Advertisement not found.",
      });
    }
    return res.status(200).json({
      success: true,
      message: `Advertisement ${value.action.toLowerCase()} action applied.`,
      data: advertisement,
    });
  } catch (error) {
    next(error);
  }
};

export const createAdminAdvertisementExportController = async (req, res, next) => {
  try {
    const { error, value } = advertisementFiltersSchema.validate(req.body ?? {}, {
      abortEarly: false,
      convert: true,
      allowUnknown: false,
    });
    if (error) {
      return sendValidationError(res, "Invalid advertisement export filters.", error);
    }
    const job = await createAdminAdvertisementExport(req.userId, value);
    return res.status(202).json({
      success: true,
      message: "Advertisement export queued.",
      data: job,
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminAdvertisementExportStatusController = async (req, res, next) => {
  try {
    const job = await getAdminAdvertisementExport(req.params.jobId, req.userId);
    return res.status(200).json({ success: true, data: job });
  } catch (error) {
    next(error);
  }
};

export const downloadAdminAdvertisementExportController = async (req, res, next) => {
  try {
    const filePath = await getAdminAdvertisementExportFile(req.params.jobId, req.userId);
    return res.download(filePath, "slackit-advertisements.csv", (error) => {
      if (error) {
        if (res.headersSent) {
          console.error("Admin advertisement export download failed after response started:", error);
        } else {
          next(error);
        }
      }
    });
  } catch (error) {
    next(error);
  }
};
