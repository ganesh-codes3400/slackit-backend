import express from "express";

import {
  createServiceController,
  getServicesController,
  getServiceByIdController,
  updateServiceController,
  deleteServiceController,
} from "../controllers/serviceController.js";
import { authenticate} from "../middlewares/auth.js";
import { validateServiceInput } from "../middlewares/validation.js";
import upload from "../middlewares/upload.js";
import { requirePlatformFeature } from "../middlewares/platformSettings.js";

const router = express.Router();

router.get("/public/:businessId", (req, res, next) =>
  getServicesController(req, res, next, true),
);
router.get("/public/:businessId/:serviceId", (req, res, next) =>
  getServiceByIdController(req, res, next, true),
);

router.use(authenticate);
// Get all services
router.get(
  "/:businessId",
  getServicesController
);

// Get single service
router.get(
  "/:businessId/:serviceId",
  getServiceByIdController
);

// Create
router.post(
  "/:businessId",
  requirePlatformFeature("allowProductListings"),
  upload.single("image"),
  validateServiceInput,
 
  createServiceController
);

// Update
router.put(
  "/:businessId/:serviceId",
  requirePlatformFeature("allowProductListings"),
  upload.single("image"),
  validateServiceInput,
  
  updateServiceController
);

// Delete
router.delete(
  "/:businessId/:serviceId",
  requirePlatformFeature("allowProductListings"),
  deleteServiceController
);

export default router;
