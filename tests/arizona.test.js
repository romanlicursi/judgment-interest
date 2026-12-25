import test from 'node:test';
import assert from 'node:assert/strict';
import { calculate } from '../docs/lib/interest.js';

const run = (input) => {
  const r = calculate('arizona', input);
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  return r;
};
const refuses = (input, field) => {
  const r = calculate('arizona', input);
  assert.equal(r.ok, false);
  assert.equal(r.errors[0].field, field, r.errors[0].message);
};

test('10000 from 2024-09-19 to 2024-09-19: same day', () => {
  // 0 counted days, so $0.00
  const r = run({ amount: '10000', start: '2024-09-19', end: '2024-09-19', rate: '' });
  assert.equal(r.interestCents, 0);
  assert.equal(r.totalCents, 1000000);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
  ]);
  assert.equal(r.rows.length, 0);
});

test('10000 from 2024-09-13 to 2025-09-13: day before the 2024-09-14 rule', () => {
  // $10,000.00 x 9.5% x 365/365 = $950.00
  const r = run({ amount: '10000', start: '2024-09-13', end: '2025-09-13', rate: '' });
  assert.equal(r.interestCents, 95000);
  assert.equal(r.totalCents, 1095000);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2024-09-14', '2025-09-13', 365, 9500, 1000000, 95000],
  ]);
});

test('10000 from 2024-09-19 to 2025-09-19: prime changed that day but not yet published: old 9.5%', () => {
  // $10,000.00 x 9.5% x 365/365 = $950.00
  const r = run({ amount: '10000', start: '2024-09-19', end: '2025-09-19', rate: '' });
  assert.equal(r.interestCents, 95000);
  assert.equal(r.totalCents, 1095000);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2024-09-20', '2025-09-19', 365, 9500, 1000000, 95000],
  ]);
  // start is within 7 days of the 2024-09-19 prime change
  assert.match(r.notes.join(' ').replaceAll(',', ''), /prime rate changed/i);
});

test('10000 from 2024-09-20 to 2025-09-20: publication day Friday: still old rate', () => {
  // $10,000.00 x 9.5% x 365/365 = $950.00
  const r = run({ amount: '10000', start: '2024-09-20', end: '2025-09-20', rate: '' });
  assert.equal(r.interestCents, 95000);
  assert.equal(r.totalCents, 1095000);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2024-09-21', '2025-09-20', 365, 9500, 1000000, 95000],
  ]);
});

test('10000 from 2024-09-23 to 2025-09-23: Monday: new 9% rate counts', () => {
  // $10,000.00 x 9% x 365/365 = $900.00
  const r = run({ amount: '10000', start: '2024-09-23', end: '2025-09-23', rate: '' });
  assert.equal(r.interestCents, 90000);
  assert.equal(r.totalCents, 1090000);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2024-09-24', '2025-09-23', 365, 9000, 1000000, 90000],
  ]);
  // next day: $10,000.00 x 9% x 1/365 = $2.47
  assert.equal(r.perDayCents, 247);
  // start is within 7 days of the 2024-09-19 prime change
  assert.match(r.notes.join(' ').replaceAll(',', ''), /prime rate changed/i);
});

test('10000 from 2024-11-12 to 2025-11-12: Nov 11 is Veterans Day, published Tue Nov 12: old rate', () => {
  // $10,000.00 x 9% x 365/365 = $900.00
  const r = run({ amount: '10000', start: '2024-11-12', end: '2025-11-12', rate: '' });
  assert.equal(r.interestCents, 90000);
  assert.equal(r.totalCents, 1090000);
});

test('10000 from 2024-11-13 to 2025-11-13: first day of the new rate after the holiday', () => {
  // $10,000.00 x 8.75% x 365/365 = $875.00
  const r = run({ amount: '10000', start: '2024-11-13', end: '2025-11-13', rate: '' });
  assert.equal(r.interestCents, 87500);
  assert.equal(r.totalCents, 1087500);
});

test('10000 from 2025-09-18 to 2026-09-18: Thursday publication day: old rate', () => {
  // $10,000.00 x 8.5% x 365/365 = $850.00
  const r = run({ amount: '10000', start: '2025-09-18', end: '2026-09-18', rate: '' });
  assert.equal(r.interestCents, 85000);
  assert.equal(r.totalCents, 1085000);
});

test('10000 from 2025-09-19 to 2026-09-19: Friday: new rate', () => {
  // $10,000.00 x 8.25% x 365/365 = $825.00
  const r = run({ amount: '10000', start: '2025-09-19', end: '2026-09-19', rate: '' });
  assert.equal(r.interestCents, 82500);
  assert.equal(r.totalCents, 1082500);
});

test('10000 from 2023-07-27 to 2024-07-27: before the 2024 rule the new prime counts the same day; 9.5% is the highest, under the 10% cap', () => {
  // $10,000.00 x 9.5% x 366/365 = $952.60
  const r = run({ amount: '10000', start: '2023-07-27', end: '2024-07-27', rate: '' });
  assert.equal(r.interestCents, 95260);
  assert.equal(r.totalCents, 1095260);
});

test('10000 from 2011-07-20 to 2012-07-20: first allowed date', () => {
  // $10,000.00 x 4.25% x 366/365 = $426.16
  const r = run({ amount: '10000', start: '2011-07-20', end: '2012-07-20', rate: '' });
  assert.equal(r.interestCents, 42616);
  assert.equal(r.totalCents, 1042616);
});

test('10000 from 2024-02-29 to 2025-02-28: leap day start', () => {
  // $10,000.00 x 9.5% x 365/365 = $950.00
  const r = run({ amount: '10000', start: '2024-02-29', end: '2025-02-28', rate: '' });
  assert.equal(r.interestCents, 95000);
  assert.equal(r.totalCents, 1095000);
});

test('3,333.33 from 2021-04-15 to 2026-12-25: cents and commas; rate never changes', () => {
  // $3,333.33 x 4.25% x 2080/365 = $807.31
  const r = run({ amount: '3,333.33', start: '2021-04-15', end: '2026-12-25', rate: '' });
  assert.equal(r.interestCents, 80731);
  assert.equal(r.totalCents, 414064);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2021-04-16', '2026-12-25', 2080, 4250, 333333, 80731],
  ]);
});

test('10000 from 2024-01-01 to 2025-01-01 at stated 12%: a stated contract rate may exceed 10%', () => {
  // $10,000.00 x 12% x 366/365 = $1,203.29
  const r = run({ amount: '10000', start: '2024-01-01', end: '2025-01-01', rate: '12' });
  assert.equal(r.interestCents, 120329);
  assert.equal(r.totalCents, 1120329);
});

test('10000 from 2027-02-05 to 2027-08-05: last allowed date', () => {
  // $10,000.00 x 8.25% x 181/365 = $409.11
  const r = run({ amount: '10000', start: '2027-02-05', end: '2027-08-05', rate: '' });
  assert.equal(r.interestCents, 40911);
  assert.equal(r.totalCents, 1040911);
  // note for a start after the newest prime data
  assert.match(r.notes.join(' ').replaceAll(',', ''), /newest prime rate here is from Dec 22 2026/);
});

test('refuses: end before start', () => {
  // end before start; errors[0].field must be 'end'
  refuses({ amount: '10000', start: '2024-01-10', end: '2024-01-09', rate: '' }, 'end');
});

test('refuses: empty start date', () => {
  // empty start date; errors[0].field must be 'start'
  refuses({ amount: '10000', start: '', end: '2024-06-10', rate: '' }, 'start');
});

test('refuses: empty end date', () => {
  // empty end date; errors[0].field must be 'end'
  refuses({ amount: '10000', start: '2024-01-10', end: '', rate: '' }, 'end');
});

test('refuses: 2023-02-30 is not a date', () => {
  // 2023-02-30 is not a date; errors[0].field must be 'start'
  refuses({ amount: '10000', start: '2023-02-30', end: '2024-06-10', rate: '' }, 'start');
});

test('refuses: zero amount', () => {
  // zero amount; errors[0].field must be 'amount'
  refuses({ amount: '0', start: '2024-01-10', end: '2024-06-10', rate: '' }, 'amount');
});

test('refuses: negative amount', () => {
  // negative amount; errors[0].field must be 'amount'
  refuses({ amount: '-5', start: '2024-01-10', end: '2024-06-10', rate: '' }, 'amount');
});

test('refuses: before 2011-07-20', () => {
  // before 2011-07-20; errors[0].field must be 'start'
  refuses({ amount: '10000', start: '2011-07-19', end: '2012-01-01', rate: '' }, 'start');
});

test('refuses: more than 45 days after the newest prime data', () => {
  // more than 45 days after the newest prime data; errors[0].field must be 'start'
  refuses({ amount: '10000', start: '2027-02-06', end: '2027-06-01', rate: '' }, 'start');
});
