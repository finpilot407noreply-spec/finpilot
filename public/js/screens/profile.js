import { h } from '../core/dom.js';
import { session } from '../core/session.js';
import { fmtDate } from '../core/format.js';
import { logout } from '../core/actions.js';
import { topbar } from '../components/topbar.js';
import { card } from '../components/card.js';
import { button, linkButton } from '../components/button.js';

const PLAN_NAMES = { free: 'Free', plus: 'Plus', pro: 'Pro', family: 'Family' };

// View profile: account details, current plan, and links to update the profile or change plan.
export function render() {
  const me = session.user;
  const planName = PLAN_NAMES[me.plan] || 'Free';
  const validUntil = me.plan !== 'free' && me.plan_expires_at
    ? `Valid until ${fmtDate(me.plan_expires_at.slice(0, 10))}`
    : 'Free plan';

  return {
    tab: null,
    nodes: [
      h('section', { className: 'stack-lg' },
        topbar('Profile', '#/home'),
        card({ tone: 'peach' },
          h('span', { className: 'avatar', textContent: (me.name || '?').charAt(0).toUpperCase() }),
          h('span', { className: 'figure-small', textContent: me.name }),
          h('span', { className: 'muted', textContent: me.email })),
        card({ tone: 'white' },
          detailRow('Currency', me.currency),
          detailRow('Plan', `${planName} · ${validUntil}`),
          detailRow('Member since', fmtDate(me.created_at.slice(0, 10)))),
        linkButton({ label: 'Update profile', href: '#/profile/edit' }),
        linkButton({ label: 'Subscription plan', href: '#/plans', variant: 'secondary' }),
        button({ label: 'Log out', variant: 'danger', onClick: logout })),
    ],
  };
}

function detailRow(label, value) {
  return h('div', { className: 'detail' },
    h('span', { className: 'label', textContent: label }),
    h('span', { className: 'detail__value', textContent: value }));
}
