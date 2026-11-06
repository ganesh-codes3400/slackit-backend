import express from 'express';
import { authenticate } from '../middlewares/auth.js';
import {
  createAddress,
  deleteAddress,
  getAddress,
  listAddresses,
  setDefaultAddress,
  updateAddress,
} from '../controllers/addressController.js';
import { createAddressSchema, updateAddressSchema } from '../validations/addressValidation.js';

const router = express.Router();

const validate = (schema) => (req, res, next) => {
  const { error, value } = schema.validate(req.body, { abortEarly: false, stripUnknown: true });
  if (error) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: error.details.map((detail) => detail.message),
    });
  }
  req.body = value;
  return next();
};

router.use(authenticate);
router.get('/', listAddresses);
router.post('/', validate(createAddressSchema), createAddress);
router.get('/:id', getAddress);
router.put('/:id', validate(updateAddressSchema), updateAddress);
router.patch('/:id/default', setDefaultAddress);
router.delete('/:id', deleteAddress);

export default router;