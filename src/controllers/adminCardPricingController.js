import Joi from "joi";
import {
  getAdminCardPricing,
  updateAdminCardPricing,
} from "../services/adminCardPricingService.js";

const cardMaterials = ["PVC", "METAL", "WOODEN"];
const cardPricingSchema = Joi.object({
  name: Joi.string().trim().min(1).max(100).required(),
  description: Joi.string().trim().max(1000).allow("").required(),
  price: Joi.number().precision(2).min(0.01).max(99999999.99).required(),
  compareAtPrice: Joi.number()
    .precision(2)
    .min(0)
    .max(99999999.99)
    .required(),
  isAvailable: Joi.boolean().required(),
  featured: Joi.boolean().required(),
}).unknown(false);

export const getAdminCardPricingController = async (_req, res, next) => {
  try {
    const cards = await getAdminCardPricing();
    return res.status(200).json({
      success: true,
      message: "Card pricing retrieved successfully.",
      data: { cards },
    });
  } catch (error) {
    next(error);
  }
};

export const updateAdminCardPricingController = async (req, res, next) => {
  try {
    const material = req.params.material.toUpperCase();
    if (!cardMaterials.includes(material)) {
      return res.status(400).json({
        success: false,
        message: "Unsupported card material.",
        errors: [`"material" must be one of [${cardMaterials.join(", ")}]`],
      });
    }

    const { error, value } = cardPricingSchema.validate(req.body, {
      abortEarly: false,
      convert: true,
    });
    if (error) {
      return res.status(400).json({
        success: false,
        message: "Invalid card pricing.",
        errors: error.details.map(({ message }) => message),
      });
    }
    if (value.compareAtPrice < value.price) {
      return res.status(400).json({
        success: false,
        message: "Invalid card pricing.",
        errors: [
          '"compareAtPrice" must be greater than or equal to "price"',
        ],
      });
    }

    const card = await updateAdminCardPricing(material, value, req.userId);
    return res.status(200).json({
      success: true,
      message: "Card pricing updated successfully.",
      data: card,
    });
  } catch (error) {
    next(error);
  }
};
