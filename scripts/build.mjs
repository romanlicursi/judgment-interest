// Writes the plain HTML pages, sitemap and robots.txt into docs/. No dependencies.
import fs from 'node:fs';
import { RATES, CHECKED } from '../docs/data/rates.js';
import { STATES, slug } from '../docs/data/states.js';
import { arizonaFrom, officialRate } from '../docs/lib/interest.js';
import { fmtDate } from '../docs/lib/dates.js';
import { pct } from '../docs/lib/money.js';

const BASE = 'https://romanlicursi.github.io/judgment-interest/';
const OUT = new URL('../docs/', import.meta.url);
const SITE = 'Judgment interest calculators';

const H15 = ['Federal Reserve H.15: bank prime loan rate', 'https://www.federalreserve.gov/releases/h15/'];
const COMMON_GAPS = ['Contract rates, unless you type the rate in the rate field.', 'Partial payments.', 'Child support.', 'Judgments against the government.'];
const DAYS = 'The start date does not count. The end date does. If your court also counts the start date, the interest is about one day higher.';

const PAGES = {
  texas: {
    lede: 'Find the interest on a Texas judgment and see every line of the math.',
    sources: [['Texas Office of Consumer Credit Commissioner: interest rates', 'https://occc.texas.gov/publications/interest-rates/'], ['Texas Finance Code, Chapter 304', 'https://tcss.legis.texas.gov/resources/FI/htm/FI.304.htm']],
    how: ['The rate for the month of the judgment applies. It does not change later.', 'Interest compounds once a year, on each anniversary of the judgment (Sec. 304.006).', 'A rate above 18% is not allowed (Sec. 304.002).', 'Sec. 304.005 says that interest begins on the date of the judgment. This calculator counts from the next day, so the judgment date itself adds no interest. If your court counts that date too, the interest is about one day higher.'],
  },
  ohio: {
    lede: 'Find the interest on an Ohio judgment and see the math.',
    sources: [['Ohio Department of Taxation: interest rates', 'https://tax.ohio.gov/researcher/interest-rates'], ['Ohio Revised Code 1343.03', 'https://codes.ohio.gov/ohio-revised-code/section-1343.03']],
    how: ['The rate for the calendar year of the judgment applies.', 'The rate does not change later (R.C. 1343.03(B)).', 'Interest is figured on the judgment amount only, using a 365 day year.', DAYS],
  },
  michigan: {
    lede: 'Find the interest on a Michigan money judgment from the date the complaint was filed.',
    sources: [['Michigan Department of Treasury: interest rates for money judgments', 'https://www.michigan.gov/taxes/interest-rates-for-money-judgments'], ['Michigan Compiled Laws 600.6013', 'https://www.legislature.mi.gov/Laws/MCL?objectName=mcl-600-6013']],
    how: ['Interest runs from the date the complaint was filed.', 'The rate is set for each 6 month interval from the filing date. The rate in force on the first day of the interval applies (MCL 600.6013(8)).', 'Interest compounds once a year, on each anniversary of the filing date.', 'A rate above 13% is not allowed (MCL 600.6013(7)).', DAYS],
    gaps: ['Prejudgment interest rules for tort cases, and interest on future damages.'],
  },
  georgia: {
    lede: 'Find the interest on a Georgia judgment and see the math.',
    sources: [H15, ['O.C.G.A. 7-4-12 (a copy of the code on Justia, not a state site)', 'https://law.justia.com/codes/georgia/title-7/chapter-4/article-1/section-7-4-12/']],
    how: ['The rate is the prime rate on the judgment date plus 3% (O.C.G.A. 7-4-12).', 'This rule covers lawsuits filed on or after Jul 1, 2003. The filing date matters, not only the judgment date.', 'The rate does not change later.', 'Interest is figured on the judgment amount only, using a 365 day year.', DAYS],
    gaps: ['Judgments in lawsuits filed before Jul 1, 2003, even if the judgment came later.'],
  },
  oklahoma: {
    lede: 'Find the interest on an Oklahoma judgment, one calendar year at a time.',
    sources: [['Oklahoma State Courts Network: judgment interest rates', 'https://www.oscn.net/applications/oscn/DeliverDocument.asp?CiteID=551111'], ['Oklahoma Statutes, Title 12, Section 727.1', 'https://www.oscn.net/applications/oscn/DeliverDocument.asp?CiteID=440618']],
    how: ['Each calendar year has its own rate (12 O.S. 727.1(C)).', 'On each January 1, the interest earned so far is added to the amount that earns interest.', 'A year has 365 or 366 days, to match that calendar year.', DAYS],
  },
  arizona: {
    lede: 'Find the interest on an Arizona judgment and see the math.',
    sources: [['Arizona Revised Statutes 44-1201', 'https://www.azleg.gov/ars/44/01201.htm'], H15],
    how: ['The rate is the prime rate plus 1%, or 10%, whichever is less (A.R.S. 44-1201(B)).', 'The rate is set when the judgment is entered. It does not change later.', 'For judgments from Sep 14, 2024, a new prime rate counts from the first business day after it is published.', 'Interest is figured on the judgment amount only, using a 365 day year.', DAYS],
    gaps: ['Medical debt. Arizona sets a lower rate for it, at most 3% a year, so do not use this result.'],
  },
  'new-jersey': {
    lede: 'Find the interest on a New Jersey judgment, one calendar year at a time.',
    sources: [['New Jersey Courts: post-judgment and prejudgment interest rates', 'https://www.njcourts.gov/sites/default/files/courts/civil/postprejudgmentrates.pdf']],
    how: ['Each calendar year has its own rate.', 'Add 2% if the judgment is more than the Special Civil Part limit on the judgment date (R. 4:42-11(a)). The limit is $20,000 from Jul 1, 2022 and $15,000 before that.', 'This is simple interest. Interest does not earn interest.', 'A year has 365 or 366 days, to match that calendar year.', DAYS],
  },
  wisconsin: {
    lede: 'Find the interest on a Wisconsin judgment and see the math.',
    sources: [['Wisconsin Court System: judgment interest rates', 'https://www.wicourts.gov/services/public/selfhelp/docs/interestrate.pdf'], ['Wisconsin Statutes 815.05(8)', 'https://docs.legis.wisconsin.gov/statutes/statutes/815/05/8']],
    how: ['The rate in force on the judgment date applies (Stat. 815.05(8)).', 'The rate does not change later.', 'Interest is figured on the judgment amount only, using a 365 day year.', DAYS],
  },
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const list = (items) => `<ul>\n${items.map((i) => `<li>${esc(i)}</li>`).join('\n')}\n</ul>`;
const ICON = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#14213d"/><text x="16" y="23" font-size="20" font-family="sans-serif" text-anchor="middle" fill="#fff7cf">%</text></svg>')}`;

const table = (head, rows) => `<table class="rates">
<thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead>
<tbody>
${rows.map(([first, ...rest]) => `<tr><th scope="row">${first}</th>${rest.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('\n')}
</tbody>
</table>`;

function rateTable(key) {
  const rows = RATES[STATES[key].data].filter((r) => r[0] !== 'last');
  switch (key) {
    case 'texas': {
      const years = Map.groupBy(rows, (r) => r[0].slice(0, 4));
      return table(['Year', 'Rate by month of judgment'], [...years].map(([y, months]) => [y, months.map((r) => `<span>${fmtDate(`${r[0]}-01`).slice(0, 3)} ${pct(r[1])}</span>`).join(' ')]));
    }
    case 'ohio':
    case 'oklahoma': return table(['Year', 'Rate'], rows.map((r) => [r[0], pct(r[1])]));
    case 'new-jersey': return table(['Year', 'At or under the limit', 'Over the limit'], rows.map((r) => [r[0], pct(r[1]), pct(r[1] + 2000)]));
    case 'georgia': return table(['Prime rate from', 'Prime rate', 'Judgment rate'], rows.map((r) => [fmtDate(r[0]), pct(r[1]), pct(r[1] + 3000)]));
    case 'arizona': return table(['Judgments from', 'Prime rate', 'Judgment rate'], rows.map((r) => [fmtDate(arizonaFrom(r[0])), pct(r[1]), pct(Math.min(10000, r[1] + 1000))]));
    default: return table([key === 'michigan' ? 'Interval begins on or after' : 'Judgment entered on or after', 'Rate'], rows.map((r) => [fmtDate(r[0]), pct(r[1])]));
  }
}

// root is the relative path from the page to docs/.
function page({ path, root, title, description, head = '', body }) {
  if (title.length >= 60 || description.length >= 155) throw new Error(`title or description too long: ${path}`);
  const links = Object.entries(STATES).map(([k, s]) => `<a href="${root}${slug(k)}/">${s.name}</a>`).join('\n');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${path === null ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${BASE}${path}">`}
<link rel="icon" href="${ICON}">
${head}<link rel="stylesheet" href="${root}assets/style.css">
</head>
<body>
<header class="top"><div class="wrap"><a class="brand" href="${root || './'}">${SITE}</a></div></header>
<main class="wrap">
${body}
</main>
<footer><div class="wrap">
<p>This page does arithmetic with published rates. It is not legal advice. The rate printed in your judgment controls.</p>
<p>Your numbers stay in your browser.</p>
<nav aria-label="All calculators">
${links}
</nav>
</div></footer>
</body>
</html>
`;
}

const field = (name, label, attrs, hint) => `<div class="field">
<label for="${name}">${label}</label>
<input id="${name}" name="${name}" ${attrs}${hint ? ` aria-describedby="${name}-hint"` : ''}>
${hint ? `<span class="hint" id="${name}-hint">${hint}</span>\n` : ''}</div>`;

function statePage(key) {
  const s = STATES[key];
  const p = PAGES[key];
  const h1 = `${s.name} judgment interest calculator`;
  const checked = CHECKED[s.data];
  const now = pct(officialRate(key, checked));
  const rateName = key === 'new-jersey' ? `${now} (${pct(officialRate(key, checked) + 2000)} over the court limit)` : now;
  const path = `${slug(key)}/`;
  const jsonLd = { '@context': 'https://schema.org', '@type': 'WebApplication', name: h1, url: BASE + path, applicationCategory: 'FinanceApplication', operatingSystem: 'Any', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } };
  const gaps = [...COMMON_GAPS, ...(p.gaps ?? []), key === 'michigan' ? `Complaints filed before ${fmtDate(s.earliest)}.` : `Judgments entered before ${fmtDate(s.earliest)}.`];
  return page({
    path,
    root: '../',
    title: `${s.name} Judgment Interest Calculator`,
    description: `${s.name} judgment interest rate: ${rateName} as of ${fmtDate(checked)}. Enter an amount and dates to see each line of the math.`,
    head: `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>\n`,
    body: `<h1>${h1}</h1>
<p class="lede">${p.lede}</p>
<div class="tool">
<form id="tool" novalidate autocomplete="off">
${field('amount', 'Judgment amount ($)', 'type="text" inputmode="decimal" value="10000"')}
<div class="row">
${field('start', s.startLabel ?? 'Judgment date', 'type="date"')}
${field('end', 'End date', 'type="date"')}
</div>
${field('rate', 'Rate in your judgment (%)', 'type="text" inputmode="decimal"', 'Optional. Type it if your judgment or contract sets a rate. Leave blank to use the published rate.')}
</form>
<section class="slip" aria-label="Result">
<div id="summary" aria-live="polite"><noscript><p>Turn on JavaScript to use this calculator.</p></noscript></div>
<div id="detail"></div>
<div class="actions" id="actions" hidden>
<button type="button" id="print">Print or save as PDF</button>
<button type="button" id="copy">Copy result</button>
<span id="status" role="status"></span>
</div>
</section>
</div>
<div class="source">
<p><strong>Official sources</strong></p>
<ul>
${p.sources.map(([name, url]) => `<li><a href="${esc(url)}" rel="noreferrer">${esc(name)}</a></li>`).join('\n')}
</ul>
<p>Figures checked ${fmtDate(checked)}</p>
</div>
<div class="prose">
<h2>How the rate works</h2>
${list(p.how)}
<h2>What this does not cover</h2>
${list(gaps)}
</div>
<details>
<summary>${s.data === 'prime' ? 'Published prime rates and the judgment rate' : `Published ${s.name} rates`}</summary>
${rateTable(key)}
</details>
<script type="module">import { runTool } from '../lib/ui.js'; runTool('${key}');</script>`,
  });
}

const cards = (root) => `<ul class="tools">
${Object.entries(STATES).map(([k, s]) => `<li><a href="${root}${slug(k)}/"><strong>${s.name} judgment interest calculator</strong>${PAGES[k].lede}</a></li>`).join('\n')}
</ul>`;

const write = (file, text) => {
  const url = new URL(file, OUT);
  fs.mkdirSync(new URL('./', url), { recursive: true });
  fs.writeFileSync(url, text);
};

write('index.html', page({
  path: '',
  root: '',
  title: 'Judgment Interest Calculators for Eight States',
  description: 'Free judgment interest calculators for eight states. Published rates, every line of the math, and your numbers stay in your browser.',
  body: `<h1>Judgment interest calculators</h1>
<p class="lede">Pick a state. Each calculator uses published rates and shows the math.</p>
${cards('')}`,
}));
for (const key of Object.keys(STATES)) write(`${slug(key)}/index.html`, statePage(key));

// GitHub Pages serves 404.html at any depth, so a base element keeps the relative links working.
const sitePath = new URL(BASE).pathname;
write('404.html', page({
  path: null,
  root: '',
  title: 'Page not found',
  description: 'This page does not exist. Pick a judgment interest calculator.',
  head: `<script>const b = document.createElement('base'); b.href = location.pathname.startsWith('${sitePath}') ? '${sitePath}' : '/'; document.head.append(b);</script>\n`,
  body: `<h1>Page not found</h1>
<p class="lede">Pick a calculator below.</p>
${cards('')}`,
}));

const paths = ['', ...Object.keys(STATES).map((k) => `${slug(k)}/`)];
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map((p) => `<url><loc>${BASE}${p}</loc></url>`).join('\n')}
</urlset>
`);
write('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${BASE}sitemap.xml\n`);
console.log(`Built ${paths.length + 1} pages, sitemap.xml and robots.txt.`);
