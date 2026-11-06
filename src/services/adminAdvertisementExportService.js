import { access, mkdir, unlink } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import prisma from "../config/database.js";

const serviceDirectory = path.dirname(fileURLToPath(import.meta.url));
const exportDirectory = path.resolve(
  process.env.ADMIN_EXPORT_DIR ||
    path.join(serviceDirectory, "..", "..", "private-exports"),
);
const EXPORT_RETENTION_HOURS = 48;

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const resolveExportFile = (fileName) => {
  if (!fileName || !/^advertisement-[a-zA-Z0-9_-]+\.csv$/.test(fileName)) {
    throw createHttpError(410, "The export file is no longer available.");
  }
  const filePath = path.resolve(exportDirectory, fileName);
  if (!filePath.startsWith(`${exportDirectory}${path.sep}`)) {
    throw createHttpError(410, "The export file is no longer available.");
  }
  return filePath;
};

export const createAdminAdvertisementExport = async (requestedById, filters) => {
  const expiresAt = new Date(Date.now() + EXPORT_RETENTION_HOURS * 60 * 60 * 1000);
  return prisma.adminAdvertisementExportJob.create({
    data: { requestedById, filters, expiresAt },
    select: { id: true, status: true, createdAt: true, expiresAt: true },
  });
};

export const getAdminAdvertisementExport = async (jobId, requestedById) => {
  const job = await prisma.adminAdvertisementExportJob.findFirst({
    where: { id: jobId, requestedById },
    select: {
      id: true,
      status: true,
      errorMessage: true,
      createdAt: true,
      startedAt: true,
      completedAt: true,
      expiresAt: true,
    },
  });
  if (!job) throw createHttpError(404, "Export job not found.");
  if (["COMPLETED", "FAILED"].includes(job.status) && job.expiresAt <= new Date()) {
    throw createHttpError(410, "This export has expired. Create a new export.");
  }
  return {
    ...job,
    downloadUrl:
      job.status === "COMPLETED"
        ? `/api/admin/advertisements/exports/${job.id}/download`
        : null,
  };
};

export const getAdminAdvertisementExportFile = async (jobId, requestedById) => {
  const job = await prisma.adminAdvertisementExportJob.findFirst({
    where: { id: jobId, requestedById },
    select: { status: true, fileName: true, expiresAt: true },
  });
  if (!job) throw createHttpError(404, "Export job not found.");
  if (job.status !== "COMPLETED") {
    throw createHttpError(409, "The export is not ready to download.");
  }
  if (job.expiresAt <= new Date()) {
    throw createHttpError(410, "This export has expired. Create a new export.");
  }

  const filePath = resolveExportFile(job.fileName);
  try {
    await access(filePath);
  } catch (error) {
    if (error.code === "ENOENT") {
      throw createHttpError(410, "The export file is no longer available.");
    }
    throw error;
  }
  return filePath;
};

export const getAdminAdvertisementExportDirectory = () => exportDirectory;

export const prepareAdminAdvertisementExportDirectory = async () => {
  await mkdir(exportDirectory, { recursive: true });
};

export const removeAdminAdvertisementExportFile = async (fileName) => {
  if (!fileName) return;
  const filePath = resolveExportFile(fileName);
  try {
    await unlink(filePath);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
};
