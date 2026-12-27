// Money, date and percentage helpers. Amounts from the server are in minor units (pence, paise, cents).
export const LOCALE = { GBP: 'en-GB', INR: 'en-IN', USD: 'en-US', EUR: 'en-IE' };

const REGION_CURRENCY = {
  IN: 'INR', GB: 'GBP', US: 'USD', IE: 'EUR', DE: 'EUR', FR: 'EUR', ES: 'EUR', IT: 'EUR', NL: 'EUR',
};

export const pad = (n) => String(n).padStart(2, '0');

export function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function tomorrowISO() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function defaultCurrency() {
  const region = ((navigator.language || '').split('-')[1] || '').toUpperCase();
  return REGION_CURRENCY[region] || 'USD';
}

export function money(minor, cur, decimals = 2) {
  return new Intl.NumberFormat(LOCALE[cur] || 'en-US', {
    style: 'currency',
    currency: cur,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(minor / 100);
}

export function pct(part, whole) {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}

function dateFromISO(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function dayLabel(iso) {
  return dateFromISO(iso).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' });
}

export function fmtDate(iso) {
  return dateFromISO(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function monthLabel(key) {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
}
