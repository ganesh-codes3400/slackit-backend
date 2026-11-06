import express from "express";

import {
  createAdvertisementController,
  getAdvertisementsController,
  getAdvertisementController,
  updateAdvertisementController,
  deleteAdvertisementController,
  getPublicAdvertisementsController,
} from "../controllers/advertisementController.js";

import { authenticate } from "../middlewares/auth.js";
import advertisementUpload from "../middlewares/advertisementUpload.js";
import {
  validateCreateAdvertisement,
  validateUpdateAdvertisement,
} from "../validations/advertisementValidation.js";
import { requirePlatformFeature } from "../middlewares/platformSettings.js";



const router = express.Router();

router.get(
  "/public/business/:businessId",
  getPublicAdvertisementsController
);

/**
 * @swagger
 * tags:
 *   name: Advertisements
 *   description: Advertisement management APIs
 */

// Create advertisement
router.post(
  "/business/:businessId",
  authenticate,
  requirePlatformFeature("allowAdvertisements"),
  advertisementUpload.single("media"),
  validateCreateAdvertisement,
  createAdvertisementController
);

// Get all advertisements
router.get(
  "/business/:businessId",
  authenticate,
  getAdvertisementsController
);

// Get advertisement by ID
router.get(
  "/business/:businessId/:advertisementId",
  authenticate,
  requirePlatformFeature("allowAdvertisements"),
  getAdvertisementController
);

// Update advertisement
router.put(
  "/business/:businessId/:advertisementId",
  authenticate,
  advertisementUpload.single("media"),
  validateUpdateAdvertisement,
  updateAdvertisementController
);

// Delete advertisement
router.delete(
  "/business/:businessId/:advertisementId",
  authenticate,
  deleteAdvertisementController
);

export default router;