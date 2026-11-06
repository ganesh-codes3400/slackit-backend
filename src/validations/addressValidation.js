import Joi from 'joi';

const addressFields = {
  fullName: Joi.string().trim().min(2).max(100),
  firstName: Joi.string().trim().max(80).allow(''),
  lastName: Joi.string().trim().max(80).allow(''),
  company: Joi.string().trim().max(120).allow(''),
  phone: Joi.string().trim().pattern(/^(?:\+91[ -]?)?[6-9]\d{9}$/).allow(''),
  addressLine1: Joi.string().trim().min(3).max(200),
  addressLine2: Joi.string().trim().max(200).allow(''),
  city: Joi.string().trim().min(2).max(100),
  state: Joi.string().trim().min(2).max(100),
  country: Joi.string().valid('India'),
  pincode: Joi.string().trim().pattern(/^\d{6}$/),
  isDefault: Joi.boolean(),
};

export const createAddressSchema = Joi.object({
  ...addressFields,
  country: Joi.string().valid('India').default('India'),
  addressLine1: addressFields.addressLine1.required(),
  city: addressFields.city.required(),
  state: addressFields.state.required(),
  pincode: addressFields.pincode.required(),
}).custom((value, helpers) => {
  if (!value.fullName && !value.lastName) return helpers.error('any.custom');
  return {
    ...value,
    fullName: value.fullName || [value.firstName, value.lastName].filter(Boolean).join(' '),
  };
}).messages({ 'any.custom': 'Provide fullName or at least lastName with optional firstName' });

export const updateAddressSchema = Joi.object(addressFields).min(1);