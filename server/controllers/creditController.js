import Stripe from "stripe";
import Transaction from "../models/Transaction.js";
import User from "../models/User.js";
import CreditLedger from "../models/CreditLedger.js";
import { config } from "../configs/env.js";
import { fail, handle } from "../utils/http.js";

/*
 * Plan features describe only what the app actually does: every plan gets
 * the same models and features, and credits are what differ. (The previous
 * lists promised pro models, faster responses and VIP support, none of which
 * exist.)
 */
export const plans = [
  {
    _id: "basic",
    name: "Basic",
    price: 10,
    credits: 100,
    features: [
      "100 credits",
      "Up to 100 text replies or 50 images",
      "All chat and image features",
    ],
  },
  {
    _id: "pro",
    name: "Pro",
    price: 20,
    credits: 500,
    features: [
      "500 credits",
      "Up to 500 text replies or 250 images",
      "All chat and image features",
    ],
  },
  {
    _id: "premium",
    name: "Premium",
    price: 30,
    credits: 1000,
    features: [
      "1,000 credits",
      "Up to 1,000 text replies or 500 images",
      "All chat and image features",
    ],
  },
];

/*
 * Stripe is created lazily so the server still starts when payments are not
 * configured. Only the payment routes fail in that case.
 */
let stripeClient = null;

const getStripe = () => {
  if (!config.stripeSecretKey) {
    throw fail(503, "Payments are not available right now.");
  }
  if (!stripeClient) stripeClient = new Stripe(config.stripeSecretKey);
  return stripeClient;
};

// Public, server-defined plan list. Prices and credit amounts are never read
// from the client.
const publicPlans = plans.map(({ _id, name, price, credits, features }) => ({
  _id,
  name,
  price,
  credits,
  features,
}));

// GET /api/credit/plan
export const getPlans = handle("Get plans", async (req, res) => {
  res.json({ success: true, plans: publicPlans });
});

// GET /api/credit/history
export const getCreditHistory = handle("Credit history", async (req, res) => {
  const entries = await CreditLedger.find({ userId: req.user._id })
    .sort({ createdAt: -1 })
    .limit(50)
    .select("type amount balanceAfter createdAt -_id")
    .lean();

  res.json({ success: true, entries });
});

/*
 * Stripe redirects back to the web app. The origin is taken from the CORS
 * allowlist rather than from the request, so the redirect can never be
 * pointed at another site.
 */
const redirectOrigin = (req) => {
  const origin = req.headers.origin?.replace(/\/+$/, "");
  return origin && config.allowedOrigins.includes(origin) ? origin : config.clientUrl;
};

// POST /api/credit/purchase   { planId }
export const purchasePlan = handle("Purchase", async (req, res) => {
  // Master accounts have unlimited credits - make an accidental charge impossible.
  if (req.user.isMaster) {
    throw fail(400, "Your account has unlimited credits - no purchase needed.");
  }

  const plan = plans.find((p) => p._id === req.body?.planId);
  if (!plan) throw fail(400, "Invalid plan");

  const stripe = getStripe();

  const transaction = await Transaction.create({
    userId: req.user._id,
    planId: plan._id,
    amount: plan.price,
    credits: plan.credits,
    isPaid: false,
  });

  const origin = redirectOrigin(req);

  const session = await stripe.checkout.sessions.create({
    line_items: [
      {
        price_data: {
          currency: "usd",
          unit_amount: plan.price * 100,
          product_data: { name: plan.name },
        },
        quantity: 1,
      },
    ],
    mode: "payment",
    success_url: `${origin}/loading`,
    cancel_url: `${origin}/credits`,
    metadata: {
      transactionId: transaction._id.toString(),
      appId: "fastgpt",
    },
    expires_at: Math.floor(Date.now() / 1000) + 30 * 60,
  });

  res.json({ success: true, url: session.url });
});

/*
 * Stripe webhook - the ONLY place credits are added for a purchase.
 *
 * Mounted in server.js with a raw body parser because the signature is
 * computed over the raw payload. Unsigned events are always rejected: the
 * old fallback accepted them when STRIPE_WEBHOOK_SECRET was missing, which
 * let anyone who could reach the server post a fake "payment completed"
 * event.
 */
export const stripeWebhook = async (req, res) => {
  if (!config.stripeSecretKey || !config.stripeWebhookSecret) {
    console.error("Stripe webhook rejected: STRIPE_WEBHOOK_SECRET is not configured");
    return res.status(503).json({ received: false });
  }

  let event;
  try {
    event = getStripe().webhooks.constructEvent(
      req.body,
      req.headers["stripe-signature"],
      config.stripeWebhookSecret,
    );
  } catch (error) {
    console.error("Stripe webhook signature verification failed");
    return res.status(400).json({ received: false });
  }

  try {
    if (
      event.type === "checkout.session.completed" ||
      event.type === "checkout.session.async_payment_succeeded"
    ) {
      const session = event.data.object;
      const transactionId = session.metadata?.transactionId;

      if (
        session.metadata?.appId !== "fastgpt" ||
        typeof transactionId !== "string" ||
        !/^[a-f\d]{24}$/i.test(transactionId) ||
        session.payment_status !== "paid"
      ) {
        return res.json({ received: true });
      }

      /*
       * Only an unpaid transaction is flipped to paid, in one atomic update.
       * Stripe retries webhooks, so this guard keeps crediting idempotent.
       */
      const transaction = await Transaction.findOneAndUpdate(
        { _id: transactionId, isPaid: false },
        { isPaid: true },
        { returnDocument: "after" },
      );

      if (transaction) {
        const user = await User.findOneAndUpdate(
          { _id: transaction.userId },
          { $inc: { credits: transaction.credits } },
          { returnDocument: "after", projection: { credits: 1 } },
        );
        await CreditLedger.create({
          userId: transaction.userId,
          type: "purchase",
          amount: transaction.credits,
          balanceAfter: user?.credits,
          ref: transaction._id.toString(),
          dedupeKey: `purchase:${transaction._id}`,
        }).catch((error) => {
          if (error?.code !== 11000) console.error("Ledger write failed:", error.message);
        });
        console.log(`Credited purchase ${transaction._id}`);
      }
    }

    res.json({ received: true });
  } catch (error) {
    console.error("Stripe webhook handling failed:", error.message);
    res.status(500).json({ received: false });
  }
};
