import cloudinary, {
  assertCloudinaryConfigured,
} from "../config/cloudinary.js";

export const getAdvertisementMediaType = (mimetype = "") =>
  mimetype.startsWith("video/") ? "VIDEO" : "IMAGE";

export const uploadImageToCloudinary = (file, folder) => {
  if (!file) {
    const error = new Error("An image file is required");
    error.statusCode = 400;
    throw error;
  }

  assertCloudinaryConfigured();

  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      { folder, resource_type: "image" },
      (error, result) => {
        if (error) return reject(error);
        resolve({ url: result.secure_url, publicId: result.public_id });
      }
    );

    uploadStream.end(file.buffer);
  });
};

export const uploadAdvertisementMedia = (file) => {
  return new Promise((resolve, reject) => {
    if (!file) {
      return resolve(null);
    }

    assertCloudinaryConfigured();

    const mediaType = getAdvertisementMediaType(file.mimetype);
    const resourceType = mediaType === "VIDEO" ? "video" : "image";

    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: "advertisements",
        resource_type: resourceType,
      },
      (error, result) => {
        if (error) {
          return reject(error);
        }

        resolve({
          url: result.secure_url,
          publicId: result.public_id,
          mediaType,
        });
      }
    );

    uploadStream.end(file.buffer);
  });
};
