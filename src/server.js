import dotenv from "dotenv";
import app from "./app.js";
import "./config/firebaseAdmin.js";
import { startAdminUserExportWorker } from "./services/adminUserExportWorker.js";
import { startAdminBusinessExportWorker } from "./services/adminBusinessExportWorker.js";
import { startAdminListingExportWorker } from "./services/adminListingExportWorker.js";
import { startAdminAdvertisementExportWorker } from "./services/adminAdvertisementExportWorker.js";
import { startAdminActivityEmailWorker } from "./services/adminActivityEmailWorker.js";

dotenv.config();

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  startAdminUserExportWorker();
  startAdminBusinessExportWorker();
  startAdminListingExportWorker();
  startAdminAdvertisementExportWorker();
  startAdminActivityEmailWorker();
});