// Huddle desktop: a Windows shell around your Huddle server.
const { app, BrowserWindow, session, desktopCapturer, ipcMain, shell, Tray, Menu, nativeImage, Notification, globalShortcut } = require('electron');
const path = require('path');
const fs = require('fs');

const BUNDLED = (() => { try { return require('./config.json'); } catch { return {}; } })();
const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
const readSettings = () => { try { return JSON.parse(fs.readFileSync(settingsFile(), 'utf8')); } catch { return {}; } };
const writeSettings = (s) => { try { fs.writeFileSync(settingsFile(), JSON.stringify(s, null, 2)); } catch {} };
const serverUrl = () => (readSettings().serverUrl || BUNDLED.serverUrl || '').replace(/\/+$/, '');

let win = null, tray = null, quitting = false;
const icon = path.join(__dirname, 'build', 'icon.png');

if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } });
app.setAppUserModelId('com.huddle.desktop');

function originOf(u) { try { return new URL(u).origin; } catch { return ''; } }

function loadApp() {
  const url = serverUrl();
  if (!url) return win.loadFile(path.join(__dirname, 'setup.html'));
  win.loadURL(url + '/app').catch(() => {});
}

function createWindow() {
  win = new BrowserWindow({
    width: 1280, height: 820, minWidth: 420, minHeight: 500, backgroundColor: '#0d0f14', icon, title: 'Huddle',
    autoHideMenuBar: true, show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false },
  });
  win.once('ready-to-show', () => win.show());
  win.on('close', (e) => { if (!quitting) { e.preventDefault(); win.hide(); } });
  win.on('focus', () => win.flashFrame(false));

  // Server unreachable (e.g. the free host is waking up): show a friendly retry page
  win.webContents.on('did-fail-load', (_e, code, _desc, failedUrl, isMain) => {
    if (!isMain || code === -3) return; // -3 = aborted (normal during navigations)
    win.loadFile(path.join(__dirname, 'offline.html'), { query: { url: failedUrl || '' } });
  });

  // Open outside links in the real browser
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => {
    const allowed = originOf(serverUrl()) && originOf(url) === originOf(serverUrl());
    if (!allowed && !url.startsWith('file://')) { e.preventDefault(); if (/^https?:\/\//.test(url)) shell.openExternal(url); }
  });
  // Downloads go to the Downloads folder and show in the taskbar
  win.webContents.session.on('will-download', (_e, item) => {
    item.once('done', (_ev, state) => { if (state === 'completed') shell.showItemInFolder(item.getSavePath()); });
  });

  loadApp();
}

// Screen share: ask the page to show its picker, then hand the chosen source to Chromium
let pickSeq = 0; const pickWaiters = new Map();
ipcMain.on('screen:picked', (_e, { reqId, choice }) => { const w = pickWaiters.get(reqId); if (w) { pickWaiters.delete(reqId); w(choice); } });

function setupSession() {
  const ses = session.defaultSession;
  const trusted = (u) => { const o = originOf(serverUrl()); return !!o && originOf(u) === o; };
  ses.setPermissionRequestHandler((wc, permission, cb, details) => {
    const ok = ['media', 'notifications', 'display-capture', 'clipboard-sanitized-write', 'fullscreen', 'speaker-selection'].includes(permission);
    cb(ok && trusted(details.requestingUrl || wc.getURL()));
  });
  ses.setPermissionCheckHandler((wc, permission, origin) => trusted(origin) && ['media', 'notifications', 'display-capture', 'clipboard-sanitized-write', 'fullscreen', 'speaker-selection'].includes(permission));
  ses.setDisplayMediaRequestHandler(async (request, callback) => {
    try {
      const sources = await desktopCapturer.getSources({ types: ['screen', 'window'], thumbnailSize: { width: 320, height: 180 }, fetchWindowIcons: false });
      const list = sources.filter((s) => s.name !== 'Huddle' || s.id.startsWith('screen')).map((s) => ({ id: s.id, name: s.name, thumbnail: s.thumbnail.toDataURL() }));
      const reqId = ++pickSeq;
      const choice = await new Promise((res) => { pickWaiters.set(reqId, res); win.webContents.send('screen:pick', { reqId, sources: list }); setTimeout(() => { if (pickWaiters.has(reqId)) { pickWaiters.delete(reqId); res(null); } }, 120000); });
      const src = choice && sources.find((s) => s.id === choice.id);
      if (!src) return callback({});
      lastShare = { id: src.id, displayId: src.display_id };
      // Sound: "smart" mode uses the per-app helper so friends never hear their own voices back
      // (window share = only that app's sound, screen share = everything except Huddle). If the helper
      // can't start for any reason, fall back to classic system sound so the share always has audio.
      if (choice.audio && process.platform === 'win32' && shareAudioMode !== 'classic' && fs.existsSync(appAudioExe())) {
        // window share: just that app. Entire screen: every app playing sound, each taken on its own, never Huddle
        // (or headset/mixer software that re-plays Huddle's audio). Old "everything except Huddle" only as a last resort.
        const plans = src.id.startsWith('window:') ? [{ mode: 'window', arg: String(src.id.split(':')[1] || '') }] : [{ mode: 'mix', arg: String(process.pid) }, { mode: 'mix', arg: String(process.pid) }, { mode: 'exclude', arg: String(process.pid) }];
        let r = { ok: false };
        for (const plan of plans) { r = await startHelper(plan); if (r.ok) break; await new Promise((ok) => setTimeout(ok, 300)); }
        appAudioStatus = r;
        if (r.ok) return callback({ video: src });
        // Never fall back to plain system sound here: it includes the call itself, so friends would hear themselves.
        console.warn('app audio helper failed, sharing without sound:', r.reason);
        appAudioStatus = { ok: false, reason: r.reason, noEcho: true };
        return callback({ video: src });
      } else appAudioStatus = null;
      callback(choice.audio && process.platform === 'win32' ? { video: src, audio: 'loopback' } : { video: src });
    } catch (e) { console.error(e); callback({}); }
  }, { useSystemPicker: false });
}

ipcMain.on('flash', () => { if (win && !win.isFocused()) win.flashFrame(true); });
ipcMain.on('badge', (_e, n) => {
  if (!win) return;
  if (process.platform === 'win32') win.setOverlayIcon(n > 0 ? nativeImage.createFromPath(path.join(__dirname, 'build', 'badge.png')) : null, n > 0 ? `${n} unread` : '');
  else app.setBadgeCount?.(n);
  tray?.setToolTip(n > 0 ? `Huddle — ${n} unread` : 'Huddle');
});
ipcMain.handle('server:get', () => serverUrl());
ipcMain.on('server:set', (_e, url) => {
  let u = String(url || '').trim();
  if (u && !/^https?:\/\//i.test(u)) u = 'https://' + u;
  const s = readSettings(); s.serverUrl = u.replace(/\/+$/, ''); writeSettings(s);
  setupSession(); loadApp();
});
ipcMain.on('server:change', () => { const s = readSettings(); delete s.serverUrl; writeSettings(s); win.loadFile(path.join(__dirname, 'setup.html'), { query: { current: serverUrl() } }); });
ipcMain.on('retry', () => loadApp());
// Global keybinds — work while gaming / Huddle is in the background.
// Primary: a system-wide key listener (uiohook) like Discord uses: supports push-to-talk (key up/down),
// mouse side buttons, and doesn't swallow the key from your game. Fallback: Electron globalShortcut (toggles only).
let hook = null, hookKeys = null, binds = {}, held = new Set();
try { hook = require('uiohook-napi'); } catch (e) { console.warn('uiohook unavailable, using globalShortcut', e.message); }
const PUNCT = { ';': 'Semicolon', '=': 'Equal', ',': 'Comma', '-': 'Minus', '.': 'Period', '/': 'Slash', '`': 'Backquote', '[': 'BracketLeft', '\\': 'Backslash', ']': 'BracketRight', "'": 'Quote', Escape: 'Escape' };
function parseCombo(c) {
  const parts = String(c || '').split('+').filter(Boolean); if (!parts.length) return null;
  const main = parts.pop();
  return { ctrl: parts.includes('Ctrl'), alt: parts.includes('Alt'), shift: parts.includes('Shift'), meta: parts.includes('Meta'), main: PUNCT[main] || main };
}
function startHook() {
  if (!hook || hookKeys) return;
  const { uIOhook, UiohookKey } = hook;
  hookKeys = {}; for (const [n, code] of Object.entries(UiohookKey)) if (!(code in hookKeys)) hookKeys[code] = n;
  const fire = (name, mods, down) => {
    for (const [act, b] of Object.entries(binds)) {
      if (!b || b.main !== name) continue;
      if (act !== 'ptt' && (b.ctrl !== !!mods.ctrlKey || b.alt !== !!mods.altKey || b.shift !== !!mods.shiftKey || b.meta !== !!mods.metaKey)) continue;
      if (act === 'ptt' && down && ((b.ctrl && !mods.ctrlKey) || (b.alt && !mods.altKey) || (b.shift && !mods.shiftKey))) continue;
      const k = act + ':' + name;
      if (down) { if (held.has(k)) continue; held.add(k); } else { if (!held.has(k)) continue; held.delete(k); if (act !== 'ptt') continue; }
      win?.webContents.send('hotkey', act, down);
    }
  };
  uIOhook.on('keydown', (e) => fire(hookKeys[e.keycode], e, true));
  uIOhook.on('keyup', (e) => fire(hookKeys[e.keycode], e, false));
  uIOhook.on('mousedown', (e) => { if (e.button >= 4) fire('Mouse' + e.button, e, true); });
  uIOhook.on('mouseup', (e) => { if (e.button >= 4) fire('Mouse' + e.button, e, false); });
  try { uIOhook.start(); } catch (e) { console.warn('uiohook failed to start', e.message); hook = null; hookKeys = null; }
}
const toAccel = (c) => String(c || '').split('+').map((k) => ({ Ctrl: 'CommandOrControl', Meta: 'Super', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Escape: 'Esc' }[k] || k)).join('+');
ipcMain.handle('hotkeys:set', (_e, map) => {
  binds = {}; held.clear();
  for (const [act, combo] of Object.entries(map || {})) binds[act] = parseCombo(combo);
  globalShortcut.unregisterAll(); ctlShortcut();
  startHook();
  if (hook && hookKeys) return { mode: 'global', ptt: true, mouse: true };
  for (const [act, combo] of Object.entries(map || {})) {
    if (!combo || act === 'ptt' || /^Mouse/.test(combo)) continue;
    try { globalShortcut.register(toAccel(combo), () => win?.webContents.send('hotkey', act, true)); } catch (e) { console.warn('hotkey', combo, e.message); }
  }
  return { mode: 'shortcut', ptt: false, mouse: false };
});
// Clips: hand the page the main screen so it can keep a rolling recording without the share picker
ipcMain.handle('clip:screen', async () => { try { const s = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } }); return s[0]?.id || null; } catch { return null; } });

// Game activity (Windows): look for a running game every 20s and tell the page
const { execFile } = require('child_process');
const GAME_DIRS = [/[\\/]steamapps[\\/]common[\\/]([^\\/]+)/i, /[\\/]Epic Games[\\/]([^\\/]+)/i, /[\\/]Riot Games[\\/]([^\\/]+)/i, /[\\/]XboxGames[\\/]([^\\/]+)/i,
  /[\\/]Ubisoft Game Launcher[\\/]games[\\/]([^\\/]+)/i, /[\\/]EA Games[\\/]([^\\/]+)/i, /[\\/]GOG Galaxy[\\/]Games[\\/]([^\\/]+)/i, /[\\/]Rockstar Games[\\/]([^\\/]+)/i, /[\\/](?:Program Files[^\\/]*)[\\/]((?:Call of Duty|Overwatch|Diablo[^\\/]*|World of Warcraft|Hearthstone|Minecraft[^\\/]*))/i];
const KNOWN = { robloxplayerbeta: 'Roblox', 'minecraft.windows': 'Minecraft', 'fortniteclient-win64-shipping': 'Fortnite', 'valorant-win64-shipping': 'VALORANT', 'league of legends': 'League of Legends',
  r5apex: 'Apex Legends', r5apex_dx12: 'Apex Legends', cs2: 'Counter-Strike 2', gta5: 'GTA V', gta5_enhanced: 'GTA V', rocketleague: 'Rocket League', overwatch: 'Overwatch 2', 'cod': 'Call of Duty', destiny2: 'Destiny 2',
  eldenring: 'Elden Ring', dota2: 'Dota 2', rainbowsix: 'Rainbow Six Siege', rainbowsix_vulkan: 'Rainbow Six Siege', 'marvel-win64-shipping': 'Marvel Rivals', 'fallguys_client_game': 'Fall Guys', 'among us': 'Among Us',
  'deadbydaylight-win64-shipping': 'Dead by Daylight', 'rdr2': 'Red Dead Redemption 2', 'cyberpunk2077': 'Cyberpunk 2077', 'terraria': 'Terraria', 'stardew valley': 'Stardew Valley', 'osu!': 'osu!', 'lethal company': 'Lethal Company',
  'palworld-win64-shipping': 'Palworld', 'helldivers2': 'Helldivers 2', 'thefinals': 'THE FINALS', 'repo': 'R.E.P.O.', 'phasmophobia': 'Phasmophobia', 'warframe.x64': 'Warframe', 'pubg': 'PUBG', 'tslgame': 'PUBG', 'genshinimpact': 'Genshin Impact' };
const SKIP_EXE = /launcher|crash|helper|update|setup|install|unins|cef|webhelper|easyanticheat|eac|beservice|battleye|overlay|redist|vc_|dxsetup|socialclub|bootstrap|service|server|reporter|subprocess|unitycrash|^steam$/i;
const SKIP_DIR = /^(launcher|riot client|steamworks shared|directx|epic online services|common redist|epic games launcher|vcredist)$/i;
let lastGame = null, customGames = {}, lastProcs = [];
const pretty = (x) => x.replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim();
// apps that go fullscreen but aren't games
const NOT_GAMES = /^(explorer|chrome|msedge|firefox|opera|brave|vivaldi|huddle|electron|vlc|mpc-hc64|mpc-hc|wmplayer|potplayermini64|obs64|obs|discord|spotify|applicationframehost|systemsettings|powerpnt|winword|excel|teams|ms-teams|zoom|code|devenv|steamwebhelper|steam|epicgameslauncher|riotclientux|battle\.net|textinputhost|searchhost|startmenuexperiencehost|lockapp|shellexperiencehost|photos|microsoft\.photos|netflix|mspaint|notepad|snippingtool|screenclippinghost|taskmgr|cmd|powershell|windowsterminal|wt|claude|chatgpt|copilot|notion|slack|obsidian|figma|photoshop|illustrator|afterfx|premiere pro|adobe premiere pro|resolve|blender|unity|unrealeditor|fusion360|acad|bambustudio|cura|prusaslicer|onenote|outlook|olk|msaccess|acrobat|acrord32|sumatrapdf|zoom|webex|skype|whatsapp|telegram|signal|messenger|teams|mstsc|vmware|virtualbox|vmconnect|parsecd|moonlight|sunshine|steam|epicgameslauncher|eadesktop|ubisoftconnect|upc|battle\.net|galaxyclient|medal|outplayed|overwolf|nvidia app|nvcontainer|amdrsserv|radeonsoftware|armourycrate|msedgewebview2|widgets|phoneexperiencehost|xboxpcapp|gamebar|huddle)$/i;
// a nice name for an app: its product name, unless that's generic (Java, Unity, ...), then its window title
const GENERIC_PRODUCT = /^(microsoft|windows)|java|platform se|runtime|unity|unreal|engine|launcher|bootstrap|electron|node\.js|python/i;
function appName(p) {
  const t = (p.title || '').replace(/\*/g, '').replace(/\s+v?\d+(\.\d+)+.*$/i, '').replace(/\s+[-–|:].*$/, '').trim();
  return pretty(p.product && !GENERIC_PRODUCT.test(p.product) ? p.product : t || p.exe).slice(0, 60);
}
// Discord's public list of detectable games (tens of thousands of .exe names). Downloaded on the user's PC, cached, refreshed every 3 days.
const GENERIC_EXE = /^(game|games|launcher|start|client|app|main|play|javaw|java|python|pythonw|node|run|bin|win64|x64|setup|unitycrashhandler64|ue4game-win64-shipping)$/;
let GAME_DB = {};
function buildDb(list) {
  const db = {};
  for (const a of list || []) for (const e of a.executables || []) {
    if (e.os && e.os !== 'win32' || e.is_launcher) continue;
    const full = String(e.name || '').toLowerCase().replace(/\\/g, '/').replace(/^>/, ''); if (!full) continue;
    const base = full.split('/').pop().replace(/\.exe$/, ''); if (!base) continue;
    const hasPath = full.includes('/'); if (!hasPath && GENERIC_EXE.test(base)) continue;
    (db[base] ||= []).push(hasPath ? [String(a.name).slice(0, 60), full] : [String(a.name).slice(0, 60)]);
  }
  return db;
}
function dbMatch(exe, p) {
  const c = GAME_DB[exe]; if (!c) return null;
  const path = (p || '').toLowerCase().replace(/\\/g, '/');
  for (const [name, suffix] of c) if (suffix ? path.endsWith('/' + suffix) || path.endsWith(suffix) : true) return name;
  return null;
}
async function loadGameDb() {
  const file = path.join(app.getPath('userData'), 'detectable.json');
  try { GAME_DB = JSON.parse(fs.readFileSync(file, 'utf8')); } catch {}
  let age = Infinity; try { age = Date.now() - fs.statSync(file).mtimeMs; } catch {}
  if (age < 3 * 864e5 && Object.keys(GAME_DB).length) return;
  try {
    const r = await fetch('https://discord.com/api/v9/applications/detectable', { headers: { 'User-Agent': 'Huddle' } });
    if (!r.ok) return; const db = buildDb(await r.json());
    if (Object.keys(db).length > 1000) { GAME_DB = db; fs.writeFileSync(file, JSON.stringify(db)); scanGames(); }
  } catch {}
}
function pickGame(list) {
  let best = null;
  for (const p of list) {
    const n = p.exe.toLowerCase();
    // only count something as "playing" while it has a real open window: games often leave a hidden process running after you quit
    if (!p.title && !p.fg) continue;
    let game = customGames[n] || KNOWN[n] || dbMatch(n.replace(/\.exe$/, ''), p.path) || null; let score = p.mem; const listed = !!game;
    if (!game && p.path && !SKIP_EXE.test(n)) { for (const re of GAME_DIRS) { const m = re.exec(p.path); if (m && !SKIP_DIR.test(m[1])) { game = pretty(m[1]); break; } } if (game && p.mem < 120e6) game = null; }
    // anything running fullscreen in front (that isn't a browser/video player/etc.) is almost certainly a game
    if (!game && p.full && !NOT_GAMES.test(n) && !/\\windows\\/i.test(p.path)) { game = appName(p); score = 1e15; }
    if (listed) score += customGames[n] ? 1e16 : 1e14;
    if (game && (!best || score > best.score)) best = { game: game.slice(0, 60), score };
  }
  return best?.game || null;
}
function helperExe() { return appAudioExe(); }
function listProcs(cb) {
  if (fs.existsSync(helperExe())) {
    execFile(helperExe(), ['procs'], { windowsHide: true, timeout: 8000, maxBuffer: 16e6 }, (err, out) => {
      if (err) return listProcsPs(cb);
      cb(String(out).split(/\r?\n/).filter(Boolean).map((l) => { const [pid, exe, path, mem, title, product, fg, full] = l.split('|'); return { pid: +pid, exe: exe || '', path: path || '', mem: +mem || 0, title: title || '', product: product || '', fg: fg === '1', full: full === '1' }; }));
    });
  } else listProcsPs(cb);
}
function listProcsPs(cb) {
  const cmd = "Get-Process | ForEach-Object { \"$($_.ProcessName)|$($_.Path)|$($_.WorkingSet64)|$($_.MainWindowTitle)\" }";
  execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', cmd], { windowsHide: true, timeout: 15000, maxBuffer: 16e6 }, (err, out) => {
    if (err) return cb([]);
    cb(String(out).split(/\r?\n/).filter(Boolean).map((l) => { const [exe, path, mem, title] = l.split('|'); return { exe: exe || '', path: path || '', mem: +mem || 0, title: title || '', product: '', fg: false, full: false }; }));
  });
}
let scanning = false;
function scanGames() {
  if (process.platform !== 'win32' || !win || scanning) return; scanning = true;
  listProcs((list) => {
    scanning = false; lastProcs = list;
    const g = pickGame(list);
    if (g !== lastGame) { lastGame = g; win?.webContents.send('game', g); }
  });
}
ipcMain.on('games:custom', (_e, map) => { customGames = {}; for (const [k, v] of Object.entries(map || {})) if (typeof v === 'string') customGames[String(k).toLowerCase()] = v.slice(0, 60); scanGames(); });
// running apps with a window, for the "Add it!" list
ipcMain.handle('games:running', () => new Promise((resolve) => listProcs((list) => {
  const seen = new Set();
  resolve(list.filter((p) => p.path && (p.title || p.full) && !/\\windows\\/i.test(p.path) && !/^(huddle|electron|explorer)$/i.test(p.exe))
    .sort((a, b) => b.mem - a.mem).filter((p) => { const k = p.exe.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; })
    .slice(0, 40).map((p) => ({ exe: p.exe, name: appName(p), title: p.title.slice(0, 80) })));
})));
ipcMain.on('game:get', (e) => { e.returnValue = lastGame; });
app.whenReady().then(() => { if (process.platform === 'win32') { loadGameDb(); setTimeout(scanGames, 3000); setInterval(scanGames, 6000); setInterval(loadGameDb, 6 * 36e5); } });

// Voice command: "Huddle, clip it" via Windows' built-in offline speech recognizer (System.Speech)
let voiceProc = null;
const VOICE_PS = `
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
try { $r = New-Object System.Speech.Recognition.SpeechRecognitionEngine([System.Globalization.CultureInfo]'en-US') } catch { $r = New-Object System.Speech.Recognition.SpeechRecognitionEngine }
$c = New-Object System.Speech.Recognition.Choices
$c.Add([string[]]@('huddle clip it','huddle clip that','hey huddle clip it','huddle clip this','huddle clip'))
$gb = New-Object System.Speech.Recognition.GrammarBuilder; $gb.Append($c)
$g = New-Object System.Speech.Recognition.Grammar($gb); $g.Name = 'cmd'; $r.LoadGrammar($g)
$wb = New-Object System.Speech.Recognition.GrammarBuilder; $wb.AppendWildcard()
$w = New-Object System.Speech.Recognition.Grammar($wb); $w.Name = 'other'; $r.LoadGrammar($w)
$r.SetInputToDefaultAudioDevice()
[Console]::Out.WriteLine('READY'); [Console]::Out.Flush()
while ($true) {
  $res = $r.Recognize([TimeSpan]::FromSeconds(30))
  if ($res -and $res.Grammar.Name -eq 'cmd' -and $res.Confidence -ge 0.55) { [Console]::Out.WriteLine('CLIP ' + $res.Confidence); [Console]::Out.Flush() }
}`;
ipcMain.handle('voicecmd:set', (_e, on) => {
  if (process.platform !== 'win32') return { ok: false, reason: 'windows-only' };
  if (!on) { try { voiceProc?.kill(); } catch {} voiceProc = null; return { ok: true }; }
  if (voiceProc) return { ok: true };
  try {
    const { spawn } = require('child_process');
    const enc = Buffer.from(VOICE_PS, 'utf16le').toString('base64');
    const p = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', enc], { windowsHide: true });
    voiceProc = p; let buf = '';
    p.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (line.startsWith('CLIP')) win?.webContents.send('voicecmd', 'clip'); else if (line === 'READY') win?.webContents.send('voicecmd', 'ready'); } });
    p.stderr.on('data', (d) => console.warn('voicecmd', String(d).slice(0, 300)));
    p.on('exit', () => { if (voiceProc === p) { voiceProc = null; win?.webContents.send('voicecmd', 'stopped'); } });
    return { ok: true };
  } catch (e) { return { ok: false, reason: e.message }; }
});

// ---- app audio for screen share (Windows per-process loopback helper) ----
let appAudioProc = null;
function appAudioExe() { return app.isPackaged ? path.join(process.resourcesPath, 'app.asar.unpacked', 'bin', 'appaudio.exe') : path.join(__dirname, 'bin', 'appaudio.exe'); }
function stopAppAudio() { const p = appAudioProc; appAudioProc = null; if (p) { try { p.stdin.end(); } catch {} setTimeout(() => { try { p.kill(); } catch {} }, 500); } }
let appAudioStatus = null, shareAudioMode = 'smart';
function startHelper(plan) {
  return new Promise((resolve) => {
    stopAppAudio();
    const { spawn } = require('child_process');
    let p; try { p = spawn(appAudioExe(), [plan.mode, plan.arg], { windowsHide: true }); } catch (e) { return resolve({ ok: false, reason: e.message }); }
    appAudioProc = p; let settled = false, errText = '';
    const done = (r) => { if (!settled) { settled = true; if (!r.ok) { try { p.kill(); } catch {} if (appAudioProc === p) appAudioProc = null; } resolve(r); } };
    p.stdout.on('data', (chunk) => { if (appAudioProc === p) win?.webContents.send('appaudio:data', chunk); });
    p.stderr.on('data', (d) => {
      const t = String(d); errText = (errText + t).slice(-4000);
      for (const line of t.split(/\r?\n/)) {
        const m = /^SOURCES (.*)\|SKIPPED (.*)$/.exec(line.trim());
        if (m && appAudioProc === p) win?.webContents.send('appaudio:sources', { sources: m[1] ? m[1].split(',') : [], skipped: m[2] ? m[2].split(',') : [] });
      }
      if (/READY/.test(t)) done({ ok: true, mode: plan.mode }); if (/(^|\n)ERROR/.test(t)) done({ ok: false, reason: t.trim().split('\n').pop() });
    });
    p.on('error', (e) => done({ ok: false, reason: e.message }));
    p.on('exit', (code) => { if (appAudioProc === p) { appAudioProc = null; win?.webContents.send('appaudio:ended'); } done({ ok: false, reason: (errText.trim().split('\n').pop() || 'exited ' + code) }); });
    setTimeout(() => done({ ok: false, reason: 'timeout' }), 7000);
  });
}
ipcMain.handle('appaudio:start', () => { const r = appAudioStatus; appAudioStatus = null; return r && r.ok && appAudioProc ? r : { ok: false, reason: r ? r.reason : 'no-plan', noEcho: !!r?.noEcho }; });
ipcMain.on('appaudio:mode', (_e, m) => { shareAudioMode = m === 'classic' ? 'classic' : 'smart'; });
ipcMain.on('appaudio:stop', () => stopAppAudio());

app.on('will-quit', () => { try { voiceProc?.kill(); } catch {} stopAppAudio();
  globalShortcut.unregisterAll(); try { hook?.uIOhook.stop(); } catch {} });

function createTray() {
  tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'build', 'tray.png')));
  tray.setToolTip('Huddle');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Open Huddle', click: () => { win.show(); win.focus(); } },
    { label: 'Start with Windows', type: 'checkbox', checked: app.getLoginItemSettings().openAtLogin, click: (i) => app.setLoginItemSettings({ openAtLogin: i.checked }) },
    { type: 'separator' },
    { label: 'Quit Huddle', click: () => { quitting = true; app.quit(); } },
  ]));
  tray.on('click', () => { win.isVisible() && win.isFocused() ? win.hide() : (win.show(), win.focus()); });
}

// Auto-update from GitHub releases: downloads quietly, installs when Huddle restarts
function setupUpdates() {
  let updater; try { ({ autoUpdater: updater } = require('electron-updater')); } catch { return; }
  updater.autoDownload = true; updater.autoInstallOnAppQuit = true;
  updater.on('update-downloaded', (info) => win?.webContents.send('update:ready', info?.version || ''));
  updater.on('error', (e) => console.warn('update check failed', e?.message));
  const check = () => updater.checkForUpdates().catch(() => {});
  setTimeout(check, 8000); setInterval(check, 3 * 3600 * 1000);
  ipcMain.on('update:install', () => { quitting = true; updater.quitAndInstall(true, true); });
}
ipcMain.on('app:version', (e) => { e.returnValue = app.getVersion(); });

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  if (app.isPackaged) setupUpdates();
  setupSession();
  createWindow();
  createTray();
});
app.on('before-quit', () => { quitting = true; });
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

// ---- Pass the controller: a friend watching your stream plays your game with their keyboard and mouse ----
let lastShare = null, ctlProc = null;
function ctlShortcut() { if (!ctlProc) return; try { globalShortcut.register('CommandOrControl+Shift+F12', () => { stopCtl(); win?.webContents.send('ctl:stopped', 'hotkey'); }); } catch {} }
function stopCtl() { const p = ctlProc; ctlProc = null; try { globalShortcut.unregister('CommandOrControl+Shift+F12'); } catch {} if (p) { try { p.stdin.write('x\n'); p.stdin.end(); } catch {} setTimeout(() => { try { p.kill(); } catch {} }, 400); } }
ipcMain.handle('ctl:start', () => {
  if (process.platform !== 'win32') return { ok: false, reason: 'Windows only' };
  if (!lastShare) return { ok: false, reason: 'not sharing' };
  if (!fs.existsSync(appAudioExe())) return { ok: false, reason: 'helper missing' };
  stopCtl();
  const { spawn } = require('child_process');
  let p; try { p = spawn(appAudioExe(), ['input'], { windowsHide: true }); } catch (e) { return { ok: false, reason: e.message }; }
  ctlProc = p;
  p.on('exit', () => { if (ctlProc === p) { ctlProc = null; win?.webContents.send('ctl:stopped', 'exit'); } });
  p.on('error', () => {});
  if (lastShare.id.startsWith('window:')) p.stdin.write(`win ${lastShare.id.split(':')[1]}\n`);
  else {
    const { screen } = require('electron');
    const ds = screen.getAllDisplays(); const d = ds.find((x) => String(x.id) === String(lastShare.displayId)) || screen.getPrimaryDisplay();
    const r = screen.dipToScreenRect ? screen.dipToScreenRect(null, d.bounds) : { x: d.bounds.x * d.scaleFactor, y: d.bounds.y * d.scaleFactor, width: d.bounds.width * d.scaleFactor, height: d.bounds.height * d.scaleFactor };
    p.stdin.write(`area ${Math.round(r.x)} ${Math.round(r.y)} ${Math.round(r.width)} ${Math.round(r.height)}\n`);
  }
  ctlShortcut();
  return { ok: true };
});
ipcMain.on('ctl:stop', () => stopCtl());
ipcMain.on('ctl:input', (_e, lines) => { if (!ctlProc || typeof lines !== 'string' || lines.length > 4000) return; if (!/^[a-z0-9 .\-\n]*$/i.test(lines)) return; try { ctlProc.stdin.write(lines.endsWith('\n') ? lines : lines + '\n'); } catch {} });
app.on('will-quit', () => stopCtl());
