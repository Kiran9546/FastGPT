import bcrypt from "bcryptjs";
import User, { BCRYPT_ROUNDS } from "../models/User.js";
import { signToken } from "../middlewares/auth.js";
import PasswordResetToken from "../models/PasswordResetToken.js";
import { passwordResetAvailable } from "../services/mail.js";
import {
  hashToken,
  issuePasswordReset,
  notifyPasswordChanged,
} from "../services/passwordReset.js";
import {
  fail,
  handle,
  requireEmail,
  requireNewPassword,
  requireString,
} from "../utils/http.js";

// Never send the password hash (or the token version) to the client.
const publicUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  credits: user.credits,
  isMaster: Boolean(user.isMaster),
  createdAt: user.createdAt,
});

/*
 * Compared against when the email is unknown, so a failed sign-in takes the
 * same time whether or not the account exists. Without it, the missing
 * bcrypt work made "no such user" measurably faster.
 */
const DUMMY_HASH = bcrypt.hashSync("fastgpt-timing-equaliser", BCRYPT_ROUNDS);

const rounds = (hash) => Number.parseInt(String(hash).split("$")[2], 10) || 0;

// POST /api/user/register
export const registerUser = handle("Register", async (req, res) => {
  const name = requireString(req.body?.name, "Name", { max: 80 });
  const email = requireEmail(req.body?.email);
  const password = requireNewPassword(req.body?.password);

  if (await User.exists({ email })) {
    /*
     * Registration has to say the address is taken - there is no email
     * verification step to hide it behind. The register rate limit keeps
     * this from being usable as a bulk lookup.
     */
    throw fail(409, "An account with this email already exists. Try signing in.");
  }

  // Only these three fields are taken from the request: credits, isMaster
  // and tokenVersion can never be set by a client (no mass assignment).
  let user;
  try {
    user = await User.create({ name, email, password });
  } catch (error) {
    if (error?.code === 11000) {
      throw fail(409, "An account with this email already exists. Try signing in.");
    }
    throw error;
  }

  res.status(201).json({ success: true, token: signToken(user), user: publicUser(user) });
});

// POST /api/user/login
export const loginUser = handle("Login", async (req, res) => {
  const invalid = () => fail(401, "Invalid email or password");

  if (typeof req.body?.email !== "string" || typeof req.body?.password !== "string") {
    throw fail(400, "Email and password are required");
  }
  const email = req.body.email.trim().toLowerCase();
  const password = req.body.password;
  if (!email || !password) throw fail(400, "Email and password are required");
  if (email.length > 254 || password.length > 1024) throw invalid();

  const user = await User.findOne({ email });
  const isMatch = await bcrypt.compare(password, user ? user.password : DUMMY_HASH);

  if (!user || !isMatch) throw invalid();

  // Upgrade hashes created with the old, lower work factor.
  if (rounds(user.password) < BCRYPT_ROUNDS) {
    const upgraded = await bcrypt.hash(password, BCRYPT_ROUNDS);
    await User.updateOne({ _id: user._id }, { $set: { password: upgraded } });
  }

  res.json({ success: true, token: signToken(user), user: publicUser(user) });
});

// GET /api/user/data
export const getUser = handle("Get user", async (req, res) => {
  res.json({ success: true, user: publicUser(req.user) });
});

// POST /api/user/change-password
export const changePassword = handle("Change password", async (req, res) => {
  if (typeof req.body?.currentPassword !== "string" || !req.body.currentPassword) {
    throw fail(400, "Enter your current password");
  }
  const newPassword = requireNewPassword(req.body?.newPassword, "New password");

  const user = await User.findById(req.user._id);
  if (!user) throw fail(401, "Please sign in again");

  const isMatch = await bcrypt.compare(req.body.currentPassword, user.password);
  if (!isMatch) throw fail(400, "Your current password is incorrect");

  if (await bcrypt.compare(newPassword, user.password)) {
    throw fail(400, "Choose a password you haven't used for this account");
  }

  /*
   * Changing the password also signs out every other session: their tokens
   * carry the old version number. This device gets a fresh token.
   */
  const hash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  const updated = await User.findOneAndUpdate(
    { _id: user._id },
    { $set: { password: hash }, $inc: { tokenVersion: 1 } },
    { returnDocument: "after" },
  );

  notifyPasswordChanged(updated).catch((error) =>
    console.error("Password-change notification failed:", error?.message),
  );

  res.json({
    success: true,
    message: "Password updated. Other devices have been signed out.",
    token: signToken(updated),
  });
});

// GET /api/user/auth-options - which optional sign-in features are set up.
export const authOptions = handle("Auth options", async (req, res) => {
  res.json({ success: true, passwordReset: passwordResetAvailable() });
});

const RESET_REQUESTED =
  "If an account exists for that email, we've sent a link to reset its password. It expires in 30 minutes.";

/*
 * POST /api/user/forgot-password   { email }
 *
 * Always answers with the same message, whether or not the account exists,
 * and the email is sent after responding so timing doesn't reveal it either.
 */
export const forgotPassword = handle("Forgot password", async (req, res) => {
  if (!passwordResetAvailable()) {
    throw fail(503, "Password reset isn't available right now. Please contact support.");
  }

  const email = requireEmail(req.body?.email);
  res.json({ success: true, message: RESET_REQUESTED });

  try {
    const user = await User.findOne({ email });
    if (user) await issuePasswordReset(user);
  } catch (error) {
    console.error("Password reset email failed:", error?.message);
  }
});

const TOKEN_PATTERN = /^[a-f0-9]{64}$/;

/*
 * POST /api/user/reset-password   { token, password }
 *
 * The token is redeemed with one atomic delete, so it works exactly once
 * even if the request is sent twice. A reset signs out every session.
 */
export const resetPassword = handle("Reset password", async (req, res) => {
  const token = typeof req.body?.token === "string" ? req.body.token.trim() : "";
  const password = requireNewPassword(req.body?.password);

  const invalid = () =>
    fail(400, "This reset link is invalid or has expired. Please request a new one.");

  if (!TOKEN_PATTERN.test(token)) throw invalid();

  const record = await PasswordResetToken.findOneAndDelete({
    tokenHash: hashToken(token),
  });
  if (!record || record.expiresAt.getTime() < Date.now()) throw invalid();

  const hash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const user = await User.findOneAndUpdate(
    { _id: record.userId },
    { $set: { password: hash }, $inc: { tokenVersion: 1 } },
    { returnDocument: "after" },
  );
  if (!user) throw invalid();

  // Any other outstanding links for this account stop working too.
  await PasswordResetToken.deleteMany({ userId: user._id });

  notifyPasswordChanged(user).catch((error) =>
    console.error("Password-change notification failed:", error?.message),
  );

  res.json({
    success: true,
    message: "Your password has been reset. Sign in with your new password.",
  });
});

// POST /api/user/logout-all
export const logoutEverywhere = handle("Logout everywhere", async (req, res) => {
  await User.updateOne({ _id: req.user._id }, { $inc: { tokenVersion: 1 } });
  res.json({ success: true, message: "Signed out of all devices" });
});
