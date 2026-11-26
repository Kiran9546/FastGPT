import mongoose from "mongoose";
import User from "../models/User.js";
import CreditLedger from "../models/CreditLedger.js";

/*
 * All credit movement goes through here.
 *
 * Costs are fixed on the server; nothing the client sends can change them.
 *
 * Spending is reserved BEFORE the AI provider is called, with a single
 * conditional update: the balance is decremented only if it still covers the
 * cost at that instant. Concurrent requests therefore cannot overspend - the
 * old "check, call the model, then deduct" flow let ten parallel requests all
 * pass a check that only one of them could afford.
 */

export const COSTS = Object.freeze({ text: 1, image: 2 });

/*
 * Returns { charged, balance } or null when the user cannot afford it.
 * Master accounts are never charged.
 */
export const reserveCredits = async (user, type, ref) => {
  const cost = COSTS[type];
  if (!cost) throw new Error(`Unknown credit type: ${type}`);

  if (user.isMaster) return { charged: 0, balance: user.credits };

  const updated = await User.findOneAndUpdate(
    // Server-built operator: marked trusted so sanitizeFilter keeps it.
    { _id: user._id, credits: mongoose.trusted({ $gte: cost }) },
    { $inc: { credits: -cost } },
    { returnDocument: "after", projection: { credits: 1 } },
  );

  if (!updated) return null;

  // The ledger is the audit trail; a failure to write it must not undo a
  // charge the user has already been given service for.
  CreditLedger.create({
    userId: user._id,
    type,
    amount: -cost,
    balanceAfter: updated.credits,
    ref,
  }).catch((error) => console.error("Ledger write failed:", error.message));

  return { charged: cost, balance: updated.credits };
};

/*
 * Gives back a reservation exactly once per refundKey. The ledger row is
 * written first with a unique key: if it already exists, this refund has
 * already happened and the balance is left alone.
 */
export const refundCredits = async (userId, amount, refundKey) => {
  if (!amount || amount <= 0) return false;

  try {
    await CreditLedger.create({
      userId,
      type: "refund",
      amount,
      ref: refundKey,
      dedupeKey: `refund:${refundKey}`,
    });
  } catch (error) {
    if (error?.code === 11000) return false; // already refunded
    throw error;
  }

  const updated = await User.findOneAndUpdate(
    { _id: userId },
    { $inc: { credits: amount } },
    { returnDocument: "after", projection: { credits: 1 } },
  );

  if (updated) {
    CreditLedger.updateOne(
      { dedupeKey: `refund:${refundKey}` },
      { $set: { balanceAfter: updated.credits } },
    ).catch(() => {});
  }

  return true;
};

export const currentBalance = async (userId) => {
  const user = await User.findById(userId, { credits: 1, isMaster: 1 });
  return user ? { credits: user.credits, isMaster: Boolean(user.isMaster) } : null;
};
