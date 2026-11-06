import multer from "multer";

const storage = multer.memoryStorage();

const MAX_ADVERTISEMENT_SIZE = 100 * 1024 * 1024;

const allowedTypes = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "video/mp4",
  "video/webm",
  "video/quicktime",
];

const fileFilter = (req, file, cb) => {
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    const error = new Error(
      "Advertisement media must be JPG, PNG, WEBP, MP4, WEBM, or MOV."
    );

    error.statusCode = 400;

    cb(error, false);
  }
};

const advertisementUpload = multer({
  storage,
  limits: {
    fileSize: MAX_ADVERTISEMENT_SIZE,
  },
  fileFilter,
});

export default advertisementUpload;