import { h } from '../core/dom.js';
import { money } from '../core/format.js';
import { CATEGORY_TONE } from '../core/constants.js';

// One transaction in a list. Tapping it opens the edit screen.
export function txnRow(t) {
  const income = t.type === 'income';
  const title = t.merchant || t.category;
  // The title already shows the category when there is no merchant, so don't repeat it.
  const sub = [t.merchant ? t.category : null, t.note].filter(Boolean).join(' · ');
  return h('a', { href: `#/transactions/${t.id}`, className: 'row' },
    h('span', { className: `dot dot--${CATEGORY_TONE[t.category] || 'muted'}` }),
    h('span', { className: 'row__text' },
      h('span', { className: 'row__title', textContent: title }),
      sub ? h('span', { className: 'row__sub', textContent: sub }) : null),
    h('span', {
      className: income ? 'amount amount--in' : 'amount',
      textContent: (income ? '+' : '−') + money(t.amount, t.currency),
    }));
}
