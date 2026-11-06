import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import swaggerUi from 'swagger-ui-express';
import dotenv from 'dotenv';
import userRoutes from './routes/userRoutes.js';
import authRoutes from './routes/authRoutes.js';
import businessRoutes from "./routes/businessRoutes.js";
import notificationRoutes from './routes/notificationsRoutes.js';
import { errorHandler } from './middlewares/errorHandler.js';
import swaggerDocument from './swagger-output.json' with { type: 'json' };
import productRoutes from "./routes/productRoutes.js";
import serviceRoutes from "./routes/serviceRoutes.js";
import advertisementRoutes from "./routes/advertisementRoutes.js";
import cardFlowRoutes from './routes/cardFlowRoutes.js';
import addressRoutes from './routes/addressRoutes.js';
import adminAuthRoutes from "./routes/adminAuthRoutes.js";
import adminBusinessRoutes from "./routes/adminBusinessRoutes.js";
import adminListingRoutes from "./routes/adminListingRoutes.js";
import adminAdvertisementRoutes from "./routes/adminAdvertisementRoutes.js";
import adminSettingsRoutes from "./routes/adminSettingsRoutes.js";
import adminCardPricingRoutes from "./routes/adminCardPricingRoutes.js";
import adminOrderRoutes from "./routes/adminOrderRoutes.js";
import adminReportRoutes from "./routes/adminReportRoutes.js";
import adminManagementRoutes from "./routes/adminManagementRoutes.js";
import adminAuditRoutes from "./routes/adminAuditRoutes.js";
import adminDashboardRoutes from "./routes/adminDashboardRoutes.js";
import { enforceMaintenanceMode } from "./middlewares/platformSettings.js";
dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;


// const limiter = rateLimit({
//   windowMs: 15 * 60 * 1000,
//   max:100, 
//   message :{
//     success:false,
//     message:'Too many request from this IP, Please try it again'
//   }
// });


app.use(helmet());
const allowedOrigins = [
  "http://localhost:5173",
   "http://localhost:5000",
  process.env.FRONTEND_URL,
].filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      console.log("Origin:", origin);
     if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
  })
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
// app.use('/api', limiter);
// app.use('/api')

app.use('/swagger', swaggerUi.serve, swaggerUi.setup(swaggerDocument));

app.use(enforceMaintenanceMode);
app.use('/api/auth', authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/business", businessRoutes);
app.use("/api/admin/businesses", adminBusinessRoutes);
app.use("/api/admin/listings", adminListingRoutes);
app.use("/api/admin/advertisements", adminAdvertisementRoutes);
app.use("/api/admin/settings", adminSettingsRoutes);
app.use("/api/admin/card-pricing", adminCardPricingRoutes);
app.use("/api/admin/orders", adminOrderRoutes);
app.use("/api/admin/reports", adminReportRoutes);
app.use("/api/admin/management", adminManagementRoutes);
app.use("/api/admin/audit-log", adminAuditRoutes);
app.use("/api/admin/dashboard", adminDashboardRoutes);
app.use("/api/products", productRoutes);
app.use("/api/services", serviceRoutes);
app.use("/api/advertisements", advertisementRoutes);
app.use('/api/cards', cardFlowRoutes);
app.use('/api/addresses', addressRoutes);
app.use("/api/admin/auth", adminAuthRoutes);
app.get("/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Server is running",
  });
});
app.use(errorHandler);

export default app;