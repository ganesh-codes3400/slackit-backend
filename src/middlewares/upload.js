import multer from "multer";

const storage = multer.memoryStorage();
const MAX_LOGO_SIZE = 10 * 1024 * 1024;

const fileFilter = (req, file, cb) => {
  const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];

  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    const error = new Error("Logo must be a JPG, JPEG, PNG, or WEBP image");
    error.statusCode = 400;
    cb(error, false);
  }
};

const upload = multer({
  storage,
  limits: {
    fileSize: MAX_LOGO_SIZE,
  },
  fileFilter,
});

export default upload;
