import prisma from "../config/database.js";

export const DEFAULT_ADMIN_SETTINGS = {
  general: {
    platformName: "SlackIt",
    supportEmail: "support@slackit.com",
    contactEmail: "admin@slackit.com",
    timezone: "Asia/Kolkata",
    language: "en",
    dateFormat: "DD/MM/YYYY",
    maintenanceMessage:
      "SlackIt is temporarily unavailable while we perform scheduled maintenance. Please try again later.",
  },
  security: {
    sessionTimeout: 30,
    minPasswordLength: 8,
    requireUppercase: true,
    requireNumber: true,
    requireSpecialCharacter: true,
    requireTwoFactor: false,
    notifyNewLogin: true,
    maxLoginAttempts: 5,
  },
  notifications: {
    newUserRegistration: true,
    newOrder: true,
    advertisementSubmitted: true,
    advertisementPayment: true,
    securityAlerts: true,
    adminChanges: true,
    dailySummary: false,
    notificationEmail: "admin@slackit.com",
  },
  platform: {
    allowRegistration: true,
    requireEmailVerification: true,
    requireProfileImage: false,
    allowBusinessProfiles: true,
    allowProductListings: true,
    allowAdvertisements: true,
    maintenanceMode: false,
    defaultUserRole: "USER",
  },
  payments: {
    currency: "INR",
    currencySymbol: "₹",
    cardPurchasesEnabled: true,
    pvcCardEnabled: true,
    metalCardEnabled: true,
    woodenCardEnabled: true,
    requirePaymentConfirmation: true,
    taxPercentage: 18,
  },
};

let settingsCache = null;
let settingsCacheExpiresAt = 0;
const SETTINGS_CACHE_TTL_MS = 5000;

const cloneDefaults = () => structuredClone(DEFAULT_ADMIN_SETTINGS);

const mergeSettings = (storedSettings = {}) => {
  const defaults = cloneDefaults();
  return Object.fromEntries(
    Object.entries(defaults).map(([section, values]) => [
      section,
      { ...values, ...(storedSettings[section] || {}) },
    ]),
  );
};

const getSettingsRecord = async () => {
  const defaultSettings = JSON.stringify(cloneDefaults());
  await prisma.$executeRaw`
    INSERT INTO "AdminSettings" ("id", "settings", "updatedAt")
    VALUES ('global', CAST(${defaultSettings} AS JSONB), CURRENT_TIMESTAMP)
    ON CONFLICT ("id") DO NOTHING
  `;
  const [record] = await prisma.$queryRaw`
    SELECT "settings", "updatedAt", "updatedById"
    FROM "AdminSettings"
    WHERE "id" = 'global'
  `;
  return record;
};

const toAdminSettingsResponse = async (record) => {
  const updatedBy = record.updatedById
    ? await prisma.user.findUnique({
        where: { id: record.updatedById },
        select: { id: true, fullName: true, userName: true },
      })
    : null;

  return {
    settings: mergeSettings(record.settings),
    updatedAt: record.updatedAt,
    updatedBy,
  };
};

export const getEffectiveAdminSettings = async () => {
  if (settingsCache && settingsCacheExpiresAt > Date.now()) {
    return structuredClone(settingsCache);
  }

  const record = await getSettingsRecord();
  settingsCache = mergeSettings(record.settings);
  settingsCacheExpiresAt = Date.now() + SETTINGS_CACHE_TTL_MS;
  return structuredClone(settingsCache);
};

export const getAdminSettings = async () => {
  const record = await getSettingsRecord();
  settingsCache = mergeSettings(record.settings);
  settingsCacheExpiresAt = Date.now() + SETTINGS_CACHE_TTL_MS;
  return toAdminSettingsResponse(record);
};

export const updateAdminSettings = async (settings, updatedById) => {
  const serializedSettings = JSON.stringify(settings);
  await prisma.$executeRaw`
    INSERT INTO "AdminSettings" ("id", "settings", "updatedById", "updatedAt")
    VALUES ('global', CAST(${serializedSettings} AS JSONB), ${updatedById}, CURRENT_TIMESTAMP)
    ON CONFLICT ("id") DO UPDATE
    SET "settings" = EXCLUDED."settings",
        "updatedById" = EXCLUDED."updatedById",
        "updatedAt" = CURRENT_TIMESTAMP
  `;
  settingsCache = mergeSettings(settings);
  settingsCacheExpiresAt = Date.now() + SETTINGS_CACHE_TTL_MS;
  return toAdminSettingsResponse(await getSettingsRecord());
};

export const resetAdminSettings = async (updatedById) =>
  updateAdminSettings(cloneDefaults(), updatedById);
