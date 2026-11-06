import * as cardFlowService from '../services/cardFlowService.js';
import { getPublicCardPricing } from '../services/adminCardPricingService.js';

export const getPublicCardPricingController = async (_req, res, next) => {
  try {
    const cards = await getPublicCardPricing();
    return res.status(200).json({
      success: true,
      data: { cards },
    });
  } catch (error) {
    next(error);
  }
};

export const listTemplates = async (req, res, next) => {
  try {
    const templates = await cardFlowService.listTemplates();
    return res.status(200).json({ success: true, data: templates });
  } catch (error) {
    next(error);
  }
};

export const getMyCardDesigns = async (req, res, next) => {
  try {
    const designs = await cardFlowService.getMyCardDesigns(req.userId);
    return res.status(200).json({ success: true, data: designs });
  } catch (error) {
    next(error);
  }
};

export const createCardDesign = async (req, res, next) => {
  /*
    #swagger.tags = ['Cards']
    #swagger.summary = 'Create a card design'
    #swagger.requestBody = {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            required: ['name', 'frontContent', 'backContent'],
            properties: {
              name: { type: 'string', example: 'My SlackIt Card' },
              templateId: { type: 'string', example: '', description: 'Optional active template ID from GET /api/cards/templates; leave blank to use no template' },
              businessId: { type: 'string', example: '', description: 'Optional business ID owned by the authenticated user; leave blank for a personal card' },
              material: { type: 'string', enum: ['PVC', 'METAL', 'WOODEN'], default: 'PVC' },
              frontContent: { type: 'object', additionalProperties: true, example: { fullName: 'Ganesh Rayala', title: 'Founder' } },
              backContent: { type: 'object', additionalProperties: true, example: { email: 'ganesh@example.com', phone: '+919876543210' } },
              themeColors: { type: 'object', additionalProperties: true, example: { primary: '#123456', text: '#ffffff' } }
            }
          }
        }
      }
    }
    #swagger.responses[201] = { description: 'Card design created' }
    #swagger.responses[400] = { description: 'Invalid card design data or image URLs supplied directly instead of uploaded through the card assets endpoint' }
    #swagger.responses[404] = { description: 'Template or business not found, inactive, or not owned by this user' }
  */
  try {
    const design = await cardFlowService.createCardDesign(req.userId, req.body);
    return res.status(201).json({ success: true, message: 'Card design created successfully', data: design });
  } catch (error) {
    next(error);
  }
};

export const previewCardDesign = async (req, res, next) => {
  /*
    #swagger.tags = ['Cards']
    #swagger.summary = 'Preview a card design without saving it'
    #swagger.requestBody = {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            properties: {
              name: { type: 'string', example: 'My SlackIt Card' },
              templateId: { type: 'string', example: '', description: 'Optional active template ID from GET /api/cards/templates' },
              businessId: { type: 'string', example: '', description: 'Optional business ID owned by the authenticated user' },
              material: { type: 'string', enum: ['PVC', 'METAL', 'WOODEN'], default: 'PVC' },
              frontContent: { type: 'object', additionalProperties: true, example: { fullName: 'Ganesh Rayala', title: 'Founder' } },
              backContent: { type: 'object', additionalProperties: true, example: { email: 'ganesh@example.com' } },
              themeColors: { type: 'object', additionalProperties: true, example: { primary: '#123456' } }
            }
          }
        }
      }
    }
    #swagger.responses[200] = { description: 'Preview generated' }
  */
  try {
    const preview = await cardFlowService.previewCardDesign(req.userId, req.body);
    return res.status(200).json({ success: true, data: preview });
  } catch (error) {
    next(error);
  }
};

export const getCardDesignById = async (req, res, next) => {
  try {
    const design = await cardFlowService.getCardDesignById(req.userId, req.params.id);
    if (!design) return res.status(404).json({ success: false, message: 'Card design not found' });
    return res.status(200).json({ success: true, data: design });
  } catch (error) {
    next(error);
  }
};

export const uploadCardAsset = async (req, res, next) => {
  /*
    #swagger.tags = ['Cards']
    #swagger.summary = 'Upload a card logo or QR image to Cloudinary'
    #swagger.requestBody = { required: true, content: { 'multipart/form-data': { schema: { type: 'object', required: ['image'], properties: { image: { type: 'string', format: 'binary' } } } } } }
    #swagger.responses[200] = { description: 'Image uploaded to Cloudinary and attached to the card design' }
    #swagger.responses[400] = { description: 'A supported image file is required' }
    #swagger.responses[404] = { description: 'Card design not found for this user' }
  */
  try {
    const design = await cardFlowService.uploadCardAsset(
      req.userId,
      req.params.id,
      req.params.assetType,
      req.file,
    );
    const urlField = req.params.assetType === 'logo' ? 'logoUrl' : 'qrCodeUrl';
    return res.status(200).json({
      success: true,
      message: 'Image uploaded to Cloudinary successfully',
      data: { cardDesignId: design.id, assetType: req.params.assetType, url: design[urlField] },
    });
  } catch (error) {
    next(error);
  }
};

export const updateCardDesign = async (req, res, next) => {
  /*
    #swagger.tags = ['Cards']
    #swagger.summary = 'Update an owned card design'
    #swagger.requestBody = {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            properties: {
              name: { type: 'string', example: 'Updated SlackIt Card' },
              templateId: { type: 'string', example: '', description: 'Optional active template ID from GET /api/cards/templates' },
              businessId: { type: 'string', example: '', description: 'Optional business ID owned by the authenticated user' },
              material: { type: 'string', enum: ['PVC', 'METAL', 'WOODEN'] },
              frontContent: { type: 'object', additionalProperties: true, example: { fullName: 'Ganesh Rayala' } },
              backContent: { type: 'object', additionalProperties: true, example: { email: 'ganesh@example.com' } },
              themeColors: { type: 'object', additionalProperties: true, example: { primary: '#123456' } }
            }
          }
        }
      }
    }
    #swagger.responses[200] = { description: 'Card design updated' }
    #swagger.responses[404] = { description: 'Card design not found' }
  */
  try {
    const design = await cardFlowService.updateCardDesign(req.userId, req.params.id, req.body);
    if (!design) return res.status(404).json({ success: false, message: 'Card design not found' });
    return res.status(200).json({ success: true, message: 'Card design updated successfully', data: design });
  } catch (error) {
    next(error);
  }
};

export const deleteCardDesign = async (req, res, next) => {
  try {
    const design = await cardFlowService.deleteCardDesign(req.userId, req.params.id);
    if (!design) return res.status(404).json({ success: false, message: 'Card design not found' });
    return res.status(200).json({ success: true, message: 'Card design deleted successfully', data: design });
  } catch (error) {
    next(error);
  }
};

export const publishCardDesign = async (req, res, next) => {
  try {
    const design = await cardFlowService.publishCardDesign(req.userId, req.params.id);
    if (!design) return res.status(404).json({ success: false, message: 'Card design not found' });
    return res.status(200).json({ success: true, message: 'Card design published successfully', data: design });
  } catch (error) {
    next(error);
  }
};

export const unpublishCardDesign = async (req, res, next) => {
  try {
    const design = await cardFlowService.unpublishCardDesign(req.userId, req.params.id);
    if (!design) return res.status(404).json({ success: false, message: 'Card design not found' });
    return res.status(200).json({ success: true, message: 'Card design unpublished successfully', data: design });
  } catch (error) {
    next(error);
  }
};

export const getCart = async (req, res, next) => {
  try {
    const cart = await cardFlowService.getCart(req.userId);
    return res.status(200).json({ success: true, data: cart });
  } catch (error) {
    next(error);
  }
};

export const addCartItem = async (req, res, next) => {
  /*
    #swagger.tags = ['Cards']
    #swagger.summary = 'Add a card design to the authenticated user cart'
    #swagger.requestBody = {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            required: ['cardDesignId', 'material'],
            properties: {
              cardDesignId: {
                type: 'string',
                description: 'Use the id returned by POST /api/cards or GET /api/cards/my-designs for the authenticated user.',
              },
              material: { type: 'string', enum: ['PVC', 'METAL', 'WOODEN'], example: 'PVC' },
              quantity: { type: 'integer', minimum: 1, maximum: 20, default: 1, example: 1 },
              deliveryType: { type: 'string', enum: ['STANDARD', 'EXPRESS'], default: 'STANDARD', example: 'STANDARD' },
              selectedOptions: { type: 'object', additionalProperties: true, example: {} }
            }
          }
        }
      }
    }
    #swagger.responses[201] = { description: 'Card design added to cart' }
    #swagger.responses[400] = { description: 'Invalid card item data' }
    #swagger.responses[404] = { description: 'Card design not found' }
  */
  try {
    const item = await cardFlowService.addCartItem(req.userId, req.body);
    return res.status(201).json({ success: true, message: 'Item added to cart', data: item });
  } catch (error) {
    next(error);
  }
};

export const updateCartItem = async (req, res, next) => {
  /*
    #swagger.tags = ['Cards']
    #swagger.summary = 'Update a cart item using its cart item ID'
    #swagger.requestBody = {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            required: ['quantity'],
            properties: {
              quantity: { type: 'integer', minimum: 1, maximum: 20, example: 2 },
              material: { type: 'string', enum: ['PVC', 'METAL', 'WOODEN'] },
              deliveryType: { type: 'string', enum: ['STANDARD', 'EXPRESS'] },
              selectedOptions: { type: 'object', additionalProperties: true, example: {} }
            }
          }
        }
      }
    }
    #swagger.responses[200] = { description: 'Cart item updated' }
    #swagger.responses[404] = { description: 'Cart item not found for this user' }
  */
  try {
    const item = await cardFlowService.updateCartItem(req.userId, req.params.itemId, req.body);
    if (!item) return res.status(404).json({ success: false, message: 'Cart item not found' });
    return res.status(200).json({ success: true, message: 'Cart item updated', data: item });
  } catch (error) {
    next(error);
  }
};

export const removeCartItem = async (req, res, next) => {
  try {
    const removed = await cardFlowService.removeCartItem(req.userId, req.params.itemId);
    if (!removed) return res.status(404).json({ success: false, message: 'Cart item not found' });
    return res.status(200).json({ success: true, message: 'Item removed from cart' });
  } catch (error) {
    next(error);
  }
};

export const clearCart = async (req, res, next) => {
  try {
    const cleared = await cardFlowService.clearCart(req.userId);
    if (!cleared) return res.status(404).json({ success: false, message: 'No active cart found' });
    return res.status(200).json({ success: true, message: 'Cart cleared successfully' });
  } catch (error) {
    next(error);
  }
};

export const previewCheckout = async (req, res, next) => {
  /*
    #swagger.tags = ['Cards - Checkout']
    #swagger.summary = 'Preview checkout for a non-empty cart'
    #swagger.requestBody = {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            required: ['shippingAddressId'],
            properties: {
              shippingAddressId: { type: 'string', example: 'cm123addressid' },
              sameAsShipping: { type: 'boolean', default: true, example: true },
              billingAddressId: { type: 'string', description: 'Required when sameAsShipping is false', example: 'cm456billingaddressid' },
              contactEmail: { type: 'string', format: 'email', example: 'ganesh@example.com' },
              contactPhone: { type: 'string', example: '9876543210' },
              paymentMethod: { type: 'string', enum: ['DUMMY', 'COD', 'UPI', 'CARD'], default: 'DUMMY' },
              notes: { type: 'string', maxLength: 250, example: 'Please deliver during business hours' }
            }
          }
        }
      }
    }
    #swagger.responses[200] = { description: 'Checkout totals and dummy payment details' }
    #swagger.responses[400] = { description: 'Cart is empty; first add a saved card using POST /api/cards/cart/items with the same Bearer token, or correct invalid checkout data' }
    #swagger.responses[404] = { description: 'Shipping address not found for this user' }
  */
  try {
    const preview = await cardFlowService.previewCheckout(req.userId, req.body);
    return res.status(200).json({ success: true, data: preview });
  } catch (error) {
    next(error);
  }
};

export const createOrderFromCart = async (req, res, next) => {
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
              shippingAddressId: { type: 'string', example: 'cm123addressid' },
              contactEmail: { type: 'string', format: 'email', example: 'ganesh@example.com' },
              contactPhone: { type: 'string', example: '9876543210' },
              paymentMethod: { type: 'string', enum: ['DUMMY', 'COD', 'UPI', 'CARD'], default: 'DUMMY' },
              notes: { type: 'string', maxLength: 250 }
            }
          }
        }
      }
    }
    #swagger.responses[201] = { description: 'Order created with dummy payment pending and an initial tracking timeline', schema: { success: true, message: 'Order created successfully', data: { orderId: 'generated-order-id', id: 'generated-order-id', orderNumber: 'SLACKIT-1729000000000', status: 'CREATED', paymentMethod: 'UPI', paymentStatus: 'PENDING', payment: { provider: 'DUMMY', status: 'PENDING', reference: 'dummy-reference' } } } }
    #swagger.responses[400] = { description: 'Cart is empty; first add a saved card using POST /api/cards/cart/items with the same Bearer token, or correct invalid checkout data' }
    #swagger.responses[404] = { description: 'Shipping address not found for this user' }
  */
  try {
    const order = await cardFlowService.createOrderFromCart(req.userId, req.body);
    return res.status(201).json({
      success: true,
      message: 'Order created successfully',
      data: { ...order, orderId: order.id },
    });
  } catch (error) {
    next(error);
  }
};

export const getOrders = async (req, res, next) => {
  try {
    const orders = await cardFlowService.getOrders(req.userId);
    return res.status(200).json({
      success: true,
      message: "Your orders were retrieved successfully.",
      data: orders,
    });
  } catch (error) {
    next(error);
  }
};

export const getOrderById = async (req, res, next) => {
  try {
    const order = await cardFlowService.getOrderById(req.userId, req.params.id);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });
    return res.status(200).json({
      success: true,
      message: "Your order was retrieved successfully.",
      data: order,
    });
  } catch (error) {
    next(error);
  }
};

export const getPublicCardProfile = async (req, res, next) => {
  try {
    const profile = await cardFlowService.getPublicCardProfile(req.params.slug);
    if (!profile) return res.status(404).json({ success: false, message: 'Public card not found' });

    const source = req.query.source || 'QR';
    await cardFlowService.logCardScan({
      cardDesignId: profile.card.id,
      scannedByUserId: req.userId || null,
      source,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      country: req.headers['x-country'] || null,
      deviceInfo: req.headers['x-device'] || null,
    });

    return res.status(200).json({ success: true, data: profile });
  } catch (error) {
    next(error);
  }
};
