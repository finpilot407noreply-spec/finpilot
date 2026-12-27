const CURRENCIES = ['GBP', 'INR', 'USD', 'EUR'];

const EXPENSE_CATEGORIES = ['Food', 'Transport', 'Bills', 'Shopping', 'Health', 'Entertainment', 'Other'];

const INCOME_CATEGORIES = [
  'Earned Income', 'Profit Income', 'Dividend Income', 'Interest Income',
  'Rental Income', 'Capital Gains', 'Royalty Income',
];

module.exports = {
  CURRENCIES,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  EMAIL_RE: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  DATE_RE: /^\d{4}-\d{2}-\d{2}$/,
  AMOUNT_RE: /^\d+(\.\d{1,2})?$/,
};
