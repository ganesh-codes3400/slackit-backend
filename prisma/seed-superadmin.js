import "dotenv/config";
import { randomBytes } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/utils/helpers.js";

const prisma = new PrismaClient();

const requiredEnvironment = [
  "SUPER_ADMIN_FULL_NAME",
  "SUPER_ADMIN_EMAIL",
  "SUPER_ADMIN_MOBILE",
  "SUPER_ADMIN_PASSWORD",
];

try {
  const existingSuperAdmin = await prisma.user.count({
    where: { role: "SUPER_ADMIN" },
  });
  if (existingSuperAdmin > 0) {
    throw new Error("A Superadmin already exists. This bootstrap command will not modify existing accounts.");
  }

  const missing = requiredEnvironment.filter((key) => !process.env[key]);
  if (missing.length) {
    throw new Error(`Missing required environment values: ${missing.join(", ")}`);
  }

  const email = process.env.SUPER_ADMIN_EMAIL.trim().toLowerCase();
  const mobileNumber = process.env.SUPER_ADMIN_MOBILE.trim();
  const password = process.env.SUPER_ADMIN_PASSWORD;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("SUPER_ADMIN_EMAIL must be a valid email address.");
  }
  if (!/^\d{10}$/.test(mobileNumber)) {
    throw new Error("SUPER_ADMIN_MOBILE must contain exactly 10 digits.");
  }
  if (process.env.SUPER_ADMIN_FULL_NAME.trim().length < 2) {
    throw new Error("SUPER_ADMIN_FULL_NAME must contain at least 2 characters.");
  }
  if (password.length < 8 || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
    throw new Error("SUPER_ADMIN_PASSWORD must be at least 8 characters and include an uppercase letter and a number.");
  }

  const existingIdentity = await prisma.user.findFirst({
    where: {
      OR: [
        { email: { equals: email, mode: "insensitive" } },
        { mobileNumber },
      ],
    },
    select: { email: true, mobileNumber: true },
  });
  if (existingIdentity) {
    throw new Error("The Superadmin email or mobile number already belongs to an account.");
  }

  await prisma.user.create({
    data: {
      fullName: process.env.SUPER_ADMIN_FULL_NAME.trim(),
      userName: `superadmin_${randomBytes(6).toString("hex")}`,
      email,
      mobileNumber,
      password: await hashPassword(password),
      role: "SUPER_ADMIN",
      isActive: true,
      isVerified: true,
    },
  });
  console.log("The first Superadmin account was created.");
} catch (error) {
  console.error(`Superadmin bootstrap failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
