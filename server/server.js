// Loads and validates configuration first; exits with a clear list of
// missing variable NAMES (never values) if anything required is absent.
import { config } from "./configs/env.js";

import express from "express";
import cors from "cors";
import helmet from "helmet";
import connectDB from "./configs/db.js";
import userRouter from "./routes/userRoutes.js";
import chatRouter from "./routes/chatRoutes.js";
import messageRouter from "./routes/messageRoutes.js";
import creditRouter from "./routes/creditRoutes.js";
import { stripeWebhook } from "./controllers/creditController.js";
import { apiLimiter } from "./middlewares/rateLimit.js";
import { recoverInterruptedJobs } from "./services/images.js";

const app = express();

app.disable("x-powered-by");
// Behind a reverse proxy, this makes req.ip the real client address so rate
// limits apply per user rather than to the proxy.
app.set("trust proxy", config.trustProxy);

/*
 * Security headers. The API only ever returns JSON or an event stream, so
 * its CSP allows nothing to load or frame it.
 */
app.use(
  helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: { "default-src": ["'none'"], "frame-ancestors": ["'none'"] },
    },
    crossOriginResourcePolicy: { policy: "same-site" },
    referrerPolicy: { policy: "no-referrer" },
    hsts: config.isProduction ? { maxAge: 31536000, includeSubDomains: true } : false,
  }),
);

/*
 * CORS allowlist: CLIENT_URL plus any CORS_ORIGINS. During local development
 * any localhost port is also allowed so the Vite dev server works.
 * Requests with no Origin (Stripe's webhook, server-to-server) are not
 * browser requests and are allowed through; they still need auth.
 */
const isLocalhost = (origin) =>
  /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (config.allowedOrigins.includes(origin)) return callback(null, true);
      if (!config.isProduction && isLocalhost(origin)) return callback(null, true);
      return callback(null, false);
    },
    methods: ["GET", "POST"],
    allowedHeaders: ["Content-Type", "Authorization"],
    maxAge: 600,
  }),
);

/*
 * The Stripe webhook must be registered BEFORE express.json() because the
 * signature is verified against the raw request body.
 */
app.post(
  "/api/credit/webhook",
  express.raw({ type: "application/json", limit: "256kb" }),
  stripeWebhook,
);

// Prompts are capped at 8,000 characters, so 64kb is generous.
app.use(express.json({ limit: "64kb" }));

app.get("/", (req, res) => res.send("server is live"));

// Account data and conversations must never be cached by browsers or proxies.
app.use("/api", (req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});
app.use("/api", apiLimiter);

app.use("/api/user", userRouter);
app.use("/api/chat", chatRouter);
app.use("/api/message", messageRouter);
app.use("/api/credit", creditRouter);

// Unknown route handler
app.use((req, res) => {
  res.status(404).json({ success: false, message: "Route not found" });
});

/*
 * Global error handler. Malformed or oversized bodies get a precise 4xx;
 * everything else is logged here and reported generically, so stack traces
 * and internal details never reach the client.
 */
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err?.type === "entity.too.large") {
    return res.status(413).json({ success: false, message: "Request is too large" });
  }
  if (err?.type === "entity.parse.failed") {
    return res.status(400).json({ success: false, message: "Malformed JSON body" });
  }
  console.error("Unhandled error:", err?.message || err);
  res.status(500).json({ success: false, message: "Internal server error" });
});

const start = async () => {
  try {
    await connectDB();
  } catch (error) {
    console.error("Could not connect to the database:", error.message);
    process.exit(1);
  }

  await recoverInterruptedJobs().catch((error) =>
    console.error("Image job recovery failed:", error.message),
  );

  const server = app.listen(config.port, () => {
    console.log(`Server is running on port ${config.port}`);
  });

  // Slow-loris protection: a client must finish sending its request promptly.
  server.requestTimeout = 30000;
  server.headersTimeout = 20000;

  const shutdown = (signal) => {
    console.log(`${signal} received, shutting down`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 10000).unref();
  };
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
};

start();
