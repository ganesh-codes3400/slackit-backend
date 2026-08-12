import notificationModel from "../models/notificationModel.js";

class NotificationService {

  async getNotificationSettings(userId) {

    let settings = await notificationModel.getByUserId(userId);


    if (!settings) {
      settings = await notificationModel.create(userId);
    }

    return settings;
  }


  async updateNotificationSettings(userId, payload) {

    let settings = await notificationModel.getByUserId(userId);

    if (!settings) {
      settings = await notificationModel.create(userId);
    }

    return notificationModel.update(userId, payload);
  }


  async unsubscribeAllNotifications(userId) {

    let settings = await notificationModel.getByUserId(userId);

    if (!settings) {
      settings = await notificationModel.create(userId);
    }

    return notificationModel.unsubscribeAll(userId);
  }

  async canSendEmail(userId) {

    const settings = await this.getNotificationSettings(userId);

    return settings.emailNotifications;

  }

  async canSendSecurityEmail(userId, settingKey) {
    const settings = await this.getNotificationSettings(userId);

    return Boolean(
      settings.emailNotifications &&
      settings[settingKey]
    );
  }

}

export default new NotificationService();
