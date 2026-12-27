import { h } from '../core/dom.js';
import { api, SessionExpiredError } from '../core/api.js';
import { session } from '../core/session.js';
import { CURRENCY_OPTIONS } from '../core/constants.js';
import { topbar } from '../components/topbar.js';
import { card } from '../components/card.js';
import { button } from '../components/button.js';
import { field, input, select, option } from '../components/field.js';

// Update profile: name and currency.
export function render() {
  const me = session.user;
  const error = h('p', { className: 'error', role: 'alert' });
  const nameInput = input({ id: 'pname', maxLength: 60, value: me.name });
  const currencySelect = select({ id: 'pcur' },
    CURRENCY_OPTIONS.map(([code, label]) => option(code, label, code === me.currency)));

  const saveButton = button({
    label: 'Save changes',
    onClick: async () => {
      error.textContent = '';
      saveButton.disabled = true;
      try {
        const result = await api('/api/profile', {
          method: 'PUT',
          body: { name: nameInput.value, currency: currencySelect.value },
        });
        session.user = { ...session.user, ...result.user };
        location.hash = '#/profile';
      } catch (err) {
        if (err instanceof SessionExpiredError) { location.hash = '#/login'; return; }
        error.textContent = err.message;
        saveButton.disabled = false;
      }
    },
  });

  return {
    tab: null,
    nodes: [
      h('section', { className: 'stack-lg' },
        topbar('Update profile', '#/profile'),
        card({ tone: 'white' },
          field('Name', nameInput),
          field('Currency', currencySelect),
          h('div', { className: 'notice', textContent: 'Changing your currency updates the label on existing entries. Amounts are not converted.' }),
          error,
          saveButton)),
    ],
  };
}
