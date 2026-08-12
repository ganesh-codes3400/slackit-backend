import Joi from "joi";

const isJwt = (value) => value.split(".").length === 3;

export const saveNotificationTokenSchema = Joi.object({
  token: Joi.string()
    .trim()
    .min(20)
    .required()
    .custom((value, helpers) => {
      if (isJwt(value)) {
        return helpers.error("any.invalid");
      }

      return value;
    })
    .messages({
      "any.invalid":
        "token must be an FCM registration token, not a JWT access token.",
    }),

  platform: Joi.string()
    .valid("WEB", "ANDROID", "IOS")
    .required(),
});

export const sendNotificationSchema = Joi.object({
  title: Joi.string().required(),
  message: Joi.string().required(),
});