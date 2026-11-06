import prisma from "../config/database.js";

const ORDER_STATUSES = [
  "CREATED",
  "PENDING_PAYMENT",
  "CONFIRMED",
  "PROCESSING",
  "READY_FOR_DISPATCH",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
  "REFUNDED",
];

const toPercentChange = (current, previous) => {
  if (previous === 0) return current === 0 ? 0 : null;
  return ((current - previous) / previous) * 100;
};

const monthStart = (year, month) => new Date(Date.UTC(year, month, 1));

const getMonthlyTrend = (rows, startAt, monthCount) => {
  const valuesByMonth = new Map(
    rows.map((row) => [row.date.toISOString().slice(0, 7), Number(row.value)]),
  );

  return Array.from({ length: monthCount }, (_, index) => {
    const date = monthStart(startAt.getUTCFullYear(), startAt.getUTCMonth() + index);
    return {
      date: date.toISOString().slice(0, 7),
      label: date.toLocaleDateString("en-IN", {
        timeZone: "UTC",
        month: "short",
      }),
      value: valuesByMonth.get(date.toISOString().slice(0, 7)) || 0,
    };
  });
};

const getRecentActivity = async () => {
  const [users, businesses, orders, advertisements, adminEvents] = await Promise.all([
    prisma.user.findMany({
      where: { role: "USER" },
      select: { id: true, fullName: true, createdAt: true },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 5,
    }),
    prisma.business.findMany({
      where: { isDeleted: false },
      select: { id: true, businessName: true, createdAt: true },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 5,
    }),
    prisma.order.findMany({
      select: {
        id: true,
        orderNumber: true,
        status: true,
        createdAt: true,
        user: { select: { fullName: true } },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 5,
    }),
    prisma.advertisement.findMany({
      select: {
        id: true,
        title: true,
        createdAt: true,
        business: { select: { businessName: true } },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 5,
    }),
    prisma.adminAuditEvent.findMany({
      select: {
        id: true,
        actorName: true,
        action: true,
        description: true,
        createdAt: true,
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 5,
    }),
  ]);

  return [
    ...users.map((user) => ({
      id: `user-${user.id}`,
      type: "USER_REGISTERED",
      title: "New user registered",
      detail: `${user.fullName} created an account`,
      createdAt: user.createdAt,
    })),
    ...businesses.map((business) => ({
      id: `business-${business.id}`,
      type: "BUSINESS_CREATED",
      title: "New business created",
      detail: business.businessName,
      createdAt: business.createdAt,
    })),
    ...orders.map((order) => ({
      id: `order-${order.id}`,
      type: "ORDER_CREATED",
      title: "New order placed",
      detail: `${order.user.fullName} placed order #${order.orderNumber} (${order.status})`,
      createdAt: order.createdAt,
    })),
    ...advertisements.map((advertisement) => ({
      id: `advertisement-${advertisement.id}`,
      type: "ADVERTISEMENT_CREATED",
      title: "New advertisement created",
      detail: `${advertisement.title} · ${advertisement.business.businessName}`,
      createdAt: advertisement.createdAt,
    })),
    ...adminEvents.map((event) => ({
      id: `admin-${event.id}`,
      type: "ADMIN_ACTION",
      title: event.action,
      detail: `${event.actorName}: ${event.description}`,
      createdAt: event.createdAt,
    })),
  ]
    .sort((left, right) => right.createdAt - left.createdAt)
    .slice(0, 5);
};

export const getAdminDashboard = async (now = new Date()) => {
  const currentMonthStart = monthStart(now.getUTCFullYear(), now.getUTCMonth());
  const nextMonthStart = monthStart(now.getUTCFullYear(), now.getUTCMonth() + 1);
  const previousMonthStart = monthStart(now.getUTCFullYear(), now.getUTCMonth() - 1);
  const trendStart = monthStart(now.getUTCFullYear(), now.getUTCMonth() - 11);
  const monthlyUserWhere = (gte, lt) => ({
    role: "USER",
    createdAt: { gte, lt },
  });
  const monthlyBusinessWhere = (gte, lt) => ({
    isDeleted: false,
    createdAt: { gte, lt },
  });
  const monthlyOrderWhere = (gte, lt) => ({ createdAt: { gte, lt } });
  const eligibleRevenueWhere = (createdAt) => ({
    createdAt,
    paymentStatus: "PAID",
    status: { not: "CANCELLED" },
  });

  const [
    totalUsers,
    currentUsers,
    previousUsers,
    totalBusinesses,
    currentBusinesses,
    previousBusinesses,
    totalOrders,
    currentOrders,
    previousOrders,
    totalRevenue,
    currentRevenue,
    previousRevenue,
    orderStatusRows,
    userGrowthRows,
    recentOrders,
    recentActivity,
  ] = await Promise.all([
    prisma.user.count({ where: { role: "USER" } }),
    prisma.user.count({ where: monthlyUserWhere(currentMonthStart, nextMonthStart) }),
    prisma.user.count({ where: monthlyUserWhere(previousMonthStart, currentMonthStart) }),
    prisma.business.count({ where: { isDeleted: false } }),
    prisma.business.count({
      where: monthlyBusinessWhere(currentMonthStart, nextMonthStart),
    }),
    prisma.business.count({
      where: monthlyBusinessWhere(previousMonthStart, currentMonthStart),
    }),
    prisma.order.count(),
    prisma.order.count({ where: monthlyOrderWhere(currentMonthStart, nextMonthStart) }),
    prisma.order.count({ where: monthlyOrderWhere(previousMonthStart, currentMonthStart) }),
    prisma.order.aggregate({
      where: eligibleRevenueWhere({}),
      _sum: { totalAmount: true },
    }),
    prisma.order.aggregate({
      where: eligibleRevenueWhere({
        gte: currentMonthStart,
        lt: nextMonthStart,
      }),
      _sum: { totalAmount: true },
    }),
    prisma.order.aggregate({
      where: eligibleRevenueWhere({
        gte: previousMonthStart,
        lt: currentMonthStart,
      }),
      _sum: { totalAmount: true },
    }),
    prisma.order.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
    prisma.$queryRaw`
      SELECT date_trunc('month', "createdAt") AS "date",
             COUNT(*)::int AS "value"
      FROM "User"
      WHERE "role" = 'USER'
        AND "createdAt" >= ${trendStart}
        AND "createdAt" < ${nextMonthStart}
      GROUP BY 1
      ORDER BY 1
    `,
    prisma.order.findMany({
      select: {
        id: true,
        orderNumber: true,
        createdAt: true,
        totalAmount: true,
        status: true,
        user: { select: { fullName: true } },
        items: {
          select: { nameSnapshot: true },
          orderBy: { createdAt: "asc" },
          take: 3,
        },
        _count: { select: { items: true } },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 5,
    }),
    getRecentActivity(),
  ]);

  const statuses = Object.fromEntries(ORDER_STATUSES.map((status) => [status, 0]));
  for (const row of orderStatusRows) statuses[row.status] = row._count._all;

  const revenueTotal = Number(totalRevenue._sum.totalAmount || 0);
  const revenueThisMonth = Number(currentRevenue._sum.totalAmount || 0);
  const revenuePreviousMonth = Number(previousRevenue._sum.totalAmount || 0);
  const trend = getMonthlyTrend(userGrowthRows, trendStart, 12);

  return {
    generatedAt: now.toISOString(),
    monthLabel: currentMonthStart.toLocaleDateString("en-IN", {
      timeZone: "UTC",
      month: "long",
      year: "numeric",
    }),
    stats: {
      users: {
        total: totalUsers,
        currentMonth: currentUsers,
        previousMonth: previousUsers,
        change: toPercentChange(currentUsers, previousUsers),
      },
      businesses: {
        total: totalBusinesses,
        currentMonth: currentBusinesses,
        previousMonth: previousBusinesses,
        change: toPercentChange(currentBusinesses, previousBusinesses),
      },
      orders: {
        total: totalOrders,
        currentMonth: currentOrders,
        previousMonth: previousOrders,
        change: toPercentChange(currentOrders, previousOrders),
      },
      revenue: {
        total: revenueTotal,
        currentMonth: revenueThisMonth,
        previousMonth: revenuePreviousMonth,
        change: toPercentChange(revenueThisMonth, revenuePreviousMonth),
      },
    },
    userGrowth: trend,
    orders: {
      total: totalOrders,
      statuses,
    },
    recentOrders: recentOrders.map((order) => ({
      id: order.orderNumber,
      orderId: order.id,
      customer: order.user.fullName,
      date: order.createdAt,
      total: Number(order.totalAmount),
      status: order.status,
      product: [
        ...order.items.map((item) => item.nameSnapshot),
        ...(order._count.items > order.items.length
          ? [`+${order._count.items - order.items.length} more`]
          : []),
      ].join(", "),
    })),
    recentActivity,
    availability: {
      revenueIncludesOnlyPaidNonCancelledOrders: true,
      paymentMethodTrackingAvailable: false,
      advertisementEngagementTrackingAvailable: false,
    },
  };
};
