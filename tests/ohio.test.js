import test from 'node:test';
import assert from 'node:assert/strict';
import { calculate } from '../docs/lib/interest.js';

const run = (input) => {
  const r = calculate('ohio', input);
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  return r;
};
const refuses = (input, field) => {
  const r = calculate('ohio', input);
  assert.equal(r.ok, false);
  assert.equal(r.errors[0].field, field, r.errors[0].message);
};

test('10000 from 2024-05-01 to 2024-05-01: same day', () => {
  // 0 counted days, so $0.00
  const r = run({ amount: '10000', start: '2024-05-01', end: '2024-05-01', rate: '' });
  assert.equal(r.interestCents, 0);
  assert.equal(r.totalCents, 1000000);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
  ]);
  assert.equal(r.rows.length, 0);
});

test('10000 from 2023-03-15 to 2023-12-31', () => {
  // $10,000.00 x 5% x 291/365 = $398.63
  const r = run({ amount: '10000', start: '2023-03-15', end: '2023-12-31', rate: '' });
  assert.equal(r.interestCents, 39863);
  assert.equal(r.totalCents, 1039863);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2023-03-16', '2023-12-31', 291, 5000, 1000000, 39863],
  ]);
  // next day: $10,000.00 x 5% x 1/365 = $1.37
  assert.equal(r.perDayCents, 137);
});

test('10000 from 2024-02-29 to 2025-02-28: leap day start, yearDays stays 365', () => {
  // $10,000.00 x 8% x 365/365 = $800.00
  const r = run({ amount: '10000', start: '2024-02-29', end: '2025-02-28', rate: '' });
  assert.equal(r.interestCents, 80000);
  assert.equal(r.totalCents, 1080000);
});

test('10000 from 2024-01-01 to 2024-12-31: leap year: 365 counted days at 8%', () => {
  // $10,000.00 x 8% x 365/365 = $800.00
  const r = run({ amount: '10000', start: '2024-01-01', end: '2024-12-31', rate: '' });
  assert.equal(r.interestCents, 80000);
  assert.equal(r.totalCents, 1080000);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2024-01-02', '2024-12-31', 365, 8000, 1000000, 80000],
  ]);
});

test('10000 from 2023-12-31 to 2024-12-31: Dec 31 judgment keeps the 2023 rate (366 counted days)', () => {
  // $10,000.00 x 5% x 366/365 = $501.37
  const r = run({ amount: '10000', start: '2023-12-31', end: '2024-12-31', rate: '' });
  assert.equal(r.interestCents, 50137);
  assert.equal(r.totalCents, 1050137);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2024-01-01', '2024-12-31', 366, 5000, 1000000, 50137],
  ]);
});

test('10000 from 2017-01-01 to 2018-01-01: first allowed date', () => {
  // $10,000.00 x 4% x 365/365 = $400.00
  const r = run({ amount: '10000', start: '2017-01-01', end: '2018-01-01', rate: '' });
  assert.equal(r.interestCents, 40000);
  assert.equal(r.totalCents, 1040000);
});

test('100.10 from 2019-01-01 to 2020-01-01: half a cent rounds up', () => {
  // $100.10 x 5% x 365/365 = $5.01
  const r = run({ amount: '100.10', start: '2019-01-01', end: '2020-01-01', rate: '' });
  assert.equal(r.interestCents, 501);
  assert.equal(r.totalCents, 10511);
});

test('10000 from 2022-06-30 to 2026-12-25: rate fixed for all years', () => {
  // $10,000.00 x 3% x 1639/365 = $1,347.12
  const r = run({ amount: '10000', start: '2022-06-30', end: '2026-12-25', rate: '' });
  assert.equal(r.interestCents, 134712);
  assert.equal(r.totalCents, 1134712);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2022-07-01', '2026-12-25', 1639, 3000, 1000000, 134712],
  ]);
});

test('10000 from 2027-12-31 to 2029-12-31: last allowed judgment date', () => {
  // $10,000.00 x 7% x 731/365 = $1,401.92
  const r = run({ amount: '10000', start: '2027-12-31', end: '2029-12-31', rate: '' });
  assert.equal(r.interestCents, 140192);
  assert.equal(r.totalCents, 1140192);
});

test('2,500.75 from 2021-07-04 to 2026-07-04: cents and commas', () => {
  // $2,500.75 x 3% x 1826/365 = $375.32
  const r = run({ amount: '2,500.75', start: '2021-07-04', end: '2026-07-04', rate: '' });
  assert.equal(r.interestCents, 37532);
  assert.equal(r.totalCents, 287607);
});

test('10000 from 2025-01-01 to 2025-07-01 at stated 9.125%: stated rate with three decimals', () => {
  // $10,000.00 x 9.125% x 181/365 = $452.50
  const r = run({ amount: '10000', start: '2025-01-01', end: '2025-07-01', rate: '9.125' });
  assert.equal(r.interestCents, 45250);
  assert.equal(r.totalCents, 1045250);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2025-01-02', '2025-07-01', 181, 9125, 1000000, 45250],
  ]);
  // next day: $10,000.00 x 9.125% x 1/365 = $2.50
  assert.equal(r.perDayCents, 250);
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

test('refuses: before 2017', () => {
  // before 2017; errors[0].field must be 'start'
  refuses({ amount: '10000', start: '2016-12-31', end: '2017-06-01', rate: '' }, 'start');
});

test('refuses: 2028 rate not published', () => {
  // 2028 rate not published; errors[0].field must be 'start'
  refuses({ amount: '10000', start: '2028-01-01', end: '2028-06-01', rate: '' }, 'start');
});
