// Huddle board games: rules shared by the server (which checks every move) and the app (which shows legal moves).
// Each game: { name, emoji, min, max, init(n), move(state, seat, m) -> new state (throws on an illegal move), result(state) }
// result() -> null while playing, or { winner: seat | null, draw: bool, scores?: [...], line?: [...] }
import { Chess } from './vendor/chess.js';

const bad = (msg) => { const e = new Error(msg); e.userError = true; throw e; };
const clone = (x) => JSON.parse(JSON.stringify(x));

// ---------- Tic-Tac-Toe ----------
const TTT_LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const ttt = {
  name: 'Tic-Tac-Toe', emoji: '❌', min: 2, max: 2, pieces: true,
  init: () => ({ b: Array(9).fill(null), turn: 0 }),
  move(st, seat, m) {
    const i = Number(m?.i);
    if (!(i >= 0 && i < 9) || st.b[i] !== null) bad('Pick an empty square');
    const s = clone(st); s.b[i] = seat; s.turn = 1 - seat; s.last = i; return s;
  },
  result(st) {
    for (const l of TTT_LINES) { const v = st.b[l[0]]; if (v !== null && v === st.b[l[1]] && v === st.b[l[2]]) return { winner: v, line: l }; }
    return st.b.every((x) => x !== null) ? { winner: null, draw: true } : null;
  },
};

// ---------- Connect Four ----------
const C4W = 7, C4H = 6;
const c4 = {
  name: 'Connect Four', emoji: '🔴', min: 2, max: 2, pieces: true,
  init: () => ({ b: Array(C4W * C4H).fill(null), turn: 0 }),
  move(st, seat, m) {
    const c = Number(m?.c); if (!(c >= 0 && c < C4W)) bad('Pick a column');
    let r = -1; for (let y = C4H - 1; y >= 0; y--) if (st.b[y * C4W + c] === null) { r = y; break; }
    if (r < 0) bad('That column is full');
    const s = clone(st); s.b[r * C4W + c] = seat; s.turn = 1 - seat; s.last = r * C4W + c; return s;
  },
  result(st) {
    const at = (x, y) => (x >= 0 && x < C4W && y >= 0 && y < C4H ? st.b[y * C4W + x] : undefined);
    for (let y = 0; y < C4H; y++) for (let x = 0; x < C4W; x++) {
      const v = at(x, y); if (v === null) continue;
      for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
        const line = [0, 1, 2, 3].map((k) => [x + dx * k, y + dy * k]);
        if (line.every(([a, b]) => at(a, b) === v)) return { winner: v, line: line.map(([a, b]) => b * C4W + a) };
      }
    }
    return st.b.every((x) => x !== null) ? { winner: null, draw: true } : null;
  },
};

// ---------- Chess (rules by chess.js) ----------
const chess = {
  name: 'Chess', emoji: '♟️', min: 2, max: 2,
  init: () => ({ fen: new Chess().fen(), turn: 0, sans: [] }),
  move(st, seat, m) {
    const c = new Chess(st.fen);
    if ((c.turn() === 'w' ? 0 : 1) !== seat) bad('Not your turn');
    let mv; try { mv = c.move({ from: String(m?.from), to: String(m?.to), promotion: /^[qrbn]$/.test(m?.promotion || '') ? m.promotion : 'q' }); } catch { mv = null; }
    if (!mv) bad('That move isn’t allowed');
    return { fen: c.fen(), turn: c.turn() === 'w' ? 0 : 1, sans: [...(st.sans || []), mv.san].slice(-400), last: { from: mv.from, to: mv.to }, check: c.inCheck() };
  },
  result(st) {
    const c = new Chess(st.fen);
    if (c.isCheckmate()) return { winner: c.turn() === 'w' ? 1 : 0, how: 'checkmate' };
    if (c.isStalemate()) return { winner: null, draw: true, how: 'stalemate' };
    if (c.isInsufficientMaterial()) return { winner: null, draw: true, how: 'not enough pieces to win' };
    if (c.isThreefoldRepetition()) return { winner: null, draw: true, how: 'repetition' };
    if (c.isDraw()) return { winner: null, draw: true, how: '50-move rule' };
    return null;
  },
  legal(st, square) { try { return new Chess(st.fen).moves({ square, verbose: true }).map((m) => m.to); } catch { return []; } },
};

// ---------- Checkers (American rules: forced jumps, multi-jumps, kings; crowning ends the move) ----------
// board: 64 cells, null | 0 | 1 (men) | 2 | 3 (kings for seat 0 / seat 1). Seat 0 starts at the bottom and moves up.
const ck = {
  name: 'Checkers', emoji: '⚫', min: 2, max: 2,
  init() { const b = Array(64).fill(null); for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if ((r + c) % 2 === 1) { if (r < 3) b[r * 8 + c] = 1; if (r > 4) b[r * 8 + c] = 0; } return { b, turn: 0, chain: null }; },
  owner: (p) => (p === null ? null : p % 2),
  king: (p) => p !== null && p >= 2,
  dirs(p) { if (ck.king(p)) return [[-1, -1], [-1, 1], [1, -1], [1, 1]]; return ck.owner(p) === 0 ? [[-1, -1], [-1, 1]] : [[1, -1], [1, 1]]; },
  movesFrom(b, i) {
    const p = b[i]; if (p === null) return { jumps: [], steps: [] };
    const r = Math.floor(i / 8), c = i % 8, jumps = [], steps = [];
    for (const [dr, dc] of ck.dirs(p)) {
      const r1 = r + dr, c1 = c + dc, r2 = r + 2 * dr, c2 = c + 2 * dc;
      if (r1 < 0 || r1 > 7 || c1 < 0 || c1 > 7) continue;
      const mid = b[r1 * 8 + c1];
      if (mid === null) steps.push(r1 * 8 + c1);
      else if (ck.owner(mid) !== ck.owner(p) && r2 >= 0 && r2 <= 7 && c2 >= 0 && c2 <= 7 && b[r2 * 8 + c2] === null) jumps.push(r2 * 8 + c2);
    }
    return { jumps, steps };
  },
  allMoves(st, seat) {
    const out = [];
    const froms = st.chain !== null && st.chain !== undefined ? [st.chain] : st.b.map((p, i) => (ck.owner(p) === seat ? i : -1)).filter((i) => i >= 0);
    let anyJump = false;
    for (const f of froms) { const { jumps } = ck.movesFrom(st.b, f); for (const t of jumps) { out.push({ from: f, to: t, jump: true }); anyJump = true; } }
    if (anyJump || (st.chain !== null && st.chain !== undefined)) return out;
    for (const f of froms) for (const t of ck.movesFrom(st.b, f).steps) out.push({ from: f, to: t, jump: false });
    return out;
  },
  move(st, seat, m) {
    const from = Number(m?.from), to = Number(m?.to);
    const mv = ck.allMoves(st, seat).find((x) => x.from === from && x.to === to);
    if (!mv) bad(ck.allMoves(st, seat).some((x) => x.jump) ? 'You have to jump when you can' : 'That move isn’t allowed');
    const s = clone(st); const p = s.b[from]; s.b[from] = null; s.b[to] = p; s.last = { from, to };
    if (mv.jump) { const r = (Math.floor(from / 8) + Math.floor(to / 8)) / 2, c = ((from % 8) + (to % 8)) / 2; s.b[r * 8 + c] = null; }
    const row = Math.floor(to / 8); let crowned = false;
    if (!ck.king(p) && ((seat === 0 && row === 0) || (seat === 1 && row === 7))) { s.b[to] = p + 2; crowned = true; }
    if (mv.jump && !crowned && ck.movesFrom(s.b, to).jumps.length) { s.chain = to; s.turn = seat; }
    else { s.chain = null; s.turn = 1 - seat; }
    return s;
  },
  result(st) {
    const has = [0, 1].map((seat) => st.b.some((p) => ck.owner(p) === seat));
    if (!has[0]) return { winner: 1, how: 'no pieces left' }; if (!has[1]) return { winner: 0, how: 'no pieces left' };
    if (!ck.allMoves(st, st.turn).length) return { winner: 1 - st.turn, how: 'no moves left' };
    return null;
  },
  legal(st, i) { return ck.allMoves(st, st.turn).filter((m) => m.from === i).map((m) => m.to); },
};

// ---------- Reversi ----------
const DIRS8 = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
const rv = {
  name: 'Reversi', emoji: '⚪', min: 2, max: 2,
  init() { const b = Array(64).fill(null); b[27] = 1; b[28] = 0; b[35] = 0; b[36] = 1; return { b, turn: 0 }; },
  flips(b, i, seat) {
    if (b[i] !== null) return [];
    const r = Math.floor(i / 8), c = i % 8, out = [];
    for (const [dr, dc] of DIRS8) {
      const run = []; let y = r + dr, x = c + dc;
      while (y >= 0 && y < 8 && x >= 0 && x < 8 && b[y * 8 + x] === 1 - seat) { run.push(y * 8 + x); y += dr; x += dc; }
      if (run.length && y >= 0 && y < 8 && x >= 0 && x < 8 && b[y * 8 + x] === seat) out.push(...run);
    }
    return out;
  },
  canMove: (b, seat) => b.some((_, i) => rv.flips(b, i, seat).length > 0),
  move(st, seat, m) {
    const i = Number(m?.i); const f = i >= 0 && i < 64 ? rv.flips(st.b, i, seat) : [];
    if (!f.length) bad('That square doesn’t flip anything');
    const s = clone(st); s.b[i] = seat; for (const k of f) s.b[k] = seat; s.last = i;
    s.turn = rv.canMove(s.b, 1 - seat) ? 1 - seat : seat; s.passed = s.turn === seat ? 1 - seat : null;
    return s;
  },
  result(st) {
    if (rv.canMove(st.b, 0) || rv.canMove(st.b, 1)) return null;
    const n = [0, 1].map((s) => st.b.filter((x) => x === s).length);
    return n[0] === n[1] ? { winner: null, draw: true, scores: n } : { winner: n[0] > n[1] ? 0 : 1, scores: n };
  },
  legal(st) { return st.b.map((_, i) => i).filter((i) => rv.flips(st.b, i, st.turn).length); },
};

// ---------- Dots & Boxes (2–4 players, 4×4 boxes) ----------
const DB = 4;
const db = {
  name: 'Dots & Boxes', emoji: '🔲', min: 2, max: 4,
  init: (n) => ({ h: Array((DB + 1) * DB).fill(null), v: Array(DB * (DB + 1)).fill(null), box: Array(DB * DB).fill(null), turn: 0, n: n || 2 }),
  boxDone(s, r, c) { return s.h[r * DB + c] !== null && s.h[(r + 1) * DB + c] !== null && s.v[r * (DB + 1) + c] !== null && s.v[r * (DB + 1) + c + 1] !== null; },
  move(st, seat, m) {
    const t = m?.t, r = Number(m?.r), c = Number(m?.c);
    const s = clone(st); let idx;
    if (t === 'h' && r >= 0 && r <= DB && c >= 0 && c < DB) idx = r * DB + c;
    else if (t === 'v' && r >= 0 && r < DB && c >= 0 && c <= DB) idx = r * (DB + 1) + c;
    else bad('Pick a line');
    if (s[t][idx] !== null) bad('That line is taken');
    s[t][idx] = seat; s.last = { t, r, c };
    const near = t === 'h' ? [[r - 1, c], [r, c]] : [[r, c - 1], [r, c]];
    let scored = false;
    for (const [br, bc] of near) if (br >= 0 && br < DB && bc >= 0 && bc < DB && s.box[br * DB + bc] === null && db.boxDone(s, br, bc)) { s.box[br * DB + bc] = seat; scored = true; }
    s.turn = scored ? seat : (seat + 1) % s.n;
    return s;
  },
  result(st) {
    if (st.box.some((x) => x === null)) return null;
    const scores = Array.from({ length: st.n }, (_, i) => st.box.filter((x) => x === i).length);
    const top = Math.max(...scores); const win = scores.map((x, i) => (x === top ? i : -1)).filter((i) => i >= 0);
    return win.length > 1 ? { winner: null, draw: true, scores } : { winner: win[0], scores };
  },
};

export const GAMES = { ttt, c4, chess, ck, rv, db };
export const DB_SIZE = DB;
export const C4_SIZE = [C4W, C4H];
export { Chess as ChessLib } from './vendor/chess.js';
