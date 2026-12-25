// Rechecks every official source and lists what changed.
//   node scripts/refresh.mjs           compare only (exit code 1 if something changed or failed)
//   node scripts/refresh.mjs --write   also save the new figures to docs/data/rates.js
// Needs curl, unzip and pdftotext (poppler). Rates are whole thousandths of a percent: 4.959% -> 4959.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);
const OUT = new URL('../docs/data/rates.js', import.meta.url);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rates-'));
const UA = 'Mozilla/5.0 (compatible; rate-refresh)';
const BROWSER = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Safari/537.36';

async function get(url, name) {
  const file = path.join(tmp, name);
  const args = (ua) => ['-sSL', '--fail', '--http1.1', '--compressed', '--connect-timeout', '10', '-m', '50', '-A', ua, url, '-o', file];
  try { await run('curl', args(UA)); } catch { await run('curl', args(BROWSER)); }
  return file;
}
const text = async (url, name) => fs.readFileSync(await get(url, name), 'utf8')
  .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/\s+/g, ' ');
const pdf = async (url, name) => (await run('pdftotext', ['-layout', await get(url, name), '-'])).stdout;
const milli = (s) => Math.round(Number(s) * 1000);
const need = (ok, msg) => { if (!ok) throw new Error(msg); };

const SOURCES = {
  // [month, rate] for judgments rendered in that month
  async texas() {
    const page = fs.readFileSync(await get('https://occc.texas.gov/publications/interest-rates/', 'tx.html'), 'utf8');
    const url = page.match(/https:[^"]*PostjudgmentInterestRate_History\.pdf/i)?.[0];
    need(url, 'no link to the history table');
    const rows = [];
    for (const l of (await pdf(url, 'tx.pdf')).split('\n')) {
      const m = l.match(/^\s*(\d{4})\s+(\d.*%)\s*$/);
      if (!m || Number(m[1]) < 2000) continue;
      m[2].match(/[\d.]+(?=%)/g).forEach((r, i) => rows.push([`${m[1]}-${String(i + 1).padStart(2, '0')}`, milli(r)]));
    }
    rows.sort((a, b) => (a[0] < b[0] ? -1 : 1));
    rows.forEach((r, i) => { if (i) { const [y, m] = rows[i - 1][0].split('-').map(Number); need(r[0] === (m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`), `gap before ${r[0]}`); } });
    return rows;
  },
  // [year, rate] "most taxes" rate, set under R.C. 5703.47
  async ohio() {
    const t = (await text('https://tax.ohio.gov/researcher/interest-rates', 'oh.html')).match(/Table 1 - ([\s\S]*?)Table 2/)?.[1] ?? '';
    return [...t.matchAll(/(20\d\d)\*? (\d+(?:\.\d+)?)% \d/g)].map((m) => [Number(m[1]), milli(m[2])]).reverse();
  },
  // [start date, average note yield + 1%]
  async michigan() {
    const t = (await text('https://www.michigan.gov/taxes/interest-rates-for-money-judgments', 'mi.html')).split('TIME PERIOD INTEREST RATE')[1] ?? '';
    return [...t.matchAll(/\b([17])\/1\/(\d{4}) (\d+\.\d+)%/g)].map((m) => [`${m[2]}-0${m[1]}-01`, milli(m[3]) + 1000]).filter((r) => r[0] >= '2002').reverse();
  },
  // [year, postjudgment rate]
  async oklahoma() {
    const index = fs.readFileSync(await get('https://www.oscn.net/applications/oscn/index.asp?ftdb=STOKIN&level=1', 'okx.html'), 'latin1');
    const ids = [...index.matchAll(/CiteID=(\d+)/g)].map((m) => Number(m[1])).concat(551111);
    const t = await text(`https://www.oscn.net/applications/oscn/DeliverDocument.asp?CiteID=${Math.max(...ids)}`, 'ok.html');
    need(/Interest on Judgments/.test(t), 'the newest notice is not about interest on judgments');
    const list = t.split('Interest Rates by Year')[1] ?? '';
    const rows = [...list.matchAll(/ (20\d\d) (\d+\.\d+)% \d+\.\d+%/g)].map((m) => [Number(m[1]), milli(m[2])]);
    need(/January 1, 2013 through June 30, 2013[^%]*5\.25%/.test(list) && /November 1, 2013 through[^%]*5\.25%/.test(list), '2013 rows changed');
    rows.push([2013, 5250]);
    return rows.filter((r) => r[0] >= 2005).sort((a, b) => a[0] - b[0]);
  },
  // [year, rate for judgments at or below the Special Civil Part limit]
  async 'new-jersey'() {
    const t = await pdf('https://www.njcourts.gov/sites/default/files/courts/civil/postprejudgmentrates.pdf', 'nj.pdf');
    need(/currently \$20,000/.test(t) && /2\.0% should be added/.test(t), 'the note on the limit or the extra 2% changed');
    return [...t.matchAll(/^\s+(20\d\d)\s+(\d+(?:\.\d+)?)%/gm)].map((m) => [Number(m[1]), milli(m[2])]).filter((r) => r[0] >= 2010);
  },
  // [first entry date, rate]
  async wisconsin() {
    const t = await pdf('https://www.wicourts.gov/services/public/selfhelp/docs/interestrate.pdf', 'wi.pdf');
    need(/December 2.December 31, 2011\s+4\.25/.test(t), 'the first row changed');
    const rows = [['2011-12-02', 4250]];
    for (const m of t.matchAll(/(January|July) 1.(?:June 30|December 31), (\d{4})\s+(\d+(?:\.\d+)?)/g)) rows.push([`${m[2]}-${m[1] === 'July' ? '07' : '01'}-01`, milli(m[3])]);
    return rows;
  },
  // [first day, bank prime loan rate], plus the last day in the file. Used for Georgia and Arizona.
  async prime() {
    const zip = await get('https://www.federalreserve.gov/datadownload/Output.aspx?rel=H15&filetype=zip', 'h15.zip');
    const { stdout } = await run('sh', ['-c', `unzip -p '${zip}' H15_data.xml | awk '/SERIES_NAME=/{on=index($0,"SERIES_NAME=\\"RIFSPBLP_N.D\\"")>0} on && /<frb:Obs/'`], { maxBuffer: 64e6 });
    const rows = [];
    let last = '';
    for (const l of stdout.split('\n')) {
      const [v, d, s] = ['OBS_VALUE', 'TIME_PERIOD', 'OBS_STATUS'].map((k) => l.match(new RegExp(`${k}="([^"]*)"`))?.[1]);
      if (s !== 'A' || !(Number(v) > 0)) continue;
      last = d;
      if (rows.at(-1)?.[1] !== milli(v)) rows.push([d, milli(v)]);
    }
    const from = rows.findLastIndex((r) => r[0] <= '2003-07-01');
    need(from >= 0, 'no prime rate data');
    return [...rows.slice(from), ['last', last]];
  },
};

// Words in each rule that the calculators depend on. If one is gone, a person must read the law again.
const RULES = [
  ['Texas Finance Code ch. 304', 'https://tcss.legis.texas.gov/resources/FI/htm/FI.304.htm', [/compounds annually/, /ending on the date the judgment is satisfied/, /18 percent a year/]],
  ['Ohio R.C. 1343.03', 'https://codes.ohio.gov/ohio-revised-code/section-1343.03', [/That rate shall remain in effect until the judgment, decree, or order is satisfied/]],
  ['Michigan MCL 600.6013', 'https://www.legislature.mi.gov/Laws/MCL?objectName=mcl-600-6013', [/calculated at 6-month intervals from the date of filing the complaint/, /compounded annually/, /shall not exceed 13% per year/]],
  ['Oklahoma 12 O.S. 727.1', 'https://www.oscn.net/applications/oscn/DeliverDocument.asp?CiteID=440618', [/together with postjudgment interest previously accrued/, /A separate computation/]],
  ['Arizona A.R.S. 44-1201', 'https://www.azleg.gov/ars/44/01201.htm', [/lesser of ten percent a year/, /one percent plus the prime rate/, /first business day following publication/, /shall not change after it is entered/]],
  ['Wisconsin Stat. 815.05(8)', 'https://docs.legis.wisconsin.gov/statutes/statutes/815/05/8', [/annual rate equal to 1 percent plus the prime rate in effect on January 1/]],
];

const old = fs.existsSync(OUT) ? await import(`${OUT.href}?t=${Date.now()}`) : { RATES: {}, CHECKED: {} };
const today = new Date().toLocaleDateString('en-CA');
const RATES = { ...old.RATES };
const CHECKED = { ...old.CHECKED };
let changes = 0;
let failures = 0;
const log = [];

await Promise.all([
  ...Object.entries(SOURCES).map(async ([key, read]) => {
    try {
      const rows = await read();
      need(rows.length > 5, `only ${rows.length} rows found`);
      need(rows.every((r) => r[0] === 'last' || (r[1] > 0 && r[1] < 20000)), 'a rate is out of range');
      const before = new Map(old.RATES[key] ?? []);
      const after = new Map(rows);
      const diff = [];
      for (const [k, v] of after) if (before.get(k) !== v) diff.push(before.has(k) ? `${k}: ${before.get(k)} -> ${v}` : `${k}: new, ${v}`);
      for (const k of before.keys()) if (!after.has(k)) diff.push(`${k}: gone from the source`);
      const real = diff.filter((d) => !d.startsWith('last'));
      changes += real.length;
      log.push(`${real.length ? 'CHANGED' : 'same   '} ${key}: ${rows.length} rows${real.length ? `\n    ${real.slice(0, 12).join('\n    ')}${real.length > 12 ? `\n    and ${real.length - 12} more` : ''}` : ''}`);
      RATES[key] = rows;
      CHECKED[key] = today;
    } catch (e) { failures += 1; log.push(`FAILED  ${key}: ${String(e.message).split('\n')[0]}`); }
  }),
  ...RULES.map(async ([name, url, words], i) => {
    try {
      const t = await text(url, `rule${i}.html`);
      const gone = words.filter((w) => !w.test(t));
      changes += gone.length;
      log.push(gone.length ? `CHANGED ${name}: these words are gone, read the law again: ${gone.join(' ; ')}` : `same    ${name}: rule text`);
    } catch (e) { failures += 1; log.push(`FAILED  ${name}: ${String(e.message).split('\n')[0]}`); }
  }),
]);
fs.rmSync(tmp, { recursive: true });
console.log(log.sort().join('\n'));
console.log('by hand Georgia O.C.G.A. 7-4-12: the state gives no plain text page. Read it at https://law.justia.com/codes/georgia/title-7/chapter-4/article-1/section-7-4-12/');
console.log(`\n${changes} change(s), ${failures} failure(s).`);

if (process.argv.includes('--write')) {
  const show = (rows) => `[\n${rows.map((r) => `    ${JSON.stringify(r)},`).join('\n')}\n  ]`;
  const body = Object.keys(SOURCES).map((k) => `  ${JSON.stringify(k)}: ${show(RATES[k] ?? [])},`).join('\n');
  fs.writeFileSync(OUT, `// Made by scripts/refresh.mjs from the official sources. Do not edit by hand.\n// Rates are whole thousandths of a percent: 4.959% -> 4959.\nexport const CHECKED = ${JSON.stringify(CHECKED, null, 2)};\n\nexport const RATES = {\n${body}\n};\n`);
  console.log('Saved docs/data/rates.js. Now run: npm run build && npm test');
}
process.exitCode = changes || failures ? 1 : 0;
