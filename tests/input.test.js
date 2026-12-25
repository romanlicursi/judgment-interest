// Odd input found by an outside tester. Each case must answer fast and never hang.
import test from 'node:test';
import assert from 'node:assert/strict';
import { calculate, STATES } from '../docs/lib/interest.js';

for (const key of Object.keys(STATES)) {
  test(`${key}: refuses years after 2200 and very long rate text`, () => {
    const far = calculate(key, { amount: '10000', start: '9949-12-31', end: '9999-12-31', rate: '0' });
    assert.equal(far.ok, false);
    assert.deepEqual(far.errors.map((e) => e.field), ['start', 'end']);
    const began = performance.now();
    const long = calculate(key, { amount: '10000', start: '2024-09-19', end: '2024-09-20', rate: `1${' '.repeat(30000)}x` });
    assert.deepEqual(long.errors.map((e) => e.field), ['rate']);
    assert.ok(performance.now() - began < 200);
  });
}

test('the daily amount is called steady only when it is', () => {
  const note = (key) => calculate(key, { amount: '10000', start: '2024-03-15', end: '2024-12-30', rate: '' }).notes[0];
  assert.match(note('ohio'), /^Each day after Dec 30, 2024 adds about/);
  assert.match(note('oklahoma'), /^The next day, Dec 31, 2024, adds about/);
});

test('a rate over 100 names the state maximum', () => {
  const message = (key) => calculate(key, { amount: '10000', start: '2024-01-01', end: '2024-01-02', rate: '101' }).errors[0].message;
  assert.match(message('texas'), /from 0 to 18 /);
  assert.match(message('michigan'), /from 0 to 13 /);
  assert.match(message('ohio'), /from 0 to 100 /);
});
