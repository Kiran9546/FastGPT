import Transaction from "../models/Transaction.js";
import User from "../models/User.js";
import Stripe from "stripe";

export const plans = [
  {
    _id: "basic",
    name: "Basic",
    price: 10,
    credits: 100,
    features: [
      "100 text generations",
      "50 image generations",
      "Standard support",
      "Access to basic models",
    ],
  },
  {
    _id: "pro",
    name: "Pro",
    price: 20,
    credits: 500,
    features: [
      "500 text generations",
      "200 image generations",
      "Priority support",
      "Access to pro models",
      "Faster response time",
    ],
  },
  {
    _id: "premium",
    name: "Premium",
    price: 30,
    credits: 1000,
    features: [
      "1000 text generations",
      "500 image generations",
      "24/7 VIP support",
      "Access to premium models",
      "Dedicated account manager",
    ],
  },
];

/*
 * Stripe is created lazily so the whole server does not crash at import time
 * when STRIPE_SECRET_KEY is missing. Only the payment routes fail in that case.
 */
let stripeClient = null;

const getStripe = () => {
  if (!process.env.STRIPE_SECRET_KEY) {
    throw new Error("Payments are not configured (STRIPE_SECRET_KEY missing)");
  }
  if (!stripeClient) {
    stripeClient = new Stripe(process.env.STRIPE_SECRET_KEY);
  }
  return stripeClient;
};

//Api controller for getting all plans
export const getPlans = async (req, res) => {
  try {
    res.json({ success: true, plans });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

//Api controller for purchasing a plan
export const purchasePlan = async (req, res) => {
  try {
    const { planId } = req.body;
    const userId = req.user._id;

    /*
     * Master accounts already have unlimited credits, so there is nothing to
     * buy. Short-circuit before a Stripe session exists to make an accidental
     * charge impossible.
     */
    if (req.user.isMaster) {
      return res.json({
        success: false,
        message: "Your account has unlimited credits - no purchase needed.",
      });
    }

    const plan = plans.find((plan) => plan._id === planId);

    if (!plan) {
      return res.json({ success: false, message: "Invalid Plan" });
    }

    const stripe = getStripe();

    //Create new Transaction
    const transaction = await Transaction.create({
      userId: userId,
      planId: plan._id,
      amount: plan.price,
      credits: plan.credits,
      isPaid: false,
    });

    const origin = req.headers.origin || process.env.CLIENT_URL;

    if (!origin) {
      return res.json({
        success: false,
        message: "Unable to determine the redirect origin",
      });
    }

    const session = await stripe.checkout.sessions.create({
      line_items: [
        {
          price_data: {
            currency: "usd",
            unit_amount: plan.price * 100,
            product_data: {
              name: plan.name,
            },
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
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

/*
 * Stripe webhook.
 *
 * Without this the checkout session completes but the user is never credited,
 * so purchased credits silently disappear. Mounted in server.js with a RAW
 * body parser because the signature is computed over the raw payload.
 */
export const stripeWebhook = async (req, res) => {
  let event;

  try {
    const stripe = getStripe();
    const signature = req.headers["stripe-signature"];
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

    if (webhookSecret) {
      event = stripe.webhooks.constructEvent(req.body, signature, webhookSecret);
    } else {
      // Local development fallback when no webhook secret is configured.
      console.warn(
        "STRIPE_WEBHOOK_SECRET is not set - accepting the webhook without signature verification",
      );
      event = JSON.parse(req.body.toString("utf8"));
    }
  } catch (error) {
    console.error("Stripe webhook verification failed:", error.message);
    return res.status(400).send(`Webhook Error: ${error.message}`);
  }

  try {
    if (
      event.type === "checkout.session.completed" ||
      event.type === "checkout.session.async_payment_succeeded"
    ) {
      const session = event.data.object;
      const transactionId = session.metadata?.transactionId;
      const appId = session.metadata?.appId;

      if (appId !== "fastgpt" || !transactionId) {
        return res.json({ received: true });
      }

      /*
       * Only credit a transaction that is still unpaid. Stripe retries
       * webhooks, so this guard keeps the operation idempotent.
       */
      const transaction = await Transaction.findOneAndUpdate(
        { _id: transactionId, isPaid: false },
        { isPaid: true },
        { new: true },
      );

      if (transaction) {
        await User.updateOne(
          { _id: transaction.userId },
          { $inc: { credits: transaction.credits } },
        );
        console.log(
          `Credited ${transaction.credits} credits to user ${transaction.userId}`,
        );
      }
    }

    res.json({ received: true });
  } catch (error) {
    console.error("Stripe webhook handling failed:", error.message);
    res.status(500).json({ received: false, message: error.message });
  }
};
