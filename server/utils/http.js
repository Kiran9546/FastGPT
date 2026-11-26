import mongoose from "mongoose";

/*
 * Small helpers so every controller validates input the same way and every
 * error leaves the server in the same shape: { success: false, message }.
 */

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
    this.expose = true;
  }
}

export const fail = (status, message) => new HttpError(status, message);

/*
 * Sends a safe error response. Anything that is not an HttpError is logged in
 * full on the server and reported to the client as a generic message, so
 * stack traces, driver errors and provider responses never reach the browser.
 */
export const sendError = (res, error, context = "Request") => {
  if (error instanceof HttpError) {
    return res
      .status(error.status)
      .json({ success: false, message: error.message });
  }
  console.error(`${context} failed:`, error?.message || error);
  return res
    .status(500)
    .json({ success: false, message: "Something went wrong. Please try again." });
};

// Wraps an async controller so thrown errors become safe responses.
export const handle = (context, fn) => async (req, res, next) => {
  try {
    await fn(req, res, next);
  } catch (error) {
    if (res.headersSent) {
      console.error(`${context} failed after response started:`, error?.message);
      return res.end();
    }
    sendError(res, error, context);
  }
};

/* ---------------------------------------------------------------- input */

export const requireString = (
  value,
  field,
  { min = 1, max = 1000, trim = true } = {},
) => {
  if (typeof value !== "string") throw fail(400, `${field} is required`);
  const result = trim ? value.trim() : value;
  if (result.length < min) {
    throw fail(400, min <= 1 ? `${field} is required` : `${field} must be at least ${min} characters`);
  }
  if (result.length > max) {
    throw fail(400, `${field} must be at most ${max} characters`);
  }
  return result;
};

export const requireObjectId = (value, field = "id") => {
  if (typeof value !== "string" || !mongoose.isValidObjectId(value) || !/^[a-f\d]{24}$/i.test(value)) {
    throw fail(400, `Invalid ${field}`);
  }
  return value;
};

export const optionalBoolean = (value) => value === true;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const requireEmail = (value) => {
  const email = requireString(value, "Email", { max: 254 }).toLowerCase();
  if (!EMAIL_PATTERN.test(email)) throw fail(400, "Enter a valid email address");
  return email;
};

// bcrypt only uses the first 72 bytes of a password, so longer ones are
// rejected rather than silently truncated.
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX_BYTES = 72;

export const requireNewPassword = (value, field = "Password") => {
  if (typeof value !== "string" || value.length < PASSWORD_MIN) {
    throw fail(400, `${field} must be at least ${PASSWORD_MIN} characters`);
  }
  if (Buffer.byteLength(value, "utf8") > PASSWORD_MAX_BYTES) {
    throw fail(400, `${field} is too long`);
  }
  if (!value.trim()) throw fail(400, `${field} cannot be only spaces`);
  return value;
};
