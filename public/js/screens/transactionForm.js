import { h } from '../core/dom.js';
import { api, SessionExpiredError } from '../core/api.js';
import { session } from '../core/session.js';
import { navigate } from '../core/router.js';
import { todayISO } from '../core/format.js';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../core/constants.js';
import { topbar } from '../components/topbar.js';
import { button } from '../components/button.js';
import { field, input, select, option } from '../components/field.js';
import { receiptUploader } from '../components/receiptUploader.js';
import { emptyState } from '../components/emptyState.js';

export function renderNew({ query }) {
  const kind = query.type === 'income' ? 'income' : 'expense';
  return renderForm({ mode: 'add', kind });
}

export async function renderEdit({ params }) {
  const list = (await api('/api/transactions')).transactions;
  const txn = list.find((t) => t.id === params.id);
  if (!txn) {
    return {
      tab: 'activity',
      nodes: [topbar('Transaction', '#/activity'), emptyState('That transaction was not found.')],
    };
  }
  return renderForm({ mode: 'edit', kind: txn.type, txn });
}

function renderForm({ mode, kind, txn }) {
  const isEdit = mode === 'edit';
  const cur = session.user.currency;
  let receiptImage = isEdit ? (txn.receipt_image || null) : null;

  const error = h('p', { className: 'error' });
  const status = h('p', { className: 'muted' });

  const amountInput = input({
    id: 'amount',
    inputMode: 'decimal',
    placeholder: '0.00',
    value: isEdit ? (txn.amount / 100).toFixed(2) : '',
  });

  const categories = kind === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const categorySelect = select({ id: 'category' }, [
    option('', 'Choose a category', !isEdit),
    ...categories.map((c) => option(c, c, isEdit && txn.category === c)),
  ]);

  const dateInput = input({ id: 'date', type: 'date', max: todayISO(), value: isEdit ? txn.date : todayISO() });
  const merchantInput = input({ id: 'merchant', maxLength: 100, value: isEdit ? (txn.merchant || '') : '' });
  const noteInput = h('textarea', { id: 'note', className: 'input', maxLength: 500, value: isEdit ? (txn.note || '') : '' });

  // Receipt preview
  const thumb = h('img', { className: 'thumb', alt: 'Receipt', hidden: !receiptImage, src: receiptImage || undefined });
  const removeReceipt = h('button', {
    type: 'button',
    className: 'link-btn',
    textContent: 'Remove receipt',
    hidden: !receiptImage,
    on: {
      click: () => {
        receiptImage = null;
        thumb.hidden = true;
        thumb.removeAttribute('src');
        removeReceipt.hidden = true;
        status.textContent = '';
      },
    },
  });

  // Shown only when the receipt's currency is different from the account's.
  const currencyCheck = h('input', { type: 'checkbox', id: 'currency-ok' });
  const currencyText = h('span');
  const currencyNotice = h('div', { className: 'notice', hidden: true },
    h('label', { className: 'check' }, currencyCheck, currencyText));

  function applyFields(f) {
    if (f.amount != null) amountInput.value = f.amount;
    if (f.category) categorySelect.value = f.category;
    if (f.date) dateInput.value = f.date;
    if (f.merchant) merchantInput.value = f.merchant;

    const mismatch = f.currency && f.currency !== cur;
    currencyCheck.checked = false;
    currencyNotice.hidden = !mismatch;
    if (mismatch) {
      currencyText.textContent = `This receipt is in ${f.currency}. FinPilot does not convert currencies, so please confirm the amount is in ${cur}.`;
    }
  }

  const uploader = receiptUploader({
    onStart: (message) => { error.textContent = ''; status.textContent = message; },
    onThumb: (src) => {
      receiptImage = src;
      thumb.src = src;
      thumb.hidden = false;
      removeReceipt.hidden = false;
    },
    onResult: (result) => {
      applyFields(result.fields);
      status.textContent = result.found
        ? 'Review the details below, then select Save.'
        : 'We could not find details on this receipt. Please enter them manually.';
    },
    onError: (message) => { status.textContent = message; },
    onSessionExpired: () => navigate('/login'),
  });

  const saveButton = button({ label: 'Save', onClick: save });

  async function save() {
    error.textContent = '';
    if (!currencyNotice.hidden && !currencyCheck.checked) {
      error.textContent = 'Please confirm the currency of this receipt before saving.';
      return;
    }
    saveButton.disabled = true;
    const payload = {
      type: kind,
      amount: amountInput.value,
      category: categorySelect.value,
      date: dateInput.value,
      merchant: merchantInput.value,
      note: noteInput.value,
      receipt_image: receiptImage,
    };
    try {
      if (isEdit) await api(`/api/transactions/${txn.id}`, { method: 'PUT', body: payload });
      else await api('/api/transactions', { method: 'POST', body: payload });
      navigate(isEdit ? '/activity' : '/home');
    } catch (err) {
      if (err instanceof SessionExpiredError) return navigate('/login');
      error.textContent = err.message;
      saveButton.disabled = false;
    }
  }

  async function remove() {
    if (!confirm('Delete this transaction? This cannot be undone.')) return;
    try {
      await api(`/api/transactions/${txn.id}`, { method: 'DELETE' });
      navigate('/activity');
    } catch (err) {
      if (err instanceof SessionExpiredError) return navigate('/login');
      error.textContent = err.message;
    }
  }

  const title = isEdit ? 'Edit transaction' : (kind === 'income' ? 'Add income' : 'Add expense');
  const isExpense = kind === 'expense';

  return {
    tab: null,
    nodes: [
      h('section', { className: 'stack-lg' },
        topbar(title, isEdit ? '#/activity' : '#/home'),
        isExpense ? h('div', { className: 'stack' }, status, thumb, removeReceipt) : null,
        currencyNotice,
        field(`Amount (${cur})`, amountInput),
        field('Category', categorySelect),
        field('Date', dateInput),
        isExpense ? field('Merchant', merchantInput) : null,
        field('Note (optional)', noteInput),
        error,
        h('div', { className: 'actions' },
          saveButton,
          isExpense ? uploader.button : null,
          isEdit ? button({ label: 'Delete', variant: 'danger', onClick: remove }) : null),
        uploader.fileInput),
    ],
  };
}
