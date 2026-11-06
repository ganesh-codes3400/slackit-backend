import { getEffectiveAdminSettings } from "../services/adminSettingsService.js";

export const requirePlatformFeature = (feature) => async (req, res, next) => {
  try {
    const settings = await getEffectiveAdminSettings();
    if (settings.platform[feature]) return next();

    return res.status(403).json({
      success: false,
      code: "PLATFORM_FEATURE_DISABLED",
      message: "This feature is currently disabled by platform administration.",
    });
  } catch (error) {
    return next(error);
  }
};

export const enforceMaintenanceMode = async (req, res, next) => {
  if (
    req.path === "/health" ||
    req.path.startsWith("/api/admin/") ||
    req.path === "/api/admin"
  ) {
    return next();
  }

  try {
    const settings = await getEffectiveAdminSettings();
    if (!settings.platform.maintenanceMode) return next();

    return res.status(503).json({
      success: false,
      code: "MAINTENANCE_MODE",
      message: settings.general.maintenanceMessage,
    });
  } catch (error) {
    return next(error);
  }
};
