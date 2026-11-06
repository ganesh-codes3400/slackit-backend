import { createWriteStream } from 'node:fs';
import { once } from 'node:events';
import path from 'node:path';
import prisma from '../config/database.js';
import userModel from '../models/usermodal.js';
import {
  getAdminUserExportDirectory,
  prepareAdminUserExportDirectory,
  removeAdminUserExportFile,
} from './adminUserExportService.js';

const BATCH_SIZE = 500;
const POLL_INTERVAL_MS = 5000;
const RETENTION_CLEANUP_LIMIT = 100;
const STALE_JOB_MINUTES = 30;
let workerStarted = false;
let workerRunning = false;

const csvCell = (value) => {
  let text = value == null ? '' : String(value);
  if (/^\s*[=+\-@]/.test(text)) {
    text = `'${text}`;
  }
  return `"${text.replace(/"/g, '""')}"`;
};

const userToCsvRow = (user) => [
  user.id,
  user.fullName,
  user.userName,
  user.email,
  user.mobileNumber,
  user.role,
  user.adminBlocked ? 'BLOCKED' : user.isActive ? 'ACTIVE' : 'INACTIVE',
  user.isVerified,
  user.hasBusiness,
  user.city,
  user.state,
  user.country,
  user.createdAt?.toISOString(),
  user.lastLoginAt?.toISOString(),
]
  .map(csvCell)
  .join(',');

const waitForWrite = async (stream, row, streamError) => {
  if (!stream.write(`${row}\r\n`)) {
    await Promise.race([once(stream, 'drain'), streamError]);
  }
};

const writeExport = async (job) => {
  const fileName = `${job.id}.csv`;
  const filePath = path.join(getAdminUserExportDirectory(), fileName);
  const stream = createWriteStream(filePath, { flags: 'wx', encoding: 'utf8' });
  let after = null;
  const streamError = new Promise((resolve, reject) => {
    stream.once('error', reject);
  });
  streamError.catch(() => {});

  try {
    await waitForWrite(
      stream,
      [
        'id',
        'fullName',
        'userName',
        'email',
        'mobileNumber',
        'role',
        'status',
        'isVerified',
        'hasBusiness',
        'city',
        'state',
        'country',
        'createdAt',
        'lastLoginAt',
      ]
        .map(csvCell)
        .join(','),
      streamError,
    );

    while (true) {
      const users = await userModel.getAdminUsersExportBatch({
        filters: job.filters,
        after,
        limit: BATCH_SIZE,
      });

      for (const user of users) {
        await waitForWrite(stream, userToCsvRow(user), streamError);
      }

      await prisma.adminUserExportJob.update({
        where: { id: job.id },
        data: { heartbeatAt: new Date() },
      });

      if (users.length < BATCH_SIZE) break;
      const lastUser = users[users.length - 1];
      after = { id: lastUser.id, createdAt: lastUser.createdAt };
    }

    stream.end();
    await Promise.race([once(stream, 'finish'), streamError]);
    return fileName;
  } catch (error) {
    stream.destroy();
    if (!stream.closed) {
      await once(stream, 'close');
    }
    try {
      await removeAdminUserExportFile(fileName);
    } catch (cleanupError) {
      console.error('Failed to remove incomplete admin user export:', cleanupError);
    }
    throw error;
  }
};

const processNextExport = async () => {
  const job = await prisma.adminUserExportJob.findFirst({
    where: { status: 'QUEUED' },
    orderBy: { createdAt: 'asc' },
  });
  if (!job) return;

  const claim = await prisma.adminUserExportJob.updateMany({
    where: { id: job.id, status: 'QUEUED' },
    data: {
      status: 'PROCESSING',
      startedAt: new Date(),
      heartbeatAt: new Date(),
      errorMessage: null,
    },
  });
  if (!claim.count) return;

  let fileName;
  try {
    await prepareAdminUserExportDirectory();
    fileName = await writeExport(job);
    await prisma.adminUserExportJob.update({
      where: { id: job.id },
      data: {
        status: 'COMPLETED',
        fileName,
        expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
        completedAt: new Date(),
        heartbeatAt: null,
      },
    });
  } catch (error) {
    console.error(`Admin user export ${job.id} failed:`, error);
    if (fileName) {
      try {
        await removeAdminUserExportFile(fileName);
      } catch (cleanupError) {
        console.error('Failed to remove completed file for failed admin export:', cleanupError);
      }
    }
    await prisma.adminUserExportJob.update({
      where: { id: job.id },
      data: {
        status: 'FAILED',
        errorMessage: 'The export could not be generated. Please try again.',
        completedAt: new Date(),
        expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
        heartbeatAt: null,
      },
    });
  }
};

const removeExpiredExports = async () => {
  const expiredJobs = await prisma.adminUserExportJob.findMany({
    where: {
      status: { in: ['COMPLETED', 'FAILED'] },
      expiresAt: { lte: new Date() },
    },
    take: RETENTION_CLEANUP_LIMIT,
    select: { id: true, fileName: true },
  });

  for (const job of expiredJobs) {
    await removeAdminUserExportFile(job.fileName);
    await prisma.adminUserExportJob.deleteMany({ where: { id: job.id } });
  }
};

const requeueStaleExports = async () => {
  const staleBefore = new Date(Date.now() - STALE_JOB_MINUTES * 60 * 1000);
  const staleJobs = await prisma.adminUserExportJob.findMany({
    where: {
      status: 'PROCESSING',
      heartbeatAt: { lte: staleBefore },
    },
    take: 20,
    select: { id: true },
  });

  for (const job of staleJobs) {
    await removeAdminUserExportFile(`${job.id}.csv`);
    await prisma.adminUserExportJob.updateMany({
      where: {
        id: job.id,
        status: 'PROCESSING',
        heartbeatAt: { lte: staleBefore },
      },
      data: {
        status: 'QUEUED',
        startedAt: null,
        heartbeatAt: null,
      },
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
    console.error('Admin user export worker failed:', error);
  } finally {
    workerRunning = false;
  }
};

export const startAdminUserExportWorker = () => {
  if (workerStarted) return;
  workerStarted = true;
  const timer = setInterval(runWorker, POLL_INTERVAL_MS);
  timer.unref();
  void runWorker();
};
