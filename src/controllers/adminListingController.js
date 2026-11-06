import Joi from "joi";
import {
  getAdminListingById,
  getAdminListingStats,
  listAdminListings,
  updateAdminListingStatus,
} from "../services/adminListingService.js";
import {
  createAdminListingExport,
  getAdminListingExport,
  getAdminListingExportFile,
} from "../services/adminListingExportService.js";

const LISTING_TYPES = ["ALL", "PRODUCT", "SERVICE"];
const LISTING_STATUSES = ["ALL", "ACTIVE", "INACTIVE", "UNDER_REVIEW"];
const adminListingFiltersSchema = Joi.object({
  search: Joi.string().trim().min(3).max(100).allow("").default(""),
  type: Joi.string().uppercase().valid(...LISTING_TYPES).default("ALL"),
  category: Joi.string().trim().max(100).allow("").default(""),
  status: Joi.string().uppercase().valid(...LISTING_STATUSES).default("ALL"),
});
const adminListingQuerySchema = adminListingFiltersSchema.keys({
  page: Joi.number().integer().min(1).max(50).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
  cursor: Joi.string().max(512).allow("").default(""),
}).unknown(false);
const adminListingStatusSchema = Joi.object({
  status: Joi.string().uppercase().valid("ACTIVE", "INACTIVE", "UNDER_REVIEW").required(),
  reason: Joi.string().trim().max(1000).allow("").default(""),
}).unknown(false);
const adminListingTypeSchema = Joi.string().uppercase().valid("PRODUCT", "SERVICE");

const sendValidationError = (res, message, error) =>
  res.status(400).json({
    success: false,
    message,
    errors: error.details.map(({ message: detail }) => detail),
  });

export const getAdminListings = async (req, res, next) => {
  try {
    const { error, value } = adminListingQuerySchema.validate(req.query, {
      abortEarly: false,
      convert: true,
    });
    if (error) return sendValidationError(res, "Invalid listing filters.", error);
    if (value.cursor && value.page !== 1) {
      return res.status(400).json({
        success: false,
        message: "Do not combine cursor pagination with a numbered page.",
      });
    }

    const result = await listAdminListings(value);
    return res.status(200).json({
      success: true,
      message: "Listings retrieved successfully.",
      data: result.listings,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminListingStatsController = async (req, res, next) => {
  try {
    const stats = await getAdminListingStats();
    return res.status(200).json({
      success: true,
      message: "Listing statistics retrieved successfully.",
      data: stats,
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminListingByIdController = async (req, res, next) => {
  try {
    const { error, value: type } = adminListingTypeSchema.validate(req.params.type);
    if (error) {
      return sendValidationError(res, "Invalid listing type.", error);
    }
    const listing = await getAdminListingById(type, req.params.id);
    if (!listing) {
      return res.status(404).json({
        success: false,
        message: "Listing not found.",
      });
    }
    return res.status(200).json({
      success: true,
      message: "Listing retrieved successfully.",
      data: listing,
    });
  } catch (error) {
    next(error);
  }
};

export const updateAdminListingStatusController = async (req, res, next) => {
  try {
    const { error: typeError, value: type } = adminListingTypeSchema.validate(
      req.params.type,
    );
    if (typeError) {
      return sendValidationError(res, "Invalid listing type.", typeError);
    }

    const { error, value } = adminListingStatusSchema.validate(req.body, {
      abortEarly: false,
      convert: true,
    });
    if (error) {
      return sendValidationError(res, "Invalid listing status request.", error);
    }

    const listing = await updateAdminListingStatus(
      type,
      req.params.id,
      value.status,
      value.reason,
    );
    if (!listing) {
      return res.status(404).json({
        success: false,
        message: "Listing not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: `Listing status changed to ${value.status}.`,
      data: listing,
    });
  } catch (error) {
    next(error);
  }
};

export const createAdminListingExportController = async (req, res, next) => {
  try {
    const { error, value } = adminListingFiltersSchema.validate(req.body ?? {}, {
      abortEarly: false,
      convert: true,
      allowUnknown: false,
    });
    if (error) {
      return sendValidationError(res, "Invalid listing export filters.", error);
    }

    const job = await createAdminListingExport(req.userId, value);
    return res.status(202).json({
      success: true,
      message: "Listing export queued.",
      data: job,
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminListingExportStatusController = async (req, res, next) => {
  try {
    const job = await getAdminListingExport(req.params.jobId, req.userId);
    return res.status(200).json({ success: true, data: job });
  } catch (error) {
    next(error);
  }
};

export const downloadAdminListingExportController = async (req, res, next) => {
  try {
    const filePath = await getAdminListingExportFile(req.params.jobId, req.userId);
    return res.download(filePath, "slackit-listings.csv", (error) => {
      if (error) {
        if (res.headersSent) {
          console.error("Admin listing export download failed after response started:", error);
        } else {
          next(error);
        }
      }
    });
  } catch (error) {
    next(error);
  }
};
