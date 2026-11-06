import prisma from "../config/database.js";
import { once } from "node:events";

const EVENT_SELECT = {
  id: true,
  actorId: true,
  actorName: true,
  actorEmail: true,
  actorRole: true,
  category: true,
  action: true,
  severity: true,
  targetType: true,
  targetId: true,
  description: true,
  ipAddress: true,
  userAgent: true,
  metadata: true,
  createdAt: true,
};

const escapeCsv = (value) => {
  const text = String(value ?? "");
  const safe = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
};

const toAuditEvent = (event) => ({
  id: event.id,
  actorId: event.actorId,
  actor: event.actorName,
  email: event.actorEmail,
  role: event.actorRole,
  category: event.category,
  action: event.action,
  severity: event.severity,
  targetType: event.targetType,
  target: event.targetId || "—",
  description: event.description,
  ip: event.ipAddress || "—",
  userAgent: event.userAgent || "—",
  metadata: event.metadata,
  date: event.createdAt.toISOString(),
});

export const recordAdminAuditEvent = async ({
  actorId,
  category,
  action,
  severity = "Info",
  targetType,
  targetId = null,
  description,
  ipAddress = null,
  userAgent = null,
  metadata = {},
  emailNotifications = [],
}) => {
  return prisma.$transaction(async (transaction) => {
    const actor = await transaction.user.findUnique({
      where: { id: actorId },
      select: { id: true, fullName: true, email: true, role: true },
    });
    if (!actor || !["ADMIN", "SUPER_ADMIN"].includes(actor.role)) {
      throw new Error("Cannot record an admin audit event without an administrator actor.");
    }

    const event = await transaction.adminAuditEvent.create({
      data: {
        actorId: actor.id,
        actorName: actor.fullName,
        actorEmail: actor.email,
        actorRole: actor.role,
        category,
        action,
        severity,
        targetType,
        targetId,
        description,
        ipAddress,
        userAgent,
        metadata,
      },
    });

    if (emailNotifications.length) {
      await transaction.adminActivityEmailNotification.createMany({
        data: emailNotifications.map((notification) => ({
          auditEventId: event.id,
          ...notification,
        })),
      });
    }
    return event;
  });
};

const makeWhere = ({ search, category, action, severity, actorId, from, to }) => {
  const where = {};
  if (category) where.category = category;
  if (action) where.action = action;
  if (severity) where.severity = severity;
  if (actorId) where.actorId = actorId;
  if (from || to) {
    where.createdAt = {
      ...(from ? { gte: new Date(`${from}T00:00:00.000Z`) } : {}),
      ...(to
        ? { lt: new Date(new Date(`${to}T00:00:00.000Z`).getTime() + 86400000) }
        : {}),
    };
  }
  if (search) {
    where.OR = [
      { id: { contains: search, mode: "insensitive" } },
      { actorName: { contains: search, mode: "insensitive" } },
      { actorEmail: { contains: search, mode: "insensitive" } },
      { action: { contains: search, mode: "insensitive" } },
      { category: { contains: search, mode: "insensitive" } },
      { targetType: { contains: search, mode: "insensitive" } },
      { targetId: { contains: search, mode: "insensitive" } },
      { description: { contains: search, mode: "insensitive" } },
    ];
  }
  return where;
};

export const listAdminAuditEvents = async ({
  search = "",
  category,
  action,
  severity,
  actorId,
  from,
  to,
  page = 1,
  limit = 8,
}) => {
  const where = makeWhere({ search, category, action, severity, actorId, from, to });
  const [events, total, severityCounts, matchingActors, categories, actions, actors] =
    await Promise.all([
      prisma.adminAuditEvent.findMany({
        where,
        select: EVENT_SELECT,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.adminAuditEvent.count({ where }),
      prisma.adminAuditEvent.groupBy({
        by: ["severity"],
        where,
        _count: { _all: true },
      }),
      prisma.adminAuditEvent.findMany({
        where: { ...where, actorId: { not: null } },
        distinct: ["actorId"],
        select: { actorId: true },
      }),
      prisma.adminAuditEvent.findMany({
        distinct: ["category"],
        select: { category: true },
        orderBy: { category: "asc" },
      }),
      prisma.adminAuditEvent.findMany({
        distinct: ["action"],
        select: { action: true },
        orderBy: { action: "asc" },
      }),
      prisma.adminAuditEvent.findMany({
        distinct: ["actorId"],
        where: { actorId: { not: null } },
        select: { actorId: true, actorName: true },
        orderBy: { actorName: "asc" },
      }),
    ]);

  const bySeverity = Object.fromEntries(
    severityCounts.map(({ severity: name, _count }) => [name, _count._all]),
  );
  return {
    events: events.map(toAuditEvent),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
    stats: {
      total,
      warnings: bySeverity.Warning || 0,
      critical: bySeverity.Critical || 0,
      actors: matchingActors.length,
    },
    filters: {
      categories: categories.map(({ category: name }) => name),
      actions: actions.map(({ action: name }) => name),
      actors: actors.map(({ actorId: id, actorName: name }) => ({ id, name })),
    },
  };
};

export const getAdminAuditEvent = async (id) => {
  const event = await prisma.adminAuditEvent.findUnique({
    where: { id },
    select: EVENT_SELECT,
  });
  return event ? toAuditEvent(event) : null;
};

export const streamAdminAuditCsv = async (filters, writable) => {
  const headers = [
    "Event ID",
    "Timestamp",
    "Actor",
    "Actor Email",
    "Role",
    "Action",
    "Category",
    "Target Type",
    "Target",
    "Severity",
    "IP Address",
    "Description",
    "Metadata",
  ];
  const writeLine = async (line) => {
    if (!writable.write(`${line}\r\n`)) await once(writable, "drain");
  };
  await writeLine(headers.map(escapeCsv).join(","));

  let cursor;
  while (true) {
    const events = await prisma.adminAuditEvent.findMany({
      where: makeWhere(filters),
      select: EVENT_SELECT,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 500,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    if (!events.length) break;
    for (const event of events) {
      await writeLine(
        [
          event.id,
          event.createdAt.toISOString(),
          event.actorName,
          event.actorEmail,
          event.actorRole,
          event.action,
          event.category,
          event.targetType,
          event.targetId,
          event.severity,
          event.ipAddress,
          event.description,
          JSON.stringify(event.metadata),
        ]
          .map(escapeCsv)
          .join(","),
      );
    }
    if (events.length < 500) break;
    cursor = events[events.length - 1].id;
  }
  writable.end();
};
