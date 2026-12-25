import test from 'node:test';
import assert from 'node:assert/strict';
import { calculate } from '../docs/lib/interest.js';

const run = (input) => {
  const r = calculate('georgia', input);
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  return r;
};
const refuses = (input, field) => {
  const r = calculate('georgia', input);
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

test('10000 from 2024-09-18 to 2025-09-18: day before a prime change', () => {
  // $10,000.00 x 11.5% x 365/365 = $1,150.00
  const r = run({ amount: '10000', start: '2024-09-18', end: '2025-09-18', rate: '' });
  assert.equal(r.interestCents, 115000);
  assert.equal(r.totalCents, 1115000);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2024-09-19', '2025-09-18', 365, 11500, 1000000, 115000],
  ]);
});

test('10000 from 2024-09-19 to 2025-09-19: day of a prime change', () => {
  // $10,000.00 x 11% x 365/365 = $1,100.00
  const r = run({ amount: '10000', start: '2024-09-19', end: '2025-09-19', rate: '' });
  assert.equal(r.interestCents, 110000);
  assert.equal(r.totalCents, 1110000);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2024-09-20', '2025-09-19', 365, 11000, 1000000, 110000],
  ]);
  // next day: $10,000.00 x 11% x 1/365 = $3.01
  assert.equal(r.perDayCents, 301);
});

test('10000 from 2024-09-21 to 2025-03-21: Saturday judgment', () => {
  // $10,000.00 x 11% x 181/365 = $545.48
  const r = run({ amount: '10000', start: '2024-09-21', end: '2025-03-21', rate: '' });
  assert.equal(r.interestCents, 54548);
  assert.equal(r.totalCents, 1054548);
});

test('10000 from 2022-03-20 to 2023-03-20: Sunday judgment after the Thursday change', () => {
  // $10,000.00 x 6.5% x 365/365 = $650.00
  const r = run({ amount: '10000', start: '2022-03-20', end: '2023-03-20', rate: '' });
  assert.equal(r.interestCents, 65000);
  assert.equal(r.totalCents, 1065000);
});

test('10000 from 2024-02-29 to 2025-03-01: leap day start', () => {
  // $10,000.00 x 11.5% x 366/365 = $1,153.15
  const r = run({ amount: '10000', start: '2024-02-29', end: '2025-03-01', rate: '' });
  assert.equal(r.interestCents, 115315);
  assert.equal(r.totalCents, 1115315);
});

test('10000 from 2003-07-01 to 2004-07-01: first allowed date', () => {
  // $10,000.00 x 7% x 366/365 = $701.92
  const r = run({ amount: '10000', start: '2003-07-01', end: '2004-07-01', rate: '' });
  assert.equal(r.interestCents, 70192);
  assert.equal(r.totalCents, 1070192);
});

test('10000 from 2020-03-15 to 2024-03-15: Sunday before the March 16 2020 cut; simple interest', () => {
  // $10,000.00 x 7.25% x 1461/365 = $2,901.99
  const r = run({ amount: '10000', start: '2020-03-15', end: '2024-03-15', rate: '' });
  assert.equal(r.interestCents, 290199);
  assert.equal(r.totalCents, 1290199);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2020-03-16', '2024-03-15', 1461, 7250, 1000000, 290199],
  ]);
});

test('10000 from 2027-02-05 to 2027-08-05: last allowed date, "last" + 45 days', () => {
  // $10,000.00 x 10.25% x 181/365 = $508.29
  const r = run({ amount: '10000', start: '2027-02-05', end: '2027-08-05', rate: '' });
  assert.equal(r.interestCents, 50829);
  assert.equal(r.totalCents, 1050829);
  // note for a start after the newest prime data
  assert.match(r.notes.join(' ').replaceAll(',', ''), /newest prime rate here is from Dec 22 2026/);
});

test('10000 from 2026-12-22 to 2027-03-22: start on the last data day: no newest-rate note', () => {
  // $10,000.00 x 10.25% x 90/365 = $252.74
  const r = run({ amount: '10000', start: '2026-12-22', end: '2027-03-22', rate: '' });
  assert.equal(r.interestCents, 25274);
  assert.equal(r.totalCents, 1025274);
  // start is not after "last"
  assert.doesNotMatch(r.notes.join(' '), /newest prime rate/i);
});

test('7,654.32 from 2023-07-27 to 2026-12-25: cents and commas', () => {
  // $7,654.32 x 11.5% x 1247/365 = $3,007.31
  const r = run({ amount: '7,654.32', start: '2023-07-27', end: '2026-12-25', rate: '' });
  assert.equal(r.interestCents, 300731);
  assert.equal(r.totalCents, 1066163);
  // next day: $7,654.32 x 11.5% x 1/365 = $2.41
  assert.equal(r.perDayCents, 241);
});

test('10000 from 2024-01-01 to 2025-01-01 at stated 12%: stated rate', () => {
  // $10,000.00 x 12% x 366/365 = $1,203.29
  const r = run({ amount: '10000', start: '2024-01-01', end: '2025-01-01', rate: '12' });
  assert.equal(r.interestCents, 120329);
  assert.equal(r.totalCents, 1120329);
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

test('refuses: before 2003-07-01', () => {
  // before 2003-07-01; errors[0].field must be 'start'
  refuses({ amount: '10000', start: '2003-06-30', end: '2004-01-01', rate: '' }, 'start');
});

test('refuses: more than 45 days after the newest prime data', () => {
  // more than 45 days after the newest prime data; errors[0].field must be 'start'
  refuses({ amount: '10000', start: '2027-02-06', end: '2027-06-01', rate: '' }, 'start');
});
