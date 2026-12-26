// Sambungan multiplayer: dipakai game lewat window.claude.use('room')
(() => {
  const hex = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, '0')).join('');
  const key = hex(16), rooms = new Map();
  let ws, id = null, up = false, wait = 500, ready; const first = new Promise(r => ready = r);
  const tx = o => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); };
  const person = (pid, p) => ({ peer: pid, by: null, isMe: pid === id, sameTab: pid === id, kind: 'viewer', guest: false, presence: p, updatedAt: Date.now() });

  function room(name) {
    let mine = {}, dirty = {}, timer = null, list = new Map(), snap = [], queued = false, gone = false;
    const L = new Set(), C = new Set(); let admit, refuse;
    const admitted = new Promise((a, b) => { admit = a; refuse = b; }); admitted.catch(() => {});
    const ping = () => { snap = [...(id ? [person(id, mine)] : []), ...list.values()]; if (queued) return; queued = true; setTimeout(() => { queued = false; L.forEach(f => f({ peers: snap, joined: [], left: [], updated: [] })); }, 0); };
    // hanya bagian yang berubah yang dikirim, sekitar 16 kali per detik
    const flush = () => { timer = null; if (!up || !Object.keys(dirty).length) return; tx({ t: 'p', r: name, p: dirty }); dirty = {}; };
    const api = {
      name, connected: () => up, peers: () => snap,
      async presence(o) { const n = { ...mine }; for (const k in o) { if (JSON.stringify(o[k]) === JSON.stringify(mine[k] ?? null)) continue; dirty[k] = o[k]; if (o[k] === null) delete n[k]; else n[k] = o[k]; } mine = n; ping(); if (!timer) timer = setTimeout(flush, 60); },
      onPeers(f) { L.add(f); ping(); return () => L.delete(f); },
      onConnection(f) { C.add(f); setTimeout(() => f(up), 0); return () => C.delete(f); },
      async leave() { gone = true; clearTimeout(timer); tx({ t: 'leave', r: name }); rooms.delete(name); L.clear(); C.clear(); },
    };
    rooms.set(name, {
      join() { tx({ t: 'join', r: name }); dirty = { ...mine }; },
      state(v) { C.forEach(f => f(v)); },
      got(m) {
        if (gone) return;
        if (m.t === 'full') { rooms.delete(name); return refuse({ code: 'limit_reached' }); }
        if (m.t === 'all') { list = new Map(m.l.map(([q, p]) => [q, person(q, p)])); admit(api); flush(); }
        else if (m.t === 'bye') list.delete(m.id);
        else if (m.t === 'p') { const p = { ...(list.get(m.id)?.presence || {}) }; for (const k in m.p) if (m.p[k] === null) delete p[k]; else p[k] = m.p[k]; list.set(m.id, person(m.id, p)); }
        ping();
      },
    });
    if (up) rooms.get(name).join();
    return { api, admitted };
  }

  const hub = room('hub').api;
  hub.join = name => { const r = room(name); return Promise.race([r.admitted, new Promise((_, no) => setTimeout(() => { no({ code: 'upstream_error' }); }, 10000))]).catch(e => { r.api.leave(); throw e; }); };

  function connect() {
    ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws'); const me = ws;
    ws.onopen = () => tx({ t: 'hi', k: key });
    ws.onmessage = e => {
      const m = JSON.parse(e.data);
      if (m.t === 'hi') { id = m.id; up = true; wait = 500; rooms.forEach(r => { r.join(); r.state(true); }); return ready(hub); }
      rooms.get(m.r)?.got(m);
    };
    ws.onclose = () => { if (me !== ws) return; if (up) { up = false; rooms.forEach(r => r.state(false)); } setTimeout(connect, wait); wait = Math.min(wait * 1.7, 5000); };
  }
  connect();
  window.claude = { use: n => n === 'room' ? first : Promise.resolve(null) };
})();
