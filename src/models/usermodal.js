import prisma from '../config/database.js';
import { hashPassword, comparePassword, sanitizeUser } from '../utils/helpers.js';

const USER_LIST_SELECT = {
  id: true,
  fullName: true,
  userName: true,
  email: true,
  mobileNumber: true,
  role: true,
  isActive: true,
  isVerified: true,
  adminBlocked: true,
  adminBlockReason: true,
  adminBlockedAt: true,
  city: true,
  state: true,
  country: true,
  createdAt: true,
  lastLoginAt: true,
  businesses: {
    where: { isDeleted: false },
    take: 1,
    select: { id: true },
  },
};

const USER_DETAIL_SELECT = {
  id: true,
  fullName: true,
  userName: true,
  email: true,
  mobileNumber: true,
  role: true,
  isActive: true,
  isVerified: true,
  adminBlocked: true,
  adminBlockReason: true,
  adminBlockedAt: true,
  city: true,
  state: true,
  country: true,
  bio: true,
  birthday: true,
  gender: true,
  profileImage: true,
  privacyLevel: true,
  createdAt: true,
  updatedAt: true,
  lastLoginAt: true,
  adminBlockedBy: {
    select: { id: true, fullName: true, userName: true },
  },
  businesses: {
    where: { isDeleted: false },
    select: { id: true, businessName: true, businessUserName: true },
  },
};

const buildAdminUserWhere = ({ search, status, role }) => {
  const conditions = [];

  if (search) {
    conditions.push({
      OR: [
        { fullName: { contains: search, mode: 'insensitive' } },
        { userName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { mobileNumber: { contains: search, mode: 'insensitive' } },
      ],
    });
  }

  if (status === 'ACTIVE') {
    conditions.push({ isActive: true, adminBlocked: false });
  } else if (status === 'BLOCKED') {
    conditions.push({ adminBlocked: true });
  } else if (status === 'INACTIVE') {
    conditions.push({ isActive: false, adminBlocked: false });
  }

  if (role === 'BUSINESS') {
    conditions.push({
      businesses: { some: { isDeleted: false } },
    });
  } else if (role && role !== 'ALL') {
    conditions.push({ role });
  }

  return conditions.length ? { AND: conditions } : {};
};

const toAdminListUser = ({ businesses, ...user }) => ({
  ...user,
  hasBusiness: businesses.length > 0,
});

const encodeCursor = (user) =>
  Buffer.from(
    JSON.stringify({ createdAt: user.createdAt.toISOString(), id: user.id }),
  ).toString("base64url");

const decodeCursor = (value) => {
  try {
    const decoded = JSON.parse(Buffer.from(value, 'base64url').toString('utf8'));
    const createdAt = new Date(decoded.createdAt);

    if (
      typeof decoded.id !== "string" ||
      Number.isNaN(createdAt.getTime())
    ) {
      throw new Error('Invalid cursor');
    }

    return { id: decoded.id, createdAt };
  } catch {
    const error = new Error('Invalid pagination cursor.');
    error.statusCode = 400;
    throw error;
  }
};
class UserModel {

  async findByEmail(email) {
    return prisma.user.findUnique({
      where: { email }
    });
  }

  async findByUserName(userName) {
    return prisma.user.findUnique({
      where: { userName },
      include: {
        businesses: {
          where: { isDeleted: false, status: "ACTIVE" },
          orderBy: { createdAt: "desc" },
          select: {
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
            country: true,
            pincode: true,
            logo: true,
          },
        },
      },
    });
  }

  async findByMobileNumber(mobileNumber) {
    return prisma.user.findUnique({
      where: { mobileNumber }
    });
  }

  async findById(id) {
    return prisma.user.findUnique({
      where: { id },
      include: {
        refreshTokens: {
          where: {
            expiresAt: { gt: new Date() }
          }
        }
      }
    });
  }

  async findByIdentifier(identifier) {
    return prisma.user.findFirst({
      where: {
        OR: [
          { email: identifier },
          { userName: identifier },
          { mobileNumber: identifier }
        ]
      }
    });
  }


  async create(userData) {
    const { fullName, userName, email, mobileNumber, password } = userData;
    const hashedPassword = await hashPassword(password);

    return prisma.user.create({
      data: {
        fullName,
        userName,
        email,
        mobileNumber,
        password: hashedPassword
      }
    });
  }

  async update(id, data) {
    return await prisma.user.update({
      where: {
        id,
      },
      data: {
        fullName: data.fullName,
        userName: data.userName,
        email: data.email,
        mobileNumber: data.mobileNumber,

        birthday: data.birthday,
        country: data.country,
        state: data.state,
        city: data.city,
        bio: data.bio,

        profileImage: data.profileImage,
      },
    });
  };

  async updateProfileImage(id, profileImage) {
    return await prisma.user.update({
      where: {
        id,
      },
      data: {
        profileImage,
      },
    });
  };


  async removeProfileImage(id) {
    return await prisma.user.update({
      where: {
        id,
      },
      data: {
        profileImage: null,
      },
    });
  };



  async updatePassword(id, newPassword) {
    const hashedPassword = await hashPassword(newPassword);
    return prisma.user.update({
      where: { id },
      data: { password: hashedPassword }
    });
  }

  async updateEmailChangeRequest(id, pendingEmail, emailChangeOtp, emailChangeOtpExpiry) {
    return prisma.user.update({
      where: { id },
      data: { pendingEmail, emailChangeOtp, emailChangeOtpExpiry }
    });
  }

  async clearEmailChangeRequest(id) {
    return prisma.user.update({
      where: { id },
      data: { pendingEmail: null, emailChangeOtp: null, emailChangeOtpExpiry: null }
    });
  }

  async confirmEmailChange(id, email) {
    return prisma.user.update({
      where: { id },
      data: {
        email,
        pendingEmail: null,
        emailChangeOtp: null,
        emailChangeOtpExpiry: null
      }
    });
  }


  async updateRefreshToken(id, refreshToken) {
    return prisma.user.update({
      where: { id },
      data: { refreshToken }
    });
  }


  async updateOTP(email, otp, otpExpiry) {
    return prisma.user.update({
      where: { email },
      data: { otp, otpExpiry }
    });
  }


  async updateResetToken(email, resetToken, resetTokenExpiry) {
    return prisma.user.update({
      where: { email },
      data: { resetToken, resetTokenExpiry }
    });
  }


  async clearOTP(email) {
    return prisma.user.update({
      where: { email },
      data: {
        otp: null,
        otpExpiry: null
      }
    });
  }


  async clearResetToken(email) {
    return prisma.user.update({
      where: { email },
      data: {
        resetToken: null,
        resetTokenExpiry: null
      }
    });
  }


  async getAll({ page = 1, limit = 10, role, isActive } = {}) {
    const skip = (page - 1) * limit;
    const where = {};

    if (role) where.role = role;
    if (isActive !== undefined) where.isActive = isActive;

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          fullName: true,
          userName: true,
          email: true,
          mobileNumber: true,
          role: true,
          isVerified: true,
          isActive: true,
          createdAt: true,
          updatedAt: true
        }
      }),
      prisma.user.count({ where })
    ]);

    return {
      users,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    };
  }


  async softDelete(id) {
    return prisma.$transaction(async (transaction) => {
      await transaction.refreshToken.deleteMany({ where: { userId: id } });
      return transaction.user.update({
        where: { id },
        data: { isActive: false, refreshToken: null },
      });
    });
  }


  async hardDelete(id) {
    return prisma.user.delete({
      where: { id }
    });
  }


  async activate(id) {
    return prisma.user.update({
      where: { id, adminBlocked: false },
      data: { isActive: true }
    });
  }


  async verify(id) {
    return prisma.user.update({
      where: { id },
      data: { isVerified: true }
    });
  }


  async exists(identifier) {
    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: identifier },
          { userName: identifier },
          { mobileNumber: identifier }
        ]
      }
    });
    return !!user;
  }


  async getStats() {
    const monthStart = new Date();
    monthStart.setUTCDate(1);
    monthStart.setUTCHours(0, 0, 0, 0);

    const [stats] = await prisma.$queryRaw`
      SELECT
        COUNT(*)::bigint AS "totalUsers",
        COUNT(*) FILTER (
          WHERE "isActive" = true AND "adminBlocked" = false
        )::bigint AS "activeUsers",
        COUNT(*) FILTER (WHERE "adminBlocked" = true)::bigint AS "blockedUsers",
        COUNT(*) FILTER (
          WHERE "isActive" = false AND "adminBlocked" = false
        )::bigint AS "inactiveUsers",
        COUNT(*) FILTER (WHERE "isVerified" = true)::bigint AS "verifiedUsers",
        COUNT(*) FILTER (
          WHERE "createdAt" >= ${monthStart}
        )::bigint AS "newUsersThisMonth"
      FROM "User"
    `;

    return {
      totalUsers: Number(stats.totalUsers),
      activeUsers: Number(stats.activeUsers),
      blockedUsers: Number(stats.blockedUsers),
      newUsersThisMonth: Number(stats.newUsersThisMonth),
      verifiedUsers: Number(stats.verifiedUsers),
      inactiveUsers: Number(stats.inactiveUsers),
      unverifiedUsers: Number(stats.totalUsers - stats.verifiedUsers),
    };
  }


  async search(query, { page = 1, limit = 10 } = {}) {
    const skip = (page - 1) * limit;
    const where = {
      OR: [
        { fullName: { contains: query, mode: 'insensitive' } },
        { userName: { contains: query, mode: 'insensitive' } },
        { email: { contains: query, mode: 'insensitive' } },
        { mobileNumber: { contains: query, mode: 'insensitive' } }
      ]
    };

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          fullName: true,
          userName: true,
          email: true,
          mobileNumber: true,
          role: true,
          isVerified: true,
          isActive: true,
          createdAt: true,
          updatedAt: true
        }
      }),
      prisma.user.count({ where })
    ]);

    return {
      users,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    };
  }





  async getAdminUserDetails(id) {
    return prisma.user.findUnique({
      where: { id },
      select: USER_DETAIL_SELECT,
    });
  }

  async setAdminUserBlocked(id, actorId, blocked, reason = '') {
    return prisma.$transaction(async (transaction) => {
      const target = await transaction.user.findUnique({
        where: { id },
        select: { id: true, role: true, adminBlocked: true },
      });

      if (!target) {
        const error = new Error('User not found.');
        error.statusCode = 404;
        throw error;
      }

      if (['ADMIN', 'SUPER_ADMIN'].includes(target.role)) {
        const error = new Error('Administrator accounts cannot be blocked here.');
        error.statusCode = 403;
        throw error;
      }

      const data = blocked
        ? {
            adminBlocked: true,
            adminBlockReason: reason || null,
            adminBlockedAt: new Date(),
            adminBlockedById: actorId,
          }
        : {
            adminBlocked: false,
            adminBlockReason: null,
            adminBlockedAt: null,
            adminBlockedById: null,
          };

      const updated = await transaction.user.updateMany({
        where: { id, role: { notIn: ['ADMIN', 'SUPER_ADMIN'] } },
        data,
      });

      if (!updated.count) {
        const error = new Error('Administrator accounts cannot be blocked here.');
        error.statusCode = 403;
        throw error;
      }

      if (blocked) {
        await transaction.refreshToken.deleteMany({ where: { userId: id } });
        await transaction.user.update({
          where: { id },
          data: { refreshToken: null },
        });
      }

      return transaction.user.findUnique({
        where: { id },
        select: USER_DETAIL_SELECT,
      });
    });
  }

  async listAdminUsers({ search, status, role, page, limit, cursor }) {
    const baseWhere = buildAdminUserWhere({ search, status, role });
    const isCursorMode = Boolean(cursor);
    const take = limit + 1;

    let users;
    let total;

    if (isCursorMode) {
      const position = decodeCursor(cursor);
      const cursorWhere = {
        OR: [
          { createdAt: { lt: position.createdAt } },
          { createdAt: position.createdAt, id: { lt: position.id } },
        ],
      };
      const where = Object.keys(baseWhere).length
        ? { AND: [baseWhere, cursorWhere] }
        : cursorWhere;

      users = await prisma.user.findMany({
        where,
        take,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: USER_LIST_SELECT,
      });
    } else {
      const skip = (page - 1) * limit;

      [users, total] = await Promise.all([
        prisma.user.findMany({
          where: baseWhere,
          skip,
          take,
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          select: USER_LIST_SELECT,
        }),
        prisma.user.count({ where: baseWhere }),
      ]);
    }

    const hasMore = users.length > limit;
    const rows = (hasMore ? users.slice(0, limit) : users).map(toAdminListUser);
    const nextCursor = hasMore ? encodeCursor(users[limit - 1]) : null;

    if (isCursorMode) {
      return {
        users: rows,
        pagination: { mode: 'cursor', limit, hasMore, nextCursor },
      };
    }

    return {
      users: rows,
      pagination: {
        mode: 'numbered',
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasMore,
        nextCursor,
      },
    };
  }

  async getAdminUsersExportBatch({ filters, after, limit }) {
    const baseWhere = buildAdminUserWhere(filters);
    const cursorWhere = after
      ? {
          OR: [
            { createdAt: { lt: after.createdAt } },
            { createdAt: after.createdAt, id: { lt: after.id } },
          ],
        }
      : null;
    const where = cursorWhere
      ? Object.keys(baseWhere).length
        ? { AND: [baseWhere, cursorWhere] }
        : cursorWhere
      : baseWhere;

    const users = await prisma.user.findMany({
      where,
      take: limit,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: USER_LIST_SELECT,
    });

    return users.map(toAdminListUser);
  }
}

export default new UserModel();
