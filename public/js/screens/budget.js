import { h } from '../core/dom.js';
import { api, SessionExpiredError } from '../core/api.js';
import { session } from '../core/session.js';
import { navigate, refresh } from '../core/router.js';
import { money } from '../core/format.js';
import { EXPENSE_CATEGORIES, CATEGORY_TONE } from '../core/constants.js';
import { topbar } from '../components/topbar.js';
import { card } from '../components/card.js';
import { button } from '../components/button.js';
import { field, input, select, option } from '../components/field.js';
import { progressBar } from '../components/progressBar.js';

const AMOUNT_PATTERN = /^\d+(\.\d{1,2})?$/;

// Monthly budget: a total, then a plan of categories. Each category is picked from a list,
// given a limit and an optional note, and added as a row in the plan.
export async function render() {
  const cur = session.user.currency;
  const data = await api('/api/budget');
  const spent = data.spent_by_category;
  const monthly = data.budget.monthly_total;

  // Working copy of the plan. Changes stay here until "Save budget" is pressed.
  let lines = data.budget.lines.map((l) => ({
    category: l.category,
    limit: (l.limit / 100).toFixed(2),
    note: l.note || '',
  }));

  const error = h('p', { className: 'error', role: 'alert' });
  const addError = h('p', { className: 'error' });

  const monthlyInput = input({
    id: 'monthly',
    inputMode: 'decimal',
    placeholder: '0.00',
    value: monthly != null ? (monthly / 100).toFixed(2) : '',
  });

  const categorySelect = select({ id: 'plan-category' });
  const limitInput = input({ id: 'plan-limit', inputMode: 'decimal', placeholder: '0.00' });
  const noteInput = input({ id: 'plan-note', maxLength: 120, placeholder: 'e.g. groceries only' });
  const planList = h('div', { className: 'plan' });
  const planTotal = h('p', { className: 'muted' });

  function freeCategories() {
    const used = new Set(lines.map((l) => l.category));
    return EXPENSE_CATEGORIES.filter((c) => !used.has(c));
  }

  // Fills the dropdown with the categories that are not in the plan yet.
  function refreshCategoryOptions() {
    const free = freeCategories();
    categorySelect.replaceChildren(
      option('', free.length ? 'Choose a category' : 'All categories are in your plan', true),
      ...free.map((c) => option(c, c)));
    const disabled = free.length === 0;
    categorySelect.disabled = disabled;
    limitInput.disabled = disabled;
    noteInput.disabled = disabled;
    addButton.disabled = disabled;
  }

  function addLine() {
    addError.textContent = '';
    const limit = limitInput.value.trim().replace(/,/g, '');
    if (!categorySelect.value) {
      addError.textContent = 'Choose a category to add.';
      return;
    }
    if (!AMOUNT_PATTERN.test(limit) || Number(limit) <= 0) {
      addError.textContent = 'Enter a limit greater than 0.';
      return;
    }
    lines.push({ category: categorySelect.value, limit, note: noteInput.value.trim() });
    limitInput.value = '';
    noteInput.value = '';
    renderPlan();
    refreshCategoryOptions();
  }

  function removeLine(category) {
    lines = lines.filter((l) => l.category !== category);
    renderPlan();
    refreshCategoryOptions();
  }

  function planRow(l) {
    const amountSpent = spent[l.category] || 0;
    const limitMinor = Math.round(Number(l.limit) * 100);
    return card({ className: 'plan-row' },
      h('div', { className: 'cat-head' },
        h('span', { className: 'plan-row__name' },
          h('span', { className: `dot dot--${CATEGORY_TONE[l.category] || 'muted'}` }),
          l.category),
        h('span', { textContent: `${money(amountSpent, cur)} of ${money(limitMinor, cur)}` })),
      progressBar(amountSpent, limitMinor),
      l.note ? h('p', { className: 'muted', textContent: l.note }) : null,
      h('button', { type: 'button', className: 'link-btn', textContent: 'Remove', on: { click: () => removeLine(l.category) } }));
  }

  // Shows the plan rows and how the planned limits compare with the monthly total.
  function renderPlan() {
    planList.replaceChildren(...(lines.length
      ? lines.map(planRow)
      : [h('p', { className: 'muted', textContent: 'No categories in your plan yet. Add one above.' })]));

    const planned = lines.reduce((total, l) => total + Math.round(Number(l.limit) * 100), 0);
    const monthlyNow = monthlyInput.value.trim() ? Math.round(Number(monthlyInput.value.replace(/,/g, '')) * 100) : null;
    if (lines.length) {
      planTotal.textContent = monthlyNow && planned > monthlyNow
        ? `Planned limits total ${money(planned, cur)}, which is ${money(planned - monthlyNow, cur)} more than your monthly total.`
        : `Planned limits total ${money(planned, cur)}.`;
    } else {
      planTotal.textContent = '';
    }
  }

  const addButton = button({ label: 'Add to plan', variant: 'secondary', onClick: addLine });

  const saveButton = button({
    label: 'Save budget',
    onClick: async () => {
      error.textContent = '';
      saveButton.disabled = true;
      try {
        await api('/api/budget', {
          method: 'PUT',
          body: {
            monthly_total: monthlyInput.value,
            lines: lines.map((l) => ({ category: l.category, limit: l.limit, note: l.note })),
          },
        });
        await refresh();
      } catch (err) {
        if (err instanceof SessionExpiredError) return navigate('/login');
        error.textContent = err.message;
        saveButton.disabled = false;
      }
    },
  });

  renderPlan();
  refreshCategoryOptions();

  const children = [topbar('Budget', '#/home')];

  if (monthly != null) {
    children.push(card({ tone: 'yellow' },
      h('span', { className: 'label', textContent: 'This month' }),
      h('span', { className: 'figure', textContent: `${money(data.month_spent, cur)} of ${money(monthly, cur)}` }),
      progressBar(data.month_spent, monthly)));
  }

  children.push(card({ tone: 'white' },
    h('h2', { textContent: 'Monthly total' }),
    field(`Overall limit (${cur})`, monthlyInput),
    h('p', { className: 'muted', textContent: 'Your total spending limit for the month.' })));

  children.push(card({ tone: 'white' },
    h('h2', { textContent: 'Category plan' }),
    h('div', { className: 'plan-add' },
      field('Category', categorySelect),
      field(`Limit (${cur})`, limitInput),
      field('Note (optional)', noteInput),
      addError,
      addButton),
    planList,
    planTotal));

  children.push(error, saveButton);

  // Keep the planned total in step with the monthly total as it is typed.
  monthlyInput.addEventListener('input', renderPlan);

  return { tab: 'budget', nodes: [h('section', { className: 'stack-lg' }, ...children)] };
}
