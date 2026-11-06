import { createHash, randomBytes } from "node:crypto";
import prisma from "../config/database.js";
import { hashPassword } from "../utils/helpers.js";
import emailService from "./emailService.js";

const ADMIN_ROLES = ["ADMIN", "SUPER_ADMIN"];
const ADMIN_SELECT = {
  id: true,
  fullName: true,
  userName: true,
  email: true,
  mobileNumber: true,
  role: true,
  isActive: true,
  adminBlocked: true,
  lastLoginAt: true,
  createdAt: true,
};

const serviceError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const makeUsername = () => `admin_${randomBytes(8).toString("hex")}`;
const hashInvitationToken = (token) =>
  createHash("sha256").update(token).digest("hex");

const ensureRole = (role) => {
  if (!ADMIN_ROLES.includes(role)) {
    throw serviceError("Select a valid administrator role.", 400);
  }
};

const ensureUniqueIdentity = async ({ email, mobileNumber }) => {
  const existing = await prisma.user.findFirst({
    where: {
      OR: [
        { email: { equals: email, mode: "insensitive" } },
        { mobileNumber },
      ],
    },
    select: { email: true, mobileNumber: true },
  });
  if (existing?.email?.toLowerCase() === email) {
    throw serviceError("An account with this email address already exists.", 409);
  }
  if (existing?.mobileNumber === mobileNumber) {
    throw serviceError("An account with this mobile number already exists.", 409);
  }
};

const createInvitationAndSendEmail = async ({
  email,
  role,
  createdById,
}) => {
  const rawToken = randomBytes(32).toString("hex");
  const invitation = await prisma.$transaction(async (transaction) => {
    await transaction.adminInvitation.deleteMany({
      where: { email, acceptedAt: null },
    });
    return transaction.adminInvitation.create({
      data: {
        email,
        role,
        tokenHash: hashInvitationToken(rawToken),
        createdById,
        expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
      },
      select: { id: true },
    });
  });

  try {
    await emailService.sendAdminInvitationEmail(email, role, rawToken);
    return true;
  } catch (error) {
    await prisma.adminInvitation.delete({ where: { id: invitation.id } });
    console.error("Administrator invitation email failed:", error);
    return false;
  }
};

export const createAdminAccount = async ({
  fullName,
  email,
  mobileNumber,
  temporaryPassword,
  role,
  createdById,
}) => {
  ensureRole(role);
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedMobile = mobileNumber.trim();
  await ensureUniqueIdentity({
    email: normalizedEmail,
    mobileNumber: normalizedMobile,
  });

  let admin;
  try {
    admin = await prisma.user.create({
      data: {
        fullName: fullName.trim(),
        userName: makeUsername(),
        email: normalizedEmail,
        mobileNumber: normalizedMobile,
        password: await hashPassword(temporaryPassword),
        role,
        isActive: true,
        isVerified: true,
        mustChangePassword: true,
      },
      select: ADMIN_SELECT,
    });
  } catch (error) {
    if (error.code === "P2002") {
      throw serviceError("An account with this email or mobile number already exists.", 409);
    }
    throw error;
  }

  const emailSent = await createInvitationAndSendEmail({
    email: admin.email,
    role: admin.role,
    createdById,
  });

  return { admin, emailSent };
};

export const inviteAdmin = async ({ email, role, createdById }) => {
  ensureRole(role);
  const normalizedEmail = email.trim().toLowerCase();
  const existingUser = await prisma.user.findFirst({
    where: { email: { equals: normalizedEmail, mode: "insensitive" } },
    select: { id: true },
  });
  if (existingUser) {
    throw serviceError("An account with this email address already exists.", 409);
  }

  const emailSent = await createInvitationAndSendEmail({
    email: normalizedEmail,
    role,
    createdById,
  });
  if (!emailSent) {
    throw serviceError(
      "The invitation email could not be sent. Verify the SMTP settings and try again.",
      503,
    );
  }

  return { email: normalizedEmail, role };
};

export const resendAdminInvitation = async (id, createdById) => {
  const admin = await prisma.user.findFirst({
    where: {
      id,
      role: { in: ADMIN_ROLES },
      mustChangePassword: true,
      isActive: true,
      adminBlocked: false,
    },
    select: { email: true, role: true },
  });
  if (!admin) {
    throw serviceError(
      "No active administrator account awaiting password setup was found.",
      404,
    );
  }

  const emailSent = await createInvitationAndSendEmail({
    email: admin.email,
    role: admin.role,
    createdById,
  });
  if (!emailSent) {
    throw serviceError(
      "The invitation email could not be sent. Verify the SMTP settings and try again.",
      503,
    );
  }
  return { email: admin.email };
};

export const acceptAdminInvitation = async ({
  token,
  fullName,
  mobileNumber,
  password,
}) => {
  const now = new Date();
  const tokenHash = hashInvitationToken(token);
  try {
    return await prisma.$transaction(async (transaction) => {
      const invitation = await transaction.adminInvitation.findUnique({
        where: { tokenHash },
      });
      if (!invitation || invitation.acceptedAt || invitation.expiresAt <= now) {
        throw serviceError("This invitation is invalid, expired, or already used.", 410);
      }

      const existing = await transaction.user.findFirst({
        where: {
          email: { equals: invitation.email, mode: "insensitive" },
        },
        select: {
          id: true,
          email: true,
          role: true,
          mustChangePassword: true,
          isActive: true,
          adminBlocked: true,
        },
      });
      const existingByEmail =
        existing?.email?.toLowerCase() === invitation.email.toLowerCase();
      const existingAdminAwaitingSetup =
        existingByEmail &&
        ADMIN_ROLES.includes(existing.role) &&
        existing.mustChangePassword &&
        existing.isActive &&
        !existing.adminBlocked;

      if (existingByEmail && !existingAdminAwaitingSetup) {
        throw serviceError(
          ADMIN_ROLES.includes(existing.role) && !existing.isActive
            ? "This administrator account is suspended. Contact the Superadmin who manages it."
            : "An account with this email address already exists or its invitation is no longer valid.",
          409,
        );
      }
      if (existingAdminAwaitingSetup && existing.role !== invitation.role) {
        throw serviceError(
          "The administrator role changed after this invitation was sent. Request a new invitation.",
          409,
        );
      }
      const mobileOwner = await transaction.user.findUnique({
        where: { mobileNumber: mobileNumber.trim() },
        select: { id: true },
      });
      if (mobileOwner && mobileOwner.id !== existing?.id) {
        throw serviceError("An account with this mobile number already exists.", 409);
      }

      const claim = await transaction.adminInvitation.updateMany({
        where: {
          id: invitation.id,
          acceptedAt: null,
          expiresAt: { gt: now },
        },
        data: { acceptedAt: now },
      });
      if (claim.count !== 1) {
        throw serviceError("This invitation is invalid, expired, or already used.", 410);
      }

      const data = {
        fullName: fullName.trim(),
        mobileNumber: mobileNumber.trim(),
        password: await hashPassword(password),
        role: invitation.role,
        isActive: true,
        isVerified: true,
        mustChangePassword: false,
      };
      const user = existingAdminAwaitingSetup
        ? await transaction.user.update({
            where: { id: existing.id },
            data,
            select: ADMIN_SELECT,
          })
        : await transaction.user.create({
            data: {
              ...data,
              userName: makeUsername(),
              email: invitation.email,
            },
            select: ADMIN_SELECT,
          });
      return user;
    });
  } catch (error) {
    if (error.code === "P2002") {
      throw serviceError("An account with this email or mobile number already exists.", 409);
    }
    throw error;
  }
};

export const changeAdminRole = async (id, role) => {
  ensureRole(role);
  try {
    return await prisma.$transaction(async (transaction) => {
      const admin = await transaction.user.findFirst({
        where: { id, role: { in: ADMIN_ROLES } },
        select: ADMIN_SELECT,
      });
      if (!admin) return null;

      if (
        admin.role === "SUPER_ADMIN" &&
        role !== "SUPER_ADMIN" &&
        admin.isActive &&
        !admin.adminBlocked
      ) {
        const activeSuperAdmins = await transaction.user.count({
          where: {
            role: "SUPER_ADMIN",
            isActive: true,
            adminBlocked: false,
          },
        });
        if (activeSuperAdmins <= 1) {
          throw serviceError(
            "The last active Superadmin cannot be demoted.",
            409,
          );
        }
      }

      return transaction.user.update({
        where: { id },
        data: { role },
        select: ADMIN_SELECT,
      });
    }, { isolationLevel: "Serializable" });
  } catch (error) {
    if (error.code === "P2034") {
      throw serviceError(
        "Administrator roles changed concurrently. Refresh and try again.",
        409,
      );
    }
    throw error;
  }
};
