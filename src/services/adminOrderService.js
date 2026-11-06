import prisma from "../config/database.js";

const ORDER_STATUSES = [
  "CREATED",
  "PENDING_PAYMENT",
  "PAYMENT_FAILED",
  "CONFIRMED",
  "PROCESSING",
  "READY_FOR_DISPATCH",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
  "REFUNDED",
];
const PAYMENT_STATUSES = [
  "NOT_REQUIRED",
  "PENDING",
  "AUTHORIZED",
  "PAID",
  "FAILED",
  "REFUNDED",
];
const FULFILLMENT_STATUSES = new Set([
  "PROCESSING",
  "READY_FOR_DISPATCH",
  "SHIPPED",
  "DELIVERED",
]);
const TRANSITIONS = {
  CREATED: ["CONFIRMED", "CANCELLED"],
  PENDING_PAYMENT: ["CONFIRMED", "CANCELLED"],
  PAYMENT_FAILED: [],
  CONFIRMED: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["READY_FOR_DISPATCH", "CANCELLED"],
  READY_FOR_DISPATCH: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
  REFUNDED: [],
};
const EXPORT_BATCH_SIZE = 500;

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const addressSelect = {
  id: true,
  fullName: true,
  phone: true,
  addressLine1: true,
  addressLine2: true,
  city: true,
  state: true,
  country: true,
  pincode: true,
};

const ORDER_SELECT = {
  id: true,
  orderNumber: true,
  userId: true,
  contactEmail: true,
  contactPhone: true,
  subtotal: true,
  taxAmount: true,
  shippingAmount: true,
  totalAmount: true,
  currency: true,
  status: true,
  paymentStatus: true,
  paymentMethod: true,
  paymentProvider: true,
  paymentReference: true,
  paymentFailureReason: true,
  adminStatusReason: true,
  adminStatusUpdatedAt: true,
  adminStatusUpdatedBy: {
    select: { id: true, fullName: true, userName: true },
  },
  courierName: true,
  trackingNumber: true,
  estimatedDeliveryDate: true,
  actualDeliveredAt: true,
  createdAt: true,
  updatedAt: true,
  user: {
    select: { id: true, fullName: true, userName: true, email: true, mobileNumber: true },
  },
  shippingAddress: { select: addressSelect },
  billingAddress: { select: addressSelect },
  items: {
    select: {
      id: true,
      nameSnapshot: true,
      material: true,
      quantity: true,
      unitPrice: true,
      status: true,
      designSnapshot: true,
    },
    orderBy: { createdAt: "asc" },
  },
  timelineEvents: {
    include: {
      actorUser: { select: { fullName: true } },
    },
    orderBy: { createdAt: "asc" },
  },
};

const buildOrderWhere = (
  { search = "", status = "ALL", paymentStatus = "ALL", period = "ALL", from, to } = {},
  now = new Date(),
) => {
  const conditions = [];
  if (status !== "ALL") conditions.push({ status });
  if (paymentStatus !== "ALL") conditions.push({ paymentStatus });
  if (search) {
    conditions.push({
      OR: [
        { id: { contains: search, mode: "insensitive" } },
        { orderNumber: { contains: search, mode: "insensitive" } },
        { contactEmail: { contains: search, mode: "insensitive" } },
        { contactPhone: { contains: search, mode: "insensitive" } },
        { user: { is: { fullName: { contains: search, mode: "insensitive" } } } },
        { user: { is: { userName: { contains: search, mode: "insensitive" } } } },
        { user: { is: { email: { contains: search, mode: "insensitive" } } } },
      ],
    });
  }

  const createdAt = {};
  const periodStart =
    period === "7D"
      ? new Date(now.getTime() - 7 * 86400000)
      : period === "30D"
        ? new Date(now.getTime() - 30 * 86400000)
        : null;
  if (periodStart || from) {
    createdAt.gte =
      periodStart && from
        ? new Date(Math.max(periodStart.getTime(), new Date(from).getTime()))
        : periodStart || new Date(from);
  }
  if (to) createdAt.lte = new Date(to);
  if (Object.keys(createdAt).length) conditions.push({ createdAt });

  return conditions.length ? { AND: conditions } : {};
};

const toAddress = (address) =>
  address
    ? {
        id: address.id,
        name: address.fullName,
        phone: address.phone,
        address: address.addressLine1,
        addressLine2: address.addressLine2,
        city: address.city,
        state: address.state,
        pincode: address.pincode,
        country: address.country,
      }
    : null;

const toAdminOrder = (order) => ({
  id: order.id,
  orderNumber: order.orderNumber,
  customer: order.user.fullName,
  username: order.user.userName,
  email: order.contactEmail || order.user.email,
  phone: order.contactPhone || order.shippingAddress?.phone || order.user.mobileNumber,
  date: order.createdAt,
  subtotal: Number(order.subtotal),
  tax: Number(order.taxAmount),
  shipping: Number(order.shippingAmount),
  discount: null,
  total: Number(order.totalAmount),
  currency: order.currency,
  orderStatus: order.status,
  paymentStatus: order.paymentStatus,
  paymentMethod: order.paymentMethod,
  paymentProvider: order.paymentProvider,
  paymentReference: order.paymentReference,
  paymentFailureReason: order.paymentFailureReason,
  statusNote: order.adminStatusReason,
  statusUpdatedAt: order.adminStatusUpdatedAt,
  statusUpdatedBy: order.adminStatusUpdatedBy,
  courierName: order.courierName,
  trackingNumber: order.trackingNumber,
  estimatedDeliveryDate: order.estimatedDeliveryDate,
  actualDeliveredAt: order.actualDeliveredAt,
  shippingAddress: toAddress(order.shippingAddress),
  billingAddress: toAddress(order.billingAddress),
  timelineEvents: (order.timelineEvents || []).map((event) => ({
    id: event.id,
    type: event.type,
    fromValue: event.fromValue,
    toValue: event.toValue,
    note: event.note,
    actorName: event.actorUser?.fullName || null,
    createdAt: event.createdAt,
  })),
  items: order.items.map((item) => ({
    id: item.id,
    name: item.nameSnapshot,
    material: item.material,
    quantity: item.quantity,
    price: Number(item.unitPrice),
    status: item.status,
    cardDetails: {
      title: item.designSnapshot?.frontContent?.title || "",
      subtitle: item.designSnapshot?.frontContent?.subtitle || "",
      more: item.designSnapshot?.frontContent?.more || "",
    },
  })),
});

export const listAdminOrders = async ({ page, limit, sort, ...filters }) => {
  const where = buildOrderWhere(filters);
  const [orders, total] = await prisma.$transaction([
    prisma.order.findMany({
      where,
      select: ORDER_SELECT,
      orderBy: [{ createdAt: sort === "oldest" ? "asc" : "desc" }, { id: "desc" }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.order.count({ where }),
  ]);
  return {
    orders: orders.map(toAdminOrder),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
};

export const getAdminOrderStats = async () => {
  const [total, pending, cancelled, paymentFailed, paidRevenue] = await Promise.all([
    prisma.order.count(),
    prisma.order.count({
      where: {
        status: { in: ["CREATED", "PENDING_PAYMENT", "CONFIRMED", "PROCESSING", "READY_FOR_DISPATCH"] },
      },
    }),
    prisma.order.count({ where: { status: "CANCELLED" } }),
    prisma.order.count({ where: { status: "PAYMENT_FAILED" } }),
    prisma.order.aggregate({
      where: { paymentStatus: "PAID", status: { not: "CANCELLED" } },
      _sum: { totalAmount: true },
    }),
  ]);
  return {
    total,
    paidRevenue: Number(paidRevenue._sum.totalAmount || 0),
    pending,
    cancelled,
    paymentFailed,
    currency: "INR",
  };
};

export const getAdminOrderById = async (id) => {
  const order = await prisma.order.findFirst({
    where: { OR: [{ id }, { orderNumber: id }] },
    select: ORDER_SELECT,
  });
  return order ? toAdminOrder(order) : null;
};

export const updateAdminOrderStatus = async ({
  orderId,
  status,
  reason,
  adminId,
  courierName,
  trackingNumber,
  estimatedDeliveryDate,
}) =>
  prisma.$transaction(async (transaction) => {
    const order = await transaction.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        status: true,
        paymentStatus: true,
        paymentMethod: true,
        items: { select: { id: true, status: true } },
      },
    });
    if (!order) throw createHttpError(404, "Order not found.");
    if (!TRANSITIONS[order.status]?.includes(status)) {
      throw createHttpError(409, `Order cannot transition from ${order.status} to ${status}.`);
    }
    if (
      FULFILLMENT_STATUSES.has(status) &&
      order.paymentStatus !== "PAID" &&
      order.paymentMethod !== "COD"
    ) {
      throw createHttpError(409, "Verify payment before advancing this order for fulfillment.");
    }
    if (
      status === "CONFIRMED" &&
      !["PAID", "NOT_REQUIRED"].includes(order.paymentStatus) &&
      order.paymentMethod !== "COD"
    ) {
      throw createHttpError(409, "Verify payment before confirming this order.");
    }
    if (status === "CANCELLED" && !reason.trim()) {
      throw createHttpError(400, "A cancellation reason is required.");
    }
    if (status === "SHIPPED" && (!courierName?.trim() || !trackingNumber?.trim())) {
      throw createHttpError(400, "Courier name and tracking number are required before shipping.");
    }

    const now = new Date();
    const paymentWasCollectedOnDelivery =
      status === "DELIVERED" &&
      order.paymentMethod === "COD" &&
      order.paymentStatus === "PENDING";

    const update = await transaction.order.updateMany({
      where: { id: order.id, status: order.status, paymentStatus: order.paymentStatus },
      data: {
        status,
        adminStatusReason: reason || null,
        adminStatusUpdatedAt: now,
        adminStatusUpdatedById: adminId,
        ...(status === "SHIPPED"
          ? {
              courierName: courierName.trim(),
              trackingNumber: trackingNumber.trim(),
              estimatedDeliveryDate: estimatedDeliveryDate || null,
            }
          : {}),
        ...(status === "DELIVERED" ? { actualDeliveredAt: now } : {}),
        ...(paymentWasCollectedOnDelivery ? { paymentStatus: "PAID" } : {}),
      },
    });
    if (!update.count) {
      throw createHttpError(409, "The order changed while this update was being applied. Reload and retry.");
    }

    const itemStatus = {
      PROCESSING: "PROCESSING",
      READY_FOR_DISPATCH: "READY_FOR_DISPATCH",
      SHIPPED: "SHIPPED",
      DELIVERED: "DELIVERED",
      CANCELLED: "CANCELLED",
    }[status];
    if (itemStatus) {
      await transaction.orderItem.updateMany({
        where: { orderId: order.id },
        data: {
          status: itemStatus,
          ...(status === "DELIVERED" ? { actualDeliveredAt: new Date() } : {}),
        },
      });
    }

    await transaction.orderTimelineEvent.create({
      data: {
        orderId: order.id,
        type: "ORDER_STATUS_UPDATED",
        fromValue: order.status,
        toValue: status,
        note: reason || null,
        actorUserId: adminId,
        createdAt: now,
      },
    });

    if (status === "SHIPPED") {
      await transaction.orderTimelineEvent.create({
        data: {
          orderId: order.id,
          type: "SHIPMENT_UPDATED",
          toValue: trackingNumber.trim(),
          note: `${courierName.trim()}${estimatedDeliveryDate ? `; estimated delivery ${estimatedDeliveryDate.toISOString().slice(0, 10)}` : ""}`,
          actorUserId: adminId,
          createdAt: now,
        },
      });
    }

    if (paymentWasCollectedOnDelivery) {
      await transaction.orderTimelineEvent.create({
        data: {
          orderId: order.id,
          type: "PAYMENT_STATUS_UPDATED",
          fromValue: "PENDING",
          toValue: "PAID",
          note: "Cash collected on delivery",
          actorUserId: adminId,
          createdAt: now,
        },
      });
    }

    const updatedOrder = await transaction.order.findUnique({
      where: { id: order.id },
      select: ORDER_SELECT,
    });
    return toAdminOrder(updatedOrder);
  });

export const updateAdminOrderPaymentStatus = async ({
  orderId,
  paymentStatus,
  reason,
  adminId,
}) =>
  prisma.$transaction(async (transaction) => {
    const order = await transaction.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        status: true,
        paymentStatus: true,
      },
    });
    if (!order) throw createHttpError(404, "Order not found.");
    if (order.paymentStatus === paymentStatus) {
      throw createHttpError(409, `Payment is already marked ${paymentStatus}.`);
    }
    if (
      !(
        ["PENDING", "AUTHORIZED"].includes(order.paymentStatus) &&
        ["PAID", "FAILED"].includes(paymentStatus)
      ) &&
      !(order.paymentStatus === "PAID" && paymentStatus === "REFUNDED")
    ) {
      throw createHttpError(409, `Payment cannot transition from ${order.paymentStatus} to ${paymentStatus}.`);
    }
    if (
      paymentStatus === "FAILED" &&
      !["CREATED", "PENDING_PAYMENT"].includes(order.status)
    ) {
      throw createHttpError(409, "Payment can only be marked failed before order confirmation.");
    }
    if (paymentStatus === "FAILED" && !reason.trim()) {
      throw createHttpError(400, "A reason is required when marking payment failed.");
    }

    const now = new Date();
    const nextOrderStatus =
      paymentStatus === "FAILED"
        ? "PAYMENT_FAILED"
        : paymentStatus === "REFUNDED"
          ? "REFUNDED"
          : order.status;
    const update = await transaction.order.updateMany({
      where: {
        id: order.id,
        status: order.status,
        paymentStatus: order.paymentStatus,
      },
      data: {
        status: nextOrderStatus,
        paymentStatus,
        paymentFailureReason: paymentStatus === "FAILED" ? reason.trim() : null,
        ...(nextOrderStatus !== order.status
          ? {
              adminStatusReason: reason.trim() || null,
              adminStatusUpdatedAt: now,
              adminStatusUpdatedById: adminId,
            }
          : {}),
      },
    });
    if (!update.count) {
      throw createHttpError(409, "The order changed while this update was being applied. Reload and retry.");
    }

    await transaction.orderTimelineEvent.create({
      data: {
        orderId: order.id,
        type: "PAYMENT_STATUS_UPDATED",
        fromValue: order.paymentStatus,
        toValue: paymentStatus,
        note: reason.trim() || null,
        actorUserId: adminId,
        createdAt: now,
      },
    });
    if (nextOrderStatus !== order.status) {
      await transaction.orderTimelineEvent.create({
        data: {
          orderId: order.id,
          type: "ORDER_STATUS_UPDATED",
          fromValue: order.status,
          toValue: nextOrderStatus,
          note: reason.trim() || null,
          actorUserId: adminId,
          createdAt: now,
        },
      });
    }

    const updatedOrder = await transaction.order.findUnique({
      where: { id: order.id },
      select: ORDER_SELECT,
    });
    return toAdminOrder(updatedOrder);
  });

const csvCell = (value) => {
  let text = value == null ? "" : String(value);
  if (/^\s*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};

const toCsvRow = (order) => {
  const adminOrder = toAdminOrder(order);
  return [
    adminOrder.orderNumber,
    adminOrder.customer,
    adminOrder.email,
    adminOrder.phone,
    adminOrder.date.toISOString(),
    adminOrder.items.map((item) => `${item.name} x${item.quantity}`).join("; "),
    adminOrder.items.reduce((sum, item) => sum + item.quantity, 0),
    adminOrder.subtotal,
    adminOrder.shipping,
    adminOrder.discount,
    adminOrder.total,
    adminOrder.paymentMethod,
    adminOrder.paymentStatus,
    adminOrder.orderStatus,
    adminOrder.paymentReference,
    [
      adminOrder.shippingAddress?.address,
      adminOrder.shippingAddress?.addressLine2,
      adminOrder.shippingAddress?.city,
      adminOrder.shippingAddress?.state,
      adminOrder.shippingAddress?.pincode,
      adminOrder.shippingAddress?.country,
    ]
      .filter(Boolean)
      .join(", "),
  ]
    .map(csvCell)
    .join(",");
};

export async function* streamAdminOrdersCsv(filters) {
  const where = buildOrderWhere(filters);
  let after;
  while (true) {
    const batch = await prisma.order.findMany({
      where: after
        ? {
            AND: [
              where,
              {
                OR: [
                  { createdAt: { lt: after.createdAt } },
                  { createdAt: after.createdAt, id: { lt: after.id } },
                ],
              },
            ],
          }
        : where,
      select: ORDER_SELECT,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: EXPORT_BATCH_SIZE,
    });
    if (!batch.length) return;
    for (const order of batch) yield toCsvRow(order);
    if (batch.length < EXPORT_BATCH_SIZE) return;
    const last = batch[batch.length - 1];
    after = { createdAt: last.createdAt, id: last.id };
  }
}

export const ADMIN_ORDER_STATUSES = ORDER_STATUSES;
export const ADMIN_PAYMENT_STATUSES = PAYMENT_STATUSES;
export const ADMIN_ORDER_CSV_HEADERS = [
  "Order ID",
  "Customer",
  "Email",
  "Phone",
  "Order Date",
  "Items",
  "Quantity",
  "Subtotal",
  "Shipping",
  "Discount",
  "Total",
  "Payment Provider",
  "Payment Status",
  "Order Status",
  "Payment Reference",
  "Shipping Address",
]
  .map(csvCell)
  .join(",");
