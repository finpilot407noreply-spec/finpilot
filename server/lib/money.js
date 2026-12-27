// Amounts are stored as integers in minor units (pence, paise, cents).
const { AMOUNT_RE } = require('./constants');

// Turns user input such as "1,250.50" into minor units. Returns null if not a positive amount.
function parseMoney(value) {
  const raw = String(value ?? '').trim().replace(/,/g, '');
  if (!AMOUNT_RE.test(raw) || Number(raw) <= 0) return null;
  return Math.round(Number(raw) * 100);
}

// Minor units to a plain decimal string, for sending to the AI.
function major(minor) {
  return (minor / 100).toFixed(2);
}

function pct(part, whole) {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}

module.exports = { parseMoney, major, pct };
