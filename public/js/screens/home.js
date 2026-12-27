import { h } from '../core/dom.js';
import { api } from '../core/api.js';
import { session } from '../core/session.js';
import { money } from '../core/format.js';
import { linkButton } from '../components/button.js';
import { card } from '../components/card.js';
import { progressBar } from '../components/progressBar.js';
import { emptyState } from '../components/emptyState.js';
import { txnRow } from '../components/txnRow.js';

// Time-of-day greeting for the Home screen.
function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export async function render() {
  const me = session.user;
  const [home, list] = await Promise.all([api('/api/home'), api('/api/transactions')]);
  const cur = home.currency;
  const hasBudget = home.budget != null;
  const left = hasBudget ? Math.floor((home.budget - home.month_spent) / home.days_remaining) : null;

  const overBudget = hasBudget && left < 0;
  const figure = !hasBudget
    ? `${money(home.month_spent, cur, 0)} spent`
    : overBudget ? money(home.month_spent - home.budget, cur, 0) : money(left, cur, 0);

  const hero = card({ tone: 'yellow' },
    h('p', { className: 'eyebrow', textContent: `${greeting()}, ${me.name}` }),
    h('span', {
      className: 'label',
      textContent: !hasBudget ? 'This month' : overBudget ? 'Over budget' : 'Left to spend today',
    }),
    h('h1', { className: 'display', textContent: figure }),
    hasBudget
      ? h('p', { className: 'muted', textContent: `${money(home.month_spent, cur, 0)} of ${money(home.budget, cur, 0)} used this month` })
      : null,
    hasBudget
      ? progressBar(home.month_spent, home.budget)
      : linkButton({ label: 'Set budget', href: '#/budget', variant: 'secondary', block: false }));

  const tiles = h('div', { className: 'tiles' },
    card({ tone: 'mint' },
      h('span', { className: 'label', textContent: 'Spent today' }),
      h('span', { className: 'figure', textContent: money(home.today_spent, cur) })),
    card({ tone: 'peach' },
      h('span', { className: 'label', textContent: 'Balance this month' }),
      h('span', { className: `figure ${home.balance_month < 0 ? 'neg' : ''}`, textContent: money(home.balance_month, cur) }),
      h('span', { className: 'muted', textContent: `In ${money(home.income_month, cur, 0)} · Out ${money(home.month_spent, cur, 0)}` })));

  const shortcuts = h('div', { className: 'tiles' },
    card({ tone: 'lilac', onClick: () => { location.hash = '#/savings'; } },
      h('span', { className: 'label', textContent: 'Savings' }),
      h('span', { className: 'figure-small', textContent: 'View' })),
    card({ tone: 'sky', onClick: () => { location.hash = '#/weekly'; } },
      h('span', { className: 'label', textContent: 'Weekly summary' }),
      h('span', { className: 'figure-small', textContent: 'View' })));

  const actions = h('div', { className: 'actions' },
    linkButton({ label: 'Add expense', href: '#/transactions/new?type=expense' }),
    linkButton({ label: 'Add income', href: '#/transactions/new?type=income', variant: 'secondary' }),
    linkButton({ label: 'Ask the AI assistant', href: '#/assistant', variant: 'secondary' }));

  const recent = list.transactions.slice(0, 5);
  const recentSection = recent.length
    ? h('div', { className: 'stack' },
      h('div', { className: 'section-head' },
        h('h2', { textContent: 'Recent' }),
        h('a', { href: '#/activity', className: 'link', textContent: 'See all' })),
      h('div', { className: 'row-list' }, ...recent.map(txnRow)))
    : emptyState('No transactions yet. Add an expense to start tracking your spending.');

  return {
    tab: 'home',
    nodes: [
      h('section', { className: 'stack-lg' }, hero, tiles, shortcuts, actions, recentSection),
    ],
  };
}
