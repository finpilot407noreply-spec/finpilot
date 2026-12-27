const pad = (n) => String(n).padStart(2, '0');

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// Adds days to a YYYY-MM-DD string and returns a YYYY-MM-DD string.
function addDaysISO(iso, days) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

// Month keys (YYYY-MM) from startKey to endKey, inclusive, oldest first.
function monthsBetween(startKey, endKey) {
  const out = [];
  let [y, m] = startKey.split('-').map(Number);
  const [ey, em] = endKey.split('-').map(Number);
  while (y < ey || (y === ey && m <= em)) {
    out.push(`${y}-${pad(m)}`);
    m += 1;
    if (m > 12) { m = 1; y += 1; }
  }
  return out;
}

function previousMonth(key) {
  let [y, m] = key.split('-').map(Number);
  m -= 1;
  if (m === 0) { m = 12; y -= 1; }
  return `${y}-${pad(m)}`;
}

// The date on the user's device. The server runs on UTC, so near midnight the device's date is the right one.
// Accepted only if it is within two days of the server's date; otherwise the server date is used.
function resolveToday(value) {
  const server = todayISO();
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return server;
  const days = Math.abs(Date.parse(value) - Date.parse(server)) / 86400000;
  return days <= 2 ? value : server;
}

module.exports = { pad, todayISO, addDaysISO, monthsBetween, previousMonth, resolveToday };
