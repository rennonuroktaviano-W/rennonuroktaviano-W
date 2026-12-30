// Draws a Pac-Man board from real GitHub contributions, as one animated SVG per theme.
// In GitHub Actions: GITHUB_TOKEN and LOGIN are set, and the data comes from the GitHub API.
// Locally: node pacman.mjs days.json, where the file holds [{ "date": "2026-01-01", "count": 3 }, ...].
import { readFileSync, writeFileSync } from 'node:fs';

const WEEKS = 20, CELL = 40, SPEED = 7.5; // cells per second
const X0 = 60, Y0 = 118, W = X0 * 2 + (WEEKS - 1) * CELL, H = Y0 + 6 * CELL + 62;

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

// 5x5 arcade lettering, so the picture needs no font
const FONT = Object.fromEntries(Object.entries({
  A: '01110100011111110001 10001', B: '11110100011111010001 11110', C: '01111100001000010000 01111', D: '11110100011000110001 11110',
  E: '11111100001111010000 11111', K: '10001100101110010010 10001', L: '10000100001000010000 11111', O: '01110100011000110001 01110',
  R: '11110100011111010010 10001', S: '01111100000111000001 11110', T: '11111001000010000100 00100', W: '10001100011010111011 10001',
  Y: '10001010100010000100 00100', 0: '01110100111010111001 01110', 1: '00100011000010000100 01110', 2: '11110000010111010000 11111',
  3: '11110000010111000001 11110', 4: '10001100011111100001 00001', 5: '11111100001111000001 11110', 6: '01110100001111010001 01110',
  7: '11111000010001000100 00100', 8: '01110100010111010001 01110', 9: '01110100010111100001 01110', ' ': '0'.repeat(25), ',': '00000000000000000100 01000',
}).map(([k, v]) => [k, v.replace(' ', '')]));
const textWidth = (s, p) => s.length * 6 * p - p;
const text = (s, x, y, p) => 'M' + [...s].flatMap((c, i) => [...FONT[c]].flatMap((b, k) => b === '1' ? [`${x + (i * 6 + k % 5) * p} ${y + Math.floor(k / 5) * p}h${p}v${p}h-${p}z`] : [])).join('M');

const THEMES = {
  dark: { bg: '#0d1117', wall: '#2f6bff', wall2: '#173a94', dot: '#6e7b91', ink: '#ffffff', soft: '#22e0ff', eye: '#ffffff', levels: ['#0f7f94', '#12b5cf', '#22e0ff', '#ff5fd2'] },
  light: { bg: '#ffffff', wall: '#2456e6', wall2: '#b9caff', dot: '#8c96a6', ink: '#14203a', soft: '#0b6fae', eye: '#ffffff', levels: ['#8fe3f0', '#35c3dc', '#0b8fb0', '#e0309f'] },
};

function draw(days, theme) {
  const t = THEMES[theme];
  const last = new Date(days.at(-1).date + 'T00:00:00Z'), cols = [];
  const by = new Map(days.map(d => [d.date, d.count]));
  const start = new Date(last); start.setUTCDate(start.getUTCDate() - last.getUTCDay() - (WEEKS - 1) * 7);
  for (let i = 0; i < WEEKS * 7; i++) {
    const d = new Date(start); d.setUTCDate(d.getUTCDate() + i);
    cols.push({ c: Math.floor(i / 7), r: i % 7, count: by.get(d.toISOString().slice(0, 10)) ?? 0, future: d > last });
  }
  const top = Math.max(1, ...cols.map(d => d.count)), total = cols.reduce((n, d) => n + d.count, 0);
  const level = n => Math.min(3, Math.floor(Math.sqrt(n / top) * 4));

  // the route: every row, turning at each end, entering and leaving through the tunnels
  const x = c => X0 + c * CELL, y = r => Y0 + r * CELL, far = WEEKS - 1;
  let route = `M${x(-5)} ${y(0)}`;
  for (let r = 0; r < 7; r++) route += `H${r % 2 ? x(0) : x(far)}` + (r < 6 ? `V${y(r + 1)}` : '');
  route += `H${x(far + 8)}`;
  const length = 5 + 7 * far + 6 + 8, dur = length / SPEED;
  const reach = ({ c, r }) => (5 + r * (far + 1) + (r % 2 ? far - c : c)) / length;

  const pellets = cols.filter(d => !d.future).map(d => {
    const k = Math.max(0, reach(d) - 0.35 / length).toFixed(4);
    const eat = `<animate attributeName="opacity" values="1;0;1" keyTimes="0;${k};.985" calcMode="discrete" dur="${dur.toFixed(2)}s" repeatCount="indefinite"/>`;
    if (!d.count) return `<circle cx="${x(d.c)}" cy="${y(d.r)}" r="3.4" fill="${t.dot}">${eat}</circle>`;
    const l = level(d.count), s = 15 + l * 4;
    return `<rect x="${x(d.c) - s / 2}" y="${y(d.r) - s / 2}" width="${s}" height="${s}" rx="${4 + l}" fill="${t.levels[l]}">${eat}</rect>`;
  }).join('');

  // the score climbs as each row is cleared
  const rows = [0]; for (let r = 0; r < 7; r++) rows.push(rows[r] + cols.filter(d => d.r === r).reduce((n, d) => n + d.count, 0));
  const ends = rows.map((_, r) => r === 0 ? 0 : (5 + r * (far + 1) - 1) / length);
  const fmt = n => n.toLocaleString('en-US');
  const score = rows.map((n, i) => {
    const a = ends[i].toFixed(4), b = (ends[i + 1] ?? 1).toFixed(4);
    const anim = i === 0 ? `values="1;0" keyTimes="0;${b}"` : i === 7 ? `values="0;1" keyTimes="0;${a}"` : `values="0;1;0" keyTimes="0;${a};${b}"`;
    return `<path d="${text(fmt(n), 176, 26, 5)}" fill="${t.ink}" opacity="${i === 7 ? 1 : 0}"><animate attributeName="opacity" ${anim} calcMode="discrete" dur="${dur.toFixed(2)}s" repeatCount="indefinite"/></path>`;
  }).join('');
  const best = `BEST DAY ${fmt(Math.max(...cols.map(d => d.count)))}`, note = `LAST ${WEEKS} WEEKS`;

  const move = (lag, turn) => `<animateMotion path="${route}" dur="${dur.toFixed(2)}s" begin="${lag.toFixed(2)}s" repeatCount="indefinite" calcMode="linear"${turn ? ' rotate="auto"' : ''}/>`;
  const mouth = a => { const c = (16 * Math.cos(a)).toFixed(1), s = (16 * Math.sin(a)).toFixed(1); return `M0 0L${c} ${-s}A16 16 0 1 0 ${c} ${s}z`; };
  const pac = `<g><path fill="#ffd60a" d="${mouth(.7)}"><animate attributeName="d" values="${mouth(.75)};${mouth(.03)};${mouth(.75)}" dur=".28s" repeatCount="indefinite"/></path>${move(0, true)}</g>`;
  const skirt = k => `M-15 15V-1A15 15 0 0 1 15 -1V15${k ? 'L10 10L5 15L0 10L-5 15L-10 10z' : 'L12 11L7.500 15L2.500 11L-2.500 15L-7.500 11L-12 15z'}`;
  const ghosts = ['#ff3b3b', '#ff8ad8', '#19d8f0', '#ff9f2e'].map((c, i) => `<g transform="translate(-100 0)"><g><path fill="${c}" d="${skirt(1)}"><animate attributeName="d" values="${skirt(1)};${skirt(0)}" calcMode="discrete" dur=".3s" repeatCount="indefinite"/></path><circle cx="-5.500" cy="-3" r="4.600" fill="#fff"/><circle cx="6.500" cy="-3" r="4.600" fill="#fff"/><circle cx="-4" cy="-2" r="2.300" fill="#1b2a8f"/><circle cx="8" cy="-2" r="2.300" fill="#1b2a8f"/></g></g>`
    .replace('<g transform="translate(-100 0)"><g>', '<g><g>').replace(/<\/g><\/g>$/, `</g>${move((2.1 + i * 1.05) / SPEED - dur, false)}</g>`)).join('');

  const bx = 14, by0 = Y0 - 34, bw = W - 28, bh = 6 * CELL + 68, exit = y(6), enter = y(0);
  const wall = (o, c, w) => { const l = bx + o, rr = bx + bw - o, tt = by0 + o, b = by0 + bh - o, q = o ? 5 : 14; return `<path d="M${l} ${enter + 20}V${b - q}a${q} ${q} 0 0 0 ${q} ${q}H${rr - q}a${q} ${q} 0 0 0 ${q} ${-q}V${exit + 20}M${rr} ${exit - 20}V${tt + q}a${q} ${q} 0 0 0 ${-q} ${-q}H${l + q}a${q} ${q} 0 0 0 ${-q} ${q}V${enter - 20}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`; };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img"><title>Pac-Man eats ${fmt(total)} GitHub contributions from the last ${WEEKS} weeks while four ghosts chase him.</title>
<rect width="${W}" height="${H}" rx="16" fill="${t.bg}"/><path d="${text('SCORE', 16, 26, 5)}" fill="${t.soft}"/>${score}<path d="${text(best, W - 16 - textWidth(best, 5), 26, 5)}" fill="${t.levels[3]}"/><path d="${text(note, W / 2 - textWidth(note, 3) / 2, 60, 3)}" fill="${t.dot}"/>
${wall(0, t.wall, 3.5)}${wall(7, t.wall2, 2)}${pellets}${ghosts}${pac}</svg>\n`;
}

const days = await load();
const out = new URL('../../assets/', import.meta.url);
for (const theme of Object.keys(THEMES)) writeFileSync(new URL(`pacman-${theme}.svg`, out), draw(days, theme));
console.log(`${days.length} days, ${days.reduce((n, d) => n + d.count, 0)} contributions`);
