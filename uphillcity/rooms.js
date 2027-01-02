// Lets Uphill City's Create room and Join room work on this site.
// The game asks window.claude for a "db" (the room list) and a "room" (the players in it).
// On claude.ai those come with the page. Here they talk to /api/uphill-rooms.
(() => {
  if (window.claude) return;
  const API = '/api/uphill-rooms', SEND = 200, IDLE = 10 * 60 * 1000, HIDDEN = 60 * 1000, RENEW = 270 * 1000;
  let key; try { key = sessionStorage.getItem('uphill.room.key'); } catch (e) {}
  if (!/^[a-f0-9]{32}$/.test(key || '')) {
    key = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
    try { sessionStorage.setItem('uphill.room.key', key); } catch (e) {}
  }
  // Some networks block WebSockets. This stand-in asks the server for news twice a second instead.
  let polling = false;
  class Poll {
    constructor() {
      this.readyState = 0; this.out = []; this.first = true;
      this.id = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
      setTimeout(() => { if (this.readyState) return; this.readyState = 1; this.onopen(); this.loop(); });
    }
    send(s) { this.out.push(JSON.parse(s)); }
    async post(end) {
      const first = this.first; this.first = false;
      const r = await fetch(API, { method: 'POST', keepalive: !!end, body: JSON.stringify({ id: this.id, first, end, m: this.out.splice(0, 20) }) });
      if (!r.ok) throw r.status; return r.json();
    }
    async loop() {
      while (this.readyState === 1) {
        try { const r = await this.post(); if (this.readyState !== 1) return; for (const m of r.m || []) this.onmessage({ data: JSON.stringify(m) }); if (r.code) return this.done(r.code); }
        catch (e) { return this.done(1006); }
        await new Promise(f => setTimeout(f, 450));
      }
    }
    done(code) { if (this.readyState === 3) return; this.readyState = 3; this.onclose({ code }); }
    close() { if (this.readyState === 1 && !this.first) this.post(true).catch(() => {}); this.done(1000); }
  }
  let open = null; // the room this page is in

  function join(name) {
    const peers = new Map(), listeners = new Set(), topics = {}, sent = {};
    let ws = null, mine = {}, you = null, ended = false, host = null, resting = false, wait = 500;
    let changed = Date.now(), renew = 0, retry = 0, flush = 0, hide = 0, settle;
    const ready = new Promise((ok, no) => { settle = { ok, no }; });
    const say = m => { if (ws && ws.readyState === 1 && you) { ws.send(JSON.stringify(m)); return true; } return false; };
    const tell = () => {
      const list = [...peers].map(([peer, presence]) => ({ peer, presence, sameTab: false }));
      if (you) list.unshift({ peer: you, presence: mine, sameTab: true });
      for (const f of listeners) try { f({ peers: list }); } catch (e) { console.error(e); }
    };
    const merge = m => { for (const p in m.set || {}) peers.set(p, Object.assign({}, peers.get(p), m.set[p])); for (const p of m.del || []) peers.delete(p); };
    function connect() {
      clearTimeout(retry); clearTimeout(renew); if (ended || resting) return;
      const old = ws, next = polling ? new Poll() : new WebSocket(location.origin.replace(/^http/, 'ws') + API); let live = false;
      const slow = setTimeout(() => { if (!live) next.close(); }, 8000);
      if (!old) ws = next;
      next.onopen = () => { for (const k in mine) sent[k] = JSON.stringify(mine[k]); next.send(JSON.stringify({ t: 'join', room: name, key, state: mine })); };
      next.onmessage = e => {
        let m; try { m = JSON.parse(e.data); } catch (x) { return; }
        if (ended) return;
        if (m.t === 'in') {
          if (live) return;
          live = true; clearTimeout(slow); ws = next; you = m.you; wait = 500; peers.clear(); merge(m); if (host) say({ t: 'host', name: host });
          if (old && old !== next) old.close();
          renew = setTimeout(connect, RENEW); // the server ends a connection after 5 minutes, so swap in a new one first
          settle.ok(api); tell();
        } else if (ws !== next) return;
        else if (m.t === 's') { merge(m); tell(); }
        else if (m.t === 'e') for (const f of topics[m.topic] || []) try { f({ data: m.data, sameTab: false }); } catch (x) { console.error(x); }
      };
      next.onclose = e => {
        clearTimeout(slow); if (!live && !you && e.code < 4000) polling = true;
        if (ws !== next && live) return; // already swapped for a newer one
        if (ended) return;
        if (!you && e.code >= 4000) { ended = true; open = null; return settle.no({ code: { 4003: 'too many players right now', 4004: 'rooms are resting this month', 4006: 'that room is full' }[e.code] || 'error' }); }
        if (!you && (wait *= 2) > 5000) { ended = true; open = null; return settle.no({ code: 'no connection' }); }
        if (ws === next) ws = null;
        if (e.code === 4001) { ended = true; peers.clear(); return tell(); } // this player opened the game again elsewhere
        if (e.code === 4002) return rest();
        retry = setTimeout(connect, wait + Math.random() * 300); wait = Math.min(wait * 2, 10000);
      };
    }
    // Nobody playing for a while: hang up, and come back when the player moves.
    function rest() { resting = true; clearTimeout(renew); clearTimeout(retry); if (ws) { const w = ws; ws = null; try { w.send('{"t":"bye"}'); } catch (e) {} w.close(); } peers.clear(); tell(); }
    function wake() { changed = Date.now(); if (resting) { resting = false; connect(); } }
    function push() {
      flush = 0; const d = {}; let n = 0;
      for (const k in mine) { const j = JSON.stringify(mine[k]); if (j !== sent[k]) { d[k] = mine[k]; n++; if (ws && ws.readyState === 1 && you) sent[k] = j; } }
      if (n) { wake(); say({ t: 'p', d }); } else if (!resting && Date.now() - changed > IDLE) rest();
    }
    const seen = () => { clearTimeout(hide); if (document.hidden) hide = setTimeout(() => { if (!ended) rest(); }, HIDDEN); else if (!ended) { wake(); if (you && !ws) { wait = 500; connect(); } } };
    document.addEventListener('visibilitychange', seen);
    const end = () => { if (ended) return; say({ t: 'bye' }); ended = true; if (open === api) open = null; clearTimeout(retry); clearTimeout(renew); clearTimeout(flush); clearTimeout(hide); document.removeEventListener('visibilitychange', seen); if (ws) ws.close(); };
    const api = {
      name, end,
      onPeers(f) { listeners.add(f); queueMicrotask(() => { if (listeners.has(f)) tell(); }); return () => listeners.delete(f); },
      on(topic, f) { (topics[topic] ||= new Set()).add(f); return () => topics[topic].delete(f); },
      async emit(topic, data) { if (!say({ t: 'e', topic, data })) throw { code: 'offline' }; },
      async presence(p) { mine = JSON.parse(JSON.stringify(p)); if (!flush && !ended) flush = setTimeout(push, SEND); },
      async leave() { end(); },
      list(title) { host = title; say(title ? { t: 'host', name: title } : { t: 'unlist' }); }
    };
    if (open) open.end(); open = api; connect();
    return ready;
  }

  const db = {
    collection: () => ({ orderBy: () => ({ limit: () => ({ async get() {
      const r = await fetch(API, { cache: 'no-store' }); if (!r.ok) throw { code: 'offline' };
      const at = Date.now(); return { docs: (await r.json()).rooms.map(x => ({ id: x.id, data: () => Object.assign({ updated: at }, x) })) };
    } }) }) }),
    doc: () => ({
      async set(d) { if (open) open.list(d.name); },
      async delete() { if (open) open.list(null); },
      async get() { return { exists: false, data: () => undefined }; }
    })
  };
  addEventListener('pagehide', e => { if (open && !e.persisted) open.end(); });
  window.claude = { async use(what) { return what === 'db' ? db : what === 'room' ? { join } : undefined; } };
})();
