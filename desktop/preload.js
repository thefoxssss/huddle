const { contextBridge, ipcRenderer } = require('electron');

let picker = null;
ipcRenderer.on('screen:pick', async (_e, { reqId, sources }) => {
  let choice = null;
  try { choice = picker ? await picker(sources) : (sources[0] ? { id: sources[0].id, audio: false } : null); } catch {}
  ipcRenderer.send('screen:picked', { reqId, choice });
});

contextBridge.exposeInMainWorld('huddleDesktop', {
  version: ipcRenderer.sendSync('app:version'),
  onUpdateReady: (fn) => ipcRenderer.on('update:ready', (_e, v) => fn(String(v || ''))),
  installUpdate: () => ipcRenderer.send('update:install'),
  onPickSource: (fn) => { picker = fn; },
  flash: () => ipcRenderer.send('flash'),
  setBadge: (n) => ipcRenderer.send('badge', Number(n) || 0),
  changeServer: () => ipcRenderer.send('server:change'),
  setServer: (url) => ipcRenderer.send('server:set', String(url)),
  getServer: () => ipcRenderer.invoke('server:get'),
  retry: () => ipcRenderer.send('retry'),
  setHotkeys: (map) => ipcRenderer.invoke('hotkeys:set', map),
  onGame: (fn) => { ipcRenderer.on('game', (_e, g) => fn(g || null)); fn(ipcRenderer.sendSync('game:get') || null); },
  startAppAudio: () => ipcRenderer.invoke('appaudio:start'),
  onAppAudioSources: (fn) => ipcRenderer.on('appaudio:sources', (_e, x) => fn(x)),
  ctlStart: () => ipcRenderer.invoke('ctl:start'),
  ctlStop: () => ipcRenderer.send('ctl:stop'),
  ctlInput: (lines) => ipcRenderer.send('ctl:input', lines),
  onCtlStopped: (fn) => ipcRenderer.on('ctl:stopped', (_e, why) => fn(why)),
  stopAppAudio: () => ipcRenderer.send('appaudio:stop'),
  setShareAudioMode: (m) => ipcRenderer.send('appaudio:mode', m),
  onAppAudio: (fn) => { ipcRenderer.on('appaudio:data', (_e, chunk) => fn(chunk)); },
  onAppAudioEnded: (fn) => ipcRenderer.on('appaudio:ended', () => fn()),
  setVoiceCmd: (on) => ipcRenderer.invoke('voicecmd:set', !!on),
  onVoiceCmd: (fn) => ipcRenderer.on('voicecmd', (_e, ev) => fn(String(ev))),
  setCustomGames: (map) => ipcRenderer.send('games:custom', map || {}),
  runningApps: () => ipcRenderer.invoke('games:running'),
  clipScreenId: () => ipcRenderer.invoke('clip:screen'),
  onHotkey: (fn) => ipcRenderer.on('hotkey', (_e, act, down) => fn(String(act), down !== false)),
});
