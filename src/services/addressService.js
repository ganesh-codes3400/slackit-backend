import prisma from '../config/database.js';

export const listAddresses = (userId) =>
  prisma.address.findMany({
    where: { userId },
    orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
  });

export const getAddress = (userId, addressId) =>
  prisma.address.findFirst({ where: { id: addressId, userId } });

export const createAddress = async (userId, payload) =>
  prisma.$transaction(async (tx) => {
    const existingCount = await tx.address.count({ where: { userId } });
    const isDefault = payload.isDefault ?? existingCount === 0;

    if (isDefault) {
      await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });
    }

    return tx.address.create({
      data: {
        ...payload,
        phone: payload.phone || null,
        country: 'India',
        userId,
        isDefault,
      },
    });
  });

export const updateAddress = async (userId, addressId, payload) =>
  prisma.$transaction(async (tx) => {
    const existing = await tx.address.findFirst({ where: { id: addressId, userId } });
    if (!existing) return null;

    if (payload.isDefault === true) {
      await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });
    }

    const data = { ...payload };
    if (payload.phone !== undefined) data.phone = payload.phone || null;
    if (payload.country !== undefined) data.country = 'India';
    if (payload.fullName !== undefined || payload.firstName !== undefined || payload.lastName !== undefined) {
      const firstName = payload.firstName ?? existing.firstName;
      const lastName = payload.lastName ?? existing.lastName;
      data.fullName = payload.fullName || [firstName, lastName].filter(Boolean).join(' ') || existing.fullName;
    }

    return tx.address.update({
      where: { id: addressId },
      data,
    });
  });

export const setDefaultAddress = async (userId, addressId) =>
  prisma.$transaction(async (tx) => {
    const existing = await tx.address.findFirst({ where: { id: addressId, userId } });
    if (!existing) return null;

    await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });
    return tx.address.update({ where: { id: addressId }, data: { isDefault: true } });
  });

export const deleteAddress = async (userId, addressId) => {
  const result = await prisma.address.deleteMany({ where: { id: addressId, userId } });
  return result.count > 0;
};