const VALID_OBJECTIVES = [
  "PRODUCT_VISIBILITY",
  "SPECIAL_OFFER",
  "WEBSITE_VISITS",
  "CUSTOMER_ENQUIRIES",
  "BRAND_AWARENESS",
];

const VALID_GENDERS = ["ALL", "MALE", "FEMALE", "OTHER"];
const VALID_BUDGET_TYPES = ["DAILY", "TOTAL"];
const VALID_MEDIA_TYPES = ["IMAGE", "VIDEO"];

const VIDEO_EXTENSIONS = new Set(["mp4", "webm", "mov", "m4v"]);
const IMAGE_EXTENSIONS = new Set([
  "jpg",
  "jpeg",
  "png",
  "webp",
  "gif",
  "avif",
]);

const hasText = (value) =>
  typeof value === "string" && value.trim().length > 0;

const isHttpUrl = (value) => {
  if (!hasText(value)) return false;

  try {
    const url = new URL(value.trim());
    return ["http:", "https:"].includes(url.protocol);
  } catch {
    return false;
  }
};

const normalizeMediaType = (value) => {
  if (!hasText(value)) return null;

  const mediaType = value.trim().toUpperCase();
  return VALID_MEDIA_TYPES.includes(mediaType) ? mediaType : null;
};

const inferMediaTypeFromUrl = (value) => {
  if (!isHttpUrl(value)) return null;

  const pathname = new URL(value.trim()).pathname.toLowerCase();
  const extension = pathname.split(".").pop();

  if (VIDEO_EXTENSIONS.has(extension)) return "VIDEO";
  if (IMAGE_EXTENSIONS.has(extension)) return "IMAGE";

  return null;
};

const validateMedia = (req, errors, { required }) => {
  const { mediaUrl, mediaType } = req.body;
  const hasFile = Boolean(req.file);
  const mediaUrlWasSupplied = mediaUrl !== undefined;
  const hasMediaUrl = hasText(mediaUrl);
  const normalizedMediaType = normalizeMediaType(mediaType);

  if (hasFile && hasMediaUrl) {
    errors.media =
      "Choose either a media file or a media URL, not both.";
    return;
  }

  if (required && !hasFile && !hasMediaUrl) {
    errors.media = "Upload an image/video or provide a media URL.";
  }

  if (mediaUrlWasSupplied && !hasMediaUrl) {
    errors.mediaUrl = "Media URL cannot be empty.";
    return;
  }

  if (hasMediaUrl && !isHttpUrl(mediaUrl)) {
    errors.mediaUrl = "Media URL must be a valid HTTP or HTTPS URL.";
    return;
  }

  if (mediaType !== undefined && hasText(mediaType) && !normalizedMediaType) {
    errors.mediaType = "Media type must be IMAGE or VIDEO.";
    return;
  }

  if (!hasFile && !hasMediaUrl && normalizedMediaType) {
    errors.mediaType =
      "Media type can only be supplied with a media file or media URL.";
    return;
  }

  if (hasFile) {
    const fileMediaType = req.file.mimetype?.startsWith("video/")
      ? "VIDEO"
      : "IMAGE";

    if (normalizedMediaType && normalizedMediaType !== fileMediaType) {
      errors.mediaType =
        `Media type does not match the uploaded ${fileMediaType.toLowerCase()} file.`;
    }
    return;
  }

  if (hasMediaUrl) {
    const inferredMediaType = inferMediaTypeFromUrl(mediaUrl);

    if (!normalizedMediaType && !inferredMediaType) {
      errors.mediaType =
        "Select IMAGE or VIDEO for a media URL whose type cannot be inferred.";
    } else if (
      normalizedMediaType &&
      inferredMediaType &&
      normalizedMediaType !== inferredMediaType
    ) {
      errors.mediaType = "Media type does not match the media URL.";
    }
  }
};

const validateAgeRange = ({ minAge, maxAge }, errors) => {
  if (minAge !== undefined && minAge !== null && minAge !== "") {
    const age = Number(minAge);
    if (!Number.isInteger(age) || age < 13 || age > 100) {
      errors.minAge = "Minimum age must be between 13 and 100.";
    }
  }

  if (maxAge !== undefined && maxAge !== null && maxAge !== "") {
    const age = Number(maxAge);
    if (!Number.isInteger(age) || age < 13 || age > 100) {
      errors.maxAge = "Maximum age must be between 13 and 100.";
    }
  }

  if (
    minAge !== undefined &&
    maxAge !== undefined &&
    minAge !== "" &&
    maxAge !== "" &&
    Number(minAge) > Number(maxAge)
  ) {
    errors.maxAge =
      "Maximum age must be greater than or equal to minimum age.";
  }
};

const validateCtaUrl = (ctaUrl, errors) => {
  if (ctaUrl !== undefined && hasText(ctaUrl) && !isHttpUrl(ctaUrl)) {
    errors.ctaUrl = "CTA URL must be a valid HTTP or HTTPS URL.";
  }
};

const validateBudget = ({ budgetType, budgetAmount }, errors, { required }) => {
  if (required && !budgetType) {
    errors.budgetType = "Budget type is required.";
  } else if (budgetType !== undefined && !VALID_BUDGET_TYPES.includes(budgetType)) {
    errors.budgetType = "Invalid budget type.";
  }

  if (required && (budgetAmount === undefined || budgetAmount === null || budgetAmount === "")) {
    errors.budgetAmount = "Budget amount is required.";
  } else if (
    budgetAmount !== undefined &&
    budgetAmount !== null &&
    budgetAmount !== "" &&
    (Number.isNaN(Number(budgetAmount)) || Number(budgetAmount) <= 0)
  ) {
    errors.budgetAmount = "Budget amount must be greater than 0.";
  }
};

const validateDates = ({ startDate, endDate }, errors, { required }) => {
  if (required && !startDate) {
    errors.startDate = "Start date is required.";
  }

  if (required && !endDate) {
    errors.endDate = "End date is required.";
  }

  if (startDate !== undefined && startDate !== "") {
    if (Number.isNaN(new Date(startDate).getTime())) {
      errors.startDate = "Invalid start date.";
    }
  }

  if (endDate !== undefined && endDate !== "") {
    if (Number.isNaN(new Date(endDate).getTime())) {
      errors.endDate = "Invalid end date.";
    }
  }

  if (startDate && endDate) {
    const start = new Date(startDate);
    const end = new Date(endDate);

    if (
      !Number.isNaN(start.getTime()) &&
      !Number.isNaN(end.getTime()) &&
      start > end
    ) {
      errors.endDate = "End date must be on or after start date.";
    }
  }
};

const validateReminderDays = (reminderDays, errors, { required }) => {
  if (required && (reminderDays === undefined || reminderDays === null || reminderDays === "")) {
    errors.reminderDays = "Reminder days is required.";
    return;
  }

  if (reminderDays !== undefined && reminderDays !== null && reminderDays !== "") {
    const reminder = Number(reminderDays);
    if (!Number.isInteger(reminder) || reminder < 0 || reminder > 365) {
      errors.reminderDays = "Reminder days must be between 0 and 365.";
    }
  }
};

const sendValidationErrors = (res, errors, next) => {
  if (Object.keys(errors).length > 0) {
    return res.status(400).json({
      success: false,
      message: "Invalid advertisement data.",
      errors,
    });
  }

  return next();
};

export const validateCreateAdvertisement = (req, res, next) => {
  const {
    productId,
    serviceId,
    title,
    description,
    campaignObjective,
    minAge,
    maxAge,
    gender,
    ctaUrl,
    budgetType,
    budgetAmount,
    startDate,
    endDate,
    reminderDays,
  } = req.body;

  const errors = {};

  if (!productId && !serviceId) {
    errors.item = "Either productId or serviceId is required.";
  } else if (productId && serviceId) {
    errors.item =
      "Advertisement can target either a product or a service, not both.";
  }

  if (!hasText(title)) {
    errors.title = "Advertisement title is required.";
  } else if (title.trim().length < 3) {
    errors.title = "Advertisement title must contain at least 3 characters.";
  } else if (title.trim().length > 100) {
    errors.title = "Advertisement title cannot exceed 100 characters.";
  }

  if (!hasText(description)) {
    errors.description = "Advertisement description is required.";
  } else if (description.trim().length > 500) {
    errors.description = "Advertisement description cannot exceed 500 characters.";
  }

  if (!campaignObjective) {
    errors.campaignObjective = "Campaign objective is required.";
  } else if (!VALID_OBJECTIVES.includes(campaignObjective)) {
    errors.campaignObjective = "Invalid campaign objective.";
  }

  validateAgeRange({ minAge, maxAge }, errors);

  if (gender !== undefined && !VALID_GENDERS.includes(gender)) {
    errors.gender = "Invalid gender.";
  }

  validateMedia(req, errors, { required: true });
  validateCtaUrl(ctaUrl, errors);
  validateBudget({ budgetType, budgetAmount }, errors, { required: true });
  validateDates({ startDate, endDate }, errors, { required: true });
  validateReminderDays(reminderDays, errors, { required: false });

  return sendValidationErrors(res, errors, next);
};

export const validateUpdateAdvertisement = (req, res, next) => {
  const {
    productId,
    serviceId,
    title,
    description,
    campaignObjective,
    minAge,
    maxAge,
    gender,
    ctaUrl,
    budgetType,
    budgetAmount,
    startDate,
    endDate,
    reminderDays,
    isActive,
  } = req.body;

  const errors = {};

  if (productId !== undefined && serviceId !== undefined && productId && serviceId) {
    errors.item =
      "Advertisement can target either a product or a service, not both.";
  }

  if (title !== undefined) {
    if (!hasText(title)) {
      errors.title = "Advertisement title cannot be empty.";
    } else if (title.trim().length < 3) {
      errors.title = "Advertisement title must contain at least 3 characters.";
    } else if (title.trim().length > 100) {
      errors.title = "Advertisement title cannot exceed 100 characters.";
    }
  }

  if (description !== undefined) {
    if (!hasText(description)) {
      errors.description = "Advertisement description cannot be empty.";
    } else if (description.trim().length > 500) {
      errors.description = "Advertisement description cannot exceed 500 characters.";
    }
  }

  if (campaignObjective !== undefined && !VALID_OBJECTIVES.includes(campaignObjective)) {
    errors.campaignObjective = "Invalid campaign objective.";
  }

  validateAgeRange({ minAge, maxAge }, errors);

  if (gender !== undefined && !VALID_GENDERS.includes(gender)) {
    errors.gender = "Invalid gender.";
  }

  validateMedia(req, errors, { required: false });
  validateCtaUrl(ctaUrl, errors);
  validateBudget({ budgetType, budgetAmount }, errors, { required: false });
  validateDates({ startDate, endDate }, errors, { required: false });
  validateReminderDays(reminderDays, errors, { required: false });

  if (
    isActive !== undefined &&
    isActive !== true &&
    isActive !== false &&
    isActive !== "true" &&
    isActive !== "false"
  ) {
    errors.isActive = "isActive must be a boolean.";
  }

  return sendValidationErrors(res, errors, next);
};
