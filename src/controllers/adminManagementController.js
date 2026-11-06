import { once } from "node:events";
import Joi from "joi";
import {
  ADMIN_MANAGEMENT_CSV_HEADERS,
  getAdminManagementAdmin,
  getAdminManagementStats,
  listAdminManagementAdmins,
  setAdminManagementStatus,
  streamAdminManagementCsv,
  updateAdminManagementAdmin,
} from "../services/adminManagementService.js";
import {
  acceptAdminInvitation,
  changeAdminRole,
  createAdminAccount,
  inviteAdmin,
  resendAdminInvitation,
} from "../services/adminProvisioningService.js";

const listQuerySchema = Joi.object({
  search: Joi.string().trim().max(100).allow("").default(""),
  status: Joi.string()
    .valid("ALL", "ACTIVE", "INACTIVE", "SUSPENDED", "BLOCKED")
    .default("ALL"),
  page: Joi.number().integer().min(1).max(1000000).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
}).unknown(false);

const exportQuerySchema = Joi.object({
  search: Joi.string().trim().max(100).allow("").default(""),
  status: Joi.string()
    .valid("ALL", "ACTIVE", "INACTIVE", "SUSPENDED", "BLOCKED")
    .default("ALL"),
}).unknown(false);

const idSchema = Joi.string().trim().min(1).max(64).required();
const updateSchema = Joi.object({
  fullName: Joi.string().trim().min(1).max(100).required(),
}).unknown(false);
const statusSchema = Joi.object({
  isActive: Joi.boolean().required(),
}).unknown(false);
const adminRoleSchema = Joi.object({
  role: Joi.string().valid("ADMIN", "SUPER_ADMIN").required(),
}).unknown(false);
const createAdminSchema = Joi.object({
  fullName: Joi.string().trim().min(2).max(100).required(),
  email: Joi.string().trim().email().max(254).required(),
  mobileNumber: Joi.string().pattern(/^\d{10}$/).required(),
  temporaryPassword: Joi.string().min(8).max(128).pattern(/[A-Z]/).pattern(/[0-9]/).required(),
  role: Joi.string().valid("ADMIN", "SUPER_ADMIN").required(),
}).unknown(false);
const invitationSchema = Joi.object({
  email: Joi.string().trim().email().max(254).required(),
  role: Joi.string().valid("ADMIN", "SUPER_ADMIN").required(),
}).unknown(false);
const acceptInvitationSchema = Joi.object({
  token: Joi.string().hex().length(64).required(),
  fullName: Joi.string().trim().min(2).max(100).required(),
  mobileNumber: Joi.string().pattern(/^\d{10}$/).required(),
  password: Joi.string().min(8).max(128).pattern(/[A-Z]/).pattern(/[0-9]/).required(),
}).unknown(false);

const sendValidationError = (res, message, error) =>
  res.status(400).json({
    success: false,
    message,
    errors: error.details.map(({ message: detail }) => detail),
  });

const validate = (schema, input, res, message) => {
  const { error, value } = schema.validate(input, {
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

const validateId = (id, res) => validate(idSchema, id, res, "Invalid administrator ID.");

export const createAdminAccountController = async (req, res, next) => {
  try {
    const body = validate(createAdminSchema, req.body, res, "Invalid administrator details.");
    if (!body) return;
    const result = await createAdminAccount({ ...body, createdById: req.userId });
    return res.status(201).json({
      success: true,
      message: result.emailSent
        ? "Administrator account created and password-setup invitation sent. The invitation expires in 48 hours."
        : "Administrator account created, but its invitation could not be sent. Verify the SMTP settings; use the resend-invitation action to try again.",
      data: result.admin,
      emailSent: result.emailSent,
    });
  } catch (error) {
    next(error);
  }
};

export const inviteAdminController = async (req, res, next) => {
  try {
    const body = validate(invitationSchema, req.body, res, "Invalid administrator invitation.");
    if (!body) return;
    const invitation = await inviteAdmin({ ...body, createdById: req.userId });
    return res.status(201).json({
      success: true,
      message: "Administrator invitation sent. It expires in 48 hours.",
      data: invitation,
    });
  } catch (error) {
    next(error);
  }
};

export const resendAdminInvitationController = async (req, res, next) => {
  try {
    const id = validateId(req.params.id, res);
    if (!id) return;
    const result = await resendAdminInvitation(id, req.userId);
    return res.status(200).json({
      success: true,
      message: `Password-setup invitation sent to ${result.email}.`,
    });
  } catch (error) {
    next(error);
  }
};

export const acceptAdminInvitationController = async (req, res, next) => {
  try {
    const body = validate(
      acceptInvitationSchema,
      req.body,
      res,
      "Invalid administrator registration details.",
    );
    if (!body) return;
    const admin = await acceptAdminInvitation(body);
    return res.status(201).json({
      success: true,
      message: "Administrator account activated. You can now sign in.",
      data: admin,
    });
  } catch (error) {
    next(error);
  }
};

export const changeAdminRoleController = async (req, res, next) => {
  try {
    const id = validateId(req.params.id, res);
    if (!id) return;
    const body = validate(adminRoleSchema, req.body, res, "Invalid administrator role.");
    if (!body) return;
    const admin = await changeAdminRole(id, body.role);
    if (!admin) {
      return res.status(404).json({
        success: false,
        message: "Administrator account not found.",
      });
    }
    return res.status(200).json({
      success: true,
      message: `Administrator role changed to ${body.role === "SUPER_ADMIN" ? "Superadmin" : "Admin"}.`,
      data: admin,
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminManagementStatsController = async (req, res, next) => {
  try {
    const stats = await getAdminManagementStats();
    return res.status(200).json({
      success: true,
      message: "Administrator statistics retrieved successfully.",
      data: stats,
    });
  } catch (error) {
    next(error);
  }
};

export const listAdminManagementAdminsController = async (req, res, next) => {
  try {
    const query = validate(
      listQuerySchema,
      req.query,
      res,
      "Invalid administrator list filters.",
    );
    if (!query) return;
    const result = await listAdminManagementAdmins(query);
    return res.status(200).json({
      success: true,
      message: "Administrator accounts retrieved successfully.",
      data: result.admins,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminManagementAdminController = async (req, res, next) => {
  try {
    const id = validateId(req.params.id, res);
    if (!id) return;
    const admin = await getAdminManagementAdmin(id);
    if (!admin) {
      return res.status(404).json({
        success: false,
        message: "Administrator account not found.",
      });
    }
    return res.status(200).json({
      success: true,
      message: "Administrator details retrieved successfully.",
      data: admin,
    });
  } catch (error) {
    next(error);
  }
};

export const updateAdminManagementAdminController = async (
  req,
  res,
  next,
) => {
  try {
    const id = validateId(req.params.id, res);
    if (!id) return;
    const body = validate(
      updateSchema,
      req.body,
      res,
      "Invalid administrator details.",
    );
    if (!body) return;
    const admin = await updateAdminManagementAdmin(id, body.fullName);
    if (!admin) {
      return res.status(404).json({
        success: false,
        message: "Administrator account not found.",
      });
    }
    return res.status(200).json({
      success: true,
      message: "Administrator details updated successfully.",
      data: admin,
    });
  } catch (error) {
    next(error);
  }
};

export const setAdminManagementStatusController = async (req, res, next) => {
  try {
    const id = validateId(req.params.id, res);
    if (!id) return;
    const body = validate(
      statusSchema,
      req.body,
      res,
      "Invalid administrator status.",
    );
    if (!body) return;
    const admin = await setAdminManagementStatus(id, body.isActive);
    if (!admin) {
      return res.status(404).json({
        success: false,
        message: "Administrator account not found.",
      });
    }
    return res.status(200).json({
      success: true,
      message: `Administrator account ${body.isActive ? "reactivated" : "suspended"} successfully.`,
      data: admin,
    });
  } catch (error) {
    next(error);
  }
};

export const exportAdminManagementCsvController = async (req, res, next) => {
  const filters = validate(
    exportQuerySchema,
    req.query,
    res,
    "Invalid administrator export filters.",
  );
  if (!filters) return;

  res.status(200);
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader(
    "Content-Disposition",
    'attachment; filename="slackit-admin-accounts.csv"',
  );
  res.write(`\uFEFF${ADMIN_MANAGEMENT_CSV_HEADERS}\r\n`);
  try {
    for await (const row of streamAdminManagementCsv(filters)) {
      if (!res.write(`${row}\r\n`)) await once(res, "drain");
    }
    return res.end();
  } catch (error) {
    if (res.headersSent) {
      console.error("Admin account CSV export failed after response started:", error);
      return res.destroy(error);
    }
    return next(error);
  }
};
