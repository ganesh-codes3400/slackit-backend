import express from "express";

import {
  createProductController,
  getProductsController,
  getProductByIdController,
  updateProductController,
  deleteProductController,
} from "../controllers/productController.js";
import upload from "../middlewares/upload.js";
import { authenticate} from "../middlewares/auth.js";
import { validateProductInput } from "../middlewares/validation.js";
import { requirePlatformFeature } from "../middlewares/platformSettings.js";

const router = express.Router();

router.get("/public/:businessId", (req, res, next) =>
  getProductsController(req, res, next, true),
);
router.get("/public/:businessId/:productId", (req, res, next) =>
  getProductByIdController(req, res, next, true),
);

router.use(authenticate);
// Get all products of a business
router.get(
  "/:businessId",
  getProductsController
);

// Get single product
router.get(
  "/:businessId/:productId",
  getProductByIdController
);

// Create product
router.post(
  "/:businessId",
  requirePlatformFeature("allowProductListings"),
   upload.single("image"),
  validateProductInput,
 
  createProductController
);

// Update product
router.put(
  "/:businessId/:productId",
  requirePlatformFeature("allowProductListings"),
  upload.single("image"),
  validateProductInput,
  
  updateProductController
);

// Delete product
router.delete(
  "/:businessId/:productId",
  requirePlatformFeature("allowProductListings"),
  deleteProductController
);

export default router;
