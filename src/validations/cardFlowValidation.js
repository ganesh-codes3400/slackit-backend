import Joi from 'joi';

const materialValues = ['PVC', 'METAL', 'WOODEN'];
const deliveryValues = ['STANDARD', 'EXPRESS'];

export const createCardDesignSchema = Joi.object({
  name: Joi.string().trim().min(2).max(80).required(),
  templateId: Joi.string().allow('').optional(),
  businessId: Joi.string().allow('').optional(),
  material: Joi.string()
    .valid(...materialValues)
    .default('PVC'),
  frontContent: Joi.object().unknown(true).required(),
  backContent: Joi.object().unknown(true).required(),
  themeColors: Joi.object().unknown(true).optional(),
});

export const updateCardDesignSchema = Joi.object({
  name: Joi.string().trim().min(2).max(80).optional(),
  templateId: Joi.string().allow('').optional(),
  businessId: Joi.string().allow('').optional(),
  material: Joi.string().valid(...materialValues).optional(),
  frontContent: Joi.object().unknown(true).optional(),
  backContent: Joi.object().unknown(true).optional(),
  themeColors: Joi.object().unknown(true).optional(),
}).min(1);

export const previewCardDesignSchema = Joi.object({
  name: Joi.string().trim().min(2).max(80).optional(),
  templateId: Joi.string().allow('').optional(),
  businessId: Joi.string().allow('').optional(),
  material: Joi.string().valid(...materialValues).default('PVC'),
  frontContent: Joi.object().unknown(true).optional(),
  backContent: Joi.object().unknown(true).optional(),
  themeColors: Joi.object().unknown(true).optional(),
});

export const addCartItemSchema = Joi.object({
  cardDesignId: Joi.string().required(),
  quantity: Joi.number().integer().min(1).max(20).default(1),
  material: Joi.string().valid(...materialValues).required(),
  deliveryType: Joi.string().valid(...deliveryValues).default('STANDARD'),
  selectedOptions: Joi.object().unknown(true).optional(),
});

export const updateCartItemSchema = Joi.object({
  quantity: Joi.number().integer().min(1).max(20).required(),
  material: Joi.string().valid(...materialValues).optional(),
  deliveryType: Joi.string().valid(...deliveryValues).optional(),
  selectedOptions: Joi.object().unknown(true).optional(),
}).min(1);

export const checkoutPreviewSchema = Joi.object({
  shippingAddressId: Joi.string().required(),
  billingAddressId: Joi.string().when('sameAsShipping', {
    is: false,
    then: Joi.required(),
    otherwise: Joi.optional(),
  }),
  sameAsShipping: Joi.boolean().default(true),
  contactEmail: Joi.string().email().optional(),
  contactPhone: Joi.string().pattern(/^[6-9]\d{9}$/).optional(),
  paymentMethod: Joi.string().valid('DUMMY', 'COD', 'UPI', 'CARD').required(),
  notes: Joi.string().max(250).allow('').optional(),
});

export const createOrderSchema = Joi.object({
  shippingAddressId: Joi.string().required(),
  billingAddressId: Joi.string().when('sameAsShipping', {
    is: false,
    then: Joi.required(),
    otherwise: Joi.optional(),
  }),
  sameAsShipping: Joi.boolean().default(true),
  contactEmail: Joi.string().email().optional(),
  contactPhone: Joi.string().pattern(/^[6-9]\d{9}$/).optional(),
  paymentMethod: Joi.string().valid('DUMMY', 'COD', 'UPI', 'CARD').required(),
  notes: Joi.string().max(250).allow('').optional(),
  expectedPrices: Joi.array()
    .items(
      Joi.object({
        itemId: Joi.string().required(),
        unitPrice: Joi.number().precision(2).min(0).required(),
      }).unknown(false),
    )
    .unique('itemId')
    .min(1)
    .optional(),
});

export const createPublicProfileRequestSchema = Joi.object({
  slug: Joi.string().trim().min(3).max(60).pattern(/^[a-z0-9-]+$/).required(),
});
