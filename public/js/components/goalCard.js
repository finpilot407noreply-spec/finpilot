import { h } from '../core/dom.js';
import { api, SessionExpiredError } from '../core/api.js';
import { money, fmtDate } from '../core/format.js';
import { refresh, navigate } from '../core/router.js';
import { card } from './card.js';
import { progressBar } from './progressBar.js';
import { button } from './button.js';
import { input } from './field.js';

const TONES = ['mint', 'peach', 'lilac', 'yellow', 'sky'];

// One goal with progress, a "save this much" estimate, and an "Add to goal" action.
export function goalCard(goal, cur, index) {
  const error = h('p', { className: 'error' });
  const amountInput = input({ inputMode: 'decimal', placeholder: 'Amount' });

  async function addSavings() {
    error.textContent = '';
    try {
      await api(`/api/goals/${goal.id}/add`, { method: 'POST', body: { amount: amountInput.value } });
      await refresh();
    } catch (err) {
      if (err instanceof SessionExpiredError) return navigate('/login');
      error.textContent = err.message;
    }
  }

  async function removeGoal() {
    if (!confirm(`Delete the goal "${goal.name}"?`)) return;
    try {
      await api(`/api/goals/${goal.id}`, { method: 'DELETE' });
      await refresh();
    } catch (err) {
      if (err instanceof SessionExpiredError) return navigate('/login');
      error.textContent = err.message;
    }
  }

  const meta = goal.reached
    ? 'Goal reached.'
    : `Save ${money(goal.monthly_needed, cur, 0)} a month to reach this goal by ${fmtDate(goal.target_date)}.`;

  return card({ tone: TONES[index % TONES.length] },
    h('div', { className: 'cat-head' },
      h('h2', { textContent: goal.name }),
      h('span', { textContent: `${money(goal.saved_amount, cur)} of ${money(goal.target_amount, cur)}` })),
    progressBar(goal.saved_amount, goal.target_amount),
    h('p', { className: 'muted', textContent: meta }),
    h('div', { className: 'goal-actions' }, amountInput, button({ label: 'Add', variant: 'secondary', onClick: addSavings, block: false })),
    error,
    h('button', { type: 'button', className: 'link-btn', textContent: 'Delete goal', on: { click: removeGoal } }));
}
