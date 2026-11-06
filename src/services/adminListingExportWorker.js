import { createWriteStream } from "node:fs";
import { once } from "node:events";
import path from "node:path";
import prisma from "../config/database.js";
import { getAdminListingsExportBatch } from "./adminListingService.js";
import {
  getAdminListingExportDirectory,
  prepareAdminListingExportDirectory,
  removeAdminListingExportFile,
} from "./adminListingExportService.js";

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

const listingToCsvRow = (listing) =>
  [
    listing.id,
    listing.name,
    listing.type,
    listing.business,
    listing.username,
    listing.category,
    listing.price,
    listing.originalPrice,
    listing.offerPrice,
    listing.status,
    listing.adminStatusReason,
    listing.description,
    listing.owner?.fullName,
    listing.owner?.email,
    listing.createdAt?.toISOString(),
  ]
    .map(csvCell)
    .join(",");

const waitForWrite = async (stream, row, streamError) => {
  if (!stream.write(`${row}\r\n`)) {
    await Promise.race([once(stream, "drain"), streamError]);
  }
};

const writeExport = async (job) => {
  const fileName = `listing-${job.id}.csv`;
  const filePath = path.join(getAdminListingExportDirectory(), fileName);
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
        "name",
        "type",
        "businessName",
        "businessUserName",
        "category",
        "price",
        "originalPrice",
        "offerPrice",
        "status",
        "adminStatusReason",
        "description",
        "ownerName",
        "ownerEmail",
        "createdAt",
      ]
        .map(csvCell)
        .join(","),
      streamError,
    );

    while (true) {
      const listings = await getAdminListingsExportBatch({
        filters: job.filters,
        after,
        limit: BATCH_SIZE,
      });

      for (const listing of listings) {
        await waitForWrite(stream, listingToCsvRow(listing), streamError);
      }

      await prisma.adminListingExportJob.update({
        where: { id: job.id },
        data: { heartbeatAt: new Date() },
      });

      if (listings.length < BATCH_SIZE) break;
      const lastListing = listings[listings.length - 1];
      after = {
        id: lastListing.id,
        type: lastListing.type,
        createdAt: lastListing.createdAt,
      };
    }

    stream.end();
    await Promise.race([once(stream, "finish"), streamError]);
    return fileName;
  } catch (error) {
    stream.destroy();
    if (!stream.closed) await once(stream, "close");
    try {
      await removeAdminListingExportFile(fileName);
    } catch (cleanupError) {
      console.error("Failed to remove incomplete admin listing export:", cleanupError);
    }
    throw error;
  }
};

const processNextExport = async () => {
  const job = await prisma.adminListingExportJob.findFirst({
    where: { status: "QUEUED" },
    orderBy: { createdAt: "asc" },
  });
  if (!job) return;

  const claim = await prisma.adminListingExportJob.updateMany({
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
    await prepareAdminListingExportDirectory();
    fileName = await writeExport(job);
    await prisma.adminListingExportJob.update({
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
    console.error(`Admin listing export ${job.id} failed:`, error);
    if (fileName) {
      try {
        await removeAdminListingExportFile(fileName);
      } catch (cleanupError) {
        console.error("Failed to remove completed file for failed listing export:", cleanupError);
      }
    }
    await prisma.adminListingExportJob.update({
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
  const expiredJobs = await prisma.adminListingExportJob.findMany({
    where: {
      status: { in: ["COMPLETED", "FAILED"] },
      expiresAt: { lte: new Date() },
    },
    take: RETENTION_CLEANUP_LIMIT,
    select: { id: true, fileName: true },
  });

  for (const job of expiredJobs) {
    await removeAdminListingExportFile(job.fileName);
    await prisma.adminListingExportJob.deleteMany({ where: { id: job.id } });
  }
};

const requeueStaleExports = async () => {
  const staleBefore = new Date(Date.now() - STALE_JOB_MINUTES * 60 * 1000);
  const staleJobs = await prisma.adminListingExportJob.findMany({
    where: {
      status: "PROCESSING",
      heartbeatAt: { lte: staleBefore },
    },
    take: 20,
    select: { id: true },
  });

  for (const job of staleJobs) {
    await removeAdminListingExportFile(`listing-${job.id}.csv`);
    await prisma.adminListingExportJob.updateMany({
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
    console.error("Admin listing export worker failed:", error);
  } finally {
    workerRunning = false;
  }
};

export const startAdminListingExportWorker = () => {
  if (workerStarted) return;
  workerStarted = true;
  const timer = setInterval(runWorker, POLL_INTERVAL_MS);
  timer.unref();
  void runWorker();
};
