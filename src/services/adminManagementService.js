import prisma from "../config/database.js";

const ADMIN_SELECT = {
  id: true,
  fullName: true,
  userName: true,
  email: true,
  role: true,
  isActive: true,
  adminBlocked: true,
  adminBlockReason: true,
  adminBlockedAt: true,
  lastLoginAt: true,
  mustChangePassword: true,
  createdAt: true,
};
const ADMIN_ROLES = ["ADMIN", "SUPER_ADMIN"];

const toAdminManagementRow = (admin) => ({
  ...admin,
  status: admin.adminBlocked
    ? "BLOCKED"
    : admin.isActive
      ? "ACTIVE"
      : "SUSPENDED",
});

const statusWhere = (status) => {
  if (status === "ACTIVE") return { isActive: true, adminBlocked: false };
  if (status === "INACTIVE" || status === "SUSPENDED") {
    return { isActive: false, adminBlocked: false };
  }
  if (status === "BLOCKED") return { adminBlocked: true };
  return {};
};

const listWhere = ({ search, status }) => ({
  role: { in: ADMIN_ROLES },
  ...statusWhere(status),
  ...(search
    ? {
        OR: [
          { fullName: { contains: search, mode: "insensitive" } },
          { email: { contains: search, mode: "insensitive" } },
        ],
      }
    : {}),
});

export const getAdminManagementStats = async () => {
  const [total, active, inactive, blocked] = await Promise.all([
    prisma.user.count({ where: { role: { in: ADMIN_ROLES } } }),
    prisma.user.count({
      where: { role: { in: ADMIN_ROLES }, isActive: true, adminBlocked: false },
    }),
    prisma.user.count({
      where: { role: { in: ADMIN_ROLES }, isActive: false, adminBlocked: false },
    }),
    prisma.user.count({
      where: { role: { in: ADMIN_ROLES }, adminBlocked: true },
    }),
  ]);
  return { total, active, inactive, blocked };
};

export const listAdminManagementAdmins = async ({
  search,
  status,
  page,
  limit,
}) => {
  const where = listWhere({ search, status });
  const [total, rows] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      select: ADMIN_SELECT,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  return {
    admins: rows.map(toAdminManagementRow),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
};

export const getAdminManagementAdmin = async (id) => {
  const admin = await prisma.user.findFirst({
    where: { id, role: { in: ADMIN_ROLES } },
    select: ADMIN_SELECT,
  });
  return admin ? toAdminManagementRow(admin) : null;
};

export const updateAdminManagementAdmin = async (id, fullName) => {
  const admin = await prisma.user.findFirst({
    where: { id, role: { in: ADMIN_ROLES } },
    select: { id: true },
  });
  if (!admin) return null;

  const updatedAdmin = await prisma.user.update({
    where: { id },
    data: { fullName },
    select: ADMIN_SELECT,
  });
  return toAdminManagementRow(updatedAdmin);
};

export const setAdminManagementStatus = async (id, isActive) => {
  try {
    return await prisma.$transaction(async (transaction) => {
      const admin = await transaction.user.findFirst({
        where: { id, role: { in: ADMIN_ROLES } },
        select: ADMIN_SELECT,
      });
      if (!admin) return null;
      if (admin.adminBlocked) {
        const error = new Error(
          "This administrator is restricted. Manage the restriction through user moderation.",
        );
        error.statusCode = 409;
        throw error;
      }
      if (!isActive && admin.role === "SUPER_ADMIN" && admin.isActive) {
        const activeSuperAdmins = await transaction.user.count({
          where: {
            role: "SUPER_ADMIN",
            isActive: true,
            adminBlocked: false,
          },
        });
        if (activeSuperAdmins <= 1) {
          const error = new Error(
            "The last active Superadmin cannot be deactivated.",
          );
          error.statusCode = 409;
          throw error;
        }
      }
      if (!isActive) {
        await transaction.refreshToken.deleteMany({ where: { userId: id } });
      }
      const updatedAdmin = await transaction.user.update({
        where: { id },
        data: { isActive, ...(!isActive ? { refreshToken: null } : {}) },
        select: ADMIN_SELECT,
      });
      return toAdminManagementRow(updatedAdmin);
    }, { isolationLevel: "Serializable" });
  } catch (error) {
    if (error.code === "P2034") {
      const conflict = new Error(
        "Administrator access changed concurrently. Refresh and try again.",
      );
      conflict.statusCode = 409;
      throw conflict;
    }
    throw error;
  }
};

const csvCell = (value) => {
  let text = String(value ?? "");
  if (/^[\s\u0000-\u001f]*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};

export const ADMIN_MANAGEMENT_CSV_HEADERS = [
  "Name",
  "Username",
  "Email",
  "Role",
  "Status",
  "Last Login",
  "Created At",
].map(csvCell).join(",");

export async function* streamAdminManagementCsv({ search, status }) {
  const where = listWhere({ search, status });
  let cursor;

  while (true) {
    const admins = await prisma.user.findMany({
      where,
      select: ADMIN_SELECT,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      take: 500,
    });
    if (admins.length === 0) return;

    for (const admin of admins) {
      yield [
        admin.fullName,
        admin.userName,
        admin.email,
        admin.role,
        toAdminManagementRow(admin).status,
        admin.lastLoginAt?.toISOString() || "",
        admin.createdAt.toISOString(),
      ].map(csvCell).join(",");
    }

    cursor = admins[admins.length - 1].id;
  }
}
