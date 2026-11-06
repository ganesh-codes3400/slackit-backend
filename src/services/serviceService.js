import prisma from "../config/database.js";
import cloudinary from "../config/cloudinary.js";

const uploadServiceImage = (fileBuffer) => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "slackit/services",
        resource_type: "image",
      },
      (error, result) => {
        if (error) {
          reject(error);
        } else {
          resolve(result);
        }
      }
    );

    stream.end(fileBuffer);
  });
};

const httpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const getOwnedBusiness = async (businessId, userId) => {
  const business = await prisma.business.findFirst({
    where: { id: businessId, isDeleted: false },
    select: { userId: true },
  });

  if (!business) {
    throw httpError(404, "Business not found");
  }

  if (business.userId !== userId) {
    throw httpError(403, "You are not allowed to manage this business");
  }
};

export const createService = async (
  businessId,
  userId,
  data,
  file
) => {
  await getOwnedBusiness(businessId, userId);

  let image = null;

  if (file) {
    const result = await uploadServiceImage(file.buffer);
    image = result.secure_url;
  }

  return await prisma.service.create({
    data: {
      businessId,
      title: data.title,
      description: data.description || null,
      image,
      originalPrice:
        data.originalPrice !== undefined &&
        data.originalPrice !== ""
          ? Number(data.originalPrice)
          : null,
      offerPrice:
        data.offerPrice !== undefined &&
        data.offerPrice !== ""
          ? Number(data.offerPrice)
          : null,
    },
  });
};

const canViewInactiveServices = async (businessId, userId, publicOnly) => {
  if (!userId || publicOnly) return false;
  const business = await prisma.business.findFirst({
    where: { id: businessId, isDeleted: false },
    select: { userId: true },
  });
  return business?.userId === userId;
};

export const getServices = async (
  businessId,
  { publicOnly = false, userId } = {},
) => {
  const where = {
    businessId,
    isDeleted: false,
    business: { is: { isDeleted: false, status: "ACTIVE" } },
  };
  if (!(await canViewInactiveServices(businessId, userId, publicOnly))) {
    where.status = "ACTIVE";
  }

  return await prisma.service.findMany({
    where,
    orderBy: {
      createdAt: "desc",
    },
  });
};

export const getServiceById = async (
  businessId,
  serviceId,
  { publicOnly = false, userId } = {},
) => {
  const where = {
    id: serviceId,
    businessId,
    isDeleted: false,
    business: { is: { isDeleted: false, status: "ACTIVE" } },
  };
  if (!(await canViewInactiveServices(businessId, userId, publicOnly))) {
    where.status = "ACTIVE";
  }

  return await prisma.service.findFirst({
    where,
  });
};

export const updateService = async (
  businessId,
  serviceId,
  userId,
  data,
  file
) => {
  await getOwnedBusiness(businessId, userId);

  const service = await prisma.service.findFirst({
    where: {
      id: serviceId,
      businessId,
      isDeleted: false,
    },
  });

  if (!service) {
    throw httpError(404, "Service not found");
  }

  const updateData = {
    title: data.title,
    description: data.description || null,
    originalPrice:
      data.originalPrice !== undefined &&
      data.originalPrice !== ""
        ? Number(data.originalPrice)
        : null,
    offerPrice:
      data.offerPrice !== undefined &&
      data.offerPrice !== ""
        ? Number(data.offerPrice)
        : null,
  };

  if (file) {
    const result = await uploadServiceImage(file.buffer);
    updateData.image = result.secure_url;
  }

  return await prisma.service.update({
    where: {
      id: serviceId,
    },
    data: updateData,
  });
};

export const deleteService = async (
  businessId,
  serviceId,
  userId
) => {
  await getOwnedBusiness(businessId, userId);

  const service = await prisma.service.findFirst({
    where: {
      id: serviceId,
      businessId,
      isDeleted: false,
    },
  });

  if (!service) {
    throw httpError(404, "Service not found");
  }

  return await prisma.service.update({
    where: {
      id: serviceId,
    },
    data: {
      isDeleted: true,
    },
  });
};
