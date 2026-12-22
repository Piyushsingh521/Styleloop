import Stripe from "stripe";
import { Router } from "express";
import { hosted, query, wrap } from "./db.js";
import { transaction, usage } from "./jobs.js";
const {
  STRIPE_SECRET_KEY,
  STRIPE_WEBHOOK_SECRET,
  STRIPE_PRICE_ID,
  APP_URL,
  ADMIN_USER_ID,
} = process.env;
const stripe =
  hosted && STRIPE_SECRET_KEY && STRIPE_WEBHOOK_SECRET && STRIPE_PRICE_ID
    ? new Stripe(STRIPE_SECRET_KEY, { timeout: 8000, maxNetworkRetries: 1 })
    : null;
export function entitled(subs, price) {
  return subs.find(
    (s) =>
      ["active", "trialing"].includes(s.status) &&
      s.items.data.some((i) => i.price.id === price),
  );
}
export const webhook = wrap(async (req, res) => {
  if (!stripe) return res.sendStatus(404);
  let event;
  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      req.get("stripe-signature"),
      STRIPE_WEBHOOK_SECRET,
    );
  } catch {
    return res.sendStatus(400);
  }
  if (
    [
      "customer.subscription.created",
      "customer.subscription.updated",
      "customer.subscription.deleted",
    ].includes(event.type)
  ) {
    const customer = event.data.object.customer;
    await transaction(async (run) => {
      const [row] = await run(
        "SELECT owner FROM styleloop.subscriptions WHERE customer=$1 FOR UPDATE",
        [customer],
      );
      if (!row) return;
      // Read current state so retries and out-of-order events converge.
      const subs = await stripe.subscriptions.list({ customer, limit: 100 });
      const plan = entitled(subs.data, STRIPE_PRICE_ID);
      await run(
        "UPDATE styleloop.subscriptions SET subscription=$2,active=$3,updated=$4 WHERE customer=$1",
        [customer, plan?.id || null, !!plan, event.created],
      );
    });
  }
  res.sendStatus(204);
});
export const billing = Router();
billing.use((req, res, next) => (hosted ? next() : res.sendStatus(404)));
billing.get(
  "/",
  wrap(async (req, res) => {
    const [row] = await query(
      "SELECT active FROM styleloop.subscriptions WHERE owner=$1",
      [req.owner],
    );
    const totals =
      req.owner === ADMIN_USER_ID
        ? await query(
            "SELECT event,sum(count)::int AS total FROM styleloop.metrics WHERE day>=CURRENT_DATE-6 GROUP BY event",
          )
        : undefined;
    res.json({
      enabled: !!stripe,
      pro: !!row?.active,
      totals,
      ...(await usage(req.owner)),
    });
  }),
);
billing.post(
  "/",
  wrap(async (req, res) => {
    if (!stripe) return res.sendStatus(404);
    const owner = req.owner;
    let [row] = await query(
      "SELECT customer FROM styleloop.subscriptions WHERE owner=$1",
      [owner],
    );
    if (!row) {
      const c = await stripe.customers.create(
        { metadata: { owner } },
        { idempotencyKey: "customer-" + owner },
      );
      [row] = await query(
        "INSERT INTO styleloop.subscriptions(owner,customer) VALUES($1,$2) ON CONFLICT(owner) DO UPDATE SET owner=EXCLUDED.owner RETURNING customer",
        [owner, c.id],
      );
    }
    const { customer } = row;
    const subs = await stripe.subscriptions.list({ customer, limit: 100 });
    const home = new URL("/", APP_URL).href;
    const session = subs.data.some((s) =>
      s.items.data.some((i) => i.price.id === STRIPE_PRICE_ID),
    )
      ? await stripe.billingPortal.sessions.create({
          customer,
          return_url: home,
        })
      : await stripe.checkout.sessions.create(
          {
            mode: "subscription",
            customer,
            line_items: [{ price: STRIPE_PRICE_ID, quantity: 1 }],
            success_url: home,
            cancel_url: home,
          },
          {
            idempotencyKey:
              "checkout-" + customer + "-" + Math.floor(Date.now() / 1800000),
          },
        );
    res.json({ url: session.url });
  }),
);
