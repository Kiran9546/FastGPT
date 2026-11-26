import mongoose from "mongoose";

/*
 * One pending password reset per user.
 *
 * Only a SHA-256 hash of the token is stored, so a leaked database cannot be
 * used to reset anyone's password. Tokens are single use (deleted atomically
 * when redeemed) and MongoDB removes expired ones automatically.
 */
const passwordResetTokenSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true,
  },
  tokenHash: { type: String, required: true, unique: true },
  expiresAt: { type: Date, required: true, expires: 0 },
  createdAt: { type: Date, default: Date.now },
});

const PasswordResetToken = mongoose.model(
  "PasswordResetToken",
  passwordResetTokenSchema,
);

export default PasswordResetToken;
