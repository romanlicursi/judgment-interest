import test from 'node:test';
import assert from 'node:assert/strict';
import { calculate } from '../docs/lib/interest.js';

const run = (input) => {
  const r = calculate('wisconsin', input);
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  return r;
};
const refuses = (input, field) => {
  const r = calculate('wisconsin', input);
  assert.equal(r.ok, false);
  assert.equal(r.errors[0].field, field, r.errors[0].message);
};

test('10000 from 2023-07-01 to 2023-07-01: same day', () => {
  // 0 counted days, so $0.00
  const r = run({ amount: '10000', start: '2023-07-01', end: '2023-07-01', rate: '' });
  assert.equal(r.interestCents, 0);
  assert.equal(r.totalCents, 1000000);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
  ]);
  assert.equal(r.rows.length, 0);
});

test('10000 from 2022-06-30 to 2023-06-30: June 30 takes the January 1 rate', () => {
  // $10,000.00 x 4.25% x 365/365 = $425.00
  const r = run({ amount: '10000', start: '2022-06-30', end: '2023-06-30', rate: '' });
  assert.equal(r.interestCents, 42500);
  assert.equal(r.totalCents, 1042500);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2022-07-01', '2023-06-30', 365, 4250, 1000000, 42500],
  ]);
});

test('10000 from 2022-07-01 to 2023-07-01: July 1 takes the July 1 rate', () => {
  // $10,000.00 x 5.75% x 365/365 = $575.00
  const r = run({ amount: '10000', start: '2022-07-01', end: '2023-07-01', rate: '' });
  assert.equal(r.interestCents, 57500);
  assert.equal(r.totalCents, 1057500);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2022-07-02', '2023-07-01', 365, 5750, 1000000, 57500],
  ]);
  // next day: $10,000.00 x 5.75% x 1/365 = $1.58
  assert.equal(r.perDayCents, 158);
});

test('10000 from 2011-12-02 to 2012-12-02: first allowed date', () => {
  // $10,000.00 x 4.25% x 366/365 = $426.16
  const r = run({ amount: '10000', start: '2011-12-02', end: '2012-12-02', rate: '' });
  assert.equal(r.interestCents, 42616);
  assert.equal(r.totalCents, 1042616);
});

test('10000 from 2012-01-01 to 2012-12-31: leap year, /365', () => {
  // $10,000.00 x 4.25% x 365/365 = $425.00
  const r = run({ amount: '10000', start: '2012-01-01', end: '2012-12-31', rate: '' });
  assert.equal(r.interestCents, 42500);
  assert.equal(r.totalCents, 1042500);
});

test('10000 from 2024-02-29 to 2025-02-28: leap day start', () => {
  // $10,000.00 x 9.5% x 365/365 = $950.00
  const r = run({ amount: '10000', start: '2024-02-29', end: '2025-02-28', rate: '' });
  assert.equal(r.interestCents, 95000);
  assert.equal(r.totalCents, 1095000);
});

test('10000 from 2023-12-31 to 2024-12-31: Dec 31 keeps the July 2023 rate', () => {
  // $10,000.00 x 9.25% x 366/365 = $927.53
  const r = run({ amount: '10000', start: '2023-12-31', end: '2024-12-31', rate: '' });
  assert.equal(r.interestCents, 92753);
  assert.equal(r.totalCents, 1092753);
});

test('10000 from 2027-06-30 to 2028-06-30: last allowed judgment date', () => {
  // $10,000.00 x 8.25% x 366/365 = $827.26
  const r = run({ amount: '10000', start: '2027-06-30', end: '2028-06-30', rate: '' });
  assert.equal(r.interestCents, 82726);
  assert.equal(r.totalCents, 1082726);
  // next day: $10,000.00 x 8.25% x 1/365 = $2.26
  assert.equal(r.perDayCents, 226);
});

test('8,765.43 from 2018-07-15 to 2026-12-25: cents and commas; rate never changes', () => {
  // $8,765.43 x 6% x 3085/365 = $4,445.15
  const r = run({ amount: '8,765.43', start: '2018-07-15', end: '2026-12-25', rate: '' });
  assert.equal(r.interestCents, 444515);
  assert.equal(r.totalCents, 1321058);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2018-07-16', '2026-12-25', 3085, 6000, 876543, 444515],
  ]);
});

test('10000 from 2025-01-01 to 2025-04-01 at stated 12%: stated rate', () => {
  // $10,000.00 x 12% x 90/365 = $295.89
  const r = run({ amount: '10000', start: '2025-01-01', end: '2025-04-01', rate: '12' });
  assert.equal(r.interestCents, 29589);
  assert.equal(r.totalCents, 1029589);
});

test('100.10 from 2016-03-01 to 2017-03-01: small amount at 4.5%', () => {
  // $100.10 x 4.5% x 365/365 = $4.50
  const r = run({ amount: '100.10', start: '2016-03-01', end: '2017-03-01', rate: '' });
  assert.equal(r.interestCents, 450);
  assert.equal(r.totalCents, 10460);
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

test('refuses: before 2011-12-02', () => {
  // before 2011-12-02; errors[0].field must be 'start'
  refuses({ amount: '10000', start: '2011-12-01', end: '2012-06-01', rate: '' }, 'start');
});

test('refuses: second half of 2027 not published', () => {
  // second half of 2027 not published; errors[0].field must be 'start'
  refuses({ amount: '10000', start: '2027-07-01', end: '2027-09-01', rate: '' }, 'start');
});
