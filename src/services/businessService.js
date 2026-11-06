import prisma from "../config/database.js";
import cloudinary from "../config/cloudinary.js";
const uploadToCloudinary = (fileBuffer) => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "slackit/business-logos",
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
const BUSINESS_UPDATE_FIELDS = [
  "businessName",
  "businessUserName",
  "description",
  "natureOfBusiness",
  "category",
  "email",
  "phone",
  "website",
  "address",
  "city",
  "state",
  "pincode",
  "country",
  "twitter",
  "instagram",
  "youtube",
  "facebook",
];
const BUSINESS_UNIQUE_FIELDS = {
  businessUserName: "Business username",
  email: "Business email",
  phone: "Business mobile number",
};

const normalizeUniqueFieldValue = (field, value) => {
  const normalizedValue = typeof value === "string" ? value.trim() : "";
  return ["businessUserName", "email"].includes(field)
    ? normalizedValue.toLowerCase()
    : normalizedValue;
};

const assertUniqueBusinessFields = async (tx, data, excludeBusinessId) => {
  const fieldsToCheck = Object.entries(BUSINESS_UNIQUE_FIELDS)
    .map(([field, label]) => ({
      field,
      label,
      value: normalizeUniqueFieldValue(field, data[field]),
    }))
    .filter(({ value }) => value);

  const lockKeys = fieldsToCheck
    .map(({ field, value }) => `business:${field}:${value.toLowerCase()}`)
    .sort();

  for (const lockKey of lockKeys) {
    await tx.$queryRaw`
      WITH business_field_lock AS MATERIALIZED (
        SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))
      )
      SELECT 1 FROM business_field_lock
    `;
  }

  for (const { field, label, value } of fieldsToCheck) {
    const where = {
      [field]:
        ["businessUserName", "email"].includes(field)
          ? { equals: value, mode: "insensitive" }
          : value,
      ...(excludeBusinessId ? { id: { not: excludeBusinessId } } : {}),
    };
    const duplicate = await tx.business.findFirst({
      where,
      select: { id: true },
    });

    if (duplicate) {
      const message = `${label} is already in use.`;
      const error = new Error(message);
      error.name = "BusinessDuplicateFieldError";
      error.statusCode = 409;
      error.field = field;
      error.fieldErrors = { [field]: message };
      throw error;
    }
  }
};

export const createBusiness = async (userId, data, file) => {
  let logo = null;
  if (file) {
    const result = await uploadToCloudinary(file.buffer);
    logo = result.secure_url;
  }
  return prisma.$transaction(async (tx) => {
    await assertUniqueBusinessFields(tx, data);
    return tx.business.create({
      data: {
        userId,
        businessName: data.businessName,
        businessUserName: data.businessUserName,
        description: data.description,
        natureOfBusiness: data.natureOfBusiness,
        category: data.category,
        email: data.email,
        phone: data.phone,
        website: data.website,
        address: data.address,
        city: data.city,
        state: data.state,
        pincode: data.pincode,
        country: data.country || "India",
        logo,
        twitter: data.twitter,
        instagram: data.instagram,
        youtube: data.youtube,
        facebook: data.facebook,
      },
    });
  });
};
export const getMyBusinesses = async (userId) => {
  return await prisma.business.findMany({
    where: {
      userId,
      isDeleted: false,
    },
    orderBy: {
      createdAt: "desc",
    },
  });
};
export const getBusinessById = async (userId, businessId) => {
  return await prisma.business.findFirst({
    where: {
      id: businessId,
      userId,
      isDeleted: false,
    },
  });
};

export const getPublicBusinessById = async (businessId) => {
  return await prisma.business.findFirst({
    where: {
      id: businessId,
      isDeleted: false,
      status: "ACTIVE",
    },
  });
};
export const updateBusiness = async (
  userId,
  businessId,
  data = {},
  file
) => {
  const existingBusiness = await prisma.business.findFirst({
    where: {
      id: businessId,
      userId,
      isDeleted: false
    },
  });
  if (!existingBusiness) {
    return null;
  }
  const updateData = {};
  for (const field of BUSINESS_UPDATE_FIELDS) {
    if (data[field] !== undefined) {
      updateData[field] = data[field];
    }
  }
  if (file) {
    const result = await uploadToCloudinary(file.buffer);
    updateData.logo = result.secure_url;
  }
  return prisma.$transaction(async (tx) => {
    const currentBusiness = await tx.business.findFirst({
      where: {
        id: businessId,
        userId,
        isDeleted: false,
      },
      select: { id: true },
    });
    if (!currentBusiness) {
      return null;
    }
    await assertUniqueBusinessFields(tx, updateData, businessId);
    return tx.business.update({
      where: { id: businessId },
      data: updateData,
    });
  });
};
// DELETE BUSINESS
// export const deleteBusiness = async (
//   userId,
//   businessId
// ) => {
//   const existingBusiness = await prisma.business.findFirst({
//     where: {
//       id: businessId,
//       userId,
//     },
//   });
//   if (!existingBusiness) {
//     return null;
//   }
//   return await prisma.business.delete({
//     where: {
//       id: businessId,
//     },
//   });
// };
export const deleteBusiness = async (
  userId,
  businessId
) => {
  const existingBusiness = await prisma.business.findFirst({
    where: {
      id: businessId,
      userId,
      isDeleted: false,
    },
  });
  if (!existingBusiness) {
    return null;
  }  return await prisma.business.update({
    where: {
      id: businessId,
    },
    data: {
      isDeleted: true,
    },
  });
};

const ADMIN_BUSINESS_USER_SELECT = {
  id: true,
  fullName: true,
  userName: true,
  email: true,
  role: true,
  isActive: true,
  adminBlocked: true,
};

const ADMIN_BUSINESS_SELECT = {
  id: true,
  businessName: true,
  businessUserName: true,
  description: true,
  natureOfBusiness: true,
  category: true,
  email: true,
  phone: true,
  website: true,
  address: true,
  city: true,
  state: true,
  pincode: true,
  country: true,
  logo: true,
  twitter: true,
  instagram: true,
  youtube: true,
  facebook: true,
  status: true,
  adminStatusReason: true,
  adminStatusUpdatedAt: true,
  createdAt: true,
  updatedAt: true,
  user: { select: ADMIN_BUSINESS_USER_SELECT },
  _count: {
    select: {
      products: { where: { isDeleted: false } },
      services: { where: { isDeleted: false } },
    },
  },
};

const buildAdminBusinessWhere = ({ search = "", status = "ALL", category = "" }) => {
  const conditions = [{ isDeleted: false }];

  if (status !== "ALL") {
    conditions.push({ status });
  }
  if (category) {
    conditions.push({ category });
  }
  if (search) {
    conditions.push({
      OR: [
        { businessName: { contains: search, mode: "insensitive" } },
        { businessUserName: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
        { phone: { contains: search, mode: "insensitive" } },
        { city: { contains: search, mode: "insensitive" } },
        { user: { is: { fullName: { contains: search, mode: "insensitive" } } } },
        { user: { is: { email: { contains: search, mode: "insensitive" } } } },
      ],
    });
  }

  return { AND: conditions };
};

const toAdminBusinessResponse = (business) => ({
  id: business.id,
  businessName: business.businessName,
  businessUserName: business.businessUserName,
  description: business.description,
  natureOfBusiness: business.natureOfBusiness,
  category: business.category,
  email: business.email,
  phone: business.phone,
  website: business.website,
  address: business.address,
  city: business.city,
  state: business.state,
  pincode: business.pincode,
  country: business.country,
  logo: business.logo,
  twitter: business.twitter,
  instagram: business.instagram,
  youtube: business.youtube,
  facebook: business.facebook,
  status: business.status,
  adminStatusReason: business.adminStatusReason,
  adminStatusUpdatedAt: business.adminStatusUpdatedAt,
  createdAt: business.createdAt,
  updatedAt: business.updatedAt,
  owner: business.user,
  productsCount: business._count.products,
  servicesCount: business._count.services,
});

const encodeBusinessCursor = (business) =>
  Buffer.from(
    JSON.stringify({ createdAt: business.createdAt.toISOString(), id: business.id }),
  ).toString("base64url");

const decodeBusinessCursor = (cursor) => {
  try {
    const value = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
    const createdAt = new Date(value.createdAt);
    if (typeof value.id !== "string" || Number.isNaN(createdAt.getTime())) {
      throw new Error("Invalid cursor");
    }
    return { id: value.id, createdAt };
  } catch {
    const error = new Error("Invalid pagination cursor.");
    error.statusCode = 400;
    throw error;
  }
};

export const listAdminBusinesses = async ({
  search = "",
  status = "ALL",
  category = "",
  page = 1,
  limit = 10,
  cursor = "",
}) => {
  const baseWhere = buildAdminBusinessWhere({ search, status, category });
  const cursorMode = Boolean(cursor);
  const take = limit + 1;
  let businesses;
  let total;

  if (cursorMode) {
    const position = decodeBusinessCursor(cursor);
    businesses = await prisma.business.findMany({
      where: {
        AND: [
          baseWhere,
          {
            OR: [
              { createdAt: { lt: position.createdAt } },
              { createdAt: position.createdAt, id: { lt: position.id } },
            ],
          },
        ],
      },
      take,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: ADMIN_BUSINESS_SELECT,
    });
  } else {
    [businesses, total] = await prisma.$transaction([
      prisma.business.findMany({
        where: baseWhere,
        skip: (page - 1) * limit,
        take,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        select: ADMIN_BUSINESS_SELECT,
      }),
      prisma.business.count({ where: baseWhere }),
    ]);
  }

  const hasMore = businesses.length > limit;
  const rows = (hasMore ? businesses.slice(0, limit) : businesses)
    .map(toAdminBusinessResponse);
  const nextCursor = hasMore ? encodeBusinessCursor(businesses[limit - 1]) : null;

  if (cursorMode) {
    return {
      businesses: rows,
      pagination: { mode: "cursor", limit, hasMore, nextCursor },
    };
  }

  return {
    businesses: rows,
    pagination: {
      mode: "numbered",
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      hasMore,
      nextCursor,
    },
  };
};

export const getAdminBusinessById = async (businessId) => {
  const business = await prisma.business.findFirst({
    where: { id: businessId, isDeleted: false },
    select: ADMIN_BUSINESS_SELECT,
  });
  return business ? toAdminBusinessResponse(business) : null;
};

export const updateAdminBusinessStatus = async (businessId, status, reason) => {
  const update = await prisma.business.updateMany({
    where: { id: businessId, isDeleted: false },
    data: {
      status,
      adminStatusReason: status === "ACTIVE" ? null : reason || null,
      adminStatusUpdatedAt: new Date(),
    },
  });

  if (!update.count) {
    return null;
  }
  return getAdminBusinessById(businessId);
};

export const getAdminBusinessStats = async () => {
  const counts = await prisma.business.groupBy({
    by: ["status"],
    where: { isDeleted: false },
    _count: { _all: true },
  });
  const stats = { total: 0, active: 0, suspended: 0, review: 0 };

  for (const row of counts) {
    const count = row._count._all;
    stats.total += count;
    if (row.status === "ACTIVE") stats.active = count;
    if (row.status === "SUSPENDED") stats.suspended = count;
    if (row.status === "UNDER_REVIEW") stats.review = count;
  }

  return stats;
};

export const getAdminBusinessesExportBatch = async ({ filters, after, limit }) => {
  const baseWhere = buildAdminBusinessWhere(filters);
  const where = after
    ? {
        AND: [
          baseWhere,
          {
            OR: [
              { createdAt: { lt: after.createdAt } },
              { createdAt: after.createdAt, id: { lt: after.id } },
            ],
          },
        ],
      }
    : baseWhere;

  const businesses = await prisma.business.findMany({
    where,
    take: limit,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: {
      id: true,
      businessName: true,
      businessUserName: true,
      email: true,
      phone: true,
      category: true,
      city: true,
      state: true,
      status: true,
      createdAt: true,
      user: { select: { fullName: true, email: true } },
      _count: {
        select: {
          products: { where: { isDeleted: false } },
          services: { where: { isDeleted: false } },
        },
      },
    },
  });

  return businesses;
};
