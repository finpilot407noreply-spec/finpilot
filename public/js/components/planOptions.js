import { h } from '../core/dom.js';
import { api, SessionExpiredError } from '../core/api.js';
import { session } from '../core/session.js';
import { refresh } from '../core/router.js';
import { button } from './button.js';
import { card } from './card.js';

const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const TONES = ['white', 'mint', 'lilac', 'peach'];
const CHECKOUT_SCRIPT = 'https://checkout.razorpay.com/v1/checkout.js';

// Loads Razorpay Checkout once. It shows UPI, cards, net banking and wallets.
function loadCheckout() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = CHECKOUT_SCRIPT;
    script.onload = resolve;
    script.onerror = () => reject(new Error('The payment page could not load. Check your connection and try again.'));
    document.head.append(script);
  });
}

function fail(err, onError) {
  if (err instanceof SessionExpiredError) {
    location.hash = '#/login';
    return;
  }
  onError(err.message);
}

// Opens Razorpay Checkout for a plan. onError gets a message to show.
export async function startCheckout(plan, onError) {
  try {
    const order = await api('/api/payments/orders', { method: 'POST', body: { plan } });
    await loadCheckout();
    const checkout = new window.Razorpay({
      key: order.key_id,
      amount: order.amount,
      currency: order.currency,
      order_id: order.order_id,
      name: 'FinPilot',
      description: `${order.plan_name} plan, 12 months`,
      prefill: order.prefill,
      theme: { color: '#14866D' },
      handler: async (response) => {
        try {
          const result = await api('/api/payments/verify', {
            method: 'POST',
            body: {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            },
          });
          session.user = { ...session.user, ...result.user };
          await refresh();
        } catch (err) { fail(err, onError); }
      },
    });
    checkout.on('payment.failed', () => {
      onError('The payment did not go through. You have not been charged for this plan. Please try again.');
    });
    checkout.open();
  } catch (err) {
    fail(err, onError);
  }
}

// Switches plan directly. Only available in the test build.
async function switchForTesting(plan, onError) {
  try {
    const result = await api('/api/subscription/test-activate', { method: 'POST', body: { plan } });
    session.user = { ...session.user, ...result.user };
    await refresh();
  } catch (err) { fail(err, onError); }
}

function actionFor(p, data, onError) {
  if (p.key === data.current) {
    return button({ label: 'Current plan', variant: 'secondary', disabled: true, block: true });
  }
  if (p.key !== 'free' && data.payments_enabled) {
    return button({ label: `Subscribe to ${p.name}`, onClick: () => startCheckout(p.key, onError) });
  }
  if (data.test_switch) {
    return button({ label: `Switch to ${p.name} (test)`, variant: 'secondary', onClick: () => switchForTesting(p.key, onError) });
  }
  return button({ label: 'Coming soon', variant: 'secondary', disabled: true });
}

// One plan. compact: just the name, price and action (used inside other screens).
export function planCard(p, data, index, { compact = false, onError = () => {} } = {}) {
  const monthly = p.price_year ? Math.round(p.price_year / 12) : 0;
  const header = h('div', { className: 'plan-head' },
    h('h2', { textContent: p.name }),
    p.key === 'plus' ? h('span', { className: 'badge', textContent: 'Recommended' }) : null,
    p.key === data.current ? h('span', { className: 'badge badge--dark', textContent: 'Current' }) : null);
  const price = h('div', { className: 'price' },
    h('span', { className: 'figure', textContent: p.price_year ? rupees.format(p.price_year) : '₹0' }),
    h('span', { className: 'muted', textContent: p.price_year ? ' per year' : ' forever' }));

  if (compact) {
    return card({ tone: TONES[index % TONES.length] }, header, price,
      p.price_year ? h('p', { className: 'muted', textContent: `About ${rupees.format(monthly)} a month` }) : null,
      actionFor(p, data, onError));
  }

  return card({ tone: TONES[index % TONES.length] }, header,
    h('p', { className: 'muted', textContent: p.tagline }),
    price,
    p.price_year ? h('p', { className: 'muted', textContent: `About ${rupees.format(monthly)} a month` }) : null,
    h('ul', { className: 'features' },
      ...p.features.map((f) => {
        const soon = typeof f === 'object' && f.soon;
        const text = typeof f === 'string' ? f : f.text;
        return h('li', { className: soon ? 'feature feature--soon' : 'feature' },
          h('span', { textContent: text }),
          soon ? h('span', { className: 'soon', textContent: 'Coming soon' }) : null);
      })),
    actionFor(p, data, onError));
}

// Compact plan cards for a locked feature. The feature decides which plans are offered.
export async function lockedPlanCards(feature, currentKey) {
  const plans = await api('/api/plans');
  const offered = feature === 'assistant' ? ['pro', 'family'] : ['plus', 'pro', 'family'];
  const error = h('p', { className: 'error', role: 'alert' });
  const onError = (message) => { error.textContent = message; };
  const shown = plans.plans.filter((p) => offered.includes(p.key));
  return [
    ...shown.map((p, i) => planCard(p, { ...plans, current: currentKey || plans.current }, i, { compact: true, onError })),
    error,
  ];
}
