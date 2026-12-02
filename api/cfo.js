const { createHash, randomBytes, scrypt, timingSafeEqual } = require('node:crypto');
const { promisify } = require('node:util');

const derive = promisify(scrypt);
const cookie = '__Host-cfo';
const hash = value => createHash('sha256').update(value).digest('hex');

async function gateway(action, values = {}) {
  const { CFO_DB_URL, CFO_DB_API_KEY, CFO_GATEWAY_KEY } = process.env;
  if (!CFO_DB_URL || !CFO_DB_API_KEY || !CFO_GATEWAY_KEY) throw Error('Missing database configuration');
  const response = await fetch(new URL('/rest/v1/rpc/cfo_gateway', CFO_DB_URL), {
    method: 'POST',
    headers: { apikey: CFO_DB_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, gateway_key: CFO_GATEWAY_KEY, ...values }),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw Error('Database unavailable');
  return response.json();
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const send = (status, data) => res.status(status).json(data);
  try {
    const { allowance, change, today } = await import('../cfo/ledger.mjs');
    const day = today();
    const token = (req.headers.cookie || '').match(/(?:^|;\s*)__Host-cfo=([a-f0-9]{64})(?:;|$)/)?.[1];
    const session = { session_hash: token ? hash(token) : null };
    if (req.method === 'POST') {
      const host = req.headers.host;
      if (req.headers.origin !== 'https://' + host ||
          !req.headers['content-type']?.startsWith('application/json')) {
        return send(403, { error: 'Open CFO directly to continue.' });
      }
      const input = req.body;
      if (!input || typeof input !== 'object' || JSON.stringify(input).length > 250000) return send(400, { error: 'Invalid request.' });
      if (input.kind === 'login') {
        const [salt, hex] = (process.env.CFO_PASSWORD_HASH || '').split(':');
        if (!/^[a-f0-9]{32}$/.test(salt) || !/^[a-f0-9]{128}$/.test(hex)) throw Error('Missing password configuration');
        if (typeof input.password !== 'string' || input.password.length > 256) return send(400, { error: 'Enter your CFO password.' });
        if (!await gateway('attempt')) return send(429, { error: 'Too many attempts. Try again after 15 minutes.' });
        const candidate = await derive(input.password, salt, 64);
        if (!timingSafeEqual(candidate, Buffer.from(hex, 'hex'))) return send(401, { error: 'Check your CFO password.' });
        const value = randomBytes(32).toString('hex');
        await gateway('login', { session_hash: hash(value) });
        res.setHeader('Set-Cookie', cookie + '=' + value + '; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=604800');
        return send(200, { ok: true });
      }
      if (input.kind === 'logout') {
        if (token) await gateway('logout', session);
        res.setHeader('Set-Cookie', cookie + '=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0');
        return send(200, { ok: true });
      }
      if (!token) return send(401, { error: 'Sign in to CFO.' });
      const current = await gateway('read', session);
      if (!current) return send(401, { error: 'Sign in to CFO.' });
      if (current.state.history.some(event => event.id === input.id)) {
        return send(200, { ...current, day, due: allowance(current.state, day) });
      }
      if (current.version !== input.version) return send(409, { error: 'CFO changed on another device. Refresh before saving.' });
      let next;
      try {
        if (input.kind === 'reconcile' && !Number.isSafeInteger(input.difference)) throw Error('Review the reconciliation preview first.');
        next = change(current.state, input, day);
      } catch (error) {
        return send(422, { error: error instanceof TypeError ? 'Review the form and try again.' : error.message });
      }
      const saved = await gateway('write', { ...session, expected_version: current.version, new_state: next });
      if (!saved) return send(409, { error: 'CFO changed on another device. Refresh before saving.' });
      return send(200, { ...saved, day, due: allowance(saved.state, day) });
    }
    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET, POST');
      return send(405, { error: 'Unsupported request.' });
    }
    if (!token) return send(401, { error: 'Sign in to CFO.' });
    const current = await gateway('read', session);
    if (!current) return send(401, { error: 'Sign in to CFO.' });
    return send(200, { ...current, day, due: allowance(current.state, day) });
  } catch {
    return send(503, { error: 'CFO is temporarily unavailable.' });
  }
};
