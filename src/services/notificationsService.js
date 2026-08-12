import prisma from '../config/database.js';
import { sendPushNotification } from "../services/fireBaseNotificationService.js";

export const saveNotificationTokenService = async (
  userId,
  token,
  platform
) => {

   if (token.split(".").length === 3) {
    throw new Error("JWT token cannot be used as an FCM token.");
  }

  const existingToken = await prisma.notificationToken.findUnique({
    where: {
      token,
    },
  });

  if (existingToken) {

    return await prisma.notificationToken.update({
      where: {
        token,
      },
      data: {
        userId,
        platform,
      },
    });

  }

  return await prisma.notificationToken.create({
    data: {
      token,
      platform,
      userId,
    },
  });



};





export const sendTestNotificationService = async (userId, title, message) => {
  const tokens = await prisma.notificationToken.findMany({
    where: { userId },
  });

  if (!tokens.length) {
    throw new Error("No notification tokens found.");
  }

  const results = await Promise.all(
    tokens.map(async (device) => {
      try {
        const response = await sendPushNotification(
          device.token,
          title,
          message
        );

        return {
          tokenId: device.id,
          success: true,
          messageId: response,
        };
      } catch (error) {
        const invalidTokenErrors = [
          "messaging/invalid-registration-token",
          "messaging/registration-token-not-registered",
        ];

        if (invalidTokenErrors.includes(error.code)) {
          await prisma.notificationToken.delete({
            where: { id: device.id },
          });
        }

        return {
          tokenId: device.id,
          success: false,
          error: error.message,
        };
      }
    })
  );

  return results;
};