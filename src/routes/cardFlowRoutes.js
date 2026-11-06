import express from 'express';
import { authenticate } from '../middlewares/auth.js';
import upload from '../middlewares/upload.js';
import {
  listTemplates,
  getMyCardDesigns,
  createCardDesign,
  previewCardDesign,
  getCardDesignById,
  uploadCardAsset,
  updateCardDesign,
  deleteCardDesign,
  publishCardDesign,
  unpublishCardDesign,
  getCart,
  addCartItem,
  updateCartItem,
  removeCartItem,
  clearCart,
  previewCheckout,
  createOrderFromCart,
  getOrders,
  getOrderById,
  getPublicCardProfile,
  getPublicCardPricingController,
} from '../controllers/cardFlowController.js';
import {
  createCardDesignSchema,
  updateCardDesignSchema,
  previewCardDesignSchema,
  addCartItemSchema,
  updateCartItemSchema,
  checkoutPreviewSchema,
  createOrderSchema,
} from '../validations/cardFlowValidation.js';

const router = express.Router();
const setCardAssetType = (assetType) => (req, res, next) => {
  req.params.assetType = assetType;
  return next();
};

router.get('/public/profile/:slug', getPublicCardProfile);
router.get('/pricing', getPublicCardPricingController);
router.get('/templates', listTemplates);

router.use(authenticate);

router.get('/my-designs', getMyCardDesigns);
router.post('/preview', (req, res, next) => {
  const { error, value } = previewCardDesignSchema.validate(req.body, { abortEarly: false });
  if (error) {
    return res.status(400).json({ success: false, message: 'Validation failed', errors: error.details.map((d) => d.message) });
  }
  req.body = value;
  return previewCardDesign(req, res, next);
});
router.post('/', (req, res, next) => {
  const { error, value } = createCardDesignSchema.validate(req.body, { abortEarly: false });
  if (error) {
    return res.status(400).json({ success: false, message: 'Validation failed', errors: error.details.map((d) => d.message) });
  }
  req.body = value;
  return createCardDesign(req, res, next);
});

router.get('/cart', getCart);
router.post('/cart/items', (req, res, next) => {
  const { error, value } = addCartItemSchema.validate(req.body, { abortEarly: false });
  if (error) {
    return res.status(400).json({ success: false, message: 'Validation failed', errors: error.details.map((d) => d.message) });
  }
  req.body = value;
  return addCartItem(req, res, next);
});
router.patch('/cart/items/:itemId', (req, res, next) => {
  const { error, value } = updateCartItemSchema.validate(req.body, { abortEarly: false });
  if (error) {
    return res.status(400).json({ success: false, message: 'Validation failed', errors: error.details.map((d) => d.message) });
  }
  req.body = value;
  return updateCartItem(req, res, next);
});
router.delete('/cart/items/:itemId', removeCartItem);
router.delete('/cart', clearCart);

router.post('/checkout/preview', (req, res, next) => {
  const { error, value } = checkoutPreviewSchema.validate(req.body, { abortEarly: false });
  if (error) {
    return res.status(400).json({ success: false, message: 'Validation failed', errors: error.details.map((d) => d.message) });
  }
  req.body = value;
  return previewCheckout(req, res, next);
});
router.post(
  '/checkout/create-order',
  /*
    #swagger.tags = ['Cards - Checkout']
    #swagger.summary = 'Create an order from the authenticated user cart'
    #swagger.requestBody = {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            required: ['shippingAddressId'],
            properties: {
              shippingAddressId: { type: 'string', example: 'ID_FROM_POST_API_ADDRESSES' },
              sameAsShipping: { type: 'boolean', default: true, example: true },
              billingAddressId: { type: 'string', description: 'Required when sameAsShipping is false', example: 'ID_FROM_POST_API_ADDRESSES' },
              contactEmail: { type: 'string', format: 'email', example: 'ganesh@example.com' },
              contactPhone: { type: 'string', example: '9876543210' },
              paymentMethod: { type: 'string', enum: ['DUMMY', 'COD', 'UPI', 'CARD'] },
              expectedPrices: {
                type: 'array',
                description: 'Prices currently displayed to the customer; used only to detect changes and never as order prices.',
                items: {
                  type: 'object',
                  required: ['itemId', 'unitPrice'],
                  properties: {
                    itemId: { type: 'string' },
                    unitPrice: { type: 'number' },
                  },
                },
              },
              notes: { type: 'string', maxLength: 250 }
            }
          }
        }
      }
    }
    #swagger.responses[201] = { description: 'Order created', schema: { success: true, message: 'Order created successfully', data: { orderId: 'generated-order-id', id: 'generated-order-id', orderNumber: 'SLACKIT-1729000000000', status: 'CREATED', paymentStatus: 'PENDING' } } }
    #swagger.responses[400] = { description: 'The authenticated user cart is empty or checkout data is invalid' }
    #swagger.responses[409] = { description: 'Card pricing changed since the customer last reviewed the cart' }
    #swagger.responses[404] = { description: 'Shipping address not found for this user' }
  */
  (req, res, next) => {
  const { error, value } = createOrderSchema.validate(req.body, { abortEarly: false });
  if (error) {
    return res.status(400).json({ success: false, message: 'Validation failed', errors: error.details.map((d) => d.message) });
  }
  req.body = value;
  return createOrderFromCart(req, res, next);
  },
);
router.get('/checkout/orders', getOrders);
router.get('/checkout/orders/:id', getOrderById);

router.get('/:id', getCardDesignById);
router.post('/:id/logo', upload.single('image'), setCardAssetType('logo'), uploadCardAsset);
router.post('/:id/qr-code', upload.single('image'), setCardAssetType('qr-code'), uploadCardAsset);
router.put('/:id', (req, res, next) => {
  const { error, value } = updateCardDesignSchema.validate(req.body, { abortEarly: false });
  if (error) {
    return res.status(400).json({ success: false, message: 'Validation failed', errors: error.details.map((d) => d.message) });
  }
  req.body = value;
  return updateCardDesign(req, res, next);
});
router.delete('/:id', deleteCardDesign);
router.post('/:id/publish', publishCardDesign);
router.post('/:id/unpublish', unpublishCardDesign);

export default router;
