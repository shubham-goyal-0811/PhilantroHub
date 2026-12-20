import { rateLimit } from "express-rate-limit";

// Ten failed logins per account every 15 minutes. Keyed by account rather than IP,
// because the API sits behind the frontend's proxy and sees one address for everyone.
// Counts are in memory, so each server instance keeps its own.
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  validate: { xForwardedForHeader: false },
  keyGenerator: ({ body = {} }) =>
    String(body.username || body.email || body.mobileNo || "").trim().toLowerCase(),
  message: {
    statusCode: 429,
    data: null,
    message: "Too many failed attempts. Try again in 15 minutes",
    success: false,
  },
});
