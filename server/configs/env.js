import "dotenv/config";

/*
 * Every environment variable the server reads, validated once at startup.
 *
 * Values are never printed - only the NAMES of missing or invalid variables,
 * so the log is safe to share.
 */

const isProduction = process.env.NODE_ENV === "production";

const REQUIRED = [
  "MONGODB_URI",
  "JWT_SECRET",
  "GEMINI_API_KEY",
  "IMAGEKIT_PUBLIC_KEY",
  "IMAGEKIT_PRIVATE_KEY",
  "IMAGEKIT_URL_ENDPOINT",
];

// Required only in production, where they protect real users and payments.
const REQUIRED_IN_PRODUCTION = ["CLIENT_URL"];

const problems = [];
const warnings = [];

for (const name of REQUIRED) {
  if (!process.env[name]?.trim()) problems.push(`${name} is not set`);
}
if (isProduction) {
  for (const name of REQUIRED_IN_PRODUCTION) {
    if (!process.env[name]?.trim()) problems.push(`${name} is not set`);
  }
}

const jwtSecret = process.env.JWT_SECRET || "";
if (jwtSecret && jwtSecret.length < 32) {
  const message =
    "JWT_SECRET is shorter than 32 characters; use a long random value (for example `openssl rand -hex 32`)";
  if (isProduction) problems.push(message);
  else warnings.push(message);
}

const imageKitEndpoint = (process.env.IMAGEKIT_URL_ENDPOINT || "").replace(
  /\/+$/,
  "",
);
if (imageKitEndpoint && !/^https:\/\/[^/]+/i.test(imageKitEndpoint)) {
  problems.push("IMAGEKIT_URL_ENDPOINT must be an https:// URL");
}

if (process.env.STRIPE_SECRET_KEY && !process.env.STRIPE_WEBHOOK_SECRET) {
  warnings.push(
    "STRIPE_SECRET_KEY is set but STRIPE_WEBHOOK_SECRET is not: purchases cannot be credited until it is configured",
  );
}

const parseOrigins = (value) =>
  (value || "")
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean);

const allowedOrigins = [
  ...parseOrigins(process.env.CLIENT_URL),
  ...parseOrigins(process.env.CORS_ORIGINS),
];

for (const origin of allowedOrigins) {
  if (!/^https?:\/\/[^/]+$/i.test(origin)) {
    problems.push(
      "CLIENT_URL / CORS_ORIGINS must be origins like https://app.example.com (no path)",
    );
    break;
  }
}

/*
 * Email (password reset and security notifications). Optional: without it,
 * "Forgot password" is hidden in the app rather than pretending to work.
 */
const smtpHost = process.env.SMTP_HOST?.trim() || "";
const mailFrom = process.env.MAIL_FROM?.trim() || "";
if (smtpHost && !mailFrom) problems.push("MAIL_FROM is required when SMTP_HOST is set");
if (mailFrom && !smtpHost) problems.push("SMTP_HOST is required when MAIL_FROM is set");
if (process.env.SMTP_USER && !process.env.SMTP_PASS) {
  problems.push("SMTP_PASS is required when SMTP_USER is set");
}

/*
 * Local development only: print reset links to the server console instead
 * of emailing them, so the flow can be tried without an email provider.
 * Ignored in production - a reset link is a credential.
 */
const resetLinksToConsole =
  process.env.PASSWORD_RESET_DEV_CONSOLE === "true" && !isProduction;
if (process.env.PASSWORD_RESET_DEV_CONSOLE === "true" && isProduction) {
  warnings.push("PASSWORD_RESET_DEV_CONSOLE is ignored in production");
}

if (warnings.length) {
  console.warn("Configuration warnings:");
  for (const warning of warnings) console.warn(`  - ${warning}`);
}

if (problems.length) {
  console.error("FastGPT server cannot start - configuration problems:");
  for (const problem of problems) console.error(`  - ${problem}`);
  console.error("See server/.env.example for the expected variables.");
  process.exit(1);
}

const positiveInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

export const config = Object.freeze({
  isProduction,
  port: positiveInt(process.env.PORT, 3000),
  mongoUri: process.env.MONGODB_URI,
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  geminiApiKey: process.env.GEMINI_API_KEY,
  geminiModel: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
  // Optional override, e.g. for a corporate proxy. Defaults to Google.
  geminiBaseUrl:
    process.env.GEMINI_BASE_URL ||
    "https://generativelanguage.googleapis.com/v1beta/openai/",
  imageKit: {
    publicKey: process.env.IMAGEKIT_PUBLIC_KEY,
    privateKey: process.env.IMAGEKIT_PRIVATE_KEY,
    urlEndpoint: imageKitEndpoint,
  },
  imagePollMs: positiveInt(process.env.IMAGE_POLL_MS, 1500),
  stripeSecretKey: process.env.STRIPE_SECRET_KEY || "",
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET || "",
  clientUrl: allowedOrigins[0] || "http://localhost:5173",
  allowedOrigins,
  // Number of reverse proxies in front of the app (Render, Railway, nginx...).
  // Needed so rate limits see the real client IP instead of the proxy's.
  trustProxy: positiveInt(process.env.TRUST_PROXY, 0),
  mail: Object.freeze({
    enabled: Boolean(smtpHost && mailFrom),
    host: smtpHost,
    port: positiveInt(process.env.SMTP_PORT, 587),
    // true for port 465 (implicit TLS); 587 upgrades with STARTTLS.
    secure: process.env.SMTP_SECURE === "true",
    user: process.env.SMTP_USER || "",
    pass: process.env.SMTP_PASS || "",
    from: mailFrom,
  }),
  resetLinksToConsole,
});
