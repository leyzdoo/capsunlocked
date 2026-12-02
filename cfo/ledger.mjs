export const buckets = ['long', 'mid', 'fun', 'giving', 'emergency', 'unallocated'];
export const accounts = ['checking', 'savings'];
export const labels = {
  long: 'Long-term', mid: 'Mid-term', fun: 'Fun Money', giving: 'Giving',
  emergency: 'Emergency', unallocated: 'Unallocated', checking: 'Checking', savings: 'Savings',
};

export function activeBuckets(state) {
  return [...buckets, ...Object.keys(state.activityBuckets ?? {}).filter(key => !state.activityBuckets[key].archived)];
}

export function bucketLabel(state, key) {
  return labels[key] ?? state.activityBuckets?.[key]?.name ?? key;
}

export function today() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', dateStyle: 'short' })
    .format(new Date());
}

export function date(value) {
  if (typeof value !== 'string' || !/^20\d{2}-\d{2}-\d{2}$/.test(value) ||
      !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value) {
    throw Error('Use a valid date.');
  }
  return value;
}

export function amount(value, signed = false) {
  if (!Number.isSafeInteger(value) || Math.abs(value) > 100000000 || (!signed && value < 0)) {
    throw Error('Use a valid amount.');
  }
  return value;
}

function name(value) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > 120) throw Error('Enter a name of 1–120 characters.');
  return value.trim();
}

function member(value, options) {
  if (!options.includes(value)) throw Error('Choose a valid option.');
  return value;
}

export function balances(state, through = '9999') {
  const bank = Object.fromEntries(accounts.map(key => [key, 0]));
  const funds = Object.fromEntries([...buckets, ...Object.keys(state.activityBuckets ?? {})].map(key => [key, 0]));
  for (const row of state.entries) {
    if (row.date > through) continue;
    if (row.account) bank[row.account] += row.cents;
    for (const [bucket, cents] of Object.entries(row.split)) funds[bucket] += cents;
  }
  return { bank, funds };
}

export function allowance(state, day) {
  const start = Date.parse('2026-12-04');
  const end = Date.parse(day);
  const posted = new Set(state.entries.map(row => row.allowance));
  const due = [];
  for (let time = start; time <= end; time += 604800000) {
    const friday = new Date(time).toISOString().slice(0, 10);
    if (!posted.has(friday)) due.push(friday);
  }
  return due;
}

export function shortage(state, difference, day) {
  const { funds } = balances(state, day);
  const split = {};
  let remaining = -difference;
  for (const key of state.waterfall) {
    if (state.protected.includes(key)) continue;
    const take = Math.min(remaining, Math.max(0, funds[key]));
    if (take) split[key] = -take;
    remaining -= take;
  }
  return { split, remaining };
}

function allocationRules(values, keys = buckets.slice(0, -1)) {
  if (!values || typeof values !== 'object') throw Error('Enter a percentage for each bucket.');
  const rules = Object.fromEntries(keys.map(key => [key, amount(values[key] ?? 0)]));
  if (Object.values(rules).reduce((a, b) => a + b, 0) > 100) throw Error('Allocations can total up to 100%.');
  return rules;
}

export function allocation(rules, cents, named = buckets.slice(0, -1)) {
  const split = {};
  let remaining = cents;
  for (const key of named) {
    split[key] = Math.floor(cents * (rules[key] || 0) / 100);
    remaining -= split[key];
  }
  if (remaining && named.reduce((sum, key) => sum + (rules[key] || 0), 0) === 100) {
    const order = named.filter(key => rules[key]).sort((a, b) => cents * rules[b] % 100 - cents * rules[a] % 100);
    for (const key of order.slice(0, remaining)) split[key]++;
    remaining = 0;
  }
  return { ...split, unallocated: remaining };
}

export function weeklySavings(state) {
  return allocation(state.allowanceRules ?? state.rules, 1000);
}

function remainingFridays(targetDate, day) {
  if (!targetDate) return 0;
  const now = new Date(day);
  const firstFriday = Math.max(Date.parse('2026-12-04'),
    now.getTime() + ((5 - now.getUTCDay() + 7) % 7 || 7) * 86400000);
  const target = Date.parse(targetDate);
  return target < firstFriday ? 0 : Math.floor((target - firstFriday) / 604800000) + 1;
}

export function forecast(goal, balance, weekly, day) {
  if (!goal.target) return { status: balance >= goal.cents ? 'on-track' : 'questionable', projected: null };
  const weeks = remainingFridays(goal.target, day);
  const projected = balance + weeks * weekly;
  if (projected >= goal.cents) return { status: 'on-track', projected };
  const close = weeks > 0 && weekly > 0 && projected + weekly >= goal.cents;
  return { status: close ? 'questionable' : 'short', projected };
}

export function safeToSpend(state, key, balance, weekly, day) {
  if (state.protected.includes(key)) return 0;
  const goal = state.goals[key];
  if (!goal) return Math.max(0, balance);
  const reserved = balance >= goal.cents ? goal.cents
    : Math.max(0, goal.cents - remainingFridays(goal.target, day) * weekly);
  return Math.max(0, balance - reserved);
}

export function purchaseAlerts(state, bucket, cost, day) {
  const balance = balances(state).funds[bucket];
  const alerts = [];
  if (balance < cost) alerts.push(`${bucketLabel(state, bucket)} would go below zero.`);
  if (state.protected.includes(bucket)) alerts.push(`${bucketLabel(state, bucket)} is a protected bucket.`);
  const goal = state.goals[bucket];
  if (goal) {
    const weekly = weeklySavings(state)[bucket];
    const before = forecast(goal, balance, weekly, day);
    const after = forecast(goal, balance - cost, weekly, day);
    if (after.status !== 'on-track' || (balance >= goal.cents && balance - cost < goal.cents)) {
      alerts.push(before.status === 'on-track'
        ? `This purchase puts your ${goal.name} goal at risk.`
        : `This purchase puts you further from your ${goal.name} goal.`);
    }
  }
  return alerts;
}

export function matches(state, row) {
  return state.entries.filter(entry => entry.account === row.account && entry.cents === row.cents &&
    Math.abs(Date.parse(entry.date) - Date.parse(row.date)) <= 3 * 86400000);
}

export function change(state, input, day) {
  const next = structuredClone(state);
  if (!/^[a-f\d-]{36}$/.test(input.id)) throw Error('Missing request ID.');
  if (next.history.some(event => event.id === input.id)) return state;
  const kind = input.kind;
  const availableBuckets = activeBuckets(next);
  function append(row) {
    if (row.date > day) throw Error('Activity cannot be dated in the future.');
    next.entries.push({ ...row, id: input.id + ':' + next.entries.length });
  }
  if (kind === 'spend' || kind === 'earn') {
    const cents = amount(input.cents);
    if (!cents) throw Error('Enter an amount greater than zero.');
    const account = member(input.account, accounts);
    const activityDate = date(input.date);
    const bucket = kind === 'spend' ? member(input.bucket, availableBuckets) : null;
    const depositBucket = kind === 'earn' && input.bucket ? member(input.bucket, availableBuckets) : null;
    const alerts = bucket ? purchaseAlerts(next, bucket, cents, day) : [];
    if (alerts.length && input.acceptWarnings !== true) throw Error(alerts.join(' ') + ' Review the warnings before saving.');
    let split;
    if (bucket) split = { [bucket]: -cents };
    else if (depositBucket) split = { [depositBucket]: cents };
    else if (input.split === undefined) split = allocation(next.rules, cents);
    else {
      const keys = availableBuckets.filter(key => key !== 'unallocated');
      split = allocation(allocationRules(input.split, keys), cents, keys);
    }
    append({ date: activityDate, name: name(input.name), account, cents: bucket ? -cents : cents,
      split });
  } else if (kind === 'move') {
    const from = member(input.from, availableBuckets);
    const to = member(input.to, availableBuckets);
    const cents = amount(input.cents);
    if (from === to || !cents || balances(next).funds[from] < cents) throw Error('Choose two buckets and an amount available to move.');
    append({ date: day, name: bucketLabel(next, from) + ' → ' + bucketLabel(next, to), cents: 0, split: { [from]: -cents, [to]: cents } });
  } else if (kind === 'create-bucket' || kind === 'rename-bucket') {
    next.activityBuckets ??= {};
    const key = kind === 'create-bucket' ? 'activity-' + input.id : member(input.bucket, availableBuckets.slice(buckets.length));
    const title = name(input.name);
    if (title.length > 48) throw Error('Keep bucket names to 48 characters.');
    if (availableBuckets.some(other => other !== key && bucketLabel(next, other).toLowerCase() === title.toLowerCase())) {
      throw Error('A bucket already uses that name.');
    }
    next.activityBuckets[key] = { name: title };
  } else if (kind === 'remove-bucket') {
    const key = member(input.bucket, availableBuckets.slice(buckets.length));
    if (balances(next).funds[key] !== 0) throw Error('Bring the bucket balance to zero before deleting it.');
    next.activityBuckets[key].archived = true;
  } else if (kind === 'rules') {
    const rules = allocationRules(input.rules);
    if (input.scope === 'allowance') next.allowanceRules = rules;
    else next.rules = rules;
  } else if (kind === 'waterfall') {
    if (!Array.isArray(input.order) || new Set(input.order).size !== buckets.length || input.order.length !== buckets.length) throw Error('Include each bucket once.');
    next.waterfall = input.order.map(key => member(key, buckets));
    next.protected = [...new Set(input.protected.map(key => member(key, buckets)))];
  } else if (kind === 'goal') {
    const bucket = member(input.bucket, buckets.slice(0, -1));
    const cents = amount(input.cents);
    if (!cents) throw Error('Enter a goal greater than zero.');
    next.goals[bucket] = { name: name(input.name), cents, target: input.target ? date(input.target) : null };
  } else if (kind === 'delete-goal') {
    delete next.goals[member(input.bucket, buckets.slice(0, -1))];
  } else if (kind === 'reconcile') {
    const account = member(input.account, accounts);
    const asOf = date(input.date);
    if (asOf > day) throw Error('Choose an as-of date up to today.');
    if (!Array.isArray(input.rows) || input.rows.length > 300) throw Error('Import up to 300 reviewed items.');
    const actual = amount(input.actual, true);
    const confirmed = new Set(next.entries.map(row => row.allowance));
    const marked = new Set(next.reconciliations.flatMap(item => item.matches));
    const matched = [];
    for (const row of input.rows) {
      const booked = date(row.date);
      const cents = amount(row.cents, true);
      if (booked > asOf || !cents) throw Error('Review entry dates and amounts.');
      const record = { account, date: booked, cents, name: name(row.name) };
      if (row.allowance) {
        if (account !== 'checking' || cents !== 1000 || row.allowance > asOf ||
            !allowance(next, asOf).includes(row.allowance) || confirmed.has(row.allowance)) throw Error('Review the allowance match.');
        confirmed.add(row.allowance);
        record.allowance = row.allowance;
      }
      if (row.match) {
        const match = matches(next, record).find(entry => entry.id === row.match);
        if (!match || marked.has(match.id) || (row.allowance && match.allowance)) throw Error('Review the existing transaction match.');
        marked.add(match.id);
        matched.push(match.id);
        if (row.allowance) match.allowance = row.allowance;
        continue;
      }
      if (matches(next, record).length && !row.distinct) throw Error('Confirm that the similar activity is a separate transaction.');
      const rules = row.allowance ? next.allowanceRules ?? next.rules : next.rules;
      record.split = cents > 0 ? allocation(rules, cents) : { [member(row.bucket, availableBuckets)]: cents };
      append(record);
    }
    const difference = actual - balances(next, asOf).bank[account];
    if (difference !== input.difference && input.difference !== undefined) throw Error('Balances changed. Review your preview again.');
    if (difference < 0) {
      const plan = shortage(next, difference, asOf);
      if (plan.remaining) throw Error('The available unprotected buckets cannot cover this shortage.');
      append({ account, date: asOf, name: 'Bank reconciliation shortage', cents: difference, split: plan.split });
    }
    if (difference > 0) append({ account, date: asOf, name: 'Bank reconciliation surplus', cents: difference, split: { unallocated: difference } });
    next.reconciliations.push({ date: asOf, account, actual, difference, matches: matched });
  } else throw Error('Choose a supported action.');
  next.history.push({ id: input.id, date: day, kind });
  return next;
}
