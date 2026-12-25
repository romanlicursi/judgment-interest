import test from 'node:test';
import assert from 'node:assert/strict';
import { calculate } from '../docs/lib/interest.js';

const run = (input) => {
  const r = calculate('michigan', input);
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  return r;
};
const refuses = (input, field) => {
  const r = calculate('michigan', input);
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
  // both methods give the same total, so no note
  assert.doesNotMatch(r.notes.join(' '), /every January 1 and July 1/);
});

test('10000 from 2024-01-01 to 2024-07-01: one interval, no compounding at the half year', () => {
  // $10,000.00 x 5.392% x 182/366 = $268.13
  const r = run({ amount: '10000', start: '2024-01-01', end: '2024-07-01', rate: '' });
  assert.equal(r.interestCents, 26813);
  assert.equal(r.totalCents, 1026813);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2024-01-02', '2024-07-01', 182, 5392, 1000000, 26813],
  ]);
  // next day: $10,000.00 x 5.359% x 1/366 = $1.46
  assert.equal(r.perDayCents, 146);
  // other method: $10,000.00 x 5.392% x 181/366 = $266.65; $10,000.00 x 5.359% x 1/366 = $1.46; sum = $268.11
  assert.match(r.notes.join(' ').replaceAll(',', ''), /every January 1 and July 1.*\$268\.11 of interest/);
});

test('10000 from 2024-01-01 to 2025-01-01: compounds only at the filing anniversary', () => {
  // $10,000.00 x 5.392% x 182/366 = $268.13; $10,000.00 x 5.359% x 184/366 = $269.41; sum = $537.54
  const r = run({ amount: '10000', start: '2024-01-01', end: '2025-01-01', rate: '' });
  assert.equal(r.interestCents, 53754);
  assert.equal(r.totalCents, 1053754);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2024-01-02', '2024-07-01', 182, 5392, 1000000, 26813],
    ['2024-07-02', '2025-01-01', 184, 5359, 1000000, 26941],
  ]);
  // next day: $10,537.54 x 5.016% x 1/365 = $1.45
  assert.equal(r.perDayCents, 145);
  // other method: $10,000.00 x 5.392% x 181/366 = $266.65; $10,000.00 x 5.359% x 184/366 = $269.41; $10,000.00 x 5.016% x 1/366 = $1.37; sum = $537.43
  assert.match(r.notes.join(' ').replaceAll(',', ''), /every January 1 and July 1.*\$537\.43 of interest/);
});

test('10000 from 2023-03-15 to 2026-12-25: several anniversaries; calendar-method note amount', () => {
  // $10,000.00 x 4.743% x 184/366 = $238.45; $10,000.00 x 4.762% x 182/366 = $236.80; $10,475.25 x 5.392% x 184/365 = $284.73; $10,475.25 x 5.359% x 181/365 = $278.38; $11,038.36 x 5.016% x 184/365 = $279.12; $11,038.36 x 5.083% x 181/365 = $278.23; $11,595.71 x 4.725% x 184/365 = $276.20; $11,595.71 x 4.959% x 101/365 = $159.12; sum = $2,031.03
  const r = run({ amount: '10000', start: '2023-03-15', end: '2026-12-25', rate: '' });
  assert.equal(r.interestCents, 203103);
  assert.equal(r.totalCents, 1203103);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2023-03-16', '2023-09-15', 184, 4743, 1000000, 23845],
    ['2023-09-16', '2024-03-15', 182, 4762, 1000000, 23680],
    ['2024-03-16', '2024-09-15', 184, 5392, 1047525, 28473],
    ['2024-09-16', '2025-03-15', 181, 5359, 1047525, 27838],
    ['2025-03-16', '2025-09-15', 184, 5016, 1103836, 27912],
    ['2025-09-16', '2026-03-15', 181, 5083, 1103836, 27823],
    ['2026-03-16', '2026-09-15', 184, 4725, 1159571, 27620],
    ['2026-09-16', '2026-12-25', 101, 4959, 1159571, 15912],
  ]);
  // next day: $11,595.71 x 4.959% x 1/365 = $1.58
  assert.equal(r.perDayCents, 158);
  // other method: $10,000.00 x 4.743% x 107/366 = $138.66; $10,000.00 x 4.762% x 184/366 = $239.40; $10,000.00 x 5.392% x 75/366 = $110.49; $10,488.55 x 5.392% x 107/365 = $165.79; $10,488.55 x 5.359% x 184/365 = $283.35; $10,488.55 x 5.016% x 74/365 = $106.66; $11,044.35 x 5.016% x 107/365 = $162.40; $11,044.35 x 5.083% x 184/365 = $283.00; $11,044.35 x 4.725% x 74/365 = $105.80; $11,595.55 x 4.725% x 107/365 = $160.61; $11,595.55 x 4.959% x 178/365 = $280.42; sum = $2,036.58
  assert.match(r.notes.join(' ').replaceAll(',', ''), /every January 1 and July 1.*\$2036\.58 of interest/);
});

test('10000 from 2023-08-31 to 2025-08-31: Aug 31 filing: interval edges Feb 29 2024 and Feb 28 2025', () => {
  // $10,000.00 x 4.762% x 182/366 = $236.80; $10,000.00 x 5.392% x 184/366 = $271.07; $10,507.87 x 5.359% x 181/365 = $279.24; $10,507.87 x 5.016% x 184/365 = $265.70; sum = $1,052.81
  const r = run({ amount: '10000', start: '2023-08-31', end: '2025-08-31', rate: '' });
  assert.equal(r.interestCents, 105281);
  assert.equal(r.totalCents, 1105281);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2023-09-01', '2024-02-29', 182, 4762, 1000000, 23680],
    ['2024-03-01', '2024-08-31', 184, 5392, 1000000, 27107],
    ['2024-09-01', '2025-02-28', 181, 5359, 1050787, 27924],
    ['2025-03-01', '2025-08-31', 184, 5016, 1050787, 26570],
  ]);
  // other method: $10,000.00 x 4.762% x 122/366 = $158.73; $10,000.00 x 5.392% x 182/366 = $268.13; $10,000.00 x 5.359% x 62/366 = $90.78; $10,517.64 x 5.359% x 122/365 = $188.39; $10,517.64 x 5.016% x 181/365 = $261.61; $10,517.64 x 5.083% x 62/365 = $90.81; sum = $1,058.45
  assert.match(r.notes.join(' ').replaceAll(',', ''), /every January 1 and July 1.*\$1058\.45 of interest/);
});

test('10000 from 2023-08-31 to 2024-03-01: one day after the Feb 29 interval edge', () => {
  // $10,000.00 x 4.762% x 182/366 = $236.80; $10,000.00 x 5.392% x 1/366 = $1.47; sum = $238.27
  const r = run({ amount: '10000', start: '2023-08-31', end: '2024-03-01', rate: '' });
  assert.equal(r.interestCents, 23827);
  assert.equal(r.totalCents, 1023827);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2023-09-01', '2024-02-29', 182, 4762, 1000000, 23680],
    ['2024-03-01', '2024-03-01', 1, 5392, 1000000, 147],
  ]);
  // other method: $10,000.00 x 4.762% x 122/366 = $158.73; $10,000.00 x 5.392% x 61/366 = $89.87; sum = $248.60
  assert.match(r.notes.join(' ').replaceAll(',', ''), /every January 1 and July 1.*\$248\.60 of interest/);
});

test('10000 from 2024-02-29 to 2026-03-01: leap day filing', () => {
  // $10,000.00 x 5.392% x 182/365 = $268.86; $10,000.00 x 5.359% x 183/365 = $268.68; $10,537.54 x 5.016% x 182/365 = $263.56; $10,537.54 x 5.083% x 183/365 = $268.55; $11,069.65 x 4.725% x 1/365 = $1.43; sum = $1,071.08
  const r = run({ amount: '10000', start: '2024-02-29', end: '2026-03-01', rate: '' });
  assert.equal(r.interestCents, 107108);
  assert.equal(r.totalCents, 1107108);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2024-03-01', '2024-08-29', 182, 5392, 1000000, 26886],
    ['2024-08-30', '2025-02-28', 183, 5359, 1000000, 26868],
    ['2025-03-01', '2025-08-29', 182, 5016, 1053754, 26356],
    ['2025-08-30', '2026-02-28', 183, 5083, 1053754, 26855],
    ['2026-03-01', '2026-03-01', 1, 4725, 1106965, 143],
  ]);
  // other method: $10,000.00 x 5.392% x 122/365 = $180.23; $10,000.00 x 5.359% x 184/365 = $270.15; $10,000.00 x 5.016% x 59/365 = $81.08; $10,531.46 x 5.016% x 122/365 = $176.57; $10,531.46 x 5.083% x 184/365 = $269.86; $10,531.46 x 4.725% x 59/365 = $80.44; $11,058.33 x 4.725% x 1/365 = $1.43; sum = $1,059.76
  assert.match(r.notes.join(' ').replaceAll(',', ''), /every January 1 and July 1.*\$1059\.76 of interest/);
});

test('10000 from 2023-12-31 to 2024-12-31: interval starting Dec 31 takes the July row; Jun 30 interval takes January', () => {
  // $10,000.00 x 4.762% x 182/366 = $236.80; $10,000.00 x 5.392% x 184/366 = $271.07; sum = $507.87
  const r = run({ amount: '10000', start: '2023-12-31', end: '2024-12-31', rate: '' });
  assert.equal(r.interestCents, 50787);
  assert.equal(r.totalCents, 1050787);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2024-01-01', '2024-06-30', 182, 4762, 1000000, 23680],
    ['2024-07-01', '2024-12-31', 184, 5392, 1000000, 27107],
  ]);
  // other method: $10,000.00 x 5.392% x 182/366 = $268.13; $10,000.00 x 5.359% x 184/366 = $269.41; sum = $537.54
  assert.match(r.notes.join(' ').replaceAll(',', ''), /every January 1 and July 1.*\$537\.54 of interest/);
});

test('10000 from 2002-07-01 to 2004-07-01: first allowed date', () => {
  // $10,000.00 x 5.36% x 184/365 = $270.20; $10,000.00 x 4.189% x 181/365 = $207.73; $10,477.93 x 3.603% x 184/366 = $189.79; $10,477.93 x 4.295% x 182/366 = $223.78; sum = $891.50
  const r = run({ amount: '10000', start: '2002-07-01', end: '2004-07-01', rate: '' });
  assert.equal(r.interestCents, 89150);
  assert.equal(r.totalCents, 1089150);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2002-07-02', '2003-01-01', 184, 5360, 1000000, 27020],
    ['2003-01-02', '2003-07-01', 181, 4189, 1000000, 20773],
    ['2003-07-02', '2004-01-01', 184, 3603, 1047793, 18979],
    ['2004-01-02', '2004-07-01', 182, 4295, 1047793, 22378],
  ]);
  // other method: $10,000.00 x 5.36% x 183/365 = $268.73; $10,000.00 x 4.189% x 181/365 = $207.73; $10,000.00 x 3.603% x 1/365 = $0.99; $10,477.45 x 3.603% x 183/366 = $188.75; $10,477.45 x 4.295% x 182/366 = $223.77; $10,477.45 x 4.357% x 1/366 = $1.25; sum = $891.22
  assert.match(r.notes.join(' ').replaceAll(',', ''), /every January 1 and July 1.*\$891\.22 of interest/);
});

test('10000 from 2024-03-15 to 2027-03-15: last allowed end: interval that began 2026-09-15', () => {
  // $10,000.00 x 5.392% x 184/365 = $271.82; $10,000.00 x 5.359% x 181/365 = $265.75; $10,537.57 x 5.016% x 184/365 = $266.45; $10,537.57 x 5.083% x 181/365 = $265.61; $11,069.63 x 4.725% x 184/365 = $263.67; $11,069.63 x 4.959% x 181/365 = $272.22; sum = $1,605.52
  const r = run({ amount: '10000', start: '2024-03-15', end: '2027-03-15', rate: '' });
  assert.equal(r.interestCents, 160552);
  assert.equal(r.totalCents, 1160552);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2024-03-16', '2024-09-15', 184, 5392, 1000000, 27182],
    ['2024-09-16', '2025-03-15', 181, 5359, 1000000, 26575],
    ['2025-03-16', '2025-09-15', 184, 5016, 1053757, 26645],
    ['2025-09-16', '2026-03-15', 181, 5083, 1053757, 26561],
    ['2026-03-16', '2026-09-15', 184, 4725, 1106963, 26367],
    ['2026-09-16', '2027-03-15', 181, 4959, 1106963, 27222],
  ]);
  // the next day has no published rate
  assert.equal(r.perDayCents, null);
  // the other method needs a rate that is not published, so no note
  assert.doesNotMatch(r.notes.join(' '), /every January 1 and July 1/);
});

test('98,765.43 from 2021-05-20 to 2026-05-20: cents and commas', () => {
  // $98,765.43 x 1.33% x 184/365 = $662.19; $98,765.43 x 1.739% x 181/365 = $851.71; $100,279.33 x 2.045% x 184/365 = $1,033.78; $100,279.33 x 3.458% x 181/365 = $1,719.58; $103,032.69 x 4.743% x 184/366 = $2,456.77; $103,032.69 x 4.762% x 182/366 = $2,439.80; $107,929.26 x 5.392% x 184/365 = $2,933.69; $107,929.26 x 5.359% x 181/365 = $2,868.19; $113,731.14 x 5.016% x 184/365 = $2,875.82; $113,731.14 x 5.083% x 181/365 = $2,866.72; sum = $20,708.25
  const r = run({ amount: '98,765.43', start: '2021-05-20', end: '2026-05-20', rate: '' });
  assert.equal(r.interestCents, 2070825);
  assert.equal(r.totalCents, 11947368);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2021-05-21', '2021-11-20', 184, 1330, 9876543, 66219],
    ['2021-11-21', '2022-05-20', 181, 1739, 9876543, 85171],
    ['2022-05-21', '2022-11-20', 184, 2045, 10027933, 103378],
    ['2022-11-21', '2023-05-20', 181, 3458, 10027933, 171958],
    ['2023-05-21', '2023-11-20', 184, 4743, 10303269, 245677],
    ['2023-11-21', '2024-05-20', 182, 4762, 10303269, 243980],
    ['2024-05-21', '2024-11-20', 184, 5392, 10792926, 293369],
    ['2024-11-21', '2025-05-20', 181, 5359, 10792926, 286819],
    ['2025-05-21', '2025-11-20', 184, 5016, 11373114, 287582],
    ['2025-11-21', '2026-05-20', 181, 5083, 11373114, 286672],
  ]);
  // other method: $98,765.43 x 1.33% x 41/365 = $147.55; $98,765.43 x 1.739% x 184/365 = $865.82; $98,765.43 x 2.045% x 140/365 = $774.70; $100,553.50 x 2.045% x 41/365 = $230.98; $100,553.50 x 3.458% x 184/365 = $1,752.86; $100,553.50 x 4.743% x 140/365 = $1,829.30; $104,366.64 x 4.743% x 41/366 = $554.52; $104,366.64 x 4.762% x 184/366 = $2,498.55; $104,366.64 x 5.392% x 141/366 = $2,167.95; $109,587.66 x 5.392% x 41/365 = $663.75; $109,587.66 x 5.359% x 184/365 = $2,960.54; $109,587.66 x 5.016% x 140/365 = $2,108.41; $115,320.36 x 5.016% x 41/365 = $649.76; $115,320.36 x 5.083% x 184/365 = $2,954.96; $115,320.36 x 4.725% x 140/365 = $2,089.98; sum = $22,249.63
  assert.match(r.notes.join(' ').replaceAll(',', ''), /every January 1 and July 1.*\$22249\.63 of interest/);
});

test('10000 from 2024-03-15 to 2026-03-15 at stated 13%: stated rate at the 13% cap, compounds on anniversaries', () => {
  // $10,000.00 x 13% x 184/365 = $655.34; $10,000.00 x 13% x 181/365 = $644.66; $11,300.00 x 13% x 184/365 = $740.54; $11,300.00 x 13% x 181/365 = $728.46; sum = $2,769.00
  const r = run({ amount: '10000', start: '2024-03-15', end: '2026-03-15', rate: '13' });
  assert.equal(r.interestCents, 276900);
  assert.equal(r.totalCents, 1276900);
  assert.deepEqual(r.rows.map((x) => [x.from, x.to, x.days, x.rate, x.baseCents, x.interestCents]), [
    ['2024-03-16', '2024-09-15', 184, 13000, 1000000, 65534],
    ['2024-09-16', '2025-03-15', 181, 13000, 1000000, 64466],
    ['2025-03-16', '2025-09-15', 184, 13000, 1130000, 74054],
    ['2025-09-16', '2026-03-15', 181, 13000, 1130000, 72846],
  ]);
  // no calendar note when a rate is given
  assert.doesNotMatch(r.notes.join(' '), /every January 1 and July 1/);
});

test('10000 from 2025-03-15 to 2028-03-15 at stated 7%: stated rate: the latest-date limit does not apply', () => {
  // $10,000.00 x 7% x 184/365 = $352.88; $10,000.00 x 7% x 181/365 = $347.12; $10,700.00 x 7% x 184/365 = $377.58; $10,700.00 x 7% x 181/365 = $371.42; $11,449.00 x 7% x 184/366 = $402.90; $11,449.00 x 7% x 182/366 = $398.53; sum = $2,250.43
  const r = run({ amount: '10000', start: '2025-03-15', end: '2028-03-15', rate: '7' });
  assert.equal(r.interestCents, 225043);
  assert.equal(r.totalCents, 1225043);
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

test('refuses: before 2002-07-01', () => {
  // before 2002-07-01; errors[0].field must be 'start'
  refuses({ amount: '10000', start: '2002-06-30', end: '2003-01-01', rate: '' }, 'start');
});

test('refuses: past the last interval with a published rate', () => {
  // past the last interval with a published rate; errors[0].field must be 'end'
  refuses({ amount: '10000', start: '2024-03-15', end: '2027-03-16', rate: '' }, 'end');
});

test('refuses: stated rate over 13%', () => {
  // stated rate over 13%; errors[0].field must be 'rate'
  refuses({ amount: '10000', start: '2024-01-10', end: '2024-06-10', rate: '13.001' }, 'rate');
});
