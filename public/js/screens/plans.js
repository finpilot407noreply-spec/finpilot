import { h } from '../core/dom.js';
import { api } from '../core/api.js';
import { topbar } from '../components/topbar.js';
import { planCard } from '../components/planOptions.js';

// Subscription plans only. Paid plans open Razorpay Checkout (UPI, cards, net banking, wallets).
export async function render() {
  const data = await api('/api/plans');
  const error = h('p', { className: 'error', role: 'alert' });
  const onError = (message) => { error.textContent = message; };

  const notice = data.payments_enabled
    ? 'Pay securely with UPI, debit or credit cards, net banking or wallets. A paid plan lasts 12 months.'
    : data.test_switch
      ? 'Test build: plans can be switched without payment.'
      : 'Online payment is coming soon. The Free plan is available now.';

  return {
    tab: null,
    nodes: [
      h('section', { className: 'stack-lg' },
        topbar('Plans', '#/home'),
        h('p', { className: 'muted', textContent: 'Choose the plan that fits how you manage your money. Each plan includes everything in the plans before it.' }),
        h('p', { className: 'notice', textContent: notice }),
        ...data.plans.map((p, i) => planCard(p, data, i, { onError })),
        error),
    ],
  };
}
