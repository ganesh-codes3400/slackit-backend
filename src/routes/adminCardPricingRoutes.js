import express from "express";
import {
  getAdminCardPricingController,
  updateAdminCardPricingController,
} from "../controllers/adminCardPricingController.js";
import { authenticate, authorize } from "../middlewares/auth.js";
import { ROLES } from "../utils/constants.js";
import { captureAdminAuditEvent } from "../middlewares/adminAudit.js";

const router = express.Router();
router.use(
  authenticate,
  authorize(ROLES.ADMIN),
  captureAdminAuditEvent,
);

router.get(
  "/",
  /*
    #swagger.tags = ['Admin Card Pricing']
    #swagger.summary = 'List card catalog prices'
    #swagger.description = 'Returns pricing and availability for the three card materials supported by checkout: PVC, METAL, and WOODEN. Each record includes real card-design and historical order counts.'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.responses[200] = { description: 'Card pricing and catalog records' }
    #swagger.responses[401] = { description: 'Missing or invalid administrator token' }
    #swagger.responses[403] = { description: 'Administrator role required' }
  */
  getAdminCardPricingController,
);

router.put(
  "/:material",
  /*
    #swagger.tags = ['Admin Card Pricing']
    #swagger.summary = 'Update a supported card catalog price'
    #swagger.description = 'Replaces catalog details, selling price, compare-at price, availability, and featured state for one supported material. Updated selling prices are used when cart items are priced and when checkout totals and orders are created. Existing orders keep their saved price.'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.parameters['material'] = { in: 'path', required: true, type: 'string', description: 'PVC, METAL, or WOODEN' }
    #swagger.requestBody = {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            required: ['name', 'description', 'price', 'compareAtPrice', 'isAvailable', 'featured'],
            properties: {
              name: { type: 'string', minLength: 1, maxLength: 100, example: 'PVC NFC Card' },
              description: { type: 'string', maxLength: 1000, example: 'Lightweight, durable NFC card.' },
              price: { type: 'number', minimum: 0.01, maximum: 99999999.99, example: 999 },
              compareAtPrice: { type: 'number', minimum: 0, maximum: 99999999.99, example: 1299 },
              isAvailable: { type: 'boolean', example: true },
              featured: { type: 'boolean', example: true }
            }
          }
        }
      }
    }
    #swagger.responses[200] = { description: 'Card catalog pricing updated' }
    #swagger.responses[400] = { description: 'Unsupported material or invalid card pricing payload' }
    #swagger.responses[401] = { description: 'Missing or invalid administrator token' }
    #swagger.responses[403] = { description: 'Administrator role required' }
  */
  updateAdminCardPricingController,
);

export default router;
