import { rateLimit, ipKeyGenerator } from "express-rate-limit";

/*
 * Limits sized for a real person using the app, tight enough to stop brute
 * force and to cap what a single account can spend on AI providers.
 *
 * Limits keyed by user run after `protect`, so they follow the account
 * rather than the network (a shared office IP is not penalised).
 */

const limiter = (options) =>
  rateLimit({
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (req, res, next, opts) =>
      res.status(opts.statusCode).json({ success: false, message: opts.message }),
    ...options,
  });

const ipKey = (req) => ipKeyGenerator(req.ip || "");
const userKey = (req) => (req.user ? `u:${req.user._id}` : ipKey(req));

// Everything under /api, per IP. A ceiling against scraping and floods.
export const apiLimiter = limiter({
  windowMs: 60 * 1000,
  limit: 300,
  keyGenerator: ipKey,
  message: "Too many requests. Please slow down.",
});

/*
 * Sign-in attempts per IP + email, so one attacker cannot hammer a single
 * account and one busy network does not lock out everyone else. Successful
 * sign-ins do not count.
 */
export const loginLimiter = limiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => {
    const email =
      typeof req.body?.email === "string"
        ? req.body.email.trim().toLowerCase().slice(0, 254)
        : "";
    return `${ipKey(req)}|${email}`;
  },
  message: "Too many sign-in attempts. Please wait 15 minutes and try again.",
});

// A broader per-IP ceiling across all emails (credential stuffing).
export const loginIpLimiter = limiter({
  windowMs: 15 * 60 * 1000,
  limit: 50,
  skipSuccessfulRequests: true,
  keyGenerator: ipKey,
  message: "Too many sign-in attempts from this network. Please try again later.",
});

export const registerLimiter = limiter({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  keyGenerator: ipKey,
  message: "Too many accounts created from this network. Please try again later.",
});

// Reset requests: per IP, and per target email so one address can't be
// flooded with emails from many IPs.
export const forgotIpLimiter = limiter({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  keyGenerator: ipKey,
  message: "Too many reset requests. Please wait 15 minutes and try again.",
});

export const forgotEmailLimiter = limiter({
  windowMs: 60 * 60 * 1000,
  limit: 3,
  keyGenerator: (req) =>
    typeof req.body?.email === "string"
      ? `email:${req.body.email.trim().toLowerCase().slice(0, 254)}`
      : ipKey(req),
  message: "Too many reset requests for this email. Please try again later.",
});

// Redeeming reset links (guessing a 256-bit token is hopeless, but cap it).
export const resetLimiter = limiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  keyGenerator: ipKey,
  message: "Too many attempts. Please wait a few minutes and try again.",
});

// Password changes and other sensitive account actions, per user.
export const accountLimiter = limiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  keyGenerator: userKey,
  message: "Too many attempts. Please wait a few minutes and try again.",
});

export const textLimiter = limiter({
  windowMs: 60 * 1000,
  limit: 20,
  keyGenerator: userKey,
  message: "You're sending messages too quickly. Please wait a moment.",
});

export const imageLimiter = limiter({
  windowMs: 60 * 1000,
  limit: 5,
  keyGenerator: userKey,
  message: "Too many image requests. Please wait a minute and try again.",
});

// Status polling runs every 1.5s while an image generates.
export const pollLimiter = limiter({
  windowMs: 60 * 1000,
  limit: 120,
  keyGenerator: userKey,
  message: "Too many status checks. Please wait a moment.",
});
