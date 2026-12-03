import { buckets, accounts, labels, activeBuckets, allocation, balances, bucketLabel, change, forecast, matches, purchaseAlerts, safeToSpend, weeklySavings } from './ledger.mjs';

const $ = id => document.getElementById(id);
const money = cents => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const option = (value, title, selected) => `<option value="${escape(value)}"${value === selected ? ' selected' : ''}>${escape(title)}</option>`;
const choices = (keys, selected) => keys.map(key => option(key, bucketLabel(snapshot.state, key), selected)).join('');
const sections = ['Home', 'Spend', 'Earn', 'Details'];
const goalBuckets = buckets.slice(0, -1);
const colors = ['#225c3f', '#3f79a1', '#ac681d', '#7955a1', '#aa4f56', '#789486'];
let section = 'Home';
let spendBucket = 'fun';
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
  spendBucket = 'fun';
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
  const openDetails = [...$('screen').querySelectorAll('details[open][id]')].map(item => item.id);
  snapshot = await api({ ...request, id: pending.id });
  pending = undefined;
  render();
  for (const id of openDetails) if ($(id)) $(id).open = true;
  status(message);
}
function activity(entries) {
  return entries.length ? '<ul class="activity">' + entries.map(row => `<li><div><strong>${escape(row.name)}</strong>
    <small>${escape(row.date)}${row.account ? ' · ' + labels[row.account] : ' · Bucket transfer'}${activityBudgetNames(row)}${row.note ? ' · ' + escape(row.note) : ''}</small></div>
    <span class="money">${row.cents ? money(row.cents) : ''}</span></li>`).join('') + '</ul>' : '<p>Nothing logged yet.</p>';
}
function activityBudgetNames(row) {
  if (!row.account) return '';
  return Object.keys(row.split).filter(key => snapshot.state.activityBuckets?.[key])
    .map(key => ' · ' + escape(bucketLabel(snapshot.state, key))).join('');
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
function tone(key) {
  return buckets.includes(key) ? buckets.indexOf(key) : colors.length;
}

function splitFields(rules, keys = goalBuckets) {
  return `<div class="split-fields">${keys.map(key =>
    `<label><span class="swatch tone-${tone(key)}" aria-hidden="true"></span><span>${escape(bucketLabel(snapshot.state, key))}</span>
      <input name="${key}" type="number" min="0" max="100" step="1" inputmode="numeric"
        aria-label="${escape(bucketLabel(snapshot.state, key))} percentage" required value="${rules[key] || 0}"><span aria-hidden="true">%</span></label>`
  ).join('')}</div>`;
}

function splitPreview() {
  return '<p class="split-status" data-split-status role="status"></p><div class="split-preview"><canvas width="170" height="170" aria-hidden="true"></canvas><div data-split-values aria-live="polite"></div></div>';
}

function selectedRules(data, keys = goalBuckets) {
  return Object.fromEntries(keys.map(key => [key, Number(data.get(key))]));
}

function depositBuckets(state) {
  return activeBuckets(state).filter(key => key !== 'unallocated');
}

function paintSplit(current) {
  const oneTime = current.id === 'one-time-split';
  const keys = oneTime ? depositBuckets(snapshot.state) : goalBuckets;
  const data = new FormData(current);
  const rules = selectedRules(data, keys);
  const total = Object.values(rules).reduce((sum, value) => sum + value, 0);
  const valid = keys.every(key => current.elements[key].validity.valid);
  const context = current.querySelector('canvas').getContext('2d');
  const values = current.querySelector('[data-split-values]');
  const guidance = current.querySelector('[data-split-status]');
  const submit = current.querySelector('button[type="submit"], button.primary');
  context.clearRect(0, 0, 170, 170);
  guidance.classList.toggle('split-over', total > 100);
  submit.disabled = !valid || total > 100;
  if (total > 100 || !valid) {
    values.replaceChildren();
    guidance.textContent = total > 100
      ? `Over by ${total - 100} percentage points. Lower the split to 100% before saving.`
      : 'Enter a whole percentage from 0 to 100 for each bucket.';
    return;
  }
  rules.unallocated = 100 - total;
  const deposit = oneTime ? readAmount(current.elements.amount) : 1000;
  const parts = deposit === null ? null : allocation(rules, deposit, keys);
  guidance.textContent = total === 100 ? '100% allocated. Your split is ready.'
    : `${total}% allocated. ${parts ? money(parts.unallocated) + ' remains unallocated' : 'Enter a deposit amount to see unallocated dollars'}. Add ${100 - total} percentage points to reach 100%.`;
  let angle = -Math.PI / 2;
  const displayed = [...keys, 'unallocated'];
  for (const key of displayed) {
    if (!rules[key]) continue;
    context.beginPath();
    context.moveTo(85, 85);
    context.arc(85, 85, 78, angle, angle + rules[key] * Math.PI / 50);
    context.fillStyle = colors[tone(key)] ?? '#287e75';
    context.fill();
    angle += rules[key] * Math.PI / 50;
  }
  values.innerHTML = '<ul class="split-legend">' + displayed.map(key =>
    `<li><span class="swatch tone-${tone(key)}" aria-hidden="true"></span><span>${escape(bucketLabel(snapshot.state, key))}</span>
      <span>${rules[key]}%</span>${parts ? `<strong>${money(parts[key])}</strong>` : ''}</li>`
  ).join('') + '</ul>';
}

function readAmount(field) {
  return field.validity.valid && /^\d+(\.\d{1,2})?$/.test(field.value) ? cents(field.value) : null;
}

function forecastText(goal, balance, weekly) {
  const estimate = forecast(goal, balance, weekly, snapshot.day);
  const title = { 'on-track': 'On track', questionable: 'Questionable', short: 'Not enough' }[estimate.status];
  const detail = goal.target ? `Projected ${money(estimate.projected)} by ${escape(goal.target)}` : 'Set a date to see your projection';
  return `<span class="forecast"><span class="forecast-label ${estimate.status}">${title}</span> ${detail}</span>`;
}

function attainment(bucket, target) {
  let total = 0;
  const entries = [...snapshot.state.entries].sort((a, b) => a.date.localeCompare(b.date));
  for (const row of entries) {
    total += row.split[bucket] || 0;
    if (total >= target) return row.date;
  }
}

function bucketCard(key, index, balance, goal, weekly) {
  const unallocated = key === 'unallocated';
  const goalEditor = unallocated ? '' : form('goal-' + key,
    `<input type="hidden" name="bucket" value="${key}">
      <label>What are you saving for?<input name="name" required maxlength="120" value="${escape(goal?.name)}"></label>
      ${moneyInput('Goal amount ($)', goal ? goal.cents / 100 : '')}
      ${dateInput('Target date (optional)', goal?.target || '', 'target', false)}`,
    goal ? 'Update goal' : 'Set goal');
  const deleteEditor = goal ? `<details id="delete-${key}" class="goal-delete"><summary>Delete goal</summary>
    ${form('delete-goal-' + key, `<input type="hidden" name="bucket" value="${key}">
      <p>Remove ${escape(goal.name)}? Your bucket balance stays available.</p>`, 'Confirm delete')}</details>` : '';
  const transfer = form('move-' + key,
    `<div class="grid"><label>From<select name="from">${choices(activeBuckets(snapshot.state), unallocated ? key : 'unallocated')}</select></label>
      <label>To<select name="to">${choices(activeBuckets(snapshot.state), unallocated ? 'long' : key)}</select></label></div>${moneyInput('Amount to move ($)')}`,
    'Move money');
  const gap = goal ? Math.max(0, goal.cents - balance) : 0;
  const reached = goal && attainment(key, goal.cents);
  const available = safeToSpend(snapshot.state, key, balance, weekly, snapshot.day);
  const goalProgress = goal ? `<progress class="bucket-progress" aria-label="${labels[key]} progress toward goal"
      max="${goal.cents}" value="${Math.max(0, Math.min(balance, goal.cents))}"></progress>` : '';
  return `<details id="bucket-${key}" class="bucket-card tone-${index}">
    <summary>
      <span class="bucket-title">${labels[key]}</span>
      <span class="bucket-balance">${money(balance)}</span>
      ${goal ? `<span class="bucket-gap">${gap ? `${money(gap)} to go` : 'Goal reached'}
        <span>of ${money(goal.cents)} goal</span></span>${goalProgress}<span class="bucket-note">${escape(goal.name)}</span>`
        : `<span class="bucket-note">${unallocated ? 'Ready to move into buckets' : 'Set a savings goal'}</span>
          ${unallocated ? '' : '<span class="bucket-track-empty" aria-hidden="true"></span>'}`}
      <span class="bucket-weekly">${money(weekly)} each Friday</span>
      <span class="bucket-available"><strong>${money(available)}</strong> available to spend</span>
      ${goal ? forecastText(goal, balance, weekly) : ''}
      ${reached ? `<span class="bucket-note">First reached ${escape(reached)}</span>` : ''}
    </summary>
    <div class="bucket-editor${unallocated ? '' : ' grid'}">
      <div><h3>Move money</h3>${transfer}</div>
      ${unallocated ? '' : `<div><h3>${goal ? 'Edit goal' : 'Set a goal'}</h3>${goalEditor}${deleteEditor}</div>`}
    </div>
  </details>`;
}

function activityBucketsPanel(state, funds) {
  const active = activeBuckets(state);
  const activities = active.slice(buckets.length);
  const add = `<details id="new-activity-bucket"><summary>Add an activity bucket</summary>
    ${form('create-bucket', '<label>Bucket name<input name="name" maxlength="48" required placeholder="Christmas Presents"></label>', 'Add bucket')}</details>`;
  const cards = activities.map(key => {
    const title = escape(bucketLabel(state, key));
    const bucket = `<input type="hidden" name="bucket" value="${key}">`;
    const move = form('move-' + key,
      `<div class="grid"><label>From<select name="from">${choices(active,key)}</select></label>
      <label>To<select name="to">${choices(active,'unallocated')}</select></label></div>
      ${moneyInput('Amount to move ($)')}`, 'Move money');
    const deposit = form('fund-' + key, bucket +
      `<label>Deposit description<input name="name" maxlength="120" required value="${title} deposit"></label>
      ${moneyInput('Deposit amount ($)')}<div class="grid">${accountInput()}${dateInput('Date')}</div>`, 'Record deposit');
    const rename = form('rename-bucket-' + key, bucket +
      `<label>Bucket name<input name="name" maxlength="48" required value="${title}"></label>`, 'Save name');
    const remove = funds[key] === 0 ? form('remove-bucket-' + key, bucket +
      '<p>Delete this bucket? Past activity will still appear in history.</p>', 'Confirm delete')
      : '<p>Bring the balance to $0.00 before deleting this bucket.</p>';
    return `<details id="bucket-${key}" class="bucket-card activity-bucket">
      <summary><span class="bucket-title">${title}</span><span class="bucket-balance">${money(funds[key])}</span></summary>
      <div class="bucket-editor stack">
        <div><button data-section="Spend" data-spend-bucket="${key}">Log a purchase</button></div>
        <div class="grid">
          <div><h3>Money received</h3><p>Record a deposit already made to a bank account.</p>${deposit}</div>
          <div><h3>Move money</h3><p>Use money that is already in CFO.</p>${move}</div>
        </div>
        <details id="settings-${key}"><summary>Edit or delete bucket</summary>
          ${rename}<details id="remove-${key}" class="goal-delete"><summary>Delete bucket</summary>${remove}</details></details>
      </div></details>`;
  });
  return `<section aria-labelledby="activity-bucket-heading"><div class="bucket-heading">
    <h2 id="activity-bucket-heading">Activity buckets</h2>${activities.length ? `<span>${money(activities.reduce((sum, key) => sum + funds[key], 0))} available</span>` : ''}
    </div>${cards.join('')}${add}</section>`;
}

function goalChart(state, funds) {
  return `<div class="goal-chart">
    <div class="goal-chart-key"><span>Saved</span><span>Left to reach target</span><span>Target marker</span></div>
    <div class="goal-chart-row">${goalBuckets.map(key => {
      const actual = funds[key];
      const target = state.goals[key]?.cents;
      const difference = target === undefined ? 'No target set'
        : actual === target ? 'Target met · $0.00 difference'
        : `${money(Math.abs(target - actual))} ${actual < target ? 'left to save' : 'above target'}`;
      const label = `${labels[key]}, saved ${money(actual)}, ${target === undefined ? 'no target set' : 'target ' + money(target) + ', ' + difference}`;
      return `<details class="goal-chart-column">
        <summary aria-label="${escape(label)}">
          <canvas width="128" height="144" data-goal-bar="${key}" aria-hidden="true"></canvas>
          <span class="goal-chart-name">${labels[key]}</span>
          <span class="goal-chart-tip" aria-hidden="true">
            <span>Saved <strong>${money(actual)}</strong></span>
            <span>Target <strong>${target === undefined ? '—' : money(target)}</strong></span>
            <strong>${difference}</strong>
          </span>
        </summary>
      </details>`;
    }).join('')}</div>
  </div>`;
}

function paintGoalChart(state, funds) {
  const high = Math.max(1, ...goalBuckets.map(key => Math.max(funds[key], state.goals[key]?.cents ?? 0)));
  const low = Math.min(0, ...goalBuckets.map(key => funds[key]));
  const y = value => 132 - (value - low) / (high - low) * 120;
  for (const canvas of $('screen').querySelectorAll('[data-goal-bar]')) {
    const key = canvas.dataset.goalBar;
    const actual = funds[key];
    const target = state.goals[key]?.cents;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#b5c7ba';
    ctx.fillRect(12, y(0), 104, 1);
    if (target !== undefined && target > Math.max(0, actual)) {
      ctx.fillStyle = '#cfe6d7';
      ctx.fillRect(41, y(target), 46, y(Math.max(0, actual)) - y(target));
    }
    ctx.fillStyle = actual < 0 ? '#a63d45' : '#225c3f';
    ctx.fillRect(41, Math.min(y(0), y(actual)), 46, Math.abs(y(0) - y(actual)));
    if (target !== undefined) {
      ctx.fillStyle = '#172c21';
      ctx.fillRect(36, y(target) - 1, 56, 2);
    }
  }
}

function savingsCards(state, funds) {
  const weekly = weeklySavings(state);
  return `<div class="savings-grid">${buckets.map((key, index) =>
    bucketCard(key, index, funds[key], state.goals[key], weekly[key])).join('')}</div>`;
}

function accountLabel(state, account) {
  const lastFour = state.accounts?.[account]?.match(/\d{4}$/)?.[0];
  return labels[account] + (lastFour ? ' x' + lastFour : '');
}

function accountBalances(state, bank) {
  return `<dl class="account-balances">${accounts.map(account =>
    `<div><dt>${accountLabel(state, account)}</dt><dd class="money">${money(bank[account])}</dd></div>`
  ).join('')}</dl>`;
}

function balanceCheck(state, bank, funds) {
  const accountTotal = Object.values(bank).reduce((total, value) => total + value, 0);
  const bucketTotal = Object.values(funds).reduce((total, value) => total + value, 0);
  const difference = bucketTotal - accountTotal;
  return `<article class="panel balance-check ${difference ? 'balance-mismatch' : 'balance-match'}">
    <h2>Balance check</h2>
    <p class="balance-result">${difference ? `Mismatch · ${money(Math.abs(difference))} ${difference > 0 ? 'more in buckets' : 'less in buckets'}` : 'Balanced · Buckets match accounts'}</p>
    <dl class="account-balances">
      <div><dt>All buckets</dt><dd class="money">${money(bucketTotal)}</dd></div>
      <div><dt>Checking + savings</dt><dd class="money">${money(accountTotal)}</dd></div>
    </dl>
    <p class="muted">Includes Unallocated and activity buckets. This compares CFO’s records. Use Friday bank check to compare with the bank.</p>
    ${accountBalances(state, bank)}
  </article>`;
}

function home(state, bank, funds) {
  const totalSavings = bank.checking + bank.savings;
  const totalGoals = goalBuckets.reduce((total, key) => total + (state.goals[key]?.cents || 0), 0);
  return `<article class="account-overview panel">
    <div class="savings-total"><div><h1>Total savings</h1><strong>${money(totalSavings)}</strong></div>
    <button data-section="Spend">Plan or log a purchase</button></div>
    <div class="home-accounts">${accountBalances(state, bank)}</div></article>
    <section aria-labelledby="bucket-heading"><div class="bucket-heading"><h2 id="bucket-heading">Savings buckets</h2>
    <span>${money(totalGoals)} in goals</span></div>
    ${goalChart(state, funds)}${savingsCards(state, funds)}</section>
    ${activityBucketsPanel(state, funds)}
    ${panel('Split new money',
      '<h3>Friday allowance</h3><p>Choose where each confirmed $10 allowance goes. Anything left stays Unallocated.</p>' +
      form('allowance-split', splitFields(state.allowanceRules ?? state.rules) + splitPreview(), 'Save allowance split'))}
    ${disclosure('Giving ideas', '<ul><li>Your local food bank</li><li>An animal shelter</li><li>A library’s Friends group</li></ul>')}
    ${panel('Recent activity', activity(transactions().slice(0, 5)))}`;
}

function render() {
  const { bank, funds } = balances(snapshot.state);
  $('nav').innerHTML = sections.map(label => `<button data-section="${label}"${label === section ? ' aria-current="page"' : ''}>${label}</button>`).join('');
  const state = snapshot.state;
  let html;
  if (section === 'Home') {
    html = home(state, bank, funds);
  } else if (section === 'Spend') {
    html = '<h1>Spend</h1>' + purchasePlanner(state) + disclosure('Log a purchase',
      form('spend', `<label>What did you buy?<input name="name" maxlength="120" required></label>
        ${moneyInput('Amount ($)')}<div class="grid">${accountInput()}${dateInput('Date')}</div>
        <label>Pay from<select name="bucket">${choices(activeBuckets(state), spendBucket)}</select></label>
        <div id="purchase-warnings" aria-live="polite"></div>`, 'Save purchase')) +
      panel('Recent purchases', activity(transactions().filter(row => row.cents < 0).slice(0, 10)));
  } else if (section === 'Earn') {
    html = '<h1>Earn</h1>' + panel('Split a one-time deposit', form('one-time-split',
      `<label>How did you get this money?<input name="name" maxlength="120" required></label>
      <div class="grid">${moneyInput('Deposit amount ($)')}${accountInput()}${dateInput('Date')}</div>
      ${splitFields(state.rules, depositBuckets(state))}${splitPreview()}`, 'Log deposit and split money')) +
      panel('Friday allowance', `<p>$10 expected every Friday.</p><div class="actions">
        <button id="edit-split">Edit Friday split</button>
        ${snapshot.due.length ? `<button data-section="Details">Reconcile ${snapshot.due.length} expected</button>` : ''}</div>`) +
      panel('Ways to earn', '<ul><li>Wash the family car together.</li><li>Sort recycling with an adult.</li><li>Offer to water plants with a parent’s help.</li></ul>') +
      panel('Recent deposits', activity(transactions().filter(row => row.cents > 0).slice(0, 10)));
  } else {
    html = '<h1>Details</h1>' + balanceCheck(state, bank, funds) +
      '<div class="actions"><button id="refresh">Refresh from CFO</button></div><br>';
    html += disclosure('Friday bank check', reconcileForm());
    html += disclosure('Move money between buckets', form('move', `<div class="grid"><label>From<select name="from">${choices(activeBuckets(snapshot.state),'unallocated')}</select></label>
      <label>To<select name="to">${choices(activeBuckets(state),'fun')}</select></label></div>${moneyInput('Amount ($)')}`, 'Move money'));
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
  if (section === 'Home') paintGoalChart(state, funds);
  if ($('allowance-split')) paintSplit($('allowance-split'));
  if ($('one-time-split')) paintSplit($('one-time-split'));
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
      <label>Bucket for a new debit<select name="bucket">${choices(activeBuckets(snapshot.state),'unallocated')}</select></label>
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
  const description = adjustment ? Object.entries(adjustment.split).map(([key, value]) => `<li>${escape(bucketLabel(snapshot.state, key))} ${money(value)}</li>`).join('') : '';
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
  const visibleBuckets = activeBuckets(snapshot.state);
  const total = visibleBuckets.reduce((sum,key) => sum + Math.max(0, funds[key]), 0);
  let angle = -Math.PI / 2;
  if (!total) {
    pie.fillStyle = '#e6eeee';
    pie.beginPath();
    pie.arc(230, 130, 104, 0, 2 * Math.PI);
    pie.fill();
  }
  visibleBuckets.forEach((key, i) => {
    const fraction = total ? Math.max(0, funds[key]) / total : 0;
    if (!fraction) return;
    pie.beginPath();
    pie.moveTo(230, 130);
    pie.arc(230, 130, 104, angle, angle + fraction * Math.PI * 2);
    pie.fillStyle = colors[i] || '#287e75';
    pie.fill();
    angle += fraction * Math.PI * 2;
  });
  $('pie-values').innerHTML = '<ul>' + visibleBuckets.map((key,i) => `<li class="chart-key tone-${Math.min(i, colors.length)}">${escape(bucketLabel(snapshot.state, key))} ${money(funds[key])}</li>`).join('') + '</ul>';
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
    if (section === 'Spend') spendBucket = button.dataset.spendBucket || 'fun';
    status();
    render();
  } else if (button.id === 'edit-split') {
    section = 'Home';
    render();
    $('allowance-split').elements[goalBuckets[0]].focus();
  } else if (button.id === 'refresh') act(refresh, button);
  else if (button.id === 'prepare') act(() => prepare(form), button);
  else if (button.id === 'prompt') act(async () => {
    await navigator.clipboard.writeText(importPrompt);
    status('Formatting prompt copied.');
  }, button);
});

function purchasePlanner(state) {
  return panel('Plan a purchase', `<form id="purchase-plan">
    <label>What do you want to buy?<input name="name" maxlength="120" required></label>
    <div class="grid"><label>Which bucket?<select name="bucket">${choices(activeBuckets(state), spendBucket)}</select></label>
    ${moneyInput('Price ($)')}</div>
    <div id="plan-impact" class="plan-impact" aria-live="polite">Choose a bucket and enter the price to see what would happen.</div>
    <div><button type="submit" id="use-purchase-plan" disabled>I bought it · Open purchase log</button></div>
  </form>`);
}

function showPurchasePlan(current) {
  const cost = readAmount(current.elements.amount);
  const name = current.elements.name.value.trim();
  $('use-purchase-plan').disabled = !cost || !name;
  if (!cost) {
    $('plan-impact').textContent = 'Choose a bucket and enter the price to see what would happen.';
    return;
  }
  const { state, day } = snapshot;
  const key = current.elements.bucket.value;
  const { funds } = balances(state);
  const before = funds[key];
  const after = before - cost;
  const weekly = weeklySavings(state)[key] ?? 0;
  const available = safeToSpend(state, key, before, weekly, day);
  const goal = state.goals[key];
  const alerts = purchaseAlerts(state, key, cost, day);
  const verdict = after < 0 ? 'This bucket doesn’t have enough.'
    : cost > available || alerts.length ? 'You have enough in the bucket, but check the impact below.'
    : 'You have enough in this bucket.';
  const projected = goal ? forecast(goal, after, weekly, day) : null;
  const gap = goal ? Math.max(0, goal.cents - after) : 0;
  const shortfall = projected?.projected == null ? 0 : Math.max(0, goal.cents - projected.projected);
  const projection = projected?.projected == null ? ''
    : `<p>By ${escape(goal.target)}, you’re projected to have <strong>${money(projected.projected)}</strong>${shortfall ? `, ${money(shortfall)} short` : ''}.</p>`;
  $('plan-impact').innerHTML = `<strong>${verdict}</strong>
    <dl><div><dt>In this bucket now</dt><dd>${money(before)}</dd></div>
    <div><dt>After buying</dt><dd>${money(after)}</dd></div>
    <div><dt>Available to spend now</dt><dd>${money(available)}</dd></div></dl>
    ${goal ? `<p>${escape(goal.name)} goal · ${money(gap)} left to save after buying.</p>${projection}` : ''}
    ${alerts.length ? `<ul class="plan-warnings">${alerts.map(alert => `<li>${escape(alert)}</li>`).join('')}</ul>` : ''}`;
}

function openPurchaseLog(plan) {
  const log = $('spend');
  log.closest('details').open = true;
  for (const key of ['name', 'amount', 'bucket']) log.elements[key].value = plan.elements[key].value;
  showPurchaseWarnings(log);
  log.elements.name.focus();
}

function showPurchaseWarnings(current) {
  const field = current.elements.amount;
  const amount = readAmount(field);
  const alerts = amount ? purchaseAlerts(snapshot.state, current.elements.bucket.value, amount, snapshot.day) : [];
  $('purchase-warnings').innerHTML = alerts.length ? `<div class="purchase-warning"><strong>Check this purchase</strong>
    <ul>${alerts.map(alert => `<li>${escape(alert)}</li>`).join('')}</ul>
    <label class="check"><input name="acceptWarnings" type="checkbox" required>Save this purchase anyway</label></div>` : '';
}

$('screen').addEventListener('input', event => {
  if (event.target.closest('#reconcile')) $('preview').replaceChildren();
  const split = event.target.closest('#allowance-split, #one-time-split');
  if (split) paintSplit(split);
  const plan = event.target.closest('#purchase-plan');
  if (plan) showPurchasePlan(plan);
  const purchase = event.target.closest('#spend');
  if (purchase && ['amount', 'bucket'].includes(event.target.name)) showPurchaseWarnings(purchase);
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
  if (current.id === 'purchase-plan') return openPurchaseLog(current);
  act(async () => {
    const data = new FormData(current);
    const fields = Object.fromEntries(data);
    if (current.id === 'reconcile') return preview(current);
    if (data.has('amount')) fields.cents = cents(data.get('amount'));
    let kind = current.id;
    if (kind.startsWith('move-')) kind = 'move';
    if (kind.startsWith('fund-')) kind = 'earn';
    if (kind.startsWith('rename-bucket-')) kind = 'rename-bucket';
    if (kind.startsWith('remove-bucket-')) kind = 'remove-bucket';
    if (kind.startsWith('goal-')) kind = 'goal';
    if (kind.startsWith('delete-goal-')) kind = 'delete-goal';
    if (kind === 'spend') fields.acceptWarnings = data.has('acceptWarnings');
    if (kind === 'allowance-split') {
      kind = 'rules';
      fields.scope = 'allowance';
    }
    if (kind === 'rules') fields.rules = selectedRules(data);
    if (kind === 'one-time-split') {
      kind = 'earn';
      fields.split = selectedRules(data, depositBuckets(snapshot.state));
    }
    if (current.id === 'waterfall') {
      fields.order = data.getAll('order');
      fields.protected = data.getAll('protected');
    }
    await save({ ...fields, kind }, kind === 'spend' ? 'Purchase logged.' : 'Saved.');
  }, event.submitter);
});

refresh();
