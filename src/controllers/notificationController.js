import notificationService from "../services/notificationService.js";
import { HTTP_STATUS } from "../utils/constants.js";


export const getNotificationSettings = async (req, res, next) => {
  try {
    const settings = await notificationService.getNotificationSettings(
      req.userId
    );

    return res.status(HTTP_STATUS.OK).json({
      success: true,
      message: "Notification settings fetched successfully.",
      data: settings,
    });
  } catch (error) {
    next(error);
  }
};

export const updateNotificationSettings = async (req, res, next) => {
  try {
    const {
      emailNotifications,
      smsNotifications,
      pushNotifications,
      unusualActivity,
      newBrowserSignIn,
    } = req.body;

    const settings =
      await notificationService.updateNotificationSettings(
        req.userId,
        {
          emailNotifications,
          smsNotifications,
          pushNotifications,
          unusualActivity,
          newBrowserSignIn,
        }
      );

    return res.status(HTTP_STATUS.OK).json({
      success: true,
      message: "Notification settings updated successfully.",
      data: settings,
    });
  } catch (error) {
    next(error);
  }
};


export const unsubscribeAllNotifications = async (
  req,
  res,
  next
) => {
  try {
    const settings =
      await notificationService.unsubscribeAllNotifications(
        req.userId
      );

    return res.status(HTTP_STATUS.OK).json({
      success: true,
      message: "All notifications disabled successfully.",
      data: settings,
    });
  } catch (error) {
    next(error);
  }
};