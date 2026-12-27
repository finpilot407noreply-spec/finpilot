import { h } from '../core/dom.js';
import { api } from '../core/api.js';
import { topbar } from '../components/topbar.js';
import { linkButton } from '../components/button.js';
import { emptyState } from '../components/emptyState.js';
import { txnRow } from '../components/txnRow.js';
import { dayLabel } from '../core/format.js';

const FILTERS = [['all', 'All'], ['income', 'Income'], ['expense', 'Expenses']];

// Income and expenses, newest first, grouped by day. Filter with the segmented control.
export async function render({ query }) {
  const filter = ['income', 'expense'].includes(query.filter) ? query.filter : 'all';
  const list = (await api('/api/transactions')).transactions;
  const shown = list.filter((t) => filter === 'all' || t.type === filter);

  const segment = h('nav', { className: 'segment', 'aria-label': 'Filter' },
    FILTERS.map(([key, label]) => h('a', {
      href: `#/activity?filter=${key}`,
      className: `segment__item${filter === key ? ' segment__item--on' : ''}`,
      textContent: label,
    })));

  const children = [
    topbar('Activity'),
    segment,
    h('div', { className: 'actions actions--row' },
      linkButton({ label: 'Add expense', href: '#/transactions/new?type=expense', block: true }),
      linkButton({ label: 'Add income', href: '#/transactions/new?type=income', variant: 'secondary', block: true })),
  ];

  if (!shown.length) {
    children.push(emptyState(list.length
      ? 'No transactions match this filter.'
      : 'No transactions yet. Add income or an expense to get started.'));
  } else {
    const groups = new Map();
    shown.forEach((t) => {
      if (!groups.has(t.date)) groups.set(t.date, []);
      groups.get(t.date).push(t);
    });
    groups.forEach((items, date) => {
      children.push(h('div', { className: 'day', textContent: dayLabel(date) }));
      children.push(h('div', { className: 'row-list' }, ...items.map(txnRow)));
    });
  }

  return { tab: 'activity', nodes: [h('section', { className: 'stack-lg' }, ...children)] };
}
