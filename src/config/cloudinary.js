import { v2 as cloudinary } from "cloudinary";
import dotenv from "dotenv";

dotenv.config();

const cloudinaryConfig = {
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
};

cloudinary.config(cloudinaryConfig);

export const assertCloudinaryConfigured = () => {
  const missingVariables = [
    ["CLOUDINARY_CLOUD_NAME", cloudinaryConfig.cloud_name],
    ["CLOUDINARY_API_KEY", cloudinaryConfig.api_key],
    ["CLOUDINARY_API_SECRET", cloudinaryConfig.api_secret],
  ]
    .filter(([, value]) => !value)
    .map(([name]) => name);

  if (missingVariables.length > 0) {
    const error = new Error(
      `Cloudinary is not configured. Set ${missingVariables.join(", ")}.`
    );
    error.statusCode = 500;
    throw error;
  }
};

export default cloudinary;
