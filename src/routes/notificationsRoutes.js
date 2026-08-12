import express from "express";

import {saveNotificationToken,sendTestNotification} from "../controllers/notificationsController.js";
import { authenticate } from '../middlewares/auth.js';
const router = express.Router();
router.post("/token",authenticate,saveNotificationToken);
router.post("/test",authenticate,sendTestNotification);
export default router;