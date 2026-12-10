import { GAMES } from '../public/games-logic.js';
// Huddle server for Cloudflare Workers.
// One Durable Object ("Hub") holds everything: SQLite storage for accounts, servers,
// channels, messages and files, plus hibernating WebSockets for realtime + voice signaling.
import { DurableObject } from 'cloudflare:workers';

const DEFAULT_DOWNLOAD = 'https://github.com/thefoxssss/huddle/releases/latest/download/Huddle-Setup.exe';

export default {
  async fetch(req, env) {
    const p = new URL(req.url).pathname;
    if (p === '/download') return Response.redirect(env.DOWNLOAD_URL || DEFAULT_DOWNLOAD, 302);
    if (p === '/download/zip') return Response.redirect('https://github.com/thefoxssss/huddle/releases/latest/download/Huddle-Windows.zip', 302);
    if (p === '/ws' || p.startsWith('/api/') || p.startsWith('/f/')) {
      return env.HUB.get(env.HUB.idFromName('main')).fetch(req);
    }
    return env.ASSETS.fetch(req);
  },
};

// ---------- helpers ----------
const MAX_FILE = 50 * 1024 * 1024;
const CHUNK = 1024 * 1024;
const COLORS = ['#5865f2', '#eb459e', '#3ddc97', '#fee75c', '#ff5468', '#faa61a', '#00b0f4', '#9b59b6', '#e67e22'];
const enc = new TextEncoder();
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const rid = (n = 16) => b64(crypto.getRandomValues(new Uint8Array(n)));
const inviteCode = () => rid(5).replace(/[-_]/g, 'x').slice(0, 7);
const clean = (s, max) => String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, max);
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' } });
const now = () => Date.now();

async function hashPw(pw, saltIn) {
  const salt = saltIn || crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 100000 }, key, 256);
  return `pbkdf2$100000$${b64(salt)}$${b64(bits)}`;
}
async function checkPw(pw, stored) {
  const [, , salt, hash] = String(stored).split('$');
  if (!salt) return false;
  const again = (await hashPw(pw, unb64(salt))).split('$')[3];
  return again.length === hash.length && again === hash;
}
const sha = async (x) => b64(await crypto.subtle.digest('SHA-256', enc.encode(x)));
const code6 = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, '0');
const EMAIL_RE = /^[^\s@<>"']{1,64}@[a-z0-9.-]{1,190}\.[a-z]{2,24}$/i;
const CODE_TTL = 15 * 60 * 1000;
// Server permissions (bit flags)
const P = { ADMIN: 1, SERVER: 2, CHANNELS: 4, MESSAGES: 8, KICK: 16, BAN: 32, TIMEOUT: 64, ROLES: 128, PIN: 256, EXPRESSIONS: 512 };
const ALL_PERMS = 1023;
const DEFAULT_EVERYONE = P.CHANNELS | P.PIN | P.EXPRESSIONS;
const likeEsc = (x) => x.replace(/[\\%_]/g, (c) => '\\' + c);
class UserError extends Error {}
const fail = (m) => { throw new UserError(m); };

export class Hub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.migrate();
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }
  all(q, ...b) { return this.sql.exec(q, ...b).toArray(); }
  one(q, ...b) { return this.all(q, ...b)[0] || null; }
  run(q, ...b) { this.sql.exec(q, ...b); }

  migrate() {
    const stmts = `
    CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT UNIQUE NOT NULL, display_name TEXT NOT NULL, pw TEXT NOT NULL, avatar TEXT, status TEXT DEFAULT '', color TEXT DEFAULT '#5865f2', created_at INTEGER);
    CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user_id INTEGER NOT NULL, created_at INTEGER);
    CREATE TABLE IF NOT EXISTS files (id TEXT PRIMARY KEY, owner_id INTEGER, name TEXT, mime TEXT, size INTEGER, chunks INTEGER, created_at INTEGER);
    CREATE TABLE IF NOT EXISTS file_chunks (file_id TEXT NOT NULL, idx INTEGER NOT NULL, data BLOB, PRIMARY KEY (file_id, idx));
    CREATE TABLE IF NOT EXISTS guilds (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, icon TEXT, owner_id INTEGER NOT NULL, invite_code TEXT UNIQUE NOT NULL, created_at INTEGER);
    CREATE TABLE IF NOT EXISTS members (guild_id INTEGER NOT NULL, user_id INTEGER NOT NULL, joined_at INTEGER, PRIMARY KEY (guild_id, user_id));
    CREATE TABLE IF NOT EXISTS channels (id INTEGER PRIMARY KEY AUTOINCREMENT, guild_id INTEGER, name TEXT NOT NULL, kind TEXT NOT NULL, topic TEXT DEFAULT '', position INTEGER DEFAULT 0, created_at INTEGER);
    CREATE TABLE IF NOT EXISTS dm_members (channel_id INTEGER NOT NULL, user_id INTEGER NOT NULL, PRIMARY KEY (channel_id, user_id));
    CREATE TABLE IF NOT EXISTS messages (id INTEGER PRIMARY KEY AUTOINCREMENT, channel_id INTEGER NOT NULL, author_id INTEGER, content TEXT NOT NULL DEFAULT '', reply_to INTEGER, attachments TEXT NOT NULL DEFAULT '[]', edited_at INTEGER, created_at INTEGER);
    CREATE INDEX IF NOT EXISTS messages_channel_idx ON messages(channel_id, id);
    CREATE TABLE IF NOT EXISTS reactions (message_id INTEGER NOT NULL, user_id INTEGER NOT NULL, emoji TEXT NOT NULL, PRIMARY KEY (message_id, user_id, emoji));
    CREATE TABLE IF NOT EXISTS saved_gifs (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, url TEXT NOT NULL, created_at INTEGER, UNIQUE (user_id, url));
    CREATE TABLE IF NOT EXISTS read_state (user_id INTEGER NOT NULL, channel_id INTEGER NOT NULL, last_read INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (user_id, channel_id))`;
    for (const s of stmts.split(';').map((x) => x.trim()).filter(Boolean)) this.run(s);
    const addCol = (t, c, def) => { if (!this.all(`PRAGMA table_info(${t})`).some((r) => r.name === c)) this.run(`ALTER TABLE ${t} ADD COLUMN ${c} ${def}`); };
    addCol('users', 'banner', 'TEXT'); addCol('users', 'bio', "TEXT DEFAULT ''"); addCol('users', 'theme', 'TEXT');
    addCol('users', 'decoration', 'TEXT'); addCol('users', 'settings', 'TEXT'); addCol('users', 'bg', 'TEXT'); addCol('users', 'email', 'TEXT'); addCol('users', 'email_verified', 'INTEGER DEFAULT 0');
    this.run('CREATE TABLE IF NOT EXISTS email_codes (user_id INTEGER NOT NULL, kind TEXT NOT NULL, email TEXT, code TEXT NOT NULL, expires INTEGER, tries INTEGER DEFAULT 0, sent_at INTEGER, PRIMARY KEY (user_id, kind))');
    addCol('channels', 'icon', 'TEXT'); addCol('channels', 'owner_id', 'INTEGER');
    this.run('CREATE TABLE IF NOT EXISTS emojis (id INTEGER PRIMARY KEY AUTOINCREMENT, guild_id INTEGER NOT NULL, name TEXT NOT NULL, url TEXT NOT NULL, created_by INTEGER, created_at INTEGER, UNIQUE (guild_id, name))');
    this.run('CREATE TABLE IF NOT EXISTS sounds (id INTEGER PRIMARY KEY AUTOINCREMENT, guild_id INTEGER NOT NULL, name TEXT NOT NULL, url TEXT NOT NULL, emoji TEXT, created_by INTEGER, created_at INTEGER)');
    addCol('messages', 'pinned_at', 'INTEGER'); addCol('messages', 'pinned_by', 'INTEGER'); addCol('messages', 'poll', 'TEXT'); addCol('messages', 'sticker', 'TEXT');
    addCol('members', 'timeout_until', 'INTEGER'); addCol('guilds', 'everyone_perms', `INTEGER DEFAULT ${DEFAULT_EVERYONE}`);
    this.run('CREATE INDEX IF NOT EXISTS messages_pinned_idx ON messages(channel_id, pinned_at)');
    this.run('CREATE TABLE IF NOT EXISTS poll_votes (message_id INTEGER NOT NULL, user_id INTEGER NOT NULL, opt INTEGER NOT NULL, PRIMARY KEY (message_id, user_id, opt))');
    this.run('CREATE TABLE IF NOT EXISTS stickers (id INTEGER PRIMARY KEY AUTOINCREMENT, guild_id INTEGER NOT NULL, name TEXT NOT NULL, url TEXT NOT NULL, created_by INTEGER, created_at INTEGER)');
    this.run('CREATE TABLE IF NOT EXISTS roles (id INTEGER PRIMARY KEY AUTOINCREMENT, guild_id INTEGER NOT NULL, name TEXT NOT NULL, color TEXT, perms INTEGER NOT NULL DEFAULT 0, position INTEGER NOT NULL DEFAULT 1, created_at INTEGER)');
    this.run('CREATE TABLE IF NOT EXISTS member_roles (guild_id INTEGER NOT NULL, user_id INTEGER NOT NULL, role_id INTEGER NOT NULL, PRIMARY KEY (guild_id, user_id, role_id))');
    this.run('CREATE TABLE IF NOT EXISTS bans (guild_id INTEGER NOT NULL, user_id INTEGER NOT NULL, by_id INTEGER, reason TEXT, at INTEGER, PRIMARY KEY (guild_id, user_id))');
    this.run('CREATE TABLE IF NOT EXISTS unfurls (url TEXT PRIMARY KEY, data TEXT, at INTEGER)');
    this.run('CREATE TABLE IF NOT EXISTS watch (channel_id INTEGER PRIMARY KEY, data TEXT NOT NULL)');
    addCol('messages', 'clipgroup', 'TEXT');
    this.run('CREATE TABLE IF NOT EXISTS games (channel_id INTEGER PRIMARY KEY, data TEXT NOT NULL)');
    this.run('CREATE TABLE IF NOT EXISTS group_clips (id TEXT PRIMARY KEY, message_id INTEGER, channel_id INTEGER, voice_id INTEGER, by_id INTEGER, at INTEGER)');
  }

  // ---------- data shaping ----------
  pub(u) {
    if (!u) return u;
    let theme = null; try { theme = u.theme ? JSON.parse(u.theme) : null; } catch {}
    return { id: u.id, username: u.username, displayName: u.display_name, avatar: u.avatar, status: u.status, color: u.color, banner: u.banner || null, bg: u.bg || null, bio: u.bio || '', theme, decoration: u.decoration || null };
  }
  userById(id) { return this.one('SELECT * FROM users WHERE id=?', id); }
  userFromToken(token) { return token ? this.one('SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token=?', token) : null; }
  chanOut(c) { return { id: c.id, guildId: c.guild_id, name: c.name, kind: c.kind, topic: c.topic, position: c.position, icon: c.icon || null, ownerId: c.owner_id || null }; }
  guildOut(g) {
    return {
      id: g.id, name: g.name, icon: g.icon, ownerId: g.owner_id, inviteCode: g.invite_code,
      channels: this.all('SELECT * FROM channels WHERE guild_id=? ORDER BY position, id', g.id).map((c) => this.chanOut(c)),
      members: this.all('SELECT user_id FROM members WHERE guild_id=? ORDER BY joined_at', g.id).map((m) => m.user_id),
      emojis: this.all('SELECT id, name, url, created_by AS createdBy FROM emojis WHERE guild_id=? ORDER BY name', g.id),
      sounds: this.all('SELECT id, name, url, emoji, created_by AS createdBy FROM sounds WHERE guild_id=? ORDER BY id', g.id),
      stickers: this.all('SELECT id, name, url, created_by AS createdBy FROM stickers WHERE guild_id=? ORDER BY id', g.id),
      roles: this.all('SELECT id, name, color, perms, position FROM roles WHERE guild_id=? ORDER BY position DESC, id', g.id),
      memberRoles: this.all('SELECT user_id, role_id FROM member_roles WHERE guild_id=?', g.id).reduce((o, r) => ((o[r.user_id] ||= []).push(r.role_id), o), {}),
      timeouts: Object.fromEntries(this.all('SELECT user_id, timeout_until FROM members WHERE guild_id=? AND timeout_until>?', g.id, now()).map((r) => [r.user_id, r.timeout_until])),
      everyonePerms: g.everyone_perms ?? DEFAULT_EVERYONE,
    };
  }
  dmOut(c) {
    const last = this.one('SELECT max(id) AS m FROM messages WHERE channel_id=?', c.id);
    return { ...this.chanOut(c), members: this.all('SELECT user_id FROM dm_members WHERE channel_id=?', c.id).map((m) => m.user_id), lastMessageId: last?.m || 0 };
  }
  messagesOut(rows) {
    if (!rows.length) return [];
    const ids = rows.map((r) => r.id);
    const ph = ids.map(() => '?').join(',');
    const reacts = this.all(`SELECT message_id, user_id, emoji FROM reactions WHERE message_id IN (${ph})`, ...ids);
    const replyIds = rows.map((r) => r.reply_to).filter(Boolean);
    const replies = replyIds.length ? this.all(`SELECT id, author_id, content, attachments FROM messages WHERE id IN (${replyIds.map(() => '?').join(',')})`, ...replyIds) : [];
    const rmap = Object.fromEntries(replies.map((r) => [r.id, { id: r.id, authorId: r.author_id, content: r.content.slice(0, 200), hasAttachment: JSON.parse(r.attachments || '[]').length > 0 }]));
    const pollIds = rows.filter((r) => r.poll).map((r) => r.id);
    const votes = pollIds.length ? this.all(`SELECT message_id, user_id, opt FROM poll_votes WHERE message_id IN (${pollIds.map(() => '?').join(',')})`, ...pollIds) : [];
    const pj = (x) => { try { return x ? JSON.parse(x) : null; } catch { return null; } };
    return rows.map((r) => {
      const reactions = {};
      for (const x of reacts) if (x.message_id === r.id) (reactions[x.emoji] ||= []).push(x.user_id);
      return {
        id: r.id, channelId: r.channel_id, authorId: r.author_id, content: r.content,
        replyTo: r.reply_to ? rmap[r.reply_to] || { id: r.reply_to, deleted: true } : null,
        attachments: JSON.parse(r.attachments || '[]'), reactions, editedAt: r.edited_at, createdAt: r.created_at,
        pinned: r.pinned_at ? { at: r.pinned_at, by: r.pinned_by } : null,
        sticker: pj(r.sticker), clipgroup: pj(r.clipgroup),
        poll: r.poll ? (() => { const pl = pj(r.poll); if (!pl) return null; const v = {}; for (const x of votes) if (x.message_id === r.id) (v[x.opt] ||= []).push(x.user_id); return { ...pl, votes: v, closed: !!(pl.ends && pl.ends < now()) }; })() : null,
      };
    });
  }
  msgOut(id) { const r = this.one('SELECT * FROM messages WHERE id=?', id); return r ? this.messagesOut([r])[0] : null; }
  knownUserIds(meId) {
    return this.all(`SELECT ? AS id UNION SELECT m2.user_id FROM members m1 JOIN members m2 ON m1.guild_id=m2.guild_id WHERE m1.user_id=?
      UNION SELECT d2.user_id FROM dm_members d1 JOIN dm_members d2 ON d1.channel_id=d2.channel_id WHERE d1.user_id=?`, meId, meId, meId).map((r) => r.id);
  }
  channelAccess(uid, chId) {
    const c = this.one('SELECT * FROM channels WHERE id=?', chId);
    if (!c) return null;
    const ok = c.guild_id ? this.one('SELECT 1 AS x FROM members WHERE guild_id=? AND user_id=?', c.guild_id, uid) : this.one('SELECT 1 AS x FROM dm_members WHERE channel_id=? AND user_id=?', c.id, uid);
    return ok ? c : null;
  }
  channelUsers(c) { return c.guild_id ? this.guildUsers(c.guild_id) : this.all('SELECT user_id FROM dm_members WHERE channel_id=?', c.id).map((r) => r.user_id); }
  guildUsers(gid) { return this.all('SELECT user_id FROM members WHERE guild_id=?', gid).map((r) => r.user_id); }
  gifsOf(uid) { return this.all('SELECT id, url FROM saved_gifs WHERE user_id=? ORDER BY id DESC', uid); }

  // ---------- sockets ----------
  socks() { return this.ctx.getWebSockets().map((ws) => ({ ws, a: ws.deserializeAttachment() || {} })).filter((s) => !s.a.gone); }
  online(uid) { return this.socks().some((s) => s.a.uid === uid); }
  send(ws, ev, data) { try { ws.send(JSON.stringify({ t: 'ev', ev, data })); } catch {} }
  toUsers(uids, ev, data, exceptWs) { const set = new Set(uids); for (const s of this.socks()) if (set.has(s.a.uid) && s.ws !== exceptWs) this.send(s.ws, ev, data); }
  toChannel(c, ev, data, exceptWs) { this.toUsers(this.channelUsers(c), ev, data, exceptWs); }
  toGuild(gid, ev, data) { this.toUsers(this.guildUsers(gid), ev, data); }
  broadcastGuild(gid) { const g = this.one('SELECT * FROM guilds WHERE id=?', gid); if (g) this.toGuild(gid, 'guild:update', this.guildOut(g)); }
  activityOf(uid) { let best = null; for (const s of this.socks()) if (s.a.uid === uid && s.a.activity && (!best || s.a.activity.since > best.since)) best = s.a.activity; return best; }
  userOut(u) { return u ? { ...this.pub(u), online: this.online(u.id), activity: this.activityOf(u.id) } : u; }
  broadcastUser(uid) { const u = this.userById(uid); if (u) this.toUsers(this.knownUserIds(uid), 'user:update', this.userOut(u)); }
  voiceList(gid) {
    const out = {};
    for (const { a } of this.socks()) if (a.voice && a.voice.guildId === gid) (out[a.voice.channelId] ||= []).push({ socketId: a.sid, userId: a.uid, ...this.vstate(a.voice) });
    return out;
  }
  vstate(v) { return { muted: !!v.muted, deafened: !!v.deafened, video: !!v.video, screen: !!v.screen, camStream: v.camStream || null, screenStream: v.screenStream || null }; }
  pushVoice(gid) { if (gid) this.toGuild(gid, 'voice:update', { guildId: gid, channels: this.voiceList(gid) }); }
  callUpdate(chId) {
    const c = this.one('SELECT * FROM channels WHERE id=?', chId); if (!c || c.guild_id) return;
    const participants = this.socks().filter((s) => s.a.voice?.channelId === chId).map((s) => s.a.uid);
    this.toChannel(c, 'call:update', { channelId: chId, participants });
  }
  leaveVoice(ws) {
    const a = ws.deserializeAttachment() || {};
    if (!a.voice) return;
    const v = a.voice; a.voice = null; ws.serializeAttachment(a);
    if (!this.socks().some((s) => s.ws !== ws && s.a.voice?.channelId === v.channelId)) { this.run('DELETE FROM watch WHERE channel_id=?', v.channelId); this.run('DELETE FROM games WHERE channel_id=?', v.channelId); }
    for (const s of this.socks()) if (s.ws !== ws && s.a.voice?.channelId === v.channelId) this.send(s.ws, 'voice:peer-left', { socketId: a.sid, vkey: v.vkey || null, dropped: !!a.dropping });
    if (v.guildId) this.pushVoice(v.guildId); else this.callUpdate(v.channelId);
  }

  // ---------- HTTP ----------
  async fetch(req) {
    const url = new URL(req.url);
    const p = url.pathname;
    try {
      if (p === '/ws') return this.openSocket(url.searchParams.get('token'));
      if (p === '/api/gifs/categories') return this.gifCategories(req);
      // KLIPY's terms require requests to come straight from each user's app, so signed-in users get the client key
      if (p === '/api/gifs/key') { if (!this.authed(req)) return json({ error: 'Not signed in' }, 401); return json(this.env.KLIPY_KEY ? { provider: 'KLIPY', key: this.env.KLIPY_KEY } : { provider: this.env.GIPHY_KEY ? 'GIPHY' : null }); }
      if (p === '/api/config') return json({ gifSearch: !!(this.env.KLIPY_KEY || this.env.GIPHY_KEY), gifProvider: this.env.KLIPY_KEY ? 'KLIPY' : this.env.GIPHY_KEY ? 'GIPHY' : null, signupCode: !!this.env.SIGNUP_CODE, email: this.mailReady(), maxFileMb: MAX_FILE / 1048576, iceServers: this.iceServers(), downloadReady: true });
      if (p === '/api/register' && req.method === 'POST') return json(await this.register(await req.json()));
      if (p === '/api/login' && req.method === 'POST') return json(await this.login(await req.json()));
      if (p === '/api/reset/start' && req.method === 'POST') return json(await this.resetStart(await req.json()));
      if (p === '/api/reset/finish' && req.method === 'POST') return json(await this.resetFinish(await req.json()));
      if (p === '/api/_mail' && this.env.MAIL_DEBUG === '1') return json(this.lastMail || null);
      if (p === '/api/upload' && req.method === 'POST') return this.upload(req);
      if (p === '/api/gifs/search') return this.gifSearch(req, url);
      // "Save GIF": fetch a GIF/image/video for a signed-in user so the browser can save it (many GIF hosts block direct downloads)
      if (p === '/api/save') {
        if (!this.authed(req)) return json({ error: 'Not signed in' }, 401);
        let u; try { u = new URL(url.searchParams.get('url') || ''); } catch { return json({ error: 'Bad link' }, 400); }
        if (!/^https?:$/.test(u.protocol)) return json({ error: 'Bad link' }, 400);
        const r = await fetch(u.toString(), { headers: { 'User-Agent': 'Mozilla/5.0 (Huddle)', Accept: 'image/*,video/*' }, redirect: 'follow' }).catch(() => null);
        if (!r || !r.ok) return json({ error: 'Could not get that file' }, 502);
        const type = (r.headers.get('content-type') || '').split(';')[0].trim();
        if (!/^(image|video)\//.test(type) || type === 'image/svg+xml') return json({ error: 'Not an image or video' }, 415);
        if (+(r.headers.get('content-length') || 0) > 40 * 1024 * 1024) return json({ error: 'Too big' }, 413);
        return new Response(r.body, { headers: { 'Content-Type': type, 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff' } });
      }
      if (p === '/api/unfurl') { if (!this.authed(req)) return json({ error: 'Not signed in' }, 401); return json(await this.unfurl(url.searchParams.get('url') || '')); }
      if (p === '/api/ice') {
        if (!this.userFromToken((req.headers.get('Authorization') || '').replace(/^Bearer /, ''))) return json({ error: 'Not signed in' }, 401);
        return json({ iceServers: await this.freshIce() });
      }
      const fm = p.match(/^\/f\/([A-Za-z0-9_-]+)/);
      if (fm) return this.serveFile(fm[1]);
      return new Response('Not found', { status: 404 });
    } catch (e) {
      if (e instanceof UserError) return json({ error: e.message }, 400);
      console.error(e); return json({ error: 'Server error' }, 500);
    }
  }
  iceServers() {
    const list = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
    if (this.env.TURN_URL) list.push({ urls: this.env.TURN_URL.split(','), username: this.env.TURN_USER || '', credential: this.env.TURN_PASS || '' });
    return list;
  }
  // Voice/video relay: short-lived Cloudflare TURN credentials (keeps the API token server-side)
  async freshIce() {
    const base = this.iceServers();
    const keyId = this.env.TURN_KEY_ID, tok = this.env.TURN_KEY_API_TOKEN;
    if (!keyId || !tok) return base;
    if (this.turnCache && this.turnCache.exp > now()) return [...base, ...this.turnCache.list];
    try {
      const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${keyId}/credentials/generate-ice-servers`, {
        method: 'POST', headers: { Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ ttl: 86400 }),
      });
      if (!r.ok) throw new Error('TURN ' + r.status);
      const j = await r.json();
      const list = (Array.isArray(j.iceServers) ? j.iceServers : [j.iceServers]).filter(Boolean).map((s) => ({
        ...s, urls: (Array.isArray(s.urls) ? s.urls : [s.urls]).filter((u) => !/:53(\?|$)/.test(u)),
      })).filter((s) => s.urls.length && s.username);
      this.turnCache = { list, exp: now() + 12 * 3600 * 1000 };
      return [...base, ...list];
    } catch (e) { console.error('TURN credentials failed', e); return base; }
  }
  async register(b) {
    const username = clean(b.username, 32).trim().toLowerCase();
    const password = String(b.password || '');
    if (this.env.SIGNUP_CODE && b.signupCode !== this.env.SIGNUP_CODE) fail('Wrong sign-up code');
    if (!/^[a-z0-9_.]{2,32}$/.test(username)) fail('Username: 2-32 letters, numbers, _ or .');
    if (password.length < 6) fail('Password must be at least 6 characters');
    if (this.one('SELECT 1 AS x FROM users WHERE username=?', username)) fail('That username is taken');
    const pw = await hashPw(password);
    if (this.one('SELECT 1 AS x FROM users WHERE username=?', username)) fail('That username is taken');
    const u = this.one('INSERT INTO users(username, display_name, pw, color, created_at) VALUES(?,?,?,?,?) RETURNING *',
      username, clean(b.displayName, 32).trim() || username, pw, COLORS[Math.floor(Math.random() * COLORS.length)], now());
    const token = rid(24);
    this.run('INSERT INTO sessions(token,user_id,created_at) VALUES(?,?,?)', token, u.id, now());
    return { token, user: this.pub(u) };
  }
  async login(b) {
    const u = this.one('SELECT * FROM users WHERE username=?', clean(b.username, 32).trim().toLowerCase());
    if (!u || !(await checkPw(String(b.password || ''), u.pw))) fail('Wrong username or password');
    const token = rid(24);
    this.run('INSERT INTO sessions(token,user_id,created_at) VALUES(?,?,?)', token, u.id, now());
    return { token, user: this.pub(u) };
  }
  // ---------- optional email (verification + password reset) ----------
  mailReady() { return this.env.MAIL_DEBUG === '1' || !!(this.env.BREVO_KEY && this.env.MAIL_FROM); }
  async mail(to, subject, code, why, title = subject) {
    const text = `Your Huddle code is ${code}\n\n${why.replace(/<[^>]+>/g, "")}\nIt expires in 15 minutes. If you didn't ask for this, you can ignore this email.`;
    if (!this.mailReady()) fail("Email isn't set up on this server yet");
    this.mailTimes = (this.mailTimes || []).filter((t) => t > now() - 86400000);
    if (this.mailTimes.length >= 250) fail('Too many emails sent today, try again tomorrow');
    const digits = code.split('').map((d) => `<td style="width:44px;height:56px;background:#0b0d12;border:1px solid #2a2f3d;border-radius:10px;font:700 30px/56px 'SF Mono',Menlo,Consolas,monospace;color:#ffffff;text-align:center">${d}</td><td style="width:8px"></td>`).join('');
    const html = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark light"><meta name="supported-color-schemes" content="dark light"></head>
<body style="margin:0;padding:0;background:#0d0f14">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">Your Huddle code is ${code}. It expires in 15 minutes.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0d0f14;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:460px;background:#151821;border:1px solid #262b38;border-radius:20px;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
<tr><td style="height:6px;background:linear-gradient(90deg,#3ddc97,#00b0f4,#9b59b6);background-color:#3ddc97"></td></tr>
<tr><td style="padding:28px 32px 0">
  <table role="presentation" cellpadding="0" cellspacing="0"><tr>
    <td style="width:40px;height:40px;background:#3ddc97;border-radius:12px;text-align:center;vertical-align:middle;font:900 22px/40px Arial,sans-serif;color:#062014">💬</td>
    <td style="padding-left:12px;font-size:22px;font-weight:800;color:#ffffff;letter-spacing:-.3px">Huddle</td>
  </tr></table>
</td></tr>
<tr><td style="padding:24px 32px 6px;font-size:20px;font-weight:800;color:#ffffff">${title}</td></tr>
<tr><td style="padding:0 32px 22px;font-size:15px;line-height:1.55;color:#a9afc0">${why}</td></tr>
<tr><td align="center" style="padding:0 24px 10px"><table role="presentation" cellpadding="0" cellspacing="0"><tr>${digits}</tr></table></td></tr>
<tr><td align="center" style="padding:6px 32px 26px;font-size:13px;color:#6f768a">Expires in <b style="color:#a9afc0">15 minutes</b> · only works once</td></tr>
<tr><td style="padding:18px 32px 26px;border-top:1px solid #262b38;font-size:12.5px;line-height:1.55;color:#6f768a">Didn’t ask for this? You can safely ignore this email. Nobody can get into your account without this code.<br><br>Sent by your friends’ Huddle server · never share this code with anyone.</td></tr>
</table>
</td></tr></table></body></html>`;
    if (this.env.MAIL_DEBUG === '1') { this.lastMail = { to, code, html }; console.log('[mail]', to, code); return; }
    const r = await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: { 'api-key': this.env.BREVO_KEY, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ sender: { name: 'Huddle', email: this.env.MAIL_FROM }, to: [{ email: to }], subject: `${code} is your Huddle code`, textContent: text, htmlContent: html, tags: ['huddle-code'] }) });
    if (!r.ok) { console.error('mail failed', r.status, await r.text()); fail("Couldn't send the email right now, try again in a bit"); }
    this.mailTimes.push(now());
  }
  async sendCode(uid, kind, email, subject, why) {
    const old = this.one('SELECT sent_at FROM email_codes WHERE user_id=? AND kind=?', uid, kind);
    if (old && old.sent_at > now() - 60000) fail('Wait a minute before asking for another code');
    const code = code6();
    await this.mail(email, subject, code, why);
    this.run('INSERT INTO email_codes(user_id,kind,email,code,expires,tries,sent_at) VALUES(?,?,?,?,?,0,?) ON CONFLICT(user_id,kind) DO UPDATE SET email=excluded.email, code=excluded.code, expires=excluded.expires, tries=0, sent_at=excluded.sent_at',
      uid, kind, email, await sha(code), now() + CODE_TTL, now());
  }
  async useCode(uid, kind, code) {
    const row = this.one('SELECT * FROM email_codes WHERE user_id=? AND kind=?', uid, kind);
    if (!row || row.expires < now() || row.tries >= 5) { if (row) this.run('DELETE FROM email_codes WHERE user_id=? AND kind=?', uid, kind); fail('That code expired. Ask for a new one.'); }
    if ((await sha(String(code || '').replace(/\D/g, ''))) !== row.code) { this.run('UPDATE email_codes SET tries=tries+1 WHERE user_id=? AND kind=?', uid, kind); fail(`Wrong code (${4 - row.tries} tries left)`); }
    this.run('DELETE FROM email_codes WHERE user_id=? AND kind=?', uid, kind);
    return row;
  }
  findForReset(who) {
    const w = clean(who, 200).trim().toLowerCase();
    return w.includes('@') ? this.one('SELECT * FROM users WHERE email=? AND email_verified=1', w) : this.one('SELECT * FROM users WHERE username=?', w);
  }
  async resetStart(b) {
    if (!this.mailReady()) fail("Password reset by email isn't set up on this server yet");
    const u = this.findForReset(b.who);
    if (u && u.email && u.email_verified) {
      try { await this.sendCode(u.id, 'reset', u.email, 'Reset your password', `Someone (hopefully you) asked to reset the password for <b style="color:#ffffff">@${u.username}</b>. Enter this code in Huddle to pick a new one.`); }
      catch (e) { if (!/Wait a minute/.test(e.message)) throw e; }
    }
    return { ok: true };
  }
  async resetFinish(b) {
    const u = this.findForReset(b.who);
    if (!u || !u.email_verified) fail('That code expired. Ask for a new one.');
    if (String(b.password || '').length < 6) fail('Password must be at least 6 characters');
    await this.useCode(u.id, 'reset', b.code);
    this.run('UPDATE users SET pw=? WHERE id=?', await hashPw(String(b.password)), u.id);
    this.run('DELETE FROM sessions WHERE user_id=?', u.id);
    for (const s of this.socks()) if (s.a.uid === u.id) try { s.ws.close(4001, 'Password changed'); } catch {}
    const token = rid(24);
    this.run('INSERT INTO sessions(token,user_id,created_at) VALUES(?,?,?)', token, u.id, now());
    return { token, user: this.pub(u) };
  }
  account(uid) { const u = this.userById(uid); return { email: u.email_verified ? u.email : null, emailReady: this.mailReady() }; }
  // ---------- link previews ----------
  async unfurl(raw) {
    let u; try { u = new URL(raw); } catch { return { error: 'bad url' }; }
    if (!/^https?:$/.test(u.protocol) || /^(localhost|\d+\.\d+\.\d+\.\d+|\[.*\])$/i.test(u.hostname) || !u.hostname.includes('.') || /\.(local|internal|lan)$/i.test(u.hostname)) return { error: 'not allowed' };
    const key = u.href.slice(0, 600);
    const hit = this.one('SELECT data, at FROM unfurls WHERE url=?', key);
    if (hit && hit.at > now() - 12 * 3600000) return JSON.parse(hit.data);
    let out = { url: key };
    try { out = { url: key, ...(await this.unfurlFetch(u)) }; } catch (e) { out = { url: key, error: 'fetch failed' }; }
    this.run('INSERT OR REPLACE INTO unfurls(url,data,at) VALUES(?,?,?)', key, JSON.stringify(out), now());
    if (Math.random() < 0.02) this.run('DELETE FROM unfurls WHERE at<?', now() - 3 * 86400000);
    return out;
  }
  async unfurlFetch(u) {
    const h = u.hostname.replace(/^(www|m|mobile)\./, '');
    const getJson = async (x) => { const r = await fetch(x, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; HuddleBot/1.0; +https://huddle.app)' }, signal: AbortSignal.timeout(6000) }); if (!r.ok) throw new Error(r.status); return r.json(); };
    const yt = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/.exec(u.href);
    if (yt) { const j = await getJson('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + yt[1])); return { type: 'youtube', id: yt[1], site: 'YouTube', title: j.title, author: j.author_name, image: `https://i.ytimg.com/vi/${yt[1]}/hqdefault.jpg`, color: '#ff0033' }; }
    if (h.endsWith('tiktok.com')) { const j = await getJson('https://www.tiktok.com/oembed?url=' + encodeURIComponent(u.href)); return { type: 'tiktok', site: 'TikTok', title: j.title, author: j.author_name, image: j.thumbnail_url, color: '#25f4ee' }; }
    const tw = /^(?:twitter\.com|x\.com|fxtwitter\.com|vxtwitter\.com)$/.test(h) && /\/([^/]+)\/status\/(\d+)/.exec(u.pathname);
    if (tw) { const j = await getJson(`https://api.fxtwitter.com/${tw[1]}/status/${tw[2]}`); const t = j.tweet || {}; const m = t.media?.photos?.[0]?.url || t.media?.videos?.[0]?.thumbnail_url || t.media?.mosaic?.formats?.jpeg; return { type: 'tweet', site: 'X', title: `${t.author?.name || ''} (@${t.author?.screen_name || tw[1]})`, desc: (t.text || '').slice(0, 400), image: m || t.author?.avatar_url, big: !!m, color: '#1d9bf0' }; }
    const r = await fetch(u.href, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; HuddleBot/1.0; Discordbot/2.0)', Accept: 'text/html' }, redirect: 'follow', signal: AbortSignal.timeout(6000) });
    const ct = r.headers.get('content-type') || '';
    if (ct.startsWith('image/')) return { type: 'image', image: u.href };
    if (!ct.includes('html')) return { error: 'not html' };
    const reader = r.body.getReader(); let html = '', n = 0; const dec = new TextDecoder();
    while (n < 400000) { const { done, value } = await reader.read(); if (done) break; n += value.length; html += dec.decode(value, { stream: true }); if (/<\/head>/i.test(html)) break; }
    try { reader.cancel(); } catch {}
    const meta = (k) => { const m = new RegExp(`<meta[^>]+(?:property|name)=["']${k}["'][^>]*>`, 'i').exec(html); if (!m) return null; const c = /content=["']([^"']*)["']/i.exec(m[0]); return c ? c[1] : null; };
    const ent = (x) => x && x.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (_, c) => String.fromCharCode(c)).trim();
    let img = meta('og:image') || meta('twitter:image') || meta('twitter:image:src');
    if (img) { try { img = new URL(ent(img), r.url || u.href).href; } catch { img = null; } }
    const title = ent(meta('og:title') || meta('twitter:title') || (/<title[^>]*>([^<]{1,300})/i.exec(html) || [])[1]);
    if (!title && !img) return { error: 'no preview' };
    return { type: 'link', site: ent(meta('og:site_name')) || h, title: title?.slice(0, 200), desc: ent(meta('og:description') || meta('description') || meta('twitter:description'))?.slice(0, 350), image: img && /^https:/.test(img) ? img : null,
      big: meta('twitter:card') === 'summary_large_image', color: /^#[0-9a-f]{3,6}$/i.test(meta('theme-color') || '') ? meta('theme-color') : null };
  }
  async upload(req) {
    const u = this.userFromToken((req.headers.get('Authorization') || '').replace(/^Bearer /, ''));
    if (!u) return json({ error: 'Not signed in' }, 401);
    if (Number(req.headers.get('Content-Length') || 0) > MAX_FILE + 100000) return json({ error: `File too big (max ${MAX_FILE / 1048576} MB)` }, 413);
    const form = await req.formData();
    const f = form.get('file');
    if (!f || typeof f === 'string') return json({ error: 'No file' }, 400);
    if (f.size > MAX_FILE) return json({ error: `File too big (max ${MAX_FILE / 1048576} MB)` }, 413);
    const buf = new Uint8Array(await f.arrayBuffer());
    const id = rid(12);
    const name = clean(f.name, 120).replace(/[\/\\]/g, '_') || 'file';
    const mime = clean(f.type, 100) || 'application/octet-stream';
    const chunks = Math.max(1, Math.ceil(buf.length / CHUNK));
    this.ctx.storage.transactionSync(() => {
      for (let i = 0; i < chunks; i++) this.run('INSERT INTO file_chunks(file_id, idx, data) VALUES(?,?,?)', id, i, buf.slice(i * CHUNK, (i + 1) * CHUNK).buffer);
      this.run('INSERT INTO files(id, owner_id, name, mime, size, chunks, created_at) VALUES(?,?,?,?,?,?,?)', id, u.id, name, mime, buf.length, chunks, now());
    });
    return json({ id, name, mime, size: buf.length, url: `/f/${id}/${encodeURIComponent(name)}` });
  }
  serveFile(id) {
    const f = this.one('SELECT * FROM files WHERE id=?', id);
    if (!f) return new Response('Not found', { status: 404 });
    const inline = /^(image|video|audio)\//.test(f.mime) && f.mime !== 'image/svg+xml';
    let i = 0;
    const sql = this.sql;
    const body = new ReadableStream({
      pull(ctl) {
        if (i >= f.chunks) return ctl.close();
        const row = sql.exec('SELECT data FROM file_chunks WHERE file_id=? AND idx=?', id, i++).toArray()[0];
        if (!row) return ctl.close();
        ctl.enqueue(new Uint8Array(row.data));
      },
    });
    return new Response(body, { headers: {
      'Content-Type': inline ? f.mime : 'application/octet-stream', 'Content-Length': String(f.size),
      'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(f.name)}`,
      'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff',
    } });
  }
  // ---------- GIF search (KLIPY preferred, GIPHY fallback; Tenor's API was shut down in 2026) ----------
  authed(req) { return this.userFromToken((req.headers.get('Authorization') || '').replace(/^Bearer /, '')); }
  async gifQuery(q, page, uid, perPage = 30) {
    const key = `${q}|${page}|${perPage}`;
    this.gifCache ||= new Map();
    const hit = this.gifCache.get(key);
    if (hit && hit.exp > now()) return hit.v;
    let out = { results: [], next: false };
    // KLIPY is queried directly from each user's app (see /api/gifs/key); the server only proxies GIPHY
    if (this.env.GIPHY_KEY) {
      const qs = new URLSearchParams({ api_key: this.env.GIPHY_KEY, limit: String(perPage), offset: String((page - 1) * perPage), rating: 'pg-13', bundle: 'messaging_non_clips' });
      if (q) qs.set('q', q);
      const r = await fetch(`https://api.giphy.com/v1/gifs/${q ? 'search' : 'trending'}?${qs}`);
      if (!r.ok) throw new Error('GIPHY ' + r.status);
      const j = await r.json();
      out = { results: (j.data || []).map((g) => ({ url: g.images?.original?.url, preview: g.images?.fixed_width?.webp || g.images?.fixed_width?.url, w: +g.images?.fixed_width?.width || 200, h: +g.images?.fixed_width?.height || 150, title: g.title || '' })).filter((g) => g.url), next: (j.pagination?.offset || 0) + (j.pagination?.count || 0) < (j.pagination?.total_count || 0) };
    }
    this.gifCache.set(key, { v: out, exp: now() + (q ? 30 : 10) * 60 * 1000 });
    if (this.gifCache.size > 400) this.gifCache.delete(this.gifCache.keys().next().value);
    return out;
  }
  // KLIPY items: { file: { hd|md|sm|xs: { gif|webp|mp4: { url, width, height } } } } — parse defensively
  klipyItem(it) {
    const f = it?.file || it?.files || it?.media || {};
    const pick = (sizes, fmts) => { for (const sz of sizes) for (const fm of fmts) { const v = f?.[sz]?.[fm] || (sz === '' ? f?.[fm] : null); if (v?.url) return v; } return null; };
    const full = pick(['md', 'hd', 'sm', ''], ['gif']) || pick(['md', 'hd', ''], ['webp']);
    const prev = pick(['sm', 'xs', 'md', ''], ['webp', 'gif']) || full;
    if (!full?.url || !/^https:\/\//.test(full.url)) return null;
    return { url: full.url, preview: prev?.url || full.url, w: +(prev?.width || full.width) || 200, h: +(prev?.height || full.height) || 150, title: it.title || '' };
  }
  async gifSearch(req, url) {
    const u = this.authed(req); if (!u) return json({ error: 'Not signed in' }, 401);
    if (!this.env.GIPHY_KEY) return json({ results: [], next: false, off: true });
    try {
      const q = clean(url.searchParams.get('q'), 80).trim();
      const page = Math.max(1, Math.min(50, Number(url.searchParams.get('page')) || 1));
      return json(await this.gifQuery(q, page, u.id));
    } catch (e) { console.error('gif search', e); return json({ results: [], next: false, error: 'GIF search is having a moment — try again' }); }
  }
  async gifCategories(req) {
    const u = this.authed(req); if (!u) return json({ error: 'Not signed in' }, 401);
    if (!this.env.GIPHY_KEY) return json({ categories: [] });
    if (this.gifCats && this.gifCats.exp > now()) return json({ categories: this.gifCats.v });
    const terms = ['happy', 'laugh', 'love', 'hype', 'sad', 'angry', 'dance', 'yes', 'no', 'wow', 'bruh', 'facepalm', 'gg', 'good night', 'thank you', 'confused', 'scared', 'shrug', 'clapping', 'cringe'];
    const cats = await Promise.all(terms.map(async (t) => { try { const r = await this.gifQuery(t, 1, u.id, 3); return { term: t, preview: r.results[0]?.preview || null }; } catch { return { term: t, preview: null }; } }));
    this.gifCats = { v: cats, exp: now() + 6 * 3600 * 1000 };
    return json({ categories: cats });
  }

  // ---------- WebSocket lifecycle ----------
  openSocket(token) {
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    const u = this.userFromToken(token);
    this.ctx.acceptWebSocket(server);
    if (!u) { server.close(4001, 'unauthorized'); return new Response(null, { status: 101, webSocket: client }); }
    const wasOnline = this.online(u.id);
    const sid = rid(9);
    server.serializeAttachment({ uid: u.id, sid, voice: null });
    server.send(JSON.stringify({ t: 'hello', sid }));
    if (!wasOnline) this.broadcastUser(u.id);
    return new Response(null, { status: 101, webSocket: client });
  }
  async webSocketMessage(ws, raw) {
    let m; try { m = JSON.parse(raw); } catch { return; }
    const a = ws.deserializeAttachment(); if (!a?.uid) return;
    try {
      const r = await this.handle(ws, a, m.ev, m.data || {});
      if (m.t === 'req') ws.send(JSON.stringify({ t: 'res', id: m.id, data: r ?? { ok: true } }));
    } catch (e) {
      if (!(e instanceof UserError)) console.error(m.ev, e);
      if (m.t === 'req') ws.send(JSON.stringify({ t: 'res', id: m.id, data: { error: e instanceof UserError ? e.message : 'Something went wrong' } }));
    }
  }
  async webSocketClose(ws, code) { this.gone(ws); try { ws.close(code === 1005 ? 1000 : code, 'bye'); } catch {} }
  async webSocketError(ws) { this.gone(ws); }
  gone(ws) {
    const a = ws.deserializeAttachment(); if (!a?.uid || a.gone) return;
    if (a.voice) { a.dropping = true; ws.serializeAttachment(a); }
    this.leaveVoice(ws);
    a.gone = true; a.voice = null; ws.serializeAttachment(a);
    if (!this.socks().some((s) => s.ws !== ws && s.a.uid === a.uid && !s.a.gone)) {
      const u = this.userById(a.uid);
      if (u) this.toUsers(this.knownUserIds(a.uid), 'user:update', { ...this.pub(u), online: false }, ws);
    }
  }

  // ---------- realtime handlers ----------
  async handle(ws, a, ev, d) {
    const me = a.uid;
    switch (ev) {
      case 'init': {
        const guilds = this.all('SELECT g.* FROM guilds g JOIN members m ON m.guild_id=g.id WHERE m.user_id=? ORDER BY m.joined_at', me);
        const dms = this.all('SELECT c.* FROM channels c JOIN dm_members d ON d.channel_id=c.id WHERE d.user_id=?', me);
        const ids = this.knownUserIds(me);
        const users = this.all(`SELECT * FROM users WHERE id IN (${ids.map(() => '?').join(',')})`, ...ids).map((u) => (this.userOut(u)));
        const reads = this.all('SELECT channel_id, last_read FROM read_state WHERE user_id=?', me);
        const lasts = this.all(`SELECT channel_id, max(id) AS m FROM messages WHERE channel_id IN (
          SELECT c.id FROM channels c JOIN members m ON m.guild_id=c.guild_id WHERE m.user_id=? UNION SELECT channel_id FROM dm_members WHERE user_id=?) GROUP BY channel_id`, me, me);
        const voice = {}; for (const g of guilds) voice[g.id] = this.voiceList(g.id);
        return {
          me: this.pub(this.userById(me)), account: this.account(me), settings: (() => { try { return JSON.parse(this.userById(me).settings || 'null'); } catch { return null; } })(), guilds: guilds.map((g) => this.guildOut(g)), dms: dms.map((c) => this.dmOut(c)), users, voice, gifs: this.gifsOf(me),
          readState: Object.fromEntries(reads.map((r) => [r.channel_id, r.last_read])), lastMessage: Object.fromEntries(lasts.map((r) => [r.channel_id, r.m])),
        };
      }
      case 'history': {
        if (!this.channelAccess(me, d.channelId)) fail('No access');
        const rows = d.before
          ? this.all('SELECT * FROM messages WHERE channel_id=? AND id<? ORDER BY id DESC LIMIT 50', d.channelId, d.before)
          : this.all('SELECT * FROM messages WHERE channel_id=? ORDER BY id DESC LIMIT 50', d.channelId);
        return { messages: this.messagesOut(rows.reverse()), hasMore: rows.length === 50 };
      }
      case 'send': {
        const c = this.channelAccess(me, d.channelId);
        if (!c || c.kind === 'voice') fail('No access');
        const content = clean(d.content, 4000).trim();
        const atts = (Array.isArray(d.attachments) ? d.attachments : []).slice(0, 10).map((x) => ({ url: clean(x.url, 600), name: clean(x.name, 120), mime: clean(x.mime, 100), size: Number(x.size) || 0 }))
          .filter((x) => x.url.startsWith('/f/') || x.url.startsWith('https://'));
        if (!content && !atts.length && !d.stickerId && !d.poll) fail('Empty message');
        const replyTo = Number(d.replyTo) || null;
        this.checkTimeout(me, c.guild_id);
        let sticker = null, poll = null;
        if (d.stickerId) {
          const st = this.one('SELECT s.* FROM stickers s JOIN members m ON m.guild_id=s.guild_id AND m.user_id=? WHERE s.id=?', me, Number(d.stickerId));
          if (!st) fail('Sticker not found'); sticker = JSON.stringify({ id: st.id, name: st.name, url: st.url });
        }
        if (d.poll) {
          const q = clean(d.poll.q, 300).trim(); const opts = (Array.isArray(d.poll.options) ? d.poll.options : []).map((o) => clean(o, 80).trim()).filter(Boolean).slice(0, 10);
          if (!q) fail('Ask a question'); if (opts.length < 2) fail('Add at least 2 answers');
          const hrs = Math.max(0, Math.min(24 * 14, Number(d.poll.hours) || 0));
          poll = JSON.stringify({ q, opts, multi: !!d.poll.multi, ends: hrs ? now() + hrs * 3600000 : null });
        }
        const row = this.one('INSERT INTO messages(channel_id, author_id, content, reply_to, attachments, created_at, sticker, poll) VALUES(?,?,?,?,?,?,?,?) RETURNING *', c.id, me, content, replyTo, JSON.stringify(atts), now(), sticker, poll);
        const out = this.messagesOut([row])[0];
        if (!c.guild_id) { const dm = this.dmOut(c); this.toChannel(c, 'dm:update', dm); }
        this.toChannel(c, 'message', out);
        this.run('INSERT INTO read_state(user_id, channel_id, last_read) VALUES(?,?,?) ON CONFLICT(user_id, channel_id) DO UPDATE SET last_read=excluded.last_read', me, c.id, out.id);
        return { message: out };
      }
      case 'edit': {
        const m = this.one('SELECT * FROM messages WHERE id=?', d.messageId);
        if (!m || m.author_id !== me || m.content.startsWith('\u0001')) fail('You can only edit your own messages');
        const content = clean(d.content, 4000).trim();
        if (!content && JSON.parse(m.attachments).length === 0 && !m.sticker && !m.poll) fail('Empty message');
        this.run('UPDATE messages SET content=?, edited_at=? WHERE id=?', content, now(), m.id);
        this.toChannel(this.one('SELECT * FROM channels WHERE id=?', m.channel_id), 'message:update', this.msgOut(m.id));
        return;
      }
      case 'delete': {
        const m = this.one('SELECT m.*, c.guild_id FROM messages m JOIN channels c ON c.id=m.channel_id WHERE m.id=?', d.messageId);
        if (!m) return;
        if (m.author_id !== me && !(m.guild_id && this.can(me, m.guild_id, P.MESSAGES))) fail('Not allowed');
        const c = this.one('SELECT * FROM channels WHERE id=?', m.channel_id);
        this.run('DELETE FROM reactions WHERE message_id=?', m.id); this.run('DELETE FROM poll_votes WHERE message_id=?', m.id);
        this.run('DELETE FROM messages WHERE id=?', m.id);
        this.toChannel(c, 'message:delete', { id: m.id, channelId: m.channel_id });
        return;
      }
      case 'react': {
        const emoji = clean(d.emoji, 64);
        const m = this.one('SELECT * FROM messages WHERE id=?', d.messageId);
        if (!m || !emoji) fail('No access');
        const c = this.channelAccess(me, m.channel_id); if (!c) fail('No access');
        this.checkTimeout(me, c.guild_id);
        if (this.one('SELECT 1 AS x FROM reactions WHERE message_id=? AND user_id=? AND emoji=?', m.id, me, emoji)) this.run('DELETE FROM reactions WHERE message_id=? AND user_id=? AND emoji=?', m.id, me, emoji);
        else {
          this.run('INSERT INTO reactions VALUES(?,?,?)', m.id, me, emoji);
          if (d.burst) this.toChannel(c, 'reaction:burst', { messageId: m.id, channelId: c.id, emoji, by: me });
        }
        this.toChannel(c, 'message:update', this.msgOut(m.id));
        return;
      }
      case 'typing': { const c = this.channelAccess(me, d.channelId); if (c) this.toChannel(c, 'typing', { channelId: c.id, userId: me }, ws); return; }
      case 'read': {
        this.run('INSERT INTO read_state(user_id, channel_id, last_read) VALUES(?,?,?) ON CONFLICT(user_id, channel_id) DO UPDATE SET last_read=MAX(last_read, excluded.last_read)', me, Number(d.channelId) || 0, Number(d.messageId) || 0);
        return;
      }

      // servers & channels
      case 'guild:create': {
        const name = clean(d.name, 50).trim() || 'My server';
        const t = now();
        const g = this.one('INSERT INTO guilds(name, owner_id, invite_code, created_at) VALUES(?,?,?,?) RETURNING *', name, me, inviteCode(), t);
        this.run('INSERT INTO members(guild_id,user_id,joined_at) VALUES(?,?,?)', g.id, me, t);
        [['general', 'text'], ['memes', 'text'], ['Lounge', 'voice'], ['Gaming', 'voice']].forEach(([n, k], i) => this.run('INSERT INTO channels(guild_id,name,kind,position,created_at) VALUES(?,?,?,?,?)', g.id, n, k, i, t));
        return { guild: this.guildOut(g) };
      }
      case 'guild:join': {
        const code = clean(d.code, 100).trim().replace(/^.*\//, '');
        const g = this.one('SELECT * FROM guilds WHERE invite_code=?', code);
        if (!g) fail('That invite code doesn\'t exist');
        if (this.one('SELECT 1 AS x FROM bans WHERE guild_id=? AND user_id=?', g.id, me)) fail("You're banned from that server");
        this.run('INSERT OR IGNORE INTO members(guild_id,user_id,joined_at) VALUES(?,?,?)', g.id, me, now());
        this.broadcastGuild(g.id);
        this.broadcastUser(me);
        for (const uid of this.guildUsers(g.id)) { const o = this.userById(uid); this.toUsers([me], 'user:update', this.userOut(o)); }
        return { guild: this.guildOut(g) };
      }
      case 'guild:update': {
        this.need(me, d.guildId, P.SERVER); const g = this.one('SELECT * FROM guilds WHERE id=?', d.guildId);
        if (d.name !== undefined) this.run('UPDATE guilds SET name=? WHERE id=?', clean(d.name, 50).trim() || 'Server', g.id);
        if (d.icon !== undefined) this.run('UPDATE guilds SET icon=? WHERE id=?', d.icon ? clean(d.icon, 300) : null, g.id);
        this.broadcastGuild(g.id); return;
      }
      case 'guild:newInvite': { this.need(me, d.guildId, P.SERVER); const g = this.one('SELECT * FROM guilds WHERE id=?', d.guildId); this.run('UPDATE guilds SET invite_code=? WHERE id=?', inviteCode(), g.id); this.broadcastGuild(g.id); return; }
      case 'guild:leave': {
        const g = this.one('SELECT * FROM guilds WHERE id=?', d.guildId); if (!g) return;
        if (g.owner_id === me) {
          this.toGuild(g.id, 'guild:remove', { guildId: g.id });
          for (const c of this.all('SELECT id FROM channels WHERE guild_id=?', g.id)) this.deleteChannelData(c.id);
          this.run('DELETE FROM members WHERE guild_id=?', g.id);
          this.run('DELETE FROM emojis WHERE guild_id=?', g.id); this.run('DELETE FROM sounds WHERE guild_id=?', g.id);
          for (const t of ['stickers', 'roles', 'member_roles', 'bans']) this.run(`DELETE FROM ${t} WHERE guild_id=?`, g.id);
          this.run('DELETE FROM guilds WHERE id=?', g.id);
        } else {
          this.run('DELETE FROM members WHERE guild_id=? AND user_id=?', g.id, me); this.run('DELETE FROM member_roles WHERE guild_id=? AND user_id=?', g.id, me);
          this.toUsers([me], 'guild:remove', { guildId: g.id });
          this.broadcastGuild(g.id);
        }
        return;
      }
      case 'channel:create': {
        this.need(me, d.guildId, P.CHANNELS);
        const kind = d.kind === 'voice' ? 'voice' : 'text';
        let name = clean(d.name, 40).trim();
        if (kind === 'text') name = name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9\-_]/g, '');
        if (!name) fail('Give the channel a name');
        const pos = this.one('SELECT coalesce(max(position),0)+1 AS p FROM channels WHERE guild_id=?', d.guildId).p;
        this.run('INSERT INTO channels(guild_id,name,kind,position,created_at) VALUES(?,?,?,?,?)', d.guildId, name, kind, pos, now());
        this.broadcastGuild(d.guildId); return;
      }
      case 'channel:update': {
        const c = this.one('SELECT * FROM channels WHERE id=?', d.channelId);
        if (!c?.guild_id) fail('Not found');
        this.need(me, c.guild_id, P.CHANNELS);
        if (d.name !== undefined) { let n = clean(d.name, 40).trim(); if (c.kind === 'text') n = n.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9\-_]/g, ''); if (n) this.run('UPDATE channels SET name=? WHERE id=?', n, c.id); }
        if (d.topic !== undefined) this.run('UPDATE channels SET topic=? WHERE id=?', clean(d.topic, 200), c.id);
        this.broadcastGuild(c.guild_id); return;
      }
      case 'channel:delete': {
        const c = this.one('SELECT * FROM channels WHERE id=?', d.channelId);
        if (!c?.guild_id) fail('Not found');
        this.need(me, c.guild_id, P.SERVER);
        this.deleteChannelData(c.id);
        this.broadcastGuild(c.guild_id); return;
      }

      // DMs & people
      case 'dm:open': {
        const uid = Number(d.userId);
        if (uid === me) fail('That\'s you!');
        if (!this.userById(uid)) fail('User not found');
        let c = this.one(`SELECT c.* FROM channels c WHERE c.kind='dm' AND EXISTS(SELECT 1 FROM dm_members WHERE channel_id=c.id AND user_id=?) AND EXISTS(SELECT 1 FROM dm_members WHERE channel_id=c.id AND user_id=?)`, me, uid);
        if (!c) {
          c = this.one(`INSERT INTO channels(guild_id,name,kind,created_at) VALUES(NULL,'dm','dm',?) RETURNING *`, now());
          this.run('INSERT INTO dm_members VALUES(?,?),(?,?)', c.id, me, c.id, uid);
        }
        const out = this.dmOut(c);
        this.toUsers([uid], 'dm:update', out);
        this.toUsers([uid], 'user:update', { ...this.pub(this.userById(me)), online: true });
        return { dm: out };
      }
      case 'user:find': {
        const u = this.one('SELECT * FROM users WHERE username=?', clean(d.username, 32).trim().toLowerCase().replace(/^@/, ''));
        if (!u) fail('No one with that username');
        return { user: this.userOut(u) };
      }
      case 'profile:update': {
        if (d.displayName !== undefined) this.run('UPDATE users SET display_name=? WHERE id=?', clean(d.displayName, 32).trim() || 'user', me);
        if (d.avatar !== undefined) this.run('UPDATE users SET avatar=? WHERE id=?', d.avatar ? (((x) => x.startsWith('/f/') || /^https:\/\/[a-z0-9.-]*klipy\.com\//i.test(x) || /^https:\/\/media\d*\.giphy\.com\//i.test(x) ? x : null)(clean(d.avatar, 400))) : null, me);
        if (d.status !== undefined) this.run('UPDATE users SET status=? WHERE id=?', clean(d.status, 80), me);
        if (d.color !== undefined && /^#[0-9a-f]{6}$/i.test(d.color)) this.run('UPDATE users SET color=? WHERE id=?', d.color, me);
        if (d.banner !== undefined) this.run('UPDATE users SET banner=? WHERE id=?', d.banner ? (((x) => x.startsWith('/f/') || /^https:\/\/[a-z0-9.-]*klipy\.com\//i.test(x) || /^https:\/\/media\d*\.giphy\.com\//i.test(x) ? x : null)(clean(d.banner, 400))) : null, me);
        if (d.bio !== undefined) this.run('UPDATE users SET bio=? WHERE id=?', clean(d.bio, 300), me);
        const img = (v) => { const x = clean(v, 400); return x.startsWith('/f/') || /^https:\/\/[a-z0-9.-]*klipy\.com\//i.test(x) || /^https:\/\/media\d*\.giphy\.com\//i.test(x) ? x : null; };
        if (d.bg !== undefined) this.run('UPDATE users SET bg=? WHERE id=?', d.bg ? img(d.bg) : null, me);
        if (d.decoration !== undefined) this.run('UPDATE users SET decoration=? WHERE id=?', /^[a-z0-9-]{1,30}$/.test(d.decoration || '') ? d.decoration : null, me);
        if (d.theme !== undefined) {
          const t = d.theme || {}; const hex = (x) => (/^#[0-9a-f]{6}$/i.test(x || '') ? x : null);
          const th = { a: hex(t.a), b: hex(t.b), nameStyle: ['solid', 'gradient', 'glow', 'rainbow', 'neon', 'fire'].includes(t.nameStyle) ? t.nameStyle : 'solid' };
          this.run('UPDATE users SET theme=? WHERE id=?', JSON.stringify(th), me);
        }
        this.broadcastUser(me);
        return { user: this.pub(this.userById(me)) };
      }
      case 'email:set': {
        const email = clean(d.email, 254).trim().toLowerCase();
        if (!EMAIL_RE.test(email)) fail("That doesn't look like an email address");
        if (this.one('SELECT 1 AS x FROM users WHERE email=? AND email_verified=1 AND id<>?', email, me)) fail('Another account already uses that email');
        await this.sendCode(me, 'verify', email, 'Confirm your email', 'Type this code into Huddle to add this email to your account. Then you can reset your password if you ever forget it.');
        return { sent: true };
      }
      case 'email:verify': {
        const row = await this.useCode(me, 'verify', d.code);
        if (this.one('SELECT 1 AS x FROM users WHERE email=? AND email_verified=1 AND id<>?', row.email, me)) fail('Another account already uses that email');
        this.run('UPDATE users SET email=?, email_verified=1 WHERE id=?', row.email, me);
        return this.account(me);
      }
      case 'email:remove': {
        if (!(await checkPw(String(d.password || ''), this.userById(me).pw))) fail('Password is wrong');
        this.run('UPDATE users SET email=NULL, email_verified=0 WHERE id=?', me);
        return this.account(me);
      }
      case 'password:change': {
        const u = this.userById(me);
        if (!(await checkPw(String(d.oldPassword || ''), u.pw))) fail('Current password is wrong');
        if (String(d.newPassword || '').length < 6) fail('New password must be at least 6 characters');
        this.run('UPDATE users SET pw=? WHERE id=?', await hashPw(String(d.newPassword)), me);
        return;
      }

      // GIF library
      case 'gif:save': {
        const url = clean(d.url, 600);
        if (!(url.startsWith('/f/') || url.startsWith('https://'))) fail('Bad GIF');
        this.run('INSERT OR IGNORE INTO saved_gifs(user_id,url,created_at) VALUES(?,?,?)', me, url, now());
        this.toUsers([me], 'gifs', this.gifsOf(me)); return;
      }
      case 'gif:remove': { this.run('DELETE FROM saved_gifs WHERE id=? AND user_id=?', d.id, me); this.toUsers([me], 'gifs', this.gifsOf(me)); return; }

      // voice / video / screen share signaling
      case 'voice:join': {
        const c = this.channelAccess(me, d.channelId);
        if (!c || !['voice', 'dm', 'group'].includes(c.kind)) fail('Can\'t join that');
        this.checkTimeout(me, c.guild_id);
        this.leaveVoice(ws);
        const peers = this.socks().filter((s) => s.ws !== ws && s.a.voice?.channelId === c.id).map((s) => ({ socketId: s.a.sid, userId: s.a.uid, vkey: s.a.voice.vkey || null }));
        const cur = ws.deserializeAttachment();
        const vkey = clean(d.vkey, 40) || null;
        // same call session coming back after a dropped connection: replace any stale copy of it
        if (vkey) for (const s of this.socks()) if (s.ws !== ws && s.a.uid === me && s.a.voice?.vkey === vkey) { s.a.voice = null; s.ws.serializeAttachment(s.a); }
        cur.voice = { channelId: c.id, guildId: c.guild_id || null, vkey, ...(d.state && typeof d.state === 'object' ? { muted: !!d.state.muted, deafened: !!d.state.deafened } : {}) };
        ws.serializeAttachment(cur);
        for (const s of this.socks()) if (s.ws !== ws && s.a.voice?.channelId === c.id) this.send(s.ws, 'voice:peer-joined', { socketId: cur.sid, userId: me, vkey, resumed: !!d.resume });
        if (c.guild_id) this.pushVoice(c.guild_id);
        else if (d.resume) this.callUpdate(c.id);
        else {
          const others = this.all('SELECT user_id FROM dm_members WHERE channel_id=? AND user_id<>?', c.id, me).map((r) => r.user_id);
          this.toUsers(others, 'call:ring', { channelId: c.id, from: me });
          this.callUpdate(c.id);
        }
        return { peers, watch: this.watchOut(c.id), game: this.gameGet(c.id) };
      }
      case 'voice:leave': { this.leaveVoice(ws); return; }
      case 'voice:state': {
        const cur = ws.deserializeAttachment(); if (!cur.voice) return;
        for (const k of ['muted', 'deafened', 'video', 'screen']) if (k in d) cur.voice[k] = !!d[k];
        for (const k of ['camStream', 'screenStream']) if (k in d) cur.voice[k] = d[k] ? clean(d[k], 80) : null;
        ws.serializeAttachment(cur);
        if (cur.voice.guildId) this.pushVoice(cur.voice.guildId);
        const st = { socketId: cur.sid, userId: me, channelId: cur.voice.channelId, ...this.vstate(cur.voice) };
        for (const s of this.socks()) if (s.ws !== ws && s.a.voice?.channelId === cur.voice.channelId) this.send(s.ws, 'voice:peer-state', st);
        return;
      }
      case 'voice:signal': {
        const cur = ws.deserializeAttachment();
        if (!cur.voice) return;
        const target = this.socks().find((s) => s.a.sid === d.to);
        if (!target || target.a.voice?.channelId !== cur.voice.channelId) return;
        this.send(target.ws, 'voice:signal', { from: cur.sid, userId: me, vkey: cur.voice.vkey || null, data: d.data });
        return;
      }
      case 'settings:save': {
        const txt = JSON.stringify(d.settings ?? null);
        if (txt.length > 16000) fail('Settings too large');
        this.run('UPDATE users SET settings=? WHERE id=?', txt, me);
        this.toUsers([me], 'settings', d.settings ?? null, ws);
        return;
      }

      // group DMs
      case 'group:create': {
        const ids = [...new Set((Array.isArray(d.userIds) ? d.userIds : []).map(Number))].filter((x) => x && x !== me);
        if (ids.length < 1) fail('Pick at least one friend');
        if (ids.length > 19) fail('Groups can have up to 20 people');
        const known = new Set(this.knownUserIds(me));
        for (const x of ids) if (!known.has(x) || !this.userById(x)) fail('You can only add people you know');
        const c = this.one(`INSERT INTO channels(guild_id,name,kind,owner_id,created_at) VALUES(NULL,?,'group',?,?) RETURNING *`, clean(d.name, 50).trim(), me, now());
        for (const x of [me, ...ids]) this.run('INSERT INTO dm_members VALUES(?,?)', c.id, x);
        const out = this.dmOut(c);
        this.toUsers(ids, 'dm:update', out);
        for (const x of [me, ...ids]) { const u = this.userById(x); this.toUsers([me, ...ids], 'user:update', this.userOut(u)); }
        this.systemMsg(c, me, 'created the group');
        return { dm: out };
      }
      case 'group:update': {
        const c = this.groupOf(me, d.channelId);
        if (d.name !== undefined) this.run('UPDATE channels SET name=? WHERE id=?', clean(d.name, 50).trim(), c.id);
        if (d.icon !== undefined) this.run('UPDATE channels SET icon=? WHERE id=?', d.icon ? clean(d.icon, 300) : null, c.id);
        const out = this.dmOut(this.one('SELECT * FROM channels WHERE id=?', c.id));
        this.toChannel(c, 'dm:update', out);
        if (d.name !== undefined) this.systemMsg(c, me, d.name ? `renamed the group to ${clean(d.name, 50).trim()}` : 'cleared the group name');
        return { dm: out };
      }
      case 'group:add': {
        const c = this.groupOf(me, d.channelId);
        const ids = [...new Set((Array.isArray(d.userIds) ? d.userIds : [d.userId]).map(Number))].filter(Boolean);
        const known = new Set(this.knownUserIds(me));
        const count = this.one('SELECT count(*) AS n FROM dm_members WHERE channel_id=?', c.id).n;
        if (count + ids.length > 20) fail('Groups can have up to 20 people');
        const added = [];
        for (const x of ids) { if (!known.has(x) || !this.userById(x)) continue; this.run('INSERT OR IGNORE INTO dm_members VALUES(?,?)', c.id, x); added.push(x); }
        const out = this.dmOut(c);
        this.toChannel(c, 'dm:update', out);
        const all = this.channelUsers(c);
        for (const x of all) { const u = this.userById(x); this.toUsers(all, 'user:update', this.userOut(u)); }
        if (added.length) this.systemMsg(c, me, `added ${added.map((x) => this.userById(x).display_name).join(', ')}`);
        return { dm: out };
      }
      case 'group:leave': {
        const c = this.groupOf(me, d.channelId);
        this.systemMsg(c, me, 'left the group');
        this.run('DELETE FROM dm_members WHERE channel_id=? AND user_id=?', c.id, me);
        const rest = this.channelUsers(c);
        if (!rest.length) this.deleteChannelData(c.id);
        else {
          if (c.owner_id === me) this.run('UPDATE channels SET owner_id=? WHERE id=?', rest[0], c.id);
          this.toUsers(rest, 'dm:update', this.dmOut(this.one('SELECT * FROM channels WHERE id=?', c.id)));
        }
        this.toUsers([me], 'dm:remove', { channelId: c.id });
        return;
      }

      // custom emoji
      case 'emoji:add': {
        this.need(me, d.guildId, P.EXPRESSIONS);
        const name = clean(d.name, 32).trim().toLowerCase().replace(/[^a-z0-9_]/g, '_').replace(/^_+|_+$/g, '');
        const url = clean(d.url, 300);
        if (name.length < 2) fail('Emoji name needs at least 2 letters');
        if (!url.startsWith('/f/')) fail('Upload an image first');
        if (this.one('SELECT count(*) AS n FROM emojis WHERE guild_id=?', d.guildId).n >= 200) fail('This server has the max of 200 emoji');
        if (this.one('SELECT 1 AS x FROM emojis WHERE guild_id=? AND name=?', d.guildId, name)) fail(`:${name}: already exists`);
        this.run('INSERT INTO emojis(guild_id,name,url,created_by,created_at) VALUES(?,?,?,?,?)', d.guildId, name, url, me, now());
        this.broadcastGuild(d.guildId); return;
      }
      case 'emoji:remove': {
        const e = this.one('SELECT * FROM emojis WHERE id=?', d.id); if (!e) return;
        if (e.created_by !== me && !this.can(me, e.guild_id, P.SERVER)) fail('Only the uploader or a server manager can remove that');
        this.run('DELETE FROM emojis WHERE id=?', e.id); this.broadcastGuild(e.guild_id); return;
      }
      // soundboard
      case 'sound:add': {
        this.need(me, d.guildId, P.EXPRESSIONS);
        const url = clean(d.url, 300); if (!url.startsWith('/f/')) fail('Upload a sound first');
        if (this.one('SELECT count(*) AS n FROM sounds WHERE guild_id=?', d.guildId).n >= 48) fail('Soundboard is full (48 sounds)');
        this.run('INSERT INTO sounds(guild_id,name,url,emoji,created_by,created_at) VALUES(?,?,?,?,?,?)', d.guildId, clean(d.name, 30).trim() || 'sound', url, clean(d.emoji, 16) || '🔊', me, now());
        this.broadcastGuild(d.guildId); return;
      }
      case 'sound:remove': {
        const x = this.one('SELECT * FROM sounds WHERE id=?', d.id); if (!x) return;
        if (x.created_by !== me && !this.can(me, x.guild_id, P.SERVER)) fail('Only the uploader or a server manager can remove that');
        this.run('DELETE FROM sounds WHERE id=?', x.id); this.broadcastGuild(x.guild_id); return;
      }
      case 'sound:play': {
        const cur = ws.deserializeAttachment(); if (!cur.voice) fail('Join voice first');
        const x = this.one('SELECT * FROM sounds WHERE id=?', d.id); if (!x) fail('Sound not found');
        this.memberOf(me, x.guild_id); this.checkTimeout(me, x.guild_id);
        for (const s of this.socks()) if (s.a.voice?.channelId === cur.voice.channelId) this.send(s.ws, 'sound:play', { url: x.url, name: x.name, emoji: x.emoji, by: me });
        return;
      }
      // pins
      case 'pin': {
        const m = this.one('SELECT * FROM messages WHERE id=?', d.messageId); if (!m || m.content.startsWith('\u0001')) fail('Not found');
        const c = this.channelAccess(me, m.channel_id); if (!c) fail('No access');
        if (c.guild_id && !this.can(me, c.guild_id, P.PIN)) fail("You don't have permission to pin here");
        if (d.on && !m.pinned_at && this.one('SELECT count(*) AS n FROM messages WHERE channel_id=? AND pinned_at IS NOT NULL', c.id).n >= 100) fail('This channel has the max of 100 pins');
        this.run('UPDATE messages SET pinned_at=?, pinned_by=? WHERE id=?', d.on ? now() : null, d.on ? me : null, m.id);
        this.toChannel(c, 'message:update', this.msgOut(m.id));
        if (d.on && !m.pinned_at) this.systemMsg(c, me, 'pinned a message.');
        return;
      }
      case 'pins': {
        const c = this.channelAccess(me, d.channelId); if (!c) fail('No access');
        return { messages: this.messagesOut(this.all('SELECT * FROM messages WHERE channel_id=? AND pinned_at IS NOT NULL ORDER BY pinned_at DESC LIMIT 100', c.id)) };
      }
      // search
      case 'search': {
        let chans = [];
        if (d.channelId) { const c = this.channelAccess(me, d.channelId); if (!c) fail('No access'); chans = [c.id]; }
        else if (d.guildId) { this.memberOf(me, d.guildId); chans = this.all("SELECT id FROM channels WHERE guild_id=? AND kind='text'", d.guildId).map((r) => r.id); }
        else chans = this.all('SELECT channel_id AS id FROM dm_members WHERE user_id=?', me).map((r) => r.id);
        if (!chans.length) return { messages: [], total: 0 };
        const where = [`channel_id IN (${chans.map(() => '?').join(',')})`, "substr(content,1,1) <> char(1)"]; const args = [...chans];
        const q = clean(d.q, 200).trim();
        if (q) for (const w of q.split(/\s+/).slice(0, 8)) { where.push("content LIKE ? ESCAPE '\\'"); args.push('%' + likeEsc(w) + '%'); }
        if (d.from) { where.push('author_id=?'); args.push(Number(d.from)); }
        const has = { image: `attachments LIKE '%"mime":"image/%'`, video: `attachments LIKE '%"mime":"video/%'`, file: "attachments <> '[]'", link: "content LIKE '%http%'",
          gif: "(attachments LIKE '%image/gif%' OR content LIKE '%klipy.com%' OR content LIKE '%giphy.com%')", poll: 'poll IS NOT NULL', sticker: 'sticker IS NOT NULL', pinned: 'pinned_at IS NOT NULL' };
        for (const h of (Array.isArray(d.has) ? d.has : []).slice(0, 4)) if (has[h]) where.push(has[h]);
        if (!q && !d.from && !(d.has || []).length) fail('Type something to search');
        const W = where.join(' AND ');
        const total = this.one(`SELECT count(*) AS n FROM messages WHERE ${W}`, ...args).n;
        const rows = this.all(`SELECT * FROM messages WHERE ${W} ORDER BY id DESC LIMIT 25 OFFSET ?`, ...args, Math.max(0, Number(d.offset) || 0));
        return { messages: this.messagesOut(rows), total };
      }
      case 'around': {
        const m = this.one('SELECT * FROM messages WHERE id=?', d.messageId); if (!m) fail('That message was deleted');
        if (!this.channelAccess(me, m.channel_id)) fail('No access');
        const before = this.all('SELECT * FROM messages WHERE channel_id=? AND id<=? ORDER BY id DESC LIMIT 40', m.channel_id, m.id).reverse();
        const after = this.all('SELECT * FROM messages WHERE channel_id=? AND id>? ORDER BY id LIMIT 40', m.channel_id, m.id);
        return { channelId: m.channel_id, messages: this.messagesOut([...before, ...after]), hasMore: before.length === 40, hasNewer: after.length === 40 };
      }
      // polls
      case 'poll:vote': {
        const m = this.one('SELECT * FROM messages WHERE id=?', d.messageId); if (!m?.poll) fail('Poll not found');
        const c = this.channelAccess(me, m.channel_id); if (!c) fail('No access');
        this.checkTimeout(me, c.guild_id);
        const pl = JSON.parse(m.poll); const opt = Number(d.opt);
        if (pl.ends && pl.ends < now()) fail('This poll has ended');
        if (!(opt >= 0 && opt < pl.opts.length)) fail('Pick an answer');
        if (this.one('SELECT 1 AS x FROM poll_votes WHERE message_id=? AND user_id=? AND opt=?', m.id, me, opt)) this.run('DELETE FROM poll_votes WHERE message_id=? AND user_id=? AND opt=?', m.id, me, opt);
        else { if (!pl.multi) this.run('DELETE FROM poll_votes WHERE message_id=? AND user_id=?', m.id, me); this.run('INSERT INTO poll_votes VALUES(?,?,?)', m.id, me, opt); }
        this.toChannel(c, 'message:update', this.msgOut(m.id));
        return;
      }
      case 'poll:end': {
        const m = this.one('SELECT m.*, c.guild_id FROM messages m JOIN channels c ON c.id=m.channel_id WHERE m.id=?', d.messageId); if (!m?.poll) fail('Poll not found');
        if (m.author_id !== me && !(m.guild_id && this.can(me, m.guild_id, P.MESSAGES))) fail('Only whoever made the poll can end it');
        const pl = JSON.parse(m.poll); pl.ends = now() - 1;
        this.run('UPDATE messages SET poll=? WHERE id=?', JSON.stringify(pl), m.id);
        this.toChannel(this.one('SELECT * FROM channels WHERE id=?', m.channel_id), 'message:update', this.msgOut(m.id));
        return;
      }
      // stickers
      case 'sticker:add': {
        this.need(me, d.guildId, P.EXPRESSIONS);
        const url = clean(d.url, 300); if (!url.startsWith('/f/')) fail('Upload an image first');
        if (this.one('SELECT count(*) AS n FROM stickers WHERE guild_id=?', d.guildId).n >= 60) fail('This server has the max of 60 stickers');
        this.run('INSERT INTO stickers(guild_id,name,url,created_by,created_at) VALUES(?,?,?,?,?)', d.guildId, clean(d.name, 30).trim() || 'sticker', url, me, now());
        this.broadcastGuild(d.guildId); return;
      }
      case 'sticker:remove': {
        const x = this.one('SELECT * FROM stickers WHERE id=?', d.id); if (!x) return;
        if (x.created_by !== me && !this.can(me, x.guild_id, P.SERVER)) fail('Only the uploader or a server manager can remove that');
        this.run('DELETE FROM stickers WHERE id=?', x.id); this.broadcastGuild(x.guild_id); return;
      }
      // watch together (synced YouTube in a call)
      case 'watch:set': case 'watch:ctl': case 'watch:stop': {
        const cur = ws.deserializeAttachment(); if (!cur.voice) fail('Join a call first');
        const ch = cur.voice.channelId;
        if (ev === 'watch:stop') this.run('DELETE FROM watch WHERE channel_id=?', ch);
        else if (ev === 'watch:set') {
          const vid = clean(d.videoId, 20); if (!/^[A-Za-z0-9_-]{11}$/.test(vid)) fail("That doesn't look like a YouTube video");
          this.run('INSERT OR REPLACE INTO watch(channel_id, data) VALUES(?,?)', ch, JSON.stringify({ videoId: vid, title: clean(d.title, 200), playing: true, pos: Math.max(0, Number(d.start) || 0), at: now(), by: me }));
        } else {
          const w = this.watchOut(ch); if (!w) fail('Nothing is playing');
          const pos = 'pos' in d ? Math.max(0, Number(d.pos) || 0) : w.pos;
          this.run('UPDATE watch SET data=? WHERE channel_id=?', JSON.stringify({ ...w, playing: 'playing' in d ? !!d.playing : w.playing, pos, at: now(), by: me, rate: undefined }), ch);
        }
        this.watchPush(ch); return;
      }
      // roles & moderation
      case 'role:create': {
        this.need(me, d.guildId, P.ROLES);
        const pos = Math.min(this.rank(me, d.guildId) === 1e9 ? 999 : this.rank(me, d.guildId) - 1, (this.one('SELECT coalesce(max(position),0) AS p FROM roles WHERE guild_id=?', d.guildId).p) + 1);
        if (pos < 1) fail('Your role is too low to make roles');
        if (this.one('SELECT count(*) AS n FROM roles WHERE guild_id=?', d.guildId).n >= 30) fail('Max 30 roles');
        const myP = this.perms(me, d.guildId);
        this.run('INSERT INTO roles(guild_id,name,color,perms,position,created_at) VALUES(?,?,?,?,?,?)', d.guildId, clean(d.name, 30).trim() || 'new role', /^#[0-9a-f]{6}$/i.test(d.color || '') ? d.color : '#99aab5', (Number(d.perms) || 0) & myP & ALL_PERMS, Math.max(1, pos), now());
        this.broadcastGuild(d.guildId); return;
      }
      case 'role:update': {
        const r = this.one('SELECT * FROM roles WHERE id=?', d.roleId); if (!r) fail('Role not found');
        this.need(me, r.guild_id, P.ROLES); if (this.rank(me, r.guild_id) <= r.position) fail('You can only edit roles below your own');
        const myP = this.perms(me, r.guild_id);
        if (d.name !== undefined) this.run('UPDATE roles SET name=? WHERE id=?', clean(d.name, 30).trim() || r.name, r.id);
        if (d.color !== undefined && /^#[0-9a-f]{6}$/i.test(d.color)) this.run('UPDATE roles SET color=? WHERE id=?', d.color, r.id);
        if (d.perms !== undefined) this.run('UPDATE roles SET perms=? WHERE id=?', ((Number(d.perms) || 0) & myP) | (r.perms & ~myP), r.id);
        this.broadcastGuild(r.guild_id); return;
      }
      case 'role:delete': {
        const r = this.one('SELECT * FROM roles WHERE id=?', d.roleId); if (!r) return;
        this.need(me, r.guild_id, P.ROLES); if (this.rank(me, r.guild_id) <= r.position) fail('You can only delete roles below your own');
        this.run('DELETE FROM member_roles WHERE role_id=?', r.id); this.run('DELETE FROM roles WHERE id=?', r.id);
        this.broadcastGuild(r.guild_id); return;
      }
      case 'role:assign': {
        const r = this.one('SELECT * FROM roles WHERE id=?', d.roleId); if (!r) fail('Role not found');
        this.need(me, r.guild_id, P.ROLES); this.memberOf(Number(d.userId), r.guild_id);
        if (this.rank(me, r.guild_id) <= r.position) fail('You can only give out roles below your own');
        if (d.on) this.run('INSERT OR IGNORE INTO member_roles VALUES(?,?,?)', r.guild_id, Number(d.userId), r.id);
        else this.run('DELETE FROM member_roles WHERE guild_id=? AND user_id=? AND role_id=?', r.guild_id, Number(d.userId), r.id);
        this.broadcastGuild(r.guild_id); return;
      }
      case 'guild:everyone': {
        this.need(me, d.guildId, P.ROLES);
        const myP = this.perms(me, d.guildId); const g = this.one('SELECT everyone_perms FROM guilds WHERE id=?', d.guildId);
        const cur = g.everyone_perms ?? DEFAULT_EVERYONE;
        this.run('UPDATE guilds SET everyone_perms=? WHERE id=?', ((Number(d.perms) || 0) & myP & ~P.ADMIN) | (cur & ~myP), d.guildId);
        this.broadcastGuild(d.guildId); return;
      }
      case 'member:kick': case 'member:ban': {
        const gid = Number(d.guildId), uid = Number(d.userId);
        this.need(me, gid, ev === 'member:ban' ? P.BAN : P.KICK); this.outranks(me, uid, gid);
        const wasMember = this.one('SELECT 1 AS x FROM members WHERE guild_id=? AND user_id=?', gid, uid);
        if (ev === 'member:ban') this.run('INSERT OR REPLACE INTO bans VALUES(?,?,?,?,?)', gid, uid, me, clean(d.reason, 200), now());
        else if (!wasMember) fail('Not a member');
        this.run('DELETE FROM members WHERE guild_id=? AND user_id=?', gid, uid); this.run('DELETE FROM member_roles WHERE guild_id=? AND user_id=?', gid, uid);
        for (const s of this.socks()) if (s.a.uid === uid && s.a.voice?.guildId === gid) { this.leaveVoice(s.ws); this.send(s.ws, 'voice:kicked', {}); }
        const gname = this.one('SELECT name FROM guilds WHERE id=?', gid)?.name;
        if (wasMember) this.toUsers([uid], 'guild:remove', { guildId: gid, reason: `You were ${ev === 'member:ban' ? 'banned' : 'kicked'} from ${gname}` });
        this.broadcastGuild(gid); this.pushVoice(gid); return;
      }
      case 'member:unban': { this.need(me, d.guildId, P.BAN); this.run('DELETE FROM bans WHERE guild_id=? AND user_id=?', d.guildId, Number(d.userId)); return; }
      case 'bans:list': {
        this.need(me, d.guildId, P.BAN);
        return { bans: this.all('SELECT b.user_id AS userId, b.reason, b.at, u.username, u.display_name AS displayName, u.avatar FROM bans b JOIN users u ON u.id=b.user_id WHERE b.guild_id=? ORDER BY b.at DESC', d.guildId) };
      }
      case 'member:timeout': {
        const gid = Number(d.guildId), uid = Number(d.userId);
        this.need(me, gid, P.TIMEOUT); this.outranks(me, uid, gid); this.memberOf(uid, gid);
        const mins = Math.max(0, Math.min(60 * 24 * 7, Number(d.minutes) || 0));
        this.run('UPDATE members SET timeout_until=? WHERE guild_id=? AND user_id=?', mins ? now() + mins * 60000 : null, gid, uid);
        if (mins) for (const s of this.socks()) if (s.a.uid === uid && s.a.voice?.guildId === gid) { this.leaveVoice(s.ws); this.send(s.ws, 'voice:kicked', { reason: 'timeout' }); }
        this.broadcastGuild(gid); this.pushVoice(gid); return;
      }
      // group clips: one person triggers, everyone in the call saves their own POV into one message
      case 'clip:all': {
        const cur = ws.deserializeAttachment(); if (!cur.voice) fail('Join a call first');
        const vc = cur.voice.channelId; this.checkTimeout(me, cur.voice.guildId);
        const recent = this.one('SELECT * FROM group_clips WHERE voice_id=? AND at>? ORDER BY at DESC LIMIT 1', vc, now() - 12000);
        if (recent) return { id: recent.id, dup: true };
        const t = this.channelAccess(me, d.channelId); if (!t || t.kind === 'voice') fail('Pick a text channel to post the clip in');
        const inCall = this.socks().filter((x) => x.a.voice?.channelId === vc);
        const id = rid(9);
        const row = this.one('INSERT INTO messages(channel_id, author_id, content, attachments, created_at, clipgroup) VALUES(?,?,?,?,?,?) RETURNING *', t.id, me, '', '[]', now(),
          JSON.stringify({ id, by: me, voice: vc, expect: [...new Set(inCall.map((x) => x.a.uid))], via: d.via === 'voice' ? 'voice' : 'button' }));
        this.run('INSERT INTO group_clips VALUES(?,?,?,?,?,?)', id, row.id, t.id, vc, me, now());
        this.toChannel(t, 'message', this.messagesOut([row])[0]);
        for (const x of inCall) this.send(x.ws, 'clip:all', { id, by: me, channelId: t.id });
        if (Math.random() < 0.05) this.run('DELETE FROM group_clips WHERE at<?', now() - 86400000);
        return { id };
      }
      case 'clip:part': {
        const gc = this.one('SELECT * FROM group_clips WHERE id=?', clean(d.id, 20)); if (!gc) fail('That clip expired');
        if (gc.at < now() - 10 * 60000) fail('Too late to add to that clip');
        const t = this.channelAccess(me, gc.channel_id); if (!t) fail('No access');
        const m = this.one('SELECT * FROM messages WHERE id=?', gc.message_id); if (!m) fail('Clip was deleted');
        const url = clean(d.url, 300); if (!url.startsWith('/f/')) fail('Upload first');
        const atts = JSON.parse(m.attachments || '[]').filter((x) => x.uid !== me);
        if (atts.length >= 12) fail('That clip is full');
        atts.push({ url, name: clean(d.name, 120), mime: clean(d.mime, 100), size: Number(d.size) || 0, uid: me, off: Math.max(0, Number(d.off) || 0) });
        this.run('UPDATE messages SET attachments=? WHERE id=?', JSON.stringify(atts), m.id);
        this.toChannel(t, 'message:update', this.msgOut(m.id));
        return;
      }
      case 'clip:skip': {
        const gc = this.one('SELECT * FROM group_clips WHERE id=?', clean(d.id, 20)); if (!gc) return;
        const m = this.one('SELECT * FROM messages WHERE id=?', gc.message_id); if (!m?.clipgroup) return;
        const cg = JSON.parse(m.clipgroup); cg.skip = [...new Set([...(cg.skip || []), me])];
        this.run('UPDATE messages SET clipgroup=? WHERE id=?', JSON.stringify(cg), m.id);
        const t = this.one('SELECT * FROM channels WHERE id=?', m.channel_id); this.toChannel(t, 'message:update', this.msgOut(m.id));
        return;
      }
      // board games inside a call: the server holds the board and checks every move
      case 'game:new': case 'game:sit': case 'game:stand': case 'game:start': case 'game:move': case 'game:piece': case 'game:rematch': case 'game:close': {
        const cur = ws.deserializeAttachment(); if (!cur.voice) fail('Join a call first');
        const ch = cur.voice.channelId; let g = this.gameGet(ch);
        if (ev === 'game:new') {
          const G = GAMES[d.kind]; if (!G) fail('Unknown game');
          if (g && g.status === 'playing' && g.seats.some((x) => x.uid === me) === false && now() - g.updatedAt < 120000) fail('A game is already going in this call');
          g = { id: rid(8), kind: d.kind, status: 'lobby', seats: [{ uid: me, piece: null }], state: null, result: null, by: me, createdAt: now() };
          if (cur.voice.guildId) this.checkTimeout(me, cur.voice.guildId);
          this.gameSave(ch, g); return { id: g.id };
        }
        if (!g || (d.id && g.id !== d.id)) fail('That game ended');
        const G = GAMES[g.kind]; const seat = g.seats.findIndex((x) => x.uid === me);
        if (ev === 'game:sit') {
          if (g.status !== 'lobby') fail('The game already started'); if (seat >= 0) return;
          if (g.seats.length >= G.max) fail('The game is full');
          g.seats.push({ uid: me, piece: null });
          if (G.max === 2 && g.seats.length === 2) { g.state = G.init(2); g.status = 'playing'; }
        } else if (ev === 'game:stand') {
          if (seat < 0) return;
          if (g.status === 'playing') { g.status = 'over'; g.result = { winner: g.seats.length === 2 ? 1 - seat : null, draw: g.seats.length !== 2, how: `${this.userById(me)?.display_name || 'someone'} left` }; }
          else g.seats.splice(seat, 1);
          if (!g.seats.length) g = null;
        } else if (ev === 'game:start') {
          if (g.status !== 'lobby') return; if (g.seats.length < G.min) fail(`Need at least ${G.min} players`);
          g.state = G.init(g.seats.length); g.status = 'playing';
        } else if (ev === 'game:move') {
          if (g.status !== 'playing') fail('The game isn’t running'); if (seat < 0) fail('You’re watching this one');
          if (g.state.turn !== seat) fail('Not your turn');
          try { g.state = G.move(g.state, seat, d.m || {}); } catch (e) { if (e.userError) fail(e.message); throw e; }
          g.moves = (g.moves || 0) + 1;
          const res = G.result(g.state); if (res) { g.status = 'over'; g.result = res; }
        } else if (ev === 'game:piece') {
          if (seat < 0) fail('Sit down to pick a piece'); if (!G.pieces) fail('This game doesn’t use custom pieces');
          const pc = d.piece || null; let out = null;
          if (pc?.img) { const x = clean(pc.img, 400); if (x.startsWith('/f/') || /^https:\/\/[a-z0-9.-]*klipy\.com\//i.test(x) || /^https:\/\/media\d*\.giphy\.com\//i.test(x)) out = { img: x }; else fail('Use an uploaded image or a GIF'); }
          else if (pc?.text) out = { text: [...clean(pc.text, 16).trim()].slice(0, 3).join('') };
          g.seats[seat].piece = out;
        } else if (ev === 'game:rematch') {
          if (g.status !== 'over') return; if (seat < 0) fail('Only players can start a rematch');
          g.seats = [...g.seats.slice(1), g.seats[0]]; g.state = G.init(g.seats.length); g.status = 'playing'; g.result = null; g.moves = 0;
        } else if (ev === 'game:close') {
          if (seat < 0 && g.by !== me && g.status === 'playing') fail('Only players can end the game');
          g = null;
        }
        this.gameSave(ch, g); return;
      }
      case 'activity:set': {
        const cur = ws.deserializeAttachment(); const g = d.game && typeof d.game === 'object' ? d.game : null;
        const next = g ? { type: 'playing', name: clean(g.name, 80).trim(), since: Math.min(now(), Number(g.since) || now()) } : null;
        if (next && !next.name) return;
        if (JSON.stringify(cur.activity || null) === JSON.stringify(next)) return;
        cur.activity = next; ws.serializeAttachment(cur); this.broadcastUser(me); return;
      }
      case 'effect': {
        const c = this.channelAccess(me, d.channelId); if (!c) return;
        if (!['confetti', 'fireworks', 'hearts', 'snow'].includes(d.kind)) return;
        this.toChannel(c, 'effect', { channelId: c.id, kind: d.kind, by: me });
        return;
      }
      default: fail('Unknown request');
    }
  }
  groupOf(me, chId) {
    const c = this.one("SELECT * FROM channels WHERE id=? AND kind='group'", chId);
    if (!c || !this.one('SELECT 1 AS x FROM dm_members WHERE channel_id=? AND user_id=?', c.id, me)) fail('Group not found');
    return c;
  }
  systemMsg(c, uid, text) {
    const row = this.one('INSERT INTO messages(channel_id, author_id, content, attachments, created_at) VALUES(?,?,?,?,?) RETURNING *', c.id, uid, '\u0001' + text, '[]', now());
    this.toChannel(c, 'message', this.messagesOut([row])[0]);
  }
  perms(me, gid) {
    const g = this.one('SELECT owner_id, everyone_perms FROM guilds WHERE id=?', gid); if (!g) return 0;
    if (g.owner_id === me) return ALL_PERMS;
    if (!this.one('SELECT 1 AS x FROM members WHERE guild_id=? AND user_id=?', gid, me)) return 0;
    let p = g.everyone_perms ?? DEFAULT_EVERYONE;
    for (const r of this.all('SELECT r.perms FROM member_roles mr JOIN roles r ON r.id=mr.role_id WHERE mr.guild_id=? AND mr.user_id=?', gid, me)) p |= r.perms;
    return p & P.ADMIN ? ALL_PERMS : p;
  }
  can(me, gid, bit) { return !!(this.perms(me, gid) & bit); }
  need(me, gid, bit) { this.memberOf(me, gid); if (!this.can(me, gid, bit)) fail("You don't have permission to do that"); }
  // highest role position; owner beats everyone
  rank(uid, gid) {
    const g = this.one('SELECT owner_id FROM guilds WHERE id=?', gid); if (g?.owner_id === uid) return 1e9;
    return this.one('SELECT coalesce(max(r.position),0) AS p FROM member_roles mr JOIN roles r ON r.id=mr.role_id WHERE mr.guild_id=? AND mr.user_id=?', gid, uid).p;
  }
  outranks(me, target, gid) { if (target === me) fail("You can't do that to yourself"); if (this.rank(me, gid) <= this.rank(target, gid)) fail('They have the same or a higher role than you'); }
  checkTimeout(me, gid) {
    if (!gid) return;
    const m = this.one('SELECT timeout_until FROM members WHERE guild_id=? AND user_id=?', gid, me);
    if (m?.timeout_until > now()) fail(`You're timed out in this server for ${Math.ceil((m.timeout_until - now()) / 60000)} more min`);
  }
  gameGet(chId) { const r = this.one('SELECT data FROM games WHERE channel_id=?', chId); return r ? JSON.parse(r.data) : null; }
  gameSave(chId, g) {
    if (g) { g.updatedAt = now(); this.run('INSERT OR REPLACE INTO games(channel_id, data) VALUES(?,?)', chId, JSON.stringify(g)); } else this.run('DELETE FROM games WHERE channel_id=?', chId);
    for (const s of this.socks()) if (s.a.voice?.channelId === chId) this.send(s.ws, 'game:state', { channelId: chId, game: g });
  }
  watchOut(chId) {
    const w = this.one('SELECT data FROM watch WHERE channel_id=?', chId); if (!w) return null;
    const x = JSON.parse(w.data);
    return { ...x, pos: x.playing ? x.pos + (now() - x.at) / 1000 : x.pos };
  }
  watchPush(chId) { const st = this.watchOut(chId); for (const s of this.socks()) if (s.a.voice?.channelId === chId) this.send(s.ws, 'watch:state', { channelId: chId, state: st }); }
  ownGuild(me, gid) { const g = this.one('SELECT * FROM guilds WHERE id=?', gid); if (!g || g.owner_id !== me) fail('Only the server owner can do that'); return g; }
  memberOf(me, gid) { if (!this.one('SELECT 1 AS x FROM members WHERE guild_id=? AND user_id=?', gid, me)) fail('Not a member'); }
  deleteChannelData(chId) {
    this.run('DELETE FROM reactions WHERE message_id IN (SELECT id FROM messages WHERE channel_id=?)', chId);
    this.run('DELETE FROM messages WHERE channel_id=?', chId);
    this.run('DELETE FROM read_state WHERE channel_id=?', chId);
    this.run('DELETE FROM channels WHERE id=?', chId);
  }
}
