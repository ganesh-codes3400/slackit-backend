import prisma from "../config/database.js";
import cloudinary from "../config/cloudinary.js";

const uploadProductImage = (fileBuffer) => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "slackit/products",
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

  return business;
};

export const createProduct = async (
  businessId,
  userId,
  data,
  file
) => {
  await getOwnedBusiness(businessId, userId);

  let image = null;

  if (file) {
    const result = await uploadProductImage(file.buffer);
    image = result.secure_url;
  }

  return await prisma.product.create({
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

const canViewInactiveProducts = async (businessId, userId, publicOnly) => {
  if (!userId || publicOnly) return false;
  const business = await prisma.business.findFirst({
    where: { id: businessId, isDeleted: false },
    select: { userId: true },
  });
  return business?.userId === userId;
};

export const getProducts = async (
  businessId,
  { publicOnly = false, userId } = {},
) => {
  const where = {
    businessId,
    isDeleted: false,
    business: { is: { isDeleted: false, status: "ACTIVE" } },
  };
  if (!(await canViewInactiveProducts(businessId, userId, publicOnly))) {
    where.status = "ACTIVE";
  }

  return await prisma.product.findMany({
    where,
    orderBy: {
      createdAt: "desc",
    },
  });
};

export const getProductById = async (
  businessId,
  productId,
  { publicOnly = false, userId } = {},
) => {
  const where = {
    id: productId,
    businessId,
    isDeleted: false,
    business: { is: { isDeleted: false, status: "ACTIVE" } },
  };
  if (!(await canViewInactiveProducts(businessId, userId, publicOnly))) {
    where.status = "ACTIVE";
  }

  return await prisma.product.findFirst({
    where,
  });
};

export const updateProduct = async (
  businessId,
  productId,
  userId,
  data,
  file
) => {
  await getOwnedBusiness(businessId, userId);

  const product = await prisma.product.findFirst({
    where: {
      id: productId,
      businessId,
      isDeleted: false,
    },
  });

  if (!product) {
    throw httpError(404, "Product not found");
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
    const result = await uploadProductImage(file.buffer);
    updateData.image = result.secure_url;
  }

  return await prisma.product.update({
    where: {
      id: productId,
    },
    data: updateData,
  });
};

export const deleteProduct = async (
  businessId,
  productId,
  userId
) => {
  await getOwnedBusiness(businessId, userId);

  const product = await prisma.product.findFirst({
    where: {
      id: productId,
      businessId,
      isDeleted: false,
    },
  });

  if (!product) {
    throw httpError(404, "Product not found");
  }

  return await prisma.product.update({
    where: {
      id: productId,
    },
    data: {
      isDeleted: true,
    },
  });
};
