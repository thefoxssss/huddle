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
  sound: svg('<path d="M3 10v4a1 1 0 0 0 1 1h3l5 4V5L7 9H4a1 1 0 0 0-1 1z"/><path d="M16 8.5a5 5 0 0 1 0 7"/><path d="M19 12h3M18.5 6.5l2-2M18.5 17.5l2 2"/>'),
  spark: svg('<path d="M12 3l2.1 5.9L20 11l-5.9 2.1L12 19l-2.1-5.9L4 11l5.9-2.1z"/><path d="M19 3v4M21 5h-4"/>'),
  palette: svg('<circle cx="13.5" cy="6.5" r="1"/><circle cx="17.5" cy="10.5" r="1"/><circle cx="8.5" cy="7.5" r="1"/><circle cx="6.5" cy="12.5" r="1"/><path d="M12 2a10 10 0 0 0 0 20c1.1 0 2-.9 2-2 0-.5-.2-1-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1.1.9-2 2-2h2.4A5.6 5.6 0 0 0 22 10c0-4.4-4.5-8-10-8z"/>'),
  group: svg('<circle cx="9" cy="8" r="3.5"/><path d="M2 20a7 7 0 0 1 14 0"/><circle cx="17.5" cy="9.5" r="2.5"/><path d="M16.5 14.2A5.5 5.5 0 0 1 22 19.5"/>'),
  at: svg('<circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-3.9 7.9"/>'),
};

// ---------------- state ----------------
let token = LS.get('huddle_token', null);
let socket = null;
let S = null;
let CONFIG = { gifSearch: false, iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };
const prefs = Object.assign({ notifyAll: false, sounds: true, micId: '', spkId: '', camId: '', noise: true }, LS.get('huddle_prefs', {}));
const savePrefs = () => { LS.set('huddle_prefs', prefs); syncSettings(); };

const api = (ev, data) => new Promise((res) => {
  if (!socket?.connected) return res({ error: 'Not connected yet — try again in a moment' });
  socket.timeout(15000).emit(ev, data, (err, r) => res(err ? { error: 'Server didn\'t answer' } : (r || {})));
});
const call = async (ev, data) => { const r = await api(ev, data); if (r.error) toast(r.error); return r; };

// ---------------- toasts & sounds ----------------
function toast(text, ms = 3500) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = text;
  $('#toasts').append(t); setTimeout(() => t.remove(), ms); return t;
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
// Notification sounds: small synthesized tones with layered partials, an echo tail, and their own volume
const NOTIF_SOUNDS = {
  chime: { label: 'Chime', notes: [[1046.5, 0], [1568, 0.11]], type: 'sine', decay: 0.9, partials: [1, 2.01, 3.02], pg: [1, 0.25, 0.08] },
  bubble: { label: 'Bubble pop', notes: [[620, 0], [930, 0.07]], type: 'sine', decay: 0.28, slide: 1.6, partials: [1], pg: [1] },
  marimba: { label: 'Marimba', notes: [[784, 0], [1046.5, 0.1], [1318.5, 0.2]], type: 'sine', decay: 0.5, partials: [1, 4], pg: [1, 0.35] },
  sparkle: { label: 'Sparkle', notes: [[1318.5, 0], [1760, 0.06], [2093, 0.12], [2637, 0.18]], type: 'triangle', decay: 0.45, partials: [1], pg: [1] },
  arcade: { label: 'Arcade', notes: [[988, 0], [1319, 0.08]], type: 'square', decay: 0.16, partials: [1], pg: [0.35] },
  soft: { label: 'Soft knock', notes: [[523, 0], [659, 0.12]], type: 'sine', decay: 0.35, partials: [1, 2], pg: [1, 0.15] },
};
function playNotifSound(kind = prefs.notifSound || 'chime', vol = prefs.notifVol ?? 1) {
  if (!prefs.sounds || vol <= 0) return;
  const s = NOTIF_SOUNDS[kind] || NOTIF_SOUNDS.chime;
  try {
    actx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    const t0 = actx.currentTime + 0.01;
    const out = actx.createGain(); out.gain.value = 0.42 * vol;           // much louder than the old ping
    const echo = actx.createDelay(); echo.delayTime.value = 0.13;           // tiny echo for a "room" feel
    const fb = actx.createGain(); fb.gain.value = 0.22;
    out.connect(actx.destination); out.connect(echo); echo.connect(fb); fb.connect(echo); fb.connect(actx.destination);
    for (const [f, at] of s.notes) s.partials.forEach((p, i) => {
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = s.type; const st = t0 + at;
      o.frequency.setValueAtTime(f * p, st);
      if (s.slide) o.frequency.exponentialRampToValueAtTime(f * p * s.slide, st + 0.08);
      g.gain.setValueAtTime(0.0001, st); g.gain.exponentialRampToValueAtTime(s.pg[i], st + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, st + s.decay);
      o.connect(g).connect(out); o.start(st); o.stop(st + s.decay + 0.05);
    });
    setTimeout(() => { try { out.disconnect(); fb.disconnect(); } catch {} }, 2500);
  } catch {}
}
const sfx = { ping: () => playNotifSound(), join: () => tone([523, 784], 0.1), leave: () => tone([784, 523], 0.1), ring: () => tone([660, 880, 660, 880], 0.15, 0.05, 0.1) };

// ---------------- helpers ----------------
const user = (id) => S.users.get(id) || { id, displayName: 'Unknown', username: 'unknown', color: '#555' };
const initials = (n) => (String(n || '?').trim()[0] || '?').toUpperCase();
function av(u, opts = {}) {
  const img = safeUrl(u.avatar);
  const dot = opts.dot ? `<span class="dot ${u.online ? 'on' : ''}"></span>` : '';
  const c = /^#[0-9a-f]{6}$/i.test(u.color || '') ? u.color : '#5865f2';
  const deco = u.decoration && /^[a-z0-9-]+$/.test(u.decoration) && !opts.noDeco ? `<span class="deco deco-${u.decoration}"></span>` : '';
  return `<div class="av ${opts.cls || ''}" data-speak="${u.id}" style="--c:${c}" ${opts.click ? `data-a="profile" data-uid="${u.id}"` : ''}>${img ? `<img src="${img}" alt="">` : esc(initials(u.displayName))}${deco}${dot}</div>`;
}
const hexOk = (x) => /^#[0-9a-f]{6}$/i.test(x || '');
// Display name with the person's chosen name effect
function nameHtml(u, extra = '') {
  const st = u.theme?.nameStyle || 'solid';
  const a = hexOk(u.theme?.a) ? u.theme.a : (hexOk(u.color) ? u.color : '#e8eaf0'), b = hexOk(u.theme?.b) ? u.theme.b : '#ffffff';
  return `<span class="uname ns-${st}" style="--na:${a};--nb:${b};color:${hexOk(u.color) ? u.color : 'inherit'}" ${extra}>${esc(u.displayName)}</span>`;
}
const isPrivate = (c) => c && (c.kind === 'dm' || c.kind === 'group');
function chanTitle(c) {
  if (!c) return '';
  if (c.kind === 'dm') return dmOther(c).displayName;
  if (c.kind === 'group') return c.name || c.members.filter((x) => x !== S.me.id).map((x) => user(x).displayName).join(', ') || 'Just you';
  return c.name;
}
function groupAv(c, size = '') {
  const icon = safeUrl(c.icon);
  if (icon) return `<div class="av ${size}" style="--c:#2b3142"><img src="${icon}" alt=""></div>`;
  const others = c.members.filter((x) => x !== S.me.id).slice(0, 2).map(user);
  return `<div class="av gav ${size}" style="--c:#2b3142">${others.map((u, i) => `<span class="gp gp${i}" style="--c:${hexOk(u.color) ? u.color : '#5865f2'}">${safeUrl(u.avatar) ? `<img src="${safeUrl(u.avatar)}" alt="">` : esc(initials(u.displayName))}</span>`).join('') || I.group}</div>`;
}
const chanAv = (c, opts = {}) => c.kind === 'group' ? groupAv(c, opts.cls || '') : av(dmOther(c), opts);
function emojiMap() {
  const m = new Map();
  if (!S) return m;
  for (const g of S.guilds.values()) for (const e of g.emojis || []) if (!m.has(e.name)) m.set(e.name, e.url);
  return m;
}
function emojiHtml(e) {
  const mm = /^:([a-z0-9_]{2,32}):$/.exec(e || '');
  if (mm) { const url = emojiMap().get(mm[1]); if (url) return `<img class="cemoji" src="${safeUrl(url)}" alt=":${mm[1]}:" title=":${mm[1]}:">`; }
  return esc(e);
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
  const em = emojiMap();
  if (em.size) s = s.replace(/:([a-z0-9_]{2,32}):/g, (m0, n) => em.has(n) ? `<img class="cemoji" src="${safeUrl(em.get(n))}" alt=":${n}:" title=":${n}:">` : m0);
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => keep[i]);
}
const mentionsMe = (m) => m.authorId !== S.me.id && (new RegExp(`(^|[^\\w])@${S.me.username.replace(/\./g, '\\.')}\\b`, 'i').test(m.content) || /(^|\s)@everyone\b/.test(m.content) || m.replyTo?.authorId === S.me.id);
const onlyCustomEmoji = (t) => { const em = emojiMap(); const parts = t.trim().split(/\s+/); return parts.length <= 6 && parts.every((p) => /^:([a-z0-9_]{2,32}):$/.test(p) && em.has(p.slice(1, -1))); };
const onlyEmoji = (t) => t.length <= 24 && /^(\p{Extended_Pictographic}|\p{Emoji_Component}|\s|‍|️)+$/u.test(t) && /\p{Extended_Pictographic}/u.test(t);
const gifLink = (t) => /^https:\/\/\S+\.(gif|webp)(\?\S*)?$/i.test(t.trim()) || /^https:\/\/media\d*\.giphy\.com\/\S+$/i.test(t.trim());


// =====================================================================
// Appearance (themes, fonts, density…) — synced to your account
// =====================================================================
const PRESETS = {
  midnight: { name: 'Midnight', bg0: '#0d0f14', bg1: '#13161d', bg2: '#191d26', bg3: '#222734', bg4: '#2b3142', line: '#2a2f3d', ink: '#e8eaf0', ink2: '#a9afc0', ink3: '#6f768a', acc: '#3ddc97' },
  amoled: { name: 'AMOLED', bg0: '#000000', bg1: '#050505', bg2: '#0a0a0a', bg3: '#161616', bg4: '#222222', line: '#1c1c1c', ink: '#f2f2f2', ink2: '#a8a8a8', ink3: '#6a6a6a', acc: '#3ddc97' },
  light: { name: 'Daylight', bg0: '#e7e9ee', bg1: '#f3f4f7', bg2: '#ffffff', bg3: '#e9ebf0', bg4: '#d9dce4', line: '#dde0e7', ink: '#1a1d24', ink2: '#4b5262', ink3: '#7b8293', acc: '#11a86b' },
  neon: { name: 'Neon', bg0: '#08030f', bg1: '#100720', bg2: '#160b2b', bg3: '#22123f', bg4: '#2e1a52', line: '#2b1748', ink: '#f5ecff', ink2: '#c4b2e4', ink3: '#8a77ad', acc: '#ff2bd6' },
  sunset: { name: 'Sunset', bg0: '#140b0d', bg1: '#1d1013', bg2: '#251519', bg3: '#341d22', bg4: '#45272d', line: '#3a2127', ink: '#ffeee6', ink2: '#e0b8ab', ink3: '#a8807a', acc: '#ff7a45' },
  ocean: { name: 'Ocean', bg0: '#050d18', bg1: '#0a1626', bg2: '#0e1d33', bg3: '#142a47', bg4: '#1b375c', line: '#18304f', ink: '#e6f3ff', ink2: '#a5c3e0', ink3: '#6c8bab', acc: '#38bdf8' },
  forest: { name: 'Forest', bg0: '#070d09', bg1: '#0c150f', bg2: '#111d15', bg3: '#192b1f', bg4: '#22392a', line: '#1d3224', ink: '#ecf7ee', ink2: '#aec8b4', ink3: '#76917c', acc: '#a3e635' },
  candy: { name: 'Candy', bg0: '#1a0f1c', bg1: '#241428', bg2: '#2d1932', bg3: '#3d2244', bg4: '#4e2c57', line: '#432649', ink: '#fff0fb', ink2: '#e5bfe0', ink3: '#ab86a6', acc: '#ff8fd8' },
  crimson: { name: 'Crimson', bg0: '#0c0506', bg1: '#140809', bg2: '#1b0b0d', bg3: '#2a1114', bg4: '#3a171b', line: '#2f1316', ink: '#ffeaea', ink2: '#d9a9a9', ink3: '#9c6e6e', acc: '#ff3b4f' },
  club: { name: 'Literature Club', bg0: '#fbe4ee', bg1: '#fff0f6', bg2: '#fffafc', bg3: '#ffe1ee', bg4: '#ffc9df', line: '#f6cfe0', ink: '#3a2430', ink2: '#7a5566', ink3: '#a98394', acc: '#ff6fae' },
  onyx: { name: 'Onyx', bg0: '#000000', bg1: '#000000', bg2: '#000000', bg3: '#170306', bg4: '#26060b', line: '#2b0a10', ink: '#ffffff', ink2: '#c9a7ab', ink3: '#7f5b60', acc: '#ff1a2e' },
  gold: { name: 'Royal', bg0: '#0b0a12', bg1: '#12111d', bg2: '#181726', bg3: '#242238', bg4: '#302d4a', line: '#29273f', ink: '#f6f1e2', ink2: '#cfc5a8', ink3: '#8f876f', acc: '#f5c542' },
};
const FONTS = { Inter: 'Inter', 'Space Grotesk': 'Space+Grotesk:wght@400;500;600;700', Nunito: 'Nunito:wght@400;600;700;800', Poppins: 'Poppins:wght@400;500;600;700', 'JetBrains Mono': 'JetBrains+Mono:wght@400;600;700', Outfit: 'Outfit:wght@400;500;600;700', 'Comic Neue': 'Comic+Neue:wght@400;700', 'Press Start 2P': 'Press+Start+2P' };
const CHAT_BGS = { none: '', aurora: 'radial-gradient(900px 500px at 10% 0%, color-mix(in srgb, var(--acc) 22%, transparent), transparent 60%), radial-gradient(700px 500px at 100% 100%, #6d28d933, transparent 60%)', grid: 'linear-gradient(color-mix(in srgb, var(--ink) 5%, transparent) 1px, transparent 1px) 0 0/28px 28px, linear-gradient(90deg, color-mix(in srgb, var(--ink) 5%, transparent) 1px, transparent 1px) 0 0/28px 28px', stars: 'radial-gradient(1.5px 1.5px at 20px 30px, #fff8, transparent), radial-gradient(1px 1px at 120px 80px, #fff6, transparent), radial-gradient(1.5px 1.5px at 200px 160px, #fff7, transparent), radial-gradient(1px 1px at 60px 200px, #fff5, transparent) 0 0/240px 240px', dusk: 'linear-gradient(180deg, color-mix(in srgb, var(--acc) 14%, transparent), transparent 55%)' };
const DECOS = [['', 'None'], ['neon', 'Neon ring'], ['rainbow', 'Rainbow'], ['fire', 'Fire'], ['frost', 'Frost'], ['sparkle', 'Sparkles'], ['orbit', 'Orbit'], ['glitch', 'Glitch'], ['crown', 'Crown'], ['hearts', 'Hearts'], ['halo', 'Halo'], ['pulse', 'Pulse'], ['petals', 'Cherry blossoms'], ['ink', 'Ink & quill'], ['cupcake', 'Cupcakes'], ['raincloud', 'Raincloud'], ['aurora', 'Aurora'], ['gold', 'Gold'], ['galaxy', 'Galaxy'], ['candy', 'Candy cane'], ['toxic', 'Toxic'], ['lightning', 'Lightning'], ['pixel', '8-bit'], ['stars', 'Shooting star'], ['bubbles', 'Bubbles'], ['snowfall', 'Snowfall'], ['ghost', 'Ghost'], ['headphones', 'Headphones'], ['catears', 'Cat ears'], ['horns', 'Devil horns']];
// One-click profile looks inspired by the Doki Doki Literature Club members (colors + effects only, no character art)
const PROFILE_LOOKS = [
  { k: 'monika', label: 'Monika', icon: '🖋️', color: '#3fbf7f', theme: { a: '#2f9e6a', b: '#f3e9d2', nameStyle: 'glow' }, decoration: 'glitch', status: '🖋️ Club president', bio: 'President of the Literature Club. Always happy to read whatever you write. ♪' },
  { k: 'sayori', label: 'Sayori', icon: '☀️', color: '#6cc4ff', theme: { a: '#6cc4ff', b: '#ff9fb2', nameStyle: 'gradient' }, decoration: 'raincloud', status: '☀️ Vice president', bio: 'Vice president, morning person (sometimes), professional cookie eater. Let\'s all have fun today!' },
  { k: 'natsuki', label: 'Natsuki', icon: '🧁', color: '#ff5fa2', theme: { a: '#ff5fa2', b: '#ffd6e8', nameStyle: 'gradient' }, decoration: 'cupcake', status: '🧁 Baking something', bio: 'Manga is literature. Don\'t argue. Yes, I made the cupcakes.' },
  { k: 'yuri', label: 'Yuri', icon: '🍵', color: '#a27bff', theme: { a: '#7b55d9', b: '#1e1033', nameStyle: 'glow' }, decoration: 'ink', status: '📖 Reading', bio: 'Fond of fantasy, horror and a good cup of tea. Currently lost in a very long book.' },
];
const NAME_STYLES = [['solid', 'Solid'], ['gradient', 'Gradient'], ['glow', 'Glow'], ['rainbow', 'Rainbow'], ['neon', 'Neon flicker'], ['fire', 'Fire']];
const LOOK_DEFAULT = { preset: 'midnight', accent: '', font: 'Inter', size: 15, density: 'cozy', radius: 12, anim: true, avShape: 'circle', chatBg: 'none', chatImg: '', chatDim: 70, css: '' };
let LOOK = { ...LOOK_DEFAULT, ...LS.get('huddle_look', {}) };
function contrastInk(hex) { const n = parseInt(hex.slice(1), 16); const L = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; return L > 0.6 ? '#0b0d12' : '#ffffff'; }
function applyLook() {
  const p = PRESETS[LOOK.preset] || PRESETS.midnight, r = document.documentElement;
  for (const k of ['bg0', 'bg1', 'bg2', 'bg3', 'bg4', 'line', 'ink', 'ink2', 'ink3']) r.style.setProperty('--' + k, p[k]);
  const acc = hexOk(LOOK.accent) ? LOOK.accent : p.acc;
  r.style.setProperty('--acc', acc); r.style.setProperty('--accInk', contrastInk(acc));
  r.style.setProperty('--fs', (LOOK.size || 15) + 'px');
  r.style.setProperty('--rad', (LOOK.radius ?? 12) + 'px');
  const f = FONTS[LOOK.font] ? LOOK.font : 'Inter';
  if (f !== 'Inter' && !document.getElementById('font-' + f)) { const l = document.createElement('link'); l.id = 'font-' + f; l.rel = 'stylesheet'; l.href = `https://fonts.googleapis.com/css2?family=${FONTS[f]}&display=swap`; document.head.append(l); }
  r.style.setProperty('--font', `"${f}", Inter, system-ui, "Segoe UI", sans-serif`);
  r.dataset.preset = LOOK.preset; r.dataset.density = LOOK.density; r.dataset.anim = LOOK.anim ? 'on' : 'off'; r.dataset.avshape = LOOK.avShape; r.dataset.light = ['light', 'club'].includes(LOOK.preset) ? '1' : '';
  const img = safeUrl(LOOK.chatImg);
  const dim = (LOOK.chatDim ?? 70) / 100;
  r.style.setProperty('--chatbg', img ? `linear-gradient(color-mix(in srgb, var(--bg2) ${Math.round(dim * 100)}%, transparent), color-mix(in srgb, var(--bg2) ${Math.round(dim * 100)}%, transparent)), url("${img}") center/cover fixed` : (CHAT_BGS[LOOK.chatBg] || 'none'));
  let st = document.getElementById('userCss'); if (!st) { st = document.createElement('style'); st.id = 'userCss'; document.head.append(st); }
  st.textContent = String(LOOK.css || '').slice(0, 8000);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', p.bg0);
}
let syncT = 0;
function syncSettings() {
  clearTimeout(syncT);
  syncT = setTimeout(() => { if (socket?.connected) api('settings:save', { settings: { look: LOOK, prefs: { notifyAll: prefs.notifyAll, sounds: prefs.sounds, noise: prefs.noise, nsMode: prefs.nsMode, outVol: prefs.outVol, sbVol: prefs.sbVol, notifSound: prefs.notifSound, notifVol: prefs.notifVol, shareQ: prefs.shareQ, camQ: prefs.camQ, shareAudio: prefs.shareAudio, keys: prefs.keys, pttOnly: prefs.pttOnly, showGame: prefs.showGame, clipAlways: prefs.clipAlways, groupClips: prefs.groupClips, voiceClip: prefs.voiceClip, upMbps: prefs.upMbps, shareAudioMode: prefs.shareAudioMode, clipWatched: prefs.clipWatched, customGames: prefs.customGames } } }); }, 800);
}
function saveLook() { LS.set('huddle_look', LOOK); applyLook(); applySizes(); syncSettings(); }
applyLook();

// =====================================================================
// Resizable layout: sidebar / member list widths, popovers, call panel
// =====================================================================
function applySizes() {
  const r = document.documentElement.style;
  r.setProperty('--sideW', Math.max(190, Math.min(440, LOOK.sideW || 248)) + 'px');
  r.setProperty('--memW', Math.max(180, Math.min(420, LOOK.memW || 240)) + 'px');
  r.setProperty('--callH', Math.max(180, Math.min(900, LOOK.callH || 420)) + 'px');
  r.zoom = (LOOK.zoom && LOOK.zoom !== 100) ? String(LOOK.zoom / 100) : '';
}
function startDrag(e, onMove, onDone) {
  e.preventDefault();
  const move = (ev) => onMove(ev);
  const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); document.body.classList.remove('dragging'); onDone?.(); };
  document.body.classList.add('dragging');
  window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
}
const zf = () => (LOOK.zoom || 100) / 100;
document.addEventListener('pointerdown', (e) => {
  const g = e.target.closest?.('[data-grip]'); if (!g) return;
  const kind = g.dataset.grip;
  if (kind === 'side') { const x0 = e.clientX, w0 = LOOK.sideW || 248; startDrag(e, (ev) => { LOOK.sideW = Math.round(Math.max(190, Math.min(440, w0 + (ev.clientX - x0) / zf()))); applySizes(); }, saveLook); }
  else if (kind === 'mem') { const x0 = e.clientX, w0 = LOOK.memW || 240; startDrag(e, (ev) => { LOOK.memW = Math.round(Math.max(180, Math.min(420, w0 - (ev.clientX - x0) / zf()))); applySizes(); }, saveLook); }
  else if (kind === 'call') { const y0 = e.clientY, h0 = $('#stage')?.getBoundingClientRect().height / zf() || 420; startDrag(e, (ev) => { LOOK.callH = Math.round(Math.max(180, Math.min(innerHeight / zf() - 200, h0 + (ev.clientY - y0) / zf()))); applySizes(); }, saveLook); }
  else if (kind === 'pop') {
    const p = g.closest('.pop'); if (!p) return;
    const r0 = p.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY, id = p.id;
    startDrag(e, (ev) => {
      const w = Math.max(260, Math.min(innerWidth - 24, (r0.width + (x0 - ev.clientX)) / zf())), h = Math.max(220, Math.min(innerHeight - 120, (r0.height + (y0 - ev.clientY)) / zf()));
      p.style.width = w + 'px'; p.style.height = h + 'px';
      (LOOK.pops ||= {})[id] = [Math.round(w), Math.round(h)];
    }, saveLook);
  }
});
document.addEventListener('dblclick', (e) => {
  const g = e.target.closest?.('[data-grip]'); if (!g) return;
  const k = g.dataset.grip;
  if (k === 'side') LOOK.sideW = 248; else if (k === 'mem') LOOK.memW = 240; else if (k === 'call') LOOK.callH = 420;
  else if (k === 'pop') { const p = g.closest('.pop'); if (p) { p.style.width = p.style.height = ''; delete (LOOK.pops || {})[p.id]; } }
  applySizes(); saveLook();
});
function sizePop(p) {
  if (!p) return;
  if (!p.querySelector(':scope > .popGrip')) { const g = document.createElement('div'); g.className = 'popGrip'; g.dataset.grip = 'pop'; g.title = 'Drag to resize · double-click to reset'; p.prepend(g); }
  const s = LOOK.pops?.[p.id]; if (s) { p.style.width = s[0] + 'px'; p.style.height = s[1] + 'px'; }
}
applySizes();

function lookTabHtml() {
  const p = PRESETS[LOOK.preset] || PRESETS.midnight;
  return `<h4 class="tabTitle">Theme</h4><div class="presets">${Object.entries(PRESETS).map(([k, t]) => `<button class="preset ${LOOK.preset === k ? 'on' : ''}" data-a="lookPreset" data-k="${k}" style="--p0:${t.bg0};--p1:${t.bg2};--p2:${t.bg4};--pa:${t.acc}"><i></i><span>${t.name}</span></button>`).join('')}</div>
    <div class="row2"><label class="field"><span>Accent color</span><div class="copyRow"><input type="color" class="colorIn" id="lkAcc" value="${hexOk(LOOK.accent) ? LOOK.accent : p.acc}"><button class="btn ghost sm" data-a="lookAccReset">Theme default</button></div></label>
    <label class="field"><span>Font</span><select class="input" id="lkFont">${Object.keys(FONTS).map((f) => `<option ${LOOK.font === f ? 'selected' : ''}>${f}</option>`).join('')}</select></label></div>
    <div class="row2"><label class="field"><span>Chat text size <b id="lkSizeV">${LOOK.size}px</b></span><input type="range" min="12" max="22" id="lkSize" value="${LOOK.size}"></label>
    <label class="field"><span>Roundness <b id="lkRadV">${LOOK.radius}px</b></span><input type="range" min="0" max="24" id="lkRad" value="${LOOK.radius}"></label></div>
    <div class="row2"><label class="field"><span>Message layout</span><div class="seg">${[['cozy', 'Cozy'], ['compact', 'Compact']].map(([k, l]) => `<button class="${LOOK.density === k ? 'on' : ''}" data-a="lookSet" data-key="density" data-v="${k}">${l}</button>`).join('')}</div></label>
    <label class="field"><span>Avatar shape</span><div class="seg">${[['circle', 'Circle'], ['squircle', 'Squircle'], ['square', 'Square']].map(([k, l]) => `<button class="${LOOK.avShape === k ? 'on' : ''}" data-a="lookSet" data-key="avShape" data-v="${k}">${l}</button>`).join('')}</div></label></div>
    <label class="check"><input type="checkbox" id="lkAnim" ${LOOK.anim ? 'checked' : ''}> Animations (message pop-ins, glows, effects)</label>
    <hr class="s"><h4 class="tabTitle">Layout &amp; size</h4>
    <div class="row2"><label class="field"><span>App size <b id="lkZoomV">${LOOK.zoom || 100}%</b></span><input type="range" min="75" max="140" step="5" id="lkZoom" value="${LOOK.zoom || 100}"></label>
    <label class="field"><span>Sidebar width <b id="lkSideV">${LOOK.sideW || 248}px</b></span><input type="range" min="190" max="440" step="2" id="lkSide" value="${LOOK.sideW || 248}"></label></div>
    <p class="muted" style="margin-top:-6px">Tip: drag the edge of the sidebar, member list, GIF/emoji pickers, soundboard or call window to resize them. Double-click an edge to reset.</p>
    <div class="acts" style="justify-content:flex-start;margin-top:0"><button class="btn ghost sm" data-a="layoutReset">Reset all sizes</button></div>
    <hr class="s"><h4 class="tabTitle">Chat background</h4><div class="bgs">${Object.keys(CHAT_BGS).map((k) => `<button class="bgOpt ${!LOOK.chatImg && LOOK.chatBg === k ? 'on' : ''}" data-a="lookBg" data-k="${k}" style="background:${CHAT_BGS[k] || 'var(--bg2)'}, var(--bg2)">${k}</button>`).join('')}<button class="bgOpt ${LOOK.chatImg ? 'on' : ''}" data-a="lookBgImg" style="${safeUrl(LOOK.chatImg) ? `background:url('${safeUrl(LOOK.chatImg)}') center/cover` : ''}">${LOOK.chatImg ? 'your image' : '+ image'}</button></div>
    ${LOOK.chatImg ? `<label class="field" style="margin-top:12px"><span>Image dimming <b id="lkDimV">${LOOK.chatDim}%</b></span><input type="range" min="0" max="95" id="lkDim" value="${LOOK.chatDim}"></label>` : ''}
    <hr class="s"><details><summary class="tabTitle" style="cursor:pointer">Advanced: custom CSS</summary><p class="muted">Only changes how Huddle looks for you. Example: <code>.msg .mc { letter-spacing: .02em }</code></p><textarea class="input" id="lkCss" rows="5" spellcheck="false" style="font:13px ui-monospace,Consolas,monospace">${esc(LOOK.css)}</textarea></details>
    <div class="acts" style="justify-content:flex-start"><button class="btn ghost" data-a="lookReset">Reset appearance</button></div>`;
}
function bindLookTab(w) {
  $('#lkAcc', w).oninput = (e) => { LOOK.accent = e.target.value; saveLook(); };
  $('#lkFont', w).onchange = (e) => { LOOK.font = e.target.value; saveLook(); };
  $('#lkSize', w).oninput = (e) => { LOOK.size = +e.target.value; $('#lkSizeV').textContent = e.target.value + 'px'; saveLook(); };
  $('#lkRad', w).oninput = (e) => { LOOK.radius = +e.target.value; $('#lkRadV').textContent = e.target.value + 'px'; saveLook(); };
  $('#lkAnim', w).onchange = (e) => { LOOK.anim = e.target.checked; saveLook(); };
  let zT = 0; $('#lkZoom', w).oninput = (e) => { $('#lkZoomV').textContent = e.target.value + '%'; clearTimeout(zT); zT = setTimeout(() => { LOOK.zoom = +e.target.value; saveLook(); }, 250); };
  $('#lkSide', w).oninput = (e) => { LOOK.sideW = +e.target.value; $('#lkSideV').textContent = e.target.value + 'px'; applySizes(); clearTimeout(zT); zT = setTimeout(saveLook, 300); };
  const dim = $('#lkDim', w); if (dim) dim.oninput = (e) => { LOOK.chatDim = +e.target.value; $('#lkDimV').textContent = e.target.value + '%'; saveLook(); };
  const css = $('#lkCss', w); let t = 0; css.oninput = () => { clearTimeout(t); t = setTimeout(() => { LOOK.css = css.value; saveLook(); }, 400); };
}

// =====================================================================
// Profile (banner, bio, colors, decoration, name effect)
// =====================================================================
function profileCardHtml(u) {
  const a = hexOk(u.theme?.a) ? u.theme.a : (hexOk(u.color) ? u.color : '#5865f2');
  const b = hexOk(u.theme?.b) ? u.theme.b : 'var(--bg1)';
  const ban = safeUrl(u.banner);
  const bg = safeUrl(u.bg);
  return `<div class="pcard ${bg ? 'hasBg' : ''}" style="--pa:${a};--pb:${b}${bg ? `;--pbg:url('${bg}')` : ''}"><div class="banner" style="${ban ? `background:url('${ban}') center/cover` : `background:linear-gradient(135deg, ${a}, ${b})`}"></div>
    <div class="body">${av(u, { dot: true })}<h4>${nameHtml(u)}</h4><div class="u">@${esc(u.username)}</div>
    ${u.status ? `<div class="s">${esc(u.status)}</div>` : ''}${u.activity ? `<div class="pcAct"><div class="pk">Playing a game</div><div class="pr">${I.game}<div><b>${esc(u.activity.name)}</b><span>for <span class="pt" data-uid="${u.id}">${actText(u.activity)}</span></span></div></div></div>` : ''}${u.bio ? `<div class="bio"><b>About me</b><p>${fmt(u.bio)}</p></div>` : ''}</div></div>`;
}
let draftProfile = null;
function profileTabHtml(me) {
  draftProfile = { displayName: me.displayName, status: me.status || '', bio: me.bio || '', color: me.color, banner: me.banner || null, avatar: me.avatar || null, decoration: me.decoration || '', theme: { a: me.theme?.a || me.color || '#5865f2', b: me.theme?.b || '#13161d', nameStyle: me.theme?.nameStyle || 'solid' } };
  return `<div class="profGrid"><div>
    <div class="mediaRows">
      ${[['avatar', 'Avatar', 'avatarUp', 'avatarRm'], ['banner', 'Banner', 'bannerUp', 'bannerRm'], ['bg', 'Profile background', 'bgUp', 'bgRm']].map(([f, l, up, rm]) => `<div class="mediaRow"><div class="mThumb ${f}">${f === 'avatar' ? av(me, { noDeco: true }) : safeUrl(me[f]) ? `<img src="${safeUrl(me[f])}" alt="">` : '<span>none</span>'}</div><b>${l}</b><div class="btnRow"><button class="btn ghost sm" data-a="${up}">Upload</button><button class="btn ghost sm" data-a="pickGif" data-f="${f}" data-l="${l.toLowerCase()}">★ GIF</button>${me[f] ? `<button class="btn ghost sm" data-a="${rm}">Remove</button>` : ''}</div></div>`).join('')}
    </div>
    <p class="muted">GIFs work everywhere, and cropping keeps them animated.</p>
    <label class="field"><span>Literature Club looks</span><div class="looks">${PROFILE_LOOKS.map((l) => `<button class="lookBtn" data-a="pfLook" data-k="${l.k}" style="--la:${l.theme.a};--lb:${l.theme.b};--lc:${l.color}"><i>${l.icon}</i><b>${l.label}</b></button>`).join('')}</div></label>
    <label class="field"><span>Display name</span><input class="input" id="pfName" maxlength="32" value="${esc(me.displayName)}"></label>
    <label class="field"><span>Status</span><input class="input" id="pfStatus" maxlength="80" value="${esc(me.status || '')}" placeholder="🎮 Playing something? Busy?"></label>
    <label class="field"><span>About me</span><textarea class="input" id="pfBio" maxlength="300" rows="3" placeholder="Tell your friends something">${esc(me.bio || '')}</textarea></label>
    <div class="row2"><label class="field"><span>Profile color 1</span><input type="color" class="colorIn" id="pfA" value="${draftProfile.theme.a}"></label><label class="field"><span>Profile color 2</span><input type="color" class="colorIn" id="pfB" value="${hexOk(draftProfile.theme.b) ? draftProfile.theme.b : '#13161d'}"></label></div>
    <label class="field"><span>Name color</span><div class="swatches">${['#5865f2', '#eb459e', '#3ddc97', '#fee75c', '#ff5468', '#faa61a', '#00b0f4', '#9b59b6', '#e67e22', '#e8eaf0'].map((c) => `<button type="button" class="sw ${me.color === c ? 'on' : ''}" style="background:${c}" data-a="pfColor" data-c="${c}" title="${c}"></button>`).join('')}<input type="color" class="colorIn small" id="pfColor" value="${hexOk(me.color) ? me.color : '#5865f2'}" title="Custom color"></div></label>
    <label class="field"><span>Name effect</span><div class="chips">${NAME_STYLES.map(([k, l]) => `<button class="chip ${draftProfile.theme.nameStyle === k ? 'on' : ''}" data-a="pfNameStyle" data-k="${k}">${l}</button>`).join('')}</div></label>
    <label class="field"><span>Avatar decoration</span><div class="decos">${DECOS.map(([k, l]) => `<button class="decoOpt ${draftProfile.decoration === k ? 'on' : ''}" data-a="pfDeco" data-k="${k}" title="${l}">${av({ ...me, decoration: k || null })}<span>${l}</span></button>`).join('')}</div></label>
    <button class="btn" data-a="pfSave">Save profile</button>
  </div><div class="previewCol"><div class="tabTitle">Preview</div><div id="pfPreview" class="pfPreview"></div></div></div>`;
}
function renderProfilePreview() {
  const me = S.users.get(S.me.id) || S.me;
  const u = { ...me, ...draftProfile, theme: { ...draftProfile.theme } };
  const el = $('#pfPreview'); if (el) el.innerHTML = profileCardHtml(u);
}
function bindProfileTab(w) {
  const upd = () => {
    draftProfile.displayName = $('#pfName', w).value; draftProfile.status = $('#pfStatus', w).value; draftProfile.bio = $('#pfBio', w).value;
    draftProfile.theme.a = $('#pfA', w).value; draftProfile.theme.b = $('#pfB', w).value; renderProfilePreview();
  };
  for (const id of ['#pfName', '#pfStatus', '#pfBio', '#pfA', '#pfB']) $(id, w).oninput = upd;
  $('#pfColor', w).oninput = (e) => { draftProfile.color = e.target.value; renderProfilePreview(); };
  renderProfilePreview();
}
async function saveProfile() {
  const d = draftProfile; if (!d) return;
  const r = await call('profile:update', { displayName: d.displayName, status: d.status, bio: d.bio, color: d.color, decoration: d.decoration || null, theme: d.theme });
  if (r.user) { toast('Profile saved ✨'); S.users.set(S.me.id, { ...S.users.get(S.me.id), ...r.user, online: true }); }
}

// =====================================================================
// Effects: confetti / fireworks / hearts / snow + super reaction bursts
// =====================================================================
function runEffect(kind) {
  if (!LOOK.anim) return;
  const cv = document.createElement('canvas'); cv.className = 'fxCanvas'; document.body.append(cv);
  const dpr = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
  const g = cv.getContext('2d'); g.scale(dpr, dpr);
  const W = innerWidth, H = innerHeight, cols = ['#3ddc97', '#ff5468', '#fee75c', '#00b0f4', '#eb459e', '#faa61a', '#9b59b6', getComputedStyle(document.documentElement).getPropertyValue('--acc').trim() || '#fff'];
  const P = []; const rnd = (a, b) => a + Math.random() * (b - a);
  const add = (n, fn) => { for (let i = 0; i < n; i++) P.push(fn(i)); };
  if (kind === 'confetti') add(180, () => ({ x: rnd(0, W), y: rnd(-H * 0.6, -10), vx: rnd(-1.5, 1.5), vy: rnd(2, 5), r: rnd(0, 6.28), vr: rnd(-0.2, 0.2), w: rnd(6, 11), h: rnd(3, 6), c: cols[Math.floor(rnd(0, cols.length))], t: 'rect' }));
  if (kind === 'snow') add(140, () => ({ x: rnd(0, W), y: rnd(-H, 0), vx: rnd(-0.6, 0.6), vy: rnd(0.8, 2.2), s: rnd(1.5, 4.5), c: '#ffffff', t: 'dot' }));
  if (kind === 'hearts') add(60, () => ({ x: rnd(0, W), y: H + rnd(0, H * 0.5), vx: rnd(-0.5, 0.5), vy: -rnd(1.8, 4), s: rnd(16, 34), t: 'txt', ch: ['💖', '💕', '❤️', '💗', '💘'][Math.floor(rnd(0, 5))] }));
  if (kind === 'fireworks') for (let b = 0; b < 6; b++) { const cx = rnd(W * 0.15, W * 0.85), cy = rnd(H * 0.15, H * 0.5), c = cols[b % cols.length], d = b * 18; add(60, (i) => { const a = (i / 60) * 6.28, sp = rnd(2, 5.5); return { x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, s: 2.4, c, t: 'spark', delay: d, life: 1 }; }); }
  let f = 0;
  const step = () => {
    f++; g.clearRect(0, 0, W, H);
    for (const p of P) {
      if (p.delay && f < p.delay) continue;
      if (p.t === 'spark') { p.vy += 0.05; p.vx *= 0.985; p.vy *= 0.985; p.life -= 0.012; } else if (p.t === 'rect') { p.vy += 0.03; p.r += p.vr; }
      p.x += p.vx; p.y += p.vy;
      if (p.t === 'rect') { g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); g.restore(); }
      else if (p.t === 'dot') { g.fillStyle = p.c; g.globalAlpha = 0.85; g.beginPath(); g.arc(p.x + Math.sin((f + p.s * 40) / 30) * 1.5, p.y, p.s, 0, 6.28); g.fill(); g.globalAlpha = 1; }
      else if (p.t === 'txt') { g.font = `${p.s}px serif`; g.fillText(p.ch, p.x, p.y); }
      else if (p.t === 'spark' && p.life > 0) { g.globalAlpha = Math.max(0, p.life); g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, p.s, 0, 6.28); g.fill(); g.globalAlpha = 1; }
    }
    if (f < 260) requestAnimationFrame(step); else cv.remove();
  };
  requestAnimationFrame(step);
}
function burstAt(messageId, emoji) {
  if (!LOOK.anim) return;
  const m = document.getElementById('m' + messageId); if (!m) return;
  const r = (m.querySelector('.reacts') || m).getBoundingClientRect();
  const layer = document.createElement('div'); layer.className = 'burstLayer'; layer.style.left = (r.left + 30) + 'px'; layer.style.top = (r.top + r.height / 2) + 'px';
  const inner = emojiHtml(emoji);
  for (let i = 0; i < 16; i++) {
    const s = document.createElement('span'); s.className = 'burstP'; s.innerHTML = inner;
    const a = (i / 16) * Math.PI * 2, d = 60 + Math.random() * 70;
    s.style.setProperty('--dx', Math.cos(a) * d + 'px'); s.style.setProperty('--dy', Math.sin(a) * d - 30 + 'px'); s.style.animationDelay = (Math.random() * 0.12) + 's';
    layer.append(s);
  }
  const ring = document.createElement('i'); ring.className = 'burstRing'; layer.append(ring);
  document.body.append(layer); setTimeout(() => layer.remove(), 1400);
  m.classList.add('superHit'); setTimeout(() => m.classList.remove('superHit'), 900);
}

// =====================================================================
// Soundboard
// =====================================================================
// Every soundboard clip that's playing, so volume changes / deafen / hang up affect it right away
const SB_PLAYING = new Set();
const sbLevel = () => (V.deafened ? 0 : (prefs.sbVol ?? 0.6));
function sbApply() { const v = sbLevel(); for (const x of SB_PLAYING) { if (x.g) x.g.gain.setTargetAtTime(v, x.g.context.currentTime, 0.03); else x.a.volume = Math.min(1, v); } }
function stopSounds() { for (const x of SB_PLAYING) { try { x.a.pause(); x.a.removeAttribute('src'); x.a.load(); x.src?.disconnect(); x.g?.disconnect(); } catch {} } SB_PLAYING.clear(); $$('.sbToast').forEach((t) => t.remove()); }
function playSound(url, label) {
  if (!V.channelId || V.deafened || !safeUrl(url)) return;
  const vol = sbLevel(); if (vol <= 0) return;
  const a = new Audio(url); const x = { a };
  try { // route through a gain node so the soundboard can go up to 200%
    const ctx = audioCtx(); x.src = ctx.createMediaElementSource(a); x.g = ctx.createGain(); x.g.gain.value = vol;
    x.src.connect(x.g).connect(ctx.destination);
  } catch { a.volume = Math.min(1, vol); }
  SB_PLAYING.add(x);
  a.onended = a.onerror = () => { SB_PLAYING.delete(x); try { x.src?.disconnect(); x.g?.disconnect(); } catch {} };
  if (prefs.spkId && a.setSinkId) a.setSinkId(prefs.spkId).catch(() => {});
  a.play().catch(() => {});
  if (label) { const t = document.createElement('div'); t.className = 'toast sbToast'; t.textContent = label; $('#toasts').append(t); setTimeout(() => t.remove(), 2500); }
}
function soundPop() {
  $('#sbPop')?.remove();
  const g = S.guilds.get(V.guildId); if (!g) return;
  const stage = $('#stage'); if (!stage) return;
  const p = document.createElement('div'); p.className = 'pop sbPop'; p.id = 'sbPop';
  const sounds = g.sounds || [];
  p.innerHTML = `<div class="popHead"><b>Soundboard</b><input class="input" id="sbQ" placeholder="Search ${sounds.length} sound${sounds.length === 1 ? '' : 's'}…" autocomplete="off"><button class="btn ghost sm" data-a="soundUp">+ Add</button></div>
    <div class="sbGrid" id="sbGrid"></div>
    <div class="sbVol" title="Only changes how loud the soundboard is for you">${I.vol}<input type="range" min="0" max="200" step="5" id="sbVolR" value="${Math.round((prefs.sbVol ?? 0.6) * 100)}"><b id="sbVolV">${Math.round((prefs.sbVol ?? 0.6) * 100)}%</b><button class="iconBtn" data-a="sbStop" title="Stop all sounds">⏹</button><button class="iconBtn" data-a="sbMute" title="Mute soundboard">${(prefs.sbVol ?? 0.6) > 0 ? '🔈' : '🔇'}</button></div>`;
  stage.append(p); sizePop(p);
  $('#sbVolR').oninput = (e) => { prefs.sbVol = e.target.value / 100; $('#sbVolV').textContent = e.target.value + '%'; $('#sbPop [data-a=sbMute]').textContent = +e.target.value ? '🔈' : '🔇'; sbApply(); savePrefs(); };
  const draw = () => {
    const q = $('#sbQ').value.trim().toLowerCase();
    const list = sounds.filter((x) => !q || x.name.toLowerCase().includes(q) || (x.emoji || '').includes(q));
    $('#sbGrid').innerHTML = list.map((x) => `<button class="sbBtn" data-a="soundPlay" data-id="${x.id}" title="Play ${esc(x.name)} for everyone"><span>${esc(x.emoji || '🔊')}</span>${esc(x.name)}</button>`).join('')
      || (sounds.length ? `<div class="gifEmpty">No sounds match “${esc(q)}”.</div>` : '<div class="gifEmpty">No sounds yet.<br>Add an airhorn, a bruh, a rimshot… anyone in voice hears it.</div>');
  };
  $('#sbQ').oninput = draw;
  $('#sbQ').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); $('#sbGrid .sbBtn')?.click(); } else if (e.key === 'Escape') p.remove(); };
  draw(); setTimeout(() => $('#sbQ')?.focus(), 30);
}
function soundAddModal() {
  const gid = V.guildId || S.view.guildId; if (!gid) return;
  pickFiles('audio/*', false, async ([f]) => {
    if (!f) return;
    if (f.size > 2 * 1048576) return toast('Keep sounds under 2 MB (a few seconds)');
    let up; try { up = await uploadFile(f); } catch (e) { return toast(e.message); }
    const w = modal(`<h3>Add to soundboard</h3><p class="sub">${esc(f.name)}</p><form id="sbForm"><div class="row2"><label class="field"><span>Name</span><input class="input" id="sbName" maxlength="30" value="${esc(f.name.replace(/\.[a-z0-9]+$/i, '').slice(0, 30))}"></label><label class="field"><span>Emoji</span><input class="input" id="sbEmoji" maxlength="8" value="🔊"></label></div>
      <div class="acts"><button type="button" class="btn ghost" data-a="soundPreview" data-url="${safeUrl(up.url)}">▶ Preview</button><button type="button" class="btn ghost" data-a="closeModal">Cancel</button><button class="btn">Add</button></div></form>`);
    $('#sbForm', w).onsubmit = async (e) => { e.preventDefault(); const r = await call('sound:add', { guildId: gid, name: $('#sbName').value, emoji: $('#sbEmoji').value, url: up.url }); if (!r.error) { closeModal(); toast('Sound added 🔊'); } };
  });
}
function emojiAddFlow() {
  const gid = S.view.guildId; if (!gid) return;
  pickFiles('image/png,image/gif,image/webp,image/jpeg', true, async (files) => {
    for (const f of files) {
      if (f.size > 1048576) { toast(`${f.name}: emoji must be under 1 MB`); continue; }
      let up; try { up = await uploadFile(f); } catch (e) { toast(e.message); continue; }
      const name = f.name.replace(/\.[a-z0-9]+$/i, '').toLowerCase().replace(/[^a-z0-9_]/g, '_').replace(/^_+|_+$/g, '').slice(0, 32) || 'emoji';
      const r = await call('emoji:add', { guildId: gid, name: name.length < 2 ? name + '_e' : name, url: up.url });
      if (!r.error) toast(`Added :${name}:`);
    }
    setTimeout(guildSettings, 250);
  });
}

// =====================================================================
// Group DMs
// =====================================================================
function pickPeopleModal({ title, sub, exclude = [], cta, onPick, withName }) {
  const people = [...S.users.values()].filter((u) => u.id !== S.me.id && !exclude.includes(u.id)).sort((a, b) => a.displayName.localeCompare(b.displayName));
  const sel = new Set();
  const w = modal(`<h3>${esc(title)}</h3><p class="sub">${esc(sub)}</p>
    <input class="input" id="ppQ" placeholder="Search friends">
    <div class="ppList" id="ppList"></div>
    <div class="copyRow" style="margin-top:10px"><input class="input" id="ppUser" placeholder="Or add by username"><button class="btn ghost" id="ppFind">Add</button></div>
    ${withName ? '<label class="field hidden" id="ppNameWrap" style="margin-top:12px"><span>Group name (optional)</span><input class="input" id="ppName" maxlength="50" placeholder="The Squad"></label>' : ''}
    <div class="acts"><button class="btn ghost" data-a="closeModal">Cancel</button><button class="btn" id="ppGo" disabled>${esc(cta(0))}</button></div>`);
  const draw = () => {
    const q = $('#ppQ', w).value.toLowerCase();
    $('#ppList', w).innerHTML = people.filter((u) => !q || u.displayName.toLowerCase().includes(q) || u.username.includes(q)).map((u) => `<label class="ppRow ${sel.has(u.id) ? 'on' : ''}"><input type="checkbox" data-pp="${u.id}" ${sel.has(u.id) ? 'checked' : ''}>${av(u, { dot: true })}<div><b>${esc(u.displayName)}</b><span>@${esc(u.username)}</span></div></label>`).join('') || '<p class="muted">Nobody here yet. Add someone by username below.</p>';
    $('#ppGo', w).disabled = !sel.size; $('#ppGo', w).textContent = cta(sel.size);
    $('#ppNameWrap', w)?.classList.toggle('hidden', sel.size < 2);
  };
  $('#ppQ', w).oninput = draw;
  $('#ppList', w).onchange = (e) => { const id = +e.target.dataset.pp; if (!id) return; e.target.checked ? sel.add(id) : sel.delete(id); draw(); };
  $('#ppFind', w).onclick = async () => { const r = await call('user:find', { username: $('#ppUser', w).value }); if (r.user && r.user.id !== S.me.id) { S.users.set(r.user.id, r.user); if (!people.some((p) => p.id === r.user.id)) people.unshift(r.user); sel.add(r.user.id); $('#ppUser', w).value = ''; draw(); } };
  $('#ppGo', w).onclick = () => onPick([...sel], $('#ppName', w)?.value || '');
  draw();
}
function newDmModal() {
  pickPeopleModal({ title: 'New message', sub: 'Pick one friend for a DM, or several for a group chat.', withName: true,
    cta: (n) => n === 0 ? 'Pick friends' : n === 1 ? 'Message' : `Create group (${n + 1} people)`,
    onPick: async (ids, name) => {
      if (ids.length === 1) return openDm(ids[0]);
      const r = await call('group:create', { userIds: ids, name });
      if (r.dm) { S.dms.set(r.dm.id, r.dm); closeModal(); go({ home: true, channelId: r.dm.id }); }
    } });
}
function groupAddModal(c) {
  pickPeopleModal({ title: `Add to ${chanTitle(c)}`, sub: 'Everyone added can see the whole chat history.', exclude: c.members,
    cta: (n) => n ? `Add ${n}` : 'Pick friends',
    onPick: async (ids) => { const r = await call('group:add', { channelId: c.id, userIds: ids }); if (r.dm) { S.dms.set(r.dm.id, r.dm); closeModal(); renderAll(); } } });
}
function groupSettingsModal(c) {
  const w = modal(`<h3>Group settings</h3><p class="sub">${c.members.length} members</p>
    <div class="avEdit">${groupAv(c, 'xl')}<div class="btnRow"><button class="btn ghost sm" data-a="groupIconUp" data-id="${c.id}">Upload icon</button>${c.icon ? `<button class="btn ghost sm" data-a="groupIconRm" data-id="${c.id}">Remove</button>` : ''}</div></div>
    <form id="gsnForm"><label class="field"><span>Group name</span><div class="copyRow"><input class="input" id="gsnName" maxlength="50" value="${esc(c.name || '')}" placeholder="${esc(chanTitle({ ...c, name: '' }))}"><button class="btn">Save</button></div></label></form>
    <div class="tabTitle">Members</div><div class="ppList">${c.members.map(user).map((u) => `<div class="ppRow">${av(u, { dot: true })}<div><b>${esc(u.displayName)} ${u.id === c.ownerId ? '👑' : ''}</b><span>@${esc(u.username)}</span></div></div>`).join('')}</div>
    <hr class="s"><div class="acts" style="justify-content:space-between"><button class="btn danger" data-a="groupLeave" data-id="${c.id}">Leave group</button><div style="display:flex;gap:10px"><button class="btn ghost" data-a="groupAdd" data-id="${c.id}">Add friends</button><button class="btn ghost" data-a="closeModal">Close</button></div></div>`);
  $('#gsnForm', w).onsubmit = async (e) => { e.preventDefault(); const r = await call('group:update', { channelId: c.id, name: $('#gsnName').value }); if (r.dm) { S.dms.set(r.dm.id, r.dm); toast('Saved'); renderAll(); } };
}


// =====================================================================
// Image cropper (avatars, banners, server & group icons)
// =====================================================================
function cropImage(file, { aspect = 1, outW = 512, outH = 512, round = true, title = 'Crop your picture' } = {}) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onerror = () => { URL.revokeObjectURL(url); toast('Couldn\'t open that image'); resolve(null); };
    img.onload = () => {
      const isGif = /gif/i.test(file.type);
      const VW = Math.min(aspect >= 1.5 ? 520 : 340, innerWidth - 80), VH = VW;
      const boxW = aspect >= 1 ? VW : Math.round(VH * aspect), boxH = aspect >= 1 ? Math.round(VW / aspect) : VH;
      const w = modal(`<h3>${esc(title)}</h3><p class="sub">Drag to move · scroll or use the slider to zoom</p>
        <div class="cropWrap" style="width:${boxW + 40}px;height:${boxH + 40}px"><canvas id="cropCv" width="${boxW + 40}" height="${boxH + 40}"></canvas></div>
        <div class="cropZoom"><span>－</span><input type="range" id="cropZ" min="1" max="4" step="0.01" value="1"><span>＋</span></div>
        ${isGif ? '<p class="muted">✨ Animated GIF: your crop keeps the animation.</p><div class="gmProg hidden" id="cropProg"><i></i><span>Cropping your GIF…</span></div>' : ''}
        <div class="acts">${isGif ? '<button class="btn ghost" id="cropGif">Use whole GIF</button>' : ''}<button class="btn ghost" id="cropNo">Cancel</button><button class="btn" id="cropOk">Apply</button></div>`, 'cropModal');
      const cv = $('#cropCv', w), g = cv.getContext('2d'), pad = 20;
      const base = Math.max(boxW / img.width, boxH / img.height);
      let z = 1, ox = (boxW - img.width * base) / 2, oy = (boxH - img.height * base) / 2;
      const clamp = () => { const sw = img.width * base * z, sh = img.height * base * z; ox = Math.min(0, Math.max(boxW - sw, ox)); oy = Math.min(0, Math.max(boxH - sh, oy)); };
      const draw = () => {
        clamp();
        g.clearRect(0, 0, cv.width, cv.height);
        g.drawImage(img, pad + ox, pad + oy, img.width * base * z, img.height * base * z);
        g.save(); g.fillStyle = 'rgba(0,0,0,.62)'; g.beginPath(); g.rect(0, 0, cv.width, cv.height);
        if (round) g.ellipse(pad + boxW / 2, pad + boxH / 2, boxW / 2, boxH / 2, 0, 0, Math.PI * 2, true); else g.rect(pad + boxW, pad, -boxW, boxH);
        g.fill('evenodd'); g.restore();
        g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 2; g.beginPath();
        if (round) g.ellipse(pad + boxW / 2, pad + boxH / 2, boxW / 2, boxH / 2, 0, 0, Math.PI * 2); else g.rect(pad, pad, boxW, boxH);
        g.stroke();
      };
      const zoomTo = (nz, cx = boxW / 2, cy = boxH / 2) => { nz = Math.max(1, Math.min(4, nz)); const k = nz / z; ox = cx - (cx - ox) * k; oy = cy - (cy - oy) * k; z = nz; $('#cropZ', w).value = z; draw(); };
      let drag = null;
      cv.onpointerdown = (e) => { drag = { x: e.clientX, y: e.clientY, ox, oy }; cv.setPointerCapture(e.pointerId); };
      cv.onpointermove = (e) => { if (!drag) return; ox = drag.ox + (e.clientX - drag.x); oy = drag.oy + (e.clientY - drag.y); draw(); };
      cv.onpointerup = () => { drag = null; };
      cv.onwheel = (e) => { e.preventDefault(); const r = cv.getBoundingClientRect(); zoomTo(z * (e.deltaY < 0 ? 1.08 : 0.93), e.clientX - r.left - pad, e.clientY - r.top - pad); };
      $('#cropZ', w).oninput = (e) => zoomTo(+e.target.value);
      let done = false;
      const finish = (v) => { if (done) return; done = true; URL.revokeObjectURL(url); resolve(v); closeModal(); };
      w._onClose = () => { if (!done) { done = true; URL.revokeObjectURL(url); resolve(null); } };
      $('#cropNo', w).onclick = () => finish(null);
      const gifBtn = $('#cropGif', w); if (gifBtn) gifBtn.onclick = () => finish(file);
      $('#cropOk', w).onclick = async () => {
        const s0 = base * z;
        if (isGif) {
          $('#cropOk', w).disabled = true; $('#cropProg', w)?.classList.remove('hidden');
          try { finish(await cropGifAnimated(file, { sx: -ox / s0, sy: -oy / s0, sw: boxW / s0, sh: boxH / s0 }, Math.min(outW, round ? 320 : 720), Math.min(outH, round ? 320 : 240), (f) => { const b = $('#cropProg i', w); if (b) b.style.width = Math.round(f * 100) + '%'; })); }
          catch (e) { toast('Couldn\'t crop that GIF, using it as-is'); finish(file); }
          return;
        }
        const out = document.createElement('canvas'); out.width = outW; out.height = outH;
        const o = out.getContext('2d'); o.imageSmoothingQuality = 'high';
        const s = base * z; // screen px per image px
        o.drawImage(img, -ox / s, -oy / s, boxW / s, boxH / s, 0, 0, outW, outH);
        const type = round ? 'image/png' : 'image/jpeg';
        out.toBlob((bl) => finish(bl ? new File([bl], (file.name || 'image').replace(/\.[a-z0-9]+$/i, '') + (round ? '.png' : '.jpg'), { type }) : null), type, 0.92);
      };
      draw();
    };
    img.src = url;
  });
}
// Crop every frame of an animated GIF and re-encode it, so the crop keeps moving
async function cropGifAnimated(file, r, W, H, onProg) {
  const { parseGIF, decompressFrames, GIFEncoder, quantize, applyPalette } = await loadGifkit();
  const gif = parseGIF(await file.arrayBuffer()); const fr = decompressFrames(gif, true);
  if (fr.length < 2) throw new Error('not animated');
  const GW = gif.lsd.width, GH = gif.lsd.height;
  const full = document.createElement('canvas'); full.width = GW; full.height = GH; const fc = full.getContext('2d');
  const patch = document.createElement('canvas'); const pc = patch.getContext('2d');
  const out = document.createElement('canvas'); out.width = W; out.height = H; const oc = out.getContext('2d', { willReadFrequently: true });
  const enc = GIFEncoder(); const list = fr.slice(0, 150);
  for (let i = 0; i < list.length; i++) {
    const f = list[i], { width: pw, height: ph, left, top } = f.dims;
    const restore = f.disposalType === 3 ? fc.getImageData(0, 0, GW, GH) : null;
    patch.width = pw; patch.height = ph; pc.putImageData(new ImageData(f.patch, pw, ph), 0, 0); fc.drawImage(patch, left, top);
    oc.clearRect(0, 0, W, H); oc.drawImage(full, r.sx, r.sy, r.sw, r.sh, 0, 0, W, H);
    const { data } = oc.getImageData(0, 0, W, H); const pal = quantize(data, 256, { format: 'rgb565' });
    enc.writeFrame(applyPalette(data, pal, 'rgb565'), W, H, { palette: pal, delay: Math.max(20, f.delay || 100) });
    if (f.disposalType === 2) fc.clearRect(left, top, pw, ph); else if (restore) fc.putImageData(restore, 0, 0);
    onProg?.((i + 1) / list.length); if (i % 4 === 3) await new Promise((res) => setTimeout(res, 0));
  }
  enc.finish();
  return new File([enc.bytes()], (file.name || 'image').replace(/\.[a-z0-9]+$/i, '') + '-crop.gif', { type: 'image/gif' });
}
// Choose a GIF for avatar / banner / background: from your ★ favorites or GIF search
function gifChooser(field, label) {
  let tab = 'favs', q = '', results = [];
  const w = modal(`<h3>Pick a GIF for your ${esc(label)}</h3><p class="sub">From your saved GIFs${CONFIG.gifSearch ? ' or GIF search' : ''}. Tip: “Upload” lets you crop your own.</p>
    <div class="seg" id="gcTabs"><button class="on" data-t="favs">★ My GIFs</button>${CONFIG.gifSearch ? '<button data-t="search">Search</button>' : ''}</div>
    <input class="input hidden" id="gcQ" placeholder="Search GIFs" autocomplete="off"><div class="gcGrid gifGrid" id="gcGrid"></div>
    <div class="acts"><button class="btn ghost" data-a="closeModal">Cancel</button></div>`, 'gcModal');
  const draw = () => {
    const list = tab === 'favs' ? S.gifs.map((g) => ({ url: g.url, preview: g.url })) : results;
    $('#gcGrid', w).innerHTML = list.map((g) => `<div class="g" data-pick="${safeUrl(g.url)}"><img src="${safeUrl(g.preview || g.url)}" loading="lazy" alt=""></div>`).join('')
      || `<div class="gifEmpty">${tab === 'favs' ? 'No saved GIFs yet. Star some in the GIF picker, or use Search.' : q ? 'Nothing found.' : 'Type to search.'}</div>`;
  };
  $('#gcTabs', w).onclick = (e) => { const t = e.target.closest('[data-t]')?.dataset.t; if (!t) return; tab = t; $$('#gcTabs button', w).forEach((b) => b.classList.toggle('on', b.dataset.t === t)); $('#gcQ', w).classList.toggle('hidden', t !== 'search'); if (t === 'search') { $('#gcQ', w).focus(); if (!results.length) gifFetch('', 1).then((j) => { results = j.results || []; draw(); }); } draw(); };
  let t0 = 0; $('#gcQ', w).oninput = (e) => { clearTimeout(t0); t0 = setTimeout(async () => { q = e.target.value.trim(); const j = await gifFetch(q, 1); results = j.results || []; draw(); }, 300); };
  $('#gcGrid', w).onclick = async (e) => { const url = e.target.closest('[data-pick]')?.dataset.pick; if (!url) return; const r = await call('profile:update', { [field]: url }); if (r.user) { S.users.set(S.me.id, { ...S.users.get(S.me.id), ...r.user, online: true }); toast('Looking good ✨'); settingsModal('profile'); } };
  draw();
}
async function pickAndCrop(opts, then) {
  pickFiles('image/*', false, async ([f]) => {
    if (!f) return;
    const cropped = await cropImage(f, opts); if (!cropped) return;
    try { const r = await uploadFile(cropped); await then(r.url); } catch (e) { toast(e.message); }
  });
}


// =====================================================================
// GIF Maker: captions on images, GIFs and video clips → animated GIF
// =====================================================================
const GM_FONTS = { Impact: 'Anton', Bold: 'Inter', Comic: 'Comic Neue', Pixel: 'Press Start 2P', Marker: 'Permanent Marker', Retro: 'Bungee' };
const GM_FILTERS = { none: 'none', grayscale: 'grayscale(1)', sepia: 'sepia(.9)', deepfry: 'saturate(3.2) contrast(1.9) brightness(1.1)', invert: 'invert(1)', dream: 'saturate(1.6) hue-rotate(-25deg) contrast(1.1)', noir: 'grayscale(1) contrast(1.6)' };
const GM = { frames: [], i: 0, raf: 0, caps: [], sel: 0, speed: 1, boomerang: false, filter: 'none', outW: 360, srcName: '', busy: false };
let gifkit = null;
async function loadGifkit() { gifkit ||= await import('/vendor/gifkit.js'); return gifkit; }
function gmFontsLoad() {
  if (document.getElementById('gm-fonts')) return;
  const l = document.createElement('link'); l.id = 'gm-fonts'; l.rel = 'stylesheet';
  l.href = 'https://fonts.googleapis.com/css2?family=Anton&family=Comic+Neue:wght@700&family=Press+Start+2P&family=Permanent+Marker&family=Bungee&display=swap';
  document.head.append(l);
}
const newCap = (text, y) => ({ text, x: 0.5, y, size: 0.11, font: 'Impact', color: '#ffffff', stroke: '#000000', upper: true, anim: 'none' });

async function decodeSource(file) {
  const maxW = 480, out = [];
  const fit = (w, h) => { const s = Math.min(1, maxW / w); return [Math.round(w * s), Math.round(h * s)]; };
  if (/gif/i.test(file.type)) {
    const { parseGIF, decompressFrames } = await loadGifkit();
    const gif = parseGIF(await file.arrayBuffer());
    const fr = decompressFrames(gif, true);
    if (!fr.length) throw new Error('Empty GIF');
    const W = gif.lsd.width, H = gif.lsd.height;
    const full = document.createElement('canvas'); full.width = W; full.height = H; const fc = full.getContext('2d');
    const patch = document.createElement('canvas'); const pc = patch.getContext('2d');
    const [ow, oh] = fit(W, H);
    for (const f of fr.slice(0, 150)) {
      const { width: pw, height: ph, left, top } = f.dims;
      let restore = null;
      if (f.disposalType === 3) restore = fc.getImageData(0, 0, W, H);
      patch.width = pw; patch.height = ph; pc.putImageData(new ImageData(f.patch, pw, ph), 0, 0);
      fc.drawImage(patch, left, top);
      const c = document.createElement('canvas'); c.width = ow; c.height = oh; c.getContext('2d').drawImage(full, 0, 0, ow, oh);
      out.push({ c, d: Math.max(20, f.delay || 100) });
      if (f.disposalType === 2) fc.clearRect(left, top, pw, ph); else if (restore) fc.putImageData(restore, 0, 0);
    }
    return out;
  }
  if (/^video\//.test(file.type)) {
    const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto';
    v.src = URL.createObjectURL(file);
    await new Promise((res, rej) => { v.onloadeddata = res; v.onerror = () => rej(new Error('Couldn\'t read that video')); });
    const dur = Math.min(v.duration || 3, 6), fps = 12, n = Math.max(1, Math.floor(dur * fps));
    const [ow, oh] = fit(v.videoWidth, v.videoHeight);
    for (let k = 0; k < n; k++) {
      v.currentTime = Math.min(v.duration - 0.01, k / fps);
      await new Promise((r) => { v.onseeked = r; setTimeout(r, 1500); });
      const c = document.createElement('canvas'); c.width = ow; c.height = oh; c.getContext('2d').drawImage(v, 0, 0, ow, oh);
      out.push({ c, d: Math.round(1000 / fps) });
    }
    URL.revokeObjectURL(v.src);
    if ((v.duration || 0) > 6) toast('Used the first 6 seconds of the video');
    return out;
  }
  const bmp = await createImageBitmap(file);
  const [ow, oh] = fit(bmp.width, bmp.height);
  const c = document.createElement('canvas'); c.width = ow; c.height = oh; c.getContext('2d').drawImage(bmp, 0, 0, ow, oh);
  return [{ c, d: 100 }];
}
// Still pictures with animated text get turned into a short loop
function gmTimeline() {
  let fr = GM.frames;
  const animated = GM.caps.some((c) => c.anim !== 'none' && c.text.trim());
  if (fr.length === 1 && animated) fr = Array.from({ length: 16 }, () => ({ c: GM.frames[0].c, d: 70 }));
  if (GM.boomerang && fr.length > 2) fr = [...fr, ...fr.slice(1, -1).reverse()];
  return fr;
}
function wrapLines(ctx, text, maxW) {
  const words = text.split(/\s+/); const lines = []; let line = '';
  for (const w of words) { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; }
  if (line) lines.push(line);
  return lines;
}
function gmDraw(ctx, W, H, frame, k, n, hitBoxes) {
  ctx.clearRect(0, 0, W, H);
  ctx.filter = GM_FILTERS[GM.filter] || 'none';
  ctx.drawImage(frame.c, 0, 0, W, H);
  ctx.filter = 'none';
  const t = n > 1 ? k / n : 0;
  GM.caps.forEach((cap, idx) => {
    let txt = cap.text; if (!txt.trim()) return;
    if (cap.upper) txt = txt.toUpperCase();
    let size = Math.round(cap.size * H), dx = 0, dy = 0, color = cap.color;
    if (cap.anim === 'pulse') size = Math.round(size * (1 + 0.12 * Math.sin(t * Math.PI * 2)));
    if (cap.anim === 'shake') { dx = Math.round((Math.sin(k * 2.3) + Math.cos(k * 1.7)) * size * 0.06); dy = Math.round(Math.cos(k * 2.9) * size * 0.06); }
    if (cap.anim === 'bounce') dy = -Math.abs(Math.sin(t * Math.PI * 2)) * size * 0.35;
    if (cap.anim === 'rainbow') color = `hsl(${Math.round(t * 360)},95%,60%)`;
    ctx.font = `${size}px "${GM_FONTS[cap.font] || 'Anton'}", Impact, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    const lines = wrapLines(ctx, txt, W * 0.92), lh = size * 1.1;
    const cx = cap.x * W + dx, cy = cap.y * H + dy - ((lines.length - 1) * lh) / 2;
    lines.forEach((ln, i) => {
      if (cap.stroke !== 'none') { ctx.strokeStyle = cap.stroke; ctx.lineWidth = Math.max(2, size / 7); ctx.strokeText(ln, cx, cy + i * lh); }
      ctx.fillStyle = color; ctx.fillText(ln, cx, cy + i * lh);
    });
    if (hitBoxes) { const wMax = Math.max(...lines.map((l) => ctx.measureText(l).width)); hitBoxes.push({ idx, x: cx - wMax / 2, y: cy - lh / 2, w: wMax, h: lines.length * lh }); }
  });
}
function gmPlay() {
  cancelAnimationFrame(GM.raf);
  const cv = $('#gmCv'); if (!cv) return;
  const ctx = cv.getContext('2d'); let k = 0, last = 0;
  const tick = (ts) => {
    if (!$('#gmCv')) return;
    const tl = gmTimeline(); if (!tl.length) return;
    const fr = tl[k % tl.length];
    if (ts - last >= fr.d / GM.speed) { last = ts; GM.hits = []; gmDraw(ctx, cv.width, cv.height, fr, k % tl.length, tl.length, GM.hits); k++; }
    GM.raf = requestAnimationFrame(tick);
  };
  GM.raf = requestAnimationFrame(tick);
}
function gmCapsHtml() {
  const c = GM.caps[GM.sel];
  return `<div class="gmTabs">${GM.caps.map((x, i) => `<button class="chip ${i === GM.sel ? 'on' : ''}" data-a="gmSel" data-i="${i}">${esc(x.text.slice(0, 14) || (i === 0 ? 'Top text' : i === 1 ? 'Bottom text' : 'Text ' + (i + 1)))}</button>`).join('')}<button class="chip" data-a="gmAdd">+ Text</button></div>
  ${c ? `<label class="field"><span>Caption</span><textarea class="input" id="gmText" rows="2" maxlength="120" placeholder="Type your caption">${esc(c.text)}</textarea></label>
  <div class="row2"><label class="field"><span>Font</span><select class="input" id="gmFont">${Object.keys(GM_FONTS).map((f) => `<option ${c.font === f ? 'selected' : ''}>${f}</option>`).join('')}</select></label>
  <label class="field"><span>Animation</span><select class="input" id="gmAnim">${[['none', 'None'], ['shake', 'Shake'], ['pulse', 'Pulse'], ['bounce', 'Bounce'], ['rainbow', 'Rainbow']].map(([k, l]) => `<option value="${k}" ${c.anim === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
  <div class="row2"><label class="field"><span>Size</span><input type="range" id="gmSize" min="0.04" max="0.25" step="0.005" value="${c.size}"></label>
  <label class="field"><span>Colors</span><div class="copyRow"><input type="color" class="colorIn" id="gmColor" value="${c.color}" title="Text"><input type="color" class="colorIn" id="gmStroke" value="${c.stroke === 'none' ? '#000000' : c.stroke}" title="Outline"><label class="check" style="margin:0"><input type="checkbox" id="gmUpper" ${c.upper ? 'checked' : ''}> CAPS</label></div></label></div>
  <div class="btnRow"><button class="btn ghost sm" data-a="gmPos" data-y="0.1">⬆ Top</button><button class="btn ghost sm" data-a="gmPos" data-y="0.5">● Middle</button><button class="btn ghost sm" data-a="gmPos" data-y="0.9">⬇ Bottom</button>${GM.caps.length > 1 ? '<button class="btn ghost sm" data-a="gmDel">🗑 Remove</button>' : ''}</div>` : ''}`;
}
function gmBindCaps(w) {
  const c = GM.caps[GM.sel]; if (!c) return;
  $('#gmText', w).oninput = (e) => { c.text = e.target.value; const chip = $(`.gmTabs [data-i="${GM.sel}"]`, w); if (chip) chip.textContent = c.text.slice(0, 14) || 'Text'; };
  $('#gmFont', w).onchange = (e) => { c.font = e.target.value; };
  $('#gmAnim', w).onchange = (e) => { c.anim = e.target.value; };
  $('#gmSize', w).oninput = (e) => { c.size = +e.target.value; };
  $('#gmColor', w).oninput = (e) => { c.color = e.target.value; };
  $('#gmStroke', w).oninput = (e) => { c.stroke = e.target.value; };
  $('#gmUpper', w).onchange = (e) => { c.upper = e.target.checked; };
}
function gmRenderCaps() { const box = $('#gmCaps'); if (!box) return; box.innerHTML = gmCapsHtml(); gmBindCaps(box.closest('.modal')); }
async function openGifMaker(file) {
  gmFontsLoad(); closePops();
  if (!file) return pickFiles('image/*,video/*', false, ([f]) => { if (f) openGifMaker(f); });
  if (file.size > 40 * 1048576) return toast('That file is too big for the GIF maker (40 MB max)');
  const w = modal(`<h3>🎬 GIF Maker</h3><p class="sub">Loading ${esc(file.name || 'your file')}…</p>`, 'gmModal');
  try { GM.frames = await decodeSource(file); } catch (e) { closeModal(); return toast(e.message || 'Couldn\'t open that file'); }
  try { await document.fonts.load('40px Anton'); } catch {}
  GM.caps = [newCap('', 0.1), newCap('', 0.9)]; GM.sel = 0; GM.speed = 1; GM.boomerang = false; GM.filter = 'none';
  GM.srcName = (file.name || 'huddle').replace(/\.[a-z0-9]+$/i, '');
  const f0 = GM.frames[0].c;
  const pw = Math.min(460, f0.width), ph = Math.round(pw * f0.height / f0.width);
  w.querySelector('.modal').innerHTML = `<h3>🎬 GIF Maker</h3><p class="sub">${GM.frames.length > 1 ? `${GM.frames.length} frames` : 'Still image (add an animation to make it move)'} · drag text on the preview to move it</p>
    <div class="gmGrid"><div class="gmPrev"><canvas id="gmCv" width="${pw}" height="${ph}"></canvas>
      <div class="row2" style="margin-top:12px"><label class="field"><span>Filter</span><select class="input" id="gmFilter">${Object.keys(GM_FILTERS).map((k) => `<option value="${k}">${k === 'deepfry' ? 'Deep fried' : k[0].toUpperCase() + k.slice(1)}</option>`).join('')}</select></label>
      <label class="field"><span>Speed <b id="gmSpdV">1×</b></span><input type="range" id="gmSpd" min="0.25" max="3" step="0.25" value="1"></label></div>
      <div class="copyRow"><label class="check" style="margin:0;flex:1"><input type="checkbox" id="gmBoom"> Boomerang (plays back and forth)</label><select class="input" id="gmOut" style="width:auto"><option value="240">Small</option><option value="360" selected>Medium</option><option value="480">Large</option></select></div>
    </div><div id="gmCaps" class="gmCaps"></div></div>
    <div class="gmProg hidden" id="gmProg"><i></i><span>Making your GIF…</span></div>
    <div class="acts"><button class="btn ghost" data-a="closeModal">Cancel</button><button class="btn ghost" id="gmSave">★ Save to my GIFs</button><button class="btn" id="gmSend">Send GIF</button></div>`;
  gmRenderCaps();
  $('#gmFilter', w).onchange = (e) => { GM.filter = e.target.value; };
  $('#gmSpd', w).oninput = (e) => { GM.speed = +e.target.value; $('#gmSpdV').textContent = e.target.value + '×'; };
  $('#gmBoom', w).onchange = (e) => { GM.boomerang = e.target.checked; };
  $('#gmOut', w).onchange = (e) => { GM.outW = +e.target.value; };
  // drag captions on the preview
  const cv = $('#gmCv', w); let drag = null;
  cv.onpointerdown = (e) => {
    const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * cv.width / r.width, y = (e.clientY - r.top) * cv.height / r.height;
    const hit = [...(GM.hits || [])].reverse().find((h) => x >= h.x - 8 && x <= h.x + h.w + 8 && y >= h.y - 8 && y <= h.y + h.h + 8);
    if (hit) { if (GM.sel !== hit.idx) { GM.sel = hit.idx; gmRenderCaps(); } drag = { idx: hit.idx }; cv.setPointerCapture(e.pointerId); }
  };
  cv.onpointermove = (e) => { if (!drag) return; const r = cv.getBoundingClientRect(); const c = GM.caps[drag.idx]; c.x = Math.min(0.98, Math.max(0.02, (e.clientX - r.left) / r.width)); c.y = Math.min(0.98, Math.max(0.02, (e.clientY - r.top) / r.height)); };
  cv.onpointerup = () => { drag = null; };
  $('#gmSend', w).onclick = () => gmExport(true);
  $('#gmSave', w).onclick = () => gmExport(false);
  w._onClose = () => cancelAnimationFrame(GM.raf);
  gmPlay();
  setTimeout(() => $('#gmText')?.focus(), 50);
}
async function gmExport(send) {
  if (GM.busy) return; GM.busy = true;
  const prog = $('#gmProg'); prog?.classList.remove('hidden');
  const bar = prog?.querySelector('i');
  try {
    const { GIFEncoder, quantize, applyPalette } = await loadGifkit();
    const tl = gmTimeline(); const f0 = GM.frames[0].c;
    const W = Math.min(GM.outW, f0.width) & ~1, H = Math.round(W * f0.height / f0.width) & ~1;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const ctx = c.getContext('2d', { willReadFrequently: true });
    const enc = GIFEncoder();
    for (let k = 0; k < tl.length; k++) {
      gmDraw(ctx, W, H, tl[k], k, tl.length);
      const { data } = ctx.getImageData(0, 0, W, H);
      const palette = quantize(data, 256, { format: 'rgb565' });
      enc.writeFrame(applyPalette(data, palette, 'rgb565'), W, H, { palette, delay: Math.max(20, Math.round(tl[k].d / GM.speed)) });
      if (bar) bar.style.width = Math.round(((k + 1) / tl.length) * 100) + '%';
      if (k % 4 === 3) await new Promise((r) => setTimeout(r, 0));
    }
    enc.finish();
    const blob = new Blob([enc.bytes()], { type: 'image/gif' });
    if (blob.size > (CONFIG.maxFileMb || 25) * 1048576) throw new Error('That GIF came out too big. Try Small size or a shorter clip.');
    const up = await uploadFile(new File([blob], (GM.srcName || 'huddle') + '-huddle.gif', { type: 'image/gif' }));
    if (send) {
      const r = await call('send', { channelId: S.view.channelId, content: '', replyTo: S.reply, attachments: [{ url: up.url, name: 'huddle.gif', mime: 'image/gif', size: blob.size }] });
      if (!r.error) { S.reply = null; renderComposerExtras(); closeModal(); toast('GIF sent 🎬'); }
    } else { await call('gif:save', { url: up.url }); toast('Saved to your GIFs ★'); closeModal(); }
  } catch (e) { toast(e.message || 'Couldn\'t make that GIF'); }
  GM.busy = false; prog?.classList.add('hidden');
}
async function gifMakerFromUrl(url) {
  if (!safeUrl(url) || !url.startsWith('/f/')) return toast('You can caption GIFs and pictures uploaded to Huddle');
  try { const r = await fetch(url); const b = await r.blob(); openGifMaker(new File([b], 'huddle', { type: b.type })); } catch { toast('Couldn\'t load that one'); }
}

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
  $('#aForgot').classList.toggle('hidden', reg || !CONFIG.email);
}
// Forgot password: only works for accounts that added a verified email
let resetSent = false;
function showReset(on) {
  $('#authForm').classList.toggle('hidden', on); $('#resetForm').classList.toggle('hidden', !on);
  resetSent = false; $('#rStep2').classList.add('hidden'); $('#rResend').classList.add('hidden'); $('#rGo').textContent = 'Send code'; $('#rErr').textContent = '';
  if (on) { $('#rWho').value = $('#aUser').value; $('#rWho').focus(); }
}
async function resetPost(path, body) {
  const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json(); if (!r.ok) throw new Error(j.error || 'Something went wrong'); return j;
}
async function resetSend() {
  await resetPost('/api/reset/start', { who: $('#rWho').value });
  resetSent = true; $('#rStep2').classList.remove('hidden'); $('#rResend').classList.remove('hidden'); $('#rGo').textContent = 'Reset password';
  $('#rSub').textContent = "If that account has a verified email, a code is on its way (check spam too). No email on the account? Then it can't be reset this way, so make a new account."; $('#rCode').focus();
}
$('#aForgot').onclick = () => showReset(true);
$('#rBack').onclick = () => showReset(false);
$('#rResend').onclick = async () => { $('#rErr').textContent = ''; try { await resetSend(); toast('Sent another code'); } catch (e) { $('#rErr').textContent = e.message; } };
$('#resetForm').addEventListener('submit', async (e) => {
  e.preventDefault(); $('#rGo').disabled = true; $('#rErr').textContent = '';
  try {
    if (!resetSent) await resetSend();
    else {
      const j = await resetPost('/api/reset/finish', { who: $('#rWho').value, code: $('#rCode').value, password: $('#rPass').value });
      token = j.token; LS.set('huddle_token', token); showReset(false); $('#auth').classList.add('hidden'); toast('Password changed. You\'re signed in.'); start();
    }
  } catch (err) { $('#rErr').textContent = err.message; }
  $('#rGo').disabled = false;
});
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
  socket?.disconnect(); socket = null; S = null; closeModal?.();
  authMode = 'login'; showAuth();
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
    setTimeout(pushActivity, 500);
    const first = !S;
    const keepView = S?.view;
    S = {
      me: r.me, account: r.account || {}, users: new Map(r.users.map((u) => [u.id, u])), guilds: new Map(r.guilds.map((g) => [g.id, g])),
      dms: new Map(r.dms.map((d) => [d.id, d])), voice: r.voice || {}, gifs: r.gifs || [], readState: r.readState || {}, lastMessage: r.lastMessage || {},
      mentions: LS.get('huddle_mentions', {}), msgs: {}, typing: {}, drafts: S?.drafts || {}, calls: {}, view: keepView || LS.get('huddle_view', { home: true }),
      showMembers: LS.get('huddle_members', true),
    };
    if (r.settings && typeof r.settings === 'object') { LOOK = { ...LOOK_DEFAULT, ...(r.settings.look || {}) }; Object.assign(prefs, r.settings.prefs || {}); desk?.setShareAudioMode?.(prefs.shareAudioMode || 'smart'); desk?.setCustomGames?.(prefs.customGames || {}); if (prefs.keys && !('clip' in prefs.keys)) prefs.keys.clip = 'Alt+C'; if (prefs.keys && !('gclip' in prefs.keys)) prefs.keys.gclip = 'Alt+Shift+C'; LS.set('huddle_look', LOOK); savePrefs(); applyLook(); }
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
    const list = S.msgs[m.channelId]?.hasNewer ? null : S.msgs[m.channelId]?.list;
    if (list && !list.some((x) => x.id === m.id)) { list.push(m); (S.freshIds ||= new Set()).add(m.id); setTimeout(() => S.freshIds?.delete(m.id), 900); }
    S.lastMessage[m.channelId] = Math.max(S.lastMessage[m.channelId] || 0, m.id);
    clearTyping(m.channelId, m.authorId);
    const viewing = S.view.channelId === m.channelId && document.hasFocus();
    if (m.authorId === S.me.id || viewing) markRead(m.channelId);
    const c = chan(m.channelId);
    if (m.authorId !== S.me.id && !viewing) {
      const isDm = isPrivate(c);
      if (isDm || mentionsMe(m)) { S.mentions[m.channelId] = (S.mentions[m.channelId] || 0) + 1; LS.set('huddle_mentions', S.mentions); }
      if (isDm || mentionsMe(m) || prefs.notifyAll) notify(m, c);
    }
    if (isPrivate(c)) { c.lastMessageId = m.id; }
    if (m.authorId !== S.me.id && S.view.channelId === m.channelId) { const fx = /^\/(confetti|fireworks|hearts|snow)\b/.exec(m.content); if (fx) runEffect(fx[1]); }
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
    const wasTO = !!timedOutLeft(S.guilds.get(g.id));
    S.guilds.set(g.id, g);
    if (S.view.guildId === g.id && wasTO !== !!timedOutLeft(g) && chan(S.view.channelId)?.kind === 'text') { renderMain(); if (!wasTO) toast(`You've been timed out in ${g.name} for ${fmtLeft(timedOutLeft(g))}`, 5000); }
    if (S.view.guildId === g.id && S.view.channelId && !g.channels.some((c) => c.id === S.view.channelId)) S.view.channelId = firstText(g);
    renderRail(); renderSide(); if (S.view.guildId === g.id) { renderMainHead(); renderMembers(); if (!$('#msgs') && !$('.stage')) renderMain(); }
  });
  socket.on('clip:all', (d) => onGroupClip(d));
  socket.on('game:state', ({ channelId, game }) => { if (V.channelId === channelId) setGame(game, channelId); });
  socket.on('watch:state', ({ channelId, state }) => { if (V.channelId === channelId) setWatch(state); });
  socket.on('voice:kicked', ({ reason } = {}) => { if (V.channelId) { leaveVoice(true); toast(reason === 'timeout' ? 'You were timed out, so you left the call' : 'You were removed from the call'); } });
  socket.on('guild:remove', ({ guildId, reason }) => {
    if (!S) return; if (reason) toast(reason, 6000);
    S.guilds.delete(guildId);
    if (V.guildId === guildId) leaveVoice();
    if (S.view.guildId === guildId) go({ home: true });
    renderRail();
  });
  socket.on('dm:update', (d) => { if (!S) return; S.dms.set(d.id, d); renderSide(); if (S.view.channelId === d.id) { renderMainHead(); renderMembers(); } });
  socket.on('dm:remove', ({ channelId }) => { if (!S) return; S.dms.delete(channelId); if (V.channelId === channelId) leaveVoice(); if (S.view.channelId === channelId) go({ home: true }); else renderSide(); });
  socket.on('settings', (st) => { if (!st) return; LOOK = { ...LOOK_DEFAULT, ...(st.look || {}) }; Object.assign(prefs, st.prefs || {}); LS.set('huddle_look', LOOK); LS.set('huddle_prefs', prefs); applyLook(); pushDesktopKeys(); });
  socket.on('reaction:burst', ({ messageId, channelId, emoji }) => { if (S?.view.channelId === channelId) burstAt(messageId, emoji); });
  socket.on('effect', ({ channelId, kind }) => { if (S?.view.channelId === channelId) runEffect(kind); });
  socket.on('sound:play', ({ url, name, emoji, by }) => playSound(url, `${emoji || '🔊'} ${user(by).displayName} played ${name}`));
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
  socket.on('gifs', (g) => { if (S) { S.gifs = g; if ($('#gifPop')) { if (G.view === 'results') { for (const b of $$('#gifPop .star[data-url]')) { const on = g.some((x) => x.url === b.dataset.url); b.classList.toggle('on', on); b.textContent = on ? '★' : '☆'; } } else renderGifPop(); } } });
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
  socket.on('voice:peer-joined', ({ socketId, userId, vkey, resumed }) => { if (!V.channelId) return; const had = vkey && [...V.peers.values()].some((p) => p.vkey === vkey); adoptPeer(socketId, userId, vkey); if (!had && !resumed) sfx.join(); setTimeout(pushState, 600); });
  socket.on('voice:peer-left', ({ socketId, dropped }) => {
    const p = V.peers.get(socketId); if (!p) return;
    // their server link dropped: keep the direct connection for a bit in case they come right back
    if (dropped && p.pc.connectionState === 'connected') { clearTimeout(p.leaveT); p.leaveT = setTimeout(() => { if (V.peers.get(p.sid) === p) { closePeer(p.sid); sfx.leave(); renderStage(); } }, 15000); return; }
    closePeer(socketId); sfx.leave(); renderStage();
  });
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
  const where = c?.kind === 'dm' ? u.displayName : c?.kind === 'group' ? `${u.displayName} in ${chanTitle(c)}` : `${u.displayName} in #${c?.name || 'channel'}`;
  const body = m.content.startsWith('\u0001') ? m.content.slice(1) : (m.content || (m.attachments.length ? '📎 Sent an attachment' : ''));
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
function go(view, keepDrawer = false) {
  saveDraft();
  S.view = view; S.editing = null; S.reply = null; S.unreadMark = null;
  if (view.guildId && !view.channelId) view.channelId = LS.get(`huddle_last_${view.guildId}`, null) || firstText(S.guilds.get(view.guildId));
  if (view.guildId && view.channelId && !S.guilds.get(view.guildId)?.channels.some((c) => c.id === view.channelId)) view.channelId = firstText(S.guilds.get(view.guildId));
  if (view.guildId && view.channelId && chan(view.channelId)?.kind === 'text') LS.set(`huddle_last_${view.guildId}`, view.channelId);
  LS.set('huddle_view', view);
  if (!keepDrawer) setDrawer(null);
  renderAll();
}
function renderAll() { document.body.classList.toggle('phone', isPhone()); renderRail(); renderSide(); renderMain(); renderMembers(); updateTitle(); }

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
    h += `<div class="sideHead"><button class="title" data-a="home">Direct messages</button><button class="iconBtn" data-a="newDmModal" title="New DM or group">${I.plus}</button></div><div class="chList">`;
    h += `<button class="ch ${!S.view.channelId ? 'on' : ''}" data-a="home"><span class="hash">${I.users.replace('<svg', '<svg width="18" height="18"')}</span><span class="nm">Friends</span></button>`;
    h += `<div class="chCat"><span>Messages</span><button data-a="newDmModal" title="New DM or group chat">+</button></div>`;
    const dms = [...S.dms.values()].sort((a, b) => (b.lastMessageId || 0) - (a.lastMessageId || 0) || b.id - a.id);
    if (!dms.length) h += `<div style="padding:8px 10px;color:var(--ink3);font-size:14px">No DMs yet. Hit + to message a friend or start a group chat.</div>`;
    for (const d of dms) {
      const men = S.mentions[d.id];
      const inCall = (S.calls[d.id] || []).length;
      const sub = d.kind === 'group' ? `<div class="sub">${d.members.length} members</div>` : '';
      h += `<button class="dmItem ${S.view.channelId === d.id ? 'on' : ''}" data-a="dm" data-id="${d.id}">${chanAv(d, { dot: true })}<span class="nm" style="${isUnread(d.id) ? 'color:var(--ink)' : ''}">${esc(chanTitle(d))}${sub}</span>${inCall ? `<span style="color:var(--acc)">${I.phone.replace('<svg', '<svg width="16" height="16"')}</span>` : ''}${men ? `<span class="badge" style="border-color:var(--bg1)">${men}</span>` : ''}</button>`;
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
          h += `<div class="vUser" data-ctx="vuser" data-a="vuserClick" data-uid="${u.id}" title="Click to change ${esc(u.displayName)}'s volume">${av(u)}<span>${esc(u.displayName)}</span><span class="ic">${v.screen ? '<span class="live">LIVE</span>' : ''}${v.video ? I.cam : ''}${v.deafened ? I.headOff : v.muted ? I.micOff : ''}</span></div>`;
        }
        h += '</div>';
      }
    }
    h += '</div>';
  }
  if (V.channelId) {
    const c = chan(V.channelId);
    const where = isPrivate(c) ? `Call in ${esc(chanTitle(c))}` : `${esc(c?.name || '')} / ${esc(S.guilds.get(V.guildId)?.name || '')}`;
    h += `<div class="voiceBar"><div class="st">● Voice connected</div><div class="sub"><button data-a="viewVoice" style="color:inherit">${where}</button></div>
      <div class="row"><button class="${V.cam ? 'lit' : ''}" data-a="toggleCam" title="Camera">${V.cam ? I.cam : I.camOff}</button>
      <button class="${V.screen ? 'lit' : ''}" data-a="toggleScreen" title="Share screen">${I.screen}</button>
      <button class="hang" data-a="leaveVoice" title="Disconnect">${I.hang}</button></div></div>`;
  }
  const me = S.users.get(S.me.id) || S.me;
  h += `<div class="meBar"><button class="who" data-a="settings">${av({ ...me, online: true }, { dot: true })}<div style="min-width:0"><div class="nm">${esc(me.displayName)}</div><div class="us">${me.activity ? actLine(me) : esc(me.status || '@' + me.username)}</div></div></button>
    <button class="iconBtn ${V.muted ? 'on' : ''}" data-a="toggleMute" title="${V.muted ? 'Unmute' : 'Mute'}${prefs.keys?.mute ? ' (' + prefs.keys.mute + ')' : ''}">${V.muted ? I.micOff : I.mic}</button>
    <button class="iconBtn ${V.deafened ? 'on' : ''}" data-a="toggleDeaf" title="${V.deafened ? 'Undeafen' : 'Deafen'}${prefs.keys?.deafen ? ' (' + prefs.keys.deafen + ')' : ''}">${V.deafened ? I.headOff : I.head}</button>
    <button class="iconBtn" data-a="settings" title="Settings">${I.gear}</button></div>`;
  $('#sideIn').innerHTML = h;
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
    if (isPrivate(c)) {
      const parts = S.calls[c.id] || [];
      if (V.channelId === c.id) body += stageHtml(true);
      else if (parts.length) body += `<div style="display:flex;align-items:center;gap:12px;padding:12px 16px;background:#3ddc9714;border-bottom:1px solid var(--line)"><span style="color:var(--acc)">${I.phone.replace('<svg', '<svg width="20" height="20"')}</span><b style="flex:1">${esc(user(parts[0]).displayName)} started a call</b><button class="btn" data-a="startCall" data-id="${c.id}">Join call</button></div>`;
    }
    body += `<div id="msgs"></div><div class="typing" id="typing"></div>
      <div class="composer" id="composer"><div class="cBox"><div id="cReply"></div><div class="cAtts hidden" id="cAtts"></div>
      <div class="cRow"><button class="iconBtn plusBtn" data-a="plusMenu" title="Upload, poll, voice message…">${I.plus}</button>
      <textarea id="cText" rows="1" placeholder="Message ${c.kind === 'dm' ? '@' + esc(dmOther(c).displayName) : c.kind === 'group' ? esc(chanTitle(c)) : '#' + esc(c.name)}" maxlength="4000"></textarea>
      <button class="iconBtn" data-a="gifMaker" title="GIF maker: add captions to a picture, GIF or video">🎬</button>
      <button class="iconBtn" data-a="gifPop" title="GIFs"><span class="gifBtn">GIF</span></button>
      <button class="iconBtn" data-a="stickerPop" title="Stickers">${I.sticker}</button>
      <button class="iconBtn" data-a="emojiPop" title="Emoji">${I.smile}</button>
      <button class="iconBtn micBtn" data-a="micRec" title="Record a voice message">${I.mic}</button>
      <button class="iconBtn" data-a="sendMsg" title="Send">${I.send}</button></div></div></div>`;
  }
  m.innerHTML = `<div class="mainHead" id="mainHead"></div><div class="mainBody">${body}</div>`;
  renderMainHead();
  if (c.kind !== 'voice') {
    const t = $('#cText'); t.value = S.drafts[c.id] || ''; autoGrow(t);
    const tl = c.guildId ? timedOutLeft(S.guilds.get(c.guildId)) : 0;
    if (tl) { t.disabled = true; t.value = ''; t.placeholder = `You're timed out here for ${fmtLeft(tl)}`; $('#composer').classList.add('timedOut'); const ch = c.id; clearTimeout(S.toTimer); S.toTimer = setTimeout(() => { if (S.view.channelId === ch) renderMain(); }, Math.min(tl + 500, 6e5)); }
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
  if (c.kind === 'group') {
    h.innerHTML = `${tog}${groupAv(c)}<span class="t" data-a="groupRename" data-id="${c.id}" title="Rename group" style="cursor:pointer">${esc(chanTitle(c))}</span><span class="topic">${c.members.length} members</span>
      <button class="iconBtn" data-a="startCall" data-id="${c.id}" title="Voice call">${I.phone}</button><button class="iconBtn" data-a="startCall" data-video="1" data-id="${c.id}" title="Video call">${I.cam}</button>
      <button class="iconBtn" data-a="openPins" title="Pinned messages">${I.pin}</button><button class="iconBtn" data-a="openSearch" title="Search">${I.search}</button>
      <button class="iconBtn" data-a="groupAdd" data-id="${c.id}" title="Add friends">${I.invite}</button><button class="iconBtn" data-a="groupSettings" data-id="${c.id}" title="Group settings">${I.gear}</button>
      <button class="iconBtn ${S.showMembers ? 'lit' : ''}" data-a="toggleMembers" title="Members">${I.users}</button>`;
  } else if (c.kind === 'dm') {
    const o = dmOther(c);
    h.innerHTML = `${tog}${av(o, { dot: true, click: true })}<span class="t">${nameHtml(o)}</span><span class="topic">${esc(o.status || '@' + o.username)}</span>
      <button class="iconBtn" data-a="startCall" data-id="${c.id}" title="Voice call">${I.phone}</button><button class="iconBtn" data-a="startCall" data-video="1" data-id="${c.id}" title="Video call">${I.cam}</button>
      <button class="iconBtn" data-a="openPins" title="Pinned messages">${I.pin}</button><button class="iconBtn" data-a="openSearch" title="Search">${I.search}</button>`;
  } else {
    h.innerHTML = `${tog}<span class="t">${c.kind === 'voice' ? '🔊' : '#'} ${esc(c.name)}</span><span class="topic" data-a="editTopic" data-id="${c.id}" title="Click to set a topic">${esc(c.topic || (c.kind === 'text' ? 'Click to add a topic' : ''))}</span>
      ${c.kind === 'text' ? `<button class="iconBtn" data-a="openPins" title="Pinned messages">${I.pin}</button><button class="iconBtn" data-a="openSearch" title="Search ${esc(S.guilds.get(c.guildId)?.name || '')}">${I.search}</button>` : ''}
      <button class="iconBtn ${S.showMembers ? 'lit' : ''}" data-a="toggleMembers" title="Members">${I.users}</button>`;
  }
}
function homeHtml() {
  const friends = [...S.users.values()].filter((u) => u.id !== S.me.id).sort((a, b) => (b.online - a.online) || a.displayName.localeCompare(b.displayName));
  return `<div class="mainHead"><button class="iconBtn mobileToggle" data-a="sideToggle">${I.menu}</button><span class="t">Home</span></div>
  <div class="homeMain"><h2>Hey ${esc(S.me.displayName)} 👋</h2><p class="lead">Make a server for your crew, or jump into one with an invite code.</p>
  <div class="cards"><button class="card" data-a="newGuild"><div class="ci">🏠</div><b>Create a server</b><span>Text + voice channels for your group</span></button>
  <button class="card" data-a="joinGuildModal"><div class="ci">🔗</div><b>Join with invite</b><span>Paste the code a friend sent you</span></button>
  <button class="card" data-a="newDmModal"><div class="ci">💬</div><b>Message or group chat</b><span>DM a friend or make a group with several</span></button>
  <button class="card" data-a="settings" data-t="look"><div class="ci">🎨</div><b>Make it yours</b><span>Themes, colors, profile effects</span></button></div>
  <h4 style="color:var(--ink3);text-transform:uppercase;font-size:12px;letter-spacing:.05em">People you know — ${friends.filter((f) => f.online).length} online</h4>
  ${friends.length ? friends.map((u) => `<div class="friendRow">${av(u, { dot: true, click: true })}<div class="grow"><b>${esc(u.displayName)}</b><div style="color:var(--ink3);font-size:13px">${u.activity ? actLine(u) : esc(u.status || '@' + u.username)}</div></div><button class="btn ghost" data-a="openDm" data-uid="${u.id}">Message</button></div>`).join('') : '<p style="color:var(--ink2)">Nobody yet — invite your friends to a server and they\'ll show up here.</p>'}
  </div>`;
}
function renderMembers() {
  const el = $('#members'); if (!S) return;
  const vc = chan(S.view.channelId);
  const g = S.view.guildId ? S.guilds.get(S.view.guildId) : (vc?.kind === 'group' ? { members: vc.members, ownerId: vc.ownerId } : null);
  const show = g && S.showMembers && (vc?.kind === 'text' || vc?.kind === 'group');
  el.classList.toggle('hidden', !show);
  if (!show) return;
  const ms = g.members.map(user);
  const on = ms.filter((u) => u.online), off = ms.filter((u) => !u.online);
  const row = (u) => `<button class="mem ${u.online ? '' : 'off'}" data-a="profile" data-uid="${u.id}">${av(u, { dot: true })}<div style="min-width:0"><div class="nm">${nameHtml(u)} ${u.id === g.ownerId ? '<span class="crown" title="Owner">👑</span>' : ''}${timedOutLeft(g, u.id) ? '<span title="Timed out">⏳</span>' : ''}</div>${u.activity ? `<div class="ss">${actLine(u)}</div>` : u.status ? `<div class="ss">${esc(u.status)}</div>` : ''}</div></button>`;
  // online people grouped under their highest role (like Discord), then everyone else online, then offline
  const groups = []; const placed = new Set();
  for (const r of [...(g.roles || [])].sort((a, b) => b.position - a.position)) {
    const list = on.filter((u) => !placed.has(u.id) && rolesOf(g, u.id)[0]?.id === r.id); if (!list.length) continue;
    list.forEach((u) => placed.add(u.id)); groups.push(`<h4><span class="rdot" style="--rc:${esc(r.color || '#99aab5')}"></span>${esc(r.name)} — ${list.length}</h4>${list.map(row).join('')}`);
  }
  const rest = on.filter((u) => !placed.has(u.id));
  $('#memIn').innerHTML = `${groups.join('')}${rest.length ? `<h4>Online — ${rest.length}</h4>${rest.map(row).join('')}` : ''}${off.length ? `<h4>Offline — ${off.length}</h4>${off.map(row).join('')}` : ''}`;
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
    if (c.kind === 'dm') { const o = dmOther(c); h += `<div class="welcome">${av(o, { cls: 'big' })}<h2>${esc(o.displayName)}</h2><p>This is the start of your DMs with <b>@${esc(o.username)}</b>.</p></div>`; }
    else if (c.kind === 'group') h += `<div class="welcome">${groupAv(c, 'big')}<h2>${esc(chanTitle(c))}</h2><p>Welcome to the start of this group chat. Invite more friends with the ${I.invite.replace('<svg', '<svg width="16" height="16" style="vertical-align:-3px"')} button up top.</p></div>`;
    else h += `<div class="welcome"><div class="big">#</div><h2>Welcome to #${esc(c.name)}!</h2><p>This is the very beginning of the channel. Say hi 👋</p></div>`;
  }
  let prev = null, divDone = false;
  const mark = S.unreadMark || 0;
  for (const m of st.list) {
    const d = new Date(m.createdAt);
    if (!prev || new Date(prev.createdAt).toDateString() !== d.toDateString()) h += `<div class="dayDiv">${d.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</div>`;
    if (!divDone && mark && m.id > mark && m.authorId !== S.me.id) { h += '<div class="unreadDiv">New</div>'; divDone = true; }
    const first = !prev || prev.authorId !== m.authorId || prev.content.startsWith('\u0001') || m.replyTo || (d - new Date(prev.createdAt)) > 7 * 60000 || new Date(prev.createdAt).toDateString() !== d.toDateString();
    h += msgHtml(m, first);
    prev = m;
  }
  if (st.hasNewer) h += '<button class="loadMore present" data-a="jumpPresent">You’re looking at older messages · Jump to present ↓</button>';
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
  const fresh = S.freshIds?.has(m.id) ? ' fresh' : '';
  if (m.content.startsWith('\u0001')) return `<div class="msg sys first${fresh}" id="m${m.id}"><div class="sysIc">${I.group}</div><div><b>${nameHtml(u)}</b> ${esc(m.content.slice(1))} <span class="tm">${stamp(m.createdAt)}</span></div></div>`;
  const c = chan(m.channelId);
  const owner = canModMsg(c);
  let content = '';
  if (S.editing === m.id) {
    content = `<div class="editBox"><textarea id="editText" rows="2">${esc(m.content)}</textarea><div class="hint">Enter to save · Esc to <button data-a="cancelEdit">cancel</button></div></div>`;
  } else if (m.content && !(gifLink(m.content))) {
    const fx = /^\/(confetti|fireworks|hearts|snow)\b\s*/.exec(m.content);
    const body = fx ? m.content.slice(fx[0].length) : m.content;
    content = `<div class="mc ${onlyEmoji(m.content) || onlyCustomEmoji(m.content) ? 'jumbo' : ''}">${fx ? `<button class="fxTag" data-a="replayFx" data-k="${fx[1]}" title="Play again">${{ confetti: '🎉', fireworks: '🎆', hearts: '💖', snow: '❄️' }[fx[1]]} ${fx[1]}</button> ` : ''}${fmt(body)}${m.editedAt ? ' <span class="ed">(edited)</span>' : ''}</div>`;
  }
  const atts = m.clipgroup ? [] : [...m.attachments];
  if (m.content && gifLink(m.content) && S.editing !== m.id) atts.unshift({ url: m.content.trim(), name: 'gif', mime: 'image/gif' });
  const attH = (atts.length ? `<div class="atts">${atts.map(attHtml).join('')}</div>` : '')
    + (m.sticker ? `<div class="stkMsg"><img src="${safeUrl(m.sticker.url)}" alt="${esc(m.sticker.name)}" title="${esc(m.sticker.name)}" loading="lazy"></div>` : '')
    + (m.clipgroup ? groupClipHtml(m) : '') + (m.poll ? pollHtml(m) : '') + (S.editing === m.id ? '' : unfurlsHtml(m));
  const reacts = Object.entries(m.reactions || {});
  const reH = reacts.length ? `<div class="reacts">${reacts.map(([e, us]) => `<button class="react ${us.includes(S.me.id) ? 'mine' : ''}" data-a="react" data-id="${m.id}" data-e="${esc(e)}" title="${esc(us.map((x) => user(x).displayName).join(', '))} · Shift+click for a super reaction">${emojiHtml(e)}<b>${us.length}</b></button>`).join('')}<button class="react" data-a="reactPick" data-id="${m.id}" title="Add reaction">${I.smile.replace('<svg', '<svg width="16" height="16"')}</button></div>` : '';
  const replyH = m.replyTo ? `<div class="reply" data-a="jump" data-id="${m.replyTo.id}">${m.replyTo.deleted ? '<span><i>Original message was deleted</i></span>' : `<b>@${esc(user(m.replyTo.authorId).displayName)}</b><span>${esc(m.replyTo.content || (m.replyTo.hasAttachment ? '📎 Attachment' : ''))}</span>`}</div>` : '';
  const acts = `<div class="mActs">${['👍', '😂', '❤️', '💀'].map((e) => `<button data-a="react" data-id="${m.id}" data-e="${e}" title="React ${e}">${e}</button>`).join('')}
    <button data-a="reactPick" data-id="${m.id}" title="More reactions">${I.smile}</button><button data-a="reply" data-id="${m.id}" title="Reply">${I.reply}</button>
    ${canPinIn(c) ? `<button data-a="pinMsg" data-id="${m.id}" title="${m.pinned ? 'Unpin' : 'Pin'}" class="${m.pinned ? 'lit' : ''}">${I.pin}</button>` : ''}${mine && !m.poll && !m.sticker && !m.clipgroup ? `<button data-a="edit" data-id="${m.id}" title="Edit">${I.edit}</button>` : ''}${mine || owner ? `<button data-a="delMsg" data-id="${m.id}" title="Delete">${I.trash}</button>` : ''}</div>`;
  const head = first ? `${replyH}<div class="mh"><span class="n" data-a="profile" data-uid="${u.id}">${nameHtml(u)}</span><span class="tm">${stamp(m.createdAt)}</span>${m.pinned ? `<span class="pinTag" title="Pinned">${I.pin}</span>` : ''}</div>` : '';
  return `<div class="msg ${first ? 'first' : ''} ${mentionsMe(m) ? 'mention' : ''}${fresh}" id="m${m.id}">${first ? av(u, { click: true }) : `<div class="gut">${timeOf(m.createdAt)}</div>`}<div>${head}${content}${attH}${reH}</div>${acts}</div>`;
}
function attHtml(a) {
  const url = safeUrl(a.url); if (!url) return '';
  const mime = a.mime || '';
  if (/^voice-message_/.test(a.name || '') && (mime.startsWith('audio/') || mime.startsWith('video/webm'))) return voiceHtml(a, url);
  if (/^SPOILER_/.test(a.name || '')) return `<div class="spoilAtt" data-a="spoilAtt"><span class="spTag">SPOILER</span>${attHtml({ ...a, name: a.name.slice(8) })}</div>`;
  if (mime.startsWith('image/') && mime !== 'image/svg+xml') {
    const saved = S.gifs.some((g) => g.url === a.url);
    return `<div class="att"><img src="${url}" alt="${esc(a.name)}" loading="lazy" data-a="lightbox" data-src="${url}"><button class="save ${saved ? 'saved' : ''}" data-a="saveGif" data-url="${url}" title="${saved ? 'Saved to your GIFs' : 'Save to your GIF library'}">${saved ? '★ Saved' : '☆ Save'}</button>${a.url.startsWith('/f/') ? `<button class="save cap" data-a="captionGif" data-url="${url}" title="Add captions and make a GIF">✏️ Caption</button>` : ''}</div>`;
  }
  const co = /^clip_(\d+(?:\.\d+)?)_/.exec(a.name || '');
  if (mime.startsWith('video/')) return `<div class="att ${co ? 'clipAtt' : ''}">${co ? `<span class="clipTag">${I.film} Clip</span>` : ''}<video src="${url}" controls preload="metadata" ${co ? `data-off="${co[1]}"` : ''}></video></div>`;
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
    ${p.done ? '' : `<div class="prog">${p.error ? 'Failed' : Math.round(p.progress * 100) + '%'}</div>`}<div class="fn">${esc(p.name)}</div><button class="rm" data-a="rmAtt" data-id="${p.tmp}" title="Remove">✕</button><button class="spBtn ${p.spoiler ? 'on' : ''}" data-a="attSpoiler" data-id="${p.tmp}" title="${p.spoiler ? 'Unmark spoiler' : 'Mark as spoiler'}">${I.eye}</button>${p.spoiler ? '<span class="spLbl">SPOILER</span>' : ''}</div>`).join('');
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
  const atts = pending.filter((p) => p.done).map((p) => ({ url: p.url, name: (p.spoiler ? 'SPOILER_' : '') + p.name, mime: p.mime, size: p.size }));
  if (!content && !atts.length) return;
  if (content === '/shrug') t.value = '¯\\_(ツ)_/¯';
  const body = { channelId: S.view.channelId, content: content === '/shrug' ? '¯\\_(ツ)_/¯' : content, replyTo: S.reply, attachments: atts };
  t.value = ''; autoGrow(t); S.drafts[S.view.channelId] = '';
  const keep = pending; pending = []; S.reply = null; renderComposerExtras();
  const r = await call('send', body);
  const fx = /^\/(confetti|fireworks|hearts|snow)\b/.exec(content);
  if (fx && !r.error) runEffect(fx[1]);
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
  } else if (e.key === 'Escape') { $('#sidePanel')?.remove(); stopRecording(true); closePops(); closeModal(); $('#lightbox')?.remove(); $('.ctx')?.remove(); $('.profileCard')?.remove(); }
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
  const em = [...emojiMap().entries()];
  const custom = em.length ? `<h5>Server emoji</h5>${em.map(([n, url]) => `<button data-a="pickEmoji" data-e=":${esc(n)}:" title=":${esc(n)}:"><img class="cemoji" src="${safeUrl(url)}" alt=""></button>`).join('')}` : '';
  const sup = target.startsWith('react:') ? `<label class="superTog"><input type="checkbox" id="superOn"> ${I.spark.replace('<svg', '<svg width="16" height="16"')} Super reaction (animated burst)</label>` : '';
  p.innerHTML = `${sup}<div class="emojiGrid">${custom}${Object.entries(EMOJI).map(([k, v]) => `<h5>${k}</h5>${v.split(' ').map((e) => `<button data-a="pickEmoji" data-e="${e}">${e}</button>`).join('')}`).join('')}</div>`;
  comp.append(p); sizePop(p);
}
// ---------------- GIF picker (Discord-style) ----------------
const G = { view: 'home', q: '', results: [], page: 1, next: false, loading: false, cats: null, err: '' };
function openGifPop() {
  closePops(); const comp = $('#composer'); if (!comp) return;
  const p = document.createElement('div'); p.className = 'pop gifPop'; p.id = 'gifPop'; comp.append(p);
  G.view = CONFIG.gifSearch ? (G.q ? 'results' : 'home') : 'favs';
  renderGifPop(true);
  if (CONFIG.gifSearch && !G.cats) loadGifCats();
}
function gifTile(g, opts = {}) {
  const saved = S.gifs.some((x) => x.url === g.url);
  const blur = typeof g.blur === 'string' && /^data:image\/[a-z]+;base64,[A-Za-z0-9+/=]+$/.test(g.blur) ? `;background:url('${g.blur}') center/cover` : '';
  return `<div class="g" data-a="sendGif" data-url="${safeUrl(g.url)}" style="aspect-ratio:${(g.w || 4) / (g.h || 3)}${blur}"><img src="${safeUrl(g.preview || g.url)}" loading="lazy" alt="${esc(g.title || 'GIF')}">
    <button class="star ${saved ? 'on' : ''}" data-a="${opts.fav ? 'rmGif' : 'saveGif'}" ${opts.fav ? `data-id="${g.id}"` : `data-url="${safeUrl(g.url)}"`} title="${opts.fav ? 'Remove from favorites' : saved ? 'Remove from favorites' : 'Add to favorites'}">${opts.fav ? '✕' : saved ? '★' : '☆'}</button></div>`;
}
function renderGifPop(focus) {
  const p = $('#gifPop'); if (!p) return;
  const back = G.view !== 'home' && CONFIG.gifSearch ? `<button class="iconBtn gBack" data-a="gifHome" title="Back">‹</button>` : '';
  const search = CONFIG.gifSearch ? `<div class="gSearch">${back}<input class="input" id="gifQ" placeholder="Search ${esc(CONFIG.gifProvider || '')} GIFs" value="${esc(G.view === 'results' ? G.q : '')}" autocomplete="off">${G.view === 'results' && G.q ? '<button class="iconBtn" data-a="gifClear" title="Clear">✕</button>' : ''}</div>`
    : `<div class="gSearch"><b style="flex:1;padding-left:4px">★ Favorites</b></div>`;
  let body = '';
  if (G.view === 'home') {
    const fav = S.gifs[0];
    body = `<div class="gCats">
      <button class="gCat make" data-a="gifMaker"><span>🎬 Make a GIF</span></button>
      <button class="gCat fav" data-a="gifFavs">${fav ? `<img src="${safeUrl(fav.url)}" alt="">` : ''}<span>★ Favorites${S.gifs.length ? ` · ${S.gifs.length}` : ''}</span></button>
      <button class="gCat" data-a="gifCat" data-q="">${G.cats?.find((c) => c.preview) ? `<img src="${safeUrl(G.cats.find((c) => c.preview).preview)}" alt="">` : ''}<span>📈 Trending GIFs</span></button>
      ${(G.cats || []).map((c) => `<button class="gCat" data-a="gifCat" data-q="${esc(c.term)}">${c.preview ? `<img src="${safeUrl(c.preview)}" loading="lazy" alt="">` : ''}<span>${esc(c.label || c.term)}</span></button>`).join('')}
      ${!G.cats ? '<div class="gifEmpty">Loading…</div>' : ''}</div>`;
  } else if (G.view === 'favs') {
    body = S.gifs.length ? `<div class="gifGrid">${S.gifs.map((g) => gifTile({ ...g, w: 4, h: 3 }, { fav: true })).join('')}</div>`
      : `<div class="gifEmpty"><div style="font-size:34px">⭐</div><b>No favorites yet</b><br>Click the ☆ on any GIF (here or in chat) to keep it. Or <button class="linkBtn" data-a="uploadGif">upload your own</button>.</div>`;
    body += `<div class="gFoot"><button class="btn ghost sm" data-a="gifMaker">🎬 Make a GIF</button><button class="btn ghost sm" data-a="uploadGif">+ Upload a GIF</button></div>`;
  } else {
    body = G.results.length ? `<div class="gifGrid" id="gifGrid">${G.results.map((g) => gifTile(g)).join('')}</div>${G.loading ? '<div class="gifEmpty">Loading more…</div>' : ''}`
      : `<div class="gifEmpty">${G.loading ? 'Searching…' : G.err ? esc(G.err) : `No GIFs found for “${esc(G.q)}”`}</div>`;
  }
  const keep = $('#gifQ')?.selectionStart;
  p.innerHTML = search + `<div class="gBody" id="gBody">${body}</div>${CONFIG.gifSearch ? `<div class="gPowered">Powered by ${esc(CONFIG.gifProvider || 'GIF search')}</div>` : ''}`;
  sizePop(p);
  const q = $('#gifQ');
  if (q) {
    q.oninput = () => { clearTimeout(q._t); q._t = setTimeout(() => { const v = q.value.trim(); if (!v) { G.view = 'home'; G.q = ''; renderGifPop(true); } else gifSearch(v); }, 300); };
    q.onkeydown = (e) => { if (e.key === 'Escape') closePops(); if (e.key === 'Enter') { e.preventDefault(); const v = q.value.trim(); if (v) gifSearch(v); } };
    if (focus || document.activeElement === document.body) { q.focus(); try { q.setSelectionRange(keep ?? q.value.length, keep ?? q.value.length); } catch {} }
  }
  const bodyEl = $('#gBody');
  if (bodyEl && G.view === 'results') bodyEl.onscroll = () => { if (bodyEl.scrollTop + bodyEl.clientHeight > bodyEl.scrollHeight - 300) gifMore(); };
}
// KLIPY is called directly from the app (their rules), our server only hands out the key
let gifKey = null;
async function gifProv() {
  if (gifKey) return gifKey;
  try { gifKey = await fetch('/api/gifs/key', { headers: { Authorization: 'Bearer ' + token } }).then((r) => r.json()); } catch { gifKey = { provider: null }; }
  return gifKey;
}
const klipyBase = (k) => `https://api.klipy.com/api/v1/${encodeURIComponent(k.key)}/gifs`;
const klipyCustomer = () => 'huddle-' + (S?.me?.id || 0);
function klipyItem(it) {
  const f = it?.file || {};
  const full = f.md?.gif || f.hd?.gif || f.sm?.gif || f.md?.webp;
  const prev = f.sm?.webp || f.sm?.gif || f.xs?.gif || full;
  if (!full?.url) return null;
  return { url: full.url, preview: prev?.url || full.url, w: prev?.width || full.width || 200, h: prev?.height || full.height || 150, title: it.title || '', slug: it.slug, blur: it.blur_preview };
}
async function gifFetch(q, page) {
  const k = await gifProv();
  if (k.provider === 'KLIPY' && k.key) {
    const qs = new URLSearchParams({ page: String(page), per_page: '24', customer_id: klipyCustomer(), locale: (navigator.language || 'en-US').split('-')[1]?.toLowerCase() || 'us', content_filter: 'medium' });
    if (q) qs.set('q', q);
    const r = await fetch(`${klipyBase(k)}/${q ? 'search' : 'trending'}?${qs}`);
    if (!r.ok) return { results: [], next: false, error: r.status === 429 ? 'GIF search hit its hourly limit — try again soon' : 'GIF search is unavailable right now' };
    const j = await r.json();
    return { results: (j?.data?.data || []).map(klipyItem).filter(Boolean), next: !!j?.data?.has_next };
  }
  const r = await fetch(`/api/gifs/search?q=${encodeURIComponent(q)}&page=${page}`, { headers: { Authorization: 'Bearer ' + token } });
  return r.json();
}
async function klipyShare(url) {
  const g = G.results.find((x) => x.url === url); const k = gifKey;
  if (!g?.slug || k?.provider !== 'KLIPY') return;
  try { fetch(`${klipyBase(k)}/share/${encodeURIComponent(g.slug)}?customer_id=${klipyCustomer()}&q=${encodeURIComponent(G.q || '')}`, { method: 'POST' }); } catch {}
}
async function gifSearch(q) {
  G.view = 'results'; G.q = q; G.page = 1; G.results = []; G.loading = true; G.err = ''; renderGifPop();
  const mine = ++G.seq;
  try { const j = await gifFetch(q, 1); if (mine !== G.seq) return; G.results = j.results || []; G.next = !!j.next; G.err = j.error || ''; } catch { G.err = 'Couldn\'t reach GIF search'; }
  G.loading = false; renderGifPop();
}
G.seq = 0;
async function gifMore() {
  if (G.loading || !G.next || G.view !== 'results') return;
  G.loading = true; const mine = G.seq;
  try {
    const j = await gifFetch(G.q, G.page + 1); if (mine !== G.seq) return;
    G.page++; G.next = !!j.next;
    const add = j.results || [];
    G.results.push(...add);
    const grid = $('#gifGrid'); if (grid) grid.insertAdjacentHTML('beforeend', add.map((g) => gifTile(g)).join(''));
  } catch {}
  G.loading = false;
}
async function loadGifCats() {
  try {
    const k = await gifProv();
    if (k.provider === 'KLIPY' && k.key) {
      const loc = (navigator.language || 'en-US').replace('-', '_');
      const j = await fetch(`${klipyBase(k)}/categories?locale=${encodeURIComponent(loc)}`).then((r) => r.json());
      G.cats = (j?.data?.categories || []).map((c) => ({ term: c.query || c.category, label: c.category, preview: c.preview_url }));
    } else { const r = await fetch('/api/gifs/categories', { headers: { Authorization: 'Bearer ' + token } }); G.cats = (await r.json()).categories || []; }
  } catch { G.cats = []; }
  if (G.view === 'home') renderGifPop();
}
function pickFiles(accept, multiple, cb) { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.multiple = multiple; i.onchange = () => cb([...i.files]); i.click(); }

// ---------------- modals ----------------
// Optional email: only used to reset a forgotten password
let emailStep = null; // null | 'enter' | 'code'
function emailSectionHtml() {
  const a = S.account || {};
  const head = '<h4 class="emH">Email <span class="pill">optional</span></h4><p class="muted" style="margin:0 0 10px">Only used so you can reset your password if you forget it. Friends never see it.</p>';
  if (!a.emailReady) return head + '<p class="muted">Email isn\'t set up on this server yet.</p>';
  if (a.email && !emailStep) return head + `<div class="emRow"><span>✉️ <b>${esc(a.email)}</b> <span class="ok">✓ verified</span></span><div class="btnRow"><button class="btn ghost sm" data-a="emailChange">Change</button><button class="btn ghost sm" data-a="emailRemove">Remove</button></div></div>
    <div class="emRm hidden"><input class="input" type="password" id="emPw" placeholder="Your password to confirm" autocomplete="current-password"><button class="btn danger sm" data-a="emailRemoveGo">Remove email</button></div>`;
  if (emailStep === 'code') return head + `<p style="margin:0 0 8px">We sent a 6-digit code to <b>${esc(S.pendingEmail || '')}</b>. Check spam too.</p><div class="emRow"><input class="input" id="emCode" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="123456"><div class="btnRow"><button class="btn sm" data-a="emailVerify">Verify</button><button class="btn ghost sm" data-a="emailSend">Resend</button><button class="btn ghost sm" data-a="emailCancel">Cancel</button></div></div>`;
  return head + `<div class="emRow"><input class="input" id="emNew" type="email" autocomplete="email" placeholder="you@example.com" value="${esc(S.pendingEmail || '')}"><div class="btnRow"><button class="btn sm" data-a="emailSend">Send code</button>${a.email ? '<button class="btn ghost sm" data-a="emailCancel">Cancel</button>' : ''}</div></div>`;
}
function bindEmailSection(w) {
  $('#emNew', w)?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); A.emailSend(); } });
  $('#emCode', w)?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); A.emailVerify(); } });
}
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
let settingsTab = 'profile';
async function settingsModal(tab = settingsTab) {
  settingsTab = tab;
  stopMicTest();
  const me = S.users.get(S.me.id) || S.me;
  let body = '';
  if (tab === 'profile') body = profileTabHtml(me);
  else if (tab === 'look') body = lookTabHtml();
  else if (tab === 'keys') body = keysTabHtml();
  else if (tab === 'account') {
    body = `<div class="avEdit">${av(me)}<div><button class="btn ghost" data-a="avatarUp">Upload picture</button>${me.avatar ? ' <button class="btn ghost" data-a="avatarRm">Remove</button>' : ''}</div></div>
      <form id="pfForm"><label class="field"><span>Display name</span><input class="input" id="pfName" maxlength="32" value="${esc(me.displayName)}"></label>
      <label class="field"><span>Status</span><input class="input" id="pfStatus" maxlength="80" value="${esc(me.status || '')}" placeholder="Playing something? Busy?"></label>
      <label class="field"><span>Name color</span><div class="swatches">${['#5865f2', '#eb459e', '#3ddc97', '#fee75c', '#ff5468', '#faa61a', '#00b0f4', '#9b59b6', '#e67e22', '#e8eaf0'].map((c) => `<button type="button" class="sw ${me.color === c ? 'on' : ''}" style="background:${c}" data-a="pickColor" data-c="${c}" title="${c}"></button>`).join('')}</div></label>
      <button class="btn">Save profile</button></form><hr class="s">
      ${emailSectionHtml()}<hr class="s">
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
      <label class="field"><span>Noise suppression</span><select class="input" id="sNs">${[['ai', 'AI (best): removes keyboards, fans, dogs, background voices'], ['rnnoise', 'Strong: lighter AI filter for slow PCs'], ['standard', 'Standard: basic browser filter'], ['off', 'Off: raw mic (for music or a studio mic)']].map(([v, l]) => `<option value="${v}" ${nsMode() === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <hr class="s"><label class="field"><span>Output volume (everyone) <b id="outV">${Math.round((prefs.outVol ?? 1) * 100)}%</b></span><input type="range" min="0" max="200" step="5" id="sOut" value="${Math.round((prefs.outVol ?? 1) * 100)}"></label>
      <label class="field"><span>Soundboard volume <b id="sbV">${Math.round((prefs.sbVol ?? 0.6) * 100)}%</b></span><input type="range" min="0" max="200" step="5" id="sSb" value="${Math.round((prefs.sbVol ?? 0.6) * 100)}"></label>
      <p style="color:var(--ink3);font-size:13px;margin-top:-6px">Tip: click a friend in a voice channel to turn them up to 300% or down.</p>
      <label class="field"><span>Camera quality</span><select class="input" id="sCamQ">${Object.entries(CAM_Q).map(([k, q]) => `<option value="${k}" ${(prefs.camQ || '720p') === k ? 'selected' : ''}>${q.label}</option>`).join('')}</select></label>
      <label class="check" style="margin:-4px 0 14px"><input type="checkbox" id="sShareAudio" ${prefs.shareAudio !== false ? 'checked' : ''}> Share computer sound when I screen share</label>
      <label class="field"><span>Your internet upload speed</span><select class="input" id="sUp">${[[3, 'Slow (3 Mbps)'], [8, 'Normal (8 Mbps)'], [20, 'Fast (20 Mbps)'], [50, 'Very fast (50+ Mbps)']].map(([v, l]) => `<option value="${v}" ${(prefs.upMbps || 8) === v ? 'selected' : ''}>${l}</option>`).join('')}</select><small class="muted">Video is split between everyone in the call so voice never gets choppy. Pick lower if friends hear you robotic.</small></label>
      ${desk?.setShareAudioMode ? `<label class="field"><span>Screen share sound</span><select class="input" id="sShareMode"><option value="smart" ${(prefs.shareAudioMode || 'smart') === 'smart' ? 'selected' : ''}>Smart: game/app sound only, friends never hear themselves</option><option value="classic" ${prefs.shareAudioMode === 'classic' ? 'selected' : ''}>Classic: all PC sound (friends may hear an echo of themselves)</option></select></label>` : ''}
      <label class="field"><span>Screen share quality</span><select class="input" id="sShare">${Object.entries(SHARE_Q).map(([k, q]) => `<option value="${k}" ${(prefs.shareQ || '1080p30') === k ? 'selected' : ''}>${q.label}</option>`).join('')}</select></label>
      <hr class="s"><button class="btn ghost" data-a="micTest">Test my mic</button><div class="meter"><i id="micLvl"></i></div>
      <p style="color:var(--ink3);font-size:13px">${devs.some((d) => d.label) ? '' : 'Device names show up after you allow mic access once.'}</p>`;
  } else if (tab === 'notif') {
    body = `<label class="check"><input type="checkbox" id="sAll" ${prefs.notifyAll ? 'checked' : ''}> Notify me for every message (not just DMs and @mentions)</label>
      <label class="check"><input type="checkbox" id="sSounds" ${prefs.sounds ? 'checked' : ''}> Play sounds</label>
      <hr class="s"><h4 class="tabTitle">Notification sound</h4>
      <div class="soundPick">${Object.entries(NOTIF_SOUNDS).map(([k, v]) => `<button class="chip ${(prefs.notifSound || 'chime') === k ? 'on' : ''}" data-a="notifPick" data-k="${k}">🔔 ${v.label}</button>`).join('')}</div>
      <label class="field" style="margin-top:14px"><span>Notification volume <b id="nvV">${Math.round((prefs.notifVol ?? 1) * 100)}%</b></span><input type="range" min="0" max="200" step="5" id="sNotifVol" value="${Math.round((prefs.notifVol ?? 1) * 100)}"></label>
      <p class="muted" style="margin-top:-6px">0% = silent. Above 100% is extra loud.</p>
      <hr class="s"><button class="btn ghost" data-a="testNotif">Send a test notification</button>`;
  } else if (tab === 'app') {
    const clipKey = prefs.keys.clip || 'not set';
    const extra = `<hr class="s"><h4 class="tabTitle">${I.film} Clips</h4><p class="muted" style="margin-top:-4px">Press <span class="keyCap sm">${esc(clipKey)}</span> to save the last 30 seconds of your screen share, including call audio. Change the key in Keybinds.</p>
      ${desk?.clipScreenId ? `<label class="check"><input type="checkbox" id="apClip" ${prefs.clipAlways ? 'checked' : ''}> Always record my screen for clips, even when I'm not sharing (like Medal). Uses some CPU.</label>` : '<p class="muted">The desktop app can also record your screen when you’re not sharing.</p>'}
      <label class="check"><input type="checkbox" id="apClipWatch" ${prefs.clipWatched ? 'checked' : ''}> Also keep a clip buffer of screens I'm watching (uses extra CPU, can make audio choppy on slower PCs)</label>
      <hr class="s"><h4 class="tabTitle">${I.film} Group clips</h4><p class="muted" style="margin-top:-4px">Say <b>“Huddle, clip it”</b>, press <span class="keyCap sm">${esc(prefs.keys.gclip || 'not set')}</span> or tap the 🎬 ALL button in a call, and everyone’s view gets saved together.</p>
      ${desk?.clipScreenId ? `<label class="check"><input type="checkbox" id="apGroup" ${prefs.groupClips ? 'checked' : ''}> Add my view to group clips (records my screen on my PC during calls; only uploaded when someone clips)</label>` : '<p class="muted">In the browser, your view is only included while you’re sharing your screen. The desktop app can include it automatically.</p>'}
      <label class="check"><input type="checkbox" id="apVoice" ${prefs.voiceClip !== false ? 'checked' : ''}> Listen for “Huddle, clip it” during calls${desk?.setVoiceCmd ? ' (uses Windows’ offline speech recognition)' : ' (uses your browser’s speech recognition)'}</label>
      <hr class="s"><h4 class="tabTitle">${I.game} Game activity</h4>
      ${desk?.onGame ? `<label class="check"><input type="checkbox" id="apGame" ${prefs.showGame !== false ? 'checked' : ''}> Show friends what game I'm playing</label>
        <div class="gameNow">${DESK_GAME ? `${I.game}<div><span>Now playing</span><b>${esc(DESK_GAME.name)}</b></div>` : `${I.game}<div><span>No game detected</span><b>Fullscreen games show up automatically</b></div>`}${desk.runningApps ? '<button class="btn sm" data-a="addGame">Add it!</button>' : ''}</div>
        ${Object.keys(prefs.customGames || {}).length ? `<div class="myGames">${Object.entries(prefs.customGames).map(([exe, nm]) => `<span class="chip on">${esc(nm)} <button data-a="rmGame" data-exe="${esc(exe)}" title="Remove">✕</button></span>`).join('')}</div>` : ''}` : '<p class="muted">The Huddle desktop app shows friends what game you’re playing. Browsers can’t see your games.</p>'}`;
    body = desk ? `<p>You're on the Huddle desktop app ${esc(desk.version || '')}.</p><p style="color:var(--ink2)">Server: <b>${esc(location.host)}</b></p><button class="btn ghost" data-a="changeServer">Change server</button>`
      : `<p>You're using Huddle in the browser.</p><p style="color:var(--ink2)">Install Huddle as an app: in Chrome or Edge, click the install icon at the right end of the address bar. You get its own window, a taskbar icon and notifications.</p><a class="btn" href="/" target="_blank" rel="noopener">Install options</a>`;
    body += extra;
  }
  const w = modal(`<div class="settingsGrid"><div class="settingsNav">${[['profile', 'Profile'], ['look', 'Appearance'], ['account', 'Account'], ['voice', 'Voice & video'], ['keys', 'Keybinds'], ['notif', 'Notifications'], ['app', 'App']].map(([k, l]) => `<button class="${tab === k ? 'on' : ''}" data-a="setTab" data-t="${k}">${l}</button>`).join('')}</div><div>${body}</div></div>
    <div class="acts"><button class="btn ghost" data-a="closeModal">Close</button></div>`, 'wide');
  w._onClose = stopMicTest;
  if (tab === 'profile') bindProfileTab(w, me);
  if (tab === 'look') bindLookTab(w);
  if (tab === 'app') {
    const c = $('#apClip', w); if (c) c.onchange = (e) => { prefs.clipAlways = e.target.checked; savePrefs(); syncSettings?.(); clipTick(); toast(e.target.checked ? `Clips on: press ${prefs.keys.clip || 'your clip key'} any time` : 'Always-on clips off'); };
    const cw = $('#apClipWatch', w); if (cw) cw.onchange = (e) => { prefs.clipWatched = e.target.checked; savePrefs(); clipTick(); };
    const gg = $('#apGroup', w); if (gg) gg.onchange = (e) => { prefs.groupClips = e.target.checked; savePrefs(); clipTick(); };
    const vv = $('#apVoice', w); if (vv) vv.onchange = (e) => { prefs.voiceClip = e.target.checked; savePrefs(); voiceCmdSync(); };
    const g = $('#apGame', w); if (g) g.onchange = (e) => { prefs.showGame = e.target.checked; savePrefs(); syncSettings?.(); pushActivity(); };
  }
  if (tab === 'keys') { const k = $('#kPtt', w); if (k) k.onchange = (e) => { prefs.pttOnly = e.target.checked; savePrefs(); applyPtt(); }; }
  if (tab === 'account') {
    $('#pfForm', w).onsubmit = async (e) => { e.preventDefault(); const r = await call('profile:update', { displayName: $('#pfName').value, status: $('#pfStatus').value }); if (r.user) toast('Profile saved'); };
    bindEmailSection(w);
    $('#pwForm', w).onsubmit = async (e) => { e.preventDefault(); const r = await call('password:change', { oldPassword: $('#pwOld').value, newPassword: $('#pwNew').value }); if (!r.error) { toast('Password changed'); $('#pwOld').value = $('#pwNew').value = ''; } };
  } else if (tab === 'voice') {
    $('#sMic', w).onchange = (e) => { prefs.micId = e.target.value; savePrefs(); if (V.channelId) restartMic(); if (micTest) { stopMicTest(); startMicTest(); } };
    $('#sSpk', w).onchange = (e) => { prefs.spkId = e.target.value; savePrefs(); applyOutput(); };
    $('#sCam', w).onchange = (e) => { prefs.camId = e.target.value; savePrefs(); if (V.cam) { stopCam(); startCam(); } };
    $('#sNs', w).onchange = (e) => { prefs.nsMode = e.target.value; prefs.noise = e.target.value !== 'off'; savePrefs(); if (V.channelId) restartMic(); toast(e.target.value === 'ai' ? '🎧 AI noise suppression on' : 'Noise suppression: ' + e.target.selectedOptions[0].text.split(':')[0]); };
    $('#sOut', w).oninput = (e) => { prefs.outVol = e.target.value / 100; $('#outV').textContent = e.target.value + '%'; applyVolumes(); savePrefs(); };
    $('#sSb', w).oninput = (e) => { prefs.sbVol = e.target.value / 100; $('#sbV').textContent = e.target.value + '%'; sbApply(); savePrefs(); };
    $('#sShare', w).onchange = (e) => { prefs.shareQ = e.target.value; savePrefs(); toast('Applies next time you share'); };
    $('#sShareMode', w)?.addEventListener('change', (e) => { prefs.shareAudioMode = e.target.value; savePrefs(); desk?.setShareAudioMode?.(prefs.shareAudioMode); toast('Applies next time you share'); });
    $('#sUp', w).onchange = (e) => { prefs.upMbps = +e.target.value; savePrefs(); retuneAll(); toast('Saved'); };
    $('#sCamQ', w).onchange = (e) => { prefs.camQ = e.target.value; savePrefs(); if (V.cam) { stopCam(); startCam(); } };
    $('#sShareAudio', w).onchange = (e) => { prefs.shareAudio = e.target.checked; savePrefs(); };
  } else if (tab === 'notif') {
    $('#sAll', w).onchange = (e) => { prefs.notifyAll = e.target.checked; savePrefs(); };
    $('#sSounds', w).onchange = (e) => { prefs.sounds = e.target.checked; savePrefs(); };
    const nv = $('#sNotifVol', w); let nvT = 0;
    nv.oninput = (e) => { prefs.notifVol = e.target.value / 100; $('#nvV').textContent = e.target.value + '%'; savePrefs(); clearTimeout(nvT); nvT = setTimeout(() => playNotifSound(), 120); };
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
  const pg = S.view.guildId ? S.guilds.get(S.view.guildId) : null;
  const pRoles = pg ? rolesOf(pg, u.id) : [];
  const modB = pg && outranks(pg, u.id) ? [can(pg, PERM.ROLES) && (pg.roles || []).length ? `<button class="btn ghost sm" data-a="modRoles" data-uid="${u.id}">Roles</button>` : '', can(pg, PERM.TIMEOUT) ? `<button class="btn ghost sm" data-a="modTimeout" data-uid="${u.id}">${timedOutLeft(pg, u.id) ? 'Remove timeout' : 'Timeout'}</button>` : '', can(pg, PERM.KICK) ? `<button class="btn ghost sm" data-a="modKick" data-uid="${u.id}">Kick</button>` : '', can(pg, PERM.BAN) ? `<button class="btn danger sm" data-a="modBan" data-uid="${u.id}">Ban</button>` : ''].join('') : '';
  el.innerHTML = profileCardHtml(u) + (pRoles.length ? `<div class="pcRoles">${pRoles.map((r) => `<span class="rchip" style="--rc:${esc(r.color || '#99aab5')}">${esc(r.name)}</span>`).join('')}</div>` : '') + (modB ? `<div class="pcMod">${I.shield}${modB}</div>` : '') + `<div class="pcActs">${u.id !== S.me.id ? `<button class="btn full" data-a="openDm" data-uid="${u.id}">Message</button>${V.channelId && V.peersUids?.().includes(u.id) ? `<label class="volRow">${I.vol.replace('<svg', '<svg width="16" height="16"')}<input type="range" min="0" max="300" value="${Math.round((V.volumes[u.id] ?? 1) * 100)}" data-vol="${u.id}"><b>${Math.round((V.volumes[u.id] ?? 1) * 100)}%</b></label>` : ''}` : '<button class="btn ghost full" data-a="settings" data-t="profile">Edit profile</button>'}</div>`;
  if (u.theme?.a) el.style.setProperty('--pa', u.theme.a);
  if (u.theme?.b) el.style.setProperty('--pb', u.theme.b);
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
    ctxMenu(e.clientX, e.clientY, `<button data-a="renameChan" data-id="${c.id}">Rename channel</button>${g && can(g, PERM.SERVER) ? `<button class="d" data-a="delChan" data-id="${c.id}">Delete channel</button>` : ''}`);
  } else if (t.dataset.ctx === 'vuser') {
    const uid = +t.dataset.uid; if (uid === S.me.id) return;
    volPop(uid, e.clientX, e.clientY);
  }
});
document.addEventListener('mousedown', (e) => {
  if (!e.target.closest('.ctx')) $('.ctx')?.remove();
  if (!e.target.closest('.profileCard') && !e.target.closest('[data-a="profile"]')) $('.profileCard')?.remove();
  if (!e.target.closest('.pop') && !e.target.closest('[data-a="gifPop"],[data-a="emojiPop"],[data-a="reactPick"],[data-a="soundPop"]')) closePops();
});

// =====================================================================
// Phone layout: slide-out drawers, swipe gestures, bottom sheets, long-press on messages
// =====================================================================
const isPhone = () => matchMedia('(max-width:700px)').matches;
function setDrawer(which) {
  const a = $('#app'); a.classList.toggle('sideOpen', which === 'side'); a.classList.toggle('memOpen', which === 'mem'); syncScrim();
}
function syncScrim() {
  const a = $('#app'); const on = isPhone() && (a.classList.contains('sideOpen') || a.classList.contains('memOpen') || !!document.querySelector('.pop'));
  document.body.classList.toggle('scrimOn', on);
}
new MutationObserver(syncScrim).observe(document.body, { childList: true, subtree: true });
$('#mScrim').addEventListener('click', () => { closePops(); setDrawer(null); });
const membersAvailable = () => { const c = S && chan(S.view.channelId); return !!c && ((c.kind === 'text' && !!c.guildId) || c.kind === 'group'); };
let swipe = null;
document.addEventListener('touchstart', (e) => {
  swipe = null;
  if (!isPhone() || !S || e.touches.length !== 1) return;
  if (e.target.closest('input,textarea,.pop,.modalWrap,.sheetWrap,.ctx,.profileCard,.tiles,video,pre,code,.settingsNav,.sheetReacts')) return;
  const t = e.touches[0]; swipe = { x: t.clientX, y: t.clientY, t: Date.now() };
}, { passive: true });
document.addEventListener('touchend', (e) => {
  if (!swipe) return; const t = e.changedTouches[0];
  const dx = t.clientX - swipe.x, dy = t.clientY - swipe.y, quick = Date.now() - swipe.t < 700; swipe = null;
  if (!quick || Math.abs(dx) < 55 || Math.abs(dy) > Math.abs(dx) * 0.7) return;
  const a = $('#app'), side = a.classList.contains('sideOpen'), mem = a.classList.contains('memOpen');
  if (dx > 0) { if (mem) setDrawer(null); else if (!side) setDrawer('side'); }
  else if (side) setDrawer(null);
  else if (!mem && membersAvailable()) { S.showMembers = true; renderMembers(); setDrawer('mem'); }
}, { passive: true });
// Bottom sheet (used for message actions on phones)
function closeSheet() { const w = $('.sheetWrap'); if (!w) return; w.classList.add('out'); setTimeout(() => w.remove(), 180); }
function sheet(html, cls = '') {
  $('.sheetWrap')?.remove();
  const w = document.createElement('div'); w.className = 'sheetWrap';
  w.innerHTML = `<div class="sheet ${cls}"><div class="sheetGrab"></div>${html}</div>`;
  const opened = Date.now();
  w.addEventListener('click', (e) => { if (e.target === w && Date.now() - opened < 650) return; if (e.target === w || e.target.closest('[data-a]')) setTimeout(closeSheet, 0); });
  document.body.append(w); return w;
}
function findMsg(id) { for (const st of Object.values(S?.msgs || {})) { const m = st.list.find((x) => x.id === id); if (m) return m; } return null; }
function msgSheet(id) {
  const m = findMsg(id); if (!m || m.content.startsWith('\u0001')) return;
  const u = user(m.authorId), mine = m.authorId === S.me.id, c = chan(m.channelId), owner = canModMsg(c);
  const preview = m.content ? esc(m.content.slice(0, 90)) + (m.content.length > 90 ? '…' : '') : '📎 Attachment';
  sheet(`<div class="sheetMsg">${av(u, { noDeco: true })}<div><b>${esc(u.displayName)}</b><span>${preview}</span></div></div>
    <div class="sheetReacts">${['👍', '😂', '❤️', '💀', '🔥', '😭', '👀'].map((e) => `<button data-a="react" data-id="${id}" data-e="${e}">${e}</button>`).join('')}<button data-a="reactPick" data-id="${id}" title="More">${I.smile}</button></div>
    <div class="sheetList"><button data-a="reply" data-id="${id}">${I.reply}<span>Reply</span></button>
    ${m.content ? `<button data-a="copyMsg" data-id="${id}">${I.clip}<span>Copy text</span></button>` : ''}
    ${canPinIn(c) ? `<button data-a="pinMsg" data-id="${id}">${I.pin}<span>${m.pinned ? 'Unpin message' : 'Pin message'}</span></button>` : ''}
    ${mine && !m.poll && !m.sticker && !m.clipgroup ? `<button data-a="edit" data-id="${id}">${I.edit}<span>Edit message</span></button>` : ''}
    <button data-a="profile" data-uid="${u.id}">${I.users}<span>View profile</span></button>
    ${mine || owner ? `<button class="d" data-a="delMsg" data-id="${id}">${I.trash}<span>Delete message</span></button>` : ''}</div>`);
}
// Long-press a message (or right-click on phones) for actions
let press = null;
const endPress = () => { if (press) { clearTimeout(press.timer); press.m.classList.remove('pressing'); press = null; } };
document.addEventListener('touchstart', (e) => {
  endPress();
  const m = e.target.closest('#msgs .msg[id^="m"]'); if (!m || !isPhone() || m.classList.contains('sys')) return;
  if (e.target.closest('a,button,video,audio,textarea,input,.editBox,.reacts')) return;
  const t = e.touches[0]; m.classList.add('pressing');
  press = { m, x: t.clientX, y: t.clientY, timer: setTimeout(() => { const id = +m.id.slice(1); endPress(); navigator.vibrate?.(12); msgSheet(id); }, 420) };
}, { passive: true });
document.addEventListener('touchmove', (e) => { if (press && Math.hypot(e.touches[0].clientX - press.x, e.touches[0].clientY - press.y) > 10) endPress(); }, { passive: true });
document.addEventListener('touchend', endPress); document.addEventListener('touchcancel', endPress);
document.addEventListener('contextmenu', (e) => { if (isPhone() && e.target.closest('#msgs .msg')) e.preventDefault(); });
matchMedia('(max-width:700px)').addEventListener('change', () => { setDrawer(null); });

// ---------------- click actions ----------------
const A = {
  home: (el) => go({ home: true }, !!el?.closest?.('#rail')),
  guild: (el) => go({ guildId: +el.dataset.id }, true),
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
  gIconUp: () => pickAndCrop({ title: 'Crop server icon', aspect: 1, outW: 512, outH: 512, round: true }, async (url) => { await call('guild:update', { guildId: S.view.guildId, icon: url }); setTimeout(guildSettings, 200); }),
  gIconRm: async () => { await call('guild:update', { guildId: S.view.guildId, icon: null }); setTimeout(guildSettings, 200); },
  renameChan: (el) => { $('.ctx')?.remove(); const c = chan(+el.dataset.id); promptModal('Rename channel', 'Channel name', c.name, (v) => call('channel:update', { channelId: c.id, name: v })); },
  delChan: (el) => { $('.ctx')?.remove(); const c = chan(+el.dataset.id); confirmModal(`Delete #${c.name}?`, 'All its messages will be gone for good.', 'Delete', () => call('channel:delete', { channelId: c.id })); },
  editTopic: (el) => { const c = chan(+el.dataset.id); if (c.kind !== 'text') return; promptModal('Channel topic', 'Topic', c.topic || '', (v) => call('channel:update', { channelId: c.id, topic: v })); },
  toggleMembers: () => {
    if (isPhone()) { S.showMembers = true; renderMembers(); return setDrawer($('#app').classList.contains('memOpen') ? null : 'mem'); }
    S.showMembers = !S.showMembers; LS.set('huddle_members', S.showMembers); renderMembers(); renderMainHead(); },
  sideToggle: () => setDrawer($('#app').classList.contains('sideOpen') ? null : 'side'),
  copyMsg: (el) => { const m = findMsg(+el.dataset.id); (navigator.clipboard?.writeText(m?.content || '') || Promise.reject()).then(() => toast('Copied')).catch(() => toast('Couldn\'t copy')); },
  msgMore: (el) => msgSheet(+el.dataset.id),
  settings: (el) => { $('.profileCard')?.remove(); settingsModal(el?.dataset?.t || settingsTab); }, setTab: (el) => settingsModal(el.dataset.t),
  logout: () => { closeModal(); logout(); },
  avatarUp: () => pickAndCrop({ title: 'Crop your profile picture', aspect: 1, outW: 512, outH: 512, round: true }, async (url) => { await call('profile:update', { avatar: url }); setTimeout(() => settingsModal(settingsTab), 150); }),
  avatarRm: async () => { await call('profile:update', { avatar: null }); setTimeout(() => settingsModal(settingsTab), 150); },
  bannerUp: () => pickAndCrop({ title: 'Crop your banner', aspect: 3, outW: 1200, outH: 400, round: false }, async (url) => { await call('profile:update', { banner: url }); setTimeout(() => settingsModal('profile'), 150); }),
  bannerRm: async () => { await call('profile:update', { banner: null }); setTimeout(() => settingsModal('profile'), 150); },
  bgUp: () => pickAndCrop({ title: 'Crop your profile background', aspect: 0.75, outW: 600, outH: 800, round: false }, async (url) => { await call('profile:update', { bg: url }); setTimeout(() => settingsModal('profile'), 150); }),
  bgRm: async () => { await call('profile:update', { bg: null }); setTimeout(() => settingsModal('profile'), 150); },
  pickGif: (el) => gifChooser(el.dataset.f, el.dataset.l),
  pfColor: (el) => { draftProfile.color = el.dataset.c; $$('.sw').forEach((x) => x.classList.toggle('on', x === el)); renderProfilePreview(); },
  pfNameStyle: (el) => { draftProfile.theme.nameStyle = el.dataset.k; $$('.chip[data-a="pfNameStyle"]').forEach((x) => x.classList.toggle('on', x === el)); renderProfilePreview(); },
  pfDeco: (el) => { draftProfile.decoration = el.dataset.k; $$('.decoOpt').forEach((x) => x.classList.toggle('on', x === el)); renderProfilePreview(); },
  pfSave: () => saveProfile(),
  pfLook: (el) => {
    const l = PROFILE_LOOKS.find((x) => x.k === el.dataset.k); if (!l || !draftProfile) return;
    Object.assign(draftProfile, { color: l.color, decoration: l.decoration, theme: { ...l.theme }, status: l.status, bio: l.bio });
    $('#pfStatus').value = l.status; $('#pfBio').value = l.bio; $('#pfA').value = l.theme.a; $('#pfB').value = l.theme.b; $('#pfColor').value = l.color;
    $$('.lookBtn').forEach((x) => x.classList.toggle('on', x === el));
    $$('.decoOpt').forEach((x) => x.classList.toggle('on', x.dataset.k === l.decoration));
    $$('.chip[data-a="pfNameStyle"]').forEach((x) => x.classList.toggle('on', x.dataset.k === l.theme.nameStyle));
    $$('.sw').forEach((x) => x.classList.toggle('on', x.dataset.c === l.color));
    renderProfilePreview(); toast(`${l.label} look applied — hit Save profile to keep it`);
  },
  lookPreset: (el) => { LOOK.preset = el.dataset.k; LOOK.accent = ''; saveLook(); settingsModal('look'); },
  lookAccReset: () => { LOOK.accent = ''; saveLook(); settingsModal('look'); },
  lookSet: (el) => { LOOK[el.dataset.key] = el.dataset.v; saveLook(); settingsModal('look'); },
  lookBg: (el) => { LOOK.chatBg = el.dataset.k; LOOK.chatImg = ''; saveLook(); settingsModal('look'); },
  lookBgImg: () => pickFiles('image/*', false, async ([f]) => { if (!f) return; try { const r = await uploadFile(f); LOOK.chatImg = r.url; saveLook(); settingsModal('look'); } catch (e) { toast(e.message); } }),
  lookReset: () => { LOOK = { ...LOOK_DEFAULT }; saveLook(); settingsModal('look'); },
  newDmModal: () => newDmModal(),
  groupAdd: (el) => { const c = chan(+el.dataset.id); if (c) groupAddModal(c); },
  groupSettings: (el) => { const c = chan(+el.dataset.id); if (c) groupSettingsModal(c); },
  groupRename: (el) => { const c = chan(+el.dataset.id); if (c) promptModal('Rename group', 'Group name', c.name || '', async (v) => { const r = await call('group:update', { channelId: c.id, name: v }); if (r.dm) S.dms.set(r.dm.id, r.dm); renderAll(); }); },
  groupLeave: (el) => { const id = +el.dataset.id; confirmModal('Leave group?', 'You won\'t get its messages anymore unless someone adds you back.', 'Leave', () => call('group:leave', { channelId: id })); },
  groupIconUp: (el) => { const id = +el.dataset.id; pickAndCrop({ title: 'Crop group icon', aspect: 1, outW: 512, outH: 512, round: true }, async (url) => { const x = await call('group:update', { channelId: id, icon: url }); if (x.dm) { S.dms.set(x.dm.id, x.dm); groupSettingsModal(x.dm); renderAll(); } }); },
  groupIconRm: async (el) => { const x = await call('group:update', { channelId: +el.dataset.id, icon: null }); if (x.dm) { S.dms.set(x.dm.id, x.dm); groupSettingsModal(x.dm); renderAll(); } },
  emojiUp: () => emojiAddFlow(),
  emojiRm: async (el) => { await call('emoji:remove', { id: +el.dataset.id }); setTimeout(guildSettings, 200); },
  soundUp: () => { $('#sbPop')?.remove(); soundAddModal(); },
  soundRm: async (el) => { await call('sound:remove', { id: +el.dataset.id }); setTimeout(guildSettings, 200); },
  soundPreview: (el) => playSound(el.dataset.url),
  soundPop: () => $('#sbPop') ? $('#sbPop').remove() : soundPop(),
  soundPlay: (el) => { call('sound:play', { id: +el.dataset.id }); el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); },
  volBtn: (el, e) => { e.stopPropagation(); const r = el.getBoundingClientRect(); volPop(+el.dataset.uid, r.left, r.bottom + 6); },
  vuserClick: (el, e) => { const uid = +el.dataset.uid; if (uid === S.me.id) return; volPop(uid, e.clientX, e.clientY); },
  volSet: (el) => { const uid = +el.dataset.uid, v = +el.dataset.v; setUserVol(uid, v); for (const r of $$(`[data-vol="${uid}"]`)) r.value = v; for (const b of $$(`[data-volv="${uid}"]`)) b.textContent = v + '%'; renderStage(); },
  replayFx: (el) => runEffect(el.dataset.k),
  sbMute: (el) => { if ((prefs.sbVol ?? 0.6) > 0) { prefs.sbPrev = prefs.sbVol ?? 0.6; prefs.sbVol = 0; } else prefs.sbVol = prefs.sbPrev || 0.6; savePrefs(); const v = Math.round(prefs.sbVol * 100); $('#sbVolR').value = v; $('#sbVolV').textContent = v + '%'; el.textContent = v ? '🔈' : '🔇'; sbApply(); },
  sbStop: () => stopSounds(),
  layoutReset: () => { delete LOOK.sideW; delete LOOK.memW; delete LOOK.callH; delete LOOK.pops; LOOK.zoom = 100; saveLook(); settingsModal('look'); },
  notifPick: (el) => { prefs.notifSound = el.dataset.k; savePrefs(); playNotifSound(el.dataset.k); $$('.soundPick .chip').forEach((x) => x.classList.toggle('on', x === el)); },
  gifMaker: () => openGifMaker(),
  gmSel: (el) => { GM.sel = +el.dataset.i; gmRenderCaps(); },
  gmAdd: () => { GM.caps.push(newCap('', 0.5)); GM.sel = GM.caps.length - 1; gmRenderCaps(); $('#gmText')?.focus(); },
  gmDel: () => { GM.caps.splice(GM.sel, 1); GM.sel = Math.max(0, GM.sel - 1); gmRenderCaps(); },
  gmPos: (el) => { const c = GM.caps[GM.sel]; if (c) { c.y = +el.dataset.y; c.x = 0.5; } },
  captionGif: (el, e) => { e.stopPropagation(); gifMakerFromUrl(el.dataset.url); },
  keyRec: (el) => { recording = el.dataset.k; settingsModal('keys'); },
  keyClear: (el) => { prefs.keys[el.dataset.k] = ''; if (el.dataset.k === 'ptt') { prefs.pttOnly = false; applyPtt(); } savePrefs(); pushDesktopKeys(); settingsModal('keys'); },
  keyReset: () => { prefs.keys = { mute: 'Ctrl+Shift+M', deafen: 'Ctrl+Shift+D', ptt: '', leave: '', clip: 'Alt+C', gclip: 'Alt+Shift+C' }; prefs.pttOnly = false; applyPtt(); savePrefs(); pushDesktopKeys(); settingsModal('keys'); },
  emailChange: () => { emailStep = 'enter'; S.pendingEmail = ''; settingsModal('account'); },
  emailCancel: () => { emailStep = null; S.pendingEmail = ''; settingsModal('account'); },
  emailSend: async () => {
    const v = $('#emNew')?.value ?? S.pendingEmail; if (!v) return toast('Type your email first');
    const r = await call('email:set', { email: v }); if (r.error) return;
    S.pendingEmail = v.trim(); emailStep = 'code'; toast('Code sent, check your inbox'); settingsModal('account');
  },
  emailVerify: async () => {
    const r = await call('email:verify', { code: $('#emCode')?.value || '' }); if (r.error) return;
    S.account = r; emailStep = null; S.pendingEmail = ''; toast('Email verified ✓'); settingsModal('account');
  },
  emailRemove: () => { $('.emRm')?.classList.remove('hidden'); $('#emPw')?.focus(); },
  emailRemoveGo: async () => { const r = await call('email:remove', { password: $('#emPw')?.value || '' }); if (r.error) return; S.account = r; toast('Email removed'); settingsModal('account'); },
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
  react: (el, e) => { const burst = e.shiftKey && !el.classList.contains('mine'); call('react', { messageId: +el.dataset.id, emoji: el.dataset.e, burst }); if (burst) burstAt(+el.dataset.id, el.dataset.e); },
  reactPick: (el) => openEmojiPop('react:' + el.dataset.id),
  pickEmoji: (el) => {
    const tgt = $('#emojiPop')?.dataset.target || 'composer';
    if (tgt.startsWith('react:')) { const burst = !!$('#superOn')?.checked; call('react', { messageId: +tgt.slice(6), emoji: el.dataset.e, burst }); if (burst) burstAt(+tgt.slice(6), el.dataset.e); closePops(); return; }
    const t = $('#cText'); if (!t) return;
    const s = t.selectionStart ?? t.value.length; t.value = t.value.slice(0, s) + el.dataset.e + t.value.slice(t.selectionEnd ?? s); t.focus(); t.selectionStart = t.selectionEnd = s + el.dataset.e.length;
  },
  emojiPop: () => $('#emojiPop') ? closePops() : openEmojiPop('composer'),
  gifPop: () => $('#gifPop') ? closePops() : openGifPop(),
  gifHome: () => { G.view = 'home'; G.q = ''; G.seq++; renderGifPop(true); },
  gifClear: () => { G.view = 'home'; G.q = ''; G.seq++; renderGifPop(true); },
  gifFavs: () => { G.view = 'favs'; renderGifPop(); },
  gifCat: (el) => gifSearch(el.dataset.q || '').then(() => { if (!el.dataset.q) { G.q = ''; const q = $('#gifQ'); if (q) q.placeholder = 'Trending — type to search'; } }),
  sendGif: (el, e) => { if (e.target.closest('.rm')) return; klipyShare(el.dataset.url); sendGif(el.dataset.url); },
  saveGif: async (el, e) => { e.stopPropagation(); const url = el.dataset.url; const had = S.gifs.find((g) => g.url === url); if (had) { await call('gif:remove', { id: had.id }); toast('Removed from favorites'); } else { await call('gif:save', { url }); toast('Added to favorites ★'); } if (!el.closest('#gifPop')) setTimeout(() => renderMsgs(), 150); },
  rmGif: (el, e) => { e.stopPropagation(); call('gif:remove', { id: +el.dataset.id }); },
  uploadGif: () => pickFiles('image/gif,image/webp,image/png,image/jpeg,video/mp4', true, async (files) => { for (const f of files) { try { const r = await uploadFile(f); await call('gif:save', { url: r.url }); } catch (e) { toast(e.message); } } toast('Added to your GIFs'); }),
  lightbox: (el) => { const d = document.createElement('div'); d.id = 'lightbox'; d.innerHTML = `<img src="${esc(el.dataset.src)}" alt=""><a href="${esc(el.dataset.src)}" target="_blank" rel="noopener">Open original</a>`; d.onclick = (e) => { if (e.target.tagName !== 'A') d.remove(); }; document.body.append(d); },
  spoil: (el) => el.classList.add('open'),
  jump: (el) => { const m = document.getElementById('m' + el.dataset.id); if (m) { m.scrollIntoView({ block: 'center', behavior: 'smooth' }); m.classList.add('hl'); setTimeout(() => m.classList.remove('hl'), 1500); } },
  loadOlder: () => loadHistory(S.view.channelId, true),
  toggleMute: () => setMute(!V.muted), toggleDeaf: () => setDeaf(!V.deafened),
  toggleCam: () => V.cam ? stopCam() : startCam(), toggleScreen: () => V.screen ? stopScreen() : startScreen(),
  startCall: async (el) => { const id = +el.dataset.id; await joinVoice(id); if (el.dataset.video && V.channelId === id) startCam(); },
  focusTile: (el, e) => { if (e?.target?.closest?.('button')) return; V.focus = V.focus === el.dataset.k ? null : el.dataset.k; renderStage(); },
  watchStream: (el) => { const sid = el.dataset.sid; V.watching.add(sid); sig(sid, { watch: true }); V.focus = sid + ':screen'; renderStage(); },
  stopWatch: (el) => { const sid = el.dataset.sid; V.watching.delete(sid); sig(sid, { watch: false }); if (V.focus === sid + ':screen') V.focus = null; renderStage(); },
  hidePreview: () => { V.hidePreview = true; if (V.focus === 'me:screen') V.focus = null; renderStage(); },
  showPreview: () => { V.hidePreview = false; renderStage(); },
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
const V = { channelId: null, guildId: null, mic: null, camStream: null, screenStream: null, peers: new Map(), muted: false, deafened: false, cam: false, screen: false, focus: null, watching: new Set(), hidePreview: false, volumes: LS.get('huddle_vols', {}), meters: new Map(), speaking: new Set() };
V.peersUids = () => [...V.peers.values()].map((p) => p.uid);
const nsMode = () => prefs.nsMode || (prefs.noise === false ? 'off' : 'ai');
// Echo cancellation stays on unless the filter is fully off; the browser's own denoiser is only used in "standard"
// (the AI filters do a much better job and stacking them makes voices sound watery).
const micConstraints = () => ({ deviceId: prefs.micId ? { exact: prefs.micId } : undefined, echoCancellation: nsMode() !== 'off', noiseSuppression: nsMode() === 'standard', autoGainControl: nsMode() !== 'off' });
// AI noise suppression (GTCRN / RNNoise, run locally in an AudioWorklet, nothing leaves your PC)
const NS = { ctx: null, wasm: {}, mods: {} };
async function denoise(raw, mode) {
  const kind = mode === 'rnnoise' ? 'rnnoise' : 'gtcrn';
  NS.ctx ||= new AudioContext({ sampleRate: 48000, latencyHint: 'interactive' });
  if (NS.ctx.state === 'suspended') await NS.ctx.resume().catch(() => {});
  NS.mods[kind] ||= NS.ctx.audioWorklet.addModule(`/vendor/ns/${kind}-worklet.js`);
  const simd = kind === 'rnnoise' && WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]));
  NS.wasm[kind] ||= fetch(`/vendor/ns/${kind === 'rnnoise' ? (simd ? 'rnnoise_simd' : 'rnnoise') : 'gtcrn'}.wasm`).then((r) => { if (!r.ok) throw new Error('wasm ' + r.status); return r.arrayBuffer(); });
  const [, wasmBinary] = await Promise.all([NS.mods[kind], NS.wasm[kind]]);
  const src = NS.ctx.createMediaStreamSource(raw);
  const node = new AudioWorkletNode(NS.ctx, `@sapphi-red/web-noise-suppressor/${kind}`, { processorOptions: { maxChannels: 1, wasmBinary: wasmBinary.slice(0) }, channelCount: 1, channelCountMode: 'explicit' });
  const dest = NS.ctx.createMediaStreamDestination(); dest.channelCount = 1;
  src.connect(node).connect(dest);
  const out = dest.stream, t = out.getAudioTracks()[0], stop0 = t.stop.bind(t);
  // stopping the clean track also releases the real mic
  t.stop = () => { stop0(); raw.getTracks().forEach((x) => x.stop()); try { src.disconnect(); node.disconnect(); node.port.postMessage('destroy'); } catch {} };
  raw.getAudioTracks()[0]?.addEventListener('ended', () => t.stop());
  out.rawMic = raw; return out;
}
const sig = (to, data) => socket.emit('voice:signal', { to, data });
const pushState = () => api('voice:state', { muted: V.muted, deafened: V.deafened, video: V.cam, screen: V.screen, camStream: V.camStream?.id || null, screenStream: V.screenStream?.id || null });

async function getMic() {
  let raw;
  try { raw = await navigator.mediaDevices.getUserMedia({ audio: micConstraints() }); }
  catch { try { raw = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { return null; } }
  const mode = nsMode();
  if (mode === 'ai' || mode === 'rnnoise') {
    try { return await denoise(raw, mode); }
    catch (e) {
      console.warn('AI noise suppression failed, using standard', e);
      raw.getTracks().forEach((x) => x.stop());
      try { return await navigator.mediaDevices.getUserMedia({ audio: { ...micConstraints(), noiseSuppression: true } }); } catch { return null; }
    }
  }
  return raw;
}
window.__huddleMic = { get: getMic, mode: (m) => { prefs.nsMode = m; } }; // for testing
async function joinVoice(channelId) {
  if (V.channelId === channelId) return renderMain();
  if (V.channelId) leaveVoice(true);
  const c = chan(channelId); if (!c) return;
  try { const r = await fetch('/api/ice', { headers: { Authorization: 'Bearer ' + token } }); const j = await r.json(); if (j.iceServers?.length) CONFIG.iceServers = j.iceServers; } catch {}
  audioCtx();
  V.mic = await getMic();
  if (!V.mic) toast('No microphone access — you\'re joining muted. Allow mic access to talk.', 5000);
  else V.mic.getAudioTracks().forEach((t) => { t.enabled = micShouldBeOn(); });
  V.vkey = Math.random().toString(36).slice(2) + Date.now().toString(36);
  const r = await call('voice:join', { channelId, vkey: V.vkey });
  if (r.error) { V.mic?.getTracks().forEach((t) => t.stop()); V.mic = null; return; }
  V.channelId = channelId; V.guildId = c.guildId || null;
  stopRing(channelId);
  if (V.mic) meter(S.me.id, V.mic);
  for (const p of r.peers || []) createPeer(p.socketId, p.userId, p.vkey);
  W.state = r.watch || null; W.recvAt = Date.now(); setTimeout(groupClipIntro, 1200);
  GM2.game = null; if (r.game) setTimeout(() => setGame(r.game, channelId), 300);
  sfx.join(); pushState(); startMeterLoop();
  renderSide(); if (S.view.channelId === channelId) renderMain();
}
// Our link to the server dropped and came back. Voice goes directly between PCs, so keep those connections
// running and just tell the server we're back with the same call session (no audio cut).
async function rejoinVoice() {
  const ch = V.channelId;
  for (const p of V.peers.values()) p.unconfirmed = true;
  const r = await api('voice:join', { channelId: ch, vkey: V.vkey, resume: true, state: { muted: V.muted, deafened: V.deafened } });
  if (r.error) return leaveVoice();
  for (const x of r.peers || []) adoptPeer(x.socketId, x.userId, x.vkey);
  if (r.game) setGame(r.game, ch);
  setTimeout(() => { for (const p of [...V.peers.values()]) if (p.unconfirmed) closePeer(p.sid); renderStage(); }, 15000);
  pushState(); renderStage();
}
// A friend's (new) socket id for a call session we may already be connected to: keep the connection, just re-label it
function adoptPeer(sid, uid, vkey) {
  if (V.peers.has(sid)) { const p = V.peers.get(sid); p.unconfirmed = false; clearTimeout(p.leaveT); if (vkey) p.vkey = vkey; return p; }
  const old = vkey && [...V.peers.values()].find((p) => p.vkey === vkey && p.uid === uid);
  if (old && old.pc.connectionState !== 'closed' && old.pc.connectionState !== 'failed') {
    clearTimeout(old.leaveT); old.unconfirmed = false;
    V.peers.delete(old.sid); for (const k of old.meterKeys) { const m = V.meters.get(k); if (m) { V.meters.delete(k); V.meters.set(k, m); } }
    if (V.watching?.delete(old.sid)) V.watching.add(sid);
    old.sid = sid; V.peers.set(sid, old); renderStage(); return old;
  }
  if (old) closePeer(old.sid);
  return createPeer(sid, uid, vkey);
}
function leaveVoice(silent) {
  ctlEnd(true);
  V.vkey = null; stopSounds(); if (W.state) { W.state = null; renderWatch(); } if (GM2.game) { GM2.game = null; renderGame(); }
  if (!V.channelId) return;
  api('voice:leave');
  for (const sid of [...V.peers.keys()]) closePeer(sid);
  for (const s of [V.mic, V.camStream, V.screenStream]) s?.getTracks().forEach((t) => t.stop());
  V.mic = V.camStream = V.screenStream = null; V.cam = V.screen = false; V.focus = null; V.watching = new Set();
  V.meters.clear(); V.speaking.clear();
  const was = V.channelId; V.channelId = null; V.guildId = null;
  if (!silent) sfx.leave();
  renderSide(); if (S?.view.channelId === was) renderMain();
}
function localStreams() { return [V.mic, V.camStream, V.screenStream].filter(Boolean); }
function createPeer(sid, uid, vkey) {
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
      if (!p.audio.has(st.id)) {
        const a = new Audio(); a.autoplay = true; a.srcObject = st; $('#audioSinks').append(a); p.audio.set(st.id, a);
        try { // route through a gain node so friends can be boosted past 100%
          const ctx = audioCtx(); const src = ctx.createMediaStreamSource(st); const g = ctx.createGain();
          src.connect(g).connect(master); (p.gains ||= new Map()).set(st.id, { g, src }); a.muted = true;
        } catch { a.muted = false; }
        applyOutput(); applyVolumes(); a.play().catch(() => {});
      }
      try { const rc = pc.getReceivers().find((r) => r.track === track); if (rc && 'jitterBufferTarget' in rc) rc.jitterBufferTarget = 60; } catch {}
      if (!V.meters.has(uid + ':' + st.id)) { meter(uid, st, st.id); p.meterKeys.push(uid + ':' + st.id); }
    }
    track.onunmute = () => renderStage();
    st.onremovetrack = () => renderStage();
    renderStage();
  };
  p.born = Date.now(); p.fails = 0; p.vkey = vkey || null;
  try { p.dc = pc.createDataChannel('ctl', { negotiated: true, id: 3, ordered: true }); p.dc.onmessage = (e) => ctlData(p, e.data); } catch {}
  pc.onconnectionstatechange = () => {
    const st = pc.connectionState; clearTimeout(p.discT);
    if (st === 'disconnected') p.discT = setTimeout(() => { if (V.peers.get(sid) === p && pc.connectionState !== 'connected') { p.fails++; pc.restartIce?.(); } }, 2500);
    if (st === 'failed') { p.fails++; if (p.fails >= 3) return resetPeer(p, 'failed'); pc.restartIce?.(); if (!p.warned) { p.warned = true; toast(`Reconnecting to ${user(uid).displayName}…`, 4000); } }
    if (st === 'connected') { if (V.watching?.has(p.sid)) sig(p.sid, { watch: true }); p.warned = false; p.fails = 0; p.upAt = Date.now(); for (const sd of p.senders.values()) if (sd.track) tuneSender(sd, sd.track); }
    renderStage();
  };
  for (const s of localStreams()) for (const t of s.getTracks()) { const sd = pc.addTrack(t, s); p.senders.set(t.id, sd); tuneSender(sd, t, pc); gateScreen(p, t, sd); }
  setTimeout(retuneAll, 0);
  return p;
}
// Tear down and rebuild one friend's connection (both sides do it) when it's stuck
function resetPeer(p, why) {
  if (!V.channelId || V.peers.get(p.sid) !== p) return;
  if (Date.now() - (p.resetAt || 0) < 8000) return;
  console.warn('voice: rebuilding connection to', p.uid, why);
  sig(p.sid, { reset: true }); const { sid, uid, vkey } = p; closePeer(sid); const np = createPeer(sid, uid, vkey); np.resetAt = Date.now();
}
// Every 4s: check that audio is really arriving from each friend; if it stopped, fix the connection
setInterval(async () => {
  if (!V.channelId) return;
  for (const p of [...V.peers.values()]) {
    const pc = p.pc; const st = pc.connectionState;
    if ((st === 'new' || st === 'connecting') && Date.now() - p.born > 15000) { resetPeer(p, 'stuck connecting'); continue; }
    if (st !== 'connected') continue;
    let pk = 0; try { (await pc.getStats()).forEach((r) => { if (r.type === 'inbound-rtp' && r.kind === 'audio') pk += r.packetsReceived || 0; }); } catch { continue; }
    if (!p.audio.size || (!p.lastPk && pk === 0)) continue; // they have no mic yet: nothing to check
    if (pk > (p.lastPk ?? -1)) { p.lastPk = pk; p.stall = 0; continue; }
    if (Date.now() - (p.upAt || 0) < 6000) continue;
    p.stall = (p.stall || 0) + 1;
    if (p.stall === 2) { console.warn('voice: no audio from', p.uid, '- restarting ICE'); pc.restartIce?.(); }
    if (p.stall >= 4) {
      const h = (V.heal ||= {}); const k = p.uid; const rec = (h[k] || []).filter((t) => Date.now() - t < 120000);
      if (rec.length >= 2) { p.stall = 0; p.lastPk = pk; continue; } // tried twice already: their mic is probably just off/unplugged
      h[k] = [...rec, Date.now()]; resetPeer(p, 'no audio');
    }
  }
}, 4000);
function closePeer(sid) {
  const p = V.peers.get(sid); if (!p) return;
  clearTimeout(p.discT); setTimeout(retuneAll, 0);
  try { p.pc.close(); } catch {}
  for (const a of p.audio.values()) { a.srcObject = null; a.remove(); }
  for (const { g, src } of (p.gains || new Map()).values()) { try { src.disconnect(); g.disconnect(); } catch {} }
  for (const k of p.meterKeys) V.meters.delete(k);
  V.peers.delete(sid);
}
async function onSignal({ from, userId, vkey, data }) {
  if (!V.channelId) return;
  if (data.ctl) return ctlSignal(from, userId, data);
  if ('watch' in data) { const pw = V.peers.get(from) || (vkey && [...V.peers.values()].find((x) => x.vkey === vkey)); if (pw) { pw.watching = !!data.watch; applyWatch(pw); } return; }
  if (data.reset) { const cur = V.peers.get(from) || (vkey && [...V.peers.values()].find((x) => x.vkey === vkey)); if (cur && Date.now() - (cur.resetAt || 0) < 3000) return; if (cur) closePeer(cur.sid); const np = createPeer(from, userId, vkey); np.resetAt = Date.now(); return; }
  const p = V.peers.get(from) || adoptPeer(from, userId, vkey);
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
const SHARE_Q = { '720p30': { w: 1280, h: 720, fps: 30, br: 2500000, label: '720p · 30fps' }, '1080p30': { w: 1920, h: 1080, fps: 30, br: 4500000, label: '1080p · 30fps' }, '1080p60': { w: 1920, h: 1080, fps: 60, br: 7000000, label: '1080p · 60fps (HD)' }, '1440p60': { w: 2560, h: 1440, fps: 60, br: 10000000, label: '1440p · 60fps (Source)' } };
const CAM_Q = { '480p': { w: 854, h: 480, br: 1200000, label: '480p (saves data)' }, '720p': { w: 1280, h: 720, br: 2500000, label: '720p HD' }, '1080p': { w: 1920, h: 1080, br: 4500000, label: '1080p Full HD' } };
function preferCodecs(pc, sender) {
  // H.264 runs on the graphics card on almost every PC, so it's far lighter than VP9/AV1 (which are CPU-only and
  // get encoded once per friend in a call). Prefer it, then VP8, and only then the heavy codecs.
  try {
    const tr = pc.getTransceivers().find((t) => t.sender === sender); if (!tr?.setCodecPreferences) return;
    const caps = RTCRtpReceiver.getCapabilities?.('video')?.codecs || []; if (!caps.length) return;
    const rank = (c) => /h264/i.test(c.mimeType) ? (/packetization-mode=1/.test(c.sdpFmtpLine || '') ? 0 : 1) : /vp8/i.test(c.mimeType) ? 2 : /vp9/i.test(c.mimeType) ? 3 : /av1/i.test(c.mimeType) ? 4 : 5;
    tr.setCodecPreferences([...caps].sort((a, b) => rank(a) - rank(b)));
  } catch {}
}
// Everyone in a call gets their own copy of your video, so split your upload between them and always put voice first.
const upBudget = () => (prefs.upMbps || 8) * 1e6;
function tuneSender(sender, track, pc) {
  if (!sender || !track) return;
  try {
    const prm = sender.getParameters(); if (!prm.encodings?.length) return;
    const e = prm.encodings[0];
    if (track.kind === 'audio') {
      const isShare = !!V.screenStream?.getTracks().includes(track);
      Object.assign(e, { priority: 'high', networkPriority: 'high', maxBitrate: isShare ? 128000 : 64000 });
      sender.setParameters(prm).catch(() => {}); return;
    }
    const isScreen = !!V.screenStream?.getTracks().includes(track), isCam = !!V.camStream?.getTracks().includes(track);
    if (!isScreen && !isCam) return;
    if (pc) preferCodecs(pc, sender);
    const q = isScreen ? (SHARE_Q[prefs.shareQ] || SHARE_Q['1080p30']) : { ...(CAM_Q[prefs.camQ] || CAM_Q['720p']), fps: 30 };
    const n = Math.max(1, V.peers.size);
    const part = isScreen ? (V.cam ? 0.7 : 0.85) : (V.screen ? 0.15 : 0.6);
    Object.assign(e, { maxBitrate: Math.max(250000, Math.min(q.br, Math.floor(upBudget() * part / n))), maxFramerate: q.fps, scaleResolutionDownBy: 1,
      priority: isScreen ? 'medium' : 'low', networkPriority: isScreen ? 'medium' : 'low' });
    prm.degradationPreference = isScreen ? (q.fps >= 60 ? 'maintain-framerate' : 'balanced') : 'balanced';
    sender.setParameters(prm).catch(() => {});
  } catch {}
}
function retuneAll() { for (const p of V.peers.values()) for (const sd of p.senders.values()) if (sd.track) tuneSender(sd, sd.track); }
function addLocal(stream) { for (const p of V.peers.values()) for (const t of stream.getTracks()) { const sd = p.pc.addTrack(t, stream); p.senders.set(t.id, sd); tuneSender(sd, t, p.pc); gateScreen(p, t, sd); } }
// Screen shares are opt-in to watch (like Discord): a friend's copy is paused until they press "Watch stream"
const isScreenTrack = (t) => !!V.screenStream && V.screenStream.getTracks().includes(t);
function gateScreen(p, t, sd) { if (!isScreenTrack(t)) return; sd.replaceTrack(p.watching ? t : null).catch(() => {}); }
function applyWatch(p) { if (!V.screenStream) return; for (const t of V.screenStream.getTracks()) { const sd = p.senders.get(t.id); if (sd) sd.replaceTrack(p.watching ? t : null).then(() => tuneSender(sd, t)).catch(() => {}); } renderStage(); }
function removeLocal(stream) {
  for (const p of V.peers.values()) for (const t of stream.getTracks()) { const s = p.senders.get(t.id); if (s) { try { p.pc.removeTrack(s); } catch {} p.senders.delete(t.id); } }
  stream.getTracks().forEach((t) => t.stop());
}
async function restartMic() {
  const old = V.mic; const fresh = await getMic(); if (!fresh) return toast('Couldn\'t open that microphone');
  const nt = fresh.getAudioTracks()[0]; nt.enabled = micShouldBeOn();
  if (old) {
    const ot = old.getAudioTracks()[0];
    for (const p of V.peers.values()) { const s = p.senders.get(ot.id); if (s) { await s.replaceTrack(nt); p.senders.delete(ot.id); p.senders.set(nt.id, s); } }
    ot.stop(); old.removeTrack(ot); old.addTrack(nt); fresh.removeTrack(nt);
  } else { V.mic = fresh; addLocal(fresh); }
  meter(S.me.id, V.mic);
}
function micShouldBeOn() { return !V.muted && !V.deafened && (!pttMode() || pttHeld); }
function applyPtt() { V.mic?.getAudioTracks().forEach((t) => { t.enabled = micShouldBeOn(); }); renderSide(); }
function setMute(m) {
  V.muted = m; if (!m && V.deafened) V.deafened = false;
  V.mic?.getAudioTracks().forEach((t) => { t.enabled = micShouldBeOn(); });
  applyVolumes(); tone(m ? [500] : [700], 0.07); if (V.channelId) pushState(); renderSide(); renderStage();
}
function setDeaf(d) {
  V.deafened = d;
  V.mic?.getAudioTracks().forEach((t) => { t.enabled = micShouldBeOn(); });
  applyVolumes(); sbApply(); tone(d ? [400, 300] : [300, 500], 0.07); if (V.channelId) pushState(); renderSide(); renderStage();
}
let master = null;
function audioCtx() {
  actx ||= new (window.AudioContext || window.webkitAudioContext)();
  if (actx.state === 'suspended') actx.resume().catch(() => {});
  if (!master) { master = actx.createGain(); master.connect(actx.destination); master.gain.value = prefs.outVol ?? 1; if (prefs.spkId && actx.setSinkId) actx.setSinkId(prefs.spkId).catch(() => {}); }
  return actx;
}
document.addEventListener('pointerdown', () => { if (actx?.state === 'suspended') actx.resume().catch(() => {}); });
// If the speakers/headset change or Windows pauses audio, get friends' voices playing again
function rebuildAudio() {
  const old = actx; actx = null; master = null; audioCtx();
  for (const p of V.peers.values()) {
    for (const [sid, gg] of (p.gains || new Map())) {
      try { gg.src.disconnect(); gg.g.disconnect(); } catch {}
      const st = p.streams.get(sid); if (!st) continue;
      try { const src = actx.createMediaStreamSource(st); const g = actx.createGain(); src.connect(g).connect(master); p.gains.set(sid, { g, src }); } catch {}
    }
    for (const k of p.meterKeys) V.meters.delete(k); p.meterKeys = [];
    for (const [sid, st] of p.streams) if (st.getAudioTracks().length) { meter(p.uid, st, sid); p.meterKeys.push(p.uid + ':' + sid); }
  }
  if (V.mic) meter(S.me.id, V.mic);
  applyVolumes(); applyOutput(); try { old?.close(); } catch {}
}
// If Huddle's audio engine stops (device change, screen-share capture, Windows hiccup), friends would go silent.
// Watchdog: resume it; if it won't run, play friends directly through their <audio> elements (bypass), then rebuild.
let audioBad = 0, audioBypass = false;
function setBypass(on) {
  if (audioBypass === on) return; audioBypass = on;
  for (const p of V.peers.values()) {
    const v = V.deafened ? 0 : (V.volumes[p.uid] ?? 1);
    for (const [sid, a] of p.audio) { const gg = p.gains?.get(sid); if (on) { a.muted = v === 0; a.volume = Math.min(1, v); try { gg?.g.disconnect(); } catch {} a.play().catch(() => {}); } else { a.muted = !!gg; try { gg?.g.connect(master); } catch {} } }
  }
  console.warn('voice: audio bypass', on ? 'ON' : 'off');
}
async function fixAudio(manual) {
  try { await actx?.resume(); } catch {}
  if (!actx || actx.state !== 'running' || manual) { setBypass(false); rebuildAudio(); try { await actx.resume(); } catch {} }
  for (const p of V.peers.values()) for (const a of p.audio.values()) a.play().catch(() => {});
  if (actx.state !== 'running') setBypass(true);
  if (manual) { for (const p of [...V.peers.values()]) resetPeer(p, 'manual fix'); toast('Audio reset 🔧'); }
}
// Starting/stopping a screen share (Windows grabs the PC's sound at that moment) can leave call audio silent even
// though everything reports "running". Quietly rebuild the speaker output, like the 🔧 button minus the reconnect.
function refreshOutput() {
  if (!V.channelId) return;
  setBypass(false); rebuildAudio(); actx?.resume().catch(() => {});
  for (const p of V.peers.values()) for (const a of p.audio.values()) a.play().catch(() => {});
  applyVolumes(); applyOutput();
}
// What the 🔧 button does, automatically: fresh speaker output + quick reconnect to everyone.
function shareFix() {
  if (!V.channelId) return; refreshOutput();
  for (const p of [...V.peers.values()]) { p.resetAt = 0; resetPeer(p, 'screen share changed'); }
  // if any reconnect didn't land (both sides reconnecting at once can cross wires), redo just that one quickly
  for (const ms of [6000, 13000]) setTimeout(() => { for (const p of [...V.peers.values()]) if (p.pc.connectionState !== 'connected') { p.resetAt = 0; resetPeer(p, 'retry after share fix'); } }, ms);
}
setInterval(() => {
  if (!V.channelId || !actx) return;
  if (actx.state === 'running') { audioBad = 0; if (audioBypass) setBypass(false); return; }
  audioBad++; actx.resume().catch(() => {});
  if (audioBad === 2) setBypass(true);
  if (audioBad >= 3 && audioBad % 3 === 0) { console.warn('voice: audio output stuck (' + actx.state + '), rebuilding'); rebuildAudio(); if (audioBypass) { audioBypass = false; setBypass(true); } }
}, 2000);
navigator.mediaDevices?.addEventListener?.('devicechange', () => { if (!V.channelId) return; setTimeout(() => { applyOutput(); actx?.resume().catch(() => {}); }, 500); });
function applyVolumes() {
  if (master) master.gain.value = prefs.outVol ?? 1;
  for (const p of V.peers.values()) {
    const v = V.deafened ? 0 : (V.volumes[p.uid] ?? 1);
    for (const [sid, a] of p.audio) { const gg = p.gains?.get(sid); if (gg) gg.g.gain.value = v; if (!gg || audioBypass) { a.volume = Math.min(1, v); a.muted = v === 0; } }
  }
}
function applyOutput() {
  if (actx?.setSinkId) actx.setSinkId(prefs.spkId || '').catch(() => {});
  for (const p of V.peers.values()) for (const a of p.audio.values()) if (a.setSinkId) a.setSinkId(prefs.spkId || '').catch(() => {});
}
function setUserVol(uid, pct) { V.volumes[uid] = Math.max(0, Math.min(300, pct)) / 100; LS.set('huddle_vols', V.volumes); applyVolumes(); }
function volPop(uid, x, y) {
  if (uid === S.me.id) return;
  const v = Math.round((V.volumes[uid] ?? 1) * 100);
  const el = ctxMenu(x, y, `<label class="volHead">${av(user(uid), { noDeco: true })}<span>${esc(user(uid).displayName)}</span></label>
    <label>User volume <b data-volv="${uid}">${v}%</b><input type="range" min="0" max="300" step="5" value="${v}" data-vol="${uid}"></label>
    <div class="volPresets">${[0, 50, 100, 150, 200, 300].map((n) => `<button data-a="volSet" data-uid="${uid}" data-v="${n}">${n === 0 ? 'Mute' : n + '%'}</button>`).join('')}</div>
    <button data-a="openDm" data-uid="${uid}">Message</button>`);
  return el;
}
document.addEventListener('input', (e) => {
  const r = e.target.closest?.('[data-vol]'); if (!r) return;
  const uid = +r.dataset.vol; setUserVol(uid, +r.value);
  for (const b of $$(`[data-volv="${uid}"]`)) b.textContent = r.value + '%';
  const lab = r.parentElement?.querySelector('b'); if (lab) lab.textContent = r.value + '%';
});
async function startCam() {
  if (!V.channelId) return;
  try {
    const cq = CAM_Q[prefs.camQ] || CAM_Q['720p'];
    V.camStream = await navigator.mediaDevices.getUserMedia({ video: { deviceId: prefs.camId ? { exact: prefs.camId } : undefined, width: { ideal: cq.w }, height: { ideal: cq.h }, frameRate: { ideal: 30, max: 30 }, aspectRatio: { ideal: 16 / 9 } } });
    const ct = V.camStream.getVideoTracks()[0]; if (ct) ct.contentHint = 'motion';
  } catch { return toast('Couldn\'t open your camera'); }
  V.cam = true; addLocal(V.camStream); await pushState(); renderSide(); renderStage();
}
function stopCam() { if (V.camStream) removeLocal(V.camStream); V.camStream = null; V.cam = false; pushState(); renderSide(); renderStage(); }
async function startScreen() {
  if (!V.channelId) return;
  try {
    const q = SHARE_Q[prefs.shareQ] || SHARE_Q['1080p30'];
    const wantAudio = prefs.shareAudio !== false;
    V.screenStream = await navigator.mediaDevices.getDisplayMedia({
      video: { frameRate: { ideal: q.fps, max: q.fps }, width: { ideal: q.w, max: q.w }, height: { ideal: q.h, max: q.h } },
      // raw computer sound (no voice processing), and leave out Huddle's own audio so friends don't hear themselves
      audio: wantAudio ? { echoCancellation: false, noiseSuppression: false, autoGainControl: false, suppressLocalAudioPlayback: false, ...(desk ? {} : { restrictOwnAudio: true }) } : false,
      systemAudio: wantAudio ? 'include' : 'exclude', windowAudio: wantAudio ? 'system' : 'exclude', selfBrowserSurface: 'exclude', surfaceSwitching: 'include',
    });
  } catch (e) { if (e?.name !== 'NotAllowedError') toast('Screen share didn\'t start'); return; }
  const vt = V.screenStream.getVideoTracks()[0];
  if (vt) { vt.contentHint = (SHARE_Q[prefs.shareQ] || SHARE_Q['1080p30']).fps >= 60 ? 'motion' : 'detail'; vt.onended = () => stopScreen(); }
  if (!V.screenStream.getAudioTracks().length && prefs.shareAudio !== false && desk?.startAppAudio) { const t = await appAudioTrack(); if (t) V.screenStream.addTrack(t); }
  const at = V.screenStream.getAudioTracks()[0];
  if (at) at.contentHint = 'music';
  else if (prefs.shareAudio !== false && !desk) shareAudioTip();
  V.screen = true; V.hidePreview = false; for (const p of V.peers.values()) p.watching = false; addLocal(V.screenStream); await pushState(); V.focus = 'me:screen'; renderSide(); renderStage();
  setTimeout(shareFix, 1500);
}
// Desktop app: sound for screen shares comes from a small Windows helper that leaves Huddle's own audio out
// (window share = just that app's sound; screen share = everything except Huddle), so friends never hear themselves.
const AA = { ctx: null, node: null, dest: null, carry: null, ready: null };
const AA_WORKLET = `class P extends AudioWorkletProcessor{constructor(){super();this.n=48000*2*4;this.b=new Float32Array(this.n);this.w=0;this.r=0;this.have=0;this.on=false;this.target=48000*2*0.12;this.max=48000*2*0.45;this.fade=0;
this.port.onmessage=(e)=>{const s=new Int16Array(e.data);let w=this.w;const n=this.n;for(let i=0;i<s.length;i++){this.b[w]=s[i]/32768;w++;if(w===n)w=0}this.w=w;this.have+=s.length;
if(this.have>this.max){const drop=(this.have-this.target)&~1;this.r=(this.r+drop)%n;this.have-=drop}}}
process(i,o){const L=o[0][0],R=o[0][1]||o[0][0];const N=L.length;
if(!this.on){if(this.have>=this.target){this.on=true;this.fade=0}else{L.fill(0);R.fill(0);return true}}
const n=this.n;for(let k=0;k<N;k++){if(this.have>=2){let g=1;if(this.fade<256){g=this.fade/256;this.fade++}L[k]=this.b[this.r]*g;R[k]=this.b[this.r+1]*g;this.r+=2;if(this.r>=n)this.r-=n;this.have-=2}else{L[k]=0;R[k]=0;this.on=false}}
return true}}registerProcessor('pcm-player',P)`;
desk?.onAppAudio?.((chunk) => {
  if (!AA.node) return;
  let u = chunk instanceof Uint8Array ? chunk : new Uint8Array(chunk);
  if (AA.carry) { const m = new Uint8Array(AA.carry.length + u.length); m.set(AA.carry); m.set(u, AA.carry.length); u = m; AA.carry = null; }
  const even = u.length - (u.length % 4); if (u.length > even) AA.carry = u.slice(even);
  if (!even) return; const out = new Uint8Array(even); out.set(u.subarray(0, even));
  AA.node.port.postMessage(out.buffer, [out.buffer]);
});
if (!prefs.aaReset1) { prefs.aaReset1 = true; prefs.shareAudioMode = 'smart'; savePrefs(); }
desk?.setShareAudioMode?.(prefs.shareAudioMode || 'smart'); desk?.setCustomGames?.(prefs.customGames || {});
desk?.onAppAudioEnded?.(() => { if (AA.node && V.screen) toast('Screen share sound stopped'); });
async function appAudioTrack() {
  let r; try { r = await desk.startAppAudio(); } catch (e) { r = { ok: false, reason: e.message }; }
  if (!r?.ok) {
    if (r?.reason && r.reason !== 'no-plan') toast(`🔇 Sharing without sound: Windows wouldn’t give clean PC sound (${String(r.reason).slice(0, 60)}). Stop and share again to retry.`, 7000);
    return null;
  }
  try {
    AA.ctx ||= new AudioContext({ sampleRate: 48000 });
    if (AA.ctx.state === 'suspended') await AA.ctx.resume();
    AA.ready ||= AA.ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([AA_WORKLET], { type: 'text/javascript' })));
    await AA.ready;
    AA.node = new AudioWorkletNode(AA.ctx, 'pcm-player', { numberOfInputs: 0, outputChannelCount: [2] });
    AA.dest = AA.ctx.createMediaStreamDestination(); AA.node.connect(AA.dest); AA.carry = null;
    AA.an = AA.ctx.createAnalyser(); AA.an.fftSize = 1024; AA.node.connect(AA.an); AA.mode = r.mode; AA.src = null;
    toast(r.mode === 'window' ? '🔊 Sharing that app’s sound only' : r.mode === 'mix' ? '🔊 Sharing sound from your games & apps (never Huddle, so nobody hears themselves)' : '🔊 Sharing your PC sound (without Huddle)', 4000);
    return AA.dest.stream.getAudioTracks()[0];
  } catch (e) { console.warn('app audio', e); desk.stopAppAudio(); return null; }
}
// what sound your stream carries: live meter + which apps (and what was left out)
function shareSndHtml() {
  if (!V.screenStream?.getAudioTracks().length) return `🔇 <em>No sound${prefs.shareAudio === false ? '' : ' (Windows couldn’t share it cleanly)'}</em>`;
  if (!AA.an) return '🔊 <span class="lvl"><i></i></span><em>PC sound</em>';
  const src = AA.src?.sources || [], sk = (AA.src?.skipped || []).filter((x) => !/^pid /.test(x));
  const what = AA.mode === 'window' ? 'that window' : src.length ? src.slice(0, 4).join(', ') + (src.length > 4 ? ` +${src.length - 4}` : '') : 'nothing playing yet';
  return `🔊 <span class="lvl"><i></i></span><em>${esc(what)}</em>${sk.length ? `<small title="${esc(sk.join(', '))}">left out: ${esc(sk.slice(0, 3).join(', '))}</small>` : ''}`;
}
desk?.onAppAudioSources?.((x) => { AA.src = x; document.querySelectorAll('.shareSnd').forEach((el) => { el.innerHTML = shareSndHtml(); }); });
setInterval(() => {
  if (!V.screen || !AA.an) return; const els = document.querySelectorAll('.shareSnd .lvl i'); if (!els.length) return;
  const b = new Float32Array(AA.an.fftSize); AA.an.getFloatTimeDomainData(b); let pk = 0; for (const v of b) pk = Math.max(pk, Math.abs(v));
  const pct = pk < 0.001 ? 0 : Math.max(4, Math.min(100, (20 * Math.log10(pk) + 50) * 2)); els.forEach((i) => { i.style.width = pct + '%'; });
}, 80);
function appAudioStop() { try { desk?.stopAppAudio?.(); } catch {} AA.src = null; AA.mode = null; if (!AA.node) return; try { AA.node.disconnect(); } catch {} AA.an = null; AA.dest?.stream.getTracks().forEach((t) => t.stop()); AA.node = null; AA.dest = null; AA.carry = null; }
function shareAudioTip() {
  const t = document.createElement('div'); t.className = 'toast tipToast';
  t.innerHTML = `<b>🔇 Friends can see your screen but can't hear it.</b><br>To share sound: stop sharing, share again, pick the <b>Entire screen</b> tab (or a browser tab) and turn on <b>Share system audio</b>. Chrome can't send sound from a single app window.<div style="margin-top:8px;display:flex;gap:8px"><button class="btn sm" data-k="again">Share again</button><button class="btn ghost sm" data-k="ok">Got it</button></div>`;
  $('#toasts').append(t);
  const kill = setTimeout(() => t.remove(), 20000);
  t.onclick = async (e) => { const k = e.target.closest('button')?.dataset.k; if (!k) return; clearTimeout(kill); t.remove(); if (k === 'again') { stopScreen(); startScreen(); } };
}
function stopScreen() { appAudioStop(); if (CTL.ctrlSid) ctlRevoke('share ended'); setTimeout(shareFix, 1200); if (!V.screenStream) return; removeLocal(V.screenStream); V.screenStream = null; V.screen = false; if (V.focus === 'me:screen') V.focus = null; pushState(); renderSide(); renderStage(); }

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
      if (m.uid === S.me.id && !micShouldBeOn()) continue;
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
function stageHtml(compact) { return `<div class="stage ${compact ? 'compact' : ''}" id="stage"><div class="tiles" id="tiles"></div><div class="stageBar" id="stageBar"></div>${compact ? '<div class="callGrip" data-grip="call" title="Drag to resize · double-click to reset"></div>' : ''}</div>`; }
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
      if (V.screen && V.screenStream) tiles.push({ k: 'me:screen', u, stream: V.hidePreview ? null : V.screenStream, screen: true, self: true, viewers: [...V.peers.values()].filter((x) => x.watching).length });
    } else {
      const p = V.peers.get(v.socketId);
      const cs = v.video && v.camStream && p?.streams.get(v.camStream);
      const st = p?.pc.connectionState || 'new';
      const net = st === 'connected' ? null : st === 'failed' || st === 'disconnected' ? { cls: 'bad', txt: 'no connection' } : { cls: 'wait', txt: 'connecting…' };
      tiles.push({ k: v.socketId + ':cam', u, stream: cs || null, cam: true, muted: v.muted, deaf: v.deafened, net });
      if (v.screen) { const w = V.watching.has(v.socketId); tiles.push({ k: v.socketId + ':screen', sid: v.socketId, u, stream: w ? (v.screenStream && p?.streams.get(v.screenStream)) || null : null, screen: true, net, watch: w }); }
      else if (V.watching.delete(v.socketId) && V.focus === v.socketId + ':screen') V.focus = null;
    }
  }
  if (V.focus && !tiles.some((t) => t.k === V.focus)) V.focus = null;
  const shown = V.focus ? tiles.filter((t) => t.k === V.focus) : tiles;
  tilesEl.classList.toggle('focus', !!V.focus);
  tilesEl.innerHTML = shown.map((t) => `<div class="tile ${t.cam && t.stream ? 'cam' : ''} ${t.screen ? 'scr' : ''}" data-a="focusTile" data-k="${esc(t.k)}" data-uid="${t.u.id}" title="Click to ${V.focus ? 'show everyone' : 'focus'} · double-click for fullscreen">
    ${!t.self && t.cam ? `<button class="tileVol" data-a="volBtn" data-uid="${t.u.id}" title="Volume">${I.vol}<span>${Math.round((V.volumes[t.u.id] ?? 1) * 100)}%</span></button>` : ''}
    ${t.screen && !t.self && !t.watch ? `<div class="streamCard">${av(t.u, { noDeco: true })}<b>${esc(t.u.displayName)} is streaming</b><button class="btn sm" data-a="watchStream" data-sid="${esc(t.sid)}">${I.screen} Watch stream</button></div>`
      : t.screen && t.self && !t.stream ? `<div class="streamCard">${I.screen}<b>You’re sharing your screen</b><span>${t.viewers ? `👀 ${t.viewers} watching` : 'Nobody’s watching yet'}</span><button class="btn ghost sm" data-a="showPreview">Show preview</button></div>`
      : t.stream ? `<div data-vid="${esc(t.k)}"></div>` : av(t.u)}
    ${t.screen && t.watch && t.stream ? (CTL.target === t.sid ? `<div class="ctlBtns"><button class="btn sm ${CTL.lock ? 'lit' : ''}" data-a="ctlLock" title="Lock your mouse to the game (for shooters). Esc unlocks.">🔒 ${CTL.lock ? 'Mouse locked' : 'Lock mouse'}</button><button class="btn sm danger" data-a="ctlEnd">Stop playing</button></div>` : CTL.asked === t.sid ? '<div class="ctlBtns"><span class="ctlWait">Waiting for them to allow…</span></div>' : `<div class="ctlBtns"><button class="btn sm" data-a="ctlAsk" data-sid="${esc(t.sid)}" title="Ask to play on their PC with your keyboard & mouse">🎮 Ask to play</button></div>`) : ''}
    ${t.screen && (t.watch || (t.self && t.stream)) ? `<button class="tileClose" data-a="${t.self ? 'hidePreview' : 'stopWatch'}" data-sid="${esc(t.sid || '')}" title="${t.self ? 'Hide my preview (still sharing)' : 'Stop watching'}">✕</button>` : ''}
    ${t.self && t.screen ? `<div class="shareSnd" title="What your friends hear from your PC">${shareSndHtml()}</div>` : ''}
    <div class="lbl">${t.screen ? '🖥️ ' : ''}${esc(t.u.displayName)}${t.self ? ' (you)' : ''}${t.screen ? '\'s screen' : ''}${t.deaf ? I.headOff : t.muted ? I.micOff : ''}${t.self && t.screen && t.stream ? ` · 👀 ${t.viewers}` : ''}${t.net ? ` <span class="net ${t.net.cls}">${t.net.txt}</span>` : (t.screen && t.watch && !t.stream ? ' · loading…' : '')}</div></div>`).join('')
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
    <button class="${V.screen ? 'lit' : ''}" data-a="toggleScreen" title="${V.screen ? 'Stop sharing' : 'Share your screen (' + (SHARE_Q[prefs.shareQ] || SHARE_Q['1080p30']).label + ')'}">${I.screen}</button>
    ${V.guildId ? `<button data-a="soundPop" title="Soundboard">${I.sound}</button>` : ''}
    <button class="${W.state ? 'lit' : ''}" data-a="watchOpen" title="Watch YouTube together">${I.tv}</button>
    <button class="${GM2.game ? 'lit' : ''}" data-a="gamesOpen" title="Play a board game">${I.dice}</button>
    <button data-a="fixAudio" title="Can't hear anyone? Reset audio">${I.wrench}</button>
    <button class="gclipBtn" data-a="groupClip" title="Group clip: save everyone’s view (say “Huddle, clip it” or ${esc(prefs.keys.gclip || 'set a key')})">${I.film}<span>ALL</span></button>
    ${CLIP.key ? `<button class="clipRec" data-a="saveClip" title="Save the last 30 seconds (${esc(prefs.keys.clip || 'set a key in Keybinds')})">${I.film}</button>` : ''}
    <button class="hang" data-a="leaveVoice" title="Leave">${I.hang}</button>`;
}
function attachStageMedia() { renderStage(); if (W.state) renderWatch(); if (GM2.game) renderGame(); }
// incoming call ringing
const rings = new Map();
function ringToast(channelId, from) {
  if (rings.has(channelId)) return;
  const u = user(from);
  const t = document.createElement('div'); t.className = 'toast call';
  const cc = chan(channelId);
  t.innerHTML = `${av(u)}<div style="flex:1"><b>${esc(u.displayName)}</b><div style="color:var(--ink2);font-size:13px">${cc?.kind === 'group' ? `started a call in ${esc(chanTitle(cc))}` : 'is calling you…'}</div></div><button class="btn" data-k="y">Join</button><button class="btn danger" data-k="n">✕</button>`;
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
    let chosen = null, audio = prefs.shareAudio !== false;
    const w = modal(`<h3>Share your screen</h3><p class="sub">Pick a screen or window.</p><div class="sources">${sources.map((s) => `<button class="source" data-id="${esc(s.id)}"><img src="${esc(s.thumbnail)}" alt=""><div>${esc(s.name)}</div></button>`).join('')}</div>
      <label class="check"><input type="checkbox" id="shAudio" ${prefs.shareAudio !== false ? 'checked' : ''}> Share computer sound (games, videos, music)</label><div class="acts"><button class="btn ghost" id="shNo">Cancel</button><button class="btn" id="shGo" disabled>Go live</button></div>`, 'wide');
    w._onClose = () => resolve(chosen ? { id: chosen, audio } : null);
    w.addEventListener('click', (e) => { const b = e.target.closest('.source'); if (b) { $$('.source', w).forEach((x) => x.classList.toggle('on', x === b)); chosen = b.dataset.id; $('#shGo', w).disabled = false; } });
    w.addEventListener('dblclick', (e) => { const b = e.target.closest('.source'); if (b) { chosen = b.dataset.id; audio = $('#shAudio', w).checked; closeModal(); } });
    $('#shNo', w).onclick = () => { chosen = null; closeModal(); };
    $('#shGo', w).onclick = () => { audio = $('#shAudio', w).checked; closeModal(); };
  }));
}


// =====================================================================
// Keybinds (Discord defaults: Ctrl+Shift+M mute, Ctrl+Shift+D deafen)
// =====================================================================
const KEY_ACTIONS = [['mute', 'Toggle mute'], ['deafen', 'Toggle deafen'], ['ptt', 'Push to talk (hold)'], ['leave', 'Leave voice'], ['clip', 'Save a clip (last 30s)'], ['gclip', 'Group clip: everyone’s view']];
prefs.keys = Object.assign({ mute: 'Ctrl+Shift+M', deafen: 'Ctrl+Shift+D', ptt: '', leave: '', clip: 'Alt+C', gclip: 'Alt+Shift+C' }, prefs.keys || {});
function comboOf(e) {
  const k = e.key;
  if (['Control', 'Shift', 'Alt', 'Meta', 'AltGraph'].includes(k)) return null;
  const main = e.code?.startsWith('Key') ? e.code.slice(3) : e.code?.startsWith('Digit') ? e.code.slice(5) : k === ' ' ? 'Space' : k.length === 1 ? k.toUpperCase() : k;
  return [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', e.metaKey && 'Meta', main].filter(Boolean).join('+');
}
const isTyping = (t) => t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
let recording = null, pttHeld = false;
document.addEventListener('keydown', (e) => {
  if (recording) {
    e.preventDefault(); e.stopPropagation();
    if (e.key === 'Escape') { recording = null; settingsModal('keys'); return; }
    const c = comboOf(e); if (!c) return;
    for (const [a] of KEY_ACTIONS) if (a !== recording && prefs.keys[a] === c) prefs.keys[a] = '';
    prefs.keys[recording] = c; recording = null; savePrefs(); pushDesktopKeys(); settingsModal('keys');
    return;
  }
  if (!S || e.repeat && !prefs.keys.ptt) return;
  const c = comboOf(e); if (!c) return;
  const plain = !/Ctrl|Alt|Meta/.test(c) && c.length <= 6 && !/^F\d+$/.test(c);
  if (plain && isTyping(e.target)) return; // don't hijack typing
  const act = KEY_ACTIONS.find(([a]) => prefs.keys[a] === c)?.[0];
  if (!act) return;
  e.preventDefault();
  if (deskKeys === 'global' || (deskKeys === 'shortcut' && act !== 'ptt')) return; // the desktop app handles these system-wide
  runKeyAction(act, true, e.repeat);
}, true);
// mouse side buttons (Mouse4 = back, Mouse5 = forward)
document.addEventListener('mousedown', (e) => {
  if (e.button < 3) return;
  const c = 'Mouse' + (e.button + 1);
  if (recording) { e.preventDefault(); for (const [a] of KEY_ACTIONS) if (a !== recording && prefs.keys[a] === c) prefs.keys[a] = ''; prefs.keys[recording] = c; recording = null; savePrefs(); pushDesktopKeys(); settingsModal('keys'); return; }
  if (!S || deskKeys === 'global') return;
  const act = KEY_ACTIONS.find(([a]) => prefs.keys[a] === c)?.[0]; if (!act) return;
  e.preventDefault(); runKeyAction(act, true);
}, true);
document.addEventListener('mouseup', (e) => { if (e.button >= 3 && deskKeys !== 'global' && prefs.keys.ptt === 'Mouse' + (e.button + 1)) runKeyAction('ptt', false); }, true);
document.addEventListener('auxclick', (e) => { if (e.button >= 3 && KEY_ACTIONS.some(([a]) => prefs.keys[a] === 'Mouse' + (e.button + 1))) e.preventDefault(); }, true);
document.addEventListener('keyup', (e) => {
  if (!prefs.keys.ptt || !pttHeld) return;
  const main = prefs.keys.ptt.split('+').pop();
  const c = comboOf({ ...e, key: e.key, code: e.code, ctrlKey: false, altKey: false, shiftKey: false, metaKey: false });
  if (c === main || e.key === 'Control' || e.key === 'Shift' || e.key === 'Alt') runKeyAction('ptt', false);
}, true);
window.addEventListener('blur', () => { if (pttHeld) runKeyAction('ptt', false); });
function runKeyAction(act, down, repeat) {
  if (act === 'mute') setMute(!V.muted);
  else if (act === 'deafen') setDeaf(!V.deafened);
  else if (act === 'leave') { if (V.channelId) leaveVoice(); }
  else if (act === 'clip') { if (down && !repeat) saveClip(); }
  else if (act === 'gclip') { if (down && !repeat) triggerGroupClip('key'); }
  else if (act === 'ptt') {
    if (down && !pttHeld && !repeat) { pttHeld = true; document.documentElement.classList.add('pttOn'); if (pttMode()) applyPtt(); }
    else if (!down && pttHeld) { pttHeld = false; document.documentElement.classList.remove('pttOn'); if (pttMode()) applyPtt(); }
  }
}
// Push-to-talk mode: mic is off unless the key is held
function pttMode() { return !!prefs.keys.ptt && prefs.pttOnly; }
let deskKeys = null; // 'global' (system-wide listener) | 'shortcut' (toggles only) | null (no desktop app)
async function pushDesktopKeys() {
  if (!desk?.setHotkeys) return;
  try { const r = await desk.setHotkeys({ mute: prefs.keys.mute, deafen: prefs.keys.deafen, leave: prefs.keys.leave, ptt: prefs.keys.ptt }); deskKeys = r?.mode || 'shortcut'; } catch { deskKeys = 'shortcut'; }
}
desk?.onHotkey?.((act, down) => runKeyAction(act, down !== false));
pushDesktopKeys();
function keysTabHtml() {
  return `<h4 class="tabTitle">Keybinds</h4><p class="muted" style="margin-top:-4px">Click a keybind, then press the keys you want. Esc cancels. Mouse side buttons work too.</p>
    ${deskKeys === 'global' ? '<div class="keyNote ok">✅ Desktop app: all keybinds work everywhere, even while you\'re in a game. Keys still reach your game.</div>'
      : deskKeys === 'shortcut' ? '<div class="keyNote">⚠️ Desktop app (basic mode): mute/deafen work everywhere; push-to-talk only while Huddle is focused. Update the desktop app for full support.</div>'
      : `<div class="keyNote warn">⚠️ <b>You're using Huddle in a browser window, so keybinds only work while Huddle is focused.</b> Browsers don't let websites see your keys while you're in another app. For keybinds that work while gaming, use the <b>Huddle desktop app</b>. <a href="/download" target="_blank" rel="noopener">Download for Windows</a></div>`}
    <div class="keyList">${KEY_ACTIONS.map(([a, l]) => `<div class="keyRow"><span>${l}</span><button class="keyCap ${recording === a ? 'rec' : ''}" data-a="keyRec" data-k="${a}">${recording === a ? 'Press keys…' : prefs.keys[a] ? prefs.keys[a].split('+').map((x) => `<kbd>${esc(x)}</kbd>`).join('<i>+</i>') : '<em>Not set</em>'}</button>${prefs.keys[a] ? `<button class="iconBtn" data-a="keyClear" data-k="${a}" title="Clear">✕</button>` : '<span style="width:34px"></span>'}</div>`).join('')}</div>
    <label class="check"><input type="checkbox" id="kPtt" ${prefs.pttOnly ? 'checked' : ''} ${prefs.keys.ptt ? '' : 'disabled'}> Push-to-talk mode: my mic is only on while I hold the push-to-talk key</label>
    <div class="acts" style="justify-content:flex-start"><button class="btn ghost" data-a="keyReset">Reset to Discord defaults</button></div>`;
}


// Desktop app updates: nudge old versions, offer a one-click restart when a new one is downloaded
function verLt(a, b) { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) < (y[i] || 0)) return true; if ((x[i] || 0) > (y[i] || 0)) return false; } return false; }
function updateBanner(html, key) {
  if ($('#updBanner')) return;
  const b = document.createElement('div'); b.id = 'updBanner'; b.className = 'updBanner'; b.innerHTML = html + '<button class="iconBtn" data-k="x" title="Later">✕</button>';
  b.onclick = (e) => { const k = e.target.closest('[data-k]')?.dataset.k; if (k === 'x') { b.remove(); if (key) LS.set(key, Date.now()); } if (k === 'restart') desk?.installUpdate?.(); };
  document.body.append(b);
}
if (desk && verLt(desk.version || '1.0.0', '1.2.0') && Date.now() - (LS.get('huddle_upd_nag', 0) || 0) > 864e5) {
  setTimeout(() => updateBanner(`<span>⬆️ <b>New Huddle desktop app available.</b> Hotkeys now work while you're gaming (mute, deafen, push-to-talk, mouse buttons).</span><a class="btn sm" href="/download" target="_blank" rel="noopener">Download update</a>`, 'huddle_upd_nag'), 4000);
}
desk?.onUpdateReady?.((v) => updateBanner(`<span>✨ <b>Huddle ${esc(v)} is ready.</b> Restart to update (or it installs next time you quit).</span><button class="btn sm" data-k="restart">Restart now</button>`));

window.addEventListener('beforeunload', () => { if (V.channelId) api('voice:leave'); });

// =====================================================================
// Link previews · voice messages · search · pins · polls · stickers · watch together · roles & moderation
// =====================================================================
const PERM = { ADMIN: 1, SERVER: 2, CHANNELS: 4, MESSAGES: 8, KICK: 16, BAN: 32, TIMEOUT: 64, ROLES: 128, PIN: 256, EXPRESSIONS: 512 };
const PERM_INFO = [
  ['ADMIN', 'Administrator', 'Can do everything below, no matter what else is set'],
  ['SERVER', 'Manage server', 'Change name, icon and invite code, delete channels, remove anyone’s emoji, sounds and stickers'],
  ['CHANNELS', 'Manage channels', 'Create channels, rename them and set topics'],
  ['MESSAGES', 'Manage messages', 'Delete anyone’s messages and end anyone’s polls'],
  ['PIN', 'Pin messages', 'Pin and unpin messages'],
  ['EXPRESSIONS', 'Add emoji, sounds & stickers', 'Upload to the server’s emoji, soundboard and stickers'],
  ['KICK', 'Kick members', 'Remove people (they can rejoin with an invite)'],
  ['TIMEOUT', 'Time out members', 'Stop someone chatting, reacting and joining voice for a while'],
  ['BAN', 'Ban members', 'Remove people and block them from rejoining'],
  ['ROLES', 'Manage roles', 'Create and edit roles below their own and give them out'],
];
function myPerms(g, uid = S.me.id) {
  if (!g) return 0; if (g.ownerId === uid) return 1023;
  let p = g.everyonePerms ?? (PERM.CHANNELS | PERM.PIN | PERM.EXPRESSIONS);
  for (const rid of g.memberRoles?.[uid] || []) { const r = (g.roles || []).find((x) => x.id === rid); if (r) p |= r.perms; }
  return p & PERM.ADMIN ? 1023 : p;
}
const can = (g, bit) => !!(myPerms(g) & bit);
function rankOf(g, uid) { if (!g) return 0; if (g.ownerId === uid) return 1e9; return Math.max(0, ...(g.memberRoles?.[uid] || []).map((id) => (g.roles || []).find((r) => r.id === id)?.position || 0)); }
function rolesOf(g, uid) { return (g?.roles || []).filter((r) => (g.memberRoles?.[uid] || []).includes(r.id)).sort((a, b) => b.position - a.position); }
const outranks = (g, uid) => uid !== S.me.id && rankOf(g, S.me.id) > rankOf(g, uid);
const timedOutLeft = (g, uid = S.me.id) => { const t = g?.timeouts?.[uid]; return t && t > Date.now() ? t - Date.now() : 0; };
const canPinIn = (c) => !!c && (!c.guildId || can(S.guilds.get(c.guildId), PERM.PIN));
const canModMsg = (c) => !!c?.guildId && can(S.guilds.get(c.guildId), PERM.MESSAGES);
const fmtLeft = (ms) => { const m = Math.ceil(ms / 60000); return m >= 1440 ? `${Math.round(m / 1440)}d` : m >= 60 ? `${Math.round(m / 60)}h` : `${m}m`; };
Object.assign(I, {
  search: svg('<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>'),
  pin: svg('<path d="M12 17v5M9 3h6l-1 6 4 4H6l4-4z"/>'),
  poll: svg('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
  sticker: svg('<path d="M15.5 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h9l7-7V8.5z"/><path d="M14 21v-5a2 2 0 0 1 2-2h5"/><path d="M8 13s1.5 2 4 2"/><path d="M9 9h.01M15 9h.01"/>'),
  tv: svg('<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M17 2l-5 5-5-5"/>'),
  dice: svg('<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8" cy="8" r="1.3" fill="currentColor" stroke="none"/><circle cx="16" cy="8" r="1.3" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="8" cy="16" r="1.3" fill="currentColor" stroke="none"/><circle cx="16" cy="16" r="1.3" fill="currentColor" stroke="none"/>'),
  wrench: svg('<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>'),
  shield: svg('<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>'),
  play: svg('<path d="M7 4v16l13-8z" fill="currentColor"/>'),
  pause: svg('<path d="M7 4h4v16H7zM13 4h4v16h-4z" fill="currentColor"/>'),
  eye: svg('<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>'),
});

// ---------------- link previews ----------------
const UF = new Map(); // url -> data | 'loading'
const URL_RE = /https?:\/\/[^\s<]+[^\s<.,;:!?)'"]/g;
function msgLinks(m) {
  if (!m.content || gifLink(m.content) || m.content.startsWith('\u0001')) return [];
  const noCode = m.content.replace(/```[\s\S]*?```|`[^`\n]+`|\|\|[\s\S]*?\|\|/g, '').replace(/<https?:\/\/[^>]+>/g, '');
  return [...new Set(noCode.match(URL_RE) || [])].filter((u) => !/klipy\.com|giphy\.com|tenor\.com/.test(u)).slice(0, 3);
}
function unfurlsHtml(m) {
  const links = msgLinks(m); if (!links.length) return '';
  return `<div class="unfs">${links.map((u) => {
    const d = UF.get(u);
    if (!d) { queueUnfurl(u); return `<div class="unf ph" data-unf="${esc(u)}"></div>`; }
    if (d === 'loading') return `<div class="unf ph" data-unf="${esc(u)}"></div>`;
    return unfurlCard(u, d);
  }).join('')}</div>`;
}
function unfurlCard(u, d) {
  if (!d || d.error) return '';
  const img = safeUrl(d.image);
  if (d.type === 'youtube') return `<div class="unf yt" style="--uc:${esc(d.color || '#ff0033')}"><div class="us">YouTube${d.author ? ' · ' + esc(d.author) : ''}</div><a class="ut" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(d.title || 'YouTube video')}</a>
    <div class="ytBox" data-a="ytPlay" data-id="${esc(d.id)}">${img ? `<img src="${img}" alt="" loading="lazy">` : ''}<span class="ytBtn">${I.play}</span></div></div>`;
  if (d.type === 'image') return img ? `<div class="unf bare"><img class="uimg big" src="${img}" alt="" loading="lazy" data-a="lightbox" data-src="${img}"></div>` : '';
  const big = d.big || d.type === 'tiktok';
  return `<div class="unf ${big ? 'bigImg' : ''}" style="--uc:${esc(d.color || 'var(--bg4)')}"><div class="ub"><div class="us">${esc(d.site || '')}${d.author ? ' · ' + esc(d.author) : ''}</div>
    ${d.title ? `<a class="ut" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(d.title)}</a>` : ''}${d.desc ? `<div class="ud">${esc(d.desc)}</div>` : ''}</div>
    ${img ? `<img class="uimg" src="${img}" alt="" loading="lazy" data-a="lightbox" data-src="${img}">` : ''}</div>`;
}
let ufQ = [], ufBusy = 0;
function queueUnfurl(u) { if (UF.has(u)) return; UF.set(u, 'loading'); ufQ.push(u); pumpUnfurl(); }
function pumpUnfurl() {
  while (ufBusy < 3 && ufQ.length) {
    const u = ufQ.shift(); ufBusy++;
    fetch('/api/unfurl?url=' + encodeURIComponent(u), { headers: { Authorization: 'Bearer ' + token } }).then((r) => r.json()).catch(() => ({ error: 'x' }))
      .then((d) => { UF.set(u, d); ufBusy--; pumpUnfurl(); paintUnfurl(u, d); });
  }
}
function paintUnfurl(u, d) {
  const box = $('#msgs'); if (!box) return;
  const near = stick;
  for (const el of $$('[data-unf]', box)) if (el.dataset.unf === u) { const html = unfurlCard(u, d); if (html) el.outerHTML = html; else el.remove(); }
  if (near) box.scrollTop = box.scrollHeight;
}

// ---------------- voice messages ----------------
const REC = { mr: null, chunks: [], start: 0, timer: null, cancel: false, chId: null };
async function startRecording() {
  if (REC.mr) return;
  if (!window.MediaRecorder) return toast('Your browser can’t record audio');
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, ...(prefs.micId ? { deviceId: { ideal: prefs.micId } } : {}) } }); }
  catch { return toast('Allow microphone access to send voice messages'); }
  const type = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4', 'audio/webm'].find((t) => MediaRecorder.isTypeSupported?.(t)) || '';
  const mr = new MediaRecorder(stream, type ? { mimeType: type, audioBitsPerSecond: 64000 } : undefined);
  Object.assign(REC, { mr, chunks: [], start: Date.now(), cancel: false, chId: S.view.channelId, reply: S.reply });
  mr.ondataavailable = (e) => { if (e.data.size) REC.chunks.push(e.data); };
  mr.onstop = async () => {
    stream.getTracks().forEach((t) => t.stop()); clearInterval(REC.timer);
    const dur = (Date.now() - REC.start) / 1000, chunks = REC.chunks, cancel = REC.cancel, chId = REC.chId, reply = REC.reply;
    REC.mr = null; renderRecBar();
    if (cancel) return; if (dur < 0.7) return toast('Hold on a bit longer to record');
    const mime = (mr.mimeType || 'audio/webm').split(';')[0];
    const blob = new Blob(chunks, { type: mime });
    const peaks = await wavePeaks(blob);
    const ext = mime.includes('mp4') ? 'm4a' : mime.includes('ogg') ? 'ogg' : 'webm';
    const file = new File([blob], `voice-message_${Math.round(dur)}_${peaks}.${ext}`, { type: mime });
    toast('Sending voice message…', 1500);
    try {
      const up = await uploadFile(file);
      const r = await call('send', { channelId: chId, content: '', replyTo: reply, attachments: [{ url: up.url, name: file.name, mime, size: file.size }] });
      if (!r.error) { if (S.reply === reply) { S.reply = null; renderComposerExtras(); } stick = true; }
    } catch (e) { toast(e.message || 'Couldn’t send that'); }
  };
  mr.start(250);
  REC.timer = setInterval(() => { const s = (Date.now() - REC.start) / 1000; const t = $('#recT'); if (t) t.textContent = mmss(s); if (s >= 300) stopRecording(); }, 250);
  renderRecBar();
}
function stopRecording(cancel = false) { if (!REC.mr) return; REC.cancel = cancel; try { REC.mr.stop(); } catch {} }
function renderRecBar() {
  const box = $('#composer .cBox'); if (!box) return;
  $('#recBar')?.remove(); box.classList.toggle('rec', !!REC.mr);
  if (!REC.mr) return;
  const b = document.createElement('div'); b.id = 'recBar'; b.className = 'recBar';
  b.innerHTML = `<button class="iconBtn" data-a="recCancel" title="Cancel">${I.trash}</button><span class="recDot"></span><b id="recT">0:00</b><span class="recHint">Recording… tap send when you're done</span><button class="btn sm" data-a="recSend">Send ${I.send}</button>`;
  box.append(b);
}
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
async function wavePeaks(blob) {
  try {
    const buf = await audioCtx().decodeAudioData(await blob.arrayBuffer());
    const d = buf.getChannelData(0), n = 40, step = Math.floor(d.length / n) || 1; const out = [];
    let mx = 0.01; const raw = [];
    for (let i = 0; i < n; i++) { let m = 0; for (let j = i * step; j < Math.min(d.length, (i + 1) * step); j += 16) m = Math.max(m, Math.abs(d[j])); raw.push(m); mx = Math.max(mx, m); }
    for (const v of raw) out.push(Math.max(2, Math.round((v / mx) * 35)).toString(36));
    return out.join('');
  } catch { return ''.padEnd(40, 'i'); }
}
function voiceHtml(a, url) {
  const m = /^voice-message_(\d+)_([0-9a-z]{0,40})\./.exec(a.name || '') || [];
  const dur = +m[1] || 0, peaks = (m[2] || ''.padEnd(40, 'i')).split('').map((c) => parseInt(c, 36));
  return `<div class="vmsg" data-vsrc="${url}"><button class="vPlay" data-a="vPlay">${I.play}</button><div class="vWave" data-a="vSeek">${peaks.map((p) => `<i style="height:${Math.max(10, p / 35 * 100)}%"></i>`).join('')}</div><span class="vTime">${mmss(dur)}</span><button class="vRate" data-a="vRate">1×</button></div>`;
}
const VP = { audio: null, el: null, rate: 1 };
function vpStop() { if (VP.audio) { VP.audio.pause(); VP.audio = null; } if (VP.el) { VP.el.classList.remove('playing'); $('.vPlay', VP.el).innerHTML = I.play; } VP.el = null; }
function vpPaint() {
  const el = VP.el, a = VP.audio; if (!el || !a) return;
  const f = a.duration && isFinite(a.duration) ? a.currentTime / a.duration : 0;
  const bars = $$('.vWave i', el); const k = Math.round(f * bars.length); bars.forEach((b, i) => b.classList.toggle('on', i < k));
  $('.vTime', el).textContent = mmss(a.currentTime);
}

// ---------------- side panel (search results / pins) ----------------
function sidePanel(title, body, cls = '') {
  $('#sidePanel')?.remove();
  const p = document.createElement('div'); p.id = 'sidePanel'; p.className = 'sidePanel ' + cls;
  p.innerHTML = `<div class="spHead"><b>${title}</b><button class="iconBtn" data-a="closePanel" title="Close">✕</button></div><div class="spBody">${body}</div>`;
  document.body.append(p); return p;
}
function resultHtml(m, opts = {}) {
  const u = user(m.authorId), c = chan(m.channelId);
  const where = c ? (c.kind === 'text' ? '#' + esc(c.name) : esc(chanTitle(c))) : '';
  const att = m.attachments?.length ? `<div class="rAtt">📎 ${m.attachments.length > 1 ? m.attachments.length + ' attachments' : esc(m.attachments[0].name.startsWith('voice-message') ? 'Voice message' : m.attachments[0].name)}</div>` : '';
  const extra = m.poll ? `<div class="rAtt">📊 ${esc(m.poll.q)}</div>` : m.sticker ? `<div class="rAtt">🏷 Sticker: ${esc(m.sticker.name)}</div>` : '';
  return `<div class="rItem" data-a="jumpTo" data-id="${m.id}">${av(u, { noDeco: true })}<div class="rBody"><div class="rHead"><b>${nameHtml(u)}</b><span>${where}</span><span>${stamp(m.createdAt)}</span></div>
    ${m.content ? `<div class="rText">${fmt(m.content.length > 400 ? m.content.slice(0, 400) + '…' : m.content)}</div>` : ''}${att}${extra}</div>
    ${opts.unpin ? `<button class="iconBtn rUnpin" data-a="pinMsg" data-id="${m.id}" data-on="0" title="Unpin">✕</button>` : ''}</div>`;
}
async function jumpTo(id, chIdHint) {
  let ch = chIdHint || findMsg(id)?.channelId;
  if (!ch || !S.msgs[ch]?.list.some((x) => x.id === id)) {
    const r = await call('around', { messageId: id }); if (r.error) return;
    ch = r.channelId; S.msgs[ch] = { list: r.messages, hasMore: r.hasMore, hasNewer: r.hasNewer, loading: false };
  }
  const c = chan(ch); if (!c) return;
  if (S.view.channelId !== ch) go(c.guildId ? { guildId: c.guildId, channelId: ch } : { home: true, channelId: ch });
  if (isPhone()) $('#sidePanel')?.remove();
  requestAnimationFrame(() => { const el = document.getElementById('m' + id); if (!el) return; stick = false; el.scrollIntoView({ block: 'center' }); el.classList.add('hl'); setTimeout(() => el.classList.remove('hl'), 2000); });
}

// ---------------- search ----------------
const SR = { q: '', from: null, has: [], offset: 0, list: [], total: 0, scope: null };
function searchScope() { const c = chan(S.view.channelId); return S.view.guildId ? { guildId: S.view.guildId, label: S.guilds.get(S.view.guildId)?.name } : c ? { channelId: c.id, label: chanTitle(c) } : { label: 'your DMs' }; }
function openSearch() {
  SR.scope = searchScope(); SR.list = []; SR.total = 0; SR.offset = 0;
  const g = SR.scope.guildId ? S.guilds.get(SR.scope.guildId) : null;
  const people = g ? g.members.map(user) : SR.scope.channelId ? (chan(SR.scope.channelId).members || []).map(user) : [...S.users.values()];
  const p = sidePanel(`${I.search} Search ${esc(SR.scope.label || '')}`, `<div class="srBox"><input class="input" id="srQ" placeholder="Search messages" value="${esc(SR.q)}" autocomplete="off">
    <div class="srFilters"><select class="input sm" id="srFrom"><option value="">From anyone</option>${people.filter(Boolean).map((u) => `<option value="${u.id}" ${SR.from == u.id ? 'selected' : ''}>${esc(u.displayName)}</option>`).join('')}</select>
    ${['image', 'video', 'gif', 'link', 'file', 'poll', 'sticker', 'pinned'].map((h) => `<button class="chip ${SR.has.includes(h) ? 'on' : ''}" data-a="srHas" data-h="${h}">${{ image: '🖼 Image', video: '🎞 Video', gif: 'GIF', link: '🔗 Link', file: '📎 File', poll: '📊 Poll', sticker: '🏷 Sticker', pinned: '📌 Pinned' }[h]}</button>`).join('')}</div></div>
    <div id="srRes" class="srRes"><div class="muted srTip">Tip: filter by person or type, or just type words. Results show newest first.</div></div>`, 'search');
  const q = $('#srQ', p); q.focus(); q.select();
  let t = 0; q.oninput = () => { clearTimeout(t); t = setTimeout(() => runSearch(true), 350); };
  q.onkeydown = (e) => { if (e.key === 'Enter') runSearch(true); };
  $('#srFrom', p).onchange = (e) => { SR.from = e.target.value || null; runSearch(true); };
}
async function runSearch(reset) {
  SR.q = $('#srQ')?.value.trim() || '';
  if (reset) { SR.offset = 0; SR.list = []; }
  if (!SR.q && !SR.from && !SR.has.length) { $('#srRes').innerHTML = '<div class="muted srTip">Type something, pick a person, or pick a filter.</div>'; return; }
  $('#srRes').innerHTML = reset ? '<div class="muted srTip">Searching…</div>' : $('#srRes').innerHTML;
  const r = await api('search', { ...SR.scope, label: undefined, q: SR.q, from: SR.from ? +SR.from : null, has: SR.has, offset: SR.offset });
  if (r.error) { $('#srRes').innerHTML = `<div class="muted srTip">${esc(r.error)}</div>`; return; }
  SR.list.push(...r.messages); SR.total = r.total; SR.offset = SR.list.length;
  $('#srRes').innerHTML = `<div class="srCount">${SR.total} result${SR.total === 1 ? '' : 's'}</div>${SR.list.map((m) => resultHtml(m)).join('')}${SR.list.length < SR.total ? '<button class="btn ghost full" data-a="srMore">Load more</button>' : ''}`;
}

// ---------------- pins ----------------
async function openPins() {
  const c = chan(S.view.channelId); if (!c) return;
  const p = sidePanel(`${I.pin} Pinned in ${c.kind === 'text' ? '#' + esc(c.name) : esc(chanTitle(c))}`, '<div class="muted srTip">Loading…</div>', 'pins');
  const r = await api('pins', { channelId: c.id }); if (r.error) return;
  $('.spBody', p).innerHTML = r.messages.length ? r.messages.map((m) => resultHtml(m, { unpin: canPinIn(c) })).join('') : `<div class="emptyPins">📌<b>No pins yet</b><span>${isPhone() ? 'Long-press' : 'Hover over'} a message and tap the pin to keep it here.</span></div>`;
}

// ---------------- polls ----------------
function pollHtml(m) {
  const pl = m.poll; const total = new Set(Object.values(pl.votes || {}).flat()).size;
  const mine = new Set(Object.entries(pl.votes || {}).filter(([, us]) => us.includes(S.me.id)).map(([k]) => +k));
  const max = Math.max(1, ...pl.opts.map((_, i) => (pl.votes?.[i] || []).length));
  const c = chan(m.channelId); const canEnd = !pl.closed && (m.authorId === S.me.id || canModMsg(c));
  const left = pl.ends && !pl.closed ? fmtLeft(pl.ends - Date.now()) + ' left' : '';
  return `<div class="poll ${pl.closed ? 'closed' : ''}"><div class="pq">${esc(pl.q)}</div><div class="pSub">${pl.multi ? 'Pick as many as you like' : 'Pick one'}${pl.closed ? ' · Poll ended' : ''}</div>
    ${pl.opts.map((o, i) => { const n = (pl.votes?.[i] || []).length; const pct = total ? Math.round(n / total * 100) : 0; const win = pl.closed && n === max && n > 0;
      return `<button class="pOpt ${mine.has(i) ? 'mine' : ''} ${win ? 'win' : ''}" data-a="vote" data-id="${m.id}" data-o="${i}" ${pl.closed ? 'disabled' : ''} title="${esc((pl.votes?.[i] || []).map((x) => user(x).displayName).join(', ') || 'No votes yet')}">
        <span class="pFill" style="width:${pct}%"></span><span class="pChk">${mine.has(i) ? '✓' : ''}</span><span class="pTxt">${esc(o)}${win ? ' 🏆' : ''}</span><span class="pN">${n} · ${pct}%</span></button>`; }).join('')}
    <div class="pFoot">${total} vote${total === 1 ? '' : 's'}${left ? ' · ' + left : ''}${canEnd ? ` · <button class="linkBtn" data-a="pollEnd" data-id="${m.id}">End poll</button>` : ''}</div></div>`;
}
function pollModal() {
  const c = chan(S.view.channelId); if (!c) return;
  const w = modal(`<h3>${I.poll} Create a poll</h3><form id="poForm"><label class="field"><span>Question</span><input class="input" id="poQ" maxlength="300" placeholder="Who’s on tonight?"></label>
    <div class="field"><span>Answers</span><div id="poOpts"></div><button type="button" class="btn ghost sm" id="poAdd">+ Add answer</button></div>
    <div class="row2"><label class="field"><span>Ends</span><select class="input" id="poEnd"><option value="0">Never</option><option value="1">In 1 hour</option><option value="4">In 4 hours</option><option value="24" selected>In 24 hours</option><option value="72">In 3 days</option><option value="168">In 1 week</option></select></label>
    <label class="check" style="align-self:end;margin-bottom:12px"><input type="checkbox" id="poMulti"> Allow multiple answers</label></div>
    <div class="acts"><button type="button" class="btn ghost" data-a="closeModal">Cancel</button><button class="btn">Post poll</button></div></form>`, 'pollModal');
  const opts = $('#poOpts', w);
  const add = (v = '') => { if ($$('.poRow', opts).length >= 10) return toast('10 answers max'); const r = document.createElement('div'); r.className = 'poRow'; r.innerHTML = `<input class="input" maxlength="80" placeholder="Answer ${$$('.poRow', opts).length + 1}" value="${esc(v)}"><button type="button" class="iconBtn" title="Remove">✕</button>`; r.lastChild.onclick = () => { if ($$('.poRow', opts).length > 2) r.remove(); }; opts.append(r); return r; };
  add(); add(); $('#poAdd', w).onclick = () => add().firstChild.focus(); $('#poQ', w).focus();
  $('#poForm', w).onsubmit = async (e) => {
    e.preventDefault();
    const options = $$('.poRow input', opts).map((x) => x.value.trim()).filter(Boolean);
    const r = await call('send', { channelId: c.id, content: '', poll: { q: $('#poQ', w).value, options, multi: $('#poMulti', w).checked, hours: +$('#poEnd', w).value } });
    if (!r.error) { closeModal(); stick = true; }
  };
}

// ---------------- stickers ----------------
function allStickers() {
  const cur = S.view.guildId; const gs = [...S.guilds.values()].sort((a, b) => (b.id === cur) - (a.id === cur));
  return gs.filter((g) => (g.stickers || []).length).map((g) => ({ g, list: g.stickers }));
}
function openStickerPop() {
  closePops(); const comp = $('#composer'); if (!comp) return;
  const p = document.createElement('div'); p.className = 'pop stkPop'; p.id = 'stkPop';
  const groups = allStickers(); const g = S.guilds.get(S.view.guildId);
  p.innerHTML = `<div class="popHead"><b>Stickers</b><span class="sp"></span>${g && can(g, PERM.EXPRESSIONS) ? '<button class="btn ghost sm" data-a="stickerUp">+ Add sticker</button>' : ''}</div>
    <div class="stkGrid">${groups.map(({ g: gg, list }) => `<h5>${esc(gg.name)}</h5>${list.map((s) => `<button class="stk" data-a="sendSticker" data-id="${s.id}" title="${esc(s.name)}"><img src="${safeUrl(s.url)}" alt="${esc(s.name)}" loading="lazy"></button>`).join('')}`).join('')
      || `<div class="gifEmpty">🏷<br><b>No stickers yet</b><br>${g ? 'Add some with the button above: PNG, GIF or WebP, ideally square and under 2 MB.' : 'Stickers come from your servers. Add some in a server first.'}</div>`}</div>`;
  comp.append(p); sizePop(p);
}
function stickerUpload(gid) {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/png,image/gif,image/webp,image/apng,image/jpeg';
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return; if (f.size > 2 * 1048576) return toast('Stickers need to be under 2 MB');
    promptModal('Name your sticker', 'Sticker name', f.name.replace(/\.[^.]+$/, '').slice(0, 30), async (name) => {
      try { const up = await uploadFile(f); const r = await call('sticker:add', { guildId: gid, name, url: up.url }); if (r.error) return false; toast('Sticker added 🏷'); } catch (e) { toast(e.message); return false; }
    }, `<div style="text-align:center;margin-bottom:10px"><img src="${URL.createObjectURL(f)}" style="max-width:160px;max-height:160px;border-radius:10px"></div>`);
  };
  inp.click();
}

// ---------------- watch together ----------------
const W = { state: null, recvAt: 0, player: null, vid: null, squelch: 0, ytReady: null, timer: null };
function ytId(s) { const m = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/.exec(s || '') || /^([A-Za-z0-9_-]{11})$/.exec((s || '').trim()); return m ? m[1] : null; }
function loadYT() {
  if (W.ytReady) return W.ytReady;
  W.ytReady = new Promise((res) => {
    if (window.YT?.Player) return res();
    const prev = window.onYouTubeIframeAPIReady; window.onYouTubeIframeAPIReady = () => { prev?.(); res(); };
    const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; document.head.append(s);
  });
  return W.ytReady;
}
const wExpected = () => !W.state ? 0 : W.state.playing ? W.state.pos + (Date.now() - W.recvAt) / 1000 : W.state.pos;
function setWatch(st) { W.state = st; W.recvAt = Date.now(); renderWatch(); }
async function renderWatch() {
  const stage = $('#stage');
  if (!W.state || !V.channelId) { $('#watchBox')?.remove(); try { W.player?.destroy(); } catch {} W.player = null; W.vid = null; stage?.classList.remove('watching'); clearInterval(W.timer); W.timer = null; return; }
  if (!stage) return;
  stage.classList.add('watching');
  let box = $('#watchBox');
  if (!box) { box = document.createElement('div'); box.id = 'watchBox'; box.className = 'watchBox'; box.innerHTML = '<div class="wFrame"><div id="ytp"></div></div><div class="wBar" id="wBar"></div>'; stage.prepend(box); W.player = null; W.vid = null; }
  $('#wBar').innerHTML = `${I.tv}<span class="wt">${esc(W.state.title || 'YouTube')}</span><span class="wBy">${W.state.playing ? 'playing' : 'paused'} by ${esc(user(W.state.by).displayName)}</span><button class="btn ghost sm" data-a="watchOpen">Change</button><button class="btn ghost sm" data-a="watchStop">Stop</button>`;
  await loadYT();
  if (!W.player || W.vid !== W.state.videoId) {
    try { W.player?.destroy(); } catch {}
    const holder = document.createElement('div'); holder.id = 'ytp'; $('#watchBox .wFrame').replaceChildren(holder);
    W.vid = W.state.videoId; W.squelch = Date.now();
    W.player = new YT.Player('ytp', { videoId: W.vid, playerVars: { autoplay: 1, playsinline: 1, rel: 0, modestbranding: 1, start: Math.floor(wExpected()) },
      events: { onReady: () => syncWatch(true), onStateChange: onYtState } });
  } else syncWatch();
  if (!W.timer) W.timer = setInterval(() => syncWatch(), 4000);
}
function syncWatch(force) {
  const p = W.player; if (!p?.getPlayerState || !W.state) return;
  const st = p.getPlayerState(), want = wExpected(), cur = p.getCurrentTime?.() || 0;
  if (force || Math.abs(cur - want) > 2) { W.squelch = Date.now(); p.seekTo(want, true); }
  if (W.state.playing && st !== 1 && st !== 3) { W.squelch = Date.now(); p.playVideo(); }
  if (!W.state.playing && st === 1) { W.squelch = Date.now(); p.pauseVideo(); }
}
function onYtState(e) {
  if (Date.now() - W.squelch < 1500 || !W.state) return;
  const pos = W.player.getCurrentTime?.() || 0;
  if (e.data === 1 && (!W.state.playing || Math.abs(pos - wExpected()) > 2)) api('watch:ctl', { playing: true, pos });
  else if ((e.data === 2 || e.data === 0) && W.state.playing) api('watch:ctl', { playing: false, pos });
}
function watchModal() {
  const w = modal(`<h3>${I.tv} Watch together</h3><p class="sub">Everyone in this call watches the same YouTube video, in sync. Anyone can pause or skip.</p>
    <form id="wForm"><label class="field"><span>YouTube link</span><input class="input" id="wUrl" placeholder="https://youtube.com/watch?v=…" autocomplete="off"></label>
    <div class="acts"><button type="button" class="btn ghost" data-a="closeModal">Cancel</button><button class="btn">Start watching</button></div></form>`);
  $('#wUrl', w).focus();
  $('#wForm', w).onsubmit = async (e) => {
    e.preventDefault(); const url = $('#wUrl', w).value.trim(); const id = ytId(url); if (!id) return toast('Paste a YouTube link');
    const t = /[?&#]t=(\d+)/.exec(url);
    let title = ''; try { const d = await (await fetch('/api/unfurl?url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + id), { headers: { Authorization: 'Bearer ' + token } })).json(); title = d.title || ''; } catch {}
    const r = await call('watch:set', { videoId: id, title, start: t ? +t[1] : 0 }); if (!r.error) closeModal();
  };
}

// ---------------- server settings: roles, members, bans, stickers ----------------
let gsTab = 'overview', roleEdit = null;
function guildSettingsTabs(g) {
  const tabs = [['overview', 'Overview'], ['expr', 'Emoji, sounds & stickers'], ['members', 'Members']];
  if (can(g, PERM.ROLES)) tabs.push(['roles', 'Roles']);
  if (can(g, PERM.BAN)) tabs.push(['bans', 'Bans']);
  return `<div class="settingsNav gsNav">${tabs.map(([k, l]) => `<button class="${gsTab === k ? 'on' : ''}" data-a="gsTab" data-t="${k}">${l}</button>`).join('')}</div>`;
}
function permChecks(perms, myP, prefix) {
  return `<div class="permList">${PERM_INFO.map(([k, l, d]) => { const bit = PERM[k]; const locked = !(myP & bit);
    return `<label class="permRow ${locked ? 'locked' : ''}"><div><b>${l}</b><span>${d}</span></div><input type="checkbox" class="tog" data-perm="${bit}" data-pfx="${prefix}" ${perms & bit ? 'checked' : ''} ${locked ? 'disabled title="You don’t have this permission yourself"' : ''}></label>`; }).join('')}</div>`;
}
const readPerms = (w, prefix) => $$(`[data-pfx="${prefix}"]`, w).reduce((p, el) => p | (el.checked ? +el.dataset.perm : 0), 0);
async function guildSettingsBody(g, tab) {
  const own = g.ownerId === S.me.id, manage = can(g, PERM.SERVER), myP = myPerms(g);
  if (tab === 'overview') return `<p class="sub">${own ? 'You own this server.' : `Owned by ${esc(user(g.ownerId).displayName)}.`}</p>
    ${manage ? `<div class="avEdit"><button class="gIcon" style="width:72px;height:72px" data-a="gIconUp" title="Change icon">${safeUrl(g.icon) ? `<img src="${safeUrl(g.icon)}" alt="">` : esc(g.name.slice(0, 2))}</button><div><button class="btn ghost" data-a="gIconUp">Upload icon</button>${g.icon ? ' <button class="btn ghost" data-a="gIconRm">Remove</button>' : ''}</div></div>
    <form id="gsForm"><label class="field"><span>Server name</span><div class="copyRow"><input class="input" id="gsName" maxlength="50" value="${esc(g.name)}"><button class="btn">Save</button></div></label></form>` : ''}
    <label class="field"><span>Invite code</span><div class="copyRow"><input class="input" readonly id="gsCode" value="${esc(g.inviteCode)}"><button class="btn ghost" data-a="copy" data-src="gsCode">Copy</button>${manage ? '<button class="btn ghost" data-a="newInvite" title="Old code stops working">New code</button>' : ''}</div></label>
    <div class="myPerms"><b>Your permissions here</b><span>${own ? 'Owner: everything' : PERM_INFO.filter(([k]) => myP & PERM[k]).map(([, l]) => l).join(' · ') || 'Just chatting'}</span></div>
    <hr class="s"><div class="acts" style="justify-content:space-between"><button class="btn danger" data-a="leaveGuild">${own ? 'Delete server' : 'Leave server'}</button><button class="btn ghost" data-a="closeModal">Close</button></div>`;
  if (tab === 'expr') {
    const rm = (x) => x.createdBy === S.me.id || manage; const add = can(g, PERM.EXPRESSIONS);
    return `<div class="secHead"><b>Custom emoji</b><span>${(g.emojis || []).length}/200 · PNG, GIF (animated!) or WebP</span>${add ? '<button class="btn ghost sm" data-a="emojiUp">Upload emoji</button>' : ''}</div>
    <div class="emojiAdmin">${(g.emojis || []).map((e) => `<div class="ea"><img src="${safeUrl(e.url)}" alt=""><span>:${esc(e.name)}:</span>${rm(e) ? `<button data-a="emojiRm" data-id="${e.id}" title="Remove">✕</button>` : ''}</div>`).join('') || '<p class="muted">No custom emoji yet.</p>'}</div>
    <hr class="s"><div class="secHead"><b>Stickers</b><span>${(g.stickers || []).length}/60 · PNG, GIF or WebP under 2 MB</span>${add ? '<button class="btn ghost sm" data-a="stickerUp">Add sticker</button>' : ''}</div>
    <div class="stkAdmin">${(g.stickers || []).map((x) => `<div class="sk"><img src="${safeUrl(x.url)}" alt=""><span>${esc(x.name)}</span>${rm(x) ? `<button data-a="stickerRm" data-id="${x.id}" title="Remove">✕</button>` : ''}</div>`).join('') || '<p class="muted">No stickers yet. Send them with the sticker button next to GIF.</p>'}</div>
    <hr class="s"><div class="secHead"><b>Soundboard</b><span>${(g.sounds || []).length}/48 · short MP3/WAV/OGG under 2 MB</span>${add ? '<button class="btn ghost sm" data-a="soundUp">Add sound</button>' : ''}</div>
    <div class="soundAdmin">${(g.sounds || []).map((x) => `<div class="sa"><button data-a="soundPreview" data-url="${safeUrl(x.url)}" title="Preview">${esc(x.emoji || '🔊')}</button><span>${esc(x.name)}</span>${rm(x) ? `<button data-a="soundRm" data-id="${x.id}" title="Remove">✕</button>` : ''}</div>`).join('') || '<p class="muted">No sounds yet.</p>'}</div>`;
  }
  if (tab === 'members') {
    const ms = g.members.map(user).filter(Boolean).sort((a, b) => rankOf(g, b.id) - rankOf(g, a.id) || a.displayName.localeCompare(b.displayName));
    return `<p class="sub">${ms.length} member${ms.length === 1 ? '' : 's'}${can(g, PERM.KICK | PERM.BAN | PERM.TIMEOUT | PERM.ROLES) ? '. You can only act on people whose top role is below yours.' : ''}</p>
      <div class="memAdmin">${ms.map((u) => { const tl = timedOutLeft(g, u.id); const act = outranks(g, u.id);
        return `<div class="maRow">${av(u, { noDeco: true })}<div class="maInfo"><b>${nameHtml(u)}${u.id === g.ownerId ? ' 👑' : ''}${tl ? ` <span class="toBadge">⏳ ${fmtLeft(tl)}</span>` : ''}</b><div class="roleChips">${rolesOf(g, u.id).map((r) => `<span class="rchip" style="--rc:${esc(r.color || '#99aab5')}">${esc(r.name)}</span>`).join('')}</div></div>
        <div class="btnRow">${act && can(g, PERM.ROLES) && (g.roles || []).length ? `<button class="btn ghost sm" data-a="modRoles" data-uid="${u.id}">Roles</button>` : ''}${act && can(g, PERM.TIMEOUT) ? `<button class="btn ghost sm" data-a="modTimeout" data-uid="${u.id}">${tl ? 'Untime' : 'Timeout'}</button>` : ''}${act && can(g, PERM.KICK) ? `<button class="btn ghost sm" data-a="modKick" data-uid="${u.id}">Kick</button>` : ''}${act && can(g, PERM.BAN) ? `<button class="btn danger sm" data-a="modBan" data-uid="${u.id}">Ban</button>` : ''}</div></div>`; }).join('')}</div>`;
  }
  if (tab === 'roles') {
    if (roleEdit === 'everyone') return `<button class="linkBtn" data-a="roleBack">← All roles</button><h4>@everyone</h4><p class="muted">What everyone in the server can do, even with no roles.</p>${permChecks(g.everyonePerms ?? 772, myP & ~PERM.ADMIN, 'ev')}<div class="acts"><button class="btn" data-a="roleSaveEveryone">Save</button></div>`;
    const r = roleEdit && (g.roles || []).find((x) => x.id === roleEdit);
    if (r) { const editable = rankOf(g, S.me.id) > r.position;
      return `<button class="linkBtn" data-a="roleBack">← All roles</button><div class="row2"><label class="field"><span>Role name</span><input class="input" id="reName" maxlength="30" value="${esc(r.name)}" ${editable ? '' : 'disabled'}></label><label class="field"><span>Color</span><input type="color" class="colorIn" id="reColor" value="${esc(r.color || '#99aab5')}" ${editable ? '' : 'disabled'}></label></div>
      ${permChecks(r.perms, editable ? myP : 0, 're')}<div class="acts" style="justify-content:space-between">${editable ? `<button class="btn danger" data-a="roleDelete" data-id="${r.id}">Delete role</button><button class="btn" data-a="roleSave" data-id="${r.id}">Save role</button>` : '<span class="muted">This role is at or above yours, so you can’t edit it.</span>'}</div>`; }
    const counts = {}; for (const rs of Object.values(g.memberRoles || {})) for (const id of rs) counts[id] = (counts[id] || 0) + 1;
    return `<p class="sub">Roles give people extra permissions. Higher roles in the list outrank lower ones.</p>
      <div class="roleList"><button class="roleRow" data-a="roleEdit" data-id="everyone"><span class="rdot" style="--rc:#99aab5"></span><b>@everyone</b><span class="muted">${g.members.length} members</span><span class="chev">›</span></button>
      ${(g.roles || []).map((r) => `<button class="roleRow" data-a="roleEdit" data-id="${r.id}"><span class="rdot" style="--rc:${esc(r.color || '#99aab5')}"></span><b>${esc(r.name)}</b><span class="muted">${counts[r.id] || 0} member${counts[r.id] === 1 ? '' : 's'}</span><span class="chev">›</span></button>`).join('')}</div>
      <form id="rcForm" class="copyRow" style="margin-top:12px"><input class="input" id="rcName" maxlength="30" placeholder="New role name, e.g. Mods"><input type="color" class="colorIn" id="rcColor" value="#5865f2"><button class="btn">Create role</button></form>`;
  }
  if (tab === 'bans') {
    const r = await api('bans:list', { guildId: g.id });
    return (r.bans || []).length ? `<div class="memAdmin">${r.bans.map((b) => `<div class="maRow">${av({ id: b.userId, displayName: b.displayName, avatar: b.avatar }, { noDeco: true })}<div class="maInfo"><b>${esc(b.displayName)}</b><span class="muted">@${esc(b.username)}${b.reason ? ' · ' + esc(b.reason) : ''}</span></div><button class="btn ghost sm" data-a="modUnban" data-uid="${b.userId}">Unban</button></div>`).join('')}</div>` : '<p class="muted">Nobody is banned. 😇</p>';
  }
  return '';
}
async function guildSettings(tab) {
  const g = S.guilds.get(S.view.guildId); if (!g) return;
  if (tab) gsTab = tab; if (!guildSettingsTabs(g).includes(`data-t="${gsTab}"`)) gsTab = 'overview';
  const body = await guildSettingsBody(g, gsTab);
  const w = modal(`<h3>${esc(g.name)}</h3>${guildSettingsTabs(g)}<div class="gsBody">${body}</div>${gsTab !== 'overview' ? '<div class="acts"><button class="btn ghost" data-a="closeModal">Close</button></div>' : ''}`, 'gsModal');
  const f = $('#gsForm', w); if (f) f.onsubmit = async (e) => { e.preventDefault(); await call('guild:update', { guildId: g.id, name: $('#gsName').value }); toast('Saved'); };
  const rc = $('#rcForm', w); if (rc) rc.onsubmit = async (e) => { e.preventDefault(); const r = await call('role:create', { guildId: g.id, name: $('#rcName').value, color: $('#rcColor').value, perms: 0 }); if (!r.error) { toast('Role created'); setTimeout(() => guildSettings('roles'), 200); } };
}
function modRolesMenu(uid) {
  const g = S.guilds.get(S.view.guildId); const have = g.memberRoles?.[uid] || []; const mine = rankOf(g, S.me.id);
  const w = modal(`<h3>Roles for ${esc(user(uid).displayName)}</h3><div class="roleList">${(g.roles || []).map((r) => `<label class="roleRow ${r.position >= mine ? 'locked' : ''}"><span class="rdot" style="--rc:${esc(r.color || '#99aab5')}"></span><b>${esc(r.name)}</b><span class="sp"></span><input type="checkbox" class="tog" data-rid="${r.id}" ${have.includes(r.id) ? 'checked' : ''} ${r.position >= mine ? 'disabled' : ''}></label>`).join('')}</div><div class="acts"><button class="btn" data-a="gsBack" data-t="members">Done</button></div>`);
  for (const cb of $$('[data-rid]', w)) cb.onchange = async () => { const r = await call('role:assign', { roleId: +cb.dataset.rid, userId: uid, on: cb.checked }); if (r.error) cb.checked = !cb.checked; };
}
function modTimeoutMenu(uid) {
  const g = S.guilds.get(S.view.guildId);
  if (timedOutLeft(g, uid)) return call('member:timeout', { guildId: g.id, userId: uid, minutes: 0 }).then((r) => { if (!r.error) { toast('Timeout removed'); setTimeout(() => guildSettings('members'), 200); } });
  const w = modal(`<h3>Time out ${esc(user(uid).displayName)}</h3><p class="sub">They can still read, but can’t send messages, react, vote or join voice until it ends.</p>
    <div class="toGrid">${[[1, '60 seconds'], [5, '5 minutes'], [10, '10 minutes'], [60, '1 hour'], [1440, '1 day'], [10080, '1 week']].map(([m, l]) => `<button class="btn ghost" data-min="${m}">${l}</button>`).join('')}</div><div class="acts"><button class="btn ghost" data-a="closeModal">Cancel</button></div>`);
  for (const b of $$('[data-min]', w)) b.onclick = async () => { const r = await call('member:timeout', { guildId: g.id, userId: uid, minutes: +b.dataset.min }); if (!r.error) { toast(`${user(uid).displayName} is timed out`); closeModal(); } };
}

Object.assign(A, {
  ytPlay: (el) => { el.outerHTML = `<div class="ytBox playing"><iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(el.dataset.id)}?autoplay=1&playsinline=1&rel=0" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen frameborder="0"></iframe></div>`; },
  micRec: () => startRecording(), recCancel: () => stopRecording(true), recSend: () => stopRecording(false),
  vPlay: (el) => {
    const box = el.closest('.vmsg');
    if (VP.el === box && VP.audio) { if (VP.audio.paused) { VP.audio.play(); el.innerHTML = I.pause; box.classList.add('playing'); } else { VP.audio.pause(); el.innerHTML = I.play; box.classList.remove('playing'); } return; }
    vpStop(); const a = new Audio(box.dataset.vsrc); a.playbackRate = VP.rate; if (prefs.spkId && a.setSinkId) a.setSinkId(prefs.spkId).catch(() => {});
    VP.audio = a; VP.el = box; box.classList.add('playing'); el.innerHTML = I.pause;
    a.ontimeupdate = vpPaint; a.onended = () => { vpPaint(); const b = VP.el; vpStop(); if (b) { $$('.vWave i', b).forEach((x) => x.classList.remove('on')); } };
    a.play().catch(() => { toast('Couldn’t play that'); vpStop(); });
  },
  vSeek: (el, e) => { const box = el.closest('.vmsg'); if (VP.el !== box || !VP.audio?.duration) return; const r = el.getBoundingClientRect(); VP.audio.currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * VP.audio.duration; vpPaint(); },
  vRate: (el) => { VP.rate = VP.rate === 1 ? 1.5 : VP.rate === 1.5 ? 2 : 1; if (VP.audio) VP.audio.playbackRate = VP.rate; $$('.vRate').forEach((b) => { b.textContent = VP.rate + '×'; }); },
  spoilAtt: (el) => { el.closest('.spoilAtt')?.classList.add('shown'); },
  attSpoiler: (el) => { const p = pending.find((x) => x.tmp === el.dataset.id); if (p) { p.spoiler = !p.spoiler; renderComposerExtras(); } },
  plusMenu: (el) => {
    const r = el.getBoundingClientRect();
    ctxMenu(r.left, r.top - 210, `<button data-a="attachCtx">📎 Upload a file</button><button data-a="pollNew">📊 Create a poll</button><button data-a="micRecCtx">🎙 Voice message</button><button data-a="stickerCtx">🏷 Stickers</button><button data-a="gifMakerCtx">🎬 GIF maker</button>`);
  },
  pollNew: () => { $('.ctx')?.remove(); pollModal(); }, attachCtx: (el, e) => { $('.ctx')?.remove(); A.attach(el, e); }, stickerCtx: () => { $('.ctx')?.remove(); openStickerPop(); }, micRecCtx: () => { $('.ctx')?.remove(); startRecording(); }, gifMakerCtx: () => { $('.ctx')?.remove(); A.gifMaker?.(); },
  vote: (el) => call('poll:vote', { messageId: +el.dataset.id, opt: +el.dataset.o }),
  pollEnd: (el) => confirmModal('End this poll now?', 'Nobody can vote after it ends.', 'End poll', () => call('poll:end', { messageId: +el.dataset.id })),
  pinMsg: async (el) => {
    const id = +el.dataset.id; const m = findMsg(id); const on = el.dataset.on != null ? el.dataset.on === '1' : !m?.pinned;
    const r = await call('pin', { messageId: id, on }); if (r.error) return;
    toast(on ? '📌 Pinned' : 'Unpinned'); if ($('#sidePanel.pins')) openPins();
  },
  openPins: () => openPins(), openSearch: () => openSearch(), closePanel: () => $('#sidePanel')?.remove(),
  srHas: (el) => { const h = el.dataset.h; SR.has = SR.has.includes(h) ? SR.has.filter((x) => x !== h) : [...SR.has, h]; el.classList.toggle('on'); runSearch(true); },
  srMore: () => runSearch(false),
  jumpTo: (el) => jumpTo(+el.dataset.id),
  jump: (el) => jumpTo(+el.dataset.id, S.view.channelId),
  jumpPresent: () => { const ch = S.view.channelId; delete S.msgs[ch]; stick = true; loadHistory(ch); },
  stickerPop: () => openStickerPop(),
  sendSticker: async (el) => { closePops(); const r = await call('send', { channelId: S.view.channelId, content: '', stickerId: +el.dataset.id, replyTo: S.reply }); if (!r.error) { S.reply = null; renderComposerExtras(); stick = true; } },
  stickerUp: () => { const gid = S.view.guildId; if (!gid) return; closePops(); stickerUpload(gid); },
  stickerRm: async (el) => { await call('sticker:remove', { id: +el.dataset.id }); setTimeout(() => guildSettings('expr'), 200); },
  watchOpen: () => watchModal(), saveClip: () => saveClip(), fixAudio: () => fixAudio(true), watchStop: () => api('watch:stop'),
  guildMenu: () => guildSettings('overview'),
  gsTab: (el) => { roleEdit = null; guildSettings(el.dataset.t); }, gsBack: (el) => guildSettings(el.dataset.t),
  roleEdit: (el) => { roleEdit = el.dataset.id === 'everyone' ? 'everyone' : +el.dataset.id; guildSettings('roles'); },
  roleBack: () => { roleEdit = null; guildSettings('roles'); },
  roleSave: async (el) => { const w = $('.modal'); const r = await call('role:update', { roleId: +el.dataset.id, name: $('#reName').value, color: $('#reColor').value, perms: readPerms(w, 're') }); if (!r.error) { toast('Role saved'); roleEdit = null; setTimeout(() => guildSettings('roles'), 200); } },
  roleSaveEveryone: async () => { const r = await call('guild:everyone', { guildId: S.view.guildId, perms: readPerms($('.modal'), 'ev') }); if (!r.error) { toast('Saved'); roleEdit = null; setTimeout(() => guildSettings('roles'), 200); } },
  roleDelete: (el) => confirmModal('Delete this role?', 'Everyone who has it loses it.', 'Delete', async () => { await call('role:delete', { roleId: +el.dataset.id }); roleEdit = null; setTimeout(() => guildSettings('roles'), 200); }),
  modRoles: (el) => { $('.profileCard')?.remove(); modRolesMenu(+el.dataset.uid); },
  modTimeout: (el) => { $('.profileCard')?.remove(); modTimeoutMenu(+el.dataset.uid); },
  modKick: (el) => { $('.profileCard')?.remove(); const uid = +el.dataset.uid; confirmModal(`Kick ${user(uid).displayName}?`, 'They can rejoin if someone sends them an invite.', 'Kick', async () => { const r = await call('member:kick', { guildId: S.view.guildId, userId: uid }); if (!r.error) toast('Kicked'); }); },
  modBan: (el) => { $('.profileCard')?.remove(); const uid = +el.dataset.uid; const w = promptModal(`Ban ${user(uid).displayName}?`, 'Reason (optional, only mods see it)', '', async (reason) => { const r = await call('member:ban', { guildId: S.view.guildId, userId: uid, reason }); if (r.error) return false; toast('Banned'); }, '<p class="sub">They’re removed and can’t rejoin, even with an invite, until someone unbans them.</p>'); $('#pForm .btn:not(.ghost)', w).textContent = 'Ban'; $('#pForm .btn:not(.ghost)', w).classList.add('danger'); },
  modUnban: async (el) => { const r = await call('member:unban', { guildId: S.view.guildId, userId: +el.dataset.uid }); if (!r.error) { toast('Unbanned'); guildSettings('bans'); } },
});

// =====================================================================
// Game activity (desktop app) + Clips (save the last 30 seconds)
// =====================================================================
Object.assign(I, { film: svg('<rect x="2" y="3" width="20" height="18" rx="2"/><path d="M7 3v18M17 3v18M2 8h5M2 16h5M17 8h5M17 16h5M2 12h20"/>'), game: svg('<rect x="2" y="7" width="20" height="12" rx="6"/><path d="M7 11v4M5 13h4M15.5 12h.01M18 14h.01"/>') });
let DESK_GAME = null;
const actText = (a) => { if (!a) return ''; const m = Math.max(0, Math.floor((Date.now() - (a.since || Date.now())) / 60000)); return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`; };
function actLine(u) { return u.activity ? `<span class="actLine">${I.game}Playing <b>${esc(u.activity.name)}</b></span>` : ''; }
function pushActivity() { if (!socket?.connected) return; api('activity:set', { game: prefs.showGame !== false && DESK_GAME ? DESK_GAME : null }); }
if (desk?.onGame) desk.onGame((g) => { DESK_GAME = g ? (DESK_GAME?.name === g ? DESK_GAME : { name: g, since: Date.now() }) : null; pushActivity(); });
setInterval(() => { if (S && $('.actLine') && document.visibilityState === 'visible') { $$('.pcAct .pt').forEach((el) => { const u = user(+el.dataset.uid); if (u?.activity) el.textContent = actText(u.activity); }); } }, 30000);

// ---- Clips: two overlapping recorders, each restarted every 60s, so one always holds 30–60s of footage ----
const CLIP = { key: null, stream: null, slots: [], mixNodes: [], dest: null, desk: null, deskWant: false, tick: null, last: null, starting: false };
const CLIP_SPAN = 60000, CLIP_LEN = 30;
const clipMime = () => ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4', 'video/webm;codecs=h264,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find((t) => window.MediaRecorder?.isTypeSupported?.(t)) || '';
function clipSource() {
  if (V.screen && V.screenStream?.getVideoTracks()[0]?.readyState === 'live') return { key: 'me:' + V.screenStream.id, video: V.screenStream, sys: true, label: 'your screen' };
  if (CLIP.desk?.getVideoTracks()[0]?.readyState === 'live') return { key: 'desk', video: CLIP.desk, sys: true, label: 'your screen' };
  if (V.channelId && prefs.clipWatched) for (const v of participants()) {
    if (!v.screen || !v.screenStream) continue; const p = V.peers.get(v.socketId); const st = p?.streams.get(v.screenStream);
    if (st?.getVideoTracks()[0]?.readyState === 'live') return { key: 'peer:' + st.id, video: st, sys: false, label: `${user(v.userId).displayName}'s screen` };
  }
  return null;
}
function clipStop() {
  for (const sl of CLIP.slots) { sl.dead = true; try { sl.mr?.state !== 'inactive' && sl.mr.stop(); } catch {} }
  CLIP.slots = []; for (const n of CLIP.mixNodes) { try { n.disconnect(); } catch {} } CLIP.mixNodes = [];
  try { master?.disconnect(CLIP.dest); } catch {} CLIP.dest = null; CLIP.vclone?.stop(); CLIP.vclone = null; CLIP.key = null; CLIP.stream = null; CLIP.label = null;
}
function clipStartSlot(sl) {
  if (!CLIP.stream || sl.dead) return;
  const type = clipMime(); let mr;
  try { mr = new MediaRecorder(CLIP.stream, { ...(type ? { mimeType: type } : {}), videoBitsPerSecond: 2500000, audioBitsPerSecond: 128000 }); } catch (e) { console.warn('clip recorder', e); return; }
  sl.mr = mr; sl.chunks = []; sl.start = Date.now(); sl.type = mr.mimeType || type || 'video/webm';
  mr.ondataavailable = (e) => { if (e.data.size) sl.chunks.push(e.data); };
  mr.onstop = () => { const done = sl.onDone; sl.onDone = null; const chunks = sl.chunks, start = sl.start, t = sl.type; if (!sl.dead) clipStartSlot(sl); done?.(chunks, start, t); };
  mr.start(1000);
}
function clipBuild(src) {
  clipStop(); if (!src || !window.MediaRecorder) return;
  const ctx = audioCtx(); const dest = ctx.createMediaStreamDestination(); CLIP.dest = dest;
  try { master.connect(dest); } catch {}
  const add = (stream) => { if (!stream?.getAudioTracks().length) return; const n = ctx.createMediaStreamSource(new MediaStream(stream.getAudioTracks())); n.connect(dest); CLIP.mixNodes.push(n); };
  if (V.mic && !V.muted) add(V.mic);
  if (src.sys) add(src.video);
  let vt = src.video.getVideoTracks()[0];
  if (src.key !== 'desk' && !src.key.startsWith('peer:')) { vt = vt.clone(); vt.applyConstraints({ width: { max: 1280 }, height: { max: 720 }, frameRate: { max: 30 } }).catch(() => {}); CLIP.vclone = vt; }
  CLIP.stream = new MediaStream([vt, ...dest.stream.getAudioTracks()]);
  CLIP.key = src.key; CLIP.label = src.label;
  const a = { dead: false }, b = { dead: false }; CLIP.slots = [a, b];
  clipStartSlot(a); setTimeout(() => clipStartSlot(b), CLIP_SPAN / 2);
}
async function clipDeskEnsure() {
  const want = !!(desk?.clipScreenId && (prefs.clipAlways || (prefs.groupClips && V.channelId)));
  if (!want) { if (CLIP.desk) { CLIP.desk.getTracks().forEach((t) => t.stop()); CLIP.desk = null; } return; }
  if (CLIP.desk || CLIP.starting) return; CLIP.starting = true;
  try {
    const id = await desk.clipScreenId(); if (!id) return;
    const mand = { chromeMediaSource: 'desktop', chromeMediaSourceId: id, maxWidth: 1280, maxHeight: 720, maxFrameRate: 30 };
    try { CLIP.desk = await navigator.mediaDevices.getUserMedia({ audio: { mandatory: { chromeMediaSource: 'desktop' } }, video: { mandatory: mand } }); }
    catch { CLIP.desk = await navigator.mediaDevices.getUserMedia({ audio: false, video: { mandatory: mand } }); }
  } catch (e) { console.warn('clip capture', e); } finally { CLIP.starting = false; }
}
async function clipTick() {
  await clipDeskEnsure();
  const src = clipSource();
  if ((src?.key || null) !== CLIP.key) { clipBuild(src); renderStage(); }
  for (const sl of CLIP.slots) if (sl.mr && !sl.onDone && Date.now() - sl.start >= CLIP_SPAN && sl.mr.state === 'recording') { sl.onDone = null; sl.mr.stop(); }
}
CLIP.tick = setInterval(clipTick, 2500);
function saveClip() {
  const live = CLIP.slots.filter((s) => s.mr?.state === 'recording' && !s.onDone);
  if (!live.length) return toast(prefs.clipAlways && desk ? 'Clips are still warming up…' : 'Nothing to clip. Clips record screen shares in calls (or your screen, if “Always record my screen” is on in Settings → App).', 4500);
  const sl = live.sort((x, y) => x.start - y.start)[0];
  const ran = (Date.now() - sl.start) / 1000; if (ran < 3) return toast('Give it a few seconds…');
  sfx?.join?.(); toast('🎬 Saving clip…', 1500);
  sl.onDone = (chunks, start, type) => {
    const dur = (Date.now() - start) / 1000, off = Math.max(0, dur - CLIP_LEN);
    const mime = type.split(';')[0]; const ext = mime.includes('mp4') ? 'mp4' : 'webm';
    const blob = new Blob(chunks, { type: mime });
    CLIP.last = { blob, off, dur, mime, ext, label: CLIP.label || 'clip', at: Date.now() };
    clipReady();
  };
  sl.mr.requestData?.(); sl.mr.stop();
}
function clipTarget() {
  const v = chan(S?.view.channelId); if (v && v.kind !== 'voice') return v;
  const call = chan(V.channelId); if (call && call.kind !== 'voice') return call;
  const g = S?.guilds.get(V.guildId || S.view.guildId); const t = g?.channels.find((c) => c.kind === 'text'); return t || null;
}
function clipReady() {
  const c = CLIP.last; if (!c) return; $('#clipCard')?.remove();
  const url = URL.createObjectURL(c.blob); const tgt = clipTarget();
  const el = document.createElement('div'); el.id = 'clipCard'; el.className = 'clipCard';
  el.innerHTML = `<div class="ccHead">${I.film}<b>Clip saved</b><span>${esc(c.label)} · ${CLIP_LEN}s</span><button class="iconBtn" data-k="x" title="Discard">✕</button></div>
    <video src="${url}" muted autoplay playsinline loop></video>
    <input class="input" id="ccTitle" maxlength="80" placeholder="Add a title (optional)">
    <div class="ccActs">${tgt ? `<button class="btn" data-k="post">Post to ${tgt.kind === 'text' ? '#' + esc(tgt.name) : esc(chanTitle(tgt))}</button>` : ''}<button class="btn ghost" data-k="dl">Download</button></div>`;
  document.body.append(el);
  const v = $('video', el); v.addEventListener('loadedmetadata', () => { try { v.currentTime = c.off; } catch {} }, { once: true });
  v.ontimeupdate = () => { if (v.currentTime < c.off - 0.5 && isFinite(v.duration)) v.currentTime = c.off; };
  const close = () => { el.remove(); URL.revokeObjectURL(url); };
  el.onclick = async (e) => {
    const k = e.target.closest('[data-k]')?.dataset.k; if (!k) return;
    const title = ($('#ccTitle', el).value || '').trim();
    const fname = `clip_${c.off.toFixed(1)}_${(title || 'clip').replace(/[^\w\- ]+/g, '').slice(0, 40).trim().replace(/\s+/g, '-') || 'clip'}.${c.ext}`;
    if (k === 'x') close();
    else if (k === 'dl') { const a = document.createElement('a'); a.href = url; a.download = fname; a.click(); toast('Saved to your downloads (the first part is a few extra seconds of lead-in)', 4000); }
    else if (k === 'post') {
      if (c.blob.size > (CONFIG.maxFileMb || 50) * 1048576) return toast('That clip is too big to upload. Download it instead.');
      e.target.disabled = true; e.target.textContent = 'Uploading…';
      try { const up = await uploadFile(new File([c.blob], fname, { type: c.mime }), (f) => { e.target.textContent = `Uploading ${Math.round(f * 100)}%`; });
        const r = await call('send', { channelId: tgt.id, content: title ? `🎬 ${title}` : '🎬 Clip', attachments: [{ url: up.url, name: fname, mime: c.mime, size: c.blob.size }] });
        if (!r.error) { toast('Clip posted'); close(); }
      } catch (err) { toast(err.message || 'Upload failed'); }
      e.target.disabled = false; e.target.textContent = 'Post';
    }
  };
}
// clips posted in chat start at the moment the clip begins (they carry a few seconds of lead-in)
document.addEventListener('loadedmetadata', (e) => { const v = e.target; if (v.tagName === 'VIDEO' && v.dataset.off) { try { v.currentTime = +v.dataset.off; } catch {} } }, true);

// =====================================================================
// Group clips: "Huddle, clip it" saves everyone's own POV into one synced multi-angle clip
// =====================================================================
const ownPov = () => !!CLIP.key && (CLIP.key === 'desk' || CLIP.key.startsWith('me:'));
// grab the rolling buffer: calls back with the finished recording (blob, lead-in offset, mime, ext)
function grabClip(cb) {
  const live = CLIP.slots.filter((s) => s.mr?.state === 'recording' && !s.onDone);
  if (!live.length) return false;
  const sl = live.sort((x, y) => x.start - y.start)[0];
  if ((Date.now() - sl.start) / 1000 < 2) return false;
  sl.onDone = (chunks, start, type) => { const dur = (Date.now() - start) / 1000; const mime = type.split(';')[0]; cb(new Blob(chunks, { type: mime }), Math.max(0, dur - CLIP_LEN), mime, mime.includes('mp4') ? 'mp4' : 'webm'); };
  sl.mr.stop(); return true;
}
async function triggerGroupClip(via = 'button') {
  if (!V.channelId) return toast('Group clips work in calls');
  const t = clipTarget(); if (!t) return toast('No text channel to post the clip in');
  const r = await call('clip:all', { channelId: t.id, via }); if (r.dup) toast('Already clipping, hang on…');
}
const clipBeep = () => tone([880, 1175, 1568], 0.08, 0.02, 0.12);
async function onGroupClip({ id, by, channelId }) {
  clipBeep();
  const who = by === S.me.id ? 'You' : user(by).displayName;
  if (!ownPov()) { toast(`🎬 ${who} clipped it!${desk?.clipScreenId ? ' Turn on group clips in Settings → App to add your view.' : ' Share your screen to add your view next time.'}`, 4500); api('clip:skip', { id }); return; }
  toast(`🎬 ${who} clipped it! Saving your view…`, 3000);
  const ok = grabClip(async (blob, off, mime, ext) => {
    if (blob.size > (CONFIG.maxFileMb || 50) * 1048576) { api('clip:skip', { id }); return toast('Your view was too big to upload'); }
    try {
      const name = `clip_${off.toFixed(1)}_pov.${ext}`;
      const up = await uploadFile(new File([blob], name, { type: mime }));
      const r = await api('clip:part', { id, url: up.url, name, mime, size: blob.size, off });
      if (r.error) toast(r.error);
    } catch (e) { toast('Couldn’t upload your view: ' + (e.message || 'error')); api('clip:skip', { id }); }
  });
  if (!ok) api('clip:skip', { id });
}
function groupClipHtml(m) {
  const cg = m.clipgroup; const parts = (m.attachments || []).filter((a) => a.uid);
  const fresh = Date.now() - m.createdAt < 120000;
  const waiting = fresh ? (cg.expect || []).filter((u) => !parts.some((p) => p.uid === u) && !(cg.skip || []).includes(u)) : [];
  const n = parts.length + waiting.length; const by = user(cg.by).displayName;
  return `<div class="gclip ${parts.length ? '' : 'empty'}" data-mid="${m.id}"><div class="gcHead">${I.film}<b>Group clip</b><span>${parts.length} view${parts.length === 1 ? '' : 's'} · ${cg.via === 'voice' ? `“Huddle, clip it!” — ${esc(by)}` : `clipped by ${esc(by)}`}</span></div>
    <div class="gcGrid n${Math.max(1, Math.min(n, 4))}">${parts.map((p, i) => `<div class="gcTile ${i === 0 ? 'focus' : ''}" data-a="gcFocus"><video src="${safeUrl(p.url)}" data-goff="${+p.off || 0}" preload="auto" playsinline ${i === 0 ? '' : 'muted'}></video><span class="gcName">${av(user(p.uid), { noDeco: true })}${esc(user(p.uid).displayName)}${i === 0 ? ' 🔊' : ''}</span></div>`).join('')}
    ${waiting.map((u) => `<div class="gcTile wait"><div class="gcSpin"></div><span class="gcName">${av(user(u), { noDeco: true })}${esc(user(u).displayName)}</span><em>saving their view…</em></div>`).join('')}
    ${!n ? '<div class="gcNone">Nobody had group clips on, so there’s nothing to show. Turn it on in Settings → App.</div>' : ''}</div>
    ${parts.length ? `<div class="gcBar"><button class="gcPlay" data-a="gcPlay" title="Play everyone together">${I.play}</button><input type="range" class="gcSeek" min="0" max="${CLIP_LEN}" step="0.1" value="0"><span class="gcTime">0:00</span><button class="iconBtn" data-a="gcFull" title="Fullscreen">${I.expand}</button></div>` : ''}</div>`;
}
const gcVids = (box) => $$('.gcTile:not(.wait) video', box);
const gcMain = (box) => $('.gcTile.focus video', box) || gcVids(box)[0];
function gcSeekAll(box, pos) { for (const v of gcVids(box)) { try { v.currentTime = +v.dataset.goff + pos; } catch {} } }
function gcLoop(box) {
  if (!box.isConnected || !box.classList.contains('playing')) return;
  const f = gcMain(box); if (!f) return; const pos = f.currentTime - +f.dataset.goff;
  $('.gcSeek', box).value = pos; $('.gcTime', box).textContent = mmss(Math.max(0, pos));
  for (const v of gcVids(box)) if (v !== f && !v.ended) { const d = (v.currentTime - +v.dataset.goff) - pos; if (Math.abs(d) > 0.35) { try { v.currentTime = +v.dataset.goff + pos; } catch {} } if (v.paused) v.play().catch(() => {}); }
  if (pos >= CLIP_LEN - 0.1 || f.ended) { box.classList.remove('playing'); $('.gcPlay', box).innerHTML = I.play; gcVids(box).forEach((v) => v.pause()); return; }
  setTimeout(() => gcLoop(box), 200);
}
document.addEventListener('input', (e) => { if (!e.target.classList?.contains('gcSeek')) return; const box = e.target.closest('.gclip'); gcSeekAll(box, +e.target.value); $('.gcTime', box).textContent = mmss(+e.target.value); });
document.addEventListener('loadedmetadata', (e) => { const v = e.target; if (v.tagName === 'VIDEO' && v.dataset.goff && v.currentTime < +v.dataset.goff) { try { v.currentTime = +v.dataset.goff; } catch {} } }, true);

// "Huddle, clip it" — Windows speech in the desktop app, the browser's speech recognition elsewhere
const VC = { on: false, rec: null, last: 0 };
function voiceClipFire() { if (Date.now() - VC.last < 8000 || !V.channelId || V.muted || V.deafened) return; VC.last = Date.now(); triggerGroupClip('voice'); }
function voiceCmdSync() {
  const want = !!V.channelId && prefs.voiceClip !== false;
  if (want === VC.on) return; VC.on = want;
  if (desk?.setVoiceCmd) { desk.setVoiceCmd(want).then((r) => { if (want && r && !r.ok) console.warn('voice command', r.reason); }); return; }
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR || isPhone()) return;
  if (!want) { const r = VC.rec; VC.rec = null; try { r?.abort(); } catch {} return; }
  const r = new SR(); r.continuous = true; r.interimResults = true; r.lang = 'en-US';
  r.onresult = (e) => { for (let i = e.resultIndex; i < e.results.length; i++) { const t = e.results[i][0].transcript.toLowerCase(); if (/\b(huddle|hurdle|cuddle|hubble|puddle|huddl\w*)\b[\s,.!-]*(clip|clips|clipped|clipit)/.test(t)) { voiceClipFire(); break; } } };
  r.onend = () => { if (VC.on && VC.rec === r) setTimeout(() => { try { r.start(); } catch {} }, 500); };
  r.onerror = (e) => { if (/not-allowed|service-not-allowed/.test(e.error)) { VC.rec = null; } };
  VC.rec = r; try { r.start(); } catch {}
}
desk?.onVoiceCmd?.((ev) => { if (ev === 'clip') voiceClipFire(); });
setInterval(voiceCmdSync, 2000);
function groupClipIntro() {
  if (!desk?.clipScreenId || prefs.groupClips !== undefined) return;
  const w = modal(`<h3>${I.film} Group clips are here</h3><p class="sub">While you’re in a call, Huddle keeps the last 30 seconds of your screen <b>on your PC only</b>. When anyone says <b>“Huddle, clip it”</b> (or presses ${esc(prefs.keys.gclip || 'the group clip key')}), everyone’s view gets saved and posted together, so you see every angle of the play.</p>
    <p class="muted">Your screen is only uploaded when someone clips. You can change this any time in Settings → App.</p>
    <div class="acts"><button class="btn ghost" id="gcOff">No thanks</button><button class="btn" id="gcOn">Turn on group clips</button></div>`);
  $('#gcOn', w).onclick = () => { prefs.groupClips = true; savePrefs(); closeModal(); clipTick(); toast('Group clips on. Say “Huddle, clip it!”'); };
  $('#gcOff', w).onclick = () => { prefs.groupClips = false; savePrefs(); closeModal(); };
}
Object.assign(A, {
  addGame: async () => {
    const list = await desk.runningApps().catch(() => []);
    const w = modal(`<h3>${I.game} Add a game</h3><p class="sub">Pick what you’re playing. Huddle will show it to friends whenever it’s running.</p>
      <div class="appList">${list.map((x) => `<button class="appRow" data-exe="${esc(x.exe)}" data-name="${esc(x.name)}"><b>${esc(x.name)}</b><span>${esc(x.title || x.exe + '.exe')}</span></button>`).join('') || '<p class="muted">No apps found. Open your game first, then try again.</p>'}</div>
      <div class="acts"><button class="btn ghost" data-a="closeModal">Cancel</button></div>`, 'addGameModal');
    w.onclick = (e) => {
      const b = e.target.closest('.appRow'); if (!b) return;
      promptModal('Name it', 'What should friends see?', b.dataset.name, (nm) => {
        prefs.customGames = { ...(prefs.customGames || {}), [b.dataset.exe.toLowerCase()]: nm.trim().slice(0, 60) || b.dataset.name };
        savePrefs(); desk.setCustomGames?.(prefs.customGames); toast('Added. It’ll show in a few seconds'); setTimeout(() => settingsModal('app'), 300);
      });
    };
  },
  rmGame: (el) => { const m = { ...(prefs.customGames || {}) }; delete m[el.dataset.exe]; prefs.customGames = m; savePrefs(); desk?.setCustomGames?.(m); settingsModal('app'); },
  groupClip: () => triggerGroupClip('button'),
  gcPlay: (el) => {
    const box = el.closest('.gclip'); const playing = box.classList.toggle('playing'); el.innerHTML = playing ? I.pause : I.play;
    if (playing) { let pos = +$('.gcSeek', box).value; if (pos >= CLIP_LEN - 0.3) pos = 0; gcSeekAll(box, pos); for (const v of gcVids(box)) v.play().catch(() => {}); gcLoop(box); }
    else gcVids(box).forEach((v) => v.pause());
  },
  gcFocus: (el) => { const box = el.closest('.gclip'); if (el.classList.contains('wait')) return; $$('.gcTile', box).forEach((t) => t.classList.toggle('focus', t === el)); for (const v of gcVids(box)) v.muted = v.closest('.gcTile') !== el; $$('.gcName', box).forEach((n) => { n.innerHTML = n.innerHTML.replace(/ 🔊$/, ''); }); const nm = $('.gcName', el); if (nm) nm.innerHTML += ' 🔊'; },
  gcFull: (el) => el.closest('.gclip').requestFullscreen?.().catch(() => {}),
});

// =====================================================================
// Board games in calls (rules live in /games-logic.js, shared with the server)
// =====================================================================
const GM2 = { game: null, chId: null, mod: null, sel: null, lastKey: null, flip: false };
const GAME_LIST = [['ttt', 'Tic-Tac-Toe', '❌⭕', 'Use any picture as your piece'], ['chess', 'Chess', '♟️', 'Full rules: castling, en passant, promotion'], ['c4', 'Connect Four', '🔴🟡', 'Drop discs, get four in a row'],
  ['ck', 'Checkers', '⚫🔴', 'Forced jumps, double jumps, kings'], ['rv', 'Reversi', '⚪⚫', 'Flip your friend’s pieces'], ['db', 'Dots & Boxes', '🔲', '2–4 players, close the most boxes']];
const SEAT_COLORS = ['#ff4f6d', '#4ea8ff', '#3ddc97', '#f5c542'];
async function gamesMod() { return GM2.mod ||= await import('/games-logic.js'); }
function gamesModal() {
  if (!V.channelId) return toast('Join a call to play games');
  const w = modal(`<h3>🎲 Play a game</h3><p class="sub">Everyone in the call can watch. Pick one and a friend joins in.</p>
    <div class="gameGrid">${GAME_LIST.map(([k, n, e, d]) => `<button class="gameCard" data-k="${k}"><span class="ge">${e}</span><b>${n}</b><span>${d}</span></button>`).join('')}</div>
    <div class="acts"><button class="btn ghost" data-a="closeModal">Cancel</button></div>`, 'gamesModal');
  w.onclick = async (e) => { const k = e.target.closest('.gameCard')?.dataset.k; if (!k) return; const r = await call('game:new', { kind: k }); if (!r.error) closeModal(); };
}
function setGame(g, chId) {
  const prev = GM2.game; GM2.game = g; GM2.chId = chId;
  if (!g || !prev || prev.id !== g.id) GM2.sel = null;
  const key = g ? `${g.id}:${g.moves || 0}:${g.status}` : null;
  if (g && key !== GM2.lastKey) {
    if (g.status === 'over' && prev?.status === 'playing') { const won = g.result?.winner != null && g.seats[g.result.winner]?.uid === S.me.id; tone(won ? [523, 659, 784, 1047] : [440, 392, 330], 0.11, 0.02, 0.16); }
    else if (prev && g.moves !== prev.moves) tone([g.state?.turn != null && g.seats[g.state.turn]?.uid === S.me.id ? 880 : 660], 0.05, 0.01, 0.08);
    else if (prev?.status === 'lobby' && g.status === 'playing') tone([523, 784], 0.08, 0.02, 0.1);
  }
  GM2.lastKey = key; renderGame();
}
async function renderGame() {
  const stage = $('#stage'); const g = GM2.game;
  if (!g || !V.channelId || GM2.chId !== V.channelId) { $('#gameBox')?.remove(); stage?.classList.remove('gaming'); return; }
  if (!stage) return;
  const mod = await gamesMod(); const G = mod.GAMES[g.kind];
  stage.classList.add('gaming');
  let box = $('#gameBox'); if (!box) { box = document.createElement('div'); box.id = 'gameBox'; box.className = 'gameBox'; stage.prepend(box); }
  const mySeat = g.seats.findIndex((x) => x.uid === S.me.id);
  const turnSeat = g.status === 'playing' ? g.state.turn : null;
  const myTurn = turnSeat !== null && turnSeat === mySeat;
  let status;
  if (g.status === 'lobby') status = g.seats.length < G.min ? 'Waiting for a friend to join…' : G.max > 2 ? `${g.seats.length} players. Start when everyone’s in` : '';
  else if (g.status === 'playing') status = myTurn ? '<b>Your turn</b>' : `${esc(user(g.seats[turnSeat].uid).displayName)}’s turn`;
  else { const r = g.result || {}; status = r.draw ? `🤝 Draw${r.how ? ' · ' + esc(r.how) : ''}` : r.winner != null ? `🏆 <b>${esc(user(g.seats[r.winner].uid).displayName)}</b> wins${r.how ? ' · ' + esc(r.how) : ''}` : 'Game over'; if (r.scores) status += ` · ${r.scores.join(' – ')}`; }
  if (g.kind === 'chess' && g.status === 'playing' && g.state.check) status += ' · <span class="chk">Check!</span>';
  if (g.kind === 'ck' && g.status === 'playing' && g.state.chain != null && myTurn) status += ' · keep jumping!';
  if (g.kind === 'rv' && g.status === 'playing' && g.state.passed != null) status += ` · ${esc(user(g.seats[g.state.passed].uid).displayName)} had no moves`;
  const seatsH = g.seats.map((x, i) => `<span class="gSeat ${turnSeat === i ? 'turn' : ''}" style="--sc:${SEAT_COLORS[i]}">${av(user(x.uid), { noDeco: true })}<b>${esc(user(x.uid).displayName)}</b>${seatTag(g, i)}${g.status === 'over' && g.result?.scores ? `<em>${g.result.scores[i]}</em>` : ''}</span>`).join('<span class="gVs">vs</span>');
  const btns = [];
  if (g.status === 'lobby' && mySeat < 0 && g.seats.length < G.max) btns.push('<button class="btn sm" data-a="gSit">Join game</button>');
  if (g.status === 'lobby' && G.max > 2 && g.seats.length >= G.min && mySeat >= 0) btns.push('<button class="btn sm" data-a="gStart">Start</button>');
  if (G.pieces && mySeat >= 0 && g.status !== 'over') btns.push('<button class="btn ghost sm" data-a="gPiece">🖼 My piece</button>');
  if (g.status === 'over' && mySeat >= 0) btns.push('<button class="btn sm" data-a="gRematch">Rematch</button>');
  if (g.status === 'over') btns.push('<button class="btn ghost sm" data-a="gNew">New game</button>');
  if (mySeat >= 0 && g.status !== 'over') btns.push(`<button class="btn ghost sm" data-a="gStand">${g.status === 'playing' ? 'Give up' : 'Leave'}</button>`);
  btns.push('<button class="iconBtn" data-a="gClose" title="Close game">✕</button>');
  box.innerHTML = `<div class="gHead"><span class="gName">${G.emoji} ${G.name}</span><div class="gSeats">${seatsH}</div><span class="gStatus ${myTurn ? 'mine' : ''}">${status}</span><div class="gBtns">${btns.join('')}</div></div>
    <div class="gBoard ${g.kind} ${myTurn ? 'myTurn' : ''}">${g.state ? boardHtml(g, mod, mySeat) : `<div class="gLobby">${G.emoji}<b>${G.name}</b><span>${g.seats.length}/${G.max} players</span></div>`}</div>`;
}
function seatTag(g, i) {
  if (g.kind === 'chess') return `<i class="cTag ${i ? 'b' : 'w'}"></i>`;
  if (g.kind === 'ttt' || g.kind === 'c4') return `<i class="pTag">${pieceHtml(g, i)}</i>`;
  if (g.kind === 'ck') return `<i class="ckTag s${i}"></i>`;
  if (g.kind === 'rv') return `<i class="rvTag s${i}"></i>`;
  return '';
}
function pieceHtml(g, seat) {
  const p = g.seats[seat]?.piece;
  if (p?.img && safeUrl(p.img)) return `<img src="${safeUrl(p.img)}" alt="" draggable="false">`;
  if (p?.text) return `<span class="ptxt">${esc(p.text)}</span>`;
  if (g.kind === 'ttt') return `<span class="ptxt d${seat}">${seat ? '○' : '✕'}</span>`;
  return `<span class="disc s${seat}"></span>`;
}
const CHESS_GLYPH = { p: '♟', r: '♜', n: '♞', b: '♝', q: '♛', k: '♚' };
function boardHtml(g, mod, mySeat) {
  const st = g.state, k = g.kind, play = g.status === 'playing' && st.turn === mySeat;
  const win = new Set(g.result?.line || []);
  if (k === 'ttt') return `<div class="tttB">${st.b.map((v, i) => `<button class="tc ${win.has(i) ? 'win' : ''} ${st.last === i ? 'last' : ''}" ${play && v === null ? `data-a="gMove" data-m='{"i":${i}}'` : 'disabled'}>${v === null ? (play ? `<span class="ghost">${pieceHtml(g, mySeat)}</span>` : '') : pieceHtml(g, v)}</button>`).join('')}</div>`;
  if (k === 'c4') {
    const [W, H] = mod.C4_SIZE; let h = '<div class="c4B">';
    for (let c = 0; c < W; c++) { h += `<button class="c4Col" ${play && st.b[c] === null ? `data-a="gMove" data-m='{"c":${c}}'` : 'disabled'}>`; for (let r = 0; r < H; r++) { const i = r * W + c, v = st.b[i]; h += `<span class="c4Cell ${win.has(i) ? 'win' : ''} ${st.last === i ? 'last' : ''}">${v === null ? '' : pieceHtml(g, v)}</span>`; } h += '</button>'; }
    return h + '</div>';
  }
  if (k === 'chess') {
    const ch = new (mod.ChessLib)(st.fen); const flip = mySeat === 1; const files = 'abcdefgh';
    const legal = GM2.sel ? mod.GAMES.chess.legal(st, GM2.sel) : [];
    let h = '<div class="chB">';
    for (let rr = 0; rr < 8; rr++) for (let cc = 0; cc < 8; cc++) {
      const r = flip ? 7 - rr : rr, c = flip ? 7 - cc : cc; const sq = files[c] + (8 - r); const pc = ch.get(sq);
      const dark = (r + c) % 2 === 1; const isLast = st.last && (st.last.from === sq || st.last.to === sq);
      const kingChk = st.check && pc?.type === 'k' && pc.color === ch.turn();
      h += `<button class="sq ${dark ? 'd' : 'l'} ${GM2.sel === sq ? 'sel' : ''} ${legal.includes(sq) ? (pc ? 'cap' : 'dot') : ''} ${isLast ? 'last' : ''} ${kingChk ? 'inchk' : ''}" ${play ? `data-a="gChess" data-sq="${sq}"` : 'disabled'}>
        ${pc ? `<span class="cp ${pc.color}">${CHESS_GLYPH[pc.type]}</span>` : ''}${cc === 0 ? `<i class="rk">${8 - r}</i>` : ''}${rr === 7 ? `<i class="fl">${files[c]}</i>` : ''}</button>`;
    }
    return h + `</div><div class="chMoves">${(st.sans || []).map((m, i) => (i % 2 ? '' : `<b>${i / 2 + 1}.</b>`) + esc(m)).join(' ')}</div>`;
  }
  if (k === 'ck') {
    const flip = mySeat === 1; const legal = GM2.sel != null ? mod.GAMES.ck.legal(st, GM2.sel) : [];
    const movable = play ? new Set(mod.GAMES.ck.allMoves(st, st.turn).map((m) => m.from)) : new Set();
    let h = '<div class="ckB">';
    for (let rr = 0; rr < 8; rr++) for (let cc = 0; cc < 8; cc++) {
      const r = flip ? 7 - rr : rr, c = flip ? 7 - cc : cc; const i = r * 8 + c; const v = st.b[i]; const dark = (r + c) % 2 === 1;
      const isLast = st.last && (st.last.from === i || st.last.to === i);
      h += `<button class="sq ${dark ? 'd' : 'l'} ${GM2.sel === i ? 'sel' : ''} ${legal.includes(i) ? 'dot' : ''} ${isLast ? 'last' : ''} ${movable.has(i) ? 'can' : ''}" ${play && dark ? `data-a="gCk" data-i="${i}"` : 'disabled'}>${v === null ? '' : `<span class="ckP s${v % 2} ${v >= 2 ? 'king' : ''}"></span>`}</button>`;
    }
    return h + '</div>';
  }
  if (k === 'rv') {
    const legal = new Set(play ? mod.GAMES.rv.legal(st) : []); const n = [0, 1].map((s) => st.b.filter((x) => x === s).length);
    return `<div class="rvB">${st.b.map((v, i) => `<button class="sq ${legal.has(i) ? 'dot' : ''} ${st.last === i ? 'last' : ''}" ${legal.has(i) ? `data-a="gMove" data-m='{"i":${i}}'` : 'disabled'}>${v === null ? '' : `<span class="rvP s${v}"></span>`}</button>`).join('')}</div><div class="rvScore"><span class="rvP s0"></span>${n[0]} <span class="rvP s1"></span>${n[1]}</div>`;
  }
  if (k === 'db') {
    const N = mod.DB_SIZE; let h = `<div class="dbB" style="--n:${N}">`;
    for (let r = 0; r <= 2 * N; r++) for (let c = 0; c <= 2 * N; c++) {
      if (r % 2 === 0 && c % 2 === 0) h += '<i class="dot"></i>';
      else if (r % 2 === 0) { const rr = r / 2, cc = (c - 1) / 2, v = st.h[rr * N + cc]; const last = st.last?.t === 'h' && st.last.r === rr && st.last.c === cc; h += `<button class="ln h ${v !== null ? 'on' : ''} ${last ? 'last' : ''}" style="${v !== null ? `--sc:${SEAT_COLORS[v]}` : ''}" ${play && v === null ? `data-a="gMove" data-m='{"t":"h","r":${rr},"c":${cc}}'` : 'disabled'}></button>`; }
      else if (c % 2 === 0) { const rr = (r - 1) / 2, cc = c / 2, v = st.v[rr * (N + 1) + cc]; const last = st.last?.t === 'v' && st.last.r === rr && st.last.c === cc; h += `<button class="ln v ${v !== null ? 'on' : ''} ${last ? 'last' : ''}" style="${v !== null ? `--sc:${SEAT_COLORS[v]}` : ''}" ${play && v === null ? `data-a="gMove" data-m='{"t":"v","r":${rr},"c":${cc}}'` : 'disabled'}></button>`; }
      else { const v = st.box[((r - 1) / 2) * N + (c - 1) / 2]; h += `<span class="bx" style="${v !== null ? `--sc:${SEAT_COLORS[v]}` : ''}">${v !== null ? av(user(g.seats[v].uid), { noDeco: true }) : ''}</span>`; }
    }
    return h + '</div>';
  }
  return '';
}
function gMove(m) { const g = GM2.game; if (!g) return; GM2.sel = null; call('game:move', { id: g.id, m }); }
function pieceModal() {
  const g = GM2.game; if (!g) return;
  const w = modal(`<h3>🖼 Your piece</h3><p class="sub">This is what shows on the board for your moves. Pick anything: an emoji, your profile picture, an uploaded image or a GIF.</p>
    <div class="pcPick"><div class="pcRow"><input class="input" id="pcText" maxlength="6" placeholder="Emoji or letters, e.g. 🐸"><button class="btn" id="pcTextGo">Use</button></div>
    <div class="pcRow"><button class="btn ghost" id="pcAvatar" ${S.me.avatar ? '' : 'disabled'}>Use my profile picture</button><button class="btn ghost" id="pcUp">Upload an image</button><button class="btn ghost" id="pcReset">Default</button></div>
    <b class="pcH">Your saved GIFs</b><div class="pcGifs">${(S.gifs || []).slice(0, 40).map((x) => `<button data-u="${safeUrl(x.url)}"><img src="${safeUrl(x.url)}" alt="" loading="lazy"></button>`).join('') || '<span class="muted">Star GIFs in the GIF picker to use them here.</span>'}</div></div>
    <div class="acts"><button class="btn ghost" data-a="closeModal">Close</button></div>`, 'pieceModal');
  const set = async (piece) => { const r = await call('game:piece', { id: g.id, piece }); if (!r.error) { closeModal(); toast('Piece updated'); } };
  $('#pcTextGo', w).onclick = () => { const t = $('#pcText', w).value.trim(); if (t) set({ text: t }); };
  $('#pcText', w).onkeydown = (e) => { if (e.key === 'Enter') $('#pcTextGo', w).click(); };
  $('#pcAvatar', w).onclick = () => set({ img: S.me.avatar });
  $('#pcReset', w).onclick = () => set(null);
  $('#pcUp', w).onclick = () => pickAndCrop({ title: 'Crop your piece', aspect: 1, outW: 256, outH: 256, round: false }, (url) => set({ img: url }));
  $('.pcGifs', w).onclick = (e) => { const u = e.target.closest('[data-u]')?.dataset.u; if (u) set({ img: u }); };
}
Object.assign(A, {
  gamesOpen: () => (GM2.game && GM2.game.status !== 'over' ? toast('A game is already open in this call') : gamesModal()),
  gNew: () => gamesModal(),
  gSit: () => call('game:sit', { id: GM2.game?.id }),
  gStart: () => call('game:start', { id: GM2.game?.id }),
  gStand: () => { const g = GM2.game; if (!g) return; if (g.status === 'playing') confirmModal('Give up?', 'Your friend wins this game.', 'Give up', () => call('game:stand', { id: g.id })); else call('game:stand', { id: g.id }); },
  gRematch: () => call('game:rematch', { id: GM2.game?.id }),
  gClose: () => { const g = GM2.game; if (!g) return; if (g.status === 'playing' && g.seats.some((x) => x.uid === S.me.id)) confirmModal('End this game?', 'It closes for everyone.', 'End game', () => call('game:close', { id: g.id })); else call('game:close', { id: g.id }); },
  gPiece: () => pieceModal(),
  gMove: (el) => { try { gMove(JSON.parse(el.dataset.m)); } catch {} },
  gChess: async (el) => {
    const g = GM2.game; const mod = await gamesMod(); const sq = el.dataset.sq; const st = g.state;
    const ch = new mod.ChessLib(st.fen); const pc = ch.get(sq); const myColor = g.seats.findIndex((x) => x.uid === S.me.id) === 1 ? 'b' : 'w';
    if (GM2.sel && mod.GAMES.chess.legal(st, GM2.sel).includes(sq)) {
      const from = GM2.sel; const mover = ch.get(from);
      if (mover?.type === 'p' && (sq[1] === '8' || sq[1] === '1')) {
        const r = el.getBoundingClientRect();
        const m = ctxMenu(r.left, r.top, ['q', 'r', 'b', 'n'].map((p) => `<button data-p="${p}"><span class="cp ${myColor}" style="font-size:26px">${CHESS_GLYPH[p]}</span> ${{ q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight' }[p]}</button>`).join(''));
        m.onclick = (e) => { const p = e.target.closest('[data-p]')?.dataset.p; if (!p) return; m.remove(); gMove({ from, to: sq, promotion: p }); };
        return;
      }
      return gMove({ from, to: sq });
    }
    GM2.sel = pc && pc.color === myColor && GM2.sel !== sq ? sq : null; renderGame();
  },
  gCk: async (el) => {
    const g = GM2.game; const mod = await gamesMod(); const i = +el.dataset.i; const st = g.state;
    if (GM2.sel != null && mod.GAMES.ck.legal(st, GM2.sel).includes(i)) return gMove({ from: GM2.sel, to: i });
    const mine = st.b[i] !== null && st.b[i] % 2 === st.turn;
    if (st.chain != null && i !== st.chain) { GM2.sel = st.chain; return renderGame(); }
    GM2.sel = mine && GM2.sel !== i ? i : null; renderGame();
    if (mine && !mod.GAMES.ck.legal(st, i).length && mod.GAMES.ck.allMoves(st, st.turn).some((m) => m.jump)) toast('You have to jump with another piece');
  },
});

// ---- Pass the controller: a friend watching your stream plays your game with their keyboard & mouse ----
// The sharer has to allow it (desktop app on Windows), can stop it any time (button or Ctrl+Shift+F12), and it ends
// automatically when the share stops. Input goes straight between PCs over the call's data channel.
const CTL = { ctrlSid: null, ctrlUid: null, target: null, asked: null, lock: false, mx: 0, my: 0, abs: null, raf: 0, banner: null };
const SC = { Escape: '1', Digit1: '2', Digit2: '3', Digit3: '4', Digit4: '5', Digit5: '6', Digit6: '7', Digit7: '8', Digit8: '9', Digit9: '10', Digit0: '11', Minus: '12', Equal: '13', Backspace: '14', Tab: '15',
  KeyQ: '16', KeyW: '17', KeyE: '18', KeyR: '19', KeyT: '20', KeyY: '21', KeyU: '22', KeyI: '23', KeyO: '24', KeyP: '25', BracketLeft: '26', BracketRight: '27', Enter: '28', ControlLeft: '29',
  KeyA: '30', KeyS: '31', KeyD: '32', KeyF: '33', KeyG: '34', KeyH: '35', KeyJ: '36', KeyK: '37', KeyL: '38', Semicolon: '39', Quote: '40', Backquote: '41', ShiftLeft: '42', Backslash: '43',
  KeyZ: '44', KeyX: '45', KeyC: '46', KeyV: '47', KeyB: '48', KeyN: '49', KeyM: '50', Comma: '51', Period: '52', Slash: '53', ShiftRight: '54', NumpadMultiply: '55', AltLeft: '56', Space: '57', CapsLock: '58',
  F1: '59', F2: '60', F3: '61', F4: '62', F5: '63', F6: '64', F7: '65', F8: '66', F9: '67', F10: '68', NumLock: '69', ScrollLock: '70', Numpad7: '71', Numpad8: '72', Numpad9: '73', NumpadSubtract: '74',
  Numpad4: '75', Numpad5: '76', Numpad6: '77', NumpadAdd: '78', Numpad1: '79', Numpad2: '80', Numpad3: '81', Numpad0: '82', NumpadDecimal: '83', IntlBackslash: '86', F11: '87',
  NumpadEnter: '28e', ControlRight: '29e', NumpadDivide: '53e', AltRight: '56e', Home: '71e', ArrowUp: '72e', PageUp: '73e', ArrowLeft: '75e', ArrowRight: '77e', End: '79e', ArrowDown: '80e', PageDown: '81e', Insert: '82e', Delete: '83e' };
const ctlName = (uid) => user(uid)?.displayName || 'A friend';
function ctlBanner(html) {
  CTL.banner?.remove(); CTL.banner = null; if (!html) return;
  const b = document.createElement('div'); b.className = 'ctlBanner'; b.innerHTML = html; document.body.append(b); CTL.banner = b;
}
// --- sharer side
function ctlSignal(from, uid, d) {
  if (d.ctl === 'req') {
    if (!V.screen) return sig(from, { ctl: 'deny', why: 'They aren’t sharing anymore' });
    if (!desk?.ctlStart) return sig(from, { ctl: 'deny', why: 'They need the Huddle desktop app on Windows for this' });
    if (CTL.ctrlSid && CTL.ctrlSid !== from) return sig(from, { ctl: 'deny', why: `${ctlName(CTL.ctrlUid)} is already playing` });
    sfx.ring?.();
    const w = modal(`<h3>🎮 ${esc(ctlName(uid))} wants to play</h3><p class="sub">They’ll control your <b>keyboard and mouse</b> on what you’re sharing, like handing them the controller. You can take it back any time with <b>Stop</b> or <b>Ctrl+Shift+F12</b>.</p><div class="acts"><button class="btn ghost" id="ctlNo">No thanks</button><button class="btn" id="ctlYes">Let them play</button></div>`);
    const no = () => { closeModal(); sig(from, { ctl: 'deny', why: 'They said no' }); };
    $('#ctlNo', w).onclick = no;
    $('#ctlYes', w).onclick = async () => {
      closeModal();
      if (!V.screen) return sig(from, { ctl: 'deny', why: 'They stopped sharing' });
      const r = await desk.ctlStart().catch((e) => ({ ok: false, reason: e.message }));
      if (!r?.ok) { toast('Couldn’t hand over control: ' + (r?.reason || 'unknown'), 5000); return sig(from, { ctl: 'deny', why: 'Their PC couldn’t start it (' + (r?.reason || 'error') + ')' }); }
      CTL.ctrlSid = from; CTL.ctrlUid = uid; sig(from, { ctl: 'grant' });
      ctlBanner(`<span>🎮 <b>${esc(ctlName(uid))}</b> is playing on your PC</span><button class="btn sm danger" data-a="ctlRevoke">Take it back</button><small>Ctrl+Shift+F12</small>`);
      toast(`🎮 ${ctlName(uid)} has the controller`);
    };
    return;
  }
  if (d.ctl === 'stop' && from === CTL.ctrlSid) return ctlRevoke(null, true);
  // --- viewer side
  if (d.ctl === 'grant' && from === CTL.asked) { CTL.asked = null; CTL.target = from; V.focus = from + ':screen'; renderStage(); ctlBanner(`<span>🎮 You’re playing on <b>${esc(ctlName(uid))}</b>’s PC. Click their stream and play.</span><button class="btn sm danger" data-a="ctlEnd">Stop playing</button>`); toast('🎮 You have the controller!'); return; }
  if (d.ctl === 'deny' && from === CTL.asked) { CTL.asked = null; renderStage(); toast('🎮 ' + (d.why || 'Not allowed'), 4500); return; }
  if (d.ctl === 'revoke' && from === CTL.target) { ctlEnd(true); toast('🎮 ' + ctlName(uid) + ' took the controller back'); }
}
function ctlRevoke(why, quiet) {
  if (!CTL.ctrlSid) return;
  try { desk?.ctlStop?.(); } catch {}
  if (!quiet) sig(CTL.ctrlSid, { ctl: 'revoke' });
  CTL.ctrlSid = CTL.ctrlUid = null; ctlBanner(null);
}
desk?.onCtlStopped?.((why) => { if (CTL.ctrlSid) { const s = CTL.ctrlSid; CTL.ctrlSid = CTL.ctrlUid = null; ctlBanner(null); sig(s, { ctl: 'revoke' }); if (why === 'hotkey') toast('🎮 You took the controller back'); } });
const CTL_LINE = /^(a -?\d+(\.\d+)? -?\d+(\.\d+)?|r -?\d+ -?\d+|b [0-4] [01]|[wh] -?\d+|k [A-Za-z0-9]+ [01]|x)$/;
function ctlData(p, msg) {
  if (!CTL.ctrlSid || p.sid !== CTL.ctrlSid || typeof msg !== 'string' || msg.length > 4000) return;
  const out = [];
  for (const line of msg.split('\n')) {
    if (!CTL_LINE.test(line)) continue;
    if (line[0] === 'k') { const [, code, d] = line.split(' '); const sc = SC[code]; if (!sc) continue; out.push(`k ${parseInt(sc)} ${sc.endsWith('e') ? 1 : 0} ${d}`); }
    else out.push(line);
  }
  if (out.length) desk?.ctlInput?.(out.join('\n'));
}
setInterval(() => { // they left the call or stopped watching -> hand control back
  if (!CTL.ctrlSid) return;
  const p = V.peers.get(CTL.ctrlSid);
  if (!V.screen || (!p && !participants().some((v) => v.socketId === CTL.ctrlSid)) || (p && p.watching === false && Date.now() - (p.upAt || 0) > 10000)) ctlRevoke('left');
}, 2000);
// --- viewer side: capture input on their stream
function ctlSend(line) { const p = V.peers.get(CTL.target); if (p?.dc?.readyState === 'open') try { p.dc.send(line); } catch {} }
const ctlVideo = () => CTL.target && videoEls.get(CTL.target + ':screen');
function ctlPoint(v, e) {
  const r = v.getBoundingClientRect(), vw = v.videoWidth || 16, vh = v.videoHeight || 9;
  const s = Math.min(r.width / vw, r.height / vh), w = vw * s, h = vh * s, x0 = r.left + (r.width - w) / 2, y0 = r.top + (r.height - h) / 2;
  return [(e.clientX - x0) / w, (e.clientY - y0) / h];
}
function ctlFlush() {
  CTL.raf = 0; const lines = [];
  if (CTL.mx || CTL.my) { lines.push(`r ${Math.round(CTL.mx)} ${Math.round(CTL.my)}`); CTL.mx = CTL.my = 0; }
  if (CTL.abs) { lines.push(`a ${CTL.abs[0].toFixed(4)} ${CTL.abs[1].toFixed(4)}`); CTL.abs = null; }
  if (lines.length) ctlSend(lines.join('\n'));
}
const ctlQueue = () => { if (!CTL.raf) CTL.raf = requestAnimationFrame(ctlFlush); };
const onStream = (e) => { const v = ctlVideo(); return v && (e.target === v || document.pointerLockElement === v); };
const typing = () => { const a = document.activeElement; return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.isContentEditable); };
const BTN = { 0: 0, 1: 2, 2: 1, 3: 3, 4: 4 };
document.addEventListener('mousemove', (e) => {
  if (!CTL.target) return; const v = ctlVideo(); if (!v) return;
  if (document.pointerLockElement === v) { CTL.mx += e.movementX; CTL.my += e.movementY; ctlQueue(); }
  else if (e.target === v) { const [x, y] = ctlPoint(v, e); if (x >= 0 && x <= 1 && y >= 0 && y <= 1) { CTL.abs = [x, y]; ctlQueue(); } }
}, true);
for (const [ev, d] of [['mousedown', 1], ['mouseup', 0]]) document.addEventListener(ev, (e) => {
  if (!onStream(e)) return; e.preventDefault(); e.stopPropagation();
  if (d && CTL.lock && document.pointerLockElement !== e.target) { e.target.requestPointerLock?.(); return; }
  ctlFlush(); ctlSend(`b ${BTN[e.button] ?? 0} ${d}`);
}, true);
for (const ev of ['click', 'dblclick', 'contextmenu', 'auxclick']) document.addEventListener(ev, (e) => { if (onStream(e)) { e.preventDefault(); e.stopPropagation(); } }, true);
document.addEventListener('wheel', (e) => {
  if (!onStream(e)) return; e.preventDefault(); e.stopPropagation();
  const k = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? 800 : 1.2;
  if (e.deltaY) ctlSend(`w ${Math.round(-e.deltaY * k)}`); if (e.deltaX) ctlSend(`h ${Math.round(e.deltaX * k)}`);
}, { capture: true, passive: false });
for (const [ev, d] of [['keydown', 1], ['keyup', 0]]) document.addEventListener(ev, (e) => {
  if (!CTL.target || typing() || !ctlVideo() || !SC[e.code]) return;
  if (e.code === 'Escape' && document.pointerLockElement) return; // Esc unlocks the mouse
  e.preventDefault(); e.stopPropagation(); ctlSend(`k ${e.code} ${d}`);
}, true);
window.addEventListener('blur', () => { if (CTL.target) ctlSend('x'); });
document.addEventListener('pointerlockchange', () => { if (CTL.target && !document.pointerLockElement) ctlSend('x'); });
function ctlEnd(quiet) {
  const t = CTL.target; if (!t && !CTL.asked) return;
  if (t) { ctlSend('x'); sig(t, { ctl: 'stop' }); }
  if (document.pointerLockElement) document.exitPointerLock();
  CTL.target = CTL.asked = null; CTL.lock = false; ctlBanner(null); if (!quiet) toast('🎮 You handed the controller back'); renderStage();
}
Object.assign(A, {
  ctlAsk: (el) => { const sid = el.dataset.sid; CTL.asked = sid; sig(sid, { ctl: 'req' }); renderStage(); setTimeout(() => { if (CTL.asked === sid) { CTL.asked = null; renderStage(); toast('🎮 No answer'); } }, 30000); },
  ctlEnd: () => ctlEnd(),
  ctlRevoke: () => { ctlRevoke(); toast('🎮 You took the controller back'); },
  ctlLock: () => { CTL.lock = !CTL.lock; renderStage(); if (CTL.lock) toast('🔒 Click the stream to lock your mouse. Esc unlocks.'); else if (document.pointerLockElement) document.exitPointerLock(); },
});
setInterval(() => { if (CTL.target && !participants().some((v) => v.socketId === CTL.target && v.screen)) { ctlEnd(true); toast('🎮 The stream ended'); } }, 2000);

// ---- stay up to date: the desktop app keeps this page open for days, so when a new version of Huddle is deployed,
// reload by ourselves at a moment it can't hurt (not in a call, not typing, not in a pop-up).
const BUILD = { tag: null, pending: false };
async function buildTag() {
  try { const r = await fetch('/app.js', { method: 'HEAD', cache: 'no-store' }); return r.ok ? (r.headers.get('etag') || r.headers.get('last-modified')) : null; } catch { return null; }
}
const safeToReload = () => !V.channelId && !document.querySelector('.modalWrap') && !(document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName) && document.activeElement.value) && !$('#cText')?.value?.trim() && !document.querySelector('#cAtts:not(.hidden)');
setTimeout(async () => { BUILD.tag = await buildTag(); }, 5000);
setInterval(async () => {
  if (!BUILD.tag) { BUILD.tag = await buildTag(); return; }
  if (!BUILD.pending) { const t = await buildTag(); if (t && t !== BUILD.tag) BUILD.pending = true; }
  if (BUILD.pending && safeToReload()) location.reload();
}, 60000);

// ---- right-click a GIF / image / sticker / video -> save it to your computer, favorite it, copy the link
const EXT = { 'image/gif': 'gif', 'image/webp': 'webp', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/avif': 'avif', 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov' };
function mediaAt(target) {
  const tile = target.closest('.gifPop .g, #gifPop .g, .g[data-a="sendGif"]');
  if (tile?.dataset.url) return { url: tile.dataset.url, kind: 'gif' };
  let el = target.closest('#msgs .att img, #msgs .att video, #msgs .stkMsg img, #msgs .unf img, #lightbox img, .gcTile video');
  if (!el) { const box = target.closest('#msgs .att, #msgs .stkMsg, #msgs .unf.bare'); el = box && !target.closest('audio') ? box.querySelector('img, video') : null; } // right-click on the Save/Caption buttons over a GIF
  if (!el) return null;
  const url = el.dataset.src || el.currentSrc || el.getAttribute('src'); if (!url || url.startsWith('blob:') || url.startsWith('data:')) return null;
  const kind = el.tagName === 'VIDEO' ? 'video' : /\.gif(\?|$)|giphy|klipy|tenor/i.test(url) || el.closest('.stkMsg') ? 'gif' : 'image';
  return { url, kind, name: el.getAttribute('alt') || '' };
}
async function saveMedia(m) {
  const t = toast('💾 Saving…', 20000);
  try {
    const abs = new URL(m.url, location.href).href; let blob = null;
    try { const r = await fetch(abs, abs.startsWith(location.origin) ? {} : { mode: 'cors', credentials: 'omit' }); if (r.ok) blob = await r.blob(); } catch {}
    if (!blob || !/^(image|video)\//.test(blob.type)) {
      const r = await fetch('/api/save?url=' + encodeURIComponent(abs), { headers: { Authorization: 'Bearer ' + token } });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'Couldn’t download it');
      blob = await r.blob();
    }
    const ext = EXT[blob.type] || (blob.type.split('/')[1] || 'gif').replace(/[^a-z0-9]/g, '');
    let base = (m.name && m.name !== 'gif' ? m.name : decodeURIComponent(new URL(abs).pathname.split('/').pop() || '')).replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[^\w\- ]+/g, ' ').trim().slice(0, 60);
    if (!base || base.length < 3 || /^[a-f0-9]{16,}$/i.test(base)) base = 'huddle-' + (m.kind === 'video' ? 'clip' : m.kind) + '-' + new Date().toISOString().slice(0, 10);
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${base}.${ext}`; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    t?.remove?.(); toast(`💾 Saved ${a.download}`);
  } catch (e) { t?.remove?.(); toast('Couldn’t save that: ' + e.message, 4000); }
}
document.addEventListener('contextmenu', (e) => {
  if (!S || isPhone()) return; const m = mediaAt(e.target); if (!m) return;
  e.preventDefault(); e.stopPropagation(); $('.ctx')?.remove();
  const word = m.kind === 'video' ? 'video' : m.kind === 'gif' ? 'GIF' : 'image';
  const fav = m.kind !== 'video', saved = S.gifs.some((g) => g.url === m.url);
  const el = ctxMenu(e.clientX, e.clientY, `<button data-k="save">💾 Save ${word} to your computer</button>${fav ? `<button data-k="fav">${saved ? '★ Remove from favorites' : '☆ Add to GIF favorites'}</button>` : ''}<button data-k="copy">🔗 Copy link</button><button data-k="open">↗ Open in browser</button>`);
  el.onclick = (ev) => {
    const k = ev.target.closest('[data-k]')?.dataset.k; if (!k) return; el.remove();
    const abs = new URL(m.url, location.href).href;
    if (k === 'save') saveMedia(m);
    else if (k === 'fav') A.saveGif?.({ dataset: { url: m.url }, closest: () => null }, { stopPropagation() {} });
    else if (k === 'copy') navigator.clipboard.writeText(abs).then(() => toast('🔗 Link copied'), () => toast('Couldn’t copy'));
    else if (k === 'open') window.open(abs, '_blank', 'noopener');
  };
}, true);

// boot
if (token) start(); else showAuth();
})();
