import { getAdminDashboard } from "../services/adminDashboardService.js";

export const getAdminDashboardController = async (_req, res, next) => {
  try {
    const dashboard = await getAdminDashboard();
    return res.status(200).json({
      success: true,
      message: "Admin dashboard retrieved successfully.",
      data: dashboard,
    });
  } catch (error) {
    next(error);
  }
};
