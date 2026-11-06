import prisma from "../config/database.js";
import emailService from "./emailService.js";

const POLL_INTERVAL_MS = 5000;
const NOTIFICATIONS_PER_BATCH = 10;
const MAX_ATTEMPTS = 8;
const STALE_PROCESSING_MINUTES = 15;
let workerStarted = false;
let workerRunning = false;

const requeueStaleNotifications = async () => {
  const staleBefore = new Date(Date.now() - STALE_PROCESSING_MINUTES * 60 * 1000);
  await prisma.adminActivityEmailNotification.updateMany({
    where: {
      status: "PROCESSING",
      nextAttemptAt: { lte: staleBefore },
    },
    data: {
      status: "PENDING",
      nextAttemptAt: new Date(),
    },
  });
};

const processNotification = async (notification) => {
  const now = new Date();
  const claim = await prisma.adminActivityEmailNotification.updateMany({
    where: {
      id: notification.id,
      status: "PENDING",
      nextAttemptAt: { lte: now },
    },
    data: {
      status: "PROCESSING",
      attempts: { increment: 1 },
      nextAttemptAt: new Date(Date.now() + STALE_PROCESSING_MINUTES * 60 * 1000),
    },
  });
  if (!claim.count) return;

  const attempt = notification.attempts + 1;
  try {
    await emailService.sendHtmlEmail({
      to: notification.recipientEmail,
      subject: notification.subject,
      heading: notification.heading,
      name: notification.recipientName,
      body: notification.body,
    });
    await prisma.adminActivityEmailNotification.update({
      where: { id: notification.id },
      data: {
        status: "SENT",
        sentAt: new Date(),
        lastError: null,
      },
    });
  } catch (error) {
    const retryDelayMs = Math.min(60 * 60 * 1000, 60 * 1000 * (2 ** (attempt - 1)));
    await prisma.adminActivityEmailNotification.update({
      where: { id: notification.id },
      data: {
        status: attempt >= MAX_ATTEMPTS ? "FAILED" : "PENDING",
        nextAttemptAt: new Date(Date.now() + retryDelayMs),
        lastError: String(error?.message || error).slice(0, 2000),
      },
    });
    console.error(
      `Admin activity email ${notification.id} failed on attempt ${attempt}:`,
      error,
    );
  }
};

const processNextNotifications = async () => {
  const notifications = await prisma.adminActivityEmailNotification.findMany({
    where: { status: "PENDING", nextAttemptAt: { lte: new Date() } },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    take: NOTIFICATIONS_PER_BATCH,
  });
  await Promise.all(
    notifications.map(async (notification) => {
      try {
        await processNotification(notification);
      } catch (error) {
        console.error(
          `Unable to process admin activity email ${notification.id}:`,
          error,
        );
      }
    }),
  );
};

const runWorker = async () => {
  if (workerRunning) return;
  workerRunning = true;
  try {
    await requeueStaleNotifications();
    await processNextNotifications();
  } catch (error) {
    console.error("Admin activity email worker failed:", error);
  } finally {
    workerRunning = false;
  }
};

export const startAdminActivityEmailWorker = () => {
  if (workerStarted) return;
  workerStarted = true;
  const timer = setInterval(runWorker, POLL_INTERVAL_MS);
  timer.unref();
  void runWorker();
};
