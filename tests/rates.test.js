import test from 'node:test';
import assert from 'node:assert/strict';
import { RATES } from '../docs/data/rates.js';

// Each value was read from the official file for that state. Rates are thousandths of a percent.
const spot = {
  // Texas OCCC historical table of postjudgment rates (rev. 12/16/2026)
  texas: [['2003-07', 10000], ['2003-08', 5000], ['2008-03', 6000], ['2019-02', 5500], ['2024-11', 8000], ['2027-01', 7250]],
  // Ohio Department of Taxation, certified interest rates, table 1
  ohio: [[2017, 4000], [2021, 3000], [2024, 8000], [2027, 7000]],
  // Michigan Treasury certified 5-year note rate, plus 1% (MCL 600.6013(8))
  michigan: [['2002-07-01', 5360], ['2021-01-01', 1330], ['2024-01-01', 5392], ['2026-07-01', 4959]],
  // OSCN "Interest on Judgments (2026)" notice, postjudgment column
  oklahoma: [[2005, 7250], [2007, 10250], [2024, 10500], [2026, 8750]],
  // New Jersey Courts table of post-judgment rates (base rate, before the 2%)
  'new-jersey': [[2010, 1500], [2013, 250], [2025, 5500], [2027, 4000]],
  // Wisconsin Courts table of interest rates on civil judgments
  wisconsin: [['2011-12-02', 4250], ['2017-07-01', 5250], ['2022-07-01', 5750], ['2027-01-01', 8250]],
  // Federal Reserve H.15, bank prime loan, daily series: the day each new rate starts
  prime: [['2003-06-27', 4000], ['2020-03-16', 3250], ['2024-09-19', 8000], ['2026-12-10', 7250]],
};

for (const [table, rows] of Object.entries(spot)) {
  test(`${table} rows match the official source`, () => {
    for (const [key, rate] of rows) {
      const row = RATES[table].find((r) => r[0] === key);
      assert.ok(row, `${table} ${key} is missing`);
      assert.equal(row[1], rate, `${table} ${key}`);
    }
  });
}
