import * as businessService from "../services/businessService.js";
import { normalizeBusinessData } from "../validations/businessValidation.js";
import Joi from "joi";
import {
  createAdminBusinessExport,
  getAdminBusinessExport,
  getAdminBusinessExportFile,
} from "../services/adminBusinessExportService.js";

const ADMIN_BUSINESS_STATUSES = ["ALL", "ACTIVE", "SUSPENDED", "UNDER_REVIEW"];
const adminBusinessFiltersSchema = Joi.object({
  search: Joi.string().trim().min(3).max(100).allow("").default(""),
  status: Joi.string().valid(...ADMIN_BUSINESS_STATUSES).default("ALL"),
  category: Joi.string().trim().max(100).allow("").default(""),
});
const adminBusinessListQuerySchema = adminBusinessFiltersSchema.keys({
  page: Joi.number().integer().min(1).max(50).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
  cursor: Joi.string().max(512).allow("").default(""),
}).unknown(false);
const adminBusinessStatusSchema = Joi.object({
  status: Joi.string().valid("ACTIVE", "SUSPENDED", "UNDER_REVIEW").required(),
  reason: Joi.string().trim().max(1000).allow(""),
}).unknown(false);

// CREATE
export const createBusiness = async (req, res, next) => {
  /*
    #swagger.tags = ['Businesses']
    #swagger.summary = 'Create a business'
    #swagger.requestBody = {
      required: true,
      content: {
        'multipart/form-data': {
          schema: {
            type: 'object',
            required: [
              'businessName',
              'businessUserName',
              'description',
              'natureOfBusiness',
              'category',
              'email',
              'phone',
              'address',
              'city',
              'state',
              'pincode',
              'country'
            ],
            properties: {
              businessName: { type: 'string', minLength: 2, maxLength: 100, example: 'Acme Pvt Ltd' },
              businessUserName: { type: 'string', minLength: 3, maxLength: 50, pattern: '^[a-z0-9][a-z0-9_-]*$', example: 'acme-pvt-ltd' },
              description: { type: 'string', minLength: 1, maxLength: 500, example: 'Software consulting services' },
              natureOfBusiness: { type: 'string', enum: ['service', 'product', 'manufacturing', 'trading', 'retail', 'wholesale', 'consulting', 'other'], example: 'service' },
              category: { type: 'string', enum: ['education', 'technology', 'healthcare', 'finance', 'retail', 'food', 'real-estate', 'travel', 'professional-services', 'other'], example: 'technology' },
              email: { type: 'string', format: 'email', maxLength: 254, example: 'hello@acme.example' },
              phone: { type: 'string', pattern: '^[6-9]\\d{9}$', example: '9876543210' },
              website: { type: 'string', format: 'uri', example: 'https://acme.example' },
              address: { type: 'string', minLength: 5, maxLength: 500, example: '123 Main Street' },
              city: { type: 'string', minLength: 2, maxLength: 100, example: 'Bengaluru' },
              state: { type: 'string', minLength: 2, maxLength: 100, example: 'Karnataka' },
              pincode: { type: 'string', pattern: '^\\d{6}$', example: '560001' },
              country: { type: 'string', enum: ['India'], example: 'India' },
              logo: { type: 'string', format: 'binary' },
              twitter: { type: 'string', format: 'uri' },
              instagram: { type: 'string', format: 'uri' },
              youtube: { type: 'string', format: 'uri' },
              facebook: { type: 'string', format: 'uri' }
            }
          }
        }
      }
    }
    #swagger.responses[201] = { description: 'Business created successfully' }
    #swagger.responses[400] = { description: 'Validation error' }
  */
  try {
    const userId = req.userId;
    const businessData = normalizeBusinessData(req.body);
    businessData.country = "India";
    const business = await businessService.createBusiness(
      userId,
      businessData,
      req.file
    );
    return res.status(201).json({
      success: true,
      message: "Business created successfully",
      business,
    });
  } catch (error) {
    next(error);
  }
};
// GET ALL
export const getMyBusinesses = async (req, res, next) => {
  try {
    const businesses = await businessService.getMyBusinesses(
      req.userId
    );
    return res.status(200).json({
      success: true,
      businesses,
    });
  } catch (error) {
    next(error);
  }
};
// GET ONE
export const getBusinessById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const business = await businessService.getBusinessById(
   req.userId,
      id
    );
    if (!business) {
      return res.status(404).json({
        success: false,
        message: "Business not found",
      });
    }
    return res.status(200).json({
      success: true,
      business,
    });
  } catch (error) {
    next(error);
  }
};

export const getPublicBusinessById = async (req, res, next) => {
  try {
    const business = await businessService.getPublicBusinessById(req.params.id);

    if (!business) {
      return res.status(404).json({
        success: false,
        message: "Business not found",
      });
    }

    return res.status(200).json({
      success: true,
      business,
    });
  } catch (error) {
    next(error);
  }
};
// UPDATE
export const updateBusiness = async (req, res, next) => {
  /*
    #swagger.tags = ['Businesses']
    #swagger.summary = 'Update a business'
    #swagger.requestBody = {
      required: false,
      content: {
        'multipart/form-data': {
          schema: {
            type: 'object',
            properties: {
              businessName: { type: 'string', example: 'Acme Pvt Ltd' },
              businessUserName: { type: 'string', minLength: 3, maxLength: 50, pattern: '^[a-z0-9][a-z0-9_-]*$', example: 'acme-pvt-ltd' },
              description: { type: 'string', example: 'Software consulting services' },
              natureOfBusiness: { type: 'string', example: 'service' },
              category: { type: 'string', example: 'technology' },
              email: { type: 'string', format: 'email', example: 'hello@acme.example' },
              phone: { type: 'string', example: '9876543210' },
              website: { type: 'string', format: 'uri', example: 'https://acme.example' },
              address: { type: 'string', example: '123 Main Street' },
              city: { type: 'string', example: 'Bengaluru' },
              state: { type: 'string', example: 'Karnataka' },
              pincode: { type: 'string', example: '560001' },
              country: { type: 'string', example: 'India' },
              logo: { type: 'string', format: 'binary' },
              twitter: { type: 'string', format: 'uri' },
              instagram: { type: 'string', format: 'uri' },
              youtube: { type: 'string', format: 'uri' },
              facebook: { type: 'string', format: 'uri' }
            }
          }
        }
      }
    }
    #swagger.responses[200] = { description: 'Business updated successfully' }
    #swagger.responses[400] = { description: 'Validation error' }
    #swagger.responses[404] = { description: 'Business not found' }
  */
  try {
    const { id } = req.params;
    const businessData = normalizeBusinessData(req.body);
    const business = await businessService.updateBusiness(
      req.userId,
      id,
      businessData,
      req.file
    );
    if (!business) {
      return res.status(404).json({
        success: false,
        message: "Business not found",
      });
    }
    return res.status(200).json({
      success: true,
      message: "Business updated successfully",
      business,
    });
  } catch (error) {
    next(error);
  }
};
// DELETE
export const deleteBusiness = async (req, res, next) => {
  try {
    const { id } = req.params;
    const business = await businessService.deleteBusiness(
      req.userId,
      id
    );
    if (!business) {
      return res.status(404).json({
        success: false,
        message: "Business not found",
      });
    }
    return res.status(200).json({
      success: true,
      message: "Business deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminBusinesses = async (req, res, next) => {
  try {
    const { error, value } = adminBusinessListQuerySchema.validate(req.query, {
      abortEarly: false,
      convert: true,
    });
    if (error) {
      return res.status(400).json({
        success: false,
        message: "Invalid business-list filters.",
        errors: error.details.map(({ message }) => message),
      });
    }

    if (value.cursor && value.page !== 1) {
      return res.status(400).json({
        success: false,
        message: "Do not combine cursor pagination with a numbered page.",
      });
    }

    const result = await businessService.listAdminBusinesses({
      ...value,
    });

    return res.status(200).json({
      success: true,
      message: "Businesses retrieved successfully.",
      data: result.businesses,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminBusinessById = async (req, res, next) => {
  try {
    const business = await businessService.getAdminBusinessById(req.params.id);

    if (!business) {
      return res.status(404).json({
        success: false,
        message: "Business not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Business retrieved successfully.",
      data: business,
    });
  } catch (error) {
    next(error);
  }
};

export const updateAdminBusinessStatus = async (req, res, next) => {
  try {
    const { error, value } = adminBusinessStatusSchema.validate(req.body, {
      abortEarly: false,
      convert: true,
    });
    if (error) {
      return res.status(400).json({
        success: false,
        message: "Invalid business status request.",
        errors: error.details.map(({ message }) => message),
      });
    }

    const business = await businessService.updateAdminBusinessStatus(
      req.params.id,
      value.status,
      value.reason,
    );

    if (!business) {
      return res.status(404).json({
        success: false,
        message: "Business not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: `Business status changed to ${value.status}.`,
      data: business,
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminBusinessStats = async (req, res, next) => {
  try {
    const stats = await businessService.getAdminBusinessStats();
    return res.status(200).json({
      success: true,
      message: "Business statistics retrieved successfully.",
      data: stats,
    });
  } catch (error) {
    next(error);
  }
};

export const createAdminBusinessExportJob = async (req, res, next) => {
  try {
    const { error, value } = adminBusinessFiltersSchema.validate(req.body ?? {}, {
      abortEarly: false,
      convert: true,
      allowUnknown: false,
    });
    if (error) {
      return res.status(400).json({
        success: false,
        message: "Invalid business export filters.",
        errors: error.details.map(({ message }) => message),
      });
    }

    const job = await createAdminBusinessExport(req.userId, value);
    return res.status(202).json({
      success: true,
      message: "Business export queued.",
      data: job,
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminBusinessExportStatus = async (req, res, next) => {
  try {
    const job = await getAdminBusinessExport(req.params.jobId, req.userId);
    return res.status(200).json({ success: true, data: job });
  } catch (error) {
    next(error);
  }
};

export const downloadAdminBusinessExport = async (req, res, next) => {
  try {
    const filePath = await getAdminBusinessExportFile(req.params.jobId, req.userId);
    return res.download(filePath, "slackit-businesses.csv", (error) => {
      if (error) {
        if (res.headersSent) {
          console.error("Admin business export download failed after response started:", error);
        } else {
          next(error);
        }
      }
    });
  } catch (error) {
    next(error);
  }
};
