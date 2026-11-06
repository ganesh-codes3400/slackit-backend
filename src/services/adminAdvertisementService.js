import prisma from "../config/database.js";

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const LIST_SELECT = {
  id: true,
  title: true,
  description: true,
  campaignObjective: true,
  cta: true,
  ctaUrl: true,
  budgetType: true,
  budgetAmount: true,
  startDate: true,
  endDate: true,
  status: true,
  isActive: true,
  adminStopped: true,
  adminStatusReason: true,
  adminStatusUpdatedAt: true,
  createdAt: true,
  updatedAt: true,
  business: {
    select: {
      id: true,
      businessName: true,
      businessUserName: true,
      category: true,
      user: { select: { id: true, fullName: true, userName: true } },
    },
  },
  product: { select: { id: true, title: true } },
  service: { select: { id: true, title: true } },
};

const DETAIL_SELECT = {
  ...LIST_SELECT,
  location: true,
  minAge: true,
  maxAge: true,
  gender: true,
  interests: true,
  mediaUrl: true,
  mediaType: true,
  reminderDays: true,
  business: {
    select: {
      id: true,
      businessName: true,
      businessUserName: true,
      category: true,
      logo: true,
      user: { select: { id: true, fullName: true, userName: true, email: true } },
    },
  },
  adminStatusUpdatedBy: {
    select: { id: true, fullName: true, userName: true },
  },
};

const getStatus = (advertisement, now = new Date()) => {
  if (advertisement.adminStopped) return "STOPPED";
  if (advertisement.status === "DRAFT") return "DRAFT";
  if (!advertisement.isActive) {
    return advertisement.status === "PAUSED" ? "PAUSED" : "INACTIVE";
  }
  if (advertisement.endDate < now) return "COMPLETED";
  if (advertisement.startDate > now) return "SCHEDULED";
  return "ACTIVE";
};

const toAdminAdvertisement = (advertisement, { includeOwnerEmail = false } = {}) => {
  const type = advertisement.product
    ? "PRODUCT"
    : advertisement.service
      ? "SERVICE"
      : "OTHER";
  const owner = advertisement.business.user;
  const result = {
    id: advertisement.id,
    title: advertisement.title,
    description: advertisement.description,
    businessId: advertisement.business.id,
    business: advertisement.business.businessName,
    username: advertisement.business.businessUserName,
    businessCategory: advertisement.business.category,
    owner: {
      id: owner.id,
      fullName: owner.fullName,
      userName: owner.userName,
      ...(includeOwnerEmail ? { email: owner.email } : {}),
    },
    type,
    itemId: advertisement.product?.id || advertisement.service?.id || null,
    itemName: advertisement.product?.title || advertisement.service?.title || null,
    campaignObjective: advertisement.campaignObjective,
    cta: advertisement.cta,
    ctaUrl: advertisement.ctaUrl,
    budgetType: advertisement.budgetType,
    budget: advertisement.budgetAmount,
    startDate: advertisement.startDate,
    endDate: advertisement.endDate,
    status: getStatus(advertisement),
    isActive: advertisement.isActive,
    adminStatusReason: advertisement.adminStatusReason,
    adminStatusUpdatedAt: advertisement.adminStatusUpdatedAt,
    paymentStatus: null,
    spent: null,
    impressions: null,
    clicks: null,
    createdAt: advertisement.createdAt,
    updatedAt: advertisement.updatedAt,
  };

  if (advertisement.location !== undefined) {
    Object.assign(result, {
      location: advertisement.location,
      minAge: advertisement.minAge,
      maxAge: advertisement.maxAge,
      gender: advertisement.gender,
      interests: advertisement.interests,
      mediaUrl: advertisement.mediaUrl,
      mediaType: advertisement.mediaType,
      reminderDays: advertisement.reminderDays,
      businessLogo: advertisement.business.logo,
      adminStatusUpdatedBy: advertisement.adminStatusUpdatedBy,
    });
  }
  return result;
};

const buildStatusFilter = (status, now) => {
  switch (status) {
    case "DRAFT":
      return { status: "DRAFT" };
    case "SCHEDULED":
      return {
        adminStopped: false,
        isActive: true,
        status: { not: "DRAFT" },
        startDate: { gt: now },
        endDate: { gte: now },
      };
    case "ACTIVE":
      return {
        adminStopped: false,
        isActive: true,
        status: { not: "DRAFT" },
        startDate: { lte: now },
        endDate: { gte: now },
      };
    case "PAUSED":
      return { adminStopped: false, isActive: false, status: "PAUSED" };
    case "INACTIVE":
      return {
        adminStopped: false,
        isActive: false,
        status: { notIn: ["PAUSED", "DRAFT"] },
      };
    case "STOPPED":
      return { adminStopped: true };
    case "COMPLETED":
      return {
        adminStopped: false,
        isActive: true,
        status: { not: "DRAFT" },
        endDate: { lt: now },
      };
    default:
      return null;
  }
};

const buildAdminAdvertisementWhere = (
  { search = "", status = "ALL", type = "ALL", period = "ALL" },
  now = new Date(),
) => {
  const conditions = [{ business: { is: { isDeleted: false } } }];
  const statusFilter = buildStatusFilter(status, now);
  if (statusFilter) conditions.push(statusFilter);

  if (type === "PRODUCT") conditions.push({ productId: { not: null } });
  if (type === "SERVICE") conditions.push({ serviceId: { not: null } });

  if (period === "UPCOMING") {
    conditions.push({
      adminStopped: false,
      isActive: true,
      status: { not: "DRAFT" },
      startDate: { gt: now },
      endDate: { gte: now },
    });
  } else if (period === "PAST") {
    conditions.push({
      OR: [
        { adminStopped: true },
        {
          adminStopped: false,
          isActive: true,
          status: { not: "DRAFT" },
          endDate: { lt: now },
        },
      ],
    });
  }

  if (search) {
    conditions.push({
      OR: [
        { id: { contains: search, mode: "insensitive" } },
        { title: { contains: search, mode: "insensitive" } },
        {
          business: {
            is: {
              businessName: { contains: search, mode: "insensitive" },
            },
          },
        },
        {
          business: {
            is: {
              businessUserName: { contains: search, mode: "insensitive" },
            },
          },
        },
        { product: { is: { title: { contains: search, mode: "insensitive" } } } },
        { service: { is: { title: { contains: search, mode: "insensitive" } } } },
      ],
    });
  }

  return { AND: conditions };
};

const encodeCursor = (advertisement) =>
  Buffer.from(
    JSON.stringify({
      id: advertisement.id,
      createdAt: advertisement.createdAt.toISOString(),
    }),
  ).toString("base64url");

const decodeCursor = (cursor) => {
  try {
    const value = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
    const createdAt = new Date(value.createdAt);
    if (typeof value.id !== "string" || Number.isNaN(createdAt.getTime())) {
      throw new Error("Invalid cursor");
    }
    return { id: value.id, createdAt };
  } catch {
    throw createHttpError(400, "Invalid advertisement pagination cursor.");
  }
};

const getAfterWhere = (after) =>
  after
    ? {
        OR: [
          { createdAt: { lt: after.createdAt } },
          { createdAt: after.createdAt, id: { lt: after.id } },
        ],
      }
    : null;

export const listAdminAdvertisements = async ({
  search = "",
  status = "ALL",
  type = "ALL",
  period = "ALL",
  page = 1,
  limit = 10,
  cursor = "",
}) => {
  const now = new Date();
  const filters = { search, status, type, period };
  const baseWhere = buildAdminAdvertisementWhere(filters, now);
  const cursorMode = Boolean(cursor);
  const after = cursorMode ? decodeCursor(cursor) : null;
  const where = after
    ? { AND: [baseWhere, getAfterWhere(after)] }
    : baseWhere;
  const offset = cursorMode ? 0 : (page - 1) * limit;

  const [records, total] = await Promise.all([
    prisma.advertisement.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: cursorMode ? 0 : offset,
      take: limit + 1,
      select: LIST_SELECT,
    }),
    cursorMode ? Promise.resolve(null) : prisma.advertisement.count({ where: baseWhere }),
  ]);
  const hasMore = records.length > limit;
  const rows = (hasMore ? records.slice(0, limit) : records).map((record) =>
    toAdminAdvertisement(record),
  );
  const nextCursor = hasMore ? encodeCursor(records[limit - 1]) : null;

  return {
    advertisements: rows,
    pagination: cursorMode
      ? { mode: "cursor", limit, hasMore, nextCursor }
      : {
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

export const getAdminAdvertisementById = async (advertisementId) => {
  const advertisement = await prisma.advertisement.findFirst({
    where: {
      id: advertisementId,
      business: { is: { isDeleted: false } },
    },
    select: DETAIL_SELECT,
  });
  return advertisement
    ? toAdminAdvertisement(advertisement, { includeOwnerEmail: true })
    : null;
};

export const updateAdminAdvertisementStatus = async ({
  advertisementId,
  action,
  reason = "",
  adminId,
}) => {
  const advertisement = await prisma.advertisement.findFirst({
    where: {
      id: advertisementId,
      business: { is: { isDeleted: false } },
    },
    select: {
      id: true,
      status: true,
      isActive: true,
      adminStopped: true,
      startDate: true,
      endDate: true,
    },
  });
  if (!advertisement) return null;

  if (action === "RESUME") {
    throw createHttpError(
      409,
      "Advertisement payment status is not tracked. Resume is disabled until payment verification is integrated.",
    );
  }

  const now = new Date();
  const currentStatus = getStatus(advertisement, now);
  if (action === "PAUSE" && currentStatus !== "ACTIVE") {
    throw createHttpError(409, "Only an active advertisement can be paused.");
  }
  if (action === "STOP" && ["STOPPED", "COMPLETED", "DRAFT"].includes(currentStatus)) {
    throw createHttpError(409, `A ${currentStatus.toLowerCase()} advertisement cannot be stopped.`);
  }

  const data =
    action === "PAUSE"
      ? {
          isActive: false,
          status: "PAUSED",
          adminStatusReason: reason || null,
          adminStatusUpdatedAt: now,
          adminStatusUpdatedById: adminId,
        }
      : {
          isActive: false,
          status: "EXPIRED",
          adminStopped: true,
          adminStatusReason: reason || null,
          adminStatusUpdatedAt: now,
          adminStatusUpdatedById: adminId,
        };
  const result = await prisma.advertisement.updateMany({
    where: {
      id: advertisementId,
      adminStopped: false,
      ...(action === "PAUSE"
        ? {
            isActive: true,
            status: "ACTIVE",
            startDate: { lte: now },
            endDate: { gte: now },
          }
        : {}),
    },
    data,
  });
  if (!result.count) {
    throw createHttpError(
      409,
      "Advertisement status changed before the admin action could be applied.",
    );
  }
  return getAdminAdvertisementById(advertisementId);
};

export const getAdminAdvertisementStats = async () => {
  const now = new Date();
  const baseWhere = { business: { is: { isDeleted: false } } };
  const [total, active, scheduled, paused, inactive, stopped, completed] =
    await Promise.all([
      prisma.advertisement.count({ where: baseWhere }),
      prisma.advertisement.count({
        where: {
          ...baseWhere,
          adminStopped: false,
          isActive: true,
          status: { not: "DRAFT" },
          startDate: { lte: now },
          endDate: { gte: now },
        },
      }),
      prisma.advertisement.count({
        where: {
          ...baseWhere,
          adminStopped: false,
          isActive: true,
          status: { not: "DRAFT" },
          startDate: { gt: now },
          endDate: { gte: now },
        },
      }),
      prisma.advertisement.count({
        where: { ...baseWhere, adminStopped: false, isActive: false, status: "PAUSED" },
      }),
      prisma.advertisement.count({
        where: {
          ...baseWhere,
          adminStopped: false,
          isActive: false,
          status: { notIn: ["PAUSED", "DRAFT"] },
        },
      }),
      prisma.advertisement.count({ where: { ...baseWhere, adminStopped: true } }),
      prisma.advertisement.count({
        where: {
          ...baseWhere,
          adminStopped: false,
          isActive: true,
          status: { not: "DRAFT" },
          endDate: { lt: now },
        },
      }),
    ]);

  return {
    total,
    active,
    scheduled,
    paused,
    inactive,
    stopped,
    completed,
    needsPayment: null,
    spent: null,
    paymentTrackingAvailable: false,
    engagementTrackingAvailable: false,
  };
};

export const getAdminAdvertisementsExportBatch = async ({ filters, after, limit }) => {
  const now = new Date();
  const baseWhere = buildAdminAdvertisementWhere(filters, now);
  const cursor = after
    ? { id: after.id, createdAt: new Date(after.createdAt) }
    : null;
  const where = cursor
    ? { AND: [baseWhere, getAfterWhere(cursor)] }
    : baseWhere;

  return prisma.advertisement.findMany({
    where,
    take: limit,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: DETAIL_SELECT,
  });
};

export const toAdminAdvertisementExportRow = (advertisement) =>
  toAdminAdvertisement(advertisement, { includeOwnerEmail: true });
