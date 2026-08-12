import prisma from '../config/database.js';
import { hashPassword, comparePassword, sanitizeUser } from '../utils/helpers.js';

class UserModel {

  async findByEmail(email) {
    return prisma.user.findUnique({
      where: { email }
    });
  }

  async findByUserName(userName) {
    return prisma.user.findUnique({
      where: { userName }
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
    return prisma.user.update({
      where: { id },
      data: { isActive: false }
    });
  }


  async hardDelete(id) {
    return prisma.user.delete({
      where: { id }
    });
  }


  async activate(id) {
    return prisma.user.update({
      where: { id },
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
    const [totalUsers, activeUsers, verifiedUsers] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { isActive: true } }),
      prisma.user.count({ where: { isVerified: true } })
    ]);

    return {
      totalUsers,
      activeUsers,
      verifiedUsers,
      inactiveUsers: totalUsers - activeUsers,
      unverifiedUsers: totalUsers - verifiedUsers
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
}

export default new UserModel();
