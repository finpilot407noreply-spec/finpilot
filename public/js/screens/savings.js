import { h } from '../core/dom.js';
import { api } from '../core/api.js';
import { money, monthLabel, pct } from '../core/format.js';
import { EXPENSE_CATEGORIES } from '../core/constants.js';
import { topbar } from '../components/topbar.js';
import { card } from '../components/card.js';
import { plainBar } from '../components/progressBar.js';
import { emptyState } from '../components/emptyState.js';
import { reportActions } from '../components/reportActions.js';

function suggestionText(s, cur) {
  switch (s.kind) {
    case 'deficit':
      return `Spending was ${money(s.amount, cur)} more than income this month. Reducing spending is the quickest fix.`;
    case 'over_limit':
      return `${s.category} is ${money(s.amount, cur)} over its limit (${s.percent}% above). Keeping it within the limit would save ${money(s.amount, cur)}.`;
    case 'rising':
      return `${s.category} is up ${s.percent}% on last month, ${money(s.amount, cur)} more. Check whether these were one-off costs.`;
    case 'discretionary':
      return `Shopping and Entertainment together are ${s.percent}% of this month's spending (${money(s.amount, cur)}). These are often the easiest to cut back.`;
    case 'top':
      return `${s.category} is your largest spend this month at ${money(s.amount, cur)} (${s.percent}% of expenses). It is the best place to look first.`;
    default:
      return '';
  }
}

// Savings dashboard: income minus spending, month by month and overall, plus where to save.
export async function render() {
  const data = await api('/api/savings');
  const cur = data.currency;
  const o = data.overall;
  const hasData = data.months.some((m) => m.income > 0 || m.expense > 0);

  const children = [
    topbar('Savings', '#/home'),
    h('p', { className: 'muted', textContent: `Tracking since ${monthLabel(data.start_month)}` }),
  ];

  if (!hasData) {
    children.push(emptyState('Add income and expenses to see your savings.'));
    return { tab: null, nodes: [h('section', { className: 'stack-lg' }, ...children)] };
  }

  children.push(card({ tone: 'mint' },
    h('span', { className: 'label', textContent: 'Total saved' }),
    h('span', { className: `figure-xl ${o.saved >= 0 ? 'pos' : 'neg'}`, textContent: money(o.saved, cur, 0) }),
    h('span', { className: 'muted', textContent: `Income ${money(o.income, cur, 0)} · Spending ${money(o.expense, cur, 0)}` }),
    h('span', { className: 'muted', textContent: `Savings rate: ${o.savings_rate != null ? `${o.savings_rate}%` : 'not available yet'}` }),
    h('span', { className: 'muted', textContent: `Saved toward goals: ${money(o.goal_saved, cur, 0)}` })));

  children.push(h('h2', { textContent: 'Month by month' }));
  children.push(h('div', { className: 'row-list' }, ...data.months.map((m) => h('div', { className: 'row static' },
    h('span', { className: 'row__text' },
      h('span', { className: 'row__title', textContent: monthLabel(m.month) }),
      h('span', { className: 'row__sub', textContent: `Income ${money(m.income, cur, 0)} · Expenses ${money(m.expense, cur, 0)}` })),
    h('span', { className: 'row__end' },
      h('span', {
        className: `amount ${m.saved >= 0 ? 'amount--in' : 'amount--out'}`,
        textContent: (m.saved >= 0 ? '+' : '−') + money(Math.abs(m.saved), cur, 0),
      }),
      m.savings_rate != null ? h('span', { className: 'row__sub', textContent: `${m.savings_rate}% saved` }) : null)))));

  const c = data.current;
  const spent = EXPENSE_CATEGORIES
    .filter((cat) => c.by_category[cat] > 0)
    .sort((a, b) => c.by_category[b] - c.by_category[a]);

  children.push(h('h2', { textContent: `Where ${monthLabel(data.current_month)} went` }));
  if (!spent.length) {
    children.push(h('p', { className: 'muted', textContent: 'No spending recorded this month.' }));
  } else {
    children.push(card({ tone: 'white' }, ...spent.map((cat) => {
      const amount = c.by_category[cat];
      const share = pct(amount, c.expense);
      return h('div', { className: 'cat' },
        h('div', { className: 'cat-head' },
          h('span', { textContent: cat }),
          h('span', { textContent: `${money(amount, cur)} · ${share}%` })),
        plainBar(share));
    })));
  }

  children.push(h('h2', { textContent: 'Where you could save' }));
  if (!data.suggestions.length) {
    children.push(h('p', { className: 'muted', textContent: 'Nothing stands out this month. Keep tracking to see patterns.' }));
  } else {
    if (data.potential_saving > 0) {
      children.push(card({ tone: 'yellow' },
        h('span', { className: 'label', textContent: 'Potential saving this month, if spending stays within limits' }),
        h('span', { className: 'figure', textContent: money(data.potential_saving, cur, 0) })));
    }
    data.suggestions.forEach((s) => {
      children.push(card({ tone: 'peach' }, h('p', { className: 'suggestion', textContent: suggestionText(s, cur) })));
    });
  }

  children.push(reportActions('savings'));
  return { tab: null, nodes: [h('section', { className: 'stack-lg' }, ...children)] };
}
