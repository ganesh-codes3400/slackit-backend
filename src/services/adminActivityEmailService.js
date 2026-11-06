import prisma from "../config/database.js";
import {
  DEFAULT_ADMIN_SETTINGS,
  getAdminSettings,
} from "./adminSettingsService.js";

const USER_SELECT = {
  id: true,
  fullName: true,
  email: true,
};

const BUSINESS_SELECT = {
  id: true,
  businessName: true,
  email: true,
  user: { select: USER_SELECT },
};

const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);

const userRecipient = (user) =>
  user?.email
    ? [{
        email: user.email,
        name: user.fullName || "there",
        userId: user.id || null,
      }]
    : [];

const businessRecipients = (business) => [
  ...userRecipient(business?.user),
  ...(business?.email
    ? [{
        email: business.email,
        name: business.businessName || business.user?.fullName || "there",
        userId: business.user?.id || null,
      }]
    : []),
];

const addRecipients = (recipientMap, recipients) => {
  for (const recipient of recipients) {
    const email = recipient.email?.trim();
    if (!email || !email.includes("@")) continue;
    const key = email.toLowerCase();
    if (!recipientMap.has(key)) {
      recipientMap.set(key, { ...recipient, email });
    }
  }
};

const getSettingsChangeDetails = (previous, next) => {
  const paths = [
    ["platform", "maintenanceMode", "Maintenance mode"],
    ["platform", "allowBusinessProfiles", "Business profiles"],
    ["platform", "allowProductListings", "Product and service listings"],
    ["platform", "allowAdvertisements", "Advertisements"],
    ["payments", "cardPurchasesEnabled", "Card purchases"],
    ["payments", "pvcCardEnabled", "PVC card purchases"],
    ["payments", "metalCardEnabled", "Metal card purchases"],
    ["payments", "woodenCardEnabled", "Wooden card purchases"],
    ["payments", "currency", "Checkout currency"],
    ["payments", "taxPercentage", "Checkout tax rate"],
  ];

  return paths.flatMap(([section, key, label]) => {
    if (previous?.[section]?.[key] === next?.[section]?.[key]) return [];
    return [{ section, key, label, value: next?.[section]?.[key] }];
  });
};

const getSettingsRecipients = async (req) => {
  const previous = (await getAdminSettings()).settings;
  const next = req.originalUrl.split("?")[0].endsWith("/reset")
    ? structuredClone(DEFAULT_ADMIN_SETTINGS)
    : req.body?.settings;
  if (!next || typeof next !== "object") return { recipients: [], changes: [] };

  const changes = getSettingsChangeDetails(previous, next);
  if (!changes.length) return { recipients: [], changes };

  const recipientMap = new Map();
  const addUserRecipients = (users) =>
    addRecipients(recipientMap, users.flatMap(userRecipient));
  const addBusinessRows = (businesses) =>
    addRecipients(recipientMap, businesses.flatMap(businessRecipients));

  if (changes.some(({ section, key }) => section === "platform" && key === "maintenanceMode")) {
    const users = await prisma.user.findMany({
      where: { isActive: true, adminBlocked: false },
      select: USER_SELECT,
    });
    addUserRecipients(users);
  }

  if (
    changes.some(
      ({ section, key, value }) =>
        section === "platform" && key === "allowBusinessProfiles" && value === false,
    )
  ) {
    const businesses = await prisma.business.findMany({
      where: { isDeleted: false },
      select: BUSINESS_SELECT,
    });
    addBusinessRows(businesses);
  }

  if (
    changes.some(
      ({ section, key, value }) =>
        section === "platform" && key === "allowProductListings" && value === false,
    )
  ) {
    const businesses = await prisma.business.findMany({
      where: {
        isDeleted: false,
        OR: [
          { products: { some: { isDeleted: false } } },
          { services: { some: { isDeleted: false } } },
        ],
      },
      select: BUSINESS_SELECT,
    });
    addBusinessRows(businesses);
  }

  if (
    changes.some(
      ({ section, key, value }) =>
        section === "platform" && key === "allowAdvertisements" && value === false,
    )
  ) {
    const businesses = await prisma.business.findMany({
      where: {
        isDeleted: false,
        advertisements: {
          some: {
            isActive: true,
            adminStopped: false,
            endDate: { gte: new Date() },
          },
        },
      },
      select: BUSINESS_SELECT,
    });
    addBusinessRows(businesses);
  }

  const paymentChanges = changes.filter(({ section }) => section === "payments");
  if (paymentChanges.length) {
    const allCartsAffected = paymentChanges.some(
      ({ key }) => ["cardPurchasesEnabled", "currency", "taxPercentage"].includes(key),
    );
    const affectedMaterials = paymentChanges
      .filter(({ key, value }) =>
        ["pvcCardEnabled", "metalCardEnabled", "woodenCardEnabled"].includes(key) &&
        value === false,
      )
      .map(({ key }) => key.replace("CardEnabled", "").toUpperCase());
    const itemsFilter = allCartsAffected
      ? {}
      : { material: { in: affectedMaterials } };

    if (allCartsAffected || affectedMaterials.length) {
      const carts = await prisma.cart.findMany({
        where: {
          status: "ACTIVE",
          items: { some: itemsFilter },
        },
        select: { user: { select: USER_SELECT } },
      });
      addUserRecipients(carts.map(({ user }) => user));
    }
  }

  return { recipients: [...recipientMap.values()], changes };
};

const findRecipients = async (req, event) => {
  const pathname = req.originalUrl.split("?")[0];
  const recipients = [];
  let targetName = null;
  let settingsChanges = [];

  if (event.targetType === "User" || event.targetType === "Administrator") {
    const user = await prisma.user.findUnique({
      where: { id: event.targetId },
      select: USER_SELECT,
    });
    recipients.push(...userRecipient(user));
    targetName = user?.fullName;
  } else if (event.targetType === "Business") {
    const business = await prisma.business.findUnique({
      where: { id: event.targetId },
      select: BUSINESS_SELECT,
    });
    recipients.push(...businessRecipients(business));
    targetName = business?.businessName;
  } else if (event.targetType === "Listing") {
    const match = pathname.match(/^\/api\/admin\/listings\/(PRODUCT|SERVICE)\/([^/]+)\/status$/i);
    if (match) {
      const model = match[1].toUpperCase() === "PRODUCT" ? prisma.product : prisma.service;
      const listing = await model.findUnique({
        where: { id: event.targetId },
        select: {
          title: true,
          business: { select: BUSINESS_SELECT },
        },
      });
      recipients.push(...businessRecipients(listing?.business));
      targetName = listing?.title;
    }
  } else if (event.targetType === "Advertisement") {
    const advertisement = await prisma.advertisement.findUnique({
      where: { id: event.targetId },
      select: {
        title: true,
        business: { select: BUSINESS_SELECT },
      },
    });
    recipients.push(...businessRecipients(advertisement?.business));
    targetName = advertisement?.title;
  } else if (event.targetType === "Order") {
    const order = await prisma.order.findUnique({
      where: { id: event.targetId },
      select: {
        orderNumber: true,
        user: { select: USER_SELECT },
        items: {
          select: { business: { select: BUSINESS_SELECT } },
        },
      },
    });
    recipients.push(...userRecipient(order?.user));
    recipients.push(
      ...(order?.items || []).flatMap(({ business }) => businessRecipients(business)),
    );
    targetName = order?.orderNumber;
  } else if (event.targetType === "Card pricing") {
    const material = pathname.split("/").slice(-1)[0]?.toUpperCase();
    const carts = await prisma.cart.findMany({
      where: {
        status: "ACTIVE",
        items: { some: { material } },
      },
      select: { user: { select: USER_SELECT } },
    });
    recipients.push(...carts.flatMap(({ user }) => userRecipient(user)));
    targetName = `${material} card`;
  } else if (event.targetType === "Settings") {
    const result = await getSettingsRecipients(req);
    recipients.push(...result.recipients);
    settingsChanges = result.changes;
  }

  const uniqueRecipients = new Map();
  addRecipients(uniqueRecipients, recipients);
  return {
    recipients: [...uniqueRecipients.values()],
    targetName,
    settingsChanges,
  };
};

const getActivityDetails = (req, event, targetName, settingsChanges, actorName) => {
  const body = req.body && typeof req.body === "object" ? req.body : {};
  const pathname = req.originalUrl.split("?")[0];
  const details = [
    ["Administrator", actorName],
    ["Activity", event.action],
  ];
  if (targetName) details.push(["Affected item", targetName]);

  if (typeof body.status === "string") {
    details.push(["Status", body.status.replace(/_/g, " ").toLowerCase()]);
  } else if (typeof body.blocked === "boolean") {
    details.push(["Account access", body.blocked ? "Restricted" : "Restored"]);
  } else if (typeof body.isActive === "boolean") {
    details.push(["Account status", body.isActive ? "Active" : "Inactive"]);
  } else if (typeof body.action === "string") {
    details.push(["Advertisement action", body.action]);
  }

  if (typeof body.reason === "string" && body.reason.trim()) {
    details.push(["Reason", body.reason.trim()]);
  }

  if (event.targetType === "Card pricing") {
    if (typeof body.price === "number") details.push(["New price", body.price]);
    if (typeof body.isAvailable === "boolean") {
      details.push(["Available for purchase", body.isAvailable ? "Yes" : "No"]);
    }
  }

  if (settingsChanges.length) {
    details.push([
      "Platform changes",
      settingsChanges
        .map(({ label, value }) => `${label}: ${String(value)}`)
        .join("; "),
    ]);
  }

  if (/\/api\/users\/[^/]+\/activate$/.test(pathname)) {
    details.push(["Account status", "Active"]);
  } else if (/\/api\/users\/[^/]+\/verify$/.test(pathname)) {
    details.push(["Email verification", "Verified"]);
  } else if (/\/api\/users\/[^/]+$/.test(pathname) && req.method === "DELETE") {
    details.push(["Account status", "Deactivated"]);
  }

  return details;
};

const getEmailCopy = (targetType) => {
  switch (targetType) {
    case "User":
      return ["Important update to your SlackIt account", "Account activity notice", "account"];
    case "Administrator":
      return ["Important update to your SlackIt administrator account", "Administrator activity notice", "administrator account"];
    case "Business":
      return ["Important update to your SlackIt business", "Business activity notice", "business"];
    case "Listing":
      return ["Update to your SlackIt business listing", "Listing activity notice", "business listing"];
    case "Advertisement":
      return ["Update to your SlackIt advertisement", "Advertisement activity notice", "advertisement"];
    case "Order":
      return ["Update to your SlackIt order", "Order activity notice", "order"];
    case "Card pricing":
      return ["SlackIt card pricing changed", "Card pricing update", "card purchase"];
    case "Settings":
      return ["SlackIt platform settings changed", "Platform settings update", "SlackIt services"];
    default:
      return null;
  }
};

export const buildAdminActivityEmailNotifications = async (req, event) => {
  if (!event.targetId && event.targetType !== "Settings") return [];

  const { recipients, targetName, settingsChanges } = await findRecipients(req, event);
  const copy = getEmailCopy(event.targetType);
  if (!copy || !recipients.length) return [];

  const actor = await prisma.user.findUnique({
    where: { id: req.userId },
    select: { fullName: true },
  });
  const [subject, heading, affectedArea] = copy;
  const details = getActivityDetails(
    req,
    event,
    targetName,
    settingsChanges,
    actor?.fullName || "SlackIt administrator",
  );
  const body = [
    `<p>An administrator made a change that affects your SlackIt ${escapeHtml(affectedArea)}.</p>`,
    `<ul>${details
      .map(
        ([label, value]) =>
          `<li><strong>${escapeHtml(label)}:</strong> ${escapeHtml(value)}</li>`,
      )
      .join("")}</ul>`,
    "<p>If you believe this change is incorrect, contact SlackIt support.</p>",
  ].join("");

  return recipients.map((recipient) => ({
    recipientUserId: recipient.userId,
    recipientEmail: recipient.email,
    recipientName: escapeHtml(recipient.name || "there"),
    subject,
    heading,
    body,
  }));
};
