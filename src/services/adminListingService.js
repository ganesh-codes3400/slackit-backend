import prisma from "../config/database.js";

const ADMIN_LISTING_BUSINESS_FILTER = {
  isDeleted: false,
};

const normalizeType = (type) => type.toUpperCase();

const getModel = (type) =>
  type === "PRODUCT" ? prisma.product : prisma.service;

const buildListingWhere = ({ search = "", category = "", status = "ALL" }) => {
  const where = {
    isDeleted: false,
    business: { is: { ...ADMIN_LISTING_BUSINESS_FILTER } },
  };
  if (status !== "ALL") where.status = status;
  if (category) {
    where.business.is.category = category;
  }
  if (search) {
    where.OR = [
      { title: { contains: search, mode: "insensitive" } },
      { description: { contains: search, mode: "insensitive" } },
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
    ];
  }
  return where;
};

const withAfter = (where, after, type) => {
  if (!after) return where;
  const cursorType = normalizeType(after.type);
  const tieTypeCondition =
    type !== cursorType
      ? type < cursorType
        ? [{ createdAt: after.createdAt, id: after.id }]
        : []
      : [];

  return {
    AND: [
      where,
      {
        OR: [
          { createdAt: { lt: after.createdAt } },
          { createdAt: after.createdAt, id: { lt: after.id } },
          ...tieTypeCondition,
        ],
      },
    ],
  };
};

const createListingSelect = (userSelect) => ({
  id: true,
  title: true,
  description: true,
  image: true,
  originalPrice: true,
  offerPrice: true,
  status: true,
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
      status: true,
      user: {
        select: userSelect,
      },
    },
  },
});

const ADMIN_LISTING_SELECT = createListingSelect({
  id: true,
  fullName: true,
  userName: true,
});
const ADMIN_LISTING_DETAIL_SELECT = createListingSelect({
  id: true,
  fullName: true,
  userName: true,
  email: true,
});

const toAdminListing = (row, type) => ({
  id: row.id,
  name: row.title,
  description: row.description,
  image: row.image,
  type,
  status: row.status,
  adminStatusReason: row.adminStatusReason,
  adminStatusUpdatedAt: row.adminStatusUpdatedAt,
  originalPrice: row.originalPrice,
  offerPrice: row.offerPrice,
  price: row.offerPrice ?? row.originalPrice,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
  businessId: row.business.id,
  business: row.business.businessName,
  username: row.business.businessUserName,
  category: row.business.category,
  businessStatus: row.business.status,
  owner: row.business.user,
});

const sortListings = (left, right) => {
  const dateDifference = right.createdAt.getTime() - left.createdAt.getTime();
  if (dateDifference) return dateDifference;
  const idDifference = right.id.localeCompare(left.id);
  if (idDifference) return idDifference;
  return right.type.localeCompare(left.type);
};

const encodeListingCursor = (listing) =>
  Buffer.from(
    JSON.stringify({
      createdAt: listing.createdAt.toISOString(),
      id: listing.id,
      type: listing.type,
    }),
  ).toString("base64url");

const decodeListingCursor = (cursor) => {
  try {
    const value = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
    const createdAt = new Date(value.createdAt);
    if (
      typeof value.id !== "string" ||
      !["PRODUCT", "SERVICE"].includes(value.type) ||
      Number.isNaN(createdAt.getTime())
    ) {
      throw new Error("Invalid cursor");
    }
    return { id: value.id, type: value.type, createdAt };
  } catch {
    const error = new Error("Invalid pagination cursor.");
    error.statusCode = 400;
    throw error;
  }
};

const getTypes = (type) =>
  type === "ALL" ? ["PRODUCT", "SERVICE"] : [type];

const getListingRows = async ({
  where,
  types,
  take,
  skip = 0,
  after = null,
  select = ADMIN_LISTING_SELECT,
}) => {
  const results = await Promise.all(
    types.map(async (type) => {
      const rows = await getModel(type).findMany({
        where: withAfter(where, after, type),
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take,
        skip,
        select,
      });
      return rows.map((row) => toAdminListing(row, type));
    }),
  );
  return results.flat().sort(sortListings);
};

export const listAdminListings = async ({
  search = "",
  type = "ALL",
  category = "",
  status = "ALL",
  page = 1,
  limit = 10,
  cursor = "",
}) => {
  const normalizedType = type.toUpperCase();
  const where = buildListingWhere({
    search,
    category,
    status: status.toUpperCase(),
  });
  const types = getTypes(normalizedType);
  const isCursorMode = Boolean(cursor);
  const after = isCursorMode ? decodeListingCursor(cursor) : null;
  const offset = isCursorMode ? 0 : (page - 1) * limit;
  const rows = await getListingRows({
    where,
    types,
    take: isCursorMode ? limit + 1 : offset + limit + 1,
    after,
  });
  const total = isCursorMode
    ? null
    : (
        await Promise.all(
          types.map((listingType) => getModel(listingType).count({ where })),
        )
      ).reduce((sum, count) => sum + count, 0);
  const pageRows = rows.slice(offset, offset + limit + 1);
  const hasMore = pageRows.length > limit;
  const listings = (hasMore ? pageRows.slice(0, limit) : pageRows);
  const nextCursor = hasMore
    ? encodeListingCursor(listings[listings.length - 1])
    : null;

  if (isCursorMode) {
    return {
      listings,
      pagination: { mode: "cursor", limit, hasMore, nextCursor },
    };
  }

  return {
    listings,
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

const getListingById = async (type, id) => {
  const normalizedType = type.toUpperCase();
  const row = await getModel(normalizedType).findFirst({
    where: {
      id,
      isDeleted: false,
      business: { is: ADMIN_LISTING_BUSINESS_FILTER },
    },
    select: ADMIN_LISTING_DETAIL_SELECT,
  });
  return row ? toAdminListing(row, normalizedType) : null;
};

export const getAdminListingById = getListingById;

export const updateAdminListingStatus = async (type, id, status, reason = "") => {
  const normalizedType = type.toUpperCase();
  const result = await getModel(normalizedType).updateMany({
    where: {
      id,
      isDeleted: false,
      business: { is: ADMIN_LISTING_BUSINESS_FILTER },
    },
    data: {
      status,
      adminStatusReason: status === "ACTIVE" ? null : reason || null,
      adminStatusUpdatedAt: new Date(),
    },
  });
  return result.count ? getListingById(normalizedType, id) : null;
};

export const getAdminListingStats = async () => {
  const models = [prisma.product, prisma.service];
  const summaries = await Promise.all(
    models.map((model) =>
      model.groupBy({
        by: ["status"],
        where: {
          isDeleted: false,
          business: { is: ADMIN_LISTING_BUSINESS_FILTER },
        },
        _count: { _all: true },
      }),
    ),
  );
  const stats = {
    total: 0,
    products: 0,
    services: 0,
    inactive: 0,
  };

  for (const [index, rows] of summaries.entries()) {
    const typeTotal = rows.reduce((sum, row) => sum + row._count._all, 0);
    if (index === 0) stats.products = typeTotal;
    else stats.services = typeTotal;
    stats.total += typeTotal;
    for (const row of rows) {
      if (row.status === "INACTIVE") stats.inactive += row._count._all;
    }
  }
  return stats;
};

export const getAdminListingsExportBatch = async ({ filters, after, limit }) => {
  const where = buildListingWhere({
    search: filters.search || "",
    category: filters.category || "",
    status: (filters.status || "ALL").toUpperCase(),
  });
  const types = getTypes((filters.type || "ALL").toUpperCase());
  const parsedAfter = after
    ? { ...after, createdAt: new Date(after.createdAt) }
    : null;
  const rows = await getListingRows({
    where,
    types,
    take: limit,
    after: parsedAfter,
    select: ADMIN_LISTING_DETAIL_SELECT,
  });
  return rows.slice(0, limit);
};
