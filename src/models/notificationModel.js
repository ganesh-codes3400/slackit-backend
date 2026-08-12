import prisma from '../config/database.js';

class NotificationModel {

  async getByUserId(userId) {
    return prisma.notificationPreference.findUnique({
      where: {
        userId,
      },
    });
  }

  async create(userId) {
    return prisma.notificationPreference.create({
      data: {
        userId,
      },
    });
  }

  async update(userId, data) {
    return prisma.notificationPreference.update({
      where: {
        userId,
      },
      data,
    });
  }

  async unsubscribeAll(userId) {
    return prisma.notificationPreference.update({
      where: {
        userId,
      },
      data: {
        emailNotifications: false,
        smsNotifications: false,
        pushNotifications: false,
        unusualActivity: false,
        newBrowserSignIn: false,
      },
    });
  }
}

export default new NotificationModel();