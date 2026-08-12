import {
  saveNotificationTokenSchema,sendNotificationSchema
} from "../validations/notificationValidation.js";

import {
  saveNotificationTokenService,
  sendTestNotificationService
} from "../services/notificationsService.js";

export const saveNotificationToken = async (
  req,
  res,
  next
) => {
  try {

    const { error } =
      saveNotificationTokenSchema.validate(req.body);

    if (error) {
      return res.status(400).json({
        success: false,
        message: error.details[0].message,
      });
    }

    const { token, platform } = req.body;

    const result =
      await saveNotificationTokenService(
        req.userId,
        token,
        platform
      );

    return res.status(200).json({
      success: true,
      message: "Notification token saved successfully.",
      data: result,
    });

  } catch (error) {
    next(error);
  }
};

export const sendTestNotification = async (
  req,
  res,
  next
) => {
  try {

    const { error } =
      sendNotificationSchema.validate(req.body);

    if (error) {
      return res.status(400).json({
        success: false,
        message: error.details[0].message,
      });
    }

    const { title, message } = req.body;

    const result =
      await sendTestNotificationService(
        req.userId,
        title,
        message
      );

    return res.status(200).json({
      success: true,
      message: "Notification sent successfully.",
      data: result,
    });

  } catch (error) {
    next(error);
  }
};