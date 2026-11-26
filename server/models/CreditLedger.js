import mongoose from "mongoose";

/*
 * Append-only record of every credit movement: spends, refunds and
 * purchases. The balance on the User document is the source of truth for
 * spending; this ledger is the audit trail shown on the Credits page.
 *
 * dedupeKey is unique, so a refund or a purchase can be recorded at most once
 * even if the code path runs twice (webhook retries, restart recovery).
 */
const creditLedgerSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    type: {
      type: String,
      required: true,
      enum: ["text", "image", "refund", "purchase"],
    },
    // Negative for spending, positive for refunds and purchases.
    amount: { type: Number, required: true },
    balanceAfter: { type: Number },
    ref: { type: String, maxlength: 100 },
    dedupeKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

creditLedgerSchema.index({ userId: 1, createdAt: -1 });

const CreditLedger = mongoose.model("CreditLedger", creditLedgerSchema);

export default CreditLedger;
