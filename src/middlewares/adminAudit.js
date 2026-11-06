import { recordAdminAuditEvent } from "../services/adminAuditService.js";
import { buildAdminActivityEmailNotifications } from "../services/adminActivityEmailService.js";

const EXPORT_AREAS = {
  businesses: "Businesses",
  listings: "Products & Services",
  advertisements: "Advertisements",
  users: "Users",
  reports: "Reports",
};

const EVENT_MATCHERS = [
  [/^\/api\/admin\/orders\/([^/]+)\/status$/, "Orders", "Updated order status", "Order"],
  [/^\/api\/admin\/orders\/([^/]+)\/payment-status$/, "Orders", "Updated order payment status", "Order"],
  [/^\/api\/admin\/businesses\/([^/]+)\/status$/, "Moderation", "Updated business status", "Business"],
  [/^\/api\/admin\/listings\/(PRODUCT|SERVICE)\/([^/]+)\/status$/i, "Products & Services", "Updated listing status", "Listing"],
  [/^\/api\/admin\/advertisements\/([^/]+)\/status$/, "Advertisements", "Moderated advertisement", "Advertisement"],
  [/^\/api\/admin\/management\/([^/]+)\/status$/, "Users", "Updated administrator status", "Administrator"],
  [/^\/api\/admin\/management\/([^/]+)\/role$/, "Users", "Updated administrator role", "Administrator"],
  [/^\/api\/admin\/management\/admins$/, "Users", "Created administrator account", "Admin provisioning"],
  [/^\/api\/admin\/management\/invitations$/, "Users", "Invited administrator", "Admin invitation"],
  [/^\/api\/admin\/management\/([^/]+)\/invitation$/, "Users", "Resent administrator invitation", "Administrator"],
  [/^\/api\/admin\/management\/([^/]+)$/, "Users", "Updated administrator profile", "Administrator"],
  [/^\/api\/users\/([^/]+)\/status$/, "Users", "Updated user access", "User"],
  [/^\/api\/users\/([^/]+)\/activate$/, "Users", "Activated user", "User"],
  [/^\/api\/users\/([^/]+)\/verify$/, "Users", "Verified user", "User"],
  [/^\/api\/users\/([^/]+)$/, "Users", "Deleted user", "User"],
  [/^\/api\/admin\/card-pricing\/([^/]+)$/, "Card Pricing", "Updated card pricing", "Card pricing"],
  [/^\/api\/admin\/settings\/reset$/, "Settings", "Reset administration settings", "Settings"],
  [/^\/api\/admin\/settings\/?$/, "Settings", "Updated administration settings", "Settings"],
  [/^\/api\/admin\/auth\/logout$/, "Authentication", "Signed out", "Account"],
  [/^\/api\/admin\/(businesses|listings|advertisements)\/exports\/[^/]+\/download$/, null, "Downloaded admin export", "Export"],
];

const classifyRequest = (req) => {
  const pathname = req.originalUrl.split("?")[0];
  if (
    req.method === "POST" &&
    /^\/api\/admin\/(businesses|listings|advertisements)\/exports$/.test(pathname)
  ) {
    const area = pathname.split("/")[3];
    return {
      category: EXPORT_AREAS[area],
      action: "Requested admin export",
      targetType: "Export",
      targetId: null,
      severity: "Info",
      description: `Requested ${area} data export.`,
      metadata: {},
    };
  }
  if (req.method === "POST" && pathname === "/api/users/exports") {
    return {
      category: "Users",
      action: "Requested admin export",
      targetType: "Export",
      targetId: null,
      severity: "Info",
      description: "Requested users data export.",
      metadata: {},
    };
  }
  if (req.method === "GET" && /^\/api\/admin\/reports\/export\.csv$/.test(pathname)) {
    return {
      category: "Reports",
      action: "Exported report",
      targetType: "Report",
      targetId: null,
      severity: "Info",
      description: "Exported an admin report as CSV.",
      metadata: { format: "CSV" },
    };
  }
  if (req.method === "GET" && pathname.includes("/exports/") && pathname.endsWith("/download")) {
    const area = pathname.split("/")[3];
    const match = EVENT_MATCHERS[EVENT_MATCHERS.length - 1][0].exec(pathname);
    if (match) {
      return {
        category: EXPORT_AREAS[area] || "Reports",
        action: EVENT_MATCHERS[EVENT_MATCHERS.length - 1][2],
        targetType: EVENT_MATCHERS[EVENT_MATCHERS.length - 1][3],
        targetId: match[0].split("/").slice(-2, -1)[0],
        severity: "Info",
      };
    }
  }
  for (const [pattern, category, action, targetType] of EVENT_MATCHERS) {
    if (category === null || req.method === "GET") continue;
    if (action === "Deleted user" && req.method !== "DELETE") continue;
    const match = pattern.exec(pathname);
    if (!match) continue;
    const targetId = match[1] === "PRODUCT" || match[1] === "SERVICE" ? match[2] : match[1];
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const eventAction =
      pathname.endsWith("/status") && body.action
        ? `${body.action[0]}${body.action.slice(1).toLowerCase()} advertisement`
        : action;
    const metadata = {};
    for (const key of ["status", "action", "isActive", "blocked", "role"]) {
      if (["string", "boolean"].includes(typeof body[key])) metadata[key] = body[key];
    }
    if (/card-pricing/.test(pathname)) metadata.material = match[1].toUpperCase();
    return {
      category,
      action: eventAction,
      targetType,
      targetId,
      severity:
        ["Moderation", "Settings", "Advertisements", "Card Pricing"].includes(category) ||
        ["Updated user access", "Updated administrator status"].includes(action)
          ? "Warning"
          : "Info",
      description: Object.keys(metadata).length
        ? `${action}: ${Object.entries(metadata).map(([key, value]) => `${key} ${value}`).join(", ")}.`
        : `${action}.`,
      metadata,
    };
  }
  return null;
};

export const captureAdminAuditEvent = (req, res, next) => {
  const event = classifyRequest(req);
  if (!event) return next();

  buildAdminActivityEmailNotifications(req, event)
    .then((emailNotifications) => {
      let auditStarted = false;
      const recordEvent = () =>
        recordAdminAuditEvent({
          actorId: req.userId,
          ...event,
          description: event.description || `${event.action}.`,
          ipAddress: req.ip || null,
          userAgent: req.get("user-agent")?.slice(0, 1000) || null,
          metadata: event.metadata || {},
          emailNotifications,
        });
      const json = res.json.bind(res);
      res.json = (payload) => {
        if (auditStarted || res.statusCode < 200 || res.statusCode >= 300 || !req.userId) {
          return json(payload);
        }
        auditStarted = true;
        recordEvent()
          .then(() => {
            if (emailNotifications.length && payload && typeof payload === "object") {
              payload.message = `${payload.message || "Admin action completed."} Email notification queued for ${emailNotifications.length} affected recipient(s).`;
            }
            json(payload);
          })
          .catch((error) => {
            console.error("Failed to persist admin audit event and email notifications:", error);
            if (emailNotifications.length && payload && typeof payload === "object") {
              payload.message = `${payload.message || "Admin action completed."} Email notification could not be queued. Please contact support.`;
            }
            json(payload);
          });
        return res;
      };

      res.once("finish", () => {
        if (auditStarted || res.statusCode < 200 || res.statusCode >= 300 || !req.userId) return;
        auditStarted = true;
        recordEvent().catch((error) => {
          console.error("Failed to persist admin audit event and email notifications:", error);
        });
      });
      next();
    })
    .catch(next);
};
