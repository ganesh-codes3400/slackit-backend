import { createWriteStream } from "node:fs";
import { once } from "node:events";
import path from "node:path";
import prisma from "../config/database.js";
import {
  getAdminAdvertisementsExportBatch,
  toAdminAdvertisementExportRow,
} from "./adminAdvertisementService.js";
import {
  getAdminAdvertisementExportDirectory,
  prepareAdminAdvertisementExportDirectory,
  removeAdminAdvertisementExportFile,
} from "./adminAdvertisementExportService.js";

const BATCH_SIZE = 500;
const POLL_INTERVAL_MS = 5000;
const RETENTION_CLEANUP_LIMIT = 100;
const STALE_JOB_MINUTES = 30;
let workerStarted = false;
let workerRunning = false;

const csvCell = (value) => {
  let text = value == null ? "" : String(value);
  if (/^\s*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};

const advertisementToCsvRow = (record) => {
  const ad = toAdminAdvertisementExportRow(record);
  return [
    ad.id,
    ad.title,
    ad.business,
    ad.username,
    ad.type,
    ad.itemName,
    ad.campaignObjective,
    ad.cta,
    ad.budgetType,
    ad.budget,
    ad.status,
    ad.adminStatusReason,
    ad.startDate?.toISOString(),
    ad.endDate?.toISOString(),
    ad.owner?.fullName,
    ad.owner?.email,
    ad.createdAt?.toISOString(),
  ]
    .map(csvCell)
    .join(",");
};

const waitForWrite = async (stream, row, streamError) => {
  if (!stream.write(`${row}\r\n`)) {
    await Promise.race([once(stream, "drain"), streamError]);
  }
};

const writeExport = async (job) => {
  const fileName = `advertisement-${job.id}.csv`;
  const filePath = path.join(getAdminAdvertisementExportDirectory(), fileName);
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
        "title",
        "businessName",
        "businessUserName",
        "type",
        "itemName",
        "campaignObjective",
        "cta",
        "budgetType",
        "budget",
        "status",
        "adminStatusReason",
        "startDate",
        "endDate",
        "ownerName",
        "ownerEmail",
        "createdAt",
      ]
        .map(csvCell)
        .join(","),
      streamError,
    );

    while (true) {
      const advertisements = await getAdminAdvertisementsExportBatch({
        filters: job.filters,
        after,
        limit: BATCH_SIZE,
      });
      for (const advertisement of advertisements) {
        await waitForWrite(stream, advertisementToCsvRow(advertisement), streamError);
      }

      await prisma.adminAdvertisementExportJob.update({
        where: { id: job.id },
        data: { heartbeatAt: new Date() },
      });
      if (advertisements.length < BATCH_SIZE) break;

      const lastAdvertisement = advertisements[advertisements.length - 1];
      after = {
        id: lastAdvertisement.id,
        createdAt: lastAdvertisement.createdAt.toISOString(),
      };
    }

    stream.end();
    await Promise.race([once(stream, "finish"), streamError]);
    return fileName;
  } catch (error) {
    stream.destroy();
    if (!stream.closed) await once(stream, "close");
    try {
      await removeAdminAdvertisementExportFile(fileName);
    } catch (cleanupError) {
      console.error("Failed to remove incomplete admin advertisement export:", cleanupError);
    }
    throw error;
  }
};

const processNextExport = async () => {
  const job = await prisma.adminAdvertisementExportJob.findFirst({
    where: { status: "QUEUED" },
    orderBy: { createdAt: "asc" },
  });
  if (!job) return;

  const claim = await prisma.adminAdvertisementExportJob.updateMany({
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
    await prepareAdminAdvertisementExportDirectory();
    fileName = await writeExport(job);
    await prisma.adminAdvertisementExportJob.update({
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
    console.error(`Admin advertisement export ${job.id} failed:`, error);
    if (fileName) {
      try {
        await removeAdminAdvertisementExportFile(fileName);
      } catch (cleanupError) {
        console.error(
          "Failed to remove completed file for failed advertisement export:",
          cleanupError,
        );
      }
    }
    await prisma.adminAdvertisementExportJob.update({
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
  const expiredJobs = await prisma.adminAdvertisementExportJob.findMany({
    where: {
      status: { in: ["COMPLETED", "FAILED"] },
      expiresAt: { lte: new Date() },
    },
    take: RETENTION_CLEANUP_LIMIT,
    select: { id: true, fileName: true },
  });
  for (const job of expiredJobs) {
    await removeAdminAdvertisementExportFile(job.fileName);
    await prisma.adminAdvertisementExportJob.deleteMany({ where: { id: job.id } });
  }
};

const requeueStaleExports = async () => {
  const staleBefore = new Date(Date.now() - STALE_JOB_MINUTES * 60 * 1000);
  const staleJobs = await prisma.adminAdvertisementExportJob.findMany({
    where: { status: "PROCESSING", heartbeatAt: { lte: staleBefore } },
    take: 20,
    select: { id: true },
  });
  for (const job of staleJobs) {
    await removeAdminAdvertisementExportFile(`advertisement-${job.id}.csv`);
    await prisma.adminAdvertisementExportJob.updateMany({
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
    console.error("Admin advertisement export worker failed:", error);
  } finally {
    workerRunning = false;
  }
};

export const startAdminAdvertisementExportWorker = () => {
  if (workerStarted) return;
  workerStarted = true;
  const timer = setInterval(runWorker, POLL_INTERVAL_MS);
  timer.unref();
  void runWorker();
};
