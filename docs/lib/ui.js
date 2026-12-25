// Reads the form, runs the calculation, and prints the result slip. Nothing leaves the page.
import { calculate, latestStart, STATES } from './interest.js';
import { addMonths, fmtDate, parseDate } from './dates.js';
import { fmt, parseMoney, pct } from './money.js';

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};
// Explicit roles keep table meaning when narrow screens restyle the rows.
const role = (n, r) => { n.setAttribute('role', r); return n; };

const readForm = (form) => Object.fromEntries([...form.elements].filter((f) => f.name).map((f) => [f.name, f.value]));

function showErrors(form, errors) {
  for (const n of form.querySelectorAll('.err')) n.remove();
  for (const n of form.querySelectorAll('[aria-invalid]')) {
    n.removeAttribute('aria-invalid');
    const hint = document.getElementById(`${n.name}-hint`);
    if (hint) n.setAttribute('aria-describedby', hint.id);
    else n.removeAttribute('aria-describedby');
  }
  for (const [i, e] of errors.entries()) {
    const field = form.elements[e.field];
    if (!field) continue;
    const msg = el('p', 'err', e.message);
    msg.id = `err-${i}`;
    field.setAttribute('aria-invalid', 'true');
    field.setAttribute('aria-describedby', [field.getAttribute('aria-describedby'), msg.id].filter(Boolean).join(' '));
    field.closest('.field').append(msg);
  }
}

// The strings shared by the table and the copied text.
function breakdown(key, input, r) {
  const s = STATES[key];
  return {
    given: [
      `${s.name} judgment of ${fmt(parseMoney(input.amount))}`,
      `${s.startLabel ?? 'Judgment date'}: ${fmtDate(parseDate(input.start))}`,
      `End date: ${fmtDate(parseDate(input.end))}`,
      ...(input.rate.trim() ? [`Rate you typed: ${input.rate.trim().replace(/\s*%$/, '')}%`] : []),
    ],
    rows: r.rows.map((row, i) => ({
      period: `${fmtDate(row.from)} to ${fmtDate(row.to)}`,
      rate: pct(row.rate),
      days: String(row.days),
      sum: `${fmt(row.baseCents)} x ${pct(row.rate)} x ${row.days} / ${r.yearDays[i]}`,
      amount: fmt(row.interestCents),
    })),
  };
}

function plainText(key, input, r) {
  const b = breakdown(key, input, r);
  return [
    ...b.given,
    '',
    `Total interest: ${fmt(r.interestCents)}`,
    `Total owed: ${fmt(r.totalCents)}`,
    '',
    ...(b.rows.length ? ['The math', ...b.rows.map((x) => `${x.period}: ${x.sum} = ${x.amount}`), ''] : []),
    ...r.notes,
    'This page does arithmetic with published rates. It is not legal advice. The rate printed in your judgment controls.',
    location.href,
  ].join('\n');
}

const COLUMNS = [['period', 'Period'], ['rate', 'Rate'], ['days', 'Days'], ['sum', 'Sum'], ['amount', 'Amount']];

function mathTable(rows) {
  const t = role(el('table', 'math'), 'table');
  t.append(el('caption', '', 'The math'));
  const head = role(el('tr'), 'row');
  for (const [, label] of COLUMNS) {
    const th = role(el('th', '', label), 'columnheader');
    th.scope = 'col';
    head.append(th);
  }
  const thead = role(el('thead'), 'rowgroup');
  thead.append(head);
  const body = role(el('tbody'), 'rowgroup');
  for (const row of rows) {
    const tr = role(el('tr'), 'row');
    for (const [name, label] of COLUMNS) {
      const td = role(el('td', `c-${name}`, row[name]), 'cell');
      td.dataset.label = label;
      tr.append(td);
    }
    body.append(tr);
  }
  t.append(thead, body);
  return t;
}

export function runTool(key) {
  const form = document.getElementById('tool');
  const summary = document.getElementById('summary');
  const detail = document.getElementById('detail');
  const actions = document.getElementById('actions');
  const status = document.getElementById('status');
  let text = '';

  const update = () => {
    const input = readForm(form);
    const r = calculate(key, input);
    showErrors(form, r.ok ? [] : r.errors);
    summary.replaceChildren();
    detail.replaceChildren();
    actions.hidden = !r.ok;
    status.textContent = '';
    if (!r.ok) {
      summary.append(el('p', 'slip-label', 'No result yet'), ...r.errors.map((e) => el('p', 'slip-error', e.message)));
      return;
    }
    text = plainText(key, input, r);
    const b = breakdown(key, input, r);
    summary.append(
      el('p', 'slip-label', 'Total interest'),
      el('p', 'slip-total', fmt(r.interestCents)),
      el('p', 'slip-owed', `Total owed: ${fmt(r.totalCents)}`),
    );
    detail.append(el('p', 'slip-given', `${b.given.join('. ')}.`));
    if (b.rows.length) detail.append(mathTable(b.rows));
    detail.append(...r.notes.map((n) => el('p', 'slip-note', n)));
  };

  document.getElementById('print').addEventListener('click', () => window.print());
  document.getElementById('copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = 'Copied.';
    } catch {
      status.textContent = 'Copy did not work in this browser. Use Print instead.';
    }
  });

  // Defaults: today in the local calendar, and two years earlier, held inside the allowed range.
  const today = new Date().toLocaleDateString('en-CA');
  const { earliest } = STATES[key];
  const latest = latestStart(key);
  const twoBack = addMonths(today, -24);
  // A state that prices each calendar year may not have this year's rate yet. Open on the last day that works, and say so.
  const { end } = form.elements;
  const behind = STATES[key].calendar && today > latest;
  if (!end.value) end.value = behind ? latest : today;
  if (behind) {
    const hint = el('span', 'hint', `This page does not have the ${today.slice(0, 4)} ${STATES[key].name} rate yet, so the end date starts at ${fmtDate(latest)}.`);
    hint.id = 'end-hint';
    end.setAttribute('aria-describedby', hint.id);
    end.after(hint);
  }
  if (!form.elements.start.value) form.elements.start.value = twoBack < earliest ? earliest : twoBack > latest ? latest : twoBack;

  form.addEventListener('input', update);
  form.addEventListener('change', update);
  form.addEventListener('submit', (e) => { e.preventDefault(); update(); });
  update();
}
