const { EXPENSE_CATEGORIES, INCOME_CATEGORIES, DATE_RE } = require('./constants');
const { parseMoney } = require('./money');
const { todayISO } = require('./dates');

// Checks a transaction from the form. Returns { error } or { values }.
function validateTransaction(body, today = todayISO()) {
  const b = body || {};
  const type = b.type;
  if (!['income', 'expense'].includes(type)) return { error: 'Choose income or expense.' };

  const amount = parseMoney(b.amount);
  if (amount === null) return { error: 'Amount must be greater than 0.' };

  const date = String(b.date || '').trim();
  if (!DATE_RE.test(date) || Number.isNaN(Date.parse(date))) return { error: 'Please enter a valid date.' };
  if (date > today) return { error: 'The date cannot be in the future.' };

  const category = String(b.category || '').trim();
  const allowed = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  if (!allowed.includes(category)) return { error: 'Please choose a category.' };

  // Income has no merchant field; it is stored blank.
  const merchant = type === 'income' ? '' : String(b.merchant || '').trim().slice(0, 100);
  const note = String(b.note || '').trim().slice(0, 500);

  // Receipt thumbnail (small JPEG/PNG/WebP data URL) is optional.
  const receipt = typeof b.receipt_image === 'string'
    && /^data:image\/(jpeg|png|webp);base64,/.test(b.receipt_image)
    && b.receipt_image.length <= 200000
    ? b.receipt_image : null;

  return { values: { type, amount, date, category, merchant, note, receipt_image: receipt } };
}

module.exports = { validateTransaction };
