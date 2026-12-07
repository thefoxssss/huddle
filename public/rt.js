// Tiny realtime client for Huddle (replaces socket.io): JSON over one WebSocket,
// request/response with acks, server-pushed events, auto-reconnect + keepalive.
(() => {
  window.io = function (opts) {
    const token = opts?.auth?.token || '';
    const handlers = {}; const pending = new Map();
    let ws = null, seq = 0, retry = 0, closedByUs = false, ping = 0;
    const fire = (ev, ...a) => (handlers[ev] || []).slice().forEach((f) => { try { f(...a); } catch (e) { console.error(e); } });
    const sock = {
      id: null, connected: false,
      on(ev, fn) { (handlers[ev] ||= []).push(fn); return sock; },
      emit(ev, data, cb) { if (typeof data === 'function') { cb = data; data = undefined; } return cb ? request(ev, data, 20000, (err, r) => cb(r)) : raw({ t: 'emit', ev, data }); },
      timeout(ms) { return { emit: (ev, data, cb) => request(ev, data, ms, cb) }; },
      disconnect() { closedByUs = true; try { ws?.close(); } catch {} },
    };
    function raw(msg) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg)); }
    function request(ev, data, ms, cb) {
      if (!sock.connected) return cb(new Error('offline'));
      const id = ++seq;
      const timer = setTimeout(() => { pending.delete(id); cb(new Error('timeout')); }, ms);
      pending.set(id, { cb, timer });
      raw({ t: 'req', id, ev, data });
    }
    function connect() {
      const url = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?token=${encodeURIComponent(token)}`;
      ws = new WebSocket(url);
      ws.onmessage = (e) => {
        if (e.data === 'pong') return;
        let m; try { m = JSON.parse(e.data); } catch { return; }
        if (m.t === 'hello') { sock.id = m.sid; sock.connected = true; retry = 0; fire('connect'); }
        else if (m.t === 'res') { const p = pending.get(m.id); if (p) { pending.delete(m.id); clearTimeout(p.timer); p.cb(null, m.data); } }
        else if (m.t === 'ev') fire(m.ev, m.data);
      };
      ws.onclose = (e) => {
        const was = sock.connected; sock.connected = false; clearInterval(ping);
        for (const [id, p] of pending) { clearTimeout(p.timer); p.cb(new Error('disconnected')); pending.delete(id); }
        if (e.code === 4001) { fire('connect_error', { message: 'unauthorized' }); return; }
        if (was) fire('disconnect');
        if (closedByUs) return;
        const wait = Math.min(10000, 800 * 2 ** retry++) + Math.random() * 500;
        setTimeout(connect, wait);
      };
      ping = setInterval(() => { if (ws.readyState === 1) ws.send('ping'); }, 25000);
    }
    connect();
    return sock;
  };
})();
