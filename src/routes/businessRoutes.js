import express from "express";
import {
  createBusiness,
  getMyBusinesses,
  getBusinessById,
  getPublicBusinessById,
  updateBusiness,
  deleteBusiness,
} from "../controllers/businessController.js";
import { authenticate} from "../middlewares/auth.js";
import upload from "../middlewares/upload.js";
import {
  validateCreateBusiness,
  validateUpdateBusiness,
} from "../middlewares/validation.js";
import { requirePlatformFeature } from "../middlewares/platformSettings.js";
const router = express.Router();

router.get("/public/:id", getPublicBusinessById);
router.use(authenticate);
router.post(
  "/",
  requirePlatformFeature("allowBusinessProfiles"),
  upload.single("logo"),
  validateCreateBusiness,
  createBusiness,
);
router.get("/",getMyBusinesses);
router.get("/:id",getBusinessById);
router.put(
  "/:id",
  requirePlatformFeature("allowBusinessProfiles"),
  upload.single("logo"),
  validateUpdateBusiness,
  updateBusiness,
);
router.delete("/:id",deleteBusiness);
export default router;
