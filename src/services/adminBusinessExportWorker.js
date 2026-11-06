import { createWriteStream } from "node:fs";
import { once } from "node:events";
import path from "node:path";
import prisma from "../config/database.js";
import { getAdminBusinessesExportBatch } from "./businessService.js";
import {
  getAdminBusinessExportDirectory,
  prepareAdminBusinessExportDirectory,
  removeAdminBusinessExportFile,
} from "./adminBusinessExportService.js";

const BATCH_SIZE = 500;
const POLL_INTERVAL_MS = 5000;
const RETENTION_CLEANUP_LIMIT = 100;
const STALE_JOB_MINUTES = 30;
let workerStarted = false;
let workerRunning = false;

const csvCell = (value) => {
  let text = value == null ? "" : String(value);
  if (/^\s*[=+\-@]/.test(text)) {
    text = `'${text}`;
  }
  return `"${text.replace(/"/g, '""')}"`;
};

const businessToCsvRow = (business) =>
  [
    business.id,
    business.businessName,
    business.businessUserName,
    business.user?.fullName,
    business.user?.email,
    business.email,
    business.phone,
    business.category,
    business.city,
    business.state,
    business.status,
    business._count.products,
    business._count.services,
    business.createdAt?.toISOString(),
  ]
    .map(csvCell)
    .join(",");

const waitForWrite = async (stream, row, streamError) => {
  if (!stream.write(`${row}\r\n`)) {
    await Promise.race([once(stream, "drain"), streamError]);
  }
};

const writeExport = async (job) => {
  const fileName = `business-${job.id}.csv`;
  const filePath = path.join(getAdminBusinessExportDirectory(), fileName);
  const stream = createWriteStream(filePath, { flags: "wx", encoding: "utf8" });
  let after = null;
  const streamError = new Promise((resolve, reject) => {
    stream.once("error", reject);
  });
  streamError.catch(() => {});

  try {
    await waitForWrite(
      stream,
      [
        "id",
        "businessName",
        "businessUserName",
        "ownerName",
        "ownerEmail",
        "businessEmail",
        "phone",
        "category",
        "city",
        "state",
        "status",
        "productsCount",
        "servicesCount",
        "createdAt",
      ]
        .map(csvCell)
        .join(","),
      streamError,
    );

    while (true) {
      const businesses = await getAdminBusinessesExportBatch({
        filters: job.filters,
        after,
        limit: BATCH_SIZE,
      });

      for (const business of businesses) {
        await waitForWrite(stream, businessToCsvRow(business), streamError);
      }

      await prisma.adminBusinessExportJob.update({
        where: { id: job.id },
        data: { heartbeatAt: new Date() },
      });

      if (businesses.length < BATCH_SIZE) break;
      const lastBusiness = businesses[businesses.length - 1];
      after = { id: lastBusiness.id, createdAt: lastBusiness.createdAt };
    }

    stream.end();
    await Promise.race([once(stream, "finish"), streamError]);
    return fileName;
  } catch (error) {
    stream.destroy();
    if (!stream.closed) {
      await once(stream, "close");
    }
    try {
      await removeAdminBusinessExportFile(fileName);
    } catch (cleanupError) {
      console.error("Failed to remove incomplete admin business export:", cleanupError);
    }
    throw error;
  }
};

const processNextExport = async () => {
  const job = await prisma.adminBusinessExportJob.findFirst({
    where: { status: "QUEUED" },
    orderBy: { createdAt: "asc" },
  });
  if (!job) return;

  const claim = await prisma.adminBusinessExportJob.updateMany({
    where: { id: job.id, status: "QUEUED" },
    data: {
      status: "PROCESSING",
      startedAt: new Date(),
      heartbeatAt: new Date(),
      errorMessage: null,
    },
  });
  if (!claim.count) return;

  let fileName;
  try {
    await prepareAdminBusinessExportDirectory();
    fileName = await writeExport(job);
    await prisma.adminBusinessExportJob.update({
      where: { id: job.id },
      data: {
        status: "COMPLETED",
        fileName,
        expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
        completedAt: new Date(),
        heartbeatAt: null,
      },
    });
  } catch (error) {
    console.error(`Admin business export ${job.id} failed:`, error);
    if (fileName) {
      try {
        await removeAdminBusinessExportFile(fileName);
      } catch (cleanupError) {
        console.error("Failed to remove completed file for failed business export:", cleanupError);
      }
    }
    await prisma.adminBusinessExportJob.update({
      where: { id: job.id },
      data: {
        status: "FAILED",
        errorMessage: "The export could not be generated. Please try again.",
        completedAt: new Date(),
        expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
        heartbeatAt: null,
      },
    });
  }
};

const removeExpiredExports = async () => {
  const expiredJobs = await prisma.adminBusinessExportJob.findMany({
    where: {
      status: { in: ["COMPLETED", "FAILED"] },
      expiresAt: { lte: new Date() },
    },
    take: RETENTION_CLEANUP_LIMIT,
    select: { id: true, fileName: true },
  });

  for (const job of expiredJobs) {
    await removeAdminBusinessExportFile(job.fileName);
    await prisma.adminBusinessExportJob.deleteMany({ where: { id: job.id } });
  }
};

const requeueStaleExports = async () => {
  const staleBefore = new Date(Date.now() - STALE_JOB_MINUTES * 60 * 1000);
  const staleJobs = await prisma.adminBusinessExportJob.findMany({
    where: {
      status: "PROCESSING",
      heartbeatAt: { lte: staleBefore },
    },
    take: 20,
    select: { id: true },
  });

  for (const job of staleJobs) {
    await removeAdminBusinessExportFile(`business-${job.id}.csv`);
    await prisma.adminBusinessExportJob.updateMany({
      where: {
        id: job.id,
        status: "PROCESSING",
        heartbeatAt: { lte: staleBefore },
      },
      data: { status: "QUEUED", startedAt: null, heartbeatAt: null },
    });
  }
};

const runWorker = async () => {
  if (workerRunning) return;
  workerRunning = true;
  try {
    await removeExpiredExports();
    await requeueStaleExports();
    await processNextExport();
  } catch (error) {
    console.error("Admin business export worker failed:", error);
  } finally {
    workerRunning = false;
  }
};

export const startAdminBusinessExportWorker = () => {
  if (workerStarted) return;
  workerStarted = true;
  const timer = setInterval(runWorker, POLL_INTERVAL_MS);
  timer.unref();
  void runWorker();
};
