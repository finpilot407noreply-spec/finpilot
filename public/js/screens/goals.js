import { h } from '../core/dom.js';
import { api, SessionExpiredError } from '../core/api.js';
import { session } from '../core/session.js';
import { navigate, refresh } from '../core/router.js';
import { tomorrowISO } from '../core/format.js';
import { topbar } from '../components/topbar.js';
import { card } from '../components/card.js';
import { button } from '../components/button.js';
import { field, input } from '../components/field.js';
import { emptyState } from '../components/emptyState.js';
import { goalCard } from '../components/goalCard.js';

// Goals: target amount and date, progress, and a simple monthly saving estimate.
export async function render() {
  const cur = session.user.currency;
  const data = await api('/api/goals');
  const error = h('p', { className: 'error' });

  const nameInput = input({ id: 'goal-name', maxLength: 60, placeholder: 'Goal name' });
  const targetInput = input({ id: 'goal-target', inputMode: 'decimal', placeholder: '0.00' });
  const dateInput = input({ id: 'goal-date', type: 'date', min: tomorrowISO() });

  const createButton = button({
    label: 'Create goal',
    onClick: async () => {
      error.textContent = '';
      createButton.disabled = true;
      try {
        await api('/api/goals', {
          method: 'POST',
          body: { name: nameInput.value, target_amount: targetInput.value, target_date: dateInput.value },
        });
        await refresh();
      } catch (err) {
        if (err instanceof SessionExpiredError) return navigate('/login');
        error.textContent = err.message;
        createButton.disabled = false;
      }
    },
  });

  const goalList = data.goals.length
    ? data.goals.map((g, i) => goalCard(g, cur, i))
    : [emptyState('You have no goals yet. Create one below.')];

  return {
    tab: 'goals',
    nodes: [
      h('section', { className: 'stack-lg' },
        topbar('Goals'),
        h('p', { className: 'muted', textContent: 'Track your savings toward each goal.' }),
        ...goalList,
        card({ tone: 'white' },
          h('h2', { textContent: 'Create a goal' }),
          field('Goal name', nameInput),
          field(`Target amount (${cur})`, targetInput),
          field('Target date', dateInput),
          error,
          createButton)),
    ],
  };
}
