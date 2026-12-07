/* Huddle client — text, DMs, voice/video/screen, files, GIF library. */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = (u) => (typeof u === 'string' && (u.startsWith('/f/') || u.startsWith('https://'))) ? esc(u) : '';
const desk = window.huddleDesktop || null;
const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };

const svg = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
const I = {
  mic: svg('<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 19v3"/>'),
  micOff: svg('<path d="M2 2l20 20M9 9v1a3 3 0 0 0 5.1 2.1M15 9.3V5a3 3 0 0 0-5.9-.7M5 10a7 7 0 0 0 11.2 5.6M19 10a7 7 0 0 1-.6 2.8M12 19v3"/>'),
  head: svg('<path d="M3 14v-2a9 9 0 0 1 18 0v2"/><rect x="2" y="14" width="5" height="7" rx="2"/><rect x="17" y="14" width="5" height="7" rx="2"/>'),
  headOff: svg('<path d="M2 2l20 20M3 14v-2a9 9 0 0 1 14.5-7.1M21 12v2"/><rect x="2" y="14" width="5" height="7" rx="2"/><path d="M17 17v2a2 2 0 0 0 2 2h1"/>'),
  cam: svg('<rect x="2" y="6" width="14" height="12" rx="2"/><path d="M16 10l6-3v10l-6-3z"/>'),
  camOff: svg('<path d="M2 2l20 20M16 16v0a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h2M10 6h4a2 2 0 0 1 2 2v3l6-4v10"/>'),
  screen: svg('<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4M9 10l3-3 3 3M12 7v6"/>'),
  phone: svg('<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>'),
  hang: svg('<path d="M3 15.5c5-4.7 13-4.7 18 0l-2.3 2.4-3.4-1.6v-2.6a12 12 0 0 0-6.6 0v2.6l-3.4 1.6z" fill="currentColor"/>'),
  gear: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  users: svg('<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>'),
  reply: svg('<path d="M9 17l-5-5 5-5"/><path d="M20 18v-2a4 4 0 0 0-4-4H4"/>'),
  edit: svg('<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'),
  trash: svg('<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>'),
  smile: svg('<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01"/>'),
  clip: svg('<path d="M21.4 11.1l-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/>'),
  send: svg('<path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/>'),
  invite: svg('<path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><path d="M20 8v6M23 11h-6"/>'),
  menu: svg('<path d="M3 12h18M3 6h18M3 18h18"/>'),
  vol: svg('<path d="M11 5L6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>'),
  expand: svg('<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  at: svg('<circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-3.9 7.9"/>'),
};

// ---------------- state ----------------
let token = LS.get('huddle_token', null);
let socket = null;
let S = null;
let CONFIG = { gifSearch: false, iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };
const prefs = Object.assign({ notifyAll: false, sounds: true, micId: '', spkId: '', camId: '', noise: true }, LS.get('huddle_prefs', {}));
const savePrefs = () => LS.set('huddle_prefs', prefs);

const api = (ev, data) => new Promise((res) => {
  if (!socket?.connected) return res({ error: 'Not connected yet — try again in a moment' });
  socket.timeout(15000).emit(ev, data, (err, r) => res(err ? { error: 'Server didn\'t answer' } : (r || {})));
});
const call = async (ev, data) => { const r = await api(ev, data); if (r.error) toast(r.error); return r; };

// ---------------- toasts & sounds ----------------
function toast(text, ms = 3500) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = text;
  $('#toasts').append(t); setTimeout(() => t.remove(), ms);
}
let actx = null;
function tone(freqs, dur = 0.12, gap = 0.02, vol = 0.08) {
  if (!prefs.sounds) return;
  try {
    actx ||= new (window.AudioContext || window.webkitAudioContext)();
    let t = actx.currentTime;
    for (const f of freqs) {
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(actx.destination); o.start(t); o.stop(t + dur + 0.02); t += dur + gap;
    }
  } catch {}
}
const sfx = { ping: () => tone([880, 1320], 0.09), join: () => tone([523, 784], 0.1), leave: () => tone([784, 523], 0.1), ring: () => tone([660, 880, 660, 880], 0.15, 0.05, 0.1) };

// ---------------- helpers ----------------
const user = (id) => S.users.get(id) || { id, displayName: 'Unknown', username: 'unknown', color: '#555' };
const initials = (n) => (String(n || '?').trim()[0] || '?').toUpperCase();
function av(u, opts = {}) {
  const img = safeUrl(u.avatar);
  const dot = opts.dot ? `<span class="dot ${u.online ? 'on' : ''}"></span>` : '';
  const c = /^#[0-9a-f]{6}$/i.test(u.color || '') ? u.color : '#5865f2';
  return `<div class="av ${opts.cls || ''}" data-speak="${u.id}" style="--c:${c}" ${opts.click ? `data-a="profile" data-uid="${u.id}"` : ''}>${img ? `<img src="${img}" alt="">` : esc(initials(u.displayName))}${dot}</div>`;
}
const timeOf = (d) => new Date(d).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
function stamp(d) {
  const x = new Date(d), now = new Date();
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (x.toDateString() === now.toDateString()) return `Today at ${timeOf(d)}`;
  if (x.toDateString() === y.toDateString()) return `Yesterday at ${timeOf(d)}`;
  return `${x.toLocaleDateString()} ${timeOf(d)}`;
}
const sizeStr = (b) => b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : b > 1024 ? `${Math.round(b / 1024)} KB` : `${b} B`;
const chan = (id) => { for (const g of S.guilds.values()) { const c = g.channels.find((c) => c.id === id); if (c) return c; } return S.dms.get(id) || null; };
const dmOther = (dm) => user(dm.members.find((m) => m !== S.me.id) ?? S.me.id);
const isUnread = (chId) => (S.lastMessage[chId] || 0) > (S.readState[chId] || 0);

function fmt(text) {
  const keep = [];
  const put = (h) => `\u0000${keep.push(h) - 1}\u0000`;
  let s = esc(text);
  s = s.replace(/```(?:[a-z0-9]+\n)?([\s\S]*?)```/gi, (_, c) => put(`<pre><code>${c.replace(/^\n/, '')}</code></pre>`));
  s = s.replace(/`([^`\n]+)`/g, (_, c) => put(`<code>${c}</code>`));
  s = s.replace(/https?:\/\/[^\s<]+[^\s<.,;:!?)'"]/g, (u) => put(`<a href="${u}" target="_blank" rel="noopener noreferrer">${u}</a>`));
  s = s.replace(/\|\|(.+?)\|\|/g, '<span class="spoil" data-a="spoil">$1</span>')
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<i>$2</i>')
    .replace(/(^|\s)_([^_\n]+)_(?=\s|$)/g, '$1<i>$2</i>').replace(/~~(.+?)~~/g, '<s>$1</s>');
  s = s.replace(/(^|[^\w])@([a-z0-9_.]{2,32})/gi, (m, pre, name) => {
    const u = [...S.users.values()].find((x) => x.username === name.toLowerCase());
    return u ? `${pre}<span class="men" data-a="profile" data-uid="${u.id}">@${esc(u.displayName)}</span>` : m;
  });
  if (/(^|\s)@everyone\b/.test(s)) s = s.replace(/(^|\s)@everyone\b/g, '$1<span class="men">@everyone</span>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => keep[i]);
}
const mentionsMe = (m) => m.authorId !== S.me.id && (new RegExp(`(^|[^\\w])@${S.me.username.replace(/\./g, '\\.')}\\b`, 'i').test(m.content) || /(^|\s)@everyone\b/.test(m.content) || m.replyTo?.authorId === S.me.id);
const onlyEmoji = (t) => t.length <= 24 && /^(\p{Extended_Pictographic}|\p{Emoji_Component}|\s|‍|️)+$/u.test(t) && /\p{Extended_Pictographic}/u.test(t);
const gifLink = (t) => /^https:\/\/\S+\.(gif|webp)(\?\S*)?$/i.test(t.trim()) || /^https:\/\/media\d*\.giphy\.com\/\S+$/i.test(t.trim());

// ---------------- auth ----------------
let authMode = 'login';
function showAuth() {
  $('#app').classList.add('hidden'); $('#auth').classList.remove('hidden');
  fetch('/api/config').then((r) => r.json()).then((c) => { CONFIG = { ...CONFIG, ...c }; setAuthMode(authMode); }).catch(() => {});
  setAuthMode(authMode);
}
function setAuthMode(m) {
  authMode = m;
  const reg = m === 'register';
  $('#authSub').textContent = reg ? 'Make an account — takes 10 seconds.' : 'Welcome back! Sign in to hang out.';
  $('#aNameWrap').classList.toggle('hidden', !reg);
  $('#aCodeWrap').classList.toggle('hidden', !(reg && CONFIG.signupCode));
  $('#aGo').textContent = reg ? 'Create account' : 'Sign in';
  $('#aPass').autocomplete = reg ? 'new-password' : 'current-password';
  $('#aSwitch').innerHTML = reg ? 'Already have an account? <button type="button">Sign in</button>' : 'New here? <button type="button">Create an account</button>';
  $('#aErr').textContent = '';
}
$('#aSwitch').addEventListener('click', (e) => { if (e.target.tagName === 'BUTTON') setAuthMode(authMode === 'login' ? 'register' : 'login'); });
$('#authForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('#aGo').disabled = true; $('#aErr').textContent = '';
  try {
    const body = { username: $('#aUser').value, password: $('#aPass').value, displayName: $('#aName').value, signupCode: $('#aCode').value };
    const r = await fetch(`/api/${authMode === 'register' ? 'register' : 'login'}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error || 'Could not sign in');
    token = j.token; LS.set('huddle_token', token);
    $('#auth').classList.add('hidden'); start();
  } catch (err) { $('#aErr').textContent = err.message === 'Failed to fetch' ? 'Can\'t reach the server. It may be waking up — try again in ~30 seconds.' : err.message; }
  $('#aGo').disabled = false;
});
function logout() {
  if (V.channelId) leaveVoice();
  token = null; LS.set('huddle_token', null);
  socket?.disconnect(); socket = null; S = null;
  showAuth();
}

// ---------------- connect ----------------
function start() {
  $('#app').classList.remove('hidden');
  $('#main').innerHTML = '<div class="stageEmpty"><div>Connecting…</div></div>';
  fetch('/api/config').then((r) => r.json()).then((c) => { CONFIG = { ...CONFIG, ...c }; }).catch(() => {});
  socket = io({ auth: { token }, transports: ['websocket', 'polling'] });
  socket.on('connect_error', (e) => { if (e.message === 'unauthorized') logout(); });
  socket.on('connect', async () => {
    const r = await api('init');
    if (r.error) return toast(r.error);
    const first = !S;
    const keepView = S?.view;
    S = {
      me: r.me, users: new Map(r.users.map((u) => [u.id, u])), guilds: new Map(r.guilds.map((g) => [g.id, g])),
      dms: new Map(r.dms.map((d) => [d.id, d])), voice: r.voice || {}, gifs: r.gifs || [], readState: r.readState || {}, lastMessage: r.lastMessage || {},
      mentions: LS.get('huddle_mentions', {}), msgs: {}, typing: {}, drafts: S?.drafts || {}, calls: {}, view: keepView || LS.get('huddle_view', { home: true }),
      showMembers: LS.get('huddle_members', true),
    };
    if (S.view.guildId && !S.guilds.has(S.view.guildId)) S.view = { home: true };
    if (S.view.channelId && !chan(S.view.channelId)) S.view.channelId = null;
    if (S.view.guildId && !S.view.channelId) S.view.channelId = firstText(S.guilds.get(S.view.guildId));
    renderAll();
    if (V.channelId && !first) rejoinVoice();
    const inv = new URLSearchParams(location.search).get('invite');
    if (inv && first) { history.replaceState(null, '', location.pathname); joinGuild(inv); }
    if (first && 'Notification' in window && Notification.permission === 'default') setTimeout(() => Notification.requestPermission().catch(() => {}), 2000);
  });
  socket.on('disconnect', () => toast('Connection lost — reconnecting…'));
  bindSocket();
}

function bindSocket() {
  socket.on('message', (m) => {
    if (!S) return;
    const list = S.msgs[m.channelId]?.list;
    if (list && !list.some((x) => x.id === m.id)) list.push(m);
    S.lastMessage[m.channelId] = Math.max(S.lastMessage[m.channelId] || 0, m.id);
    clearTyping(m.channelId, m.authorId);
    const viewing = S.view.channelId === m.channelId && document.hasFocus();
    if (m.authorId === S.me.id || viewing) markRead(m.channelId);
    const c = chan(m.channelId);
    if (m.authorId !== S.me.id && !viewing) {
      const isDm = c && c.kind === 'dm';
      if (isDm || mentionsMe(m)) { S.mentions[m.channelId] = (S.mentions[m.channelId] || 0) + 1; LS.set('huddle_mentions', S.mentions); }
      if (isDm || mentionsMe(m) || prefs.notifyAll) notify(m, c);
    }
    if (c?.kind === 'dm') { c.lastMessageId = m.id; }
    if (S.view.channelId === m.channelId) renderMsgs(); else { renderRail(); renderSide(); }
    updateTitle();
  });
  socket.on('message:update', (m) => {
    const list = S?.msgs[m.channelId]?.list; if (!list) return;
    const i = list.findIndex((x) => x.id === m.id); if (i >= 0) list[i] = m;
    for (const x of list) if (x.replyTo?.id === m.id) x.replyTo = { ...x.replyTo, content: m.content.slice(0, 200) };
    if (S.view.channelId === m.channelId) renderMsgs();
  });
  socket.on('message:delete', ({ id, channelId }) => {
    const st = S?.msgs[channelId]; if (!st) return;
    st.list = st.list.filter((x) => x.id !== id);
    if (S.view.channelId === channelId) renderMsgs();
  });
  socket.on('typing', ({ channelId, userId }) => {
    if (!S || userId === S.me.id) return;
    const t = (S.typing[channelId] ||= new Map());
    clearTimeout(t.get(userId)); t.set(userId, setTimeout(() => clearTyping(channelId, userId), 6000));
    if (S.view.channelId === channelId) renderTyping();
  });
  socket.on('guild:update', (g) => {
    if (!S) return;
    S.guilds.set(g.id, g);
    if (S.view.guildId === g.id && S.view.channelId && !g.channels.some((c) => c.id === S.view.channelId)) S.view.channelId = firstText(g);
    renderRail(); renderSide(); if (S.view.guildId === g.id) { renderMainHead(); renderMembers(); if (!$('#msgs') && !$('.stage')) renderMain(); }
  });
  socket.on('guild:remove', ({ guildId }) => {
    if (!S) return;
    S.guilds.delete(guildId);
    if (V.guildId === guildId) leaveVoice();
    if (S.view.guildId === guildId) go({ home: true });
    renderRail();
  });
  socket.on('dm:update', (d) => { if (!S) return; S.dms.set(d.id, d); renderSide(); });
  socket.on('user:update', (u) => {
    if (!S) return;
    S.users.set(u.id, u); if (u.id === S.me.id) S.me = { ...S.me, ...u };
    renderSide(); renderMembers(); if (S.view.channelId) renderMsgs(); renderMainHead();
  });
  socket.on('voice:update', ({ guildId, channels }) => {
    if (!S) return;
    S.voice[guildId] = channels; renderSide(); renderStage();
    const vc = chan(S.view.channelId); if (vc?.kind === 'voice' && vc.guildId === guildId && V.channelId !== vc.id) renderMain();
  });
  socket.on('gifs', (g) => { if (S) { S.gifs = g; if ($('#gifPop')) renderGifPop(); } });
  socket.on('call:update', ({ channelId, participants }) => {
    if (!S) return;
    S.calls[channelId] = participants;
    if (!participants.length || participants.every((p) => p === S.me.id)) stopRing(channelId);
    if (S.view.channelId === channelId) renderMain();
    renderSide();
  });
  socket.on('call:ring', ({ channelId, from }) => {
    if (!S || V.channelId === channelId) return;
    ringToast(channelId, from);
  });
  socket.on('voice:peer-joined', ({ socketId, userId }) => { if (V.channelId) { createPeer(socketId, userId); sfx.join(); setTimeout(pushState, 600); } });
  socket.on('voice:peer-left', ({ socketId }) => { closePeer(socketId); sfx.leave(); renderStage(); });
  socket.on('voice:peer-state', (st) => { const p = V.peers.get(st.socketId); if (p) p.state = st; renderStage(); });
  socket.on('voice:signal', onSignal);
}
const clearTyping = (ch, uid) => { const t = S?.typing[ch]; if (!t?.has(uid)) return; clearTimeout(t.get(uid)); t.delete(uid); if (S.view.channelId === ch) renderTyping(); };
const firstText = (g) => g?.channels.find((c) => c.kind === 'text')?.id || null;

function updateTitle() {
  const n = Object.values(S.mentions).reduce((a, b) => a + b, 0);
  document.title = n ? `(${n}) Huddle` : 'Huddle';
  desk?.setBadge?.(n);
}
function notify(m, c) {
  sfx.ping();
  const u = user(m.authorId);
  const where = c?.kind === 'dm' ? u.displayName : `${u.displayName} in #${c?.name || 'channel'}`;
  const body = m.content || (m.attachments.length ? '📎 Sent an attachment' : '');
  desk?.flash?.();
  if ('Notification' in window && Notification.permission === 'granted' && (!document.hasFocus() || document.hidden)) {
    try {
      const n = new Notification(where, { body: body.slice(0, 140), silent: true, icon: safeUrl(u.avatar) || '/icon.svg' });
      n.onclick = () => { window.focus(); const g = c?.guildId; go(g ? { guildId: g, channelId: c.id } : { home: true, channelId: c.id }); };
    } catch {}
  }
}
function markRead(chId) {
  const last = S.lastMessage[chId] || 0;
  if (S.mentions[chId]) { delete S.mentions[chId]; LS.set('huddle_mentions', S.mentions); updateTitle(); }
  if ((S.readState[chId] || 0) >= last) return;
  S.readState[chId] = last;
  api('read', { channelId: chId, messageId: last });
}
window.addEventListener('focus', () => { if (S?.view.channelId) { markRead(S.view.channelId); renderRail(); renderSide(); } });

// ---------------- navigation ----------------
function go(view) {
  saveDraft();
  S.view = view; S.editing = null; S.reply = null; S.unreadMark = null;
  if (view.guildId && !view.channelId) view.channelId = LS.get(`huddle_last_${view.guildId}`, null) || firstText(S.guilds.get(view.guildId));
  if (view.guildId && view.channelId && !S.guilds.get(view.guildId)?.channels.some((c) => c.id === view.channelId)) view.channelId = firstText(S.guilds.get(view.guildId));
  if (view.guildId && view.channelId && chan(view.channelId)?.kind === 'text') LS.set(`huddle_last_${view.guildId}`, view.channelId);
  LS.set('huddle_view', view);
  $('#app').classList.remove('sideOpen');
  renderAll();
}
function renderAll() { renderRail(); renderSide(); renderMain(); renderMembers(); updateTitle(); }

// ---------------- rail ----------------
function renderRail() {
  if (!S) return;
  const dmMentions = [...S.dms.keys()].reduce((a, id) => a + (S.mentions[id] || 0), 0);
  let h = `<button class="gIcon ${S.view.home ? 'on' : ''}" data-a="home" title="Home & DMs">
    <svg viewBox="0 0 40 40" width="30" height="30"><path d="M11 13h18a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-9l-6 5v-5h-3a3 3 0 0 1-3-3v-8a3 3 0 0 1 3-3z" fill="currentColor"/></svg>
    ${dmMentions ? `<span class="badge">${dmMentions}</span>` : ''}</button><div class="railSep"></div>`;
  for (const g of S.guilds.values()) {
    const unread = g.channels.some((c) => c.kind === 'text' && isUnread(c.id));
    const men = g.channels.reduce((a, c) => a + (S.mentions[c.id] || 0), 0);
    const icon = safeUrl(g.icon);
    h += `<button class="gIcon ${S.view.guildId === g.id ? 'on' : ''} ${unread ? 'unread' : ''}" data-a="guild" data-id="${g.id}" title="${esc(g.name)}">
      ${icon ? `<img src="${icon}" alt="">` : esc(g.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 3))}
      ${men ? `<span class="badge">${men}</span>` : ''}</button>`;
  }
  h += `<button class="gIcon add" data-a="newGuild" title="Create or join a server">+</button>`;
  $('#rail').innerHTML = h;
}

// ---------------- sidebar ----------------
function voiceUsers(guildId, chId) { return (S.voice[guildId]?.[chId] || []); }
function renderSide() {
  if (!S) return;
  let h = '';
  if (S.view.home) {
    h += `<div class="sideHead"><button class="title" data-a="home">Direct messages</button><button class="iconBtn" data-a="addFriend" title="Start a DM">${I.plus}</button></div><div class="chList">`;
    h += `<button class="ch ${!S.view.channelId ? 'on' : ''}" data-a="home"><span class="hash">${I.users.replace('<svg', '<svg width="18" height="18"')}</span><span class="nm">Friends</span></button>`;
    h += `<div class="chCat"><span>Messages</span><button data-a="addFriend" title="New DM">+</button></div>`;
    const dms = [...S.dms.values()].sort((a, b) => (b.lastMessageId || 0) - (a.lastMessageId || 0) || b.id - a.id);
    if (!dms.length) h += `<div style="padding:8px 10px;color:var(--ink3);font-size:14px">No DMs yet. Hit + and type a friend's username.</div>`;
    for (const d of dms) {
      const o = dmOther(d), men = S.mentions[d.id];
      const inCall = (S.calls[d.id] || []).length;
      h += `<button class="dmItem ${S.view.channelId === d.id ? 'on' : ''}" data-a="dm" data-id="${d.id}">${av(o, { dot: true, cls: '' })}<span class="nm" style="${isUnread(d.id) ? 'color:var(--ink)' : ''}">${esc(o.displayName)}</span>${inCall ? `<span style="color:var(--acc)">${I.phone.replace('<svg', '<svg width="16" height="16"')}</span>` : ''}${men ? `<span class="badge" style="border-color:var(--bg1)">${men}</span>` : ''}</button>`;
    }
    h += '</div>';
  } else {
    const g = S.guilds.get(S.view.guildId);
    if (!g) return;
    h += `<div class="sideHead"><button class="title" data-a="guildMenu" title="Server settings">${esc(g.name)} ▾</button><button class="iconBtn" data-a="invite" title="Invite friends">${I.invite}</button></div><div class="chList">`;
    h += `<div class="chCat"><span>Text channels</span><button data-a="newChannel" data-kind="text" title="Create text channel">+</button></div>`;
    for (const c of g.channels.filter((c) => c.kind === 'text')) {
      const men = S.mentions[c.id];
      h += `<button class="ch ${S.view.channelId === c.id ? 'on' : ''} ${isUnread(c.id) ? 'unread' : ''}" data-a="chan" data-id="${c.id}" data-ctx="chan"><span class="hash">#</span><span class="nm">${esc(c.name)}</span>${men ? `<span class="badge" style="border-color:var(--bg1)">${men}</span>` : ''}</button>`;
    }
    h += `<div class="chCat"><span>Voice channels</span><button data-a="newChannel" data-kind="voice" title="Create voice channel">+</button></div>`;
    for (const c of g.channels.filter((c) => c.kind === 'voice')) {
      const vu = voiceUsers(g.id, c.id);
      h += `<button class="ch ${S.view.channelId === c.id ? 'on' : ''}" data-a="voiceChan" data-id="${c.id}" data-ctx="chan"><span class="hash">${I.vol.replace('<svg', '<svg width="18" height="18"')}</span><span class="nm">${esc(c.name)}</span>${vu.length ? `<span style="font-size:12px;color:var(--ink3)">${vu.length}</span>` : ''}</button>`;
      if (vu.length) {
        h += '<div class="vUsers">';
        for (const v of vu) {
          const u = user(v.userId);
          h += `<div class="vUser" data-ctx="vuser" data-uid="${u.id}">${av(u)}<span>${esc(u.displayName)}</span><span class="ic">${v.screen ? '<span class="live">LIVE</span>' : ''}${v.video ? I.cam : ''}${v.deafened ? I.headOff : v.muted ? I.micOff : ''}</span></div>`;
        }
        h += '</div>';
      }
    }
    h += '</div>';
  }
  if (V.channelId) {
    const c = chan(V.channelId);
    const where = c?.kind === 'dm' ? `Call with ${esc(dmOther(c).displayName)}` : `${esc(c?.name || '')} / ${esc(S.guilds.get(V.guildId)?.name || '')}`;
    h += `<div class="voiceBar"><div class="st">● Voice connected</div><div class="sub"><button data-a="viewVoice" style="color:inherit">${where}</button></div>
      <div class="row"><button class="${V.cam ? 'lit' : ''}" data-a="toggleCam" title="Camera">${V.cam ? I.cam : I.camOff}</button>
      <button class="${V.screen ? 'lit' : ''}" data-a="toggleScreen" title="Share screen">${I.screen}</button>
      <button class="hang" data-a="leaveVoice" title="Disconnect">${I.hang}</button></div></div>`;
  }
  const me = S.users.get(S.me.id) || S.me;
  h += `<div class="meBar"><button class="who" data-a="settings">${av({ ...me, online: true }, { dot: true })}<div style="min-width:0"><div class="nm">${esc(me.displayName)}</div><div class="us">${esc(me.status || '@' + me.username)}</div></div></button>
    <button class="iconBtn ${V.muted ? 'on' : ''}" data-a="toggleMute" title="${V.muted ? 'Unmute' : 'Mute'}">${V.muted ? I.micOff : I.mic}</button>
    <button class="iconBtn ${V.deafened ? 'on' : ''}" data-a="toggleDeaf" title="${V.deafened ? 'Undeafen' : 'Deafen'}">${V.deafened ? I.headOff : I.head}</button>
    <button class="iconBtn" data-a="settings" title="Settings">${I.gear}</button></div>`;
  $('#side').innerHTML = h;
}

// ---------------- main ----------------
function saveDraft() { const t = $('#cText'); if (t && S?.view.channelId) S.drafts[S.view.channelId] = t.value; }
function renderMain() {
  if (!S) return;
  saveDraft();
  const focused = document.activeElement?.id === 'cText';
  const v = S.view, m = $('#main');
  const c = v.channelId ? chan(v.channelId) : null;
  if (v.home && !c) { m.innerHTML = homeHtml(); renderMembers(); return; }
  if (!c) { m.innerHTML = `<div class="mainHead"><button class="iconBtn mobileToggle" data-a="sideToggle">${I.menu}</button></div><div class="stageEmpty"><div><b>No channels yet</b><br>Make one with the + in the sidebar.</div></div>`; return; }
  let body = '';
  if (c.kind === 'voice') {
    body = V.channelId === c.id ? stageHtml(false) : `<div class="stageEmpty"><div><div style="font-size:44px">🔊</div><h2 style="margin:6px 0">${esc(c.name)}</h2><div>${voiceUsers(c.guildId, c.id).length ? `${voiceUsers(c.guildId, c.id).map((x) => esc(user(x.userId).displayName)).join(', ')} ${voiceUsers(c.guildId, c.id).length === 1 ? 'is' : 'are'} hanging out here.` : 'Nobody\'s here yet.'}</div><button class="btn" data-a="joinVoice" data-id="${c.id}">Join voice</button></div></div>`;
  } else {
    if (c.kind === 'dm') {
      const parts = S.calls[c.id] || [];
      if (V.channelId === c.id) body += stageHtml(true);
      else if (parts.length) body += `<div style="display:flex;align-items:center;gap:12px;padding:12px 16px;background:#3ddc9714;border-bottom:1px solid var(--line)"><span style="color:var(--acc)">${I.phone.replace('<svg', '<svg width="20" height="20"')}</span><b style="flex:1">${esc(user(parts[0]).displayName)} started a call</b><button class="btn" data-a="startCall" data-id="${c.id}">Join call</button></div>`;
    }
    body += `<div id="msgs"></div><div class="typing" id="typing"></div>
      <div class="composer" id="composer"><div class="cBox"><div id="cReply"></div><div class="cAtts hidden" id="cAtts"></div>
      <div class="cRow"><button class="iconBtn" data-a="attach" title="Upload files">${I.clip}</button>
      <textarea id="cText" rows="1" placeholder="Message ${c.kind === 'dm' ? '@' + esc(dmOther(c).displayName) : '#' + esc(c.name)}" maxlength="4000"></textarea>
      <button class="iconBtn" data-a="gifPop" title="GIFs"><span class="gifBtn">GIF</span></button>
      <button class="iconBtn" data-a="emojiPop" title="Emoji">${I.smile}</button>
      <button class="iconBtn" data-a="sendMsg" title="Send">${I.send}</button></div></div></div>`;
  }
  m.innerHTML = `<div class="mainHead" id="mainHead"></div><div class="mainBody">${body}</div>`;
  renderMainHead();
  if (c.kind !== 'voice') {
    const t = $('#cText'); t.value = S.drafts[c.id] || ''; autoGrow(t);
    if (focused || matchMedia('(min-width:641px)').matches) t.focus();
    if (S.unreadMark == null) S.unreadMark = S.readState[c.id] || 0;
    if (!S.msgs[c.id]) loadHistory(c.id); else renderMsgs(true);
    renderTyping(); renderComposerExtras();
    if (document.hasFocus()) markRead(c.id);
    renderRail();
  }
  if (V.channelId) attachStageMedia();
}
function renderMainHead() {
  const h = $('#mainHead'); if (!h || !S) return;
  const c = chan(S.view.channelId); if (!c) return;
  const tog = `<button class="iconBtn mobileToggle" data-a="sideToggle">${I.menu}</button>`;
  if (c.kind === 'dm') {
    const o = dmOther(c);
    h.innerHTML = `${tog}${av(o, { dot: true, click: true })}<span class="t">${esc(o.displayName)}</span><span class="topic">${esc(o.status || '@' + o.username)}</span>
      <button class="iconBtn" data-a="startCall" data-id="${c.id}" title="Voice call">${I.phone}</button><button class="iconBtn" data-a="startCall" data-video="1" data-id="${c.id}" title="Video call">${I.cam}</button>`;
  } else {
    h.innerHTML = `${tog}<span class="t">${c.kind === 'voice' ? '🔊' : '#'} ${esc(c.name)}</span><span class="topic" data-a="editTopic" data-id="${c.id}" title="Click to set a topic">${esc(c.topic || (c.kind === 'text' ? 'Click to add a topic' : ''))}</span>
      <button class="iconBtn ${S.showMembers ? 'lit' : ''}" data-a="toggleMembers" title="Members">${I.users}</button>`;
  }
}
function homeHtml() {
  const friends = [...S.users.values()].filter((u) => u.id !== S.me.id).sort((a, b) => (b.online - a.online) || a.displayName.localeCompare(b.displayName));
  return `<div class="mainHead"><button class="iconBtn mobileToggle" data-a="sideToggle">${I.menu}</button><span class="t">Home</span></div>
  <div class="homeMain"><h2>Hey ${esc(S.me.displayName)} 👋</h2><p class="lead">Make a server for your crew, or jump into one with an invite code.</p>
  <div class="cards"><button class="card" data-a="newGuild"><div class="ci">🏠</div><b>Create a server</b><span>Text + voice channels for your group</span></button>
  <button class="card" data-a="joinGuildModal"><div class="ci">🔗</div><b>Join with invite</b><span>Paste the code a friend sent you</span></button>
  <button class="card" data-a="addFriend"><div class="ci">💬</div><b>Message someone</b><span>Start a DM by username</span></button></div>
  <h4 style="color:var(--ink3);text-transform:uppercase;font-size:12px;letter-spacing:.05em">People you know — ${friends.filter((f) => f.online).length} online</h4>
  ${friends.length ? friends.map((u) => `<div class="friendRow">${av(u, { dot: true, click: true })}<div class="grow"><b>${esc(u.displayName)}</b><div style="color:var(--ink3);font-size:13px">${esc(u.status || '@' + u.username)}</div></div><button class="btn ghost" data-a="openDm" data-uid="${u.id}">Message</button></div>`).join('') : '<p style="color:var(--ink2)">Nobody yet — invite your friends to a server and they\'ll show up here.</p>'}
  </div>`;
}
function renderMembers() {
  const el = $('#members'); if (!S) return;
  const g = S.view.guildId && S.guilds.get(S.view.guildId);
  const show = g && S.showMembers && chan(S.view.channelId)?.kind === 'text';
  el.classList.toggle('hidden', !show);
  if (!show) return;
  const ms = g.members.map(user);
  const on = ms.filter((u) => u.online), off = ms.filter((u) => !u.online);
  const row = (u) => `<button class="mem ${u.online ? '' : 'off'}" data-a="profile" data-uid="${u.id}">${av(u, { dot: true })}<div style="min-width:0"><div class="nm">${esc(u.displayName)} ${u.id === g.ownerId ? '<span class="crown" title="Owner">👑</span>' : ''}</div>${u.status ? `<div class="ss">${esc(u.status)}</div>` : ''}</div></button>`;
  el.innerHTML = `<h4>Online — ${on.length}</h4>${on.map(row).join('')}${off.length ? `<h4>Offline — ${off.length}</h4>${off.map(row).join('')}` : ''}`;
}

// ---------------- messages ----------------
async function loadHistory(chId, older = false) {
  const st = (S.msgs[chId] ||= { list: [], hasMore: true, loading: false });
  if (st.loading || (older && !st.hasMore)) return;
  st.loading = true;
  const r = await api('history', { channelId: chId, before: older ? st.list[0]?.id : undefined });
  st.loading = false;
  if (r.error) return toast(r.error);
  const have = new Set(st.list.map((m) => m.id));
  const got = r.messages.filter((m) => !have.has(m.id));
  st.list = older ? [...got, ...st.list] : [...st.list, ...got].sort((a, b) => a.id - b.id);
  st.hasMore = r.hasMore;
  if (S.view.channelId === chId) renderMsgs(!older, older);
}
let stick = true;
function renderMsgs(toBottom = false, keepOffset = false) {
  const box = $('#msgs'); if (!box || !S) return;
  const chId = S.view.channelId, c = chan(chId), st = S.msgs[chId];
  if (!st) { box.innerHTML = '<div class="welcome"><p>Loading…</p></div>'; return; }
  const fromBottom = box.scrollHeight - box.scrollTop;
  const wasBottom = stick;
  let h = '';
  if (st.hasMore) h += `<button class="loadMore" data-a="loadOlder">Load older messages</button>`;
  else {
    if (c.kind === 'dm') { const o = dmOther(c); h += `<div class="welcome">${av(o).replace('class="av ', 'class="av big ')}<h2>${esc(o.displayName)}</h2><p>This is the start of your DMs with <b>@${esc(o.username)}</b>.</p></div>`; }
    else h += `<div class="welcome"><div class="big">#</div><h2>Welcome to #${esc(c.name)}!</h2><p>This is the very beginning of the channel. Say hi 👋</p></div>`;
  }
  let prev = null, divDone = false;
  const mark = S.unreadMark || 0;
  for (const m of st.list) {
    const d = new Date(m.createdAt);
    if (!prev || new Date(prev.createdAt).toDateString() !== d.toDateString()) h += `<div class="dayDiv">${d.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</div>`;
    if (!divDone && mark && m.id > mark && m.authorId !== S.me.id) { h += '<div class="unreadDiv">New</div>'; divDone = true; }
    const first = !prev || prev.authorId !== m.authorId || m.replyTo || (d - new Date(prev.createdAt)) > 7 * 60000 || new Date(prev.createdAt).toDateString() !== d.toDateString();
    h += msgHtml(m, first);
    prev = m;
  }
  box.innerHTML = h;
  if (keepOffset) box.scrollTop = box.scrollHeight - fromBottom;
  else if (toBottom || wasBottom) box.scrollTop = box.scrollHeight;
  box.onscroll = () => {
    stick = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
    if (box.scrollTop < 80 && st.hasMore && !st.loading) loadHistory(chId, true);
  };
  for (const img of $$('img, video', box)) img.addEventListener(img.tagName === 'IMG' ? 'load' : 'loadedmetadata', () => { if (stick) box.scrollTop = box.scrollHeight; }, { once: true });
  if (toBottom) stick = true;
}
function msgHtml(m, first) {
  const u = user(m.authorId), mine = m.authorId === S.me.id;
  const c = chan(m.channelId);
  const owner = c?.guildId && S.guilds.get(c.guildId)?.ownerId === S.me.id;
  let content = '';
  if (S.editing === m.id) {
    content = `<div class="editBox"><textarea id="editText" rows="2">${esc(m.content)}</textarea><div class="hint">Enter to save · Esc to <button data-a="cancelEdit">cancel</button></div></div>`;
  } else if (m.content && !(gifLink(m.content))) {
    content = `<div class="mc ${onlyEmoji(m.content) ? 'jumbo' : ''}">${fmt(m.content)}${m.editedAt ? ' <span class="ed">(edited)</span>' : ''}</div>`;
  }
  const atts = [...m.attachments];
  if (m.content && gifLink(m.content) && S.editing !== m.id) atts.unshift({ url: m.content.trim(), name: 'gif', mime: 'image/gif' });
  const attH = atts.length ? `<div class="atts">${atts.map(attHtml).join('')}</div>` : '';
  const reacts = Object.entries(m.reactions || {});
  const reH = reacts.length ? `<div class="reacts">${reacts.map(([e, us]) => `<button class="react ${us.includes(S.me.id) ? 'mine' : ''}" data-a="react" data-id="${m.id}" data-e="${esc(e)}" title="${esc(us.map((x) => user(x).displayName).join(', '))}">${esc(e)}<b>${us.length}</b></button>`).join('')}<button class="react" data-a="reactPick" data-id="${m.id}" title="Add reaction">${I.smile.replace('<svg', '<svg width="16" height="16"')}</button></div>` : '';
  const replyH = m.replyTo ? `<div class="reply" data-a="jump" data-id="${m.replyTo.id}">${m.replyTo.deleted ? '<span><i>Original message was deleted</i></span>' : `<b>@${esc(user(m.replyTo.authorId).displayName)}</b><span>${esc(m.replyTo.content || (m.replyTo.hasAttachment ? '📎 Attachment' : ''))}</span>`}</div>` : '';
  const acts = `<div class="mActs">${['👍', '😂', '❤️', '💀'].map((e) => `<button data-a="react" data-id="${m.id}" data-e="${e}" title="React ${e}">${e}</button>`).join('')}
    <button data-a="reactPick" data-id="${m.id}" title="More reactions">${I.smile}</button><button data-a="reply" data-id="${m.id}" title="Reply">${I.reply}</button>
    ${mine ? `<button data-a="edit" data-id="${m.id}" title="Edit">${I.edit}</button>` : ''}${mine || owner ? `<button data-a="delMsg" data-id="${m.id}" title="Delete">${I.trash}</button>` : ''}</div>`;
  const head = first ? `${replyH}<div class="mh"><span class="n" style="color:${/^#[0-9a-f]{6}$/i.test(u.color) ? u.color : 'inherit'}" data-a="profile" data-uid="${u.id}">${esc(u.displayName)}</span><span class="tm">${stamp(m.createdAt)}</span></div>` : '';
  return `<div class="msg ${first ? 'first' : ''} ${mentionsMe(m) ? 'mention' : ''}" id="m${m.id}">${first ? av(u, { click: true }) : `<div class="gut">${timeOf(m.createdAt)}</div>`}<div>${head}${content}${attH}${reH}</div>${acts}</div>`;
}
function attHtml(a) {
  const url = safeUrl(a.url); if (!url) return '';
  const mime = a.mime || '';
  if (mime.startsWith('image/') && mime !== 'image/svg+xml') {
    const saved = S.gifs.some((g) => g.url === a.url);
    return `<div class="att"><img src="${url}" alt="${esc(a.name)}" loading="lazy" data-a="lightbox" data-src="${url}"><button class="save ${saved ? 'saved' : ''}" data-a="saveGif" data-url="${url}" title="${saved ? 'Saved to your GIFs' : 'Save to your GIF library'}">${saved ? '★ Saved' : '☆ Save'}</button></div>`;
  }
  if (mime.startsWith('video/')) return `<div class="att"><video src="${url}" controls preload="metadata"></video></div>`;
  if (mime.startsWith('audio/')) return `<div class="att"><audio src="${url}" controls preload="none"></audio></div>`;
  return `<a class="fileCard" href="${url}" target="_blank" rel="noopener" download><span class="fi">📄</span><div style="min-width:0"><div class="fn">${esc(a.name)}</div><div class="fs">${sizeStr(a.size || 0)}</div></div></a>`;
}
function renderTyping() {
  const el = $('#typing'); if (!el || !S) return;
  const t = [...(S.typing[S.view.channelId]?.keys() || [])].map((id) => user(id).displayName);
  el.innerHTML = t.length ? `<i></i><i></i><i></i><span><b>${esc(t.slice(0, 3).join(', '))}</b> ${t.length > 1 ? 'are' : 'is'} typing…</span>` : '';
}

// ---------------- composer ----------------
let pending = []; // uploads waiting to be sent
let lastTyping = 0;
function autoGrow(t) { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, innerHeight * 0.4) + 'px'; }
function renderComposerExtras() {
  const r = $('#cReply'), a = $('#cAtts'); if (!r) return;
  if (S.reply) { const m = S.msgs[S.view.channelId]?.list.find((x) => x.id === S.reply); r.innerHTML = m ? `<div class="cReply"><span>Replying to <b>${esc(user(m.authorId).displayName)}</b></span><button data-a="cancelReply" title="Cancel reply">✕</button></div>` : ''; }
  else r.innerHTML = '';
  a.classList.toggle('hidden', !pending.length);
  a.innerHTML = pending.map((p) => `<div class="cAtt">${p.preview ? `<img src="${p.preview}" alt="">` : '<div style="height:80px;display:grid;place-items:center;font-size:30px">📄</div>'}
    ${p.done ? '' : `<div class="prog">${p.error ? 'Failed' : Math.round(p.progress * 100) + '%'}</div>`}<div class="fn">${esc(p.name)}</div><button class="rm" data-a="rmAtt" data-id="${p.tmp}" title="Remove">✕</button></div>`).join('');
}
function uploadFile(file, onProgress) {
  return new Promise((resolve, reject) => {
    const fd = new FormData(); fd.append('file', file);
    const x = new XMLHttpRequest(); x.open('POST', '/api/upload'); x.setRequestHeader('Authorization', 'Bearer ' + token);
    x.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
    x.onload = () => { let j = {}; try { j = JSON.parse(x.responseText); } catch {} x.status === 200 ? resolve(j) : reject(new Error(j.error || 'Upload failed')); };
    x.onerror = () => reject(new Error('Upload failed'));
    x.send(fd);
  });
}
function addFiles(files) {
  for (const f of files) {
    if (CONFIG.maxFileMb && f.size > CONFIG.maxFileMb * 1048576) { toast(`${f.name} is over ${CONFIG.maxFileMb} MB`); continue; }
    if (pending.length >= 10) { toast('10 files max per message'); break; }
    const p = { tmp: Math.random().toString(36).slice(2), name: f.name || 'pasted.png', mime: f.type, size: f.size, progress: 0, done: false, preview: f.type.startsWith('image/') ? URL.createObjectURL(f) : '' };
    pending.push(p);
    uploadFile(f, (pr) => { p.progress = pr; renderComposerExtras(); })
      .then((r) => { p.done = true; p.url = r.url; p.mime = r.mime; renderComposerExtras(); })
      .catch((e) => { p.error = true; toast(e.message); renderComposerExtras(); });
  }
  renderComposerExtras();
}
async function sendMsg() {
  const t = $('#cText'); if (!t) return;
  const content = t.value.trim();
  if (pending.some((p) => !p.done && !p.error)) return toast('Hang on, still uploading…');
  const atts = pending.filter((p) => p.done).map((p) => ({ url: p.url, name: p.name, mime: p.mime, size: p.size }));
  if (!content && !atts.length) return;
  if (content === '/shrug') t.value = '¯\\_(ツ)_/¯';
  const body = { channelId: S.view.channelId, content: content === '/shrug' ? '¯\\_(ツ)_/¯' : content, replyTo: S.reply, attachments: atts };
  t.value = ''; autoGrow(t); S.drafts[S.view.channelId] = '';
  const keep = pending; pending = []; S.reply = null; renderComposerExtras();
  const r = await call('send', body);
  if (r.error) { t.value = content; pending = keep; renderComposerExtras(); }
  else { stick = true; keep.forEach((p) => p.preview && URL.revokeObjectURL(p.preview)); }
}
async function sendGif(url) {
  closePops();
  const r = await call('send', { channelId: S.view.channelId, content: '', replyTo: S.reply, attachments: [{ url, name: 'gif.gif', mime: 'image/gif', size: 0 }] });
  if (!r.error) { S.reply = null; renderComposerExtras(); stick = true; }
}

document.addEventListener('input', (e) => {
  if (e.target.id === 'cText') {
    autoGrow(e.target);
    if (Date.now() - lastTyping > 3000 && e.target.value) { lastTyping = Date.now(); socket?.emit('typing', { channelId: S.view.channelId }); }
  }
});
document.addEventListener('keydown', (e) => {
  if (e.target.id === 'cText') {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); sendMsg(); }
    else if (e.key === 'Escape') { S.reply = null; renderComposerExtras(); closePops(); }
    else if (e.key === 'ArrowUp' && !e.target.value) {
      const mine = [...(S.msgs[S.view.channelId]?.list || [])].reverse().find((m) => m.authorId === S.me.id);
      if (mine) { e.preventDefault(); startEdit(mine.id); }
    }
  } else if (e.target.id === 'editText') {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); saveEdit(); }
    else if (e.key === 'Escape') { S.editing = null; renderMsgs(); $('#cText')?.focus(); }
  } else if (e.key === 'Escape') { closePops(); closeModal(); $('#lightbox')?.remove(); $('.ctx')?.remove(); $('.profileCard')?.remove(); }
});
document.addEventListener('paste', (e) => {
  if (!$('#cText') || e.target.id === 'editText') return;
  const files = [...(e.clipboardData?.files || [])];
  if (files.length) { e.preventDefault(); addFiles(files); }
});
let dragDepth = 0;
document.addEventListener('dragenter', (e) => { if (!$('#composer') || !e.dataTransfer?.types.includes('Files')) return; dragDepth++; if (!$('.dropHint')) { const d = document.createElement('div'); d.className = 'dropHint'; d.textContent = 'Drop to upload'; $('.mainBody')?.append(d); $('.mainBody').style.position = 'relative'; } });
document.addEventListener('dragleave', () => { if (--dragDepth <= 0) { dragDepth = 0; $('.dropHint')?.remove(); } });
document.addEventListener('dragover', (e) => { if ($('#composer')) e.preventDefault(); });
document.addEventListener('drop', (e) => { dragDepth = 0; $('.dropHint')?.remove(); if (!$('#composer')) return; e.preventDefault(); addFiles([...(e.dataTransfer?.files || [])]); });

function startEdit(id) { S.editing = id; renderMsgs(); const t = $('#editText'); if (t) { t.focus(); t.setSelectionRange(t.value.length, t.value.length); autoGrow(t); } }
async function saveEdit() {
  const t = $('#editText'); const id = S.editing; if (!t) return;
  const m = S.msgs[S.view.channelId]?.list.find((x) => x.id === id);
  S.editing = null;
  if (m && t.value.trim() !== m.content) { if (!t.value.trim() && !m.attachments.length) { await call('delete', { messageId: id }); } else await call('edit', { messageId: id, content: t.value }); }
  renderMsgs(); $('#cText')?.focus();
}

// ---------------- pickers ----------------
const EMOJI = {
  Smileys: '😀 😃 😄 😁 😆 😅 🤣 😂 🙂 😉 😊 😇 🥰 😍 🤩 😘 😋 😛 😜 🤪 😝 🤑 🤗 🤭 🤫 🤔 🤐 🤨 😐 😑 😶 😏 😒 🙄 😬 😮‍💨 🤥 😌 😔 😪 🤤 😴 😷 🤒 🤕 🤢 🤮 🥵 🥶 🥴 😵 🤯 🤠 🥳 😎 🤓 🧐 😕 😟 🙁 😮 😯 😲 😳 🥺 🥹 😦 😧 😨 😰 😥 😢 😭 😱 😖 😣 😞 😓 😩 😫 🥱 😤 😡 😠 🤬 😈 👿 💀 ☠️ 💩 🤡 👹 👻 👽 🤖 😺 😹 😻 🙈 🙉 🙊',
  Gestures: '👍 👎 👊 ✊ 🤛 🤜 👏 🙌 👐 🤲 🤝 🙏 ✌️ 🤞 🤟 🤘 👌 🤌 🤏 👈 👉 👆 👇 ☝️ ✋ 🤚 🖐️ 🖖 👋 🤙 💪 🦾 🖕 ✍️ 🫡 🫶 👀 🧠 🗣️',
  Hearts: '❤️ 🧡 💛 💚 💙 💜 🖤 🤍 🤎 💔 ❣️ 💕 💞 💓 💗 💖 💘 💝 🔥 ✨ ⭐ 🌟 💯 💢 💥 💫 💦 💨 🎉 🎊',
  Things: '🎮 🕹️ 🎧 🎤 🎵 🎶 📸 💻 🖥️ ⌨️ 🖱️ 📱 🔋 💡 🔧 🔨 🛠️ ⚙️ 🧪 🔬 🚀 🛸 ⚽ 🏀 🏈 ⚾ 🎾 🛹 🏆 🥇 🎯 🎲 ♟️ 🍕 🍔 🍟 🌮 🍜 🍣 🍩 🍪 🎂 🍿 ☕ 🧋 🥤 🍺',
  Animals: '🐶 🐱 🐭 🐹 🐰 🦊 🐻 🐼 🐨 🐯 🦁 🐮 🐷 🐸 🐵 🐔 🐧 🐦 🦆 🦅 🦉 🐺 🐗 🐴 🦄 🐝 🐛 🦋 🐌 🐞 🐢 🐍 🦖 🐙 🦑 🦀 🐬 🐳 🦈 🐊',
  Symbols: '✅ ❌ ⚠️ ❓ ❗ 💤 🆗 🆒 🆕 🔴 🟠 🟡 🟢 🔵 🟣 ⚫ ⚪ ➡️ ⬅️ ⬆️ ⬇️ 🔁 ♻️ 💲 ©️ ®️ ™️',
};
function closePops() { $$('.pop').forEach((p) => p.remove()); }
function openEmojiPop(target) {
  closePops();
  const comp = $('#composer'); if (!comp) return;
  const p = document.createElement('div'); p.className = 'pop small'; p.id = 'emojiPop'; p.dataset.target = target;
  p.innerHTML = `<div class="emojiGrid">${Object.entries(EMOJI).map(([k, v]) => `<h5>${k}</h5>${v.split(' ').map((e) => `<button data-a="pickEmoji" data-e="${e}">${e}</button>`).join('')}`).join('')}</div>`;
  comp.append(p);
}
let gifTab = 'saved', gifResults = [], gifQuery = '';
function openGifPop() { closePops(); const comp = $('#composer'); if (!comp) return; const p = document.createElement('div'); p.className = 'pop'; p.id = 'gifPop'; comp.append(p); renderGifPop(); if (gifTab === 'search' && !gifResults.length) searchGifs(''); }
function renderGifPop() {
  const p = $('#gifPop'); if (!p) return;
  const tabs = `<div class="seg"><button class="${gifTab === 'saved' ? 'on' : ''}" data-a="gifTab" data-t="saved">★ Saved</button>${CONFIG.gifSearch ? `<button class="${gifTab === 'search' ? 'on' : ''}" data-a="gifTab" data-t="search">Search</button>` : ''}</div>`;
  let head = `<div class="popHead">${tabs}`;
  head += gifTab === 'search' ? `<input class="input" id="gifQ" placeholder="Search GIFs" value="${esc(gifQuery)}">` : `<span style="flex:1"></span><button class="btn ghost" style="min-height:36px;padding:6px 12px" data-a="uploadGif">+ Add GIF</button>`;
  head += '</div>';
  let grid = '';
  if (gifTab === 'saved') {
    grid = S.gifs.length ? S.gifs.map((g) => `<div class="g" data-a="sendGif" data-url="${safeUrl(g.url)}"><img src="${safeUrl(g.url)}" loading="lazy" alt=""><button class="rm" data-a="rmGif" data-id="${g.id}" title="Remove from library">✕</button></div>`).join('')
      : `<div class="gifEmpty"><div style="font-size:34px">🗂️</div><b>Your GIF library is empty</b><br>Hover any GIF or image in chat and hit <b>☆ Save</b>, or upload your own with <b>+ Add GIF</b>.${CONFIG.gifSearch ? '' : ''}</div>`;
  } else {
    grid = gifResults.length ? gifResults.map((g) => { const saved = S.gifs.some((x) => x.url === g.url); return `<div class="g" data-a="sendGif" data-url="${safeUrl(g.url)}"><img src="${safeUrl(g.preview)}" loading="lazy" alt=""><button class="rm" style="opacity:1;color:${saved ? 'var(--acc)' : '#fff'}" data-a="saveGif" data-url="${safeUrl(g.url)}" title="Save to library">${saved ? '★' : '☆'}</button></div>`; }).join('') : '<div class="gifEmpty">Nothing found.</div>';
  }
  p.innerHTML = head + `<div class="gifGrid">${grid}</div>`;
  const q = $('#gifQ');
  if (q) { q.oninput = () => { gifQuery = q.value; clearTimeout(q._t); q._t = setTimeout(() => searchGifs(gifQuery), 350); }; q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
}
async function searchGifs(qs) {
  try { const r = await fetch(`/api/gifs/search?q=${encodeURIComponent(qs)}`, { headers: { Authorization: 'Bearer ' + token } }); gifResults = (await r.json()).results || []; } catch { gifResults = []; }
  renderGifPop();
}
function pickFiles(accept, multiple, cb) { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.multiple = multiple; i.onchange = () => cb([...i.files]); i.click(); }

// ---------------- modals ----------------
function modal(html, cls = '') { closeModal(); const w = document.createElement('div'); w.className = 'modalWrap'; w.innerHTML = `<div class="modal ${cls}">${html}</div>`; w.addEventListener('mousedown', (e) => { if (e.target === w) closeModal(); }); document.body.append(w); const f = $('input,textarea', w); f?.focus(); return w; }
function closeModal() { $$('.modalWrap').forEach((m) => { m._onClose?.(); m.remove(); }); }
function guildModal(tab = 'create') {
  const w = modal(`<div class="seg"><button class="${tab === 'create' ? 'on' : ''}" data-a="gTab" data-t="create">Create</button><button class="${tab === 'join' ? 'on' : ''}" data-a="gTab" data-t="join">Join</button></div>
    ${tab === 'create' ? `<h3>Create your server</h3><p class="sub">Your own place to hang with friends. You can change this later.</p>
    <form id="gForm"><label class="field"><span>Server name</span><input class="input" id="gName" maxlength="50" value="${esc(S.me.displayName)}'s server"></label><div class="acts"><button type="button" class="btn ghost" data-a="closeModal">Cancel</button><button class="btn">Create</button></div></form>`
    : `<h3>Join a server</h3><p class="sub">Paste the invite code or link a friend sent you.</p>
    <form id="gForm"><label class="field"><span>Invite code</span><input class="input" id="gCode" placeholder="e.g. a8Kx2pQ" maxlength="200"></label><div class="acts"><button type="button" class="btn ghost" data-a="closeModal">Cancel</button><button class="btn">Join</button></div></form>`}`);
  $('#gForm', w).onsubmit = async (e) => {
    e.preventDefault();
    if (tab === 'create') { const r = await call('guild:create', { name: $('#gName').value }); if (r.guild) { closeModal(); S.guilds.set(r.guild.id, r.guild); go({ guildId: r.guild.id }); inviteModal(); } }
    else joinGuild($('#gCode').value);
  };
}
async function joinGuild(code) {
  const c = String(code || '').trim().replace(/^.*[?&]invite=/, '');
  if (!c) return;
  const r = await call('guild:join', { code: c });
  if (r.guild) { closeModal(); S.guilds.set(r.guild.id, r.guild); go({ guildId: r.guild.id }); toast(`Joined ${r.guild.name}!`); }
}
function inviteModal() {
  const g = S.guilds.get(S.view.guildId); if (!g) return;
  const link = `${location.origin}/?invite=${g.inviteCode}`;
  modal(`<h3>Invite friends to ${esc(g.name)}</h3><p class="sub">Send them this link. It has the app download and the code to join.</p>
    <label class="field"><span>Invite link</span><div class="copyRow"><input class="input" readonly value="${esc(link)}" id="invLink"><button class="btn" data-a="copy" data-src="invLink">Copy</button></div></label>
    <label class="field"><span>Or just the code</span><div class="copyRow"><input class="input" readonly value="${esc(g.inviteCode)}" id="invCode"><button class="btn ghost" data-a="copy" data-src="invCode">Copy</button></div></label>
    <div class="acts"><button class="btn ghost" data-a="closeModal">Done</button></div>`);
}
function guildSettings() {
  const g = S.guilds.get(S.view.guildId); if (!g) return;
  const own = g.ownerId === S.me.id;
  const w = modal(`<h3>${esc(g.name)}</h3><p class="sub">${own ? 'You own this server.' : `Owned by ${esc(user(g.ownerId).displayName)}.`}</p>
    ${own ? `<div class="avEdit"><button class="gIcon" style="width:72px;height:72px" data-a="gIconUp" title="Change icon">${safeUrl(g.icon) ? `<img src="${safeUrl(g.icon)}" alt="">` : esc(g.name.slice(0, 2))}</button><div><button class="btn ghost" data-a="gIconUp">Upload icon</button>${g.icon ? ' <button class="btn ghost" data-a="gIconRm">Remove</button>' : ''}</div></div>
    <form id="gsForm"><label class="field"><span>Server name</span><div class="copyRow"><input class="input" id="gsName" maxlength="50" value="${esc(g.name)}"><button class="btn">Save</button></div></label></form>` : ''}
    <label class="field"><span>Invite code</span><div class="copyRow"><input class="input" readonly id="gsCode" value="${esc(g.inviteCode)}"><button class="btn ghost" data-a="copy" data-src="gsCode">Copy</button>${own ? '<button class="btn ghost" data-a="newInvite" title="Old code stops working">New code</button>' : ''}</div></label>
    <hr class="s"><div class="acts" style="justify-content:space-between"><button class="btn danger" data-a="leaveGuild">${own ? 'Delete server' : 'Leave server'}</button><button class="btn ghost" data-a="closeModal">Close</button></div>`);
  const f = $('#gsForm', w); if (f) f.onsubmit = async (e) => { e.preventDefault(); await call('guild:update', { guildId: g.id, name: $('#gsName').value }); toast('Saved'); };
}
function confirmModal(title, text, okLabel, fn) {
  const w = modal(`<h3>${esc(title)}</h3><p class="sub">${esc(text)}</p><div class="acts"><button class="btn ghost" data-a="closeModal">Cancel</button><button class="btn danger" id="okBtn">${esc(okLabel)}</button></div>`);
  $('#okBtn', w).onclick = async () => { closeModal(); await fn(); };
}
function promptModal(title, label, value, fn, extra = '') {
  const w = modal(`<h3>${esc(title)}</h3>${extra}<form id="pForm"><label class="field"><span>${esc(label)}</span><input class="input" id="pVal" maxlength="200" value="${esc(value)}"></label><div class="acts"><button type="button" class="btn ghost" data-a="closeModal">Cancel</button><button class="btn">Save</button></div></form>`);
  $('#pForm', w).onsubmit = async (e) => { e.preventDefault(); const r = await fn($('#pVal').value, w); if (r !== false) closeModal(); };
  return w;
}
function newChannelModal(kind) {
  const w = modal(`<h3>Create channel</h3><p class="sub">in ${esc(S.guilds.get(S.view.guildId)?.name)}</p><form id="ncForm">
    <label class="radio"><input type="radio" name="k" value="text" ${kind !== 'voice' ? 'checked' : ''}><div><b># Text</b><span>Messages, images, GIFs, files</span></div></label>
    <label class="radio"><input type="radio" name="k" value="voice" ${kind === 'voice' ? 'checked' : ''}><div><b>🔊 Voice</b><span>Talk, video, and screen share</span></div></label>
    <label class="field" style="margin-top:12px"><span>Channel name</span><input class="input" id="ncName" maxlength="40" placeholder="new-channel"></label>
    <div class="acts"><button type="button" class="btn ghost" data-a="closeModal">Cancel</button><button class="btn">Create</button></div></form>`);
  $('#ncName', w).focus();
  $('#ncForm', w).onsubmit = async (e) => { e.preventDefault(); const r = await call('channel:create', { guildId: S.view.guildId, name: $('#ncName').value, kind: $('input[name=k]:checked', w).value }); if (!r.error) closeModal(); };
}
function addFriendModal() {
  promptModal('Message someone', 'Their username', '', async (v) => {
    const r = await call('user:find', { username: v }); if (r.error) return false;
    S.users.set(r.user.id, r.user); await openDm(r.user.id);
  }, '<p class="sub">Type the username they signed up with.</p>');
}
async function openDm(uid) {
  const r = await call('dm:open', { userId: uid });
  if (r.dm) { S.dms.set(r.dm.id, r.dm); closeModal(); $('.profileCard')?.remove(); go({ home: true, channelId: r.dm.id }); }
}

// settings
let settingsTab = 'account';
async function settingsModal(tab = settingsTab) {
  settingsTab = tab;
  stopMicTest();
  const me = S.users.get(S.me.id) || S.me;
  let body = '';
  if (tab === 'account') {
    body = `<div class="avEdit">${av(me)}<div><button class="btn ghost" data-a="avatarUp">Upload picture</button>${me.avatar ? ' <button class="btn ghost" data-a="avatarRm">Remove</button>' : ''}</div></div>
      <form id="pfForm"><label class="field"><span>Display name</span><input class="input" id="pfName" maxlength="32" value="${esc(me.displayName)}"></label>
      <label class="field"><span>Status</span><input class="input" id="pfStatus" maxlength="80" value="${esc(me.status || '')}" placeholder="Playing something? Busy?"></label>
      <label class="field"><span>Name color</span><div class="swatches">${['#5865f2', '#eb459e', '#3ddc97', '#fee75c', '#ff5468', '#faa61a', '#00b0f4', '#9b59b6', '#e67e22', '#e8eaf0'].map((c) => `<button type="button" class="sw ${me.color === c ? 'on' : ''}" style="background:${c}" data-a="pickColor" data-c="${c}" title="${c}"></button>`).join('')}</div></label>
      <button class="btn">Save profile</button></form><hr class="s">
      <form id="pwForm"><label class="field"><span>Current password</span><input class="input" type="password" id="pwOld" autocomplete="current-password"></label>
      <label class="field"><span>New password</span><input class="input" type="password" id="pwNew" autocomplete="new-password"></label><button class="btn ghost">Change password</button></form>
      <hr class="s"><p style="color:var(--ink2);font-size:14px;margin:0 0 10px">Signed in as <b>@${esc(me.username)}</b></p><button class="btn danger" data-a="logout">Log out</button>`;
  } else if (tab === 'voice') {
    let devs = [];
    try { devs = await navigator.mediaDevices.enumerateDevices(); } catch {}
    const opts = (kind, sel) => `<option value="">Default</option>` + devs.filter((d) => d.kind === kind).map((d, i) => `<option value="${esc(d.deviceId)}" ${d.deviceId === sel ? 'selected' : ''}>${esc(d.label || `${kind} ${i + 1}`)}</option>`).join('');
    body = `<label class="field"><span>Microphone</span><select class="input" id="sMic">${opts('audioinput', prefs.micId)}</select></label>
      <label class="field"><span>Speakers / headphones</span><select class="input" id="sSpk">${opts('audiooutput', prefs.spkId)}</select></label>
      <label class="field"><span>Camera</span><select class="input" id="sCam">${opts('videoinput', prefs.camId)}</select></label>
      <label class="check"><input type="checkbox" id="sNoise" ${prefs.noise ? 'checked' : ''}> Noise suppression & echo cancellation</label>
      <hr class="s"><button class="btn ghost" data-a="micTest">Test my mic</button><div class="meter"><i id="micLvl"></i></div>
      <p style="color:var(--ink3);font-size:13px">${devs.some((d) => d.label) ? '' : 'Device names show up after you allow mic access once.'}</p>`;
  } else if (tab === 'notif') {
    body = `<label class="check"><input type="checkbox" id="sAll" ${prefs.notifyAll ? 'checked' : ''}> Notify me for every message (not just DMs and @mentions)</label>
      <label class="check"><input type="checkbox" id="sSounds" ${prefs.sounds ? 'checked' : ''}> Play sounds</label>
      <hr class="s"><button class="btn ghost" data-a="testNotif">Send a test notification</button>`;
  } else if (tab === 'app') {
    body = desk ? `<p>You're on the Huddle desktop app ${esc(desk.version || '')}.</p><p style="color:var(--ink2)">Server: <b>${esc(location.host)}</b></p><button class="btn ghost" data-a="changeServer">Change server</button>`
      : `<p>You're using Huddle in the browser.</p><p style="color:var(--ink2)">Install Huddle as an app: in Chrome or Edge, click the install icon at the right end of the address bar. You get its own window, a taskbar icon and notifications.</p><a class="btn" href="/" target="_blank" rel="noopener">Install options</a>`;
  }
  const w = modal(`<div class="settingsGrid"><div class="settingsNav">${[['account', 'My account'], ['voice', 'Voice & video'], ['notif', 'Notifications'], ['app', 'App']].map(([k, l]) => `<button class="${tab === k ? 'on' : ''}" data-a="setTab" data-t="${k}">${l}</button>`).join('')}</div><div>${body}</div></div>
    <div class="acts"><button class="btn ghost" data-a="closeModal">Close</button></div>`, 'wide');
  w._onClose = stopMicTest;
  if (tab === 'account') {
    $('#pfForm', w).onsubmit = async (e) => { e.preventDefault(); const r = await call('profile:update', { displayName: $('#pfName').value, status: $('#pfStatus').value }); if (r.user) toast('Profile saved'); };
    $('#pwForm', w).onsubmit = async (e) => { e.preventDefault(); const r = await call('password:change', { oldPassword: $('#pwOld').value, newPassword: $('#pwNew').value }); if (!r.error) { toast('Password changed'); $('#pwOld').value = $('#pwNew').value = ''; } };
  } else if (tab === 'voice') {
    $('#sMic', w).onchange = (e) => { prefs.micId = e.target.value; savePrefs(); if (V.channelId) restartMic(); if (micTest) { stopMicTest(); startMicTest(); } };
    $('#sSpk', w).onchange = (e) => { prefs.spkId = e.target.value; savePrefs(); applyOutput(); };
    $('#sCam', w).onchange = (e) => { prefs.camId = e.target.value; savePrefs(); if (V.cam) { stopCam(); startCam(); } };
    $('#sNoise', w).onchange = (e) => { prefs.noise = e.target.checked; savePrefs(); if (V.channelId) restartMic(); };
  } else if (tab === 'notif') {
    $('#sAll', w).onchange = (e) => { prefs.notifyAll = e.target.checked; savePrefs(); };
    $('#sSounds', w).onchange = (e) => { prefs.sounds = e.target.checked; savePrefs(); };
  }
}
let micTest = null;
async function startMicTest() {
  try {
    const st = await navigator.mediaDevices.getUserMedia({ audio: micConstraints() });
    actx ||= new AudioContext();
    const an = actx.createAnalyser(); an.fftSize = 512; actx.createMediaStreamSource(st).connect(an);
    const buf = new Uint8Array(an.fftSize);
    const loop = () => { an.getByteTimeDomainData(buf); let s = 0; for (const v of buf) s += (v - 128) ** 2; const lvl = Math.min(1, Math.sqrt(s / buf.length) / 40); const el = $('#micLvl'); if (el) el.style.width = (lvl * 100) + '%'; micTest.raf = requestAnimationFrame(loop); };
    micTest = { st, raf: 0 }; loop();
  } catch { toast('Couldn\'t open your microphone'); }
}
function stopMicTest() { if (!micTest) return; cancelAnimationFrame(micTest.raf); micTest.st.getTracks().forEach((t) => t.stop()); micTest = null; }

// profile card & context menus
function profileCard(uid, anchor) {
  $('.profileCard')?.remove();
  const u = user(uid);
  const r = anchor.getBoundingClientRect();
  const el = document.createElement('div'); el.className = 'profileCard';
  el.innerHTML = `<div class="banner" style="background:${/^#[0-9a-f]{6}$/i.test(u.color) ? u.color : '#5865f2'}"></div><div class="body">${av(u, { dot: true })}<h4>${esc(u.displayName)}</h4><div class="u">@${esc(u.username)}</div>${u.status ? `<div class="s">${esc(u.status)}</div>` : '<div class="s"></div>'}${u.id !== S.me.id ? `<button class="btn full" data-a="openDm" data-uid="${u.id}">Message</button>` : '<button class="btn ghost full" data-a="settings">Edit profile</button>'}</div>`;
  document.body.append(el);
  const x = Math.min(r.right + 10, innerWidth - 310), y = Math.min(Math.max(10, r.top - 20), innerHeight - el.offsetHeight - 10);
  el.style.left = Math.max(10, x) + 'px'; el.style.top = y + 'px';
}
function ctxMenu(x, y, html) {
  $('.ctx')?.remove();
  const el = document.createElement('div'); el.className = 'ctx'; el.innerHTML = html; document.body.append(el);
  el.style.left = Math.min(x, innerWidth - el.offsetWidth - 8) + 'px'; el.style.top = Math.min(y, innerHeight - el.offsetHeight - 8) + 'px';
  return el;
}
document.addEventListener('contextmenu', (e) => {
  const t = e.target.closest('[data-ctx]'); if (!t || !S) return;
  e.preventDefault();
  if (t.dataset.ctx === 'chan') {
    const c = chan(+t.dataset.id); const g = S.guilds.get(c?.guildId); if (!c) return;
    ctxMenu(e.clientX, e.clientY, `<button data-a="renameChan" data-id="${c.id}">Rename channel</button>${g?.ownerId === S.me.id ? `<button class="d" data-a="delChan" data-id="${c.id}">Delete channel</button>` : ''}`);
  } else if (t.dataset.ctx === 'vuser') {
    const uid = +t.dataset.uid; if (uid === S.me.id) return;
    const vol = V.volumes[uid] ?? 1;
    const el = ctxMenu(e.clientX, e.clientY, `<label>Volume for ${esc(user(uid).displayName)}: <b id="volV">${Math.round(vol * 100)}%</b><input type="range" min="0" max="200" value="${Math.round(vol * 100)}" id="volR"></label><button data-a="openDm" data-uid="${uid}">Message</button>`);
    $('#volR', el).oninput = (ev) => { V.volumes[uid] = ev.target.value / 100; $('#volV').textContent = ev.target.value + '%'; LS.set('huddle_vols', V.volumes); applyVolumes(); };
  }
});
document.addEventListener('mousedown', (e) => {
  if (!e.target.closest('.ctx')) $('.ctx')?.remove();
  if (!e.target.closest('.profileCard') && !e.target.closest('[data-a="profile"]')) $('.profileCard')?.remove();
  if (!e.target.closest('.pop') && !e.target.closest('[data-a="gifPop"],[data-a="emojiPop"],[data-a="reactPick"]')) closePops();
});

// ---------------- click actions ----------------
const A = {
  home: () => go({ home: true }),
  guild: (el) => go({ guildId: +el.dataset.id }),
  chan: (el) => go({ guildId: S.view.guildId, channelId: +el.dataset.id }),
  voiceChan: (el) => { const id = +el.dataset.id; go({ guildId: S.view.guildId, channelId: id }); if (V.channelId !== id) joinVoice(id); },
  joinVoice: (el) => joinVoice(+el.dataset.id),
  viewVoice: () => { const c = chan(V.channelId); if (c) go(c.guildId ? { guildId: c.guildId, channelId: c.id } : { home: true, channelId: c.id }); },
  leaveVoice: () => leaveVoice(),
  dm: (el) => go({ home: true, channelId: +el.dataset.id }),
  openDm: (el) => openDm(+el.dataset.uid),
  newGuild: () => guildModal('create'), joinGuildModal: () => guildModal('join'), gTab: (el) => guildModal(el.dataset.t),
  invite: () => inviteModal(), guildMenu: () => guildSettings(),
  newChannel: (el) => newChannelModal(el.dataset.kind),
  addFriend: () => addFriendModal(),
  closeModal: () => closeModal(),
  copy: (el) => { const i = document.getElementById(el.dataset.src); i.select(); (navigator.clipboard?.writeText(i.value) || Promise.reject()).then(() => toast('Copied!')).catch(() => { try { document.execCommand('copy'); toast('Copied!'); } catch { toast('Press Ctrl+C to copy'); } }); },
  newInvite: async () => { await call('guild:newInvite', { guildId: S.view.guildId }); setTimeout(guildSettings, 200); },
  leaveGuild: () => { const g = S.guilds.get(S.view.guildId); const own = g.ownerId === S.me.id; confirmModal(own ? 'Delete server?' : 'Leave server?', own ? `This deletes ${g.name} and all its messages for everyone. No undo.` : `You can rejoin later with an invite code.`, own ? 'Delete' : 'Leave', () => call('guild:leave', { guildId: g.id })); },
  gIconUp: () => pickFiles('image/*', false, async ([f]) => { if (!f) return; try { const r = await uploadFile(f); await call('guild:update', { guildId: S.view.guildId, icon: r.url }); setTimeout(guildSettings, 200); } catch (e) { toast(e.message); } }),
  gIconRm: async () => { await call('guild:update', { guildId: S.view.guildId, icon: null }); setTimeout(guildSettings, 200); },
  renameChan: (el) => { $('.ctx')?.remove(); const c = chan(+el.dataset.id); promptModal('Rename channel', 'Channel name', c.name, (v) => call('channel:update', { channelId: c.id, name: v })); },
  delChan: (el) => { $('.ctx')?.remove(); const c = chan(+el.dataset.id); confirmModal(`Delete #${c.name}?`, 'All its messages will be gone for good.', 'Delete', () => call('channel:delete', { channelId: c.id })); },
  editTopic: (el) => { const c = chan(+el.dataset.id); if (c.kind !== 'text') return; promptModal('Channel topic', 'Topic', c.topic || '', (v) => call('channel:update', { channelId: c.id, topic: v })); },
  toggleMembers: () => { S.showMembers = !S.showMembers; LS.set('huddle_members', S.showMembers); renderMembers(); renderMainHead(); },
  sideToggle: () => $('#app').classList.toggle('sideOpen'),
  settings: () => { $('.profileCard')?.remove(); settingsModal(); }, setTab: (el) => settingsModal(el.dataset.t),
  logout: () => { closeModal(); logout(); },
  avatarUp: () => pickFiles('image/*', false, async ([f]) => { if (!f) return; try { const r = await uploadFile(f); await call('profile:update', { avatar: r.url }); settingsModal('account'); } catch (e) { toast(e.message); } }),
  avatarRm: async () => { await call('profile:update', { avatar: null }); settingsModal('account'); },
  pickColor: async (el) => { await call('profile:update', { color: el.dataset.c }); settingsModal('account'); },
  micTest: () => micTest ? stopMicTest() : startMicTest(),
  testNotif: async () => { if ('Notification' in window && Notification.permission !== 'granted') await Notification.requestPermission(); sfx.ping(); try { new Notification('Huddle', { body: 'Notifications are working 🎉', icon: '/icon.svg' }); } catch { toast('Notifications are blocked'); } },
  changeServer: () => desk?.changeServer?.(),
  profile: (el) => profileCard(+el.dataset.uid, el),
  attach: () => pickFiles('', true, addFiles),
  sendMsg: () => sendMsg(),
  rmAtt: (el) => { pending = pending.filter((p) => p.tmp !== el.dataset.id); renderComposerExtras(); },
  cancelReply: () => { S.reply = null; renderComposerExtras(); },
  reply: (el) => { S.reply = +el.dataset.id; renderComposerExtras(); $('#cText')?.focus(); },
  edit: (el) => startEdit(+el.dataset.id),
  cancelEdit: () => { S.editing = null; renderMsgs(); },
  delMsg: (el, e) => { const id = +el.dataset.id; if (e.shiftKey) return call('delete', { messageId: id }); confirmModal('Delete message?', 'Tip: hold Shift when clicking delete to skip this.', 'Delete', () => call('delete', { messageId: id })); },
  react: (el) => call('react', { messageId: +el.dataset.id, emoji: el.dataset.e }),
  reactPick: (el) => openEmojiPop('react:' + el.dataset.id),
  pickEmoji: (el) => {
    const tgt = $('#emojiPop')?.dataset.target || 'composer';
    if (tgt.startsWith('react:')) { call('react', { messageId: +tgt.slice(6), emoji: el.dataset.e }); closePops(); return; }
    const t = $('#cText'); if (!t) return;
    const s = t.selectionStart ?? t.value.length; t.value = t.value.slice(0, s) + el.dataset.e + t.value.slice(t.selectionEnd ?? s); t.focus(); t.selectionStart = t.selectionEnd = s + el.dataset.e.length;
  },
  emojiPop: () => $('#emojiPop') ? closePops() : openEmojiPop('composer'),
  gifPop: () => $('#gifPop') ? closePops() : openGifPop(),
  gifTab: (el) => { gifTab = el.dataset.t; renderGifPop(); if (gifTab === 'search' && !gifResults.length) searchGifs(gifQuery); },
  sendGif: (el, e) => { if (e.target.closest('.rm')) return; sendGif(el.dataset.url); },
  saveGif: async (el, e) => { e.stopPropagation(); const url = el.dataset.url; const had = S.gifs.find((g) => g.url === url); if (had) { await call('gif:remove', { id: had.id }); toast('Removed from your GIFs'); } else { await call('gif:save', { url }); toast('Saved to your GIFs ★'); } setTimeout(() => renderMsgs(), 150); },
  rmGif: (el, e) => { e.stopPropagation(); call('gif:remove', { id: +el.dataset.id }); },
  uploadGif: () => pickFiles('image/gif,image/webp,image/png,image/jpeg,video/mp4', true, async (files) => { for (const f of files) { try { const r = await uploadFile(f); await call('gif:save', { url: r.url }); } catch (e) { toast(e.message); } } toast('Added to your GIFs'); }),
  lightbox: (el) => { const d = document.createElement('div'); d.id = 'lightbox'; d.innerHTML = `<img src="${esc(el.dataset.src)}" alt=""><a href="${esc(el.dataset.src)}" target="_blank" rel="noopener">Open original</a>`; d.onclick = (e) => { if (e.target.tagName !== 'A') d.remove(); }; document.body.append(d); },
  spoil: (el) => el.classList.add('open'),
  jump: (el) => { const m = document.getElementById('m' + el.dataset.id); if (m) { m.scrollIntoView({ block: 'center', behavior: 'smooth' }); m.classList.add('hl'); setTimeout(() => m.classList.remove('hl'), 1500); } },
  loadOlder: () => loadHistory(S.view.channelId, true),
  toggleMute: () => setMute(!V.muted), toggleDeaf: () => setDeaf(!V.deafened),
  toggleCam: () => V.cam ? stopCam() : startCam(), toggleScreen: () => V.screen ? stopScreen() : startScreen(),
  startCall: async (el) => { const id = +el.dataset.id; await joinVoice(id); if (el.dataset.video && V.channelId === id) startCam(); },
  focusTile: (el) => { V.focus = V.focus === el.dataset.k ? null : el.dataset.k; renderStage(); },
  fullTile: (el, e) => { e.stopPropagation(); const t = el.closest('.tile'); (t.requestFullscreen?.() || Promise.resolve()).catch(() => {}); },
};
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-a]'); if (!el || !A[el.dataset.a]) return;
  if (el.tagName === 'A' && el.getAttribute('href')) return;
  if (el.tagName !== 'INPUT') e.preventDefault();
  A[el.dataset.a](el, e);
});
document.addEventListener('dblclick', (e) => { const t = e.target.closest('.tile'); if (t) t.requestFullscreen?.().catch(() => {}); });

// =====================================================================
// Voice / video / screen share — WebRTC mesh with perfect negotiation
// =====================================================================
const V = { channelId: null, guildId: null, mic: null, camStream: null, screenStream: null, peers: new Map(), muted: false, deafened: false, cam: false, screen: false, focus: null, volumes: LS.get('huddle_vols', {}), meters: new Map(), speaking: new Set() };
const micConstraints = () => ({ deviceId: prefs.micId ? { exact: prefs.micId } : undefined, echoCancellation: prefs.noise, noiseSuppression: prefs.noise, autoGainControl: true });
const sig = (to, data) => socket.emit('voice:signal', { to, data });
const pushState = () => api('voice:state', { muted: V.muted, deafened: V.deafened, video: V.cam, screen: V.screen, camStream: V.camStream?.id || null, screenStream: V.screenStream?.id || null });

async function getMic() {
  try { return await navigator.mediaDevices.getUserMedia({ audio: micConstraints() }); }
  catch { try { return await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { return null; } }
}
async function joinVoice(channelId) {
  if (V.channelId === channelId) return renderMain();
  if (V.channelId) leaveVoice(true);
  const c = chan(channelId); if (!c) return;
  try { const r = await fetch('/api/ice', { headers: { Authorization: 'Bearer ' + token } }); const j = await r.json(); if (j.iceServers?.length) CONFIG.iceServers = j.iceServers; } catch {}
  V.mic = await getMic();
  if (!V.mic) toast('No microphone access — you\'re joining muted. Allow mic access to talk.', 5000);
  else V.mic.getAudioTracks().forEach((t) => { t.enabled = !V.muted; });
  const r = await call('voice:join', { channelId });
  if (r.error) { V.mic?.getTracks().forEach((t) => t.stop()); V.mic = null; return; }
  V.channelId = channelId; V.guildId = c.guildId || null;
  stopRing(channelId);
  if (V.mic) meter(S.me.id, V.mic);
  for (const p of r.peers || []) createPeer(p.socketId, p.userId);
  sfx.join(); pushState(); startMeterLoop();
  renderSide(); if (S.view.channelId === channelId) renderMain();
}
async function rejoinVoice() {
  const ch = V.channelId; for (const sid of [...V.peers.keys()]) closePeer(sid);
  const r = await api('voice:join', { channelId: ch });
  if (r.error) return leaveVoice();
  for (const p of r.peers || []) createPeer(p.socketId, p.userId);
  pushState();
}
function leaveVoice(silent) {
  if (!V.channelId) return;
  api('voice:leave');
  for (const sid of [...V.peers.keys()]) closePeer(sid);
  for (const s of [V.mic, V.camStream, V.screenStream]) s?.getTracks().forEach((t) => t.stop());
  V.mic = V.camStream = V.screenStream = null; V.cam = V.screen = false; V.focus = null;
  V.meters.clear(); V.speaking.clear();
  const was = V.channelId; V.channelId = null; V.guildId = null;
  if (!silent) sfx.leave();
  renderSide(); if (S?.view.channelId === was) renderMain();
}
function localStreams() { return [V.mic, V.camStream, V.screenStream].filter(Boolean); }
function createPeer(sid, uid) {
  if (V.peers.has(sid)) return V.peers.get(sid);
  const pc = new RTCPeerConnection({ iceServers: CONFIG.iceServers });
  const p = { sid, uid, pc, polite: socket.id < sid, makingOffer: false, ignoreOffer: false, streams: new Map(), audio: new Map(), senders: new Map(), meterKeys: [] };
  V.peers.set(sid, p);
  pc.onnegotiationneeded = async () => {
    try { p.makingOffer = true; await pc.setLocalDescription(); sig(sid, { description: pc.localDescription }); }
    catch (e) { console.warn('negotiation', e); } finally { p.makingOffer = false; }
  };
  pc.onicecandidate = ({ candidate }) => { if (candidate) sig(sid, { candidate }); };
  pc.ontrack = ({ track, streams }) => {
    const st = streams[0] || new MediaStream([track]);
    p.streams.set(st.id, st);
    if (track.kind === 'audio') {
      if (!p.audio.has(st.id)) { const a = new Audio(); a.autoplay = true; a.srcObject = st; $('#audioSinks').append(a); p.audio.set(st.id, a); applyOutput(); applyVolumes(); a.play().catch(() => {}); }
      if (!V.meters.has(uid + ':' + st.id)) { meter(uid, st, st.id); p.meterKeys.push(uid + ':' + st.id); }
    }
    track.onunmute = () => renderStage();
    st.onremovetrack = () => renderStage();
    renderStage();
  };
  pc.onconnectionstatechange = () => {
    const st = pc.connectionState;
    if (st === 'failed') { pc.restartIce?.(); if (!p.warned) { p.warned = true; toast(`Couldn't connect audio/video with ${user(uid).displayName}. Retrying…`, 5000); } }
    if (st === 'connected') p.warned = false;
    renderStage();
  };
  for (const s of localStreams()) for (const t of s.getTracks()) p.senders.set(t.id, pc.addTrack(t, s));
  return p;
}
function closePeer(sid) {
  const p = V.peers.get(sid); if (!p) return;
  try { p.pc.close(); } catch {}
  for (const a of p.audio.values()) { a.srcObject = null; a.remove(); }
  for (const k of p.meterKeys) V.meters.delete(k);
  V.peers.delete(sid);
}
async function onSignal({ from, userId, data }) {
  if (!V.channelId) return;
  const p = V.peers.get(from) || createPeer(from, userId);
  const pc = p.pc;
  try {
    if (data.description) {
      const collision = data.description.type === 'offer' && (p.makingOffer || pc.signalingState !== 'stable');
      p.ignoreOffer = !p.polite && collision;
      if (p.ignoreOffer) return;
      await pc.setRemoteDescription(data.description);
      if (data.description.type === 'offer') { await pc.setLocalDescription(); sig(from, { description: pc.localDescription }); }
    } else if (data.candidate) {
      try { await pc.addIceCandidate(data.candidate); } catch (e) { if (!p.ignoreOffer) console.warn(e); }
    }
  } catch (e) { console.warn('signal', e); }
}
function addLocal(stream) { for (const p of V.peers.values()) for (const t of stream.getTracks()) p.senders.set(t.id, p.pc.addTrack(t, stream)); }
function removeLocal(stream) {
  for (const p of V.peers.values()) for (const t of stream.getTracks()) { const s = p.senders.get(t.id); if (s) { try { p.pc.removeTrack(s); } catch {} p.senders.delete(t.id); } }
  stream.getTracks().forEach((t) => t.stop());
}
async function restartMic() {
  const old = V.mic; const fresh = await getMic(); if (!fresh) return toast('Couldn\'t open that microphone');
  const nt = fresh.getAudioTracks()[0]; nt.enabled = !V.muted && !V.deafened;
  if (old) {
    const ot = old.getAudioTracks()[0];
    for (const p of V.peers.values()) { const s = p.senders.get(ot.id); if (s) { await s.replaceTrack(nt); p.senders.delete(ot.id); p.senders.set(nt.id, s); } }
    ot.stop(); old.removeTrack(ot); old.addTrack(nt); fresh.removeTrack(nt);
  } else { V.mic = fresh; addLocal(fresh); }
  meter(S.me.id, V.mic);
}
function setMute(m) {
  V.muted = m; if (!m && V.deafened) V.deafened = false;
  V.mic?.getAudioTracks().forEach((t) => { t.enabled = !V.muted && !V.deafened; });
  applyVolumes(); tone(m ? [500] : [700], 0.07); if (V.channelId) pushState(); renderSide(); renderStage();
}
function setDeaf(d) {
  V.deafened = d;
  V.mic?.getAudioTracks().forEach((t) => { t.enabled = !V.muted && !V.deafened; });
  applyVolumes(); tone(d ? [400, 300] : [300, 500], 0.07); if (V.channelId) pushState(); renderSide(); renderStage();
}
function applyVolumes() {
  for (const p of V.peers.values()) for (const a of p.audio.values()) { const v = V.volumes[p.uid] ?? 1; a.volume = Math.min(1, v); a.muted = V.deafened || v === 0; }
}
function applyOutput() {
  for (const p of V.peers.values()) for (const a of p.audio.values()) if (a.setSinkId) a.setSinkId(prefs.spkId || '').catch(() => {});
}
async function startCam() {
  if (!V.channelId) return;
  try {
    V.camStream = await navigator.mediaDevices.getUserMedia({ video: { deviceId: prefs.camId ? { exact: prefs.camId } : undefined, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } } });
  } catch { return toast('Couldn\'t open your camera'); }
  V.cam = true; addLocal(V.camStream); await pushState(); renderSide(); renderStage();
}
function stopCam() { if (V.camStream) removeLocal(V.camStream); V.camStream = null; V.cam = false; pushState(); renderSide(); renderStage(); }
async function startScreen() {
  if (!V.channelId) return;
  try {
    V.screenStream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 30, max: 60 }, width: { max: 1920 }, height: { max: 1080 } }, audio: true });
  } catch (e) { if (e?.name !== 'NotAllowedError') toast('Screen share didn\'t start'); return; }
  const vt = V.screenStream.getVideoTracks()[0];
  if (vt) { vt.contentHint = 'detail'; vt.onended = () => stopScreen(); }
  V.screen = true; addLocal(V.screenStream); await pushState(); V.focus = 'me:screen'; renderSide(); renderStage();
}
function stopScreen() { if (!V.screenStream) return; removeLocal(V.screenStream); V.screenStream = null; V.screen = false; if (V.focus === 'me:screen') V.focus = null; pushState(); renderSide(); renderStage(); }

// speaking meters
function meter(uid, stream, sid = 'local') {
  try {
    actx ||= new AudioContext();
    if (actx.state === 'suspended') actx.resume();
    const an = actx.createAnalyser(); an.fftSize = 512;
    actx.createMediaStreamSource(stream).connect(an);
    V.meters.set(uid + ':' + sid, { uid, an, buf: new Uint8Array(an.fftSize) });
  } catch {}
}
let meterTimer = 0;
function startMeterLoop() {
  clearInterval(meterTimer);
  meterTimer = setInterval(() => {
    if (!V.channelId) return clearInterval(meterTimer);
    const now = new Set();
    for (const m of V.meters.values()) {
      if (m.uid === S.me.id && (V.muted || V.deafened)) continue;
      m.an.getByteTimeDomainData(m.buf); let s = 0; for (const v of m.buf) s += (v - 128) ** 2;
      if (Math.sqrt(s / m.buf.length) > 4) now.add(m.uid);
    }
    for (const el of $$('[data-speak]')) { const on = now.has(+el.dataset.speak); el.classList.toggle('speaking', on); }
    for (const el of $$('.tile[data-uid]')) el.classList.toggle('speaking', now.has(+el.dataset.uid) && !el.dataset.k.endsWith(':screen'));
    V.speaking = now;
  }, 120);
}

// stage (video grid)
const videoEls = new Map();
function stageHtml(compact) { return `<div class="stage ${compact ? 'compact' : ''}" id="stage"><div class="tiles" id="tiles"></div><div class="stageBar" id="stageBar"></div></div>`; }
function participants() {
  if (!V.channelId) return [];
  if (V.guildId) return voiceUsers(V.guildId, V.channelId);
  // DM call: build from peers
  return [{ socketId: socket.id, userId: S.me.id, muted: V.muted, deafened: V.deafened, video: V.cam, screen: V.screen, camStream: V.camStream?.id, screenStream: V.screenStream?.id },
    ...[...V.peers.values()].map((p) => ({ socketId: p.sid, userId: p.uid, ...(p.state || {}) }))];
}
function renderStage() {
  const tilesEl = $('#tiles'); if (!tilesEl || !V.channelId) return;
  const parts = participants();
  const tiles = [];
  for (const v of parts) {
    const me = v.socketId === socket.id || (v.userId === S.me.id && !V.peers.has(v.socketId));
    const u = user(v.userId);
    if (me) {
      tiles.push({ k: 'me:cam', u, stream: V.cam ? V.camStream : null, cam: true, muted: V.muted, deaf: V.deafened, self: true });
      if (V.screen && V.screenStream) tiles.push({ k: 'me:screen', u, stream: V.screenStream, screen: true, self: true });
    } else {
      const p = V.peers.get(v.socketId);
      const cs = v.video && v.camStream && p?.streams.get(v.camStream);
      const st = p?.pc.connectionState || 'new';
      const net = st === 'connected' ? null : st === 'failed' || st === 'disconnected' ? { cls: 'bad', txt: 'no connection' } : { cls: 'wait', txt: 'connecting…' };
      tiles.push({ k: v.socketId + ':cam', u, stream: cs || null, cam: true, muted: v.muted, deaf: v.deafened, net });
      if (v.screen) tiles.push({ k: v.socketId + ':screen', u, stream: (v.screenStream && p?.streams.get(v.screenStream)) || null, screen: true, net });
    }
  }
  if (V.focus && !tiles.some((t) => t.k === V.focus)) V.focus = null;
  const shown = V.focus ? tiles.filter((t) => t.k === V.focus) : tiles;
  tilesEl.classList.toggle('focus', !!V.focus);
  tilesEl.innerHTML = shown.map((t) => `<div class="tile ${t.cam && t.stream ? 'cam' : ''}" data-a="focusTile" data-k="${esc(t.k)}" data-uid="${t.u.id}" title="Click to ${V.focus ? 'show everyone' : 'focus'} · double-click for fullscreen">
    ${t.stream ? `<div data-vid="${esc(t.k)}"></div>` : av(t.u)}
    <div class="lbl">${t.screen ? '🖥️ ' : ''}${esc(t.u.displayName)}${t.self ? ' (you)' : ''}${t.screen ? '\'s screen' : ''}${t.deaf ? I.headOff : t.muted ? I.micOff : ''}${t.net ? ` <span class="net ${t.net.cls}">${t.net.txt}</span>` : (t.screen && !t.stream ? ' · loading…' : '')}</div></div>`).join('')
    + (V.focus && tiles.length > 1 ? '' : '');
  const live = new Set();
  for (const t of shown) {
    if (!t.stream) continue;
    live.add(t.k);
    let v = videoEls.get(t.k);
    if (!v || v.srcObject !== t.stream) { v = document.createElement('video'); v.autoplay = true; v.playsInline = true; v.muted = true; v.srcObject = t.stream; if (t.self && t.cam) v.style.transform = 'scaleX(-1)'; videoEls.set(t.k, v); }
    const slot = tilesEl.querySelector(`[data-vid="${CSS.escape(t.k)}"]`); slot?.replaceWith(v); v.play().catch(() => {});
  }
  for (const k of [...videoEls.keys()]) if (!live.has(k)) videoEls.delete(k);
  const bar = $('#stageBar');
  if (bar) bar.innerHTML = `<button class="${V.muted ? 'off' : ''}" data-a="toggleMute" title="${V.muted ? 'Unmute' : 'Mute'}">${V.muted ? I.micOff : I.mic}</button>
    <button class="${V.deafened ? 'off' : ''}" data-a="toggleDeaf" title="${V.deafened ? 'Undeafen' : 'Deafen'}">${V.deafened ? I.headOff : I.head}</button>
    <button class="${V.cam ? 'lit' : ''}" data-a="toggleCam" title="${V.cam ? 'Turn camera off' : 'Turn camera on'}">${V.cam ? I.cam : I.camOff}</button>
    <button class="${V.screen ? 'lit' : ''}" data-a="toggleScreen" title="${V.screen ? 'Stop sharing' : 'Share your screen'}">${I.screen}</button>
    <button class="hang" data-a="leaveVoice" title="Leave">${I.hang}</button>`;
}
function attachStageMedia() { renderStage(); }
// incoming call ringing
const rings = new Map();
function ringToast(channelId, from) {
  if (rings.has(channelId)) return;
  const u = user(from);
  const t = document.createElement('div'); t.className = 'toast call';
  t.innerHTML = `${av(u)}<div style="flex:1"><b>${esc(u.displayName)}</b><div style="color:var(--ink2);font-size:13px">is calling you…</div></div><button class="btn" data-k="y">Join</button><button class="btn danger" data-k="n">✕</button>`;
  $('#toasts').append(t);
  sfx.ring(); const iv = setInterval(sfx.ring, 2200);
  const to = setTimeout(() => stopRing(channelId), 30000);
  rings.set(channelId, { t, iv, to });
  t.onclick = (e) => { const k = e.target.closest('button')?.dataset.k; if (!k) return; stopRing(channelId); if (k === 'y') { go({ home: true, channelId }); joinVoice(channelId); } };
  desk?.flash?.();
  if ('Notification' in window && Notification.permission === 'granted' && !document.hasFocus()) try { new Notification(`${u.displayName} is calling`, { body: 'Open Huddle to answer', icon: '/icon.svg' }); } catch {}
}
function stopRing(channelId) { const r = rings.get(channelId); if (!r) return; clearInterval(r.iv); clearTimeout(r.to); r.t.remove(); rings.delete(channelId); }

// desktop app: screen picker
if (desk?.onPickSource) {
  desk.onPickSource((sources) => new Promise((resolve) => {
    let chosen = null, audio = false;
    const w = modal(`<h3>Share your screen</h3><p class="sub">Pick a screen or window.</p><div class="sources">${sources.map((s) => `<button class="source" data-id="${esc(s.id)}"><img src="${esc(s.thumbnail)}" alt=""><div>${esc(s.name)}</div></button>`).join('')}</div>
      <label class="check"><input type="checkbox" id="shAudio"> Also share computer audio (friends may hear an echo of the call)</label><div class="acts"><button class="btn ghost" id="shNo">Cancel</button><button class="btn" id="shGo" disabled>Go live</button></div>`, 'wide');
    w._onClose = () => resolve(chosen ? { id: chosen, audio } : null);
    w.addEventListener('click', (e) => { const b = e.target.closest('.source'); if (b) { $$('.source', w).forEach((x) => x.classList.toggle('on', x === b)); chosen = b.dataset.id; $('#shGo', w).disabled = false; } });
    w.addEventListener('dblclick', (e) => { const b = e.target.closest('.source'); if (b) { chosen = b.dataset.id; audio = $('#shAudio', w).checked; closeModal(); } });
    $('#shNo', w).onclick = () => { chosen = null; closeModal(); };
    $('#shGo', w).onclick = () => { audio = $('#shAudio', w).checked; closeModal(); };
  }));
}

window.addEventListener('beforeunload', () => { if (V.channelId) api('voice:leave'); });

// boot
if (token) start(); else showAuth();
})();
