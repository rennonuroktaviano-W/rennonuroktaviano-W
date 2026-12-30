// Plays a full game of Pac-Man on a maze filled with real GitHub contributions,
// then saves the match as one looping animated SVG.
// In GitHub Actions: GITHUB_TOKEN and LOGIN are set, and the data comes from the GitHub API.
// Locally: node pacman.mjs days.json, where the file holds [{ "date": "2026-01-01", "count": 3 }, ...].
import { readFileSync, writeFileSync } from 'node:fs';

const WEEKS = 20, COLS = 47, ROWS = 15, MID = 23, T = 20; // maze size in tiles, tile size in px
const PAC = 9.5, SCARED = 5, EYES = 20; // speeds in tiles per second
const FRIGHT = 5.5, READY = 1.4, OUTRO = 2.4; // seconds
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const key = (x, y) => y * 100 + x;

async function load() {
  if (process.argv[2]) return JSON.parse(readFileSync(process.argv[2], 'utf8'));
  const query = `query($login:String!){user(login:$login){contributionsCollection{contributionCalendar{weeks{contributionDays{date contributionCount}}}}}}`;
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { authorization: `bearer ${process.env.GITHUB_TOKEN}`, 'content-type': 'application/json' },
    body: JSON.stringify({ query, variables: { login: process.env.LOGIN } }),
  });
  const body = await res.json();
  if (!res.ok || body.errors || !body.data?.user) throw new Error(`GitHub API: ${res.status} ${JSON.stringify(body.errors ?? body)}`);
  return body.data.user.contributionsCollection.contributionCalendar.weeks
    .flatMap(w => w.contributionDays.map(d => ({ date: d.date, count: d.contributionCount })));
}

const random = seed => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// ---------- the maze: mirrored, no dead ends, a ghost house in the middle ----------
function buildMaze(seed) {
  const rnd = random(seed), wall = new Set(), segs = [], island = new Map();
  const line = (x1, y1, x2, y2) => { for (let x = Math.min(x1, x2); x <= Math.max(x1, x2); x++) for (let y = Math.min(y1, y2); y <= Math.max(y1, y2); y++) wall.add(key(x, y)); segs.push([x1, y1, x2, y2]); };
  line(0, 0, 46, 0); line(0, 14, 46, 14);
  for (const x of [0, 46]) { line(x, 0, x, 6); line(x, 8, x, 14); }
  line(20, 6, 22, 6); line(24, 6, 26, 6); line(20, 8, 26, 8); line(20, 6, 20, 8); line(26, 6, 26, 8);
  const inHouse = (x, y) => x >= 20 && x <= 26 && y >= 6 && y <= 8;
  const pillars = [];
  for (let x = 2; x <= 44; x += 2) for (let y = 2; y <= 12; y += 2) if (!inHouse(x, y)) { island.set(key(x, y), new Set([key(x, y)])); wall.add(key(x, y)); if (x < MID) pillars.push([x, y]); }
  const exits = (x, y) => DIRS.filter(([dx, dy]) => !wall.has(key(x + dx, y + dy))).length;
  const join = (x, y, dx, dy, limit) => {
    const a = key(x, y), nx = x + 2 * dx, ny = y + 2 * dy, b = key(nx, ny), wx = x + dx, wy = y + dy;
    if (!island.has(b) || island.get(a) === island.get(b) || island.get(a).size + island.get(b).size > limit) return false;
    const sides = dx ? [[wx, wy - 1], [wx, wy + 1]] : [[wx - 1, wy], [wx + 1, wy]];
    if (sides.some(([p, q]) => exits(p, q) <= 2)) return false;
    const all = new Set([...island.get(a), ...island.get(b)]); for (const k of all) island.set(k, all);
    line(x, y, nx, ny); return true;
  };
  for (const limit of [3, 4, 5]) for (const [x, y] of pillars.map(p => [rnd(), p]).sort((a, b) => a[0] - b[0]).map(p => p[1])) {
    if (island.get(key(x, y)).size > (limit === 3 ? 1 : 2)) continue;
    for (const [dx, dy] of DIRS.map(d => [rnd() - (d[0] ? .12 : 0), d]).sort((a, b) => a[0] - b[0]).map(d => d[1])) {
      if (join(x, y, dx, dy, limit)) { if (x + 2 * dx < MID) join(46 - x, y, -dx, dy, limit); break; }
    }
  }
  const single = [...new Set(island.values())].filter(i => i.size === 1).length;
  return { wall, segs, single };
}
function maze() {
  let best; for (let s = 1; s <= 400; s++) { const m = buildMaze(s); if (!best || m.single < best.single) best = m; if (!best.single) break; }
  const { wall, segs } = best, open = new Map();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (!wall.has(key(x, y)) && !(y >= 6 && y <= 8 && x >= 20 && x <= 26)) open.set(key(x, y), [x, y]);
  const step = (x, y, [dx, dy]) => { let nx = x + dx; if (nx < 0) nx = COLS - 1; if (nx >= COLS) nx = 0; return open.has(key(nx, y + dy)) ? [nx, y + dy] : null; };
  const near = new Map([...open].map(([k, [x, y]]) => [k, DIRS.map((d, i) => { const n = step(x, y, d); return n && { k: key(...n), x: n[0], y: n[1], d: i }; }).filter(Boolean)]));
  const from = k0 => { const d = new Map([[k0, 0]]), q = [k0]; for (const k of q) for (const n of near.get(k)) if (!d.has(n.k)) { d.set(n.k, d.get(k) + 1); q.push(n.k); } return d; };
  return { segs, open, near, dist: new Map([...open.keys()].map(k => [k, from(k)])) };
}

// ---------- the match ----------
const HOME = key(MID, 5), START = key(MID, 11);
function play(m, cells, seed, speed) {
  const rnd = random(seed), left = new Map(), power = new Set(), jitter = new Map();
  for (const [k, [x, y]] of m.open) { if (k !== START && x > 0 && x < COLS - 1) left.set(k, 1); jitter.set(k, rnd() * 3); }
  for (const c of cells) if (c.power) power.add(c.k);
  const eaten = new Map(), popups = [], who = i => ({ i, track: [], states: [] });
  const pac = { ...who(-1), k: START, x: MID, y: 11, d: 0, v: PAC, turns: [] };
  const ghosts = [[MID, 5, READY], [MID, 7, READY + 1], [21, 7, READY + 3], [25, 7, READY + 5]].map(([x, y, at], i) => ({ ...who(i), x, y, k: key(x, y), d: i % 2 ? 0 : 2, at, state: i ? 'house' : 'hunt' }));
  let scared = -1, close = 0, samples = 0, fixed = 0;
  const go = (e, x, y, d, v) => { e.px = e.nx; e.py = e.ny; e.nx = x; e.ny = y; e.d = d; e.t0 = e.t1; e.t1 = e.t0 + 1 / v; };
  for (const e of [pac, ...ghosts]) { e.nx = e.x; e.ny = e.y; e.px = e.x; e.py = e.y; e.t0 = 0; e.t1 = e.at ?? READY; e.track.push([0, e.x, e.y]); e.state && e.states.push([0, 'hunt']); }
  // a step across the tunnel is drawn as a slide off one side and in from the other
  const log = (e, wrap) => { if (wrap) { const s = e.nx === 0 ? COLS - 1 : 0; e.track.push([e.t0, e.px, e.py], [(e.t0 + e.t1) / 2, s ? COLS - .5 : -.5, e.py], [(e.t0 + e.t1) / 2, s ? -.5 : COLS - .5, e.py]); } e.track.push([e.t1, e.nx, e.ny]); };
  const at = (e, t) => { if (Math.abs(e.nx - e.px) > 1) return t < (e.t0 + e.t1) / 2 ? [e.px, e.py] : [e.nx, e.ny]; const f = Math.min(1, Math.max(0, (t - e.t0) / (e.t1 - e.t0 || 1))); return [e.px + (e.nx - e.px) * f, e.py + (e.ny - e.py) * f]; };

  const threat = t => { // when could a hunting ghost reach each tile?
    const when = new Map();
    for (const g of ghosts) {
      if (g.state !== 'hunt' || !m.open.has(key(g.nx, g.ny))) continue;
      const k0 = key(g.nx, g.ny), seen = new Map([[k0, 0]]), q = [k0]; let first = true;
      for (const k of q) { for (const n of m.near.get(k)) if (!(first && n.d === (g.d + 2) % 4) && !seen.has(n.k)) { seen.set(n.k, seen.get(k) + 1); q.push(n.k); } first = false; if (seen.get(k) > 26) break; }
      for (const [k, d] of seen) { const a = g.t1 - t + d / speed; if (!(when.get(k) <= a)) when.set(k, a); }
      const back = key(g.px, g.py); if (m.open.has(back)) when.set(back, Math.min(when.get(back) ?? 9, .05));
    }
    return when;
  };
  const think = t => {
    const k0 = key(pac.nx, pac.ny), when = threat(t), seen = new Map([[k0, { d: 0, first: null }]]), q = [k0], room = new Map();
    for (const k of q) { const s = seen.get(k); for (const n of m.near.get(k)) { if (seen.has(n.k)) continue; const d = s.d + 1; if (d / PAC + .13 >= (when.get(n.k) ?? 99)) continue; const first = s.first ?? n; seen.set(n.k, { d, first }); room.set(first.d, (room.get(first.d) ?? 0) + 1); q.push(n.k); } }
    if (seen.size === 1) return m.near.get(k0).map(n => [when.get(n.k) ?? 99, n]).sort((a, b) => b[0] - a[0])[0][1];
    const tail = Math.min(99, ...ghosts.filter(g => g.state === 'hunt' && m.open.has(key(g.nx, g.ny))).map(g => m.dist.get(k0).get(key(g.nx, g.ny))));
    let best = null, cost = 1e9;
    for (const [k, s] of seen) {
      if (!s.first) continue; let c = 1e9;
      if (left.has(k)) c = s.d + jitter.get(k) + (power.has(k) ? (tail < 7 && scared < t ? -14 : 26) : 0);
      for (const g of ghosts) if (g.state === 'scared' && key(g.nx, g.ny) === k && s.d / (PAC - SCARED) < scared - t + 1) c = Math.min(c, s.d - 22);
      if (c > 1e8) continue;
      if (room.get(s.first.d) < 10) c += 30;
      if (s.first.d === (pac.d + 2) % 4) c += 1.5;
      if (c < cost) { cost = c; best = s.first; }
    }
    return best ?? [...seen.values()].find(s => s.first).first;
  };
  const hunt = (g, t) => {
    const k0 = key(g.nx, g.ny), P = key(pac.nx, pac.ny);
    if (!m.open.has(k0)) { // inside the house, heading out
      if (g.nx !== MID) return [g.nx + Math.sign(MID - g.nx), g.ny, g.nx < MID ? 0 : 2];
      return [MID, g.ny - 1, 3];
    }
    if (g.state === 'eyes') { if (k0 === HOME) return [MID, 6, 1]; const n = m.near.get(k0).reduce((a, b) => m.dist.get(HOME).get(b.k) < m.dist.get(HOME).get(a.k) ? b : a); return [n.x, n.y, n.d]; }
    const ways = m.near.get(k0).filter(n => n.d !== (g.d + 2) % 4 || g.turn); g.turn = false;
    if (g.state === 'scared') { const w = ways[Math.floor(rnd() * ways.length)]; return [w.x, w.y, w.d]; }
    let goal = P;
    if (g.i === 1 || g.i === 2) { let k = P, x = pac.nx, y = pac.ny; for (let i = 0; i < (g.i === 1 ? 4 : 8); i++) { const n = m.near.get(k).find(n => n.d === pac.d) ?? (g.i === 2 && m.near.get(k).find(n => n.d !== (pac.d + 2) % 4)); if (!n) break; k = n.k; } goal = k; if (m.dist.get(k0).get(P) < 5) goal = P; }
    if (g.i === 3 && m.dist.get(k0).get(P) < 6 && Math.floor(t / 4) % 2) goal = key(1, 13);
    const D = m.dist.get(goal), busy = new Set(ghosts.filter(o => o !== g && o.state === 'hunt').flatMap(o => [key(o.nx, o.ny), key(o.px, o.py)]));
    const cost = n => D.get(n.k) + (busy.has(n.k) && D.get(n.k) > 0 ? 7 : 0), w = ways.reduce((a, b) => cost(b) < cost(a) ? b : a); return [w.x, w.y, w.d];
  };
  const eat = t => {
    const k = key(pac.nx, pac.ny); if (!left.delete(k)) return; eaten.set(k, t);
    if (power.has(k)) { scared = t + FRIGHT; if (cells.find(c => c.k === k).count) popups.push([t, pac.nx, pac.ny, k]); for (const g of ghosts) if ((g.state === 'hunt' || g.state === 'scared') && m.open.has(key(g.nx, g.ny))) { g.state = 'scared'; g.turn = true; g.states.push([t, 'scared'], [t + FRIGHT - 1.4, 'blink']); } }
  };
  for (let t = 0; t < 110; t += 1 / 60) {
    while (pac.t1 <= t) {
      eat(pac.t1); if (!left.size) { const end = pac.t1; for (const e of [pac, ...ghosts]) { const [x, y] = at(e, end); e.track = e.track.filter(p => p[0] < end); e.track.push([end, x, y]); } return { end, eaten, popups, pac, ghosts, fixed, chase: close / samples }; }
      const n = think(pac.t1), wrap = Math.abs(n.x - pac.nx) > 1; if (n.d !== pac.d || !pac.turns.length) pac.turns.push([pac.t1, n.d]); go(pac, n.x, n.y, n.d, PAC); log(pac, wrap);
    }
    for (const g of ghosts) {
      if (g.state === 'scared' && scared <= t) { g.state = 'hunt'; g.states.push([scared, 'hunt']); }
      while (g.t1 <= t) {
        if (g.state === 'house') { g.state = 'hunt'; g.track.push([g.t1, g.nx, g.ny]); }
        if (g.state === 'eyes' && g.nx === MID && g.ny === 7) { g.state = 'hunt'; g.states.push([g.t1, 'hunt']); }
        let [x, y, d] = g.state === 'eyes' && !m.open.has(key(g.nx, g.ny)) ? [MID, g.ny + 1, 1] : hunt(g, t);
        const wrap = Math.abs(x - g.nx) > 1; go(g, x, y, d, g.state === 'eyes' ? EYES : g.state === 'scared' ? SCARED : speed); log(g, wrap);
      }
      const [a, b] = at(g, t), [c, d] = at(pac, t), gap = Math.hypot(a - c, b - d);
      if (gap < .75 && t > READY) { if (g.state === 'hunt') return null; if (g.state === 'scared') { g.state = 'eyes'; g.states = g.states.filter(s => s[0] <= t); g.states.push([t, 'eyes']); popups.push([t, c, d, 'bug']); fixed++; } }
    }
    samples++; close += ghosts.some(g => g.state === 'hunt' && m.open.has(key(g.nx, g.ny)) && m.dist.get(key(pac.nx, pac.ny)).get(key(g.nx, g.ny)) < 7) ? 1 : 0;
  }
  return null;
}

// 5x5 arcade lettering, so the picture needs no font
const FONT = Object.fromEntries(Object.entries({
  A: '01110100011111110001 10001', B: '11110100011111010001 11110', C: '01111100001000010000 01111', D: '11110100011000110001 11110',
  E: '11111100001111010000 11111', K: '10001100101110010010 10001', L: '10000100001000010000 11111', O: '01110100011000110001 01110',
  R: '11110100011111010010 10001', S: '01111100000111000001 11110', T: '11111001000010000100 00100', W: '10001100011010111011 10001',
  Y: '10001010100010000100 00100', 0: '01110100111010111001 01110', 1: '00100011000010000100 01110', 2: '11110000010111010000 11111',
  3: '11110000010111000001 11110', 4: '10001100011111100001 00001', 5: '11111100001111000001 11110', 6: '01110100001111010001 01110',
  7: '11111000010001000100 00100', 8: '01110100010111010001 01110', 9: '01110100010111100001 01110', F: '11111100001111010000 10000', G: '01111100001001110001 01111', I: '11111001000010000100 11111', M: '10001110111010110001 10001',
  N: '10001110011010110011 10001', U: '10001100011000110001 01110', X: '10001010100010001010 10001', '+': '00000001000111000100 00000', '!': '00100001000010000000 00100', ' ': '0'.repeat(25),
}).map(([k, v]) => [k, v.replace(' ', '')]));
const textWidth = (s, p) => s.length * 6 * p - p;
const text = (s, x, y, p) => 'M' + [...s].flatMap((c, i) => [...FONT[c]].flatMap((b, k) => b === '1' ? [`${x + (i * 6 + k % 5) * p} ${y + Math.floor(k / 5) * p}h${p}v${p}h-${p}z`] : [])).join('M');

const COLORS = ['#ff3b3b', '#ff8ad8', '#19e3ff', '#ffa02e'], GREENS = ['#1f8a3d', '#2fb457', '#4be07a', '#9bffb5'];

function draw(m, cells, g) {
  const X0 = 20, Y0 = 62, W = COLS * T + 20, H = Y0 + ROWS * T + 6, total = g.end + OUTRO, dur = `dur="${total.toFixed(2)}s" repeatCount="indefinite"`;
  const px = x => +(X0 - 10 + (x + .5) * T).toFixed(1), py = y => +(Y0 + (y + .5) * T).toFixed(1), kt = t => +(Math.min(t, total) / total).toFixed(5);
  const steps = (attr, list) => { const l = list.filter((p, i) => !i || p[1] !== list[i - 1][1]); return l.length < 2 ? '' : `<animate attributeName="${attr}" calcMode="discrete" values="${l.map(p => p[1]).join(';')}" keyTimes="${l.map(p => kt(p[0])).join(';')}" ${dur}/>`; };
  const move = track => {
    const p = []; for (const q of track) { const a = p.at(-2), b = p.at(-1); if (b && Math.abs(q[0] - b[0]) < 1e-6 && q[1] === b[1] && q[2] === b[2]) continue; if (a && b[0] > a[0] && q[0] > b[0] && Math.abs((b[1] - a[1]) / (b[0] - a[0]) - (q[1] - b[1]) / (q[0] - b[0])) < .02 && Math.abs((b[2] - a[2]) / (b[0] - a[0]) - (q[2] - b[2]) / (q[0] - b[0])) < .02) p.pop(); p.push(q); }
    p.push([total, p.at(-1)[1], p.at(-1)[2]]);
    return `<animateTransform attributeName="transform" type="translate" values="${p.map(q => `${px(q[1])} ${py(q[2])}`).join(';')}" keyTimes="${p.map(q => kt(q[0])).join(';')}" ${dur}/>`;
  };
  const byKey = new Map(cells.map(c => [c.k, c])), top = Math.max(1, ...cells.map(c => c.count));
  const pellets = [...g.eaten].map(([k, t]) => {
    const [x, y] = m.open.get(k), c = byKey.get(k), gone = `<animate attributeName="opacity" calcMode="discrete" values="1;0" keyTimes="0;${kt(t)}" ${dur}/>`;
    if (c?.power) return `<g transform="translate(${px(x)} ${py(y)})"><g>${gone}<circle r="13" fill="#ff5fd2" opacity=".3"><animate attributeName="r" values="9;15;9" dur=".8s" repeatCount="indefinite"/></circle><circle r="8" fill="#ff8fe0"/><circle cx="-2.500" cy="-2.500" r="2.500" fill="#fff"/></g></g>`;
    if (!c?.count) return `<circle cx="${px(x)}" cy="${py(y)}" r="2" fill="#ffc9a3">${gone}</circle>`;
    const l = Math.min(3, Math.floor(Math.sqrt(c.count / top) * 4)), s = 9 + l * 1.6;
    return `<rect x="${(px(x) - s / 2).toFixed(1)}" y="${(py(y) - s / 2).toFixed(1)}" width="${s.toFixed(1)}" height="${s.toFixed(1)}" rx="2.500" fill="${GREENS[l]}">${gone}</rect>`;
  }).join('');

  const walls = m.segs.map(([a, b, c, d]) => `M${px(a)} ${py(b)}L${px(c)} ${py(d)}`).join(''), flash = [0, 1, 2, 3].flatMap(i => [[g.end + .3 + i * .4, '#ffffff'], [g.end + .5 + i * .4, '#2b62ff']]);
  const wall = `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${walls}" stroke="#2b62ff" stroke-width="15" opacity=".22"/><path d="${walls}" stroke="#2b62ff" stroke-width="10">${steps('stroke', [[0, '#2b62ff'], ...flash])}</path><path d="${walls}" stroke="#070b1e" stroke-width="6"/><path d="M${px(22) + 4} ${py(6)}H${px(24) - 4}" stroke="#ff9ee0" stroke-width="4"/></g>`;

  const digits = (x, n, events) => Array.from({ length: n }, (_, i) => { // an odometer: each wheel jumps to its digit
    const pow = 10 ** (n - 1 - i), list = [[0, 0]]; for (const [t, v] of events) list.push([t, Math.floor(v / pow) % 10]);
    const l = list.filter((p, j) => !j || p[1] !== list[j - 1][1]), strip = Array.from({ length: 10 }, (_, d) => text(String(d), 0, d * 40, 4)).join('');
    return `<g transform="translate(${x + i * 24} 18)" clip-path="url(#d)"><g>${l.length > 1 ? `<animateTransform attributeName="transform" type="translate" calcMode="discrete" values="${l.map(p => `0 ${-p[1] * 40}`).join(';')}" keyTimes="${l.map(p => kt(p[0])).join(';')}" ${dur}/>` : ''}<path fill="#fff" d="${strip}"/></g></g>`;
  }).join('');
  let sum = 0; const score = [...g.eaten].sort((a, b) => a[1] - b[1]).filter(([k]) => byKey.get(k)?.count).map(([k, t]) => [t, sum += byKey.get(k).count]);
  let n = 0; const bugs = g.popups.filter(p => p[3] === 'bug').map(p => [p[0], ++n]);
  const label = `LAST ${WEEKS} WEEKS`, right = 'BUGS FIXED', rx = W - 20 - 44 - 10 - textWidth(right, 4);
  const hud = `<path fill="#22e0ff" d="${text('SCORE', 20, 18, 4)}"/>${digits(20 + textWidth('SCORE', 4) + 12, 4, score)}<path fill="#ff8fe0" d="${text(right, rx, 18, 4)}"/>${digits(W - 20 - 44, 2, bugs)}<path fill="#7f8db0" d="${text(label, W / 2 - textWidth(label, 3) / 2, 21, 3)}"/>`;

  const mouth = a => { const c = (14 * Math.cos(a)).toFixed(1), s = (14 * Math.sin(a)).toFixed(1); return `M-2 0L${c} ${-s}A14 14 0 1 0 ${c} ${s}z`; };
  const pac = `<g>${steps('opacity', [[0, 1], [g.end + 2, 0]])}${move(g.pac.track)}<g><animateTransform attributeName="transform" type="rotate" calcMode="discrete" values="0;${g.pac.turns.map(t => t[1] * 90).join(';')}" keyTimes="0;${g.pac.turns.map(t => kt(t[0])).join(';')}" ${dur}/><circle r="19" fill="#ffd60a" opacity=".14"/><path fill="#ffd60a" d="${mouth(.7)}"><animate attributeName="d" values="${mouth(.8)};${mouth(.04)};${mouth(.8)}" dur=".24s" repeatCount="indefinite"/></path></g></g>`;
  const skirt = k => `M-13 13V-1A13 13 0 0 1 13 -1V13${k ? 'L8.700 9L4.300 13L0 9L-4.300 13L-8.700 9z' : 'L10.800 10L6.500 13L2.200 10L-2.200 13L-6.500 10L-10.800 13z'}`;
  const wave = `<animate attributeName="d" values="${skirt(1)};${skirt(0)}" calcMode="discrete" dur=".26s" repeatCount="indefinite"/>`;
  const ghost = e => {
    const on = f => e.states.map(([t, s]) => [t, f(s)]), looks = []; let last = -1; // pupils follow the direction of travel
    for (let i = 1; i < e.track.length; i++) { const [t0, a, b] = e.track[i - 1], [t1, c, d] = e.track[i]; if (t1 <= t0 || (a === c && b === d) || Math.abs(c - a) > 2) continue; const k = c > a ? 0 : d > b ? 1 : c < a ? 2 : 3; if (k !== last) looks.push([t0, k]); last = k; }
    const L = [[2.4, 0], [0, 2.6], [-2.4, 0], [0, -2.6]];
    return `<g>${steps('opacity', [[0, 1], [g.end + .2, 0]])}${move(e.track)}<path fill="${COLORS[e.i]}" d="${skirt(1)}">${wave}${steps('opacity', on(s => s === 'hunt' ? 1 : 0))}</path>`
      + `<g>${steps('opacity', on(s => s === 'scared' || s === 'blink' ? 0 : 1))}<ellipse cx="-5" cy="-3" rx="3.900" ry="4.600" fill="#fff"/><ellipse cx="5" cy="-3" rx="3.900" ry="4.600" fill="#fff"/><g><animateTransform attributeName="transform" type="translate" calcMode="discrete" values="0 0;${looks.map(l => L[l[1]].join(' ')).join(';')}" keyTimes="0;${looks.map(l => kt(l[0])).join(';')}" ${dur}/><circle cx="-5" cy="-3" r="2.200" fill="#1b2a8f"/><circle cx="5" cy="-3" r="2.200" fill="#1b2a8f"/></g></g>`
      + `<g opacity="0">${steps('opacity', on(s => s === 'scared' || s === 'blink' ? 1 : 0))}<path fill="#2438ff" d="${skirt(1)}">${wave}</path><g opacity="0">${steps('opacity', on(s => s === 'blink' ? 1 : 0))}<path fill="#f4f6ff" d="${skirt(1)}">${wave}<animate attributeName="opacity" calcMode="discrete" values="1;0" dur=".4s" repeatCount="indefinite"/></path></g><path d="M-7 6L-4.500 3.500L-2 6L0 3.500L2 6L4.500 3.500L7 6" fill="none" stroke="#ffb8a0" stroke-width="1.800"/><circle cx="-4" cy="-3" r="2" fill="#ffb8a0"/><circle cx="4" cy="-3" r="2" fill="#ffb8a0"/></g></g>`;
  };
  const pop = g.popups.map(([t, x, y, k]) => { const s = k === 'bug' ? 'FIXED' : `+${byKey.get(k).count}`, w = textWidth(s, 3), cx = Math.min(W - w / 2 - 16, Math.max(w / 2 + 16, px(x))), d = text(s, +(cx - w / 2).toFixed(1), py(y) - 32, 3); return `<g opacity="0">${steps('opacity', [[0, 0], [t, 1], [Math.min(t + 1.1, total - .05), 0]])}<path d="${d}" stroke="#070b1e" stroke-width="5"/><path d="${d}" fill="${k === 'bug' ? '#22e0ff' : '#ff8fe0'}"/></g>`; }).join('');
  const sign = (s, y, fill, a, b, on) => { const w = textWidth(s, 4), d = text(s, W / 2 - w / 2, y, 4); return `<g opacity="${on ? 1 : 0}">${steps('opacity', a ? [[0, 0], [a, 1], [b, 0]] : [[0, 1], [b, 0]])}<path d="${d}" stroke="#070b1e" stroke-width="10"/><path d="${d}" fill="${fill}"/></g>`; };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img"><title>A game of Pac-Man on a maze filled with ${sum} GitHub contributions from the last ${WEEKS} weeks. Four ghosts hunt him until he grabs a power pellet and hunts them back.</title>
<defs><clipPath id="c"><rect x="10" y="${Y0 - 10}" width="${COLS * T}" height="${ROWS * T + 10}"/></clipPath><clipPath id="d"><rect width="20" height="20"/></clipPath></defs><rect width="${W}" height="${H}" rx="18" fill="#070b1e"/>${hud}
${wall}<g>${pellets}</g><g clip-path="url(#c)">${g.ghosts.map(ghost).reverse().join('')}${pac}</g>${pop}${sign('READY!', py(9) - 10, '#ffd60a', 0, READY)}${sign('ALL BUGS FIXED', py(9) - 10, '#4be07a', g.end + .3, total - .05)}</svg>\n`;
}

// ---------- put it together ----------
const days = await load(), lastDay = new Date(days.at(-1).date + 'T00:00:00Z'), counts = new Map(days.map(d => [d.date, d.count])), cells = [];
for (let i = 0; i < WEEKS * 7; i++) {
  const d = new Date(lastDay); d.setUTCDate(d.getUTCDate() - lastDay.getUTCDay() - (WEEKS - 1) * 7 + i);
  const w = Math.floor(i / 7), x = 1 + w * 2 + (w >= WEEKS / 2 ? 6 : 0);
  cells.push({ k: key(x, 1 + (i % 7) * 2), x, y: 1 + (i % 7) * 2, count: d > lastDay ? 0 : counts.get(d.toISOString().slice(0, 10)) ?? 0 });
}
// the best day in each quarter of the board becomes a power pellet
const m = maze();
for (const [a, b] of [[0, 11], [12, 23], [24, 35], [36, 46]]) { const c = cells.filter(c => c.x >= a && c.x <= b).sort((p, q) => q.count - p.count)[0]; c.power = true; }
// play many matches and keep the most dramatic win; slow the ghosts only if nobody survives
let best = null, wins = 0;
for (const speed of [8.8, 8.2, 7.4, 6.5]) for (let seed = 1; !(best && best.speed !== speed) && seed <= 300 && wins < 12; seed++) {
  const g = play(m, cells, seed, speed); if (!g) continue; wins++; g.speed = speed;
  g.rank = g.chase * 60 + g.fixed * 5 - g.end * .6; if (!best || g.rank > best.rank) best = g;
}
if (!best) throw new Error('No winning match found; keeping the previous board');
writeFileSync(new URL('../../assets/pacman.svg', import.meta.url), draw(m, cells, best));
console.log(`${wins} wins, match ${best.end.toFixed(1)}s, ${best.fixed} ghosts eaten, chased ${(best.chase * 100).toFixed(0)}% of the time`);
