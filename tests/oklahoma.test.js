import test from 'node:test';
import assert from 'node:assert/strict';
import { calculate } from '../docs/lib/interest.js';

const run = (input) => {
  const r = calculate('oklahoma', input);
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  return r;
};
const refuses = (input, field) => {
  const r = calculate('oklahoma', input);
  assert.equal(r.ok, false);
  assert.equal(r.errors[0].field, field, r.errors[0].message);
};

test('10000 from 2024-06-30 to 2024-06-30: same day', () => {
  // 0 counted days, so $0.00
  const r = run({ amount: '10000', start: '2024-06-30', end: '2024-06-30', rate: '' });
  assert.equal(r.interestCents, 0);
  assert.equal(r.totalCents, 1000000);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
  ]);
  assert.equal(r.rows.length, 0);
});

test('10000 from 2024-01-01 to 2024-12-31: one leap year, /366', () => {
  // $10,000.00 x 10.5% x 365/366 = $1,047.13
  const r = run({ amount: '10000', start: '2024-01-01', end: '2024-12-31', rate: '' });
  assert.equal(r.interestCents, 104713);
  assert.equal(r.totalCents, 1104713);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2024-01-02', '2024-12-31', 365, 10500, 1000000, 104713],
  ]);
  // next day: $11,047.13 x 9.5% x 1/365 = $2.88
  assert.equal(r.perDayCents, 288);
});

test('10000 from 2023-03-15 to 2026-12-25: new rate and compounding each January 1', () => {
  // $10,000.00 x 9.5% x 291/365 = $757.40; $10,757.40 x 10.5% x 366/366 = $1,129.53; $11,886.93 x 9.5% x 365/365 = $1,129.26; $13,016.19 x 8.75% x 359/365 = $1,120.19; sum = $4,136.38
  const r = run({ amount: '10000', start: '2023-03-15', end: '2026-12-25', rate: '' });
  assert.equal(r.interestCents, 413638);
  assert.equal(r.totalCents, 1413638);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2023-03-16', '2023-12-31', 291, 9500, 1000000, 75740],
    ['2024-01-01', '2024-12-31', 366, 10500, 1075740, 112953],
    ['2025-01-01', '2025-12-31', 365, 9500, 1188693, 112926],
    ['2026-01-01', '2026-12-25', 359, 8750, 1301619, 112019],
  ]);
  // next day: $13,016.19 x 8.75% x 1/365 = $3.12
  assert.equal(r.perDayCents, 312);
});

test('10000 from 2023-12-31 to 2024-01-01: Dec 31 judgment: first counted day is in 2024', () => {
  // $10,000.00 x 10.5% x 1/366 = $2.87
  const r = run({ amount: '10000', start: '2023-12-31', end: '2024-01-01', rate: '' });
  assert.equal(r.interestCents, 287);
  assert.equal(r.totalCents, 1000287);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2024-01-01', '2024-01-01', 1, 10500, 1000000, 287],
  ]);
});

test('10000 from 2023-12-30 to 2023-12-31: last day of a year', () => {
  // $10,000.00 x 9.5% x 1/365 = $2.60
  const r = run({ amount: '10000', start: '2023-12-30', end: '2023-12-31', rate: '' });
  assert.equal(r.interestCents, 260);
  assert.equal(r.totalCents, 1000260);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2023-12-31', '2023-12-31', 1, 9500, 1000000, 260],
  ]);
  // next day: $10,002.60 x 10.5% x 1/366 = $2.87
  assert.equal(r.perDayCents, 287);
});

test('10000 from 2024-02-29 to 2025-02-28: leap day start', () => {
  // $10,000.00 x 10.5% x 306/366 = $877.87; $10,877.87 x 9.5% x 59/365 = $167.04; sum = $1,044.91
  const r = run({ amount: '10000', start: '2024-02-29', end: '2025-02-28', rate: '' });
  assert.equal(r.interestCents, 104491);
  assert.equal(r.totalCents, 1104491);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2024-03-01', '2024-12-31', 306, 10500, 1000000, 87787],
    ['2025-01-01', '2025-02-28', 59, 9500, 1087787, 16704],
  ]);
});

test('10000 from 2005-01-01 to 2008-12-31: first allowed date, four rates', () => {
  // $10,000.00 x 7.25% x 364/365 = $723.01; $10,723.01 x 9.25% x 365/365 = $991.88; $11,714.89 x 10.25% x 365/365 = $1,200.78; $12,915.67 x 9.25% x 366/366 = $1,194.70; sum = $4,110.37
  const r = run({ amount: '10000', start: '2005-01-01', end: '2008-12-31', rate: '' });
  assert.equal(r.interestCents, 411037);
  assert.equal(r.totalCents, 1411037);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2005-01-02', '2005-12-31', 364, 7250, 1000000, 72301],
    ['2006-01-01', '2006-12-31', 365, 9250, 1072301, 99188],
    ['2007-01-01', '2007-12-31', 365, 10250, 1171489, 120078],
    ['2008-01-01', '2008-12-31', 366, 9250, 1291567, 119470],
  ]);
});

test('10000 from 2025-12-31 to 2026-12-31: last allowed end; 2027 unpublished', () => {
  // $10,000.00 x 8.75% x 365/365 = $875.00
  const r = run({ amount: '10000', start: '2025-12-31', end: '2026-12-31', rate: '' });
  assert.equal(r.interestCents, 87500);
  assert.equal(r.totalCents, 1087500);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2026-01-01', '2026-12-31', 365, 8750, 1000000, 87500],
  ]);
  // the next day has no published rate
  assert.equal(r.perDayCents, null);
});

test('12,345.67 from 2020-07-15 to 2022-07-15: cents and commas', () => {
  // $12,345.67 x 6.75% x 169/366 = $384.79; $12,730.46 x 5.25% x 365/365 = $668.35; $13,398.81 x 5.25% x 196/365 = $377.74; sum = $1,430.88
  const r = run({ amount: '12,345.67', start: '2020-07-15', end: '2022-07-15', rate: '' });
  assert.equal(r.interestCents, 143088);
  assert.equal(r.totalCents, 1377655);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2020-07-16', '2020-12-31', 169, 6750, 1234567, 38479],
    ['2021-01-01', '2021-12-31', 365, 5250, 1273046, 66835],
    ['2022-01-01', '2022-07-15', 196, 5250, 1339881, 37774],
  ]);
});

test('10000 from 2023-07-01 to 2025-07-01 at stated 6%: stated rate still compounds each January 1', () => {
  // $10,000.00 x 6% x 183/365 = $300.82; $10,300.82 x 6% x 366/366 = $618.05; $10,918.87 x 6% x 182/365 = $326.67; sum = $1,245.54
  const r = run({ amount: '10000', start: '2023-07-01', end: '2025-07-01', rate: '6' });
  assert.equal(r.interestCents, 124554);
  assert.equal(r.totalCents, 1124554);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2023-07-02', '2023-12-31', 183, 6000, 1000000, 30082],
    ['2024-01-01', '2024-12-31', 366, 6000, 1030082, 61805],
    ['2025-01-01', '2025-07-01', 182, 6000, 1091887, 32667],
  ]);
});

test('10000 from 2026-07-01 to 2028-07-01 at stated 6%: stated rate: the latest-date limit does not apply', () => {
  // $10,000.00 x 6% x 183/365 = $300.82; $10,300.82 x 6% x 365/365 = $618.05; $10,918.87 x 6% x 183/366 = $327.57; sum = $1,246.44
  const r = run({ amount: '10000', start: '2026-07-01', end: '2028-07-01', rate: '6' });
  assert.equal(r.interestCents, 124644);
  assert.equal(r.totalCents, 1124644);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2026-07-02', '2026-12-31', 183, 6000, 1000000, 30082],
    ['2027-01-01', '2027-12-31', 365, 6000, 1030082, 61805],
    ['2028-01-01', '2028-07-01', 183, 6000, 1091887, 32757],
  ]);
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

test('refuses: before 2005', () => {
  // before 2005; errors[0].field must be 'start'
  refuses({ amount: '10000', start: '2004-12-31', end: '2005-06-01', rate: '' }, 'start');
});

test('refuses: 2027 rate not published', () => {
  // 2027 rate not published; errors[0].field must be 'end'
  refuses({ amount: '10000', start: '2026-05-01', end: '2027-02-01', rate: '' }, 'end');
});
