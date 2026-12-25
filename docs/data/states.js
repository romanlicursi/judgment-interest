// How each state's arithmetic works. Rates are in rates.js.
// data: key in RATES and CHECKED. step: months in one line, counted from the start date.
// calendar: one line per calendar year. Neither: one line. fixed: the rate on the start date never changes.
// cap: highest rate allowed, in thousandths of a percent.
export const STATES = {
  texas: { name: 'Texas', data: 'texas', earliest: '2000-01-01', step: 12, fixed: true, compounds: true, cap: 18000 },
  ohio: { name: 'Ohio', data: 'ohio', earliest: '2017-01-01', fixed: true },
  michigan: { name: 'Michigan', data: 'michigan', earliest: '2002-07-01', step: 6, compounds: true, cap: 13000, startName: 'filing date', startLabel: 'Date the complaint was filed' },
  georgia: { name: 'Georgia', data: 'prime', earliest: '2003-07-01', fixed: true },
  oklahoma: { name: 'Oklahoma', data: 'oklahoma', earliest: '2005-01-01', calendar: true, compounds: true },
  arizona: { name: 'Arizona', data: 'prime', earliest: '2011-07-20', fixed: true },
  'new-jersey': { name: 'New Jersey', data: 'new-jersey', earliest: '2010-01-01', calendar: true },
  wisconsin: { name: 'Wisconsin', data: 'wisconsin', earliest: '2011-12-02', fixed: true },
};

export const slug = (key) => `${key}-judgment-interest-calculator`;
