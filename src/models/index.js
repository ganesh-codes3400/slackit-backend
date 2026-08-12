import prisma from '../config/database.js';
export const db = prisma;
export const User = prisma.user;
export const RefreshToken = prisma.refreshToken;
export default {
  db: prisma,
  User: prisma.user,
  RefreshToken: prisma.refreshToken,
};