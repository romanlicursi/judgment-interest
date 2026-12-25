// Judgment interest for eight states. Pure: no page, no clock. Money is whole cents,
// rates are whole thousandths of a percent, and all arithmetic is exact.
import { RATES } from '../data/rates.js';
import { STATES } from '../data/states.js';
import { parseDate, addDays, addMonths, daysBetween, fmtDate } from './dates.js';
import { MAX_CENTS, parseMoney, parseRate, share, fmt, pct } from './money.js';

export { STATES };

const PRIME = RATES.prime.filter((r) => r[0] !== 'last');
const PRIME_LAST = RATES.prime.find((r) => r[0] === 'last')[1];
const ARIZONA_LAG_FROM = '2024-09-14';
const rowOn = (rows, date) => rows.findLast((r) => r[0] <= date);
const lastKey = (key) => RATES[key].at(-1)[0];
const dayBeforeNextHalf = (key) => addDays(addMonths(lastKey(key), 6), -1);

// US federal holidays. Sunday holidays move to Monday, Saturday holidays stay.
function isHoliday(iso) {
  const [, m, d] = iso.split('-').map(Number);
  const dow = new Date(`${iso}T00:00:00Z`).getUTCDay();
  const nth = (month, weekday, n) => m === month && dow === weekday && Math.ceil(d / 7) === n;
  const fixed = ['01-01', '06-19', '07-04', '11-11', '12-25'];
  return fixed.includes(iso.slice(5)) || (dow === 1 && fixed.includes(addDays(iso, -1).slice(5)))
    || nth(1, 1, 3) || nth(2, 1, 3) || (m === 5 && dow === 1 && d > 24) || nth(9, 1, 1) || nth(10, 1, 2) || nth(11, 4, 4);
}
function nextBusinessDay(iso) {
  let day = addDays(iso, 1);
  while ([0, 6].includes(new Date(`${day}T00:00:00Z`).getUTCDay()) || isHoliday(day)) day = addDays(day, 1);
  return day;
}

// Arizona waits for publication: the business day after the row's date, then one more.
export const arizonaFrom = (date) => (date < ARIZONA_LAG_FROM ? date : nextBusinessDay(nextBusinessDay(date)));
function primeOn(key, date) {
  if (key !== 'arizona' || date < ARIZONA_LAG_FROM) return rowOn(PRIME, date)[1];
  return PRIME.findLast((r) => arizonaFrom(r[0]) <= date)[1];
}
const arizonaRate = (prime) => Math.min(10000, prime + 1000);

// The official rate in force on a date, or null when it is not published.
export function officialRate(key, date) {
  const year = Number(date.slice(0, 4));
  switch (key) {
    case 'texas': return RATES.texas.find((r) => r[0] === date.slice(0, 7))?.[1] ?? null;
    case 'ohio':
    case 'oklahoma':
    case 'new-jersey': return RATES[key].find((r) => r[0] === year)?.[1] ?? null;
    case 'georgia': return primeOn(key, date) + 3000;
    case 'arizona': return arizonaRate(primeOn(key, date));
    default: return date <= dayBeforeNextHalf(key) ? rowOn(RATES[key], date)?.[1] ?? null : null;
  }
}

export function latestStart(key) {
  switch (key) {
    case 'texas': return addDays(addMonths(`${lastKey(key)}-01`, 1), -1);
    case 'ohio':
    case 'oklahoma':
    case 'new-jersey': return `${lastKey(key)}-12-31`;
    case 'georgia':
    case 'arizona': return addDays(PRIME_LAST, 45);
    default: return dayBeforeNextHalf(key);
  }
}

// Last allowed end date, or null for no limit.
function latestEnd(key, start) {
  if (STATES[key].calendar) return latestStart(key);
  if (key !== 'michigan') return null;
  let n = 6;
  while (addMonths(start, n) <= latestStart(key)) n += 6;
  return addMonths(start, n);
}

// Cuts the counted days (after start, through end) into lines.
// on: the date that picks the rate. grows: interest joins the base after this line.
function split({ step, calendar, fixed }, start, end) {
  const lines = [];
  const add = (from, to, yearDays, on, grows) => lines.push({ from, to, days: daysBetween(from, to) + 1, yearDays, on: fixed ? start : on, grows });
  const min = (a, b) => (a < b ? a : b);
  if (calendar) {
    for (let from = addDays(start, 1); from <= end;) {
      const jan1 = `${from.slice(0, 4)}-01-01`;
      const next = addMonths(jan1, 12);
      add(from, min(addDays(next, -1), end), daysBetween(jan1, next), jan1, true);
      from = next;
    }
  } else if (step) {
    for (let n = 0; addMonths(start, n) < end; n += step) {
      const lo = addMonths(start, n);
      const yearStart = n - (n % 12);
      const yearDays = daysBetween(addMonths(start, yearStart), addMonths(start, yearStart + 12));
      add(addDays(lo, 1), min(addMonths(start, n + step), end), yearDays, lo, (n + step) % 12 === 0);
    }
  } else if (end > start) {
    add(addDays(start, 1), end, 365, start, false);
  }
  return lines;
}

// Michigan's other reading: the rate changes each January 1 and July 1.
function splitMichiganCalendar(start, end) {
  const lines = [];
  for (let n = 0; addMonths(start, n) < end; n += 12) {
    const lo = addMonths(start, n);
    const hi = addMonths(start, n + 12);
    const stop = hi < end ? hi : end;
    for (let from = addDays(lo, 1); from <= stop;) {
      const y = from.slice(0, 4);
      const halfEnd = from.slice(5) <= '06-30' ? `${y}-06-30` : `${y}-12-31`;
      const to = halfEnd < stop ? halfEnd : stop;
      lines.push({ from, to, days: daysBetween(from, to) + 1, yearDays: daysBetween(lo, hi), on: from, grows: to === stop });
      from = addDays(to, 1);
    }
  }
  return lines;
}

const interestOn = (base, rate, days, yearDays) => share(base, rate * days, 100_000 * yearDays);

// Returns null if any line has no published rate.
function run(lines, amount, compounds, rateFor) {
  const rows = [];
  let base = BigInt(amount);
  let pending = 0n;
  let interest = 0n;
  for (const l of lines) {
    const rate = rateFor(l.on);
    if (rate === null) return null;
    const cents = interestOn(base, rate, l.days, l.yearDays);
    rows.push({ from: l.from, to: l.to, days: l.days, rate, baseCents: base, interestCents: cents });
    interest += cents;
    pending += cents;
    if (compounds && l.grows) { base += pending; pending = 0n; }
  }
  return { rows, interest };
}

function read(key, input) {
  const s = STATES[key];
  const startName = s.startName ?? 'judgment date';
  const errors = [];
  const fail = (field, message) => errors.push({ field, message });

  const amount = parseMoney(input.amount);
  if (!amount) fail('amount', `Enter an amount more than $0 and at most ${fmt(MAX_CENTS).replace('.00', '')}, like 10000 or 10,000.50.`);
  const given = String(input.rate ?? '').trim() !== '';
  const rate = given ? parseRate(input.rate) : null;
  if (given && rate === null) fail('rate', `Enter a rate from 0 to ${(s.cap ?? 100000) / 1000} with up to 3 decimals, like 8.25. Or leave this blank.`);
  else if (given && s.cap && rate > s.cap) fail('rate', `${s.name} does not allow a rate above ${pct(s.cap)}. Check the rate in your judgment.`);

  const start = parseDate(input.start);
  const end = parseDate(input.end);
  if (!start) fail('start', `Enter the ${startName} as a full date.`);
  if (!end) fail('end', 'Enter the end date as a full date.');

  if (start && start < s.earliest) {
    fail('start', `This ${s.name} calculator starts at ${fmtDate(s.earliest)}. Use a ${startName} on or after that day.`);
  }
  if (start && end && end < start) fail('end', `The end date is before the ${startName}. Use the same day or a later day.`);
  else if (start && end && end > addMonths(start, 600)) fail('end', `Use an end date no more than 50 years after the ${startName}.`);

  if (!given && start && start >= s.earliest) {
    const maxStart = latestStart(key);
    const maxEnd = start <= maxStart ? latestEnd(key, start) : null;
    const nextYear = Number(maxStart.slice(0, 4)) + 1;
    const unpublished = s.data === 'prime'
      ? `The newest prime rate here is from ${fmtDate(PRIME_LAST)}.`
      : s.calendar || key === 'ohio'
        ? `This page does not have the ${nextYear} ${s.name} rate yet.`
        : `This page does not have the ${s.name} rate for this date yet.`;
    if (start > maxStart) fail('start', `${unpublished} Use a ${startName} up to ${fmtDate(maxStart)}.`);
    if (s.calendar && end && end > maxStart) fail('end', `${unpublished} Use an end date up to ${fmtDate(maxStart)}.`);
    else if (!s.calendar && maxEnd && end && end > maxEnd) {
      fail('end', `This page does not have the ${s.name} rate for ${fmtDate(addDays(maxStart, 1))} yet. Use an end date up to ${fmtDate(maxEnd)}.`);
    }
  }
  return { errors, amount, start, end, rate };
}

function notesFor(key, { amount, start, end, rate }, { interest, perDay, limit }) {
  const notes = [];
  // Only simple interest at a fixed rate adds the same amount every day.
  const steady = STATES[key].fixed && !STATES[key].compounds;
  if (perDay !== null) notes.push(`${steady ? `Each day after ${fmtDate(end)}` : `The next day, ${fmtDate(addDays(end, 1))},`} adds about ${fmt(perDay)}.`);
  if (rate !== null) return notes;

  if (STATES[key].data === 'prime' && start > PRIME_LAST) {
    notes.push(`The newest prime rate here is from ${fmtDate(PRIME_LAST)}. Check H.15 for your exact date.`);
  }
  if (key === 'arizona') {
    const i = PRIME.findLastIndex((r) => r[0] <= start);
    if (i > 0 && daysBetween(PRIME[i][0], start) <= 7) {
      notes.push(`The prime rate changed on ${fmtDate(PRIME[i][0])}. A judgment this close to the change can carry ${pct(arizonaRate(PRIME[i - 1][1]))} or ${pct(arizonaRate(PRIME[i][1]))}. Use the rate printed in your judgment.`);
    }
  }
  if (key === 'michigan') {
    const other = run(splitMichiganCalendar(start, end), amount, true, (on) => officialRate(key, on));
    if (other && other.interest !== interest) {
      notes.push(`Some Michigan courts change the rate every January 1 and July 1, not every six months from filing. That method gives ${fmt(Number(other.interest))} of interest.`);
    }
  }
  if (limit !== null && amount > limit) {
    notes.push(`This judgment is over the ${fmt(limit).replace('.00', '')} Special Civil Part limit, so the rate includes the extra 2%.`);
  }
  return notes;
}

// Raw form strings in. yearDays[i] is the divisor used by rows[i].
export function calculate(key, input) {
  const s = STATES[key];
  const q = read(key, input);
  if (q.errors.length) return { ok: false, errors: q.errors };
  const { amount, start, end, rate } = q;

  const limit = key === 'new-jersey' ? (start >= '2022-07-01' ? 2_000_000 : 1_500_000) : null;
  const extra = limit !== null && amount > limit ? 2000 : 0;
  const rateFor = (on) => {
    if (rate !== null) return rate;
    const official = officialRate(key, on);
    return official === null ? null : official + extra;
  };

  const lines = split(s, start, end);
  const result = run(lines, amount, s.compounds, rateFor);
  const total = BigInt(amount) + result.interest;
  if (total > BigInt(Number.MAX_SAFE_INTEGER)) {
    return { ok: false, errors: [{ field: rate === null ? 'end' : 'rate', message: 'This result is too large to show. Use a lower rate or an earlier end date.' }] };
  }

  // The next counted day is the last line of a schedule that runs one day longer.
  const tomorrow = split(s, start, addDays(end, 1));
  const next = run(tomorrow, amount, s.compounds, rateFor)?.rows.at(-1);
  const perDay = next ? Number(interestOn(next.baseCents, next.rate, 1, tomorrow.at(-1).yearDays)) : null;

  return {
    ok: true,
    interestCents: Number(result.interest),
    totalCents: Number(total),
    rows: result.rows.map((r) => ({ ...r, baseCents: Number(r.baseCents), interestCents: Number(r.interestCents) })),
    yearDays: lines.map((l) => l.yearDays),
    perDayCents: perDay,
    notes: notesFor(key, q, { interest: result.interest, perDay, limit }),
  };
}
