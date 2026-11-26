/*
 * Promote (or demote) an account to a master account.
 *
 * Master accounts have unlimited credits: every credit check, deduction and
 * refund is skipped for them, and they cannot be charged for a plan.
 *
 * Usage:
 *   node makeMaster.js someone@example.com          # grant master
 *   node makeMaster.js someone@example.com --revoke # remove master
 *
 * Only the isMaster flag is touched - name, email, password and credits are
 * left exactly as they are.
 */
import "dotenv/config";
import mongoose from "mongoose";
import User from "./models/User.js";

const email = process.argv[2];
const revoke = process.argv.includes("--revoke");

if (!email) {
  console.error("Usage: node makeMaster.js <email> [--revoke]");
  process.exit(1);
}

const run = async () => {
  if (!process.env.MONGODB_URI) {
    console.error("MONGODB_URI is not configured in .env");
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGODB_URI, { dbName: "fastgpt" });

  const user = await User.findOne({ email: email.trim().toLowerCase() });

  if (!user) {
    console.error(`No account found for ${email}`);
    await mongoose.disconnect();
    process.exit(1);
  }

  /*
   * updateOne with $set touches only this one field, so the password hash is
   * never re-read, re-hashed or re-saved.
   */
  await User.updateOne({ _id: user._id }, { $set: { isMaster: !revoke } });

  const updated = await User.findById(user._id).select("-password");

  console.log(revoke ? "Master access revoked" : "Master access granted");
  console.log("  name    :", updated.name);
  console.log("  email   :", updated.email);
  console.log("  isMaster:", updated.isMaster);
  console.log(
    "  credits :",
    updated.isMaster ? `${updated.credits} (ignored - unlimited)` : updated.credits,
  );

  await mongoose.disconnect();
};

run().catch(async (error) => {
  console.error("Failed:", error.message);
  try {
    await mongoose.disconnect();
  } catch {
    /* ignore */
  }
  process.exit(1);
});
