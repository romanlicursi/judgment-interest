import test from 'node:test';
import assert from 'node:assert/strict';
import { calculate } from '../docs/lib/interest.js';

const run = (input) => {
  const r = calculate('texas', input);
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  return r;
};
const refuses = (input, field) => {
  const r = calculate('texas', input);
  assert.equal(r.ok, false);
  assert.equal(r.errors[0].field, field, r.errors[0].message);
};

test('10000 from 2024-03-15 to 2024-03-15: same day', () => {
  // 0 counted days, so $0.00
  const r = run({ amount: '10000', start: '2024-03-15', end: '2024-03-15', rate: '' });
  assert.equal(r.interestCents, 0);
  assert.equal(r.totalCents, 1000000);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
  ]);
  assert.equal(r.rows.length, 0);
});

test('10000 from 2024-01-10 to 2024-10-28', () => {
  // $10,000.00 x 8.5% x 292/366 = $678.14
  const r = run({ amount: '10000', start: '2024-01-10', end: '2024-10-28', rate: '' });
  assert.equal(r.interestCents, 67814);
  assert.equal(r.totalCents, 1067814);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2024-01-11', '2024-10-28', 292, 8500, 1000000, 67814],
  ]);
  // next day: $10,000.00 x 8.5% x 1/366 = $2.32
  assert.equal(r.perDayCents, 232);
});

test('10000 from 2024-02-29 to 2026-03-01: Feb 29 judgment: anniversaries Feb 28 2025 and 2026', () => {
  // $10,000.00 x 8.5% x 365/365 = $850.00; $10,850.00 x 8.5% x 365/365 = $922.25; $11,772.25 x 8.5% x 1/365 = $2.74; sum = $1,774.99
  const r = run({ amount: '10000', start: '2024-02-29', end: '2026-03-01', rate: '' });
  assert.equal(r.interestCents, 177499);
  assert.equal(r.totalCents, 1177499);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2024-03-01', '2025-02-28', 365, 8500, 1000000, 85000],
    ['2025-03-01', '2026-02-28', 365, 8500, 1085000, 92225],
    ['2026-03-01', '2026-03-01', 1, 8500, 1177225, 274],
  ]);
  // next day: $11,772.25 x 8.5% x 1/365 = $2.74
  assert.equal(r.perDayCents, 274);
});

test('10000 from 2024-02-29 to 2028-03-01: Feb 29 judgment over four anniversaries, leap anniversary 2028', () => {
  // $10,000.00 x 8.5% x 365/365 = $850.00; $10,850.00 x 8.5% x 365/365 = $922.25; $11,772.25 x 8.5% x 365/365 = $1,000.64; $12,772.89 x 8.5% x 366/366 = $1,085.70; $13,858.59 x 8.5% x 1/365 = $3.23; sum = $3,861.82
  const r = run({ amount: '10000', start: '2024-02-29', end: '2028-03-01', rate: '' });
  assert.equal(r.interestCents, 386182);
  assert.equal(r.totalCents, 1386182);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2024-03-01', '2025-02-28', 365, 8500, 1000000, 85000],
    ['2025-03-01', '2026-02-28', 365, 8500, 1085000, 92225],
    ['2026-03-01', '2027-02-28', 365, 8500, 1177225, 100064],
    ['2027-03-01', '2028-02-29', 366, 8500, 1277289, 108570],
    ['2028-03-01', '2028-03-01', 1, 8500, 1385859, 323],
  ]);
});

test('10000 from 2019-06-15 to 2023-06-15: compounds four times; ends on an anniversary', () => {
  // $10,000.00 x 5.5% x 366/366 = $550.00; $10,550.00 x 5.5% x 365/365 = $580.25; $11,130.25 x 5.5% x 365/365 = $612.16; $11,742.41 x 5.5% x 365/365 = $645.83; sum = $2,388.24
  const r = run({ amount: '10000', start: '2019-06-15', end: '2023-06-15', rate: '' });
  assert.equal(r.interestCents, 238824);
  assert.equal(r.totalCents, 1238824);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2019-06-16', '2020-06-15', 366, 5500, 1000000, 55000],
    ['2020-06-16', '2021-06-15', 365, 5500, 1055000, 58025],
    ['2021-06-16', '2022-06-15', 365, 5500, 1113025, 61216],
    ['2022-06-16', '2023-06-15', 365, 5500, 1174241, 64583],
  ]);
  // next day: $12,388.24 x 5.5% x 1/366 = $1.86
  assert.equal(r.perDayCents, 186);
});

test('10000 from 2024-10-31 to 2025-10-31: last day of an 8.5% month', () => {
  // $10,000.00 x 8.5% x 365/365 = $850.00
  const r = run({ amount: '10000', start: '2024-10-31', end: '2025-10-31', rate: '' });
  assert.equal(r.interestCents, 85000);
  assert.equal(r.totalCents, 1085000);
});

test('10000 from 2024-11-01 to 2025-11-01: first day of an 8.0% month', () => {
  // $10,000.00 x 8% x 365/365 = $800.00
  const r = run({ amount: '10000', start: '2024-11-01', end: '2025-11-01', rate: '' });
  assert.equal(r.interestCents, 80000);
  assert.equal(r.totalCents, 1080000);
});

test('10000 from 2003-07-31 to 2005-07-31: 10% month stays 10% after the August 2003 change', () => {
  // $10,000.00 x 10% x 366/366 = $1,000.00; $11,000.00 x 10% x 365/365 = $1,100.00; sum = $2,100.00
  const r = run({ amount: '10000', start: '2003-07-31', end: '2005-07-31', rate: '' });
  assert.equal(r.interestCents, 210000);
  assert.equal(r.totalCents, 1210000);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2003-08-01', '2004-07-31', 366, 10000, 1000000, 100000],
    ['2004-08-01', '2005-07-31', 365, 10000, 1100000, 110000],
  ]);
});

test('10000 from 2000-01-01 to 2000-12-31: first allowed judgment date, leap year', () => {
  // $10,000.00 x 10% x 365/366 = $997.27
  const r = run({ amount: '10000', start: '2000-01-01', end: '2000-12-31', rate: '' });
  assert.equal(r.interestCents, 99727);
  assert.equal(r.totalCents, 1099727);
});

test('10000 from 2027-01-31 to 2028-01-31: last allowed judgment date', () => {
  // $10,000.00 x 7.25% x 365/365 = $725.00
  const r = run({ amount: '10000', start: '2027-01-31', end: '2028-01-31', rate: '' });
  assert.equal(r.interestCents, 72500);
  assert.equal(r.totalCents, 1072500);
  // next day: $10,725.00 x 7.25% x 1/366 = $2.12
  assert.equal(r.perDayCents, 212);
});

test('12,345.67 from 2023-09-01 to 2026-12-25: cents and commas, several anniversaries', () => {
  // $12,345.67 x 8.5% x 366/366 = $1,049.38; $13,395.05 x 8.5% x 365/365 = $1,138.58; $14,533.63 x 8.5% x 365/365 = $1,235.36; $15,768.99 x 8.5% x 115/365 = $422.31; sum = $3,845.63
  const r = run({ amount: '12,345.67', start: '2023-09-01', end: '2026-12-25', rate: '' });
  assert.equal(r.interestCents, 384563);
  assert.equal(r.totalCents, 1619130);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2023-09-02', '2024-09-01', 366, 8500, 1234567, 104938],
    ['2024-09-02', '2025-09-01', 365, 8500, 1339505, 113858],
    ['2025-09-02', '2026-09-01', 365, 8500, 1453363, 123536],
    ['2026-09-02', '2026-12-25', 115, 8500, 1576899, 42231],
  ]);
});

test('10000 from 2024-01-10 to 2026-01-10 at stated 18%: stated rate at the 18% cap compounds', () => {
  // $10,000.00 x 18% x 366/366 = $1,800.00; $11,800.00 x 18% x 365/365 = $2,124.00; sum = $3,924.00
  const r = run({ amount: '10000', start: '2024-01-10', end: '2026-01-10', rate: '18' });
  assert.equal(r.interestCents, 392400);
  assert.equal(r.totalCents, 1392400);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2024-01-11', '2025-01-10', 366, 18000, 1000000, 180000],
    ['2025-01-11', '2026-01-10', 365, 18000, 1180000, 212400],
  ]);
});

test('100000000 from 2024-01-10 to 2024-01-11: largest allowed amount, one day', () => {
  // $100,000,000.00 x 8.5% x 1/366 = $23,224.04
  const r = run({ amount: '100000000', start: '2024-01-10', end: '2024-01-11', rate: '' });
  assert.equal(r.interestCents, 2322404);
  assert.equal(r.totalCents, 10002322404);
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

test('refuses: before 2000-01-01', () => {
  // before 2000-01-01; errors[0].field must be 'start'
  refuses({ amount: '10000', start: '1999-12-31', end: '2000-06-01', rate: '' }, 'start');
});

test('refuses: February 2027 rate not published', () => {
  // February 2027 rate not published; errors[0].field must be 'start'
  refuses({ amount: '10000', start: '2027-02-01', end: '2027-06-01', rate: '' }, 'start');
});

test('refuses: stated rate over 18%', () => {
  // stated rate over 18%; errors[0].field must be 'rate'
  refuses({ amount: '10000', start: '2024-01-10', end: '2024-06-10', rate: '18.001' }, 'rate');
});

test('refuses: over $100,000,000', () => {
  // over $100,000,000; errors[0].field must be 'amount'
  refuses({ amount: '100000000.01', start: '2024-01-10', end: '2024-06-10', rate: '' }, 'amount');
});
