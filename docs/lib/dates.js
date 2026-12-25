// Dates are 'YYYY-MM-DD' strings. They compare correctly as text.
const pad = (n, w = 2) => String(n).padStart(w, '0');
const make = (y, m, d) => `${pad(y, 4)}-${pad(m)}-${pad(d)}`;
export const parts = (iso) => iso.split('-').map(Number);
export const daysInMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();

export function parseDate(value) {
  const s = String(value ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const [y, m, d] = parts(s);
  if (y < 1900 || y > 2200 || m < 1 || m > 12 || d < 1 || d > daysInMonth(y, m)) return null;
  return s;
}

const utc = (iso) => { const [y, m, d] = parts(iso); return Date.UTC(y, m - 1, d); };
export const daysBetween = (a, b) => Math.round((utc(b) - utc(a)) / 86_400_000);

export function addDays(iso, n) {
  const t = new Date(utc(iso) + n * 86_400_000);
  return make(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
}

// Day is held to the end of a shorter month: Jan 31 + 1 month = Feb 28 or 29.
export function addMonths(iso, n) {
  const [y, m, d] = parts(iso);
  const k = y * 12 + (m - 1) + n;
  const ny = Math.floor(k / 12);
  const nm = (k % 12) + 1;
  return make(ny, nm, Math.min(d, daysInMonth(ny, nm)));
}

const NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function fmtDate(iso) {
  const [y, m, d] = parts(iso);
  return `${NAMES[m - 1]} ${d}, ${y}`;
}
