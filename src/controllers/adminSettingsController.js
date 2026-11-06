import Joi from "joi";
import {
  getAdminSettings,
  resetAdminSettings,
  updateAdminSettings,
} from "../services/adminSettingsService.js";

const generalSettingsSchema = Joi.object({
  platformName: Joi.string().trim().min(1).max(80).required(),
  supportEmail: Joi.string().trim().email().max(254).required(),
  contactEmail: Joi.string().trim().email().max(254).required(),
  timezone: Joi.string()
    .valid(
      "Asia/Kolkata",
      "UTC",
      "Asia/Dubai",
      "Europe/London",
      "America/New_York",
    )
    .required(),
  language: Joi.string().valid("en", "hi", "te").required(),
  dateFormat: Joi.string()
    .valid("DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD")
    .required(),
  maintenanceMessage: Joi.string().trim().max(500).allow("").required(),
}).unknown(false);

const securitySettingsSchema = Joi.object({
  sessionTimeout: Joi.number().integer().min(5).max(480).required(),
  minPasswordLength: Joi.number().integer().min(8).max(64).required(),
  requireUppercase: Joi.boolean().required(),
  requireNumber: Joi.boolean().required(),
  requireSpecialCharacter: Joi.boolean().required(),
  requireTwoFactor: Joi.boolean().required(),
  notifyNewLogin: Joi.boolean().required(),
  maxLoginAttempts: Joi.number().integer().min(3).max(10).required(),
}).unknown(false);

const notificationsSettingsSchema = Joi.object({
  newUserRegistration: Joi.boolean().required(),
  newOrder: Joi.boolean().required(),
  advertisementSubmitted: Joi.boolean().required(),
  advertisementPayment: Joi.boolean().required(),
  securityAlerts: Joi.boolean().required(),
  adminChanges: Joi.boolean().required(),
  dailySummary: Joi.boolean().required(),
  notificationEmail: Joi.string().trim().email().max(254).required(),
}).unknown(false);

const platformSettingsSchema = Joi.object({
  allowRegistration: Joi.boolean().required(),
  requireEmailVerification: Joi.boolean().required(),
  requireProfileImage: Joi.boolean().required(),
  allowBusinessProfiles: Joi.boolean().required(),
  allowProductListings: Joi.boolean().required(),
  allowAdvertisements: Joi.boolean().required(),
  maintenanceMode: Joi.boolean().required(),
  defaultUserRole: Joi.string().valid("USER", "INSTRUCTOR").required(),
}).unknown(false);

const currencySymbols = {
  INR: "₹",
  USD: "$",
  EUR: "€",
  GBP: "£",
};

const paymentSettingsSchema = Joi.object({
  currency: Joi.string().valid(...Object.keys(currencySymbols)).required(),
  currencySymbol: Joi.string()
    .valid(...Object.values(currencySymbols))
    .required(),
  cardPurchasesEnabled: Joi.boolean().required(),
  pvcCardEnabled: Joi.boolean().required(),
  metalCardEnabled: Joi.boolean().required(),
  woodenCardEnabled: Joi.boolean().required(),
  requirePaymentConfirmation: Joi.boolean().required(),
  taxPercentage: Joi.number().min(0).max(100).required(),
})
  .custom((settings, helpers) => {
    if (settings.currencySymbol !== currencySymbols[settings.currency]) {
      return helpers.error("any.invalid", {
        message: "Currency symbol must match the selected currency.",
      });
    }
    return settings;
  })
  .unknown(false);

const settingsSchema = Joi.object({
  general: generalSettingsSchema.required(),
  security: securitySettingsSchema.required(),
  notifications: notificationsSettingsSchema.required(),
  platform: platformSettingsSchema.required(),
  payments: paymentSettingsSchema.required(),
}).unknown(false);
const updateRequestSchema = Joi.object({
  settings: settingsSchema.required(),
}).unknown(false);

const sendValidationError = (res, message, error) =>
  res.status(400).json({
    success: false,
    message,
    errors: error.details.map(({ message: detail }) => detail),
  });

const SETTINGS_ENFORCEMENT = {
  maintenanceMode: true,
  registrationAvailability: true,
  registrationEmailVerification: true,
  defaultUserRole: true,
  businessProfileWriteAvailability: true,
  productAndServiceWriteAvailability: true,
  advertisementWriteAvailability: true,
  profileImageRequirement: false,
  securityPolicies: false,
  notificationPreferences: false,
  paymentPreferences: false,
};

export const getAdminSettingsController = async (req, res, next) => {
  try {
    const data = await getAdminSettings();
    return res.status(200).json({
      success: true,
      message: "Admin settings retrieved successfully.",
      data,
      enforcement: SETTINGS_ENFORCEMENT,
    });
  } catch (error) {
    next(error);
  }
};

export const updateAdminSettingsController = async (req, res, next) => {
  try {
    const { error, value } = updateRequestSchema.validate(req.body, {
      abortEarly: false,
      convert: true,
    });
    if (error) {
      return sendValidationError(res, "Invalid admin settings.", error);
    }

    const data = await updateAdminSettings(value.settings, req.userId);
    return res.status(200).json({
      success: true,
      message: "Admin settings saved successfully.",
      data,
      enforcement: SETTINGS_ENFORCEMENT,
    });
  } catch (error) {
    next(error);
  }
};

export const resetAdminSettingsController = async (req, res, next) => {
  try {
    const data = await resetAdminSettings(req.userId);
    return res.status(200).json({
      success: true,
      message: "Admin settings reset to defaults.",
      data,
      enforcement: SETTINGS_ENFORCEMENT,
    });
  } catch (error) {
    next(error);
  }
};
