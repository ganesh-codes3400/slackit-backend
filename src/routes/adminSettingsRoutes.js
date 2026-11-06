import express from "express";
import {
  getAdminSettingsController,
  resetAdminSettingsController,
  updateAdminSettingsController,
} from "../controllers/adminSettingsController.js";
import { authenticate, authorize } from "../middlewares/auth.js";
import { ROLES } from "../utils/constants.js";
import { captureAdminAuditEvent } from "../middlewares/adminAudit.js";

const router = express.Router();
router.use(
  authenticate,
  authorize(ROLES.ADMIN),
  captureAdminAuditEvent,
);

router.get(
  "/",
  /*
    #swagger.tags = ['Admin Settings']
    #swagger.summary = 'Get current persisted administration settings'
    #swagger.description = 'Returns saved general, security, notification, platform, and payment preferences. Maintenance, registration availability and email verification, default registration role, and business/listing/advertisement write controls are enforced. Security, notification, profile-image, and payment preferences are persisted but are not yet enforced.'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.responses[200] = { description: 'Current settings, last update metadata, and enforcement availability' }
    #swagger.responses[401] = { description: 'Missing or invalid administrator token' }
    #swagger.responses[403] = { description: 'Administrator role required' }
  */
  getAdminSettingsController,
);

router.put(
  "/",
  /*
    #swagger.tags = ['Admin Settings']
    #swagger.summary = 'Replace administration settings'
    #swagger.description = 'Requires the complete settings object returned by GET. Invalid fields and unknown properties are rejected. Maintenance, registration availability and email verification, default registration role, and business/listing/advertisement write controls are enforced. Security, notification, profile-image, and payment preferences are saved but are not yet enforced.'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.requestBody = {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            required: ['settings'],
            properties: {
              settings: {
                type: 'object',
                required: ['general', 'security', 'notifications', 'platform', 'payments'],
                properties: {
                  general: {
                    type: 'object',
                    required: ['platformName', 'supportEmail', 'contactEmail', 'timezone', 'language', 'dateFormat', 'maintenanceMessage'],
                    properties: {
                      platformName: { type: 'string', minLength: 1, maxLength: 80 },
                      supportEmail: { type: 'string', format: 'email' },
                      contactEmail: { type: 'string', format: 'email' },
                      timezone: { type: 'string', enum: ['Asia/Kolkata', 'UTC', 'Asia/Dubai', 'Europe/London', 'America/New_York'] },
                      language: { type: 'string', enum: ['en', 'hi', 'te'] },
                      dateFormat: { type: 'string', enum: ['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD'] },
                      maintenanceMessage: { type: 'string', maxLength: 500 }
                    }
                  },
                  security: {
                    type: 'object',
                    required: ['sessionTimeout', 'minPasswordLength', 'requireUppercase', 'requireNumber', 'requireSpecialCharacter', 'requireTwoFactor', 'notifyNewLogin', 'maxLoginAttempts'],
                    properties: {
                      sessionTimeout: { type: 'integer', minimum: 5, maximum: 480 },
                      minPasswordLength: { type: 'integer', minimum: 8, maximum: 64 },
                      requireUppercase: { type: 'boolean' },
                      requireNumber: { type: 'boolean' },
                      requireSpecialCharacter: { type: 'boolean' },
                      requireTwoFactor: { type: 'boolean' },
                      notifyNewLogin: { type: 'boolean' },
                      maxLoginAttempts: { type: 'integer', minimum: 3, maximum: 10 }
                    }
                  },
                  notifications: {
                    type: 'object',
                    required: ['newUserRegistration', 'newOrder', 'advertisementSubmitted', 'advertisementPayment', 'securityAlerts', 'adminChanges', 'dailySummary', 'notificationEmail'],
                    properties: {
                      newUserRegistration: { type: 'boolean' },
                      newOrder: { type: 'boolean' },
                      advertisementSubmitted: { type: 'boolean' },
                      advertisementPayment: { type: 'boolean' },
                      securityAlerts: { type: 'boolean' },
                      adminChanges: { type: 'boolean' },
                      dailySummary: { type: 'boolean' },
                      notificationEmail: { type: 'string', format: 'email' }
                    }
                  },
                  platform: {
                    type: 'object',
                    required: ['allowRegistration', 'requireEmailVerification', 'requireProfileImage', 'allowBusinessProfiles', 'allowProductListings', 'allowAdvertisements', 'maintenanceMode', 'defaultUserRole'],
                    properties: {
                      allowRegistration: { type: 'boolean' },
                      requireEmailVerification: { type: 'boolean' },
                      requireProfileImage: { type: 'boolean' },
                      allowBusinessProfiles: { type: 'boolean' },
                      allowProductListings: { type: 'boolean' },
                      allowAdvertisements: { type: 'boolean' },
                      maintenanceMode: { type: 'boolean' },
                      defaultUserRole: { type: 'string', enum: ['USER', 'INSTRUCTOR'] }
                    }
                  },
                  payments: {
                    type: 'object',
                    required: ['currency', 'currencySymbol', 'cardPurchasesEnabled', 'pvcCardEnabled', 'metalCardEnabled', 'woodenCardEnabled', 'requirePaymentConfirmation', 'taxPercentage'],
                    properties: {
                      currency: { type: 'string', enum: ['INR', 'USD', 'EUR', 'GBP'] },
                      currencySymbol: { type: 'string', enum: ['₹', '$', '€', '£'] },
                      cardPurchasesEnabled: { type: 'boolean' },
                      pvcCardEnabled: { type: 'boolean' },
                      metalCardEnabled: { type: 'boolean' },
                      woodenCardEnabled: { type: 'boolean' },
                      requirePaymentConfirmation: { type: 'boolean' },
                      taxPercentage: { type: 'number', minimum: 0, maximum: 100 }
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
    #swagger.responses[200] = { description: 'Settings saved and returned with update metadata' }
    #swagger.responses[400] = { description: 'Invalid, incomplete, or unknown settings fields' }
    #swagger.responses[401] = { description: 'Missing or invalid administrator token' }
    #swagger.responses[403] = { description: 'Administrator role required' }
  */
  updateAdminSettingsController,
);

router.post(
  "/reset",
  /*
    #swagger.tags = ['Admin Settings']
    #swagger.summary = 'Reset administration settings to defaults'
    #swagger.description = 'Overwrites all saved settings and records the administrator who performed the reset.'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.responses[200] = { description: 'Default settings restored' }
    #swagger.responses[401] = { description: 'Missing or invalid administrator token' }
    #swagger.responses[403] = { description: 'Administrator role required' }
  */
  resetAdminSettingsController,
);

export default router;
