import prisma from "../config/database.js";

const ORDER_SELECT = {
  id: true,
  orderNumber: true,
  createdAt: true,
  totalAmount: true,
  status: true,
  paymentStatus: true,
  user: { select: { fullName: true } },
  items: {
    select: { nameSnapshot: true, quantity: true },
    orderBy: { createdAt: "asc" },
  },
};

const toReportOrder = (order) => ({
  id: order.orderNumber,
  orderId: order.id,
  date: order.createdAt,
  customer: order.user.fullName,
  total: Number(order.totalAmount),
  status: order.status,
  payment: order.paymentStatus,
  items: order.items.map((item) => ({
    name: item.nameSnapshot,
    qty: item.quantity,
  })),
});

const toCountMap = (rows, field = "status") =>
  Object.fromEntries(rows.map((row) => [row[field], row._count._all]));

const toPercentChange = (current, previous) =>
  previous ? ((current - previous) / previous) * 100 : null;

const aggregatePaidRevenue = (aggregate) =>
  Number(aggregate._sum.totalAmount || 0);

const getMetrics = async ({ startAt, endAt }) => {
  const createdAt = { gte: startAt, lt: endAt };
  const eligiblePaidWhere = {
    createdAt,
    paymentStatus: "PAID",
    status: { not: "CANCELLED" },
  };
  const [orders, users, paidOrders, paidRevenue] = await Promise.all([
    prisma.order.count({ where: { createdAt } }),
    prisma.user.count({
      where: { role: "USER", createdAt },
    }),
    prisma.order.count({ where: eligiblePaidWhere }),
    prisma.order.aggregate({
      where: eligiblePaidWhere,
      _sum: { totalAmount: true },
    }),
  ]);
  return {
    revenue: aggregatePaidRevenue(paidRevenue),
    orders,
    users,
    paidOrders,
  };
};

export const getAdminReport = async ({ startDate, endDate }) => {
  const startAt = new Date(`${startDate}T00:00:00.000Z`);
  const endAt = new Date(`${endDate}T00:00:00.000Z`);
  endAt.setUTCDate(endAt.getUTCDate() + 1);
  const days = Math.round((endAt - startAt) / 86400000);
  const previousStartAt = new Date(startAt.getTime() - days * 86400000);
  const currentWhere = { createdAt: { gte: startAt, lt: endAt } };
  const previousMetricsPromise = getMetrics({
    startAt: previousStartAt,
    endAt: startAt,
  });

  const [metrics, previousMetrics, orderStatuses, paymentStatuses, customers, recentOrders, revenueRows, orderTrendRows, customerTrendRows, productRows] =
    await Promise.all([
      getMetrics({ startAt, endAt }),
      previousMetricsPromise,
      prisma.order.groupBy({
        by: ["status"],
        where: currentWhere,
        _count: { _all: true },
      }),
      prisma.order.groupBy({
        by: ["paymentStatus"],
        where: currentWhere,
        _count: { _all: true },
      }),
      prisma.user.findMany({
        where: { role: "USER", createdAt: currentWhere.createdAt },
        select: { fullName: true, createdAt: true },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 6,
      }),
      prisma.order.findMany({
        where: currentWhere,
        select: ORDER_SELECT,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 5,
      }),
      prisma.$queryRaw`
        SELECT date_trunc(${days <= 14 ? "day" : "month"}, "createdAt") AS "date",
               COALESCE(SUM("totalAmount"), 0) AS "revenue"
        FROM "Order"
        WHERE "createdAt" >= ${startAt}
          AND "createdAt" < ${endAt}
          AND "paymentStatus" = 'PAID'
          AND "status" <> 'CANCELLED'
        GROUP BY 1
        ORDER BY 1
      `,
      prisma.$queryRaw`
        SELECT date_trunc(${days <= 14 ? "day" : "month"}, "createdAt") AS "date",
               COUNT(*)::int AS "orders"
        FROM "Order"
        WHERE "createdAt" >= ${startAt}
          AND "createdAt" < ${endAt}
        GROUP BY 1
        ORDER BY 1
      `,
      prisma.$queryRaw`
        SELECT date_trunc(${days <= 14 ? "day" : "month"}, "createdAt") AS "date",
               COUNT(*)::int AS "customers"
        FROM "User"
        WHERE "createdAt" >= ${startAt}
          AND "createdAt" < ${endAt}
          AND "role" = 'USER'
        GROUP BY 1
        ORDER BY 1
      `,
      prisma.$queryRaw`
        SELECT item."nameSnapshot" AS "name",
               COALESCE(SUM(item."quantity"), 0)::int AS "units",
               COALESCE(
                 SUM(
                   CASE
                     WHEN order_record."paymentStatus" = 'PAID'
                       AND order_record."status" <> 'CANCELLED'
                     THEN item."unitPrice" * item."quantity"
                     ELSE 0
                   END
                 ),
                 0
               ) AS "revenue"
        FROM "OrderItem" AS item
        INNER JOIN "Order" AS order_record ON order_record."id" = item."orderId"
        WHERE order_record."createdAt" >= ${startAt}
          AND order_record."createdAt" < ${endAt}
        GROUP BY item."nameSnapshot"
        ORDER BY "units" DESC, "name" ASC
        LIMIT 10
      `,
    ]);

  const makeTrend = (rows, field) => {
    const datePartLength = days <= 14 ? 10 : 7;
    const valuesByBucket = new Map(
      rows.map((row) => [
        row.date.toISOString().slice(0, datePartLength),
        Number(row[field]),
      ]),
    );
    const trend = [];
    if (days <= 14) {
      for (let day = new Date(startAt); day < endAt; day.setUTCDate(day.getUTCDate() + 1)) {
        const key = day.toISOString().slice(0, 10);
        trend.push({
          date: key,
          label: day.toLocaleDateString("en-IN", {
            timeZone: "UTC",
            day: "2-digit",
            month: "short",
          }),
          value: valuesByBucket.get(key) || 0,
        });
      }
    } else {
      const month = new Date(
        Date.UTC(startAt.getUTCFullYear(), startAt.getUTCMonth(), 1),
      );
      const finalReportDay = new Date(endAt.getTime() - 1);
      const finalMonth = new Date(
        Date.UTC(finalReportDay.getUTCFullYear(), finalReportDay.getUTCMonth(), 1),
      );
      while (month <= finalMonth) {
        const key = month.toISOString().slice(0, 7);
        trend.push({
          date: key,
          label: month.toLocaleDateString("en-IN", {
            timeZone: "UTC",
            month: "short",
          }),
          value: valuesByBucket.get(key) || 0,
        });
        month.setUTCMonth(month.getUTCMonth() + 1);
      }
    }
    return trend;
  };
  const revenueTrend = makeTrend(revenueRows, "revenue");

  return {
    range: {
      startDate,
      endDate,
      previousStartDate: previousStartAt.toISOString().slice(0, 10),
      previousEndDate: new Date(startAt.getTime() - 86400000).toISOString().slice(0, 10),
    },
    metrics: {
      ...metrics,
      averageOrder: metrics.paidOrders
        ? Math.round(metrics.revenue / metrics.paidOrders)
        : 0,
      previousRevenue: previousMetrics.revenue,
      revenueChange: toPercentChange(metrics.revenue, previousMetrics.revenue),
      ordersChange: toPercentChange(metrics.orders, previousMetrics.orders),
      usersChange: toPercentChange(metrics.users, previousMetrics.users),
    },
    revenueTrend,
    orderTrend: makeTrend(orderTrendRows, "orders"),
    customerTrend: makeTrend(customerTrendRows, "customers"),
    orderStatuses: toCountMap(orderStatuses),
    paymentStatuses: toCountMap(paymentStatuses, "paymentStatus"),
    topProducts: productRows.map((row) => ({
      name: row.name,
      units: Number(row.units),
      revenue: Number(row.revenue),
    })),
    newCustomers: customers.map((customer) => ({
      name: customer.fullName,
      date: customer.createdAt,
    })),
    recentOrders: recentOrders.map(toReportOrder),
    availability: {
      paymentMethodTrackingAvailable: false,
      advertisementEngagementTrackingAvailable: false,
      businessRevenueTrackingAvailable: false,
    },
  };
};

export const listAdminReportOrders = async ({
  startDate,
  endDate,
  page,
  limit,
}) => {
  const startAt = new Date(`${startDate}T00:00:00.000Z`);
  const endAt = new Date(`${endDate}T00:00:00.000Z`);
  endAt.setUTCDate(endAt.getUTCDate() + 1);
  const where = { createdAt: { gte: startAt, lt: endAt } };
  const [orders, total] = await prisma.$transaction([
    prisma.order.findMany({
      where,
      select: ORDER_SELECT,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.order.count({ where }),
  ]);
  return {
    orders: orders.map(toReportOrder),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};

const csvCell = (value) => {
  let text = value == null ? "" : String(value);
  if (/^\s*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};

export const ADMIN_REPORT_CSV_HEADERS = [
  "Order ID",
  "Date",
  "Customer",
  "Total INR",
  "Order Status",
  "Payment Status",
  "Items",
]
  .map(csvCell)
  .join(",");

export async function* streamAdminReportCsv({ startDate, endDate }) {
  const startAt = new Date(`${startDate}T00:00:00.000Z`);
  const endAt = new Date(`${endDate}T00:00:00.000Z`);
  endAt.setUTCDate(endAt.getUTCDate() + 1);
  const where = { createdAt: { gte: startAt, lt: endAt } };
  const batchSize = 500;
  let skip = 0;

  while (true) {
    const orders = await prisma.order.findMany({
      where,
      select: ORDER_SELECT,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip,
      take: batchSize,
    });
    if (!orders.length) return;
    for (const order of orders) {
      const reportOrder = toReportOrder(order);
      yield [
        reportOrder.id,
        reportOrder.date.toISOString(),
        reportOrder.customer,
        reportOrder.total,
        reportOrder.status,
        reportOrder.payment,
        reportOrder.items.map((item) => `${item.name} x${item.qty}`).join("; "),
      ]
        .map(csvCell)
        .join(",");
    }
    if (orders.length < batchSize) return;
    skip += batchSize;
  }
}
