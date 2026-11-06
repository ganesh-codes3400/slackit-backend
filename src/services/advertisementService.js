import prisma from "../config/database.js";
import {
  getAdvertisementMediaType,
  uploadAdvertisementMedia,
} from "../utils/cloudinaryUpload.js";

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

const httpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const normalizeOptionalString = (value) =>
  typeof value === "string" && value.trim() ? value.trim() : null;

const normalizeMediaType = (value) => {
  const normalizedValue = normalizeOptionalString(value)?.toUpperCase();

  return VALID_MEDIA_TYPES.includes(normalizedValue)
    ? normalizedValue
    : null;
};

const inferMediaTypeFromUrl = (mediaUrl) => {
  try {
    const pathname = new URL(mediaUrl).pathname.toLowerCase();
    const extension = pathname.split(".").pop();

    if (VIDEO_EXTENSIONS.has(extension)) return "VIDEO";
    if (IMAGE_EXTENSIONS.has(extension)) return "IMAGE";
  } catch {
    return null;
  }

  return null;
};

const parseInterests = (interests) => {
  let values = interests;

  if (typeof interests === "string") {
    try {
      values = JSON.parse(interests);
    } catch {
      values = interests.split(",");
    }
  }

  if (!Array.isArray(values)) return [];

  return values
    .filter((value) => typeof value === "string")
    .map((value) => value.trim())
    .filter(Boolean);
};

const parseBoolean = (value, fallback) => {
  if (value === true || value === "true") return true;
  if (value === false || value === "false") return false;
  return fallback;
};

const resolveManualMedia = (mediaUrl, mediaType) => {
  const normalizedUrl = normalizeOptionalString(mediaUrl);
  if (!normalizedUrl) return null;

  let url;
  try {
    url = new URL(normalizedUrl);
  } catch {
    throw httpError(400, "Media URL must be a valid HTTP or HTTPS URL.");
  }

  if (!["http:", "https:"].includes(url.protocol)) {
    throw httpError(400, "Media URL must be a valid HTTP or HTTPS URL.");
  }

  const normalizedMediaType = normalizeMediaType(mediaType);
  if (mediaType !== undefined && normalizeOptionalString(mediaType) && !normalizedMediaType) {
    throw httpError(400, "Media type must be IMAGE or VIDEO.");
  }

  const inferredMediaType = inferMediaTypeFromUrl(normalizedUrl);
  if (
    normalizedMediaType &&
    inferredMediaType &&
    normalizedMediaType !== inferredMediaType
  ) {
    throw httpError(400, "Media type does not match the media URL.");
  }

  const resolvedMediaType = normalizedMediaType || inferredMediaType;
  if (!resolvedMediaType) {
    throw httpError(
      400,
      "Select IMAGE or VIDEO for a media URL whose type cannot be inferred."
    );
  }

  return {
    mediaUrl: normalizedUrl,
    mediaType: resolvedMediaType,
  };
};

const resolveAdvertisementMedia = async ({ file, mediaUrl, mediaType }) => {
  const manualMedia = resolveManualMedia(mediaUrl, mediaType);

  if (file && manualMedia) {
    throw httpError(400, "Choose either a media file or a media URL, not both.");
  }

  if (file) {
    const uploadedMedia = await uploadAdvertisementMedia(file);
    return {
      mediaUrl: uploadedMedia.url,
      mediaType: uploadedMedia.mediaType || getAdvertisementMediaType(file.mimetype),
    };
  }

  return manualMedia;
};

const getAdvertisementStatus = (startDate, endDate, isActive) => {
  const now = new Date();
  const start = new Date(startDate);
  const end = new Date(endDate);

  if (now < start) return "SCHEDULED";
  if (now > end) return "EXPIRED";
  if (!isActive) return "PAUSED";

  return "ACTIVE";
};

export const createAdvertisement = async ({
  userId,
  businessId,
  data,
  file,
}) => {
  const business = await prisma.business.findFirst({
    where: { id: businessId, userId, isDeleted: false },
  });

  if (!business) {
    throw new Error("Business not found.");
  }

  const {
    productId,
    serviceId,
    title,
    description,
    campaignObjective,
    location,
    minAge,
    maxAge,
    gender,
    interests,
    mediaUrl,
    mediaType,
    cta,
    ctaUrl,
    budgetType,
    budgetAmount,
    startDate,
    endDate,
    reminderDays,
  } = data;

  if (productId) {
    const product = await prisma.product.findFirst({
      where: { id: productId, businessId, isDeleted: false },
    });

    if (!product) {
      throw new Error("Product not found for this business.");
    }
  }

  if (serviceId) {
    const service = await prisma.service.findFirst({
      where: { id: serviceId, businessId, isDeleted: false },
    });

    if (!service) {
      throw new Error("Service not found for this business.");
    }
  }

  const media = await resolveAdvertisementMedia({
    file,
    mediaUrl,
    mediaType,
  });

  if (!media) {
    throw httpError(400, "Upload an image/video or provide a media URL.");
  }

  const isActive = true;
  const status = getAdvertisementStatus(startDate, endDate, isActive);

  const advertisement = await prisma.advertisement.create({
    data: {
      businessId,
      productId: productId || null,
      serviceId: serviceId || null,
      title: title.trim(),
      description: description?.trim() || null,
      campaignObjective,
      location: location?.trim() || null,
      minAge: minAge !== undefined && minAge !== "" ? Number(minAge) : null,
      maxAge: maxAge !== undefined && maxAge !== "" ? Number(maxAge) : null,
      gender: gender || "ALL",
      interests: parseInterests(interests),
      ...media,
      cta: cta?.trim() || null,
      ctaUrl: ctaUrl?.trim() || null,
      budgetType,
      budgetAmount: Number(budgetAmount),
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      reminderDays: reminderDays !== undefined ? Number(reminderDays) : 3,
      isActive,
      status,
    },
    include: {
      product: true,
      service: true,
      business: {
        select: {
          id: true,
          businessName: true,
          logo: true,
        },
      },
    },
  });

  return advertisement;
};



export const getAdvertisementsByBusiness = async ({ userId, businessId }) => {
  const business = await prisma.business.findFirst({
    where: { id: businessId, userId, isDeleted: false },
  });

  if (!business) {
    throw new Error("Business not found.");
  }

  const advertisements = await prisma.advertisement.findMany({
    // DELETE marks an advertisement as inactive and expired. Keep that
    // soft-deleted state out of normal list responses while retaining regular
    // expired campaigns, which remain active in the database.
    where: {
      businessId,
      NOT: {
        isActive: false,
        status: "EXPIRED",
      },
    },
    include: {
      product: {
        select: {
          id: true,
          title: true,
          image: true,
          originalPrice: true,
          offerPrice: true,
        },
      },
      service: {
        select: {
          id: true,
          title: true,
          image: true,
          originalPrice: true,
          offerPrice: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return advertisements;
}; 

export const getPublicAdvertisementsByBusiness = async (businessId) => {
  const business = await prisma.business.findFirst({
    where: { id: businessId, isDeleted: false, status: "ACTIVE" },
    select: { id: true, businessName: true, logo: true },
  });

  if (!business) {
    return [];
  }

  return prisma.advertisement.findMany({
    where: {
      businessId,
      isActive: true,
      adminStopped: false,
    },
    include: {
      business: { select: { id: true, businessName: true, logo: true } },
      product: { select: { id: true, title: true, image: true } },
      service: { select: { id: true, title: true, image: true } },
    },
    orderBy: { createdAt: "desc" },
  });
};



export const getAdvertisementById = async ({
  userId,
  businessId,
  advertisementId,
}) => {
  const advertisement =
    await prisma.advertisement.findFirst({
      where: {
        id: advertisementId,
        businessId,
        business: {
          userId,
          isDeleted: false,
        },
      },

      include: {
        product: true,
        service: true,
        business: {
          select: {
            id: true,
            businessName: true,
            logo: true,
          },
        },
      },
    });

  if (!advertisement) {
    throw new Error("Advertisement not found.");
  }

  return advertisement;
}; 


export const updateAdvertisement = async ({
  userId,
  businessId,
  advertisementId,
  data,
  file,
}) => {
  // Check advertisement belongs to user's business
  const advertisement = await prisma.advertisement.findFirst({
    where: {
      id: advertisementId,
      businessId,
      business: {
        userId,
        isDeleted: false,
      },
    },
  });

  if (!advertisement) {
    throw new Error("Advertisement not found.");
  }

  if (advertisement.adminStopped) {
    throw httpError(409, "This advertisement was stopped by an administrator.");
  }

  const {
    productId,
    serviceId,
    title,
    description,
    campaignObjective,
    location,
    minAge,
    maxAge,
    gender,
    interests,
    mediaUrl,
    mediaType,
    cta,
    ctaUrl,
    budgetType,
    budgetAmount,
    startDate,
    endDate,
    reminderDays,
    isActive,
  } = data;

  // Validate product if provided
  if (productId) {
    const product = await prisma.product.findFirst({
      where: {
        id: productId,
        businessId,
        isDeleted: false,
      },
    });

    if (!product) {
      throw new Error("Product not found for this business.");
    }
  }

  // Validate service if provided
  if (serviceId) {
    const service = await prisma.service.findFirst({
      where: {
        id: serviceId,
        businessId,
        isDeleted: false,
      },
    });

    if (!service) {
      throw new Error("Service not found for this business.");
    }
  }

  // Use existing values when a field isn't supplied
  const updatedStartDate =
    startDate !== undefined
      ? new Date(startDate)
      : advertisement.startDate;

  const updatedEndDate =
    endDate !== undefined
      ? new Date(endDate)
      : advertisement.endDate;

  const updatedIsActive =
    parseBoolean(isActive, advertisement.isActive);
  if (
    advertisement.adminStatusUpdatedById &&
    !advertisement.isActive &&
    updatedIsActive
  ) {
    throw httpError(
      409,
      "This advertisement was paused by an administrator and cannot be resumed until payment verification is integrated.",
    );
  }

  // A missing media field means "keep the existing media". When a file or
  // media URL is supplied, resolve it before updating so the stored URL and
  // type are always changed together.
  const hasMediaReplacement = Boolean(file) || mediaUrl !== undefined;
  const media = hasMediaReplacement
    ? await resolveAdvertisementMedia({ file, mediaUrl, mediaType })
    : null;

  // Recalculate status
  const status = getAdvertisementStatus(
    updatedStartDate,
    updatedEndDate,
    updatedIsActive
  );

  const updatedAdvertisement = await prisma.advertisement.update({
    where: {
      id: advertisementId,
    },

    data: {
      ...(productId !== undefined && {
        productId: productId || null,
      }),

      ...(serviceId !== undefined && {
        serviceId: serviceId || null,
      }),

      ...(title !== undefined && {
        title: title.trim(),
      }),

      ...(description !== undefined && {
        description: description?.trim() || null,
      }),

      ...(campaignObjective !== undefined && {
        campaignObjective,
      }),

      ...(location !== undefined && {
        location: location?.trim() || null,
      }),

      ...(minAge !== undefined && {
        minAge:
          minAge !== "" && minAge !== null
            ? Number(minAge)
            : null,
      }),

      ...(maxAge !== undefined && {
        maxAge:
          maxAge !== "" && maxAge !== null
            ? Number(maxAge)
            : null,
      }),

      ...(gender !== undefined && {
        gender: gender || "ALL",
      }),

      ...(interests !== undefined && {
        interests: parseInterests(interests),
      }),

      ...(media || {}),

      ...(cta !== undefined && {
        cta: cta?.trim() || null,
      }),

      ...(ctaUrl !== undefined && {
        ctaUrl: ctaUrl?.trim() || null,
      }),

      ...(budgetType !== undefined && {
        budgetType,
      }),

      ...(budgetAmount !== undefined && {
        budgetAmount: Number(budgetAmount),
      }),

      ...(startDate !== undefined && {
        startDate: updatedStartDate,
      }),

      ...(endDate !== undefined && {
        endDate: updatedEndDate,
      }),

      ...(reminderDays !== undefined && {
        reminderDays: Number(reminderDays),
      }),

      ...(isActive !== undefined && {
        isActive: updatedIsActive,
      }),

      // Always recalculate status
      status,
    },

    include: {
      product: true,
      service: true,
      business: {
        select: {
          id: true,
          businessName: true,
          logo: true,
        },
      },
    },
  });

  return updatedAdvertisement;
};


export const deleteAdvertisement = async ({
  userId,
  businessId,
  advertisementId,
}) => {
  // Check advertisement belongs to user's business
  const advertisement = await prisma.advertisement.findFirst({
    where: {
      id: advertisementId,
      businessId,
      business: {
        userId,
        isDeleted: false,
      },
    },
  });

  if (!advertisement) {
    throw new Error("Advertisement not found.");
  }

  
  const deletedAdvertisement = await prisma.advertisement.update({
    where: {
      id: advertisementId,
    },

    data: {
      isActive: false,
      status: "EXPIRED",
    },
  });

  return deletedAdvertisement;
};
