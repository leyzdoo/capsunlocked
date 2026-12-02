import { buckets, accounts, labels, balances, change, matches } from './ledger.mjs';

const $ = id => document.getElementById(id);
const money = cents => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const option = (value, title, selected) => `<option value="${escape(value)}"${value === selected ? ' selected' : ''}>${escape(title)}</option>`;
const choices = (keys, selected) => keys.map(key => option(key, labels[key], selected)).join('');
const sections = ['Home', 'Spend', 'Save', 'Earn', 'Details'];
const colors = ['#225c3f', '#3f79a1', '#ac681d', '#7955a1', '#aa4f56', '#789486'];
let section = 'Home';
let snapshot;
let busy = false;
let pending;

function cents(value) {
  const text = String(value).trim();
  if (!/^-?\d+(\.\d{1,2})?$/.test(text)) throw Error('Enter a dollar amount with up to two decimal places.');
  const [whole, fraction = ''] = text.replace(/^-/, '').split('.');
  return (text.startsWith('-') ? -1 : 1) * (Number(whole) * 100 + Number(fraction.padEnd(2, '0')));
}
function status(message = '') {
  $('message').textContent = message;
}
async function api(input) {
  const response = await fetch('/api/cfo', input ? {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  } : {});
  const result = await response.json().catch(() => ({ error: 'CFO is temporarily unavailable.' }));
  if (!response.ok) throw Object.assign(Error(result.error), { status: response.status });
  return result;
}
function signedOut() {
  snapshot = undefined;
  pending = undefined;
  section = 'Home';
  $('screen').replaceChildren();
  $('login').hidden = false;
  $('logout').hidden = true;
  $('workspace').hidden = true;
}
async function refresh() {
  try {
    snapshot = await api();
    $('login').hidden = true;
    $('logout').hidden = false;
    $('workspace').hidden = false;
    render();
  } catch (error) {
    if (error.status === 401) signedOut();
    else status(error.message);
  }
}
async function act(fn, button) {
  if (busy) return;
  busy = true;
  if (button) button.disabled = true;
  status();
  try { await fn(); }
  catch (error) {
    if (error.status === 401 && snapshot) signedOut();
    status(error.message);
    $('message').scrollIntoView({ block: 'nearest' });
  } finally {
    if (button) button.disabled = false;
    busy = false;
  }
}
async function save(payload, message) {
  const request = { ...payload, version: snapshot.version };
  const fingerprint = JSON.stringify(request);
  if (pending?.fingerprint !== fingerprint) pending = { fingerprint, id: crypto.randomUUID() };
  snapshot = await api({ ...request, id: pending.id });
  pending = undefined;
  render();
  status(message);
}
function activity(entries) {
  return entries.length ? '<ul class="activity">' + entries.map(row => `<li><div><strong>${escape(row.name)}</strong>
    <small>${escape(row.date)}${row.account ? ' · ' + labels[row.account] : ' · Bucket transfer'}${row.note ? ' · ' + escape(row.note) : ''}</small></div>
    <span class="money">${row.cents ? money(row.cents) : ''}</span></li>`).join('') + '</ul>' : '<p>Nothing logged yet.</p>';
}
function transactions() {
  return [...snapshot.state.entries].reverse().sort((a, b) => b.date.localeCompare(a.date));
}
function moneyInput(title, value = '', name = 'amount', signed = false) {
  return `<label>${title}<input name="${name}" type="number" inputmode="decimal"${signed ? '' : ' min="0"'} step="0.01" value="${escape(value)}" required></label>`;
}
function dateInput(title, value = snapshot.day, name = 'date', required = true) {
  return `<label>${title}<input name="${name}" type="date" value="${escape(value)}"${required ? ' required' : ''}></label>`;
}
function accountInput(name = 'account') {
  return `<label>Account<select name="${name}">${choices(accounts, 'checking')}</select></label>`;
}
function form(id, body, button) {
  return `<form id="${id}">${body}<div><button class="primary">${button}</button></div></form>`;
}
function panel(title, contents) {
  return `<article class="panel"><h2>${title}</h2>${contents}</article>`;
}
function disclosure(title, contents) {
  return `<details><summary>${title}</summary>${contents}</details>`;
}
function render() {
  const { bank, funds } = balances(snapshot.state);
  $('nav').innerHTML = sections.map(label => `<button data-section="${label}"${label === section ? ' aria-current="page"' : ''}>${label}</button>`).join('');
  const state = snapshot.state;
  let html;
  if (section === 'Home') {
    html = `<article class="hero panel"><h1>Fun Money</h1><div class="big">${money(funds.fun)}</div>
      <p class="subtle">In your Fun Money bucket</p><div class="actions"><button data-section="Spend" class="primary">Log a purchase</button></div></article>
      <div class="grid">${panel('All your money', `<span class="money">${money(bank.checking + bank.savings)}</span>`)}
      ${panel('Ready to sort', `<span class="money">${money(funds.unallocated)}</span> unallocated`)}</div>
      ${panel('Recent activity', activity(transactions().slice(0, 5)))}`;
  } else if (section === 'Spend' || section === 'Earn') {
    const spend = section === 'Spend';
    html = `<h1>${section}</h1>` + panel(spend ? 'Log a purchase' : 'Log money received',
      (spend ? `<p>Fun Money <strong>${money(funds.fun)}</strong></p>` : '') +
      form(spend ? 'spend' : 'earn',
        `<label>${spend ? 'What did you buy?' : 'How did you earn it?'}<input name="name" maxlength="120" required></label>
        ${moneyInput('Amount ($)')}<div class="grid">${accountInput()}${dateInput('Date')}</div>
        ${spend ? `<label>Pay from<select name="bucket">${choices(buckets, 'fun')}</select></label>
          <label class="check"><input name="overdraw" type="checkbox">Save even if the bucket goes below zero</label>` : ''}`,
        spend ? 'Save purchase' : 'Save earnings'));
    if (!spend) {
      html += panel('Friday allowance', `<p>$10 expected every Friday.</p>
        ${snapshot.due.length ? `<p>${snapshot.due.length} awaiting bank confirmation. <button data-section="Details">Reconcile</button></p>` : '<p>No allowance deposits to confirm yet.</p>'}`);
      html += panel('Ways to earn', '<ul><li>Wash the family car together.</li><li>Sort recycling with an adult.</li><li>Offer to water plants with a parent’s help.</li></ul>');
    }
    html += panel(spend ? 'Recent purchases' : 'Recent deposits', activity(transactions().filter(row => spend ? row.cents < 0 : row.cents > 0).slice(0, 10)));
  } else if (section === 'Save') {
    html = `<h1>Save</h1><div class="grid">${buckets.map((key, index) => {
      const goal = state.goals[key];
      const reached = goal && attainment(key, goal.cents);
      return `<article class="panel tile tone-${index}"><h2>${labels[key]}</h2>
        <p class="money">${money(funds[key])}</p>
        ${goal ? `<p>${escape(goal.name)} · ${money(goal.cents)}</p><progress aria-label="${labels[key]} goal" value="${Math.max(0, funds[key])}" max="${goal.cents}"></progress>
        ${goal.target ? `<small>Target ${escape(goal.target)}</small><br>` : ''}
        ${reached ? `<small>Goal reached ${escape(reached)}</small>` : ''}` : ''}</article>`;
    }).join('')}</div><br>`;
    html += disclosure('Set a goal', form('goal', `<label>Bucket<select name="bucket">${choices(buckets.slice(0, -1),'mid')}</select></label>
      <label>What are you saving for?<input name="name" required maxlength="120"></label>${moneyInput('Goal amount ($)')}
      ${dateInput('Target date (optional)', '', 'target', false)}`, 'Save goal'));
    html += panel('Giving ideas', '<ul><li>Your local food bank</li><li>An animal shelter</li><li>A library’s Friends group</li></ul>');
  } else {
    html = `<h1>Details</h1><div class="grid">${accounts.map(account => panel(labels[account],
      `<p class="money">${money(bank[account])}</p><small>${escape(state.accounts?.[account] || 'Ledger balance')}</small>`)).join('')}</div>
      <div class="actions"><button id="refresh">Refresh from CFO</button></div><br>`;
    html += disclosure('Friday bank check', reconcileForm());
    html += disclosure('Move money between buckets', form('move', `<div class="grid"><label>From<select name="from">${choices(buckets,'unallocated')}</select></label>
      <label>To<select name="to">${choices(buckets,'fun')}</select></label></div>${moneyInput('Amount ($)')}`, 'Move money'));
    html += disclosure('Split future deposits', form('rules', '<p>Choose whole percentages. Anything left goes to Unallocated.</p><div class="grid">' +
      buckets.slice(0, -1).map(key => `<label>${labels[key]} (%)<input name="${key}" type="number" min="0" max="100" step="1" required value="${state.rules[key] || 0}"></label>`).join('') + '</div>', 'Save split'));
    html += disclosure('Shortage order and protected buckets', form('waterfall', '<p>Choose which buckets cover a confirmed shortage first. Protected buckets are skipped.</p><div class="grid">' +
      state.waterfall.map((key, index) => `<label>Position ${index + 1}<select name="order">${choices(buckets,key)}</select></label>`).join('') + '</div>' +
      buckets.map(key => `<label class="check"><input name="protected" value="${key}" type="checkbox"${state.protected.includes(key) ? ' checked' : ''}>Protect ${labels[key]}</label>`).join(''), 'Save shortage order'));
    html += disclosure('Money charts', `<div class="grid">${[['pie','Money in each bucket'],['bar','Account balances'],['line','Total balance over time']].map(([id,title]) =>
      `<div><h2>${title}</h2><canvas id="${id}" width="460" height="260" aria-label="${title}" role="img"></canvas><div id="${id}-values"></div></div>`).join('')}</div>`);
    html += disclosure('Activity and reconciliation history', '<h2>Bank checks</h2>' + (state.reconciliations.length ?
      '<ul>' + [...state.reconciliations].reverse().map(row => `<li>${escape(row.date)} · ${labels[row.account]} · Bank balance ${money(row.actual)} · Adjustment ${money(row.difference)}</li>`).join('') + '</ul>' : '<p>No bank checks saved yet.</p>') +
      '<h2>Ledger</h2>' + activity(transactions()));
  }
  $('screen').innerHTML = html;
  if ($('pie')) chart(bank, funds);
}
function attainment(bucket, target) {
  let total = 0;
  for (const day of [...new Set(transactions().map(row => row.date))].sort()) {
    total += snapshot.state.entries.filter(row => row.date === day).reduce((sum,row) => sum + (row.split[bucket] || 0), 0);
    if (total >= target) return day;
  }
}
const importPrompt = 'Convert the supplied bank activity to a JSON array with date (YYYY-MM-DD), name and signed integer cents (debits negative). Do not invent dates or amounts. Omit lines that are not transactions. Return only the JSON array.';

function reconcileForm() {
  const last = accounts.map(account => {
    const latest = snapshot.state.reconciliations.filter(row => row.account === account)
      .map(row => row.date).sort().at(-1);
    return `${labels[account]}: ${latest || 'no bank check yet'}`;
  });
  return `<p>${last.join(' · ')}</p>
    <p>Check each account on Fridays. Enter the bank’s actual balance and identify its activity before reviewing any remaining difference.</p>
    <form id="reconcile">
      <div class="grid">${accountInput()}${dateInput('Bank balance as of')}${moneyInput('Actual bank balance ($)', '', 'actual', true)}</div>
      <label>Bank activity<textarea name="raw" rows="5" placeholder="2026-12-04, Allowance, 10.00"></textarea></label>
      <label>Or upload a text, CSV, or JSON file<input id="upload" type="file" accept=".txt,.csv,.json,text/plain,text/csv,application/json"></label>
      <p class="muted">Use one line per transaction in date, description, signed dollars format, or paste a JSON array with date, name and signed cents.</p>
      <div class="actions"><button type="button" id="prepare">Review activity</button><button type="button" id="prompt">Copy ChatGPT formatting prompt</button></div>
      <p class="muted">For help formatting, use the prompt in ChatGPT with any account identifiers removed, then paste the returned JSON here for review.</p>
      <div id="review" class="stack"></div>
      <label class="check"><input name="checked" type="checkbox" required>I checked the bank activity and identified any differences I could.</label>
      <div><button class="primary">Preview reconciliation</button></div>
      <div id="preview" class="stack"></div>
    </form>`;
}

function parseRows(raw) {
  const trimmed = raw.trim().replace(/^\x60\x60\x60(?:json)?\s*|\s*\x60\x60\x60$/gi, '');
  if (!trimmed) return [];
  if (trimmed.startsWith('[')) {
    const rows = JSON.parse(trimmed);
    if (!Array.isArray(rows)) throw Error('Paste a JSON array.');
    return rows;
  }
  return trimmed.split(/\r?\n/).filter(line => line.trim() && !/^date,/i.test(line)).map(line => {
    const parts = line.match(/^(\d{4}-\d{2}-\d{2})\s*,\s*(.*?)\s*,\s*(-?\$?\d+(?:\.\d{1,2})?)\s*$/);
    if (!parts) throw Error('Use date, description, signed dollars on each line, or paste the JSON format.');
    const [, date, name, value] = parts;
    return { date, name: name.replace(/^"|"$/g, '').replace(/""/g, '"'), cents: cents(value.replace('$','')) };
  });
}

function prepare(form) {
  const account = form.elements.account.value;
  const reviewed = parseRows(form.elements.raw.value);
  if (reviewed.length > 300) throw Error('Review up to 300 transactions at a time.');
  if (reviewed.some(row => !row || typeof row.date !== 'string' || typeof row.name !== 'string' || !Number.isSafeInteger(row.cents))) {
    throw Error('Each transaction needs a date, a description and signed integer cents.');
  }
  $('preview').replaceChildren();
  $('review').innerHTML = reviewed.length ? reviewed.map((row, index) => {
    const candidates = matches(snapshot.state, { ...row, account }).filter(entry =>
      !snapshot.state.reconciliations.some(check => check.matches.includes(entry.id)));
    const due = account === 'checking' && row.cents === 1000 ? snapshot.due : [];
    return `<fieldset data-row="${index}"><legend>Transaction ${index + 1}</legend>
      <div class="stack">
      ${dateInput('Date', row.date)}<label>Description<input name="description" value="${escape(row.name)}" maxlength="120" required></label>
      ${moneyInput('Signed dollars', row.cents / 100, 'signed', true)}
      <label>Action<select name="match">${option('skip','Skip', candidates.length ? 'skip' : '')}
      ${option('new','Add as a new transaction', candidates.length ? '' : 'new')}
      ${candidates.map(entry => option(entry.id, `Match ${entry.date} · ${entry.name} · ${money(entry.cents)}`)).join('')}</select></label>
      <label class="check"><input name="distinct" type="checkbox">This is a separate transaction if CFO finds a similar entry</label>
      <label>Bucket for a new debit<select name="bucket">${choices(buckets,'unallocated')}</select></label>
      ${due.length ? `<label>Confirm an expected allowance<select name="allowance">${option('','No allowance match')}
      ${due.map(day => option(day, day)).join('')}</select></label>` : ''}
      </div></fieldset>`;
  }).join('') : '<p>No transactions entered.</p>';
  $('review').dataset.source = JSON.stringify([account, form.elements.raw.value]);
}

function preview(form) {
  const data = new FormData(form);
  if ((data.get('raw').trim() || $('review').dataset.source) && $('review').dataset.source !== JSON.stringify([data.get('account'), data.get('raw')])) {
    throw Error('Review the current bank activity before previewing.');
  }
  const rows = [...$('review').querySelectorAll('fieldset')].flatMap(group => {
    const val = key => group.querySelector(`[name="${key}"]`)?.value;
    const match = val('match');
    if (match === 'skip') return [];
    return [{ date: val('date'), name: val('description'), cents: cents(val('signed')), bucket: val('bucket'),
      distinct: group.querySelector('[name="distinct"]').checked, allowance: val('allowance') || null,
      match: match === 'new' ? null : match }];
  });
  const proposal = { kind: 'reconcile', account: data.get('account'), date: data.get('date'), actual: cents(data.get('actual')), rows };
  const previewState = change(snapshot.state, { ...proposal, id: crypto.randomUUID() }, snapshot.day);
  const result = previewState.reconciliations.at(-1);
  const adjustment = result.difference ? previewState.entries.at(-1) : null;
  const description = adjustment ? Object.entries(adjustment.split).map(([key, value]) => `<li>${labels[key]} ${money(value)}</li>`).join('') : '';
  const handled = `<p>${rows.length} reviewed transactions selected.</p>`;
  $('preview').innerHTML = `<div class="panel"><h2>Review before saving</h2>${handled}
    <p>${labels[proposal.account]} on ${escape(proposal.date)} · Bank balance <strong>${money(proposal.actual)}</strong></p>
    <p>Remaining adjustment <strong>${money(result.difference)}</strong></p>
    ${description ? '<ul>' + description + '</ul>' : ''}
    <button type="button" class="primary" id="confirm">Confirm bank check</button></div>`;
  $('confirm').onclick = event => act(() => save({ ...proposal, difference: result.difference }, 'Bank check saved.'), event.currentTarget);
}

function chart(bank, funds) {
  const pie = $('pie').getContext('2d');
  const total = buckets.reduce((sum,key) => sum + Math.max(0, funds[key]), 0);
  let angle = -Math.PI / 2;
  if (!total) {
    pie.fillStyle = '#e6eeee';
    pie.beginPath();
    pie.arc(230, 130, 104, 0, 2 * Math.PI);
    pie.fill();
  }
  buckets.forEach((key, i) => {
    const fraction = total ? Math.max(0, funds[key]) / total : 0;
    if (!fraction) return;
    pie.beginPath();
    pie.moveTo(230, 130);
    pie.arc(230, 130, 104, angle, angle + fraction * Math.PI * 2);
    pie.fillStyle = colors[i];
    pie.fill();
    angle += fraction * Math.PI * 2;
  });
  $('pie-values').innerHTML = '<ul>' + buckets.map((key,i) => `<li class="chart-key tone-${i}">${labels[key]} ${money(funds[key])}</li>`).join('') + '</ul>';
  const bar = $('bar').getContext('2d');
  const max = Math.max(1, ...Object.values(bank).map(Math.abs));
  bar.fillStyle = '#899f92';
  bar.fillRect(30, 130, 400, 2);
  accounts.forEach((key, i) => {
    bar.fillStyle = colors[i];
    bar.fillRect(85 + i * 170, 130, 104, -bank[key] / max * 100);
  });
  $('bar-values').innerHTML = '<ul>' + accounts.map((key,i) => `<li class="chart-key tone-${i}">${labels[key]} ${money(bank[key])}</li>`).join('') + '</ul>';
  const line = $('line').getContext('2d');
  const dates = [...new Set(transactions().filter(row => row.account).map(row => row.date))].sort();
  const points = dates.map(day => {
    const { bank } = balances(snapshot.state, day);
    return bank.checking + bank.savings;
  });
  if (points.length) {
    const min = Math.min(...points, 0);
    const max = Math.max(...points, 1);
    line.strokeStyle = colors[0];
    line.lineWidth = 6;
    line.beginPath();
    const start = Date.parse(dates[0]);
    const span = Math.max(1, Date.parse(dates.at(-1)) - start);
    points.forEach((value, i) => {
      const x = 26 + 408 * (Date.parse(dates[i]) - start) / span;
      const y = 242 - 220 * (value - min) / (max - min);
      if (i) line.lineTo(x, y);
      else {
        line.moveTo(x + 4, y);
        line.arc(x, y, 4, 0, 2 * Math.PI);
        line.moveTo(x, y);
      }
    });
    line.stroke();
    $('line-values').textContent = `${dates[0]} ${money(points[0])} → ${dates.at(-1)} ${money(points.at(-1))}`;
  }
}

$('login').addEventListener('submit', event => {
  event.preventDefault();
  const password = new FormData(event.target).get('password');
  act(async () => {
    await api({ kind: 'login', password });
    event.target.reset();
    await refresh();
  }, event.submitter);
});

$('logout').onclick = event => act(async () => {
  await api({ kind: 'logout' });
  signedOut();
}, event.currentTarget);

$('workspace').addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button || busy) return;
  const form = $('reconcile');
  if (button.dataset.section) {
    section = button.dataset.section;
      status();
    render();
  } else if (button.id === 'refresh') act(refresh, button);
  else if (button.id === 'prepare') act(() => prepare(form), button);
  else if (button.id === 'prompt') act(async () => {
    await navigator.clipboard.writeText(importPrompt);
    status('Formatting prompt copied.');
  }, button);
});

$('screen').addEventListener('input', event => {
  if (event.target.closest('#reconcile')) $('preview').replaceChildren();
});

$('screen').addEventListener('change', event => {
  if (event.target.id !== 'upload') return;
  const file = event.target.files[0];
  if (!file) return;
  act(async () => {
    if (file.size > 120000) throw Error('Choose a text, CSV, or JSON file under 120 KB.');
    const form = $('reconcile');
    const content = await file.text();
    if (!form.isConnected) return;
    form.elements.raw.value = content;
    form.elements.checked.checked = false;
    prepare(form);
  });
});

$('screen').addEventListener('submit', event => {
  event.preventDefault();
  const current = event.target;
  act(async () => {
    const data = new FormData(current);
    const fields = Object.fromEntries(data);
    if (current.id === 'reconcile') return preview(current);
    if (data.has('amount')) fields.cents = cents(data.get('amount'));
    if (current.id === 'rules') fields.rules = Object.fromEntries(buckets.slice(0,-1).map(key => [key, Number(data.get(key))]));
    if (current.id === 'waterfall') {
      fields.order = data.getAll('order');
      fields.protected = data.getAll('protected');
    }
    await save({ ...fields, kind: current.id }, current.id === 'spend' ? 'Purchase logged.' : 'Saved.');
  }, event.submitter);
});

refresh();
