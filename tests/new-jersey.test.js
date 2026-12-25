import test from 'node:test';
import assert from 'node:assert/strict';
import { calculate } from '../docs/lib/interest.js';

const run = (input) => {
  const r = calculate('new-jersey', input);
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  return r;
};
const refuses = (input, field) => {
  const r = calculate('new-jersey', input);
  assert.equal(r.ok, false);
  assert.equal(r.errors[0].field, field, r.errors[0].message);
};

test('10000 from 2024-04-04 to 2024-04-04: same day', () => {
  // 0 counted days, so $0.00
  const r = run({ amount: '10000', start: '2024-04-04', end: '2024-04-04', rate: '' });
  assert.equal(r.interestCents, 0);
  assert.equal(r.totalCents, 1000000);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
  ]);
  assert.equal(r.rows.length, 0);
});

test('20000 from 2024-01-01 to 2024-12-31: exactly $20,000: no extra 2%', () => {
  // $20,000.00 x 3.5% x 365/366 = $698.09
  const r = run({ amount: '20000', start: '2024-01-01', end: '2024-12-31', rate: '' });
  assert.equal(r.interestCents, 69809);
  assert.equal(r.totalCents, 2069809);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2024-01-02', '2024-12-31', 365, 3500, 2000000, 69809],
  ]);
  // not over the limit: no note
  assert.doesNotMatch(r.notes.join(' '), /over the .*Special Civil Part/i);
});

test('20000.01 from 2024-01-01 to 2024-12-31: one cent over: plus 2%', () => {
  // $20,000.01 x 5.5% x 365/366 = $1,097.00
  const r = run({ amount: '20000.01', start: '2024-01-01', end: '2024-12-31', rate: '' });
  assert.equal(r.interestCents, 109700);
  assert.equal(r.totalCents, 2109701);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2024-01-02', '2024-12-31', 365, 5500, 2000001, 109700],
  ]);
  // over-limit note
  assert.match(r.notes.join(' ').replaceAll(',', ''), /over the \$20000 Special Civil Part limit/);
});

test('18000 from 2022-06-30 to 2023-06-30: before 2022-07-01 the limit is $15,000, so plus 2%', () => {
  // $18,000.00 x 2.25% x 184/365 = $204.16; $18,000.00 x 2.25% x 181/365 = $200.84; sum = $405.00
  const r = run({ amount: '18000', start: '2022-06-30', end: '2023-06-30', rate: '' });
  assert.equal(r.interestCents, 40500);
  assert.equal(r.totalCents, 1840500);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2022-07-01', '2022-12-31', 184, 2250, 1800000, 20416],
    ['2023-01-01', '2023-06-30', 181, 2250, 1800000, 20084],
  ]);
});

test('18000 from 2022-07-01 to 2023-07-01: from 2022-07-01 the limit is $20,000, so no extra', () => {
  // $18,000.00 x 0.25% x 183/365 = $22.56; $18,000.00 x 0.25% x 182/365 = $22.44; sum = $45.00
  const r = run({ amount: '18000', start: '2022-07-01', end: '2023-07-01', rate: '' });
  assert.equal(r.interestCents, 4500);
  assert.equal(r.totalCents, 1804500);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2022-07-02', '2022-12-31', 183, 250, 1800000, 2256],
    ['2023-01-01', '2023-07-01', 182, 250, 1800000, 2244],
  ]);
  // not over the limit: no note
  assert.doesNotMatch(r.notes.join(' '), /over the .*Special Civil Part/i);
});

test('15000 from 2021-05-05 to 2022-05-05: exactly $15,000 under the old limit', () => {
  // $15,000.00 x 1.5% x 240/365 = $147.95; $15,000.00 x 0.25% x 125/365 = $12.84; sum = $160.79
  const r = run({ amount: '15000', start: '2021-05-05', end: '2022-05-05', rate: '' });
  assert.equal(r.interestCents, 16079);
  assert.equal(r.totalCents, 1516079);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2021-05-06', '2021-12-31', 240, 1500, 1500000, 14795],
    ['2022-01-01', '2022-05-05', 125, 250, 1500000, 1284],
  ]);
});

test('15000.01 from 2021-05-05 to 2022-05-05: one cent over the old limit', () => {
  // $15,000.01 x 3.5% x 240/365 = $345.21; $15,000.01 x 2.25% x 125/365 = $115.58; sum = $460.79
  const r = run({ amount: '15000.01', start: '2021-05-05', end: '2022-05-05', rate: '' });
  assert.equal(r.interestCents, 46079);
  assert.equal(r.totalCents, 1546080);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2021-05-06', '2021-12-31', 240, 3500, 1500001, 34521],
    ['2022-01-01', '2022-05-05', 125, 2250, 1500001, 11558],
  ]);
});

test('10000 from 2023-03-15 to 2026-12-25: simple interest, one line per year', () => {
  // $10,000.00 x 0.25% x 291/365 = $19.93; $10,000.00 x 3.5% x 366/366 = $350.00; $10,000.00 x 5.5% x 365/365 = $550.00; $10,000.00 x 4.5% x 359/365 = $442.60; sum = $1,362.53
  const r = run({ amount: '10000', start: '2023-03-15', end: '2026-12-25', rate: '' });
  assert.equal(r.interestCents, 136253);
  assert.equal(r.totalCents, 1136253);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2023-03-16', '2023-12-31', 291, 250, 1000000, 1993],
    ['2024-01-01', '2024-12-31', 366, 3500, 1000000, 35000],
    ['2025-01-01', '2025-12-31', 365, 5500, 1000000, 55000],
    ['2026-01-01', '2026-12-25', 359, 4500, 1000000, 44260],
  ]);
  // next day: $10,000.00 x 4.5% x 1/365 = $1.23
  assert.equal(r.perDayCents, 123);
});

test('10000 from 2024-02-29 to 2025-03-01: leap day start', () => {
  // $10,000.00 x 3.5% x 306/366 = $292.62; $10,000.00 x 5.5% x 60/365 = $90.41; sum = $383.03
  const r = run({ amount: '10000', start: '2024-02-29', end: '2025-03-01', rate: '' });
  assert.equal(r.interestCents, 38303);
  assert.equal(r.totalCents, 1038303);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2024-03-01', '2024-12-31', 306, 3500, 1000000, 29262],
    ['2025-01-01', '2025-03-01', 60, 5500, 1000000, 9041],
  ]);
});

test('10000 from 2010-01-01 to 2012-12-31: first allowed date', () => {
  // $10,000.00 x 1.5% x 364/365 = $149.59; $10,000.00 x 0.5% x 365/365 = $50.00; $10,000.00 x 0.5% x 366/366 = $50.00; sum = $249.59
  const r = run({ amount: '10000', start: '2010-01-01', end: '2012-12-31', rate: '' });
  assert.equal(r.interestCents, 24959);
  assert.equal(r.totalCents, 1024959);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2010-01-02', '2010-12-31', 364, 1500, 1000000, 14959],
    ['2011-01-01', '2011-12-31', 365, 500, 1000000, 5000],
    ['2012-01-01', '2012-12-31', 366, 500, 1000000, 5000],
  ]);
});

test('10000 from 2025-12-31 to 2027-12-31: last allowed end; 2028 unpublished', () => {
  // $10,000.00 x 4.5% x 365/365 = $450.00; $10,000.00 x 4% x 365/365 = $400.00; sum = $850.00
  const r = run({ amount: '10000', start: '2025-12-31', end: '2027-12-31', rate: '' });
  assert.equal(r.interestCents, 85000);
  assert.equal(r.totalCents, 1085000);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2026-01-01', '2026-12-31', 365, 4500, 1000000, 45000],
    ['2027-01-01', '2027-12-31', 365, 4000, 1000000, 40000],
  ]);
  // the next day has no published rate
  assert.equal(r.perDayCents, null);
});

test('45,678.90 from 2019-08-08 to 2021-08-08: cents and commas, over the limit', () => {
  // $45,678.90 x 3.5% x 145/365 = $635.12; $45,678.90 x 4.5% x 366/366 = $2,055.55; $45,678.90 x 3.5% x 220/365 = $963.64; sum = $3,654.31
  const r = run({ amount: '45,678.90', start: '2019-08-08', end: '2021-08-08', rate: '' });
  assert.equal(r.interestCents, 365431);
  assert.equal(r.totalCents, 4933321);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2019-08-09', '2019-12-31', 145, 3500, 4567890, 63512],
    ['2020-01-01', '2020-12-31', 366, 4500, 4567890, 205555],
    ['2021-01-01', '2021-08-08', 220, 3500, 4567890, 96364],
  ]);
});

test('50000 from 2024-01-01 to 2025-01-01 at stated 7.5%: stated rate replaces rate plus 2%', () => {
  // $50,000.00 x 7.5% x 365/366 = $3,739.75; $50,000.00 x 7.5% x 1/365 = $10.27; sum = $3,750.02
  const r = run({ amount: '50000', start: '2024-01-01', end: '2025-01-01', rate: '7.5' });
  assert.equal(r.interestCents, 375002);
  assert.equal(r.totalCents, 5375002);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2024-01-02', '2024-12-31', 365, 7500, 5000000, 373975],
    ['2025-01-01', '2025-01-01', 1, 7500, 5000000, 1027],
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

test('refuses: before 2010', () => {
  // before 2010; errors[0].field must be 'start'
  refuses({ amount: '10000', start: '2009-12-31', end: '2010-06-01', rate: '' }, 'start');
});

test('refuses: 2028 rate not published', () => {
  // 2028 rate not published; errors[0].field must be 'end'
  refuses({ amount: '10000', start: '2027-05-01', end: '2028-01-01', rate: '' }, 'end');
});
