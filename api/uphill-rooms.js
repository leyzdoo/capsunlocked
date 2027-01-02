'use strict';
// Play-together rooms for Uphill City (/uphillcity).
//   GET  /api/uphill-rooms  lists the open rooms.
//   WebSocket on the same path joins a room and relays player positions and gifts.
//   POST does the same by asking again and again, for networks that block WebSockets.
// Nothing is stored: a room lives in memory while someone is in it. Vercel can run more than one
// copy of this function, so copies share short-lived snapshots through the Runtime Cache.
const http = require('node:http');
const { createHash, randomUUID } = require('node:crypto');
const { EventEmitter } = require('node:events');
const { WebSocketServer } = require('ws');
const { getCache } = require('@vercel/functions');

const MAX_PLAYERS = 8, MAX_ROOMS = 30, MAX_SOCKETS = 80, MAX_PER_IP = 12;
const TICK = 200, BEAT = 5000, GRACE = 5000, IDLE = 12 * 60 * 1000, STALE = 16000;
// The free plan pauses every function on the site after 180 hours a month of running this one, so stop well before.
const MONTH_BUDGET = 130 * 3600;
const INDEX = 'uphill-rooms:index', SNAP = 'uphill-rooms:copy:', WEEK = 7 * 86400;
const ROOM = /^up-[a-z0-9_.-]{1,40}$/;

const me = randomUUID();
const rooms = new Map(); // id -> {id, name, owner, players: Map(peer -> player)}
const others = new Map(); // copy id -> its last snapshot
const ips = new Map();
let store = null, others_n = 0, lastBeat = 0, lastIndex = 0, lastSync = 0, busy = false, timer = null, used = 0, seq = 0, mail = [], cacheOk = null;
const seenMail = new Map(); // copy id -> last mail number handled

const text = (v, n) => String(v == null ? '' : v).replace(/[<>"`\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '').trim().slice(0, n);
const KEY = /^[a-zA-Z][a-zA-Z0-9_]{0,15}$/;
function value(v, depth) {
  if (v === null || typeof v === 'boolean') return v;
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  if (typeof v === 'string') return text(v, 40);
  if (depth) return null;
  if (Array.isArray(v)) return v.slice(0, 80).filter(x => typeof x === 'string').map(x => text(x, 40));
  return typeof v === 'object' ? object(v, 16, 1) : null;
}
function object(v, max, depth) {
  const out = {};
  if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
  for (const k of Object.keys(v).slice(0, max)) if (KEY.test(k) && k !== 'constructor') out[k] = k === 'handle' ? text(v[k], 16) : value(v[k], depth);
  return out;
}
const send = (ws, m) => { if (ws && ws.readyState === 1 && ws.bufferedAmount < 1e6) ws.send(JSON.stringify(m)); };

// ---- sharing between copies ----
function useCache() { try { store = getCache(); } catch { /* keep the last one */ } }
function month() { return new Date().toISOString().slice(0, 7); }
function snapshot() {
  const list = [];
  for (const r of rooms.values()) list.push({ id: r.id, name: r.name, owner: r.owner, live: r.owner ? r.players.has(r.owner) : false, players: [...r.players.values()].map(p => [p.peer, p.state]) });
  return { at: Date.now(), rooms: list, mail: mail.filter(m => Date.now() - m.at < 15000) };
}
async function sync(force) {
  if (busy || !store) return; busy = true;
  try {
    const now = Date.now(), beat = force || now - lastBeat >= BEAT;
    if (beat && timer) {
      const gap = lastBeat ? Math.min(now - lastBeat, 15000) : 0; lastBeat = now; used += gap / 1000;
    }
    if (beat) {
      const index = await store.get(INDEX) || {}; cacheOk = true;
      const copies = {}; for (const k in index.copies || {}) if (k !== me && now - index.copies[k] < 45000) copies[k] = index.copies[k];
      const total = index.month === month() ? index.used || 0 : 0;
      budgetLeft = MONTH_BUDGET - total - used;
      if (timer && (force || now - lastIndex > 20000)) {
        lastIndex = now; copies[me] = now;
        await store.set(INDEX, { copies, month: month(), used: Math.round(total + used) }, { ttl: 5 * WEEK }); used = 0;
      }
      for (const k of others.keys()) if (!copies[k]) { others.delete(k); seenMail.delete(k); }
      for (const k in copies) if (k !== me && !others.has(k)) others.set(k, null);
      others_n = others.size;
    }
    // A lone copy only needs to post its room list now and then. Two copies trade positions every second.
    if (timer && (beat || others_n)) await store.set(SNAP + me, snapshot(), { ttl: 60 });
    if (others_n) await Promise.all([...others.keys()].map(async k => {
      const s = await store.get(SNAP + k); if (s && Array.isArray(s.rooms)) { take(k, s); }
    }));
  } catch (e) { if (cacheOk !== false) console.warn('uphill-rooms: cache unavailable', e && e.message); cacheOk = false; }
  finally { busy = false; }
}
let budgetLeft = MONTH_BUDGET;
function take(k, s) {
  others.set(k, s);
  const first = !seenMail.has(k), last = seenMail.get(k) || 0; let top = last;
  for (const m of s.mail || []) { if (m.n > last && !(first && Date.now() - m.at > 8000)) deliver(m.room, m.to, m.topic, m.data, m.from); if (m.n > top) top = m.n; }
  seenMail.set(k, top);
}
// Everyone in a room, from every copy. This copy's own players win.
function everyone(id) {
  const out = new Map(), now = Date.now();
  for (const s of others.values()) if (s && now - s.at < STALE) for (const r of s.rooms) if (r.id === id) for (const [p, st] of r.players) out.set(p, st);
  const r = rooms.get(id); if (r) for (const p of r.players.values()) out.set(p.peer, p.state);
  return out;
}
function listRooms() {
  const found = new Map(), now = Date.now();
  const add = (id, name, owner, live) => { if (live && name && !found.has(id)) found.set(id, { name, owner }); };
  for (const r of rooms.values()) add(r.id, r.name, r.owner, r.owner && r.players.has(r.owner));
  for (const s of others.values()) if (s && now - s.at < STALE) for (const r of s.rooms) add(r.id, r.name, r.owner, r.live);
  return [...found].slice(0, 30).map(([id, r]) => {
    const all = everyone(id), names = [...all.values()].map(s => text(s.handle, 16)).filter(Boolean);
    return { id: id.slice(3), name: r.name, host: text((all.get(r.owner) || {}).handle, 16) || 'Player', players: names.slice(0, MAX_PLAYERS), count: all.size };
  });
}

// ---- rooms on this copy ----
function deliver(room, to, topic, data, from) {
  const r = rooms.get(room), p = r && r.players.get(to); if (!p) return false;
  send(p.ws, { t: 'e', topic, data, from }); return true;
}
function drop(r, p) {
  if (r.players.get(p.peer) !== p) return;
  r.players.delete(p.peer); if (!r.players.size) rooms.delete(r.id);
}
function tick() {
  const now = Date.now();
  for (const r of rooms.values()) {
    for (const p of [...r.players.values()]) if (p.gone && now - p.gone > GRACE) drop(r, p);
    const all = everyone(r.id), sent = JSON.stringify;
    for (const p of r.players.values()) {
      if (!p.ws) continue;
      const set = {}, del = []; let n = 0;
      for (const [peer, st] of all) {
        if (peer === p.peer) continue;
        const had = p.sees.get(peer); let d = null;
        if (!had) { d = st; }
        else for (const k in st) if (sent(st[k]) !== had[k]) (d ||= {})[k] = st[k];
        if (d) { set[peer] = d; n++; const copy = {}; for (const k in st) copy[k] = sent(st[k]); p.sees.set(peer, copy); }
      }
      for (const peer of p.sees.keys()) if (!all.has(peer)) { del.push(peer); p.sees.delete(peer); }
      if (n || del.length) send(p.ws, { t: 's', set, del });
    }
  }
  for (const ws of [...wss.clients, ...polls.values()]) if (now - ws.active > IDLE) ws.close(4002, 'idle');
  for (const [id, ws] of polls) if (now - ws.last > 6000) { ws.close(1006); polls.delete(id); }
  if (now - lastSync > (others_n ? 1000 : BEAT)) { lastSync = now; sync(false); }
  if (!sockets() && !rooms.size) { clearInterval(timer); timer = null; if (store) store.set(SNAP + me, { at: now, rooms: [], mail: [] }, { ttl: 60 }).catch(() => {}); lastBeat = 0; lastIndex = 0; }
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Content-Type', 'application/json');
  if (req.method === 'POST') return poll(req, res);
  if (req.method !== 'GET') { res.statusCode = 405; return res.end('{"error":"GET only"}'); }
  useCache(); await sync(!timer);
  res.end(JSON.stringify({ rooms: listRooms(), shared: cacheOk === true }));
});
function ownPage(req) {
  let host = ''; try { host = new URL(req.headers.origin).host; } catch { return false; }
  return host === (req.headers['x-forwarded-host'] || req.headers.host);
}
const wss = new WebSocketServer({ server, maxPayload: 8192, perMessageDeflate: false, verifyClient: ({ req }) => ownPage(req) });
const sockets = () => wss.clients.size + polls.size;

// A polled player gets a stand-in socket that holds messages until the next request.
const polls = new Map(), POLL_COST = 1.5; // each request also counts as this many seconds, since requests have a monthly limit too
class Polled extends EventEmitter {
  constructor() { super(); this.readyState = 1; this.bufferedAmount = 0; this.box = []; this.last = Date.now(); }
  send(s) { this.box.push(s); if (this.box.length > 200) this.close(4005); }
  close(code) { if (this.readyState !== 1) return; this.readyState = 3; this.code = code; this.emit('close'); }
  ping() {}
}
function poll(req, res) {
  if (!ownPage(req)) { res.statusCode = 403; return res.end('{}'); }
  let body = ''; req.setEncoding('utf8');
  req.on('data', d => { body += d; if (body.length > 20000) req.destroy(); });
  req.on('end', () => {
    let b; try { b = JSON.parse(body); } catch { b = null; }
    if (!b || typeof b.id !== 'string' || !/^[a-f0-9]{32}$/.test(b.id) || !Array.isArray(b.m)) { res.statusCode = 400; return res.end('{}'); }
    let ws = polls.get(b.id);
    if (!ws) {
      if (!b.first) return res.end('{"code":1006}'); // another copy of this function had this player: join again
      ws = new Polled(); polls.set(b.id, ws); wss.emit('connection', ws, req);
    }
    ws.last = Date.now(); used += POLL_COST;
    for (const m of b.m.slice(0, 20)) if (ws.readyState === 1) ws.emit('message', JSON.stringify(m));
    if (b.end) ws.close(1000);
    const out = { m: ws.box.splice(0).map(x => JSON.parse(x)) };
    if (ws.readyState !== 1) { out.code = ws.code || 1006; polls.delete(b.id); }
    res.end(JSON.stringify(out));
  });
}
const ipOf = req => String(req.headers['x-vercel-forwarded-for'] || req.headers['x-real-ip'] || req.socket.remoteAddress || '').split(',')[0].trim();

wss.on('connection', (ws, req) => {
  const ip = ipOf(req), now = Date.now();
  let room = null, player = null, tokens = 60, filled = now;
  ws.active = now; ws.alive = true;
  ips.set(ip, (ips.get(ip) || 0) + 1);
  ws.on('error', () => {});
  ws.on('pong', () => { ws.alive = true; });
  ws.on('close', () => {
    const n = (ips.get(ip) || 1) - 1; if (n) ips.set(ip, n); else ips.delete(ip);
    if (player && player.ws === ws) { player.ws = null; player.gone = Date.now(); }
  });
  if (sockets() > MAX_SOCKETS || ips.get(ip) > MAX_PER_IP) return ws.close(4003, 'busy');
  if (budgetLeft <= 0) return ws.close(4004, 'limit');
  useCache(); if (!timer) { timer = setInterval(tick, TICK); sync(true); } else if (!others_n) sync(false);

  ws.on('message', raw => {
    const t = Date.now(); tokens = Math.min(60, tokens + (t - filled) / 1000 * 20); filled = t;
    if (--tokens < 0) { if (tokens < -200) ws.close(4005, 'too fast'); return; }
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (m.t === 'join' && !player) {
      if (typeof m.room !== 'string' || !ROOM.test(m.room) || typeof m.key !== 'string' || !/^[a-f0-9]{32}$/.test(m.key)) return ws.close(4000, 'bad join');
      const peer = createHash('sha256').update(m.key).digest('hex').slice(0, 20); // the key stays private, others only see this
      room = rooms.get(m.room);
      if (!(room && room.players.has(peer)) && everyone(m.room).size >= MAX_PLAYERS) return ws.close(4006, 'full');
      if (!room) { if (rooms.size >= MAX_ROOMS) return ws.close(4003, 'busy'); room = { id: m.room, name: '', owner: null, players: new Map() }; rooms.set(m.room, room); }
      const before = room.players.get(peer);
      player = { peer, ws, gone: 0, state: object(m.state, 40, 0), sees: new Map() };
      room.players.set(peer, player);
      if (before && before.ws) { const old = before.ws; before.ws = null; setTimeout(() => old.close(4001, 'replaced'), 2000).unref(); }
      send(ws, { t: 'in', you: peer, set: Object.fromEntries([...everyone(room.id)].filter(([p]) => p !== peer)) });
      return;
    }
    if (!player || player.ws !== ws) return;
    if (m.t === 'p') { ws.active = t; Object.assign(player.state, object(m.d, 40, 0)); if (Object.keys(player.state).length > 60) player.state = object(m.d, 40, 0);
      if (!player.named && player.state.handle) { player.named = true; lastBeat = 0; sync(false); } } // let other copies list the name right away
    else if (m.t === 'host') {
      if (room.owner && room.owner !== player.peer && room.players.has(room.owner)) return;
      for (const s of others.values()) if (s && t - s.at < STALE) for (const r of s.rooms) if (r.id === room.id && r.live && r.owner !== player.peer) return;
      room.owner = player.peer; room.name = text(m.name, 28) || 'A town';
      if (!others_n) { lastBeat = 0; sync(false); }
    }
    else if (m.t === 'unlist') { if (room.owner === player.peer) room.owner = null; }
    else if (m.t === 'bye') { drop(room, player); ws.close(1000, 'bye'); }
    else if (m.t === 'e') {
      if (!['pay', 'gift', 'visit'].includes(m.topic) || !m.data || typeof m.data.to !== 'string') return;
      const d = m.data, out = { to: d.to };
      if (d.amt !== undefined) { if (typeof d.amt !== 'number' || !(d.amt > 0 && d.amt <= 1e6)) return; out.amt = d.amt; }
      if (d.groc === 1) out.groc = 1;
      for (const k of ['biz', 'house']) if (d[k]) out[k] = text(d[k], 30);
      out.from = text(player.state.handle, 16);
      if (!deliver(room.id, d.to, m.topic, out, player.peer) && others_n) { mail.push({ n: ++seq, at: t, room: room.id, to: d.to, topic: m.topic, data: out, from: player.peer }); mail = mail.slice(-40); }
    }
  });
});
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) ws.terminate(); else { ws.alive = false; ws.ping(); } } }, 20000).unref();

module.exports = server;
