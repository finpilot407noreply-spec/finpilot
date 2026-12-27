// Razorpay: creates orders and checks signatures. Supports UPI, cards, net banking and wallets
// (which methods appear at checkout is set in the Razorpay dashboard).
const crypto = require('crypto');
const { config } = require('../config');
const { HttpError } = require('../lib/httpError');

function enabled() {
  return Boolean(config.razorpay.keyId && config.razorpay.keySecret);
}

async function createOrder({ amountMinor, receipt, notes }) {
  if (!enabled()) throw new HttpError(503, 'Online payment is not set up yet.');
  const auth = Buffer.from(`${config.razorpay.keyId}:${config.razorpay.keySecret}`).toString('base64');

  let response;
  try {
    response = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: amountMinor, currency: 'INR', receipt, notes }),
    });
  } catch (err) {
    console.error('[razorpay] network error:', err.message);
    throw new HttpError(502, 'Could not start the payment. Please try again.');
  }
  if (!response.ok) {
    console.error(`[razorpay] order creation failed with ${response.status}:`, (await response.text()).slice(0, 300));
    throw new HttpError(502, 'Could not start the payment. Please try again.');
  }
  return response.json();
}

function safeEqualHex(a, b) {
  const left = Buffer.from(String(a || ''), 'utf8');
  const right = Buffer.from(String(b || ''), 'utf8');
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

// Checks the signature Razorpay Checkout returns after a successful payment.
function verifyCheckoutSignature({ orderId, paymentId, signature }) {
  const expected = crypto.createHmac('sha256', config.razorpay.keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  return safeEqualHex(expected, signature);
}

// Checks the signature on a webhook. rawBody must be the exact bytes Razorpay sent.
function verifyWebhookSignature(rawBody, signature) {
  if (!config.razorpay.webhookSecret) return false;
  const expected = crypto.createHmac('sha256', config.razorpay.webhookSecret).update(rawBody).digest('hex');
  return safeEqualHex(expected, signature);
}

module.exports = { enabled, createOrder, verifyCheckoutSignature, verifyWebhookSignature };
