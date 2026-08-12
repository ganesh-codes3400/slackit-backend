import express from "express";
import {
  getProfile,
  updateProfile,
  requestEmailChange,
  verifyEmailChange,
  uploadProfileImage,
  deleteProfileImage,
  changePassword,
  getAllUsers,
  getUserById,
  deleteUser,
  activateUser,
  verifyUser,
  searchUsers,
  getUserStats,
  getUserByUsername,
  deactivateMyAccount,
  reactivateMyAccount,
  permanentlyDeleteMyAccount,
  getPrivacySettings,
  updatePrivacySettings,
} from "../controllers/userController.js";
import {
  getNotificationSettings,
  updateNotificationSettings,
  unsubscribeAllNotifications,
} from "../controllers/notificationController.js";
import { authenticate, authenticateForAccountDeletion, authorize } from "../middlewares/auth.js";
import { optionalAuthenticate } from "../middlewares/optionalAuth.js";
import { ROLES } from "../utils/constants.js";
import upload from "../middlewares/upload.js";

const router = express.Router();
const adminOnly = [authenticate, authorize(ROLES.ADMIN)];
router.patch("/profile/reactivate", reactivateMyAccount);
router.get("/profile", authenticate, getProfile);
router.put("/profile", authenticate, updateProfile);
router.post("/profile/email-change/request", authenticate, requestEmailChange);
router.post("/profile/email-change/verify", authenticate, verifyEmailChange);
router.post("/change-password", authenticate, changePassword);
router.post(
  "/profile/image",
  authenticate,
  upload.single("profileImage"),
  uploadProfileImage
);
router.delete("/profile/image", authenticate, deleteProfileImage);
router.delete("/profile/deactivate", authenticate, deactivateMyAccount);
router.delete("/profile/delete", authenticateForAccountDeletion, permanentlyDeleteMyAccount);

router.get("/profile/privacy", authenticate, getPrivacySettings);
router.patch("/profile/privacy", authenticate, updatePrivacySettings);

router.get(
  "/profile/notifications",
  authenticate,
  getNotificationSettings
);
router.patch(
  "/profile/notifications",
  authenticate,
  updateNotificationSettings
);
router.patch(
  "/profile/notifications/unsubscribe-all",
  authenticate,
  unsubscribeAllNotifications
);
router.get("/stats", ...adminOnly, getUserStats);
router.get("/search", ...adminOnly, searchUsers);
router.get("/", ...adminOnly, getAllUsers);
router.get("/:id", ...adminOnly, getUserById);
router.delete("/:id", ...adminOnly, deleteUser);
router.post("/:id/activate", ...adminOnly, activateUser);
router.post("/:id/verify", ...adminOnly, verifyUser);
router.get("/profile/:username", optionalAuthenticate, getUserByUsername);

export default router;
