const express = require('express');
const payments = require('../db/payments');
const { requireAuth } = require('../middleware/auth');
const razorpay = require('../services/razorpay');
const { config } = require('../config');
const { PLANS, YEAR_MS } = require('../lib/plans');
const { publicUser } = require('../lib/publicShape');
const { ready } = require('../db/migrate');
const asyncRoute = require('../lib/asyncRoute');
const { HttpError } = require('../lib/httpError');

const router = express.Router();
const PAID_PLANS = ['plus', 'pro', 'family'];

// Step 1: create a Razorpay order for the chosen plan. The browser then opens Razorpay Checkout.
router.post('/payments/orders', requireAuth, asyncRoute(async (req, res) => {
  if (!razorpay.enabled()) throw new HttpError(503, 'Online payment is not set up yet.');
  const plan = String((req.body || {}).plan || '');
  if (!PAID_PLANS.includes(plan)) throw new HttpError(400, 'Please choose a paid plan.');

  const amountMinor = PLANS[plan].priceYear * 100; // paise
  const order = await razorpay.createOrder({
    amountMinor,
    receipt: `fp_${req.user.id.slice(0, 8)}_${Date.now()}`,
    notes: { user_id: req.user.id, plan },
  });
  await payments.createRecord(req.user.id, { plan, orderId: order.id, amountMinor, currency: 'INR' });

  res.status(201).json({
    key_id: config.razorpay.keyId,
    order_id: order.id,
    amount: amountMinor,
    currency: 'INR',
    plan,
    plan_name: PLANS[plan].name,
    prefill: { name: req.user.name, email: req.user.email },
  });
}));

// Step 2: the browser sends back the payment result. We check the signature before activating the plan.
router.post('/payments/verify', requireAuth, asyncRoute(async (req, res) => {
  const body = req.body || {};
  const orderId = String(body.razorpay_order_id || '');
  const paymentId = String(body.razorpay_payment_id || '');
  const signature = String(body.razorpay_signature || '');

  const payment = await payments.findByOrder(orderId);
  if (!payment || payment.user_id !== req.user.id) throw new HttpError(404, 'That payment was not found.');
  if (!razorpay.verifyCheckoutSignature({ orderId, paymentId, signature })) {
    throw new HttpError(400, 'The payment could not be verified. If money was taken, it will be reviewed.');
  }

  const result = await payments.activatePaidPlan(orderId, paymentId, new Date(Date.now() + YEAR_MS).toISOString());
  res.json({ user: publicUser(result.user), plan: payment.plan });
}));

// Webhook from Razorpay. Uses the raw request body for the signature check, so it is mounted before express.json.
async function webhook(req, res) {
  try {
    await ready();
    const signature = req.headers['x-razorpay-signature'];
    if (!razorpay.verifyWebhookSignature(req.body, signature)) {
      return res.status(400).json({ error: 'Invalid signature.' });
    }
    const event = JSON.parse(req.body.toString('utf8'));
    if (event.event === 'payment.captured' || event.event === 'order.paid') {
      const entity = event.payload.payment ? event.payload.payment.entity : null;
      const orderId = entity && entity.order_id;
      if (orderId) await payments.activatePaidPlan(orderId, entity.id, new Date(Date.now() + YEAR_MS).toISOString());
    }
    return res.json({ ok: true });
  } catch (err) {
    console.error('[razorpay] webhook failed:', err.message);
    return res.status(500).json({ error: 'Webhook could not be processed.' });
  }
}

module.exports = { router, webhook };
