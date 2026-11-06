import Joi from "joi";

const adminLoginSchema = Joi.object({
  email: Joi.string().trim().email().required(),
  password: Joi.string().min(8).max(128).required(),
}).options({ abortEarly: false, stripUnknown: true });

export const validateAdminLogin = (req, res, next) => {
  const { error, value } = adminLoginSchema.validate(req.body);

  if (error) {
    return res.status(400).json({
      success: false,
      message: "Please enter a valid email and password.",
    });
  }

  req.body = value;
  return next();
};
