// Money is whole cents. Rates are whole thousandths of a percent (8.25% -> 8250).
export const MAX_CENTS = 10_000_000_000; // $100,000,000

export function parseMoney(value) {
  const s = String(value ?? '').trim().replace(/^\$\s*/, '');
  if (!/^(\d+|\d{1,3}(,\d{3})+)(\.\d{1,2})?$/.test(s)) return null;
  const [whole, frac = ''] = s.replace(/,/g, '').split('.');
  const cents = Number(whole) * 100 + Number(frac.padEnd(2, '0'));
  return cents <= MAX_CENTS ? cents : null;
}

// 0 to 100 percent with up to 3 decimals.
export function parseRate(value) {
  const s = String(value ?? '').trim();
  if (s.length > 20) return null;
  const m = s.replace(/\s*%$/, '').match(/^(\d{0,3})(?:\.(\d{0,3}))?$/);
  if (!m || !(m[1] || m[2])) return null;
  const rate = Number(m[1]) * 1000 + Number((m[2] ?? '').padEnd(3, '0'));
  return rate <= 100_000 ? rate : null;
}

export function fmt(cents) {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  return `${sign}$${Math.floor(abs / 100).toLocaleString('en-US')}.${String(abs % 100).padStart(2, '0')}`;
}

// cents * num / den, exact, rounded half up. Returns a BigInt.
export function share(cents, num, den) {
  const n = BigInt(cents) * BigInt(num);
  const d = BigInt(den);
  return n / d + ((n % d) * 2n >= d ? 1n : 0n);
}

export const pct = (rate) => `${rate / 1000}%`;
