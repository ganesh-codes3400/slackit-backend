import jwt from 'jsonwebtoken';
import prisma from '../config/database.js';

class TokenService {
  generateAccessToken(userId, claims = {}) {
    return jwt.sign(
      { userId, ...claims },
      process.env.JWT_ACCESS_SECRET,
      { expiresIn: process.env.JWT_ACCESS_EXPIRE || '3h' }
    );
  }

  generateRefreshToken(userId, claims = {}) {
    return jwt.sign(
      { userId, ...claims },
      process.env.JWT_REFRESH_SECRET,
      { expiresIn: process.env.JWT_REFRESH_EXPIRE || '7d' }
    );
  }

  generateAccountActionToken(userId) {
    return jwt.sign(
      { userId, purpose: "account_deletion" },
      process.env.JWT_ACCESS_SECRET,
      { expiresIn: "3h" }
    );
  }

  async saveRefreshToken(userId, refreshToken) {
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

  
    await prisma.refreshToken.deleteMany({
      where: { userId }
    });

    
    return prisma.refreshToken.create({
      data: {
        token: refreshToken,
        userId,
        expiresAt
      }
    });
  }

  // async verifyAccessToken(token) {
  //   try {
  //     const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
  //     return decoded;
  //   } catch (error) {
  //     return null;
  //   }
  // }

  async verifyAccessToken(token) {
  try {
    const decoded = jwt.verify(
      token,
      process.env.JWT_ACCESS_SECRET
    );

    return decoded;

  } catch (error) {
    return null;
  }
}

  async verifyRefreshToken(token) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET);
      const storedToken = await prisma.refreshToken.findFirst({
        where: {
          token,
          expiresAt: { gt: new Date() }
        }
      });
      
      if (!storedToken) {
        return null;
      }
      
      return decoded;
    } catch (error) {
      return null;
    }
  }

  async revokeRefreshToken(userId) {
    return prisma.refreshToken.deleteMany({
      where: { userId }
    });
  }

  async refreshAccessToken(refreshToken) {
    const decoded = await this.verifyRefreshToken(refreshToken);
    if (!decoded) {
      throw new Error('Invalid refresh token');
    }

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId }
    });

    if (!user || !user.isActive || user.adminBlocked) {
      throw new Error('Invalid refresh token');
    }

    const newAccessToken = this.generateAccessToken(user.id);
    return newAccessToken;
  }
}

export default new TokenService();
