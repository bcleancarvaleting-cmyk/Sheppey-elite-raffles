/* Sheppey Elite Raffles – live games: Duck Race, Race Around Sheppey, Elite Banker.
   Shared by the website, the Live Games page and the admin draw studio, so everybody sees exactly the same show.
   The winner is always chosen first by the server's secure random draw – the race is the show, replayed
   identically on every screen from the saved seed and start time. */
(function () {
'use strict';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const gbp = p => '£' + (p / 100).toLocaleString('en-GB', { minimumFractionDigits: p % 100 ? 2 : 0, maximumFractionDigits: 2 });
function prng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const COLORS = ['#ff1f3d', '#1f5bff', '#ffc400', '#19c37d', '#ff7a00', '#b44dff', '#00c2d1', '#ff4fa3', '#9be15d', '#ffffff', '#ff5a36', '#3ddbd9', '#f5a623', '#7b61ff', '#e84393', '#00b894', '#fdcb6e', '#0984e3', '#d63031', '#6c5ce7', '#55efc4', '#fab1a0', '#74b9ff', '#a29bfe', '#ffeaa7'];
const LABEL = { duck: 'Duck', race: 'Car', banker: 'Player', hilo: 'Player', standard: 'Ticket' };
const wait = ms => new Promise(r => setTimeout(r, ms));

// ================= sound (WebAudio, off until the viewer turns it on) =================
const Sound = (() => {
  let ctx = null, on = false;
  try { on = localStorage.getItem('ser_sound') === '1'; } catch {}
  const ac = () => { if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } } if (ctx.state === 'suspended') ctx.resume(); return ctx; };
  function tone(f, d, type = 'sine', vol = 0.15, delay = 0, slide) {
    if (!on) return; const c = ac(); if (!c) return; const t = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + d + 0.05);
  }
  function noise(d, vol = 0.08, delay = 0) {
    if (!on) return; const c = ac(); if (!c) return; const t = c.currentTime + delay;
    const b = c.createBuffer(1, c.sampleRate * d, c.sampleRate), ch = b.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / ch.length);
    const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1400; s.buffer = b; g.gain.value = vol; s.connect(f).connect(g).connect(c.destination); s.start(t);
  }
  return {
    get on() { return on; },
    forceOn() { on = true; },
    unlocked() { const c = ac(); return !!c && c.state === 'running'; },
    unlock() { const c = ac(); if (c && c.state !== 'running') c.resume(); },
    toggle() { on = !on; try { localStorage.setItem('ser_sound', on ? '1' : '0'); } catch {} if (on) { ac(); tone(880, 0.12); } return on; },
    beep() { tone(660, 0.18, 'square', 0.08); },
    go() { tone(523, 0.5, 'sawtooth', 0.09); tone(659, 0.5, 'sawtooth', 0.07); tone(784, 0.6, 'sawtooth', 0.07); },
    tick() { tone(1200 + Math.random() * 300, 0.03, 'square', 0.03); },
    whoosh() { noise(0.35, 0.12); },
    chime(good) { good ? [784, 988, 1319].forEach((f, i) => tone(f, 0.35, 'triangle', 0.1, i * 0.08)) : [330, 262].forEach((f, i) => tone(f, 0.45, 'sawtooth', 0.07, i * 0.15)); },
    ring() { for (let k = 0; k < 2; k++) { tone(400, 0.4, 'sine', 0.12, k * 1.2); tone(450, 0.4, 'sine', 0.1, k * 1.2); tone(400, 0.4, 'sine', 0.12, k * 1.2 + 0.6); tone(450, 0.4, 'sine', 0.1, k * 1.2 + 0.6); } },
    fanfare() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.28, 'triangle', 0.12, i * 0.12)); },
    buzz() { tone(110, 0.6, 'sawtooth', 0.12, 0, 80); },
    drum() { for (let i = 0; i < 14; i++) noise(0.06, 0.05 + i * 0.005, i * 0.11); }
  };
})();
const sndBtn = () => `<button class="gx-snd" type="button" data-gx-snd aria-label="Sound">${Sound.on ? '🔊' : '🔇'}</button>`;
document.addEventListener('click', e => { const b = e.target.closest('[data-gx-snd]'); if (!b) return; const on = Sound.toggle(); document.querySelectorAll('[data-gx-snd]').forEach(x => x.textContent = on ? '🔊' : '🔇'); });

// ================= confetti =================
function confetti(host, n = 140, pal) {
  const cv = document.createElement('canvas'); cv.className = 'gx-confetti'; host.appendChild(cv);
  const r = host.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = r.width * dpr; cv.height = r.height * dpr; const c = cv.getContext('2d'); c.scale(dpr, dpr);
  const cols = pal || ['#ff1f3d', '#1f5bff', '#ffc400', '#ffffff', '#ff5a6e', '#5b8cff'];
  const ps = Array.from({ length: n }, () => ({ x: r.width / 2 + (Math.random() - 0.5) * r.width * 0.4, y: r.height * 0.45, vx: (Math.random() - 0.5) * 14, vy: -Math.random() * 13 - 4, s: 4 + Math.random() * 6, a: Math.random() * 6, va: (Math.random() - 0.5) * 0.4, c: cols[(Math.random() * cols.length) | 0] }));
  let f = 0;
  (function step() {
    c.clearRect(0, 0, r.width, r.height);
    for (const p of ps) { p.x += p.vx; p.y += p.vy; p.vy += 0.32; p.vx *= 0.99; p.a += p.va; c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.fillStyle = p.c; c.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); c.restore(); }
    if (++f < 170 && cv.isConnected) requestAnimationFrame(step); else cv.remove();
  })();
}

// ================= the Isle of Sheppey =================
const W = 1600, H = 1000;
const ISLAND = [[250, 300], [330, 268], [430, 258], [520, 250], [640, 242], [760, 238], [880, 242], [980, 250], [1100, 265], [1200, 300], [1300, 360], [1362, 430], [1372, 505], [1340, 580], [1220, 640], [1080, 672], [950, 690], [820, 700], [690, 705], [560, 700], [460, 688], [385, 662], [330, 650], [300, 622], [272, 560], [250, 480], [236, 400], [238, 340]];
const MAINLAND = [[-60, 802], [120, 792], [250, 800], [334, 796], [420, 790], [600, 796], [800, 790], [1000, 786], [1200, 770], [1350, 742], [1500, 762], [1700, 772]];
const DUCKWAY = [[360, 738], [480, 748], [620, 752], [780, 750], [940, 742], [1090, 724], [1230, 692], [1350, 642], [1420, 560], [1436, 470], [1406, 370], [1330, 290], [1220, 234], [1090, 204], [940, 191], [780, 189], [620, 197], [480, 209], [360, 227], [262, 252], [200, 300], [182, 380], [188, 470], [205, 560], [236, 640], [285, 705]];
const ROAD = [[345, 598], [300, 545], [285, 460], [288, 380], [318, 318], [400, 300], [520, 292], [640, 285], [760, 281], [880, 285], [990, 293], [1110, 311], [1220, 352], [1290, 420], [1305, 500], [1270, 565], [1180, 605], [1060, 628], [930, 645], [800, 654], [670, 658], [545, 652], [450, 638], [390, 622]];
const INTRO = [[328, 990], [329, 930], [330, 870], [331, 810], [333, 750], [335, 700], [339, 648], [345, 598]];
const PLACES = [
  { n: 'Kingsferry Bridge', x: 332, y: 722 }, { n: 'Queenborough', x: 252, y: 505 }, { n: 'Sheerness', x: 268, y: 300 }, { n: 'Minster', x: 520, y: 262 },
  { n: 'Warden Point', x: 1000, y: 255 }, { n: 'Leysdown', x: 1330, y: 400 }, { n: 'Shellness', x: 1345, y: 585 }, { n: 'Harty', x: 1170, y: 650 },
  { n: 'Eastchurch', x: 930, y: 470 }, { n: 'Elmley Marshes', x: 560, y: 690 }, { n: 'the Swale', x: 800, y: 745 }, { n: 'the Sheppey Crossing', x: 405, y: 725 }
];
function catmull(pts, closed, step = 3) {
  const out = [], n = pts.length;
  const P = i => closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), k = Math.max(2, Math.ceil(len / step));
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t;
      out.push([0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
                0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)]);
    }
  }
  if (closed) out.push(out[0].slice()); else out.push(pts[n - 1].slice());
  return out;
}
function mkPath(pts, closed) {
  const p = catmull(pts, closed), cum = [0];
  for (let i = 1; i < p.length; i++) cum.push(cum[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  const len = cum[cum.length - 1];
  return { pts: p, len, at(d) {
    if (closed) d = ((d % len) + len) % len; else d = Math.max(0, Math.min(len, d));
    let lo = 0, hi = cum.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= d) lo = m; else hi = m; }
    const a = p[lo], b = p[hi], f = (d - cum[lo]) / ((cum[hi] - cum[lo]) || 1);
    return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, ang: Math.atan2(b[1] - a[1], b[0] - a[0]) };
  } };
}
let GEO = null;
function geo() {
  if (GEO) return GEO;
  GEO = { island: catmull(ISLAND, true, 4), main: catmull(MAINLAND, false, 4), duck: mkPath(DUCKWAY, true), road: mkPath(ROAD, true), intro: mkPath(INTRO, false) };
  return GEO;
}
const polyPath = (c, pts, close = true) => { c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); if (close) c.closePath(); };

// ---- static scenery, drawn once ----
const SS = 1.6;
let STATIC = {};
function drawBridge(c, part) {
  // Kingsferry lift bridge, crossing the Swale at the west end
  if (part !== 'towers') {
    c.save(); c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 14; c.shadowOffsetY = 6;
    c.fillStyle = '#4b5568'; c.fillRect(318, 632, 30, 176);
    c.shadowColor = 'transparent'; c.fillStyle = '#2b3140'; c.fillRect(322, 632, 22, 176);
    c.strokeStyle = 'rgba(255,255,255,.65)'; c.lineWidth = 1.2; c.setLineDash([7, 7]); c.beginPath(); c.moveTo(333, 636); c.lineTo(333, 805); c.stroke(); c.setLineDash([]);
    c.strokeStyle = '#c9d2e4'; c.lineWidth = 2; c.beginPath(); c.moveTo(319, 632); c.lineTo(319, 808); c.moveTo(347, 632); c.lineTo(347, 808); c.stroke(); c.restore();
    // the Sheppey Crossing, high-level road bridge just to the east
    c.save(); c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 18; c.shadowOffsetY = 10; c.strokeStyle = '#dfe6f3'; c.lineWidth = 12; c.lineCap = 'round';
    c.beginPath(); c.moveTo(392, 652); c.quadraticCurveTo(410, 725, 404, 800); c.stroke(); c.shadowColor = 'transparent';
    c.strokeStyle = '#7d8aa3'; c.lineWidth = 8; c.stroke(); c.restore();
  }
  // the two pairs of lifting towers
  c.save();
  for (const y of [690, 752]) for (const x of [312, 354]) {
    c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 10; c.shadowOffsetX = 5; c.shadowOffsetY = 8;
    c.fillStyle = '#e7ecf5'; c.fillRect(x - 6, y - 6, 12, 12); c.shadowColor = 'transparent';
    c.fillStyle = '#ff1f3d'; c.fillRect(x - 3, y - 3, 6, 6);
  }
  c.strokeStyle = 'rgba(231,236,245,.9)'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(312, 690); c.lineTo(354, 690); c.moveTo(312, 752); c.lineTo(354, 752); c.stroke();
  c.restore();
}
function label(c, text, x, y, size = 13, color = '#fff') {
  c.save(); c.font = `800 ${size}px Inter, system-ui, sans-serif`; const w = c.measureText(text).width + 14;
  c.fillStyle = 'rgba(5,10,28,.72)'; c.beginPath(); c.roundRect ? c.roundRect(x - w / 2, y - size, w, size + 9, 9) : c.rect(x - w / 2, y - size, w, size + 9); c.fill();
  c.fillStyle = color; c.textAlign = 'center'; c.fillText(text, x, y + 1); c.restore();
}
function house(c, x, y, s, col) { c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x + 2, y + 2, s, s * 0.8); c.fillStyle = '#efe6d6'; c.fillRect(x, y, s, s * 0.8); c.fillStyle = col; c.beginPath(); c.moveTo(x - 1, y + 1); c.lineTo(x + s / 2, y - s * 0.45); c.lineTo(x + s + 1, y + 1); c.fill(); }
function town(c, cx, cy, n, r, seed) { const R = prng(seed); for (let i = 0; i < n; i++) house(c, cx + (R() - 0.5) * r * 2, cy + (R() - 0.5) * r, 7 + R() * 4, ['#b5523b', '#8d3b2f', '#6b7a8f', '#a0522d'][(R() * 4) | 0]); }
function buildStatic(mode) {
  if (STATIC[mode]) return STATIC[mode];
  const g = geo(), cv = document.createElement('canvas'); cv.width = W * SS; cv.height = H * SS;
  const c = cv.getContext('2d'); c.scale(SS, SS);
  // sea
  let gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#05285e'); gr.addColorStop(0.55, '#0a3f86'); gr.addColorStop(1, '#0b4a8f'); c.fillStyle = gr; c.fillRect(0, 0, W, H);
  const R = prng(7);
  c.strokeStyle = 'rgba(140,200,255,.08)'; c.lineWidth = 1.2;
  for (let i = 0; i < 260; i++) { const x = R() * W, y = R() * H; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 9, y - 4, x + 18, y); c.stroke(); }
  // shallows
  c.save(); c.lineJoin = 'round';
  for (const [w, a] of [[90, 0.10], [56, 0.14], [30, 0.2]]) { c.strokeStyle = `rgba(56,198,214,${a})`; c.lineWidth = w; polyPath(c, g.island); c.stroke(); polyPath(c, g.main, false); c.stroke(); }
  c.restore();
  // mainland Kent
  c.save(); c.beginPath(); c.moveTo(g.main[0][0], g.main[0][1]); for (const p of g.main) c.lineTo(p[0], p[1]); c.lineTo(1700, 1100); c.lineTo(-60, 1100); c.closePath();
  gr = c.createLinearGradient(0, 780, 0, H); gr.addColorStop(0, '#3f8a46'); gr.addColorStop(1, '#2c6a36'); c.fillStyle = gr; c.fill(); c.clip();
  for (let i = 0; i < 46; i++) { c.fillStyle = `rgba(${R() > .5 ? '210,190,90' : '120,170,80'},${0.12 + R() * 0.14})`; c.save(); c.translate(R() * W, 800 + R() * 200); c.rotate((R() - 0.5) * 0.5); c.fillRect(-40, -18, 60 + R() * 70, 30 + R() * 24); c.restore(); }
  c.restore();
  c.strokeStyle = '#d9c48c'; c.lineWidth = 5; polyPath(c, g.main, false); c.stroke();
  // the island
  c.save(); polyPath(c, g.island); gr = c.createRadialGradient(800, 470, 80, 800, 470, 700); gr.addColorStop(0, '#5aa84f'); gr.addColorStop(1, '#3a8a44'); c.fillStyle = gr;
  c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 22; c.fill(); c.shadowColor = 'transparent'; c.clip();
  for (let i = 0; i < 70; i++) { c.fillStyle = `rgba(${R() > .45 ? '206,196,104' : R() > .5 ? '140,190,90' : '90,150,70'},${0.15 + R() * 0.18})`; c.save(); c.translate(300 + R() * 1050, 280 + R() * 400); c.rotate((R() - 0.5) * 0.8); c.fillRect(-30, -20, 50 + R() * 60, 30 + R() * 30); c.restore(); }
  // Elmley marshes
  c.fillStyle = 'rgba(70,140,140,.35)'; for (let i = 0; i < 40; i++) { c.beginPath(); c.ellipse(470 + R() * 260, 640 + R() * 50, 10 + R() * 18, 4 + R() * 6, 0, 0, 7); c.fill(); }
  c.restore();
  // beaches + Warden cliffs
  c.save(); polyPath(c, g.island); c.strokeStyle = '#e6d39a'; c.lineWidth = 6; c.stroke(); c.restore();
  c.strokeStyle = '#8a5a35'; c.lineWidth = 7; c.beginPath(); c.moveTo(900, 244); c.quadraticCurveTo(1000, 250, 1090, 266); c.stroke();
  // roads (always – the island has them)
  const road = (p, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.lineJoin = c.lineCap = 'round'; polyPath(c, p, false); c.stroke(); };
  if (mode === 'race') {
    road(g.road.pts, 34, '#c8cdd8'); road(g.road.pts, 28, '#2f3440');
    c.save(); c.setLineDash([14, 12]); road(g.road.pts, 1.6, 'rgba(255,255,255,.7)'); c.restore();
    c.save(); c.setLineDash([10, 10]); c.lineDashOffset = 0; road(g.road.pts, 34, 'rgba(255,31,61,.55)'); c.restore(); road(g.road.pts, 28, '#2f3440');
    c.save(); c.setLineDash([14, 12]); road(g.road.pts, 1.6, 'rgba(255,255,255,.7)'); c.restore();
    road(g.intro.pts, 26, '#2f3440'); c.save(); c.setLineDash([12, 10]); road(g.intro.pts, 1.5, 'rgba(255,255,255,.7)'); c.restore();
    // grandstand + pit flags at the start
    c.fillStyle = '#1f2a48'; c.fillRect(366, 560, 46, 22); c.fillStyle = '#ff1f3d'; for (let i = 0; i < 5; i++) c.fillRect(368 + i * 9, 562, 6, 6); c.fillStyle = '#1f5bff'; for (let i = 0; i < 5; i++) c.fillRect(368 + i * 9, 572, 6, 6);
  } else {
    road([[331, 990], [331, 800], [338, 650], [360, 560], [460, 470], [700, 450], [930, 470], [1150, 440], [1290, 420]], 6, 'rgba(60,60,70,.55)');
  }
  // landmarks
  town(c, 380, 352, 22, 34, 11); town(c, 300, 495, 12, 20, 12); town(c, 545, 335, 16, 30, 13); town(c, 1235, 420, 12, 24, 14); town(c, 900, 520, 10, 22, 15); town(c, 335, 905, 14, 30, 16); town(c, 1000, 330, 8, 24, 17);
  // Sheerness clock tower + docks
  c.fillStyle = '#7a8597'; c.fillRect(228, 284, 26, 10); c.strokeStyle = '#ffc400'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(232, 286); c.lineTo(222, 270); c.moveTo(246, 286); c.lineTo(240, 268); c.stroke();
  c.fillStyle = '#e9e3d0'; c.fillRect(330, 336, 7, 16); c.fillStyle = '#2b3a67'; c.beginPath(); c.arc(333.5, 338, 3, 0, 7); c.fill();
  // Minster Abbey
  c.fillStyle = '#d8cbb2'; c.fillRect(560, 345, 22, 12); c.fillRect(560, 333, 7, 14); c.fillStyle = '#8d3b2f'; c.beginPath(); c.moveTo(558, 334); c.lineTo(563.5, 322); c.lineTo(569, 334); c.fill();
  // Leysdown beach huts + wheel
  ['#ff1f3d', '#ffc400', '#1f5bff', '#19c37d', '#ff7a00', '#b44dff', '#fff'].forEach((col, i) => { c.fillStyle = col; c.fillRect(1318 + i * 2.5, 440 + i * 9, 7, 6); });
  c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.beginPath(); c.arc(1270, 470, 13, 0, 7); for (let a = 0; a < 6.28; a += 0.785) { c.moveTo(1270, 470); c.lineTo(1270 + Math.cos(a) * 13, 470 + Math.sin(a) * 13); } c.stroke();
  // Eastchurch airfield
  c.save(); c.translate(860, 470); c.rotate(-0.25); c.fillStyle = '#9aa1ad'; c.fillRect(-60, -5, 120, 10); c.restore();
  c.fillStyle = '#fff'; c.save(); c.translate(905, 452); c.rotate(-0.25); c.fillRect(-9, -1.5, 18, 3); c.fillRect(-2, -8, 4, 16); c.fillRect(-9, -4, 3, 8); c.restore();
  // Harty church
  c.fillStyle = '#d8cbb2'; c.fillRect(1150, 600, 14, 9); c.fillStyle = '#8d3b2f'; c.beginPath(); c.moveTo(1148, 601); c.lineTo(1157, 593); c.lineTo(1166, 601); c.fill();
  // boats at Queenborough + ships off Sheerness
  for (const [x, y, a, s] of [[214, 520, 1.2, 1], [208, 492, 1.4, 1], [222, 545, 1.3, 0.8], [150, 230, 0.5, 2.2], [560, 150, 0.1, 2.6], [1480, 300, 1.8, 1.4]]) {
    c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(2, 2, 10, 3.5, 0, 0, 7); c.fill();
    c.fillStyle = s > 2 ? '#c9302c' : '#f4f6fb'; c.beginPath(); c.ellipse(0, 0, 10, 3.5, 0, 0, 7); c.fill(); c.fillStyle = s > 2 ? '#fff' : '#1f5bff'; c.fillRect(-3, -1.5, 6, 3); c.restore();
  }
  drawBridge(c, 'all');
  // place names
  label(c, 'SHEERNESS', 380, 392, 13); label(c, 'QUEENBOROUGH', 320, 470, 11); label(c, 'MINSTER', 600, 380, 13); label(c, 'WARDEN', 1000, 360, 11); label(c, 'LEYSDOWN', 1215, 470, 12);
  label(c, 'EASTCHURCH', 900, 555, 12); label(c, 'ELMLEY', 600, 625, 11); label(c, 'HARTY', 1120, 580, 11); label(c, 'KINGSFERRY BRIDGE', 238, 765, 11, '#ffd36b');
  label(c, 'THE SWALE', 820, 775, 11, '#bfe3ff'); label(c, 'THAMES ESTUARY', 760, 140, 13, '#bfe3ff'); label(c, 'RIVER MEDWAY', 110, 600, 11, '#bfe3ff'); label(c, 'ISLE OF SHEPPEY', 780, 410, 18, '#fff'); label(c, 'IWADE', 400, 940, 11);
  STATIC[mode] = cv; return cv;
}

// ---- sprites ----
function drawDuck(c, x, y, ang, col, num, t, mine, lead) {
  c.save(); c.translate(x, y + Math.sin(t * 6 + num) * 1.2);
  // wake
  c.save(); c.rotate(ang); c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 1.6;
  for (let k = 1; k < 4; k++) { c.globalAlpha = 0.55 - k * 0.15; c.beginPath(); c.moveTo(-10 - k * 7, -6 - k * 3); c.lineTo(-6, 0); c.lineTo(-10 - k * 7, 6 + k * 3); c.stroke(); }
  c.restore(); c.globalAlpha = 1;
  if (lead || mine) { c.fillStyle = lead ? 'rgba(255,196,0,.35)' : 'rgba(34,211,107,.4)'; c.beginPath(); c.arc(0, 0, 19, 0, 7); c.fill(); }
  c.rotate(ang); if (Math.cos(ang) < 0) c.scale(1, -1);
  c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(1, 3, 12, 6, 0, 0, 7); c.fill();
  const g = c.createRadialGradient(-2, -3, 2, 0, 0, 13); g.addColorStop(0, '#fff7b0'); g.addColorStop(1, '#ffc400'); c.fillStyle = g;
  c.beginPath(); c.ellipse(0, 0, 12, 7.5, 0, 0, 7); c.fill();
  c.beginPath(); c.moveTo(-10, -2); c.lineTo(-15, -6); c.lineTo(-11, 2); c.fill(); // tail
  c.beginPath(); c.arc(7, -5, 5.6, 0, 7); c.fill(); // head
  c.fillStyle = '#ff7a00'; c.beginPath(); c.moveTo(11.5, -6); c.lineTo(17, -4.5); c.lineTo(11.5, -3); c.fill();
  c.fillStyle = '#111'; c.beginPath(); c.arc(8.6, -6.4, 1.1, 0, 7); c.fill();
  c.restore();
  // number badge (always upright)
  c.save(); c.translate(x, y - 15); c.fillStyle = col; c.beginPath(); c.arc(0, 0, 7.5, 0, 7); c.fill(); c.lineWidth = 1.5; c.strokeStyle = '#fff'; c.stroke();
  c.fillStyle = col === '#ffffff' || col === '#ffeaa7' || col === '#ffc400' || col === '#fdcb6e' ? '#111' : '#fff'; c.font = '900 8px Inter, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(num, 0, 0.5);
  if (mine) { c.fillStyle = '#22d36b'; c.font = '900 7px Inter'; c.fillText('YOU', 0, -12); }
  c.restore();
}
function drawCar(c, x, y, ang, col, num, mine, lead, speed) {
  c.save(); c.translate(x, y); c.rotate(ang);
  if (speed > 0.2) { c.fillStyle = 'rgba(220,220,230,.22)'; for (let k = 1; k <= 3; k++) { c.beginPath(); c.arc(-12 - k * 6, (k % 2 ? 2 : -2), 2 + k, 0, 7); c.fill(); } }
  if (lead || mine) { c.fillStyle = lead ? 'rgba(255,196,0,.4)' : 'rgba(34,211,107,.45)'; c.beginPath(); c.ellipse(0, 0, 19, 12, 0, 0, 7); c.fill(); }
  c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(-10, -5, 22, 12);
  const g = c.createLinearGradient(0, -6, 0, 6); g.addColorStop(0, col); g.addColorStop(0.5, '#ffffff'); g.addColorStop(0.52, col); g.addColorStop(1, col);
  c.fillStyle = g; c.beginPath(); c.roundRect ? c.roundRect(-12, -6, 24, 12, 4) : c.rect(-12, -6, 24, 12); c.fill();
  c.fillStyle = '#101624'; c.fillRect(2, -4.5, 5, 9); c.fillRect(-9, -4, 3, 8);
  c.fillStyle = '#fff6b0'; c.fillRect(11, -5, 2, 2.5); c.fillRect(11, 2.5, 2, 2.5);
  c.fillStyle = '#111'; c.fillRect(-9, -7.5, 5, 2); c.fillRect(-9, 5.5, 5, 2); c.fillRect(5, -7.5, 5, 2); c.fillRect(5, 5.5, 5, 2);
  c.rotate(-ang); c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, 5.4, 0, 7); c.fill(); c.fillStyle = '#111'; c.font = '900 7px Inter, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(num, 0, 0.5);
  if (mine) { c.fillStyle = '#22d36b'; c.font = '900 7px Inter'; c.fillText('YOU', 0, -12); }
  c.restore();
}

// ---- race plan: the drawn winner always crosses the line first ----
function plan(race, winner) {
  const r = prng(race.seed || 1);
  return race.field.map((t, i) => {
    const win = t === winner;
    return { t, i, color: COLORS[i % COLORS.length], finish: win ? 1 : 1.025 + r() * 0.28, bias: win ? -0.2 + r() * 0.2 : -0.12 + r() * 0.32,
      waves: [0, 1].map(() => ({ a: 0.012 + r() * 0.022, f: 0.6 + r() * 1.6, ph: r() * 6.28 })), lane: r(), weave: r() * 6.28 };
  });
}
function prog(p, x) {
  const u = Math.max(0, Math.min(1, x / p.finish));
  let v = u + p.bias * u * (1 - u);
  for (const w of p.waves) v += w.a * Math.sin(u * w.f * 6.283 + w.ph) * u * (1 - u) * 2.2;
  return Math.max(0, Math.min(1, v));
}
// slow motion for the last stretch
const warp = t => t < 0.86 ? t / 0.86 * 0.9 : 0.9 + (t - 0.86) / 0.14 * 0.1;

// ============ DUCK RACE v2: clean lane view + full live leaderboard + varied finishes ============
// Every viewer computes the same race from race.seed, so the stream, the site and the admin all match.
function duckPlan(race, winner) {
  const r = prng((race.seed || 1) ^ 0x5bd1e995), n = race.field.length;
  const roll = r(), ending = n < 3 ? 'sprint' : roll < 0.28 ? 'photo' : roll < 0.52 ? 'sprint' : roll < 0.72 ? 'comeback' : roll < 0.88 ? 'deadheat' : 'runaway';
  const others = race.field.filter(t => t !== winner); for (let i = others.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [others[i], others[j]] = [others[j], others[i]]; }
  const finish = new Map([[winner, 1]]); // finish "time" – the winner crosses at exactly 1
  const gaps = { photo: [1.004, 1.012, 1.03], deadheat: [1.0015, 1.02, 1.035], sprint: [1.01, 1.022, 1.035], comeback: [1.012, 1.03, 1.045], runaway: [1.07, 1.09, 1.11] }[ending];
  others.forEach((t, k) => finish.set(t, k < 3 ? gaps[k] + r() * 0.004 : gaps[2] + 0.01 + k * 0.012 + r() * 0.05));
  const N = 240, ps = race.field.map((t, i) => {
    const win = t === winner, rank = win ? 0 : others.indexOf(t) + 1, f = finish.get(t);
    // pace shape: + = fast start, – = strong finish
    let bias = (r() - 0.5) * 0.5;
    if (ending === 'comeback') bias = win ? -0.75 : rank <= 3 ? 0.45 + r() * 0.2 : bias;
    if (ending === 'runaway') bias = win ? 0.35 : bias;
    if ((ending === 'sprint' || ending === 'photo' || ending === 'deadheat') && rank <= 3) bias = (r() - 0.5) * 0.9;
    const waves = [0, 1, 2].map(k => ({ a: (ending === 'sprint' && rank <= 4 ? 0.34 : 0.22) / (k + 1) * (0.6 + r() * 0.6), f: 1 + k * 1.3 + r() * 1.4, ph: r() * 6.283 }));
    const sp = u => Math.max(0.15, 1 + bias * (1 - 2 * u) + waves.reduce((a, w) => a + w.a * Math.sin(u * w.f * 6.283 + w.ph), 0));
    // integrate speed over [0, f] so the duck is exactly on the line at time f
    const tab = new Float32Array(N + 1); let acc = 0; for (let k = 1; k <= N; k++) { acc += sp((k - 0.5) / N * f) * f / N; tab[k] = acc; } for (let k = 0; k <= N; k++) tab[k] /= acc;
    return { t, i, color: COLORS[i % COLORS.length], f, rank, tab, wob: r() * 6.283 };
  });
  return { ending, ps };
}
const duckPos = (p, u) => { if (u <= 0) return 0; if (u >= p.f) return 1 + (u - p.f) * 0.9; const x = u / p.f * 240, k = Math.floor(x), fr = x - k; return p.tab[k] + (p.tab[Math.min(240, k + 1)] - p.tab[k]) * fr; };
// ============ MARBLE RUN: up to 1,000 marbles down a switchback course – the drawn winner always wins ============
function marbleCourse() {
  if (marbleCourse.c) return marbleCourse.c;
  const raw = [], add = (x, y, hw, z) => raw.push([x, y, hw, z]);
  const line = (x0, y0, x1, y1, hw, z) => { const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 5)); for (let i = 1; i <= n; i++) add(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, hw, z); };
  const arc = (cx, cy, r, a0, a1, hw, z) => { const n = Math.ceil(Math.abs(a1 - a0) * r / 5); for (let i = 1; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; add(cx + Math.cos(a) * r, cy + Math.sin(a) * r, hw, z); } };
  const PI = Math.PI, H = 46;
  add(700, -380, 132, 'hopper'); line(700, -380, 700, 30, 132, 'hopper'); line(700, 30, 700, 140, 34, 'chute');
  arc(800, 140, 100, PI, PI / 2, 38, 'turn'); line(800, 240, 1250, 290, H, 'ramp');
  arc(1250, 410, 120, -PI / 2, PI / 2, H, 'turn'); line(1250, 530, 150, 590, H, 'pegs');
  arc(150, 710, 120, -PI / 2, -3 * PI / 2, H, 'turn'); line(150, 830, 700, 880, H, 'ramp');
  { const C = [700, 1160], n = 900; for (let i = 1; i <= n; i++) { const k = i / n, a = -PI / 2 + k * 5 * PI, r = 280 - k * 244; add(C[0] + Math.cos(a) * r, C[1] + Math.sin(a) * r, 26, 'spiral'); } }
  line(700, 1196, 700, 1500, 30, 'drop'); arc(800, 1500, 100, PI, PI / 2, 38, 'turn'); line(800, 1600, 1250, 1650, H, 'ramp');
  arc(1250, 1770, 120, -PI / 2, PI / 2, H, 'turn'); line(1250, 1890, 150, 1950, 58, 'split');
  arc(150, 2070, 120, -PI / 2, -3 * PI / 2, H, 'turn'); line(150, 2190, 700, 2230, H, 'ramp');
  { const n = 80; for (let i = 1; i <= n; i++) { const k = i / n; add(700 + 360 * k, 2230 + 40 * k - 4 * 120 * k * (1 - k), H, 'jump'); } }
  line(1060, 2270, 1250, 2290, H, 'ramp'); arc(1250, 2410, 120, -PI / 2, PI / 2, H, 'turn');
  line(1250, 2530, 260, 2580, H, 'final'); const finIdx = raw.length - 1; line(260, 2580, 60, 2590, 60, 'tray');
  // resample every 4 world px
  const cum = [0]; for (let i = 1; i < raw.length; i++) cum.push(cum[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
  const ds = 4, N = Math.floor(cum[cum.length - 1] / ds), X = new Float32Array(N + 1), Y = new Float32Array(N + 1), W = new Float32Array(N + 1), A = new Float32Array(N + 1), Z = [];
  for (let k = 0, j = 0; k <= N; k++) { const s = k * ds; while (j < cum.length - 2 && cum[j + 1] < s) j++; const f = (s - cum[j]) / ((cum[j + 1] - cum[j]) || 1); X[k] = raw[j][0] + (raw[j + 1][0] - raw[j][0]) * f; Y[k] = raw[j][1] + (raw[j + 1][1] - raw[j][1]) * f; W[k] = raw[j + 1][2]; Z.push(raw[j + 1][3]); }
  for (let k = 0; k <= N; k++) { const a = Math.max(0, k - 2), b = Math.min(N, k + 2); A[k] = Math.atan2(Y[b] - Y[a], X[b] - X[a]); }
  const zoneStart = z => Z.indexOf(z) * ds, hopEnd = Z.lastIndexOf('hopper') * ds, FIN = cum[finIdx];
  const at = s => { const k = Math.max(0, Math.min(N, Math.round(s / ds))); return { x: X[k], y: Y[k], hw: W[k], a: A[k], z: Z[k] }; };
  return (marbleCourse.c = { X, Y, W, A, Z, N, ds, at, FIN, END: N * ds, hopEnd, zoneStart, len: cum[cum.length - 1] });
}
function marblePlan(race, winner) {
  const r = prng((race.seed || 1) ^ 0x27d4eb2d), n = race.field.length, roll = r();
  const ending = n < 3 ? 'sprint' : roll < 0.26 ? 'photo' : roll < 0.48 ? 'sprint' : roll < 0.7 ? 'comeback' : roll < 0.84 ? 'deadheat' : 'runaway';
  const others = race.field.filter(t => t !== winner); for (let i = others.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [others[i], others[j]] = [others[j], others[i]]; }
  const gaps = { photo: [1.003, 1.012, 1.028], deadheat: [1.0012, 1.018, 1.03], sprint: [1.008, 1.016, 1.026], comeback: [1.01, 1.024, 1.04], runaway: [1.06, 1.08, 1.1] }[ending];
  const fin = new Map([[winner, 1]]); others.forEach((t, k) => fin.set(t, k < 3 ? gaps[k] + r() * 0.003 : gaps[2] + 0.008 + Math.pow(r(), 0.8) * (0.25 + Math.min(0.35, n / 2500))));
  const M = 120, order = race.field.slice(); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const slot = new Map(order.map((t, i) => [t, i]));
  const ps = race.field.map((t, i) => {
    const win = t === winner, rank = win ? 0 : others.indexOf(t) + 1, f = fin.get(t);
    let bias = (r() - 0.5) * 0.6;
    if (ending === 'comeback') bias = win ? -0.8 : rank <= 3 ? 0.5 + r() * 0.2 : bias;
    if (ending === 'runaway' && win) bias = 0.3;
    if (rank <= 3 && ending !== 'comeback' && ending !== 'runaway') bias = (r() - 0.5) * 0.9;
    const wv = [0, 1, 2].map(k => ({ a: 0.25 / (k + 1) * (0.6 + r() * 0.7), f: 1.5 + k * 1.7 + r() * 2, ph: r() * 6.283 }));
    const sp = u => Math.max(0.12, 1 + bias * (1 - 2 * u) + wv.reduce((a, w) => a + w.a * Math.sin(u * w.f * 6.283 + w.ph), 0));
    const tab = new Float32Array(M + 1); let acc = 0; for (let k = 1; k <= M; k++) { acc += sp((k - 0.5) / M * f) * f / M; tab[k] = acc; } for (let k = 0; k <= M; k++) tab[k] /= acc;
    return { t, i, f, rank, tab, slot: slot.get(t), color: COLORS[i % COLORS.length], lb: (r() - 0.5) * 1.4, lw: 0.4 + r() * 0.9, lp: r() * 6.283 };
  });
  return { ending, ps };
}
const marbleFrac = (p, u) => { if (u <= 0) return 0; if (u >= p.f) return 1 + (u - p.f) * 1.5; const x = u / p.f * 120, k = Math.floor(x); return p.tab[k] + (p.tab[Math.min(120, k + 1)] - p.tab[k]) * (x - k); };
function runMarble(el, race, winner, opts = {}) {
  const C = marbleCourse(), n = race.field.length, dur = race.dur || 34000, mine = new Set((opts.mine || []).map(Number));
  const { ending, ps } = marblePlan(race, winner), photoEnd = ending === 'photo' || ending === 'deadheat';
  const nm = t => (race.names && race.names[t] ? race.names[t].name : '') || '', short = s => { const a = String(s).trim().split(/\s+/); return a.length > 1 ? a[0] + ' ' + a[a.length - 1][0] + '.' : s; };
  const who = t => esc(short(nm(t)) || 'Ticket ' + t), FONT = "'Russo One', Inter, sans-serif";
  const LB = !((el.getBoundingClientRect().width / (el.currentCSSZoom || 1)) < 640 && !opts.fill), ALL = n <= 18, TOPN = ALL ? n : 10;
  const zones = [['spiral', '🌀', 'THE SWALE SPIRAL', '#7fb2ff'], ['split', '⚡', 'THE SPLITTER', '#ffd84d'], ['jump', '🚀', 'LEYSDOWN LEAP', '#ff5a78'], ['final', '🏁', 'FINAL STRAIGHT', '#22d36b']];
  el.innerHTML = `<div class="gx gx-marble ${LB ? 'gx-lb' : ''}"><canvas class="gx-cv"></canvas>
    <div class="gx-top"><span class="gx-title">🔮 Marble Run${race.of > 1 ? ` · Draw ${race.index + 1} of ${race.of}` : ''}</span><div class="mr-prog"><i></i>${zones.map(z => `<em style="left:${(C.zoneStart(z[0]) / C.FIN * 100).toFixed(1)}%" title="${z[2]}">${z[1]}</em>`).join('')}<b></b></div><span class="gx-lap"></span>${sndBtn()}</div>
    ${LB ? `<div class="gx-lbd"><div class="gx-lbh"><span>POS</span><span>MARBLE · NAME</span></div><div class="gx-lbr"></div>${ALL ? '' : '<div class="mr-mine"></div>'}<div class="mr-count"></div></div>` : '<div class="gx-board"></div>'}<canvas class="gx-mini mr-mini" width="150" height="270"></canvas>
    <div class="mr-ban"></div><div class="gx-ticker"><span>The marbles are loaded into the hopper…</span></div><div class="gx-big"></div><div class="gx-podium"></div></div>`;
  const root = el.firstElementChild, cv = root.querySelector('.gx-cv'), c = cv.getContext('2d'), big = root.querySelector('.gx-big'), tick = root.querySelector('.gx-ticker span'), lapEl = root.querySelector('.gx-lap'), pod = root.querySelector('.gx-podium');
  const board = root.querySelector('.gx-board'), lbr = root.querySelector('.gx-lbr'), mineEl = root.querySelector('.mr-mine'), cntEl = root.querySelector('.mr-count'), mini = root.querySelector('.mr-mini'), mc = mini.getContext('2d'), ban = root.querySelector('.mr-ban'), progI = root.querySelector('.mr-prog i'), progB = root.querySelector('.mr-prog b');
  let cw = 0, ch = 0, dpr = 1, phone = false;
  const size = () => { cw = root.getBoundingClientRect().width / (root.currentCSSZoom || 1); phone = cw < 640 && !opts.fill; ch = opts.fill ? Math.round(el.getBoundingClientRect().height / (el.currentCSSZoom || 1)) : Math.round(cw * (phone ? 1.15 : 0.6)); root.style.height = ch + 'px'; dpr = Math.min(n > 300 ? 1.25 : 1.75, window.devicePixelRatio || 1); cv.width = cw * dpr; cv.height = ch * dpr; cv.style.width = cw + 'px'; cv.style.height = ch + 'px';
    if (lbr) lbr.style.setProperty('--rh', Math.max(16, Math.min(42, lbr.clientHeight / Math.max(TOPN, 6))) + 'px'); };
  size(); const ro = new ResizeObserver(size); ro.observe(root);
  const say = s => { if (tick.textContent === s) return; tick.textContent = s; tick.classList.remove('in'); void tick.offsetWidth; tick.classList.add('in'); };
  const banner = (ico, txt, col) => { ban.innerHTML = `<div style="--bc:${col}"><span>${ico}</span><b>${txt}</b></div>`; ban.classList.remove('go'); void ban.offsetWidth; ban.classList.add('go'); try { Sound.whoosh(); } catch { } };
  // marble size + hopper packing
  const R = n > 600 ? 5.5 : n > 300 ? 7 : n > 120 ? 8.5 : n > 40 ? 10 : 12, d = R * 2.15, hopHW = 120, perRow = Math.floor(hopHW * 2 / d), hopTop = C.hopEnd - 20;
  for (const p of ps) { const row = Math.floor(p.slot / perRow), col = p.slot % perRow; p.s0 = Math.max(4, hopTop - row * d * 0.95); p.lh = ((col + 0.5) / perRow) * 2 - 1; p.trail = []; p.z = ''; }
  // glass marble sprites with a coloured swirl core
  const spr = new Map(); const sprite = col => { if (spr.has(col)) return spr.get(col); const o = document.createElement('canvas'); o.width = o.height = 72; const x = o.getContext('2d');
    const g = x.createRadialGradient(28, 26, 2, 36, 36, 34); g.addColorStop(0, '#ffffff'); g.addColorStop(0.16, col); g.addColorStop(0.7, col); g.addColorStop(1, '#05070f'); x.fillStyle = g; x.beginPath(); x.arc(36, 36, 33, 0, 7); x.fill();
    x.save(); x.beginPath(); x.arc(36, 36, 31, 0, 7); x.clip(); x.globalAlpha = 0.55; x.strokeStyle = '#ffffff'; x.lineWidth = 5; x.beginPath(); x.moveTo(8, 50); x.bezierCurveTo(26, 20, 46, 62, 66, 26); x.stroke(); x.globalAlpha = 0.35; x.strokeStyle = '#000'; x.lineWidth = 4; x.beginPath(); x.moveTo(10, 60); x.bezierCurveTo(30, 34, 44, 70, 64, 42); x.stroke(); x.restore();
    x.fillStyle = 'rgba(255,255,255,.85)'; x.beginPath(); x.ellipse(25, 21, 9, 5.5, -0.65, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.35)'; x.beginPath(); x.arc(47, 50, 4, 0, 7); x.fill();
    x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 1.5; x.beginPath(); x.arc(36, 36, 33, 0, 7); x.stroke(); spr.set(col, o); return o; };
  const smooth = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
  const sOf = (p, u) => { const f = marbleFrac(p, u); return f <= 1 ? p.s0 + f * (C.FIN - p.s0) : Math.min(C.END - 30 - (p.slot % 9) * d, C.FIN + (f - 1) * 4000); };
  const posOf = (p, s, t) => { const q = C.at(s), k = smooth((s - C.hopEnd + 40) / 160); let lr = Math.max(-0.85, Math.min(0.85, p.lb * 0.5 + 0.55 * Math.sin(t * p.lw + p.lp)));
    if (q.z === 'split') lr = (lr < 0 ? -1 : 1) * (0.42 + 0.45 * Math.abs(lr)); if (q.z === 'spiral' || q.z === 'drop' || q.z === 'chute') lr *= 0.55;
    const lat = (p.lh * (1 - k) + lr * k) * (q.hw - R), nx = -Math.sin(q.a), ny = Math.cos(q.a); let y = q.y + ny * lat; if (q.z === 'jump') y -= 0; return { x: q.x + nx * lat, y, z: q.z }; };
  const cam = { x: 700, y: -160, z: 1, shake: 0 };
  // particles (sparks, landing bursts, fireworks)
  const parts = []; const burst = (x, y, k, cols, sp = 160, life = 0.9, sz = 3) => { for (let i = 0; i < k; i++) { const a = Math.random() * 6.283, v = sp * (0.3 + Math.random()); parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - sp * 0.3, l: life * (0.6 + Math.random() * 0.6), L: life, c: cols[i % cols.length], s: sz * (0.6 + Math.random() * 0.8) }); } };
  // backdrop: stars + Kingsferry Bridge silhouette (screen space, slow parallax)
  const stars = Array.from({ length: 140 }, (_, i) => { const r = prng(i * 97 + 13); return [r(), r(), r() * 1.6 + 0.4, r() * 6.28]; });
  // track geometry paths (cached)
  if (!C.paths) { const { X, Y, W, A, Z, N } = C; C.paths = { bed: new Path2D(), l: new Path2D(), r: new Path2D(), mid: new Path2D() }; const runs = []; let cur = null; for (let k = 0; k <= N; k += 2) { const z = Z[k], draw = z !== 'hopper' && z !== 'spiral' && z !== 'jump'; if (draw) { if (!cur) runs.push(cur = []); cur.push(k); } else cur = null; }
    for (const run of runs) { const L = [], Rr = []; for (const k of run) { const nx = -Math.sin(A[k]), ny = Math.cos(A[k]), w = W[k] + 6; L.push(X[k] + nx * w, Y[k] + ny * w); Rr.push(X[k] - nx * w, Y[k] - ny * w); }
      const bd = C.paths.bed; bd.moveTo(L[0], L[1]); for (let i = 2; i < L.length; i += 2) bd.lineTo(L[i], L[i + 1]); for (let i = Rr.length - 2; i >= 0; i -= 2) bd.lineTo(Rr[i], Rr[i + 1]); bd.closePath();
      for (const [E, P2] of [[L, C.paths.l], [Rr, C.paths.r]]) { P2.moveTo(E[0], E[1]); for (let i = 2; i < E.length; i += 2) P2.lineTo(E[i], E[i + 1]); }
      C.paths.mid.moveTo(X[run[0]], Y[run[0]]); for (const k of run) C.paths.mid.lineTo(X[k], Y[k]); } }
  const neon = (P2, col, t, w = 4) => { c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = col; c.globalAlpha = 0.16; c.lineWidth = w * 5; c.stroke(P2); c.globalAlpha = 0.35; c.lineWidth = w * 2.2; c.stroke(P2); c.globalAlpha = 1; c.lineWidth = w; c.stroke(P2); c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = w * 0.3; c.stroke(P2);
    if (t != null) { c.setLineDash([1, 30]); c.lineDashOffset = -t * 160; c.strokeStyle = '#fff'; c.lineWidth = w * 1.4; c.stroke(P2); c.setLineDash([]); } };
  const sign = (x, y, ico, txt, col, t) => { c.font = `400 28px ${FONT}`; const w = c.measureText(txt).width + 70; c.save(); c.translate(x, y); c.rotate(-0.04);
    c.fillStyle = 'rgba(4,8,24,.9)'; c.beginPath(); c.roundRect(-w / 2, -26, w, 52, 14); c.fill(); c.strokeStyle = col; c.globalAlpha = 0.25 + 0.15 * Math.sin(t * 4); c.lineWidth = 12; c.stroke(); c.globalAlpha = 1; c.lineWidth = 3; c.stroke();
    c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, 16, 2); c.font = '26px serif'; c.fillText(ico, -w / 2 + 28, 2); c.restore(); c.textBaseline = 'alphabetic'; };
  function drawTrack(t, phase) {
    const { X, Y, A, Z, N } = C;
    // spiral bowl – glowing rim with chase lights and rotating swirl
    c.save(); const bg = c.createRadialGradient(700, 1160, 20, 700, 1160, 320); bg.addColorStop(0, '#000'); bg.addColorStop(0.13, '#081236'); bg.addColorStop(0.85, '#1c3a8c'); bg.addColorStop(1, '#3b63c9');
    c.fillStyle = bg; c.beginPath(); c.arc(700, 1160, 318, 0, 7); c.fill();
    c.translate(700, 1160); c.rotate(t * 0.9); for (let k = 0; k < 4; k++) { c.rotate(Math.PI / 2); c.strokeStyle = 'rgba(127,178,255,.12)'; c.lineWidth = 18; c.beginPath(); for (let r = 40; r < 300; r += 6) { const a = (r - 40) / 90; r === 40 ? c.moveTo(Math.cos(a) * r, Math.sin(a) * r) : c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.stroke(); } c.restore();
    const rim = new Path2D(); rim.arc(700, 1160, 318, 0, 6.2832); neon(rim, '#ffd84d', t, 6);
    const hole = c.createRadialGradient(700, 1160, 0, 700, 1160, 46); hole.addColorStop(0, '#000'); hole.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = hole; c.beginPath(); c.arc(700, 1160, 46, 0, 7); c.fill();
    // hopper – glass box
    const hg = c.createLinearGradient(560, 0, 840, 0); hg.addColorStop(0, 'rgba(127,178,255,.22)'); hg.addColorStop(0.5, 'rgba(127,178,255,.05)'); hg.addColorStop(1, 'rgba(255,90,120,.2)'); c.fillStyle = hg; c.fillRect(560, -400, 280, 410);
    const hp = new Path2D('M560 -400 L560 10 L666 70 L666 140 M840 -400 L840 10 L734 70 L734 140'); neon(hp, '#9fc4ff', null, 4);
    c.fillStyle = 'rgba(255,255,255,.07)'; c.fillRect(575, -390, 18, 390);
    // track bed, tube highlight, neon rails with chase lights
    c.fillStyle = '#0f2463'; c.fill(C.paths.bed);
    c.strokeStyle = 'rgba(120,170,255,.07)'; c.lineWidth = 56; c.lineCap = 'round'; c.stroke(C.paths.mid); c.strokeStyle = 'rgba(160,200,255,.07)'; c.lineWidth = 20; c.stroke(C.paths.mid);
    neon(C.paths.l, '#5d9bff', t, 4); neon(C.paths.r, '#ff4d6d', t + 0.3, 4);
    // splitter divider
    c.setLineDash([18, 12]); c.lineDashOffset = -t * 60; c.strokeStyle = '#ffd84d'; c.lineWidth = 5; c.beginPath(); let st = false; for (let k = 0; k <= N; k += 3) { if (Z[k] === 'split') { st ? c.lineTo(X[k], Y[k]) : c.moveTo(X[k], Y[k]); st = true; } } c.stroke(); c.setLineDash([]);
    // bumper pegs that pulse
    for (let k = 0; k <= N; k += 22) if (Z[k] === 'pegs') { const nx = -Math.sin(A[k]), ny = Math.cos(A[k]); for (const o of [-22, 0, 22]) { const px = X[k] + nx * o + (k % 44 ? 11 : 0), py = Y[k] + ny * o, pl = 0.5 + 0.5 * Math.sin(t * 6 + k); c.fillStyle = `rgba(255,216,77,${0.15 + pl * 0.25})`; c.beginPath(); c.arc(px, py, 8, 0, 7); c.fill(); c.fillStyle = '#fff6c8'; c.beginPath(); c.arc(px, py, 3.4, 0, 7); c.fill(); } }
    // jump ramps + launch arrows
    const jr = new Path2D('M630 2223 L708 2216 M1050 2276 L1118 2281'); neon(jr, '#ffd84d', null, 6);
    c.fillStyle = `rgba(255,90,120,${0.35 + 0.3 * Math.sin(t * 8)})`; for (let i = 0; i < 3; i++) { const x = 560 + i * 26; c.beginPath(); c.moveTo(x, 2196); c.lineTo(x + 14, 2206); c.lineTo(x, 2216); c.fill(); }
    // finish arch
    const fq = C.at(C.FIN), fx = fq.x, fy = fq.y; for (let i = -9; i < 9; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) & 1 ? '#111' : '#fff'; c.fillRect(fx - 7 + j * 7, fy + i * 7, 7, 7); }
    const arch = new Path2D(`M${fx} ${fy + 120} L${fx} ${fy - 150} M${fx} ${fy - 150} L${fx} ${fy - 150}`); neon(arch, '#e0102a', null, 6);
    c.fillStyle = 'rgba(4,8,24,.92)'; c.beginPath(); c.roundRect(fx - 95, fy - 205, 190, 56, 14); c.fill(); c.strokeStyle = '#ffd84d'; c.lineWidth = 3; c.stroke();
    for (let i = 0; i < 12; i++) { c.fillStyle = (Math.floor(t * 6) + i) % 2 ? '#ffd84d' : '#ff4d6d'; c.beginPath(); c.arc(fx - 85 + i * 15.5, fy - 212, 3, 0, 7); c.fill(); }
    c.fillStyle = '#ffd84d'; c.font = `400 30px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('FINISH', fx, fy - 176); c.textBaseline = 'alphabetic';
    sign(700, -450, '🔮', 'SHEPPEY MARBLE RUN', '#ffd84d', t); sign(1090, 900, '🌀', 'THE SWALE SPIRAL', '#7fb2ff', t); sign(700, 1880, '⚡', 'THE SPLITTER', '#ffd84d', t); sign(880, 2110, '🚀', 'LEYSDOWN LEAP', '#ff5a78', t); sign(780, 2470, '🏁', 'FINAL STRAIGHT', '#22d36b', t);
    // gate
    if (phase === 'pre') { const gl = 0.6 + 0.4 * Math.sin(t * 6); c.fillStyle = `rgba(224,16,42,${gl})`; c.fillRect(636, 20, 128, 18); c.fillStyle = '#fff'; c.font = `400 14px ${FONT}`; c.textAlign = 'center'; c.fillText('GATE', 700, 34); }
  }
  // mini map
  const mm = (() => { const o = document.createElement('canvas'); o.width = 150; o.height = 270; const x = o.getContext('2d'), sc = Math.min(140 / 1500, 260 / 3100); x.fillStyle = 'rgba(5,10,28,.88)'; x.fillRect(0, 0, 150, 270);
    x.strokeStyle = 'rgba(160,200,255,.55)'; x.lineWidth = 2.5; x.beginPath(); for (let k = 0; k <= C.N; k += 4) { const px = 5 + C.X[k] * sc, py = 5 + (C.Y[k] + 420) * sc; k ? x.lineTo(px, py) : x.moveTo(px, py); } x.stroke(); return { o, sc }; })();
  function drawMini(P, lead) { mc.clearRect(0, 0, 150, 270); mc.drawImage(mm.o, 0, 0); const dot = (p, col, r) => { mc.fillStyle = col; mc.beginPath(); mc.arc(5 + p.x * mm.sc, 5 + (p.y + 420) * mm.sc, r, 0, 7); mc.fill(); };
    for (let i = 0; i < P.length; i += Math.max(1, Math.floor(P.length / 150))) dot(P[i], 'rgba(255,255,255,.55)', 1.4); for (const q of P) if (mine.has(q.p.t)) dot(q, '#22d36b', 3.5); if (lead) { dot(lead, 'rgba(255,216,77,.35)', 8); dot(lead, '#ffd84d', 4.5); } }
  let P = [], doneShown = false, said = {}, lastLeader = null, frame = 0, lastT = 0, finishBursts = 0;
  const rows = new Map(), lastRank = new Map();
  function boardUpd(order, phase) {
    if (!LB) { if (board) board.innerHTML = order.slice(0, phone ? 3 : 5).map((q, k) => `<div class="${phase === 'end' && k === 0 ? 'win' : ''} ${mine.has(q.p.t) ? 'mine' : ''}"><i>${k + 1}</i><b style="--c:${q.p.color}">${q.p.t}</b><span>${who(q.p.t)}</span></div>`).join(''); return; }
    const rh = parseFloat(lbr.style.getPropertyValue('--rh')) || 24;
    if (phase === 'run') { const B = TOPN + 6; order = order.map(q => ({ q, k: q.s + (lastRank.has(q.p.t) ? 14 * (B - Math.min(B, lastRank.get(q.p.t))) / B : 0) })).sort((a, b) => b.k - a.k).map(o => o.q); }
    if (!lbr.querySelector('.mr-rk')) for (let k = 0; k < TOPN; k++) { const e = document.createElement('div'); e.className = 'mr-rk'; e.style.transform = `translateY(${k * rh}px)`; e.textContent = k + 1; lbr.appendChild(e); }
    lbr.querySelectorAll('.mr-rk').forEach((e, k) => { e.style.transform = `translateY(${k * rh}px)`; e.textContent = k === 0 && phase !== 'pre' ? '👑' : k + 1; e.classList.toggle('lead', k === 0 && phase !== 'pre'); });
    const show = order.slice(0, TOPN), keep = new Set(show.map(q => q.p.t));
    for (const [t, r] of rows) if (!keep.has(t)) { rows.delete(t); r.style.opacity = 0; setTimeout(() => r.remove(), 400); }
    show.forEach((q, k) => { let r = rows.get(q.p.t); if (!r) { r = document.createElement('div'); r.className = 'gx-lrow' + (mine.has(q.p.t) ? ' mine' : ''); r.innerHTML = `<i></i><b style="--c:${q.p.color}">${q.p.t}</b><span>${who(q.p.t)}</span><u></u>`; r.style.transform = `translateY(${(TOPN + 0.5) * rh}px)`; r.style.opacity = 0; lbr.appendChild(r); rows.set(q.p.t, r); void r.offsetWidth; }
      const was = lastRank.get(q.p.t), mv = phase === 'run' && was != null ? was - k : 0; if (mv) { const u = r.querySelector('u'); u.textContent = mv > 0 ? '▲' : '▼'; u.className = mv > 0 ? 'up' : 'dn'; clearTimeout(r._mt); r._mt = setTimeout(() => { u.textContent = ''; u.className = ''; }, 1400); }
      r.style.opacity = 1; r.style.transform = `translateY(${k * rh}px)`; r.firstChild.textContent = k === 0 && phase !== 'pre' ? '👑' : k + 1; r.classList.toggle('lead', k === 0 && phase !== 'pre'); r.classList.toggle('win', phase === 'end' && doneShown && k === 0); r.classList.toggle('podium', phase === 'end' && doneShown && k > 0 && k < 3); });
    order.forEach((q, k) => { if (k < TOPN + 5 || mine.has(q.p.t)) lastRank.set(q.p.t, k); else lastRank.delete(q.p.t); });
    if (mineEl) { const my = order.map((q, k) => ({ q, k })).filter(o => mine.has(o.q.p.t) && o.k >= TOPN).slice(0, 2); mineEl.innerHTML = my.map(o => `<div class="gx-lrow mine"><i>${o.k + 1}</i><b style="--c:${o.q.p.color}">${o.q.p.t}</b><span>Your marble</span></div>`).join(''); }
    if (cntEl) cntEl.textContent = `${n.toLocaleString()} marbles · 1 winner`;
  }
  function render(u, t, phase) {
    frame++; const dt = Math.min(0.05, lastT ? t - lastT : 0.016); lastT = t;
    P = ps.map(p => { const s = phase === 'pre' ? p.s0 : sOf(p, u); const q = posOf(p, s, phase === 'pre' ? 0 : t); return { p, s, x: q.x, y: q.y, z: q.z }; });
    const order = P.slice().sort((a, b) => (phase === 'end' || a.s >= C.FIN && b.s >= C.FIN) ? a.p.f - b.p.f : b.s - a.s), lead = order[0];
    // zone events: landings, spiral exits, finish
    if (phase !== 'pre') for (let i = 0; i < Math.min(order.length, 60); i++) { const q = order[i], pz = q.p.z; if (pz && pz !== q.z) { if (pz === 'jump') { burst(q.x, q.y, 10, ['#fff', q.p.color, '#ffd84d'], 150, 0.6, 2.5); if (i === 0) cam.shake = 9; } if (pz === 'final' && q.z === 'tray' && i < 3 && finishBursts < 3) { finishBursts++; burst(q.x, q.y, 50, ['#ffd84d', '#fff', '#ff4d6d', '#5d9bff'], 330, 1.3, 4); } } q.p.z = q.z;
      if (q.z === 'pegs' && Math.random() < 0.05) burst(q.x, q.y, 3, ['#fff6c8'], 90, 0.35, 2); }
    // trails for the front three + mine
    for (const q of order.slice(0, 3)) { q.p.trail.push(q.x, q.y); if (q.p.trail.length > 28) q.p.trail.splice(0, 2); }
    // camera
    let tx, ty, tz = 1;
    if (phase === 'pre') { tx = 700; ty = -200; tz = 0.92 + Math.sin(t * 0.6) * 0.02; }
    else { const ls = Math.min(lead.s, C.FIN), q = C.at(Math.max(0, ls - 60)); tx = q.x; ty = q.y; tz = q.z === 'split' ? 0.95 : q.z === 'final' ? 1.12 : 1.04;
      if (q.z === 'spiral' || (ls > C.zoneStart('spiral') - 150 && ls < C.zoneStart('drop') + 100)) { tx = 700; ty = 1170; tz = 0.82; } if (q.z === 'hopper' || q.z === 'chute') { tx = 700; ty = Math.max(-100, q.y); } }
    const zoomIn = photoEnd && ((phase === 'run' && u > 0.955) || (phase === 'end' && !doneShown));
    if (zoomIn || phase === 'end') { const f = C.at(C.FIN); tx = f.x + (zoomIn ? 30 : 140); ty = f.y; tz = zoomIn ? 2.1 : 1.15; }
    const ck = phase === 'pre' ? 1 : zoomIn ? 0.12 : 0.08; cam.x += (tx - cam.x) * ck; cam.y += (ty - cam.y) * ck; cam.z += (tz - cam.z) * (zoomIn ? 0.09 : 0.05); cam.shake *= 0.88;
    const base = Math.min(ch / 760, cw / (phone ? 640 : 1100)), sc = base * cam.z, mid = LB && !phone ? cw * 0.635 : cw / 2, shx = (Math.random() - 0.5) * cam.shake, shy = (Math.random() - 0.5) * cam.shake;
    // backdrop
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const g = c.createLinearGradient(0, 0, 0, ch); g.addColorStop(0, '#030820'); g.addColorStop(0.6, '#081a4e'); g.addColorStop(1, '#14103a'); c.fillStyle = g; c.fillRect(0, 0, cw, ch);
    for (const [sx, sy, sr, ph] of stars) { const x = ((sx * cw * 1.4 - cam.x * 0.05) % (cw * 1.4) + cw * 1.4) % (cw * 1.4) - cw * 0.2, y = ((sy * ch * 1.4 - cam.y * 0.05) % (ch * 1.4) + ch * 1.4) % (ch * 1.4) - ch * 0.2; c.globalAlpha = 0.35 + 0.35 * Math.sin(t * 2 + ph); c.fillStyle = '#cfe0ff'; c.fillRect(x, y, sr, sr); } c.globalAlpha = 1;
    { const by = ch * 0.86 - (cam.y % 600) * 0.02, bx = -(cam.x * 0.08) % cw; c.strokeStyle = 'rgba(93,155,255,.12)'; c.lineWidth = 2; for (const ox of [bx, bx + cw]) { c.beginPath(); c.moveTo(ox, by); c.quadraticCurveTo(ox + cw * 0.25, by - ch * 0.16, ox + cw * 0.5, by); c.quadraticCurveTo(ox + cw * 0.75, by - ch * 0.16, ox + cw, by); c.stroke(); c.fillStyle = 'rgba(93,155,255,.08)'; c.fillRect(ox, by, cw, 3); } }
    const vg = c.createRadialGradient(cw * 0.6, ch / 2, ch * 0.3, cw * 0.6, ch / 2, ch * 1.1); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)');
    c.setTransform(dpr * sc, 0, 0, dpr * sc, dpr * (mid - cam.x * sc + shx), dpr * (ch / 2 - cam.y * sc + shy));
    const vx0 = cam.x - mid / sc, vx1 = cam.x + (cw - mid) / sc, vy0 = cam.y - ch / 2 / sc, vy1 = cam.y + ch / 2 / sc;
    drawTrack(t, phase);
    // trails
    for (const q of order.slice(0, 3)) { const tr = q.p.trail; if (tr.length < 6 || phase === 'pre') continue; c.lineCap = 'round'; for (let i = 2; i < tr.length; i += 2) { c.strokeStyle = q === lead ? 'rgba(255,216,77,' + (i / tr.length * 0.5) + ')' : 'rgba(255,255,255,' + (i / tr.length * 0.3) + ')'; c.lineWidth = R * 1.4 * i / tr.length; c.beginPath(); c.moveTo(tr[i - 2], tr[i - 1]); c.lineTo(tr[i], tr[i + 1]); c.stroke(); } }
    // marbles (visible only)
    const pad = 30, vis = P.filter(q => q.x > vx0 - pad && q.x < vx1 + pad && q.y > vy0 - pad && q.y < vy1 + pad), rs = R * sc, labels = rs >= 7 && vis.length < 180;
    vis.sort((a, b) => a.s - b.s);
    const cheap = vis.length > 220 || rs < 7; for (const q of vis) { const jump = q.z === 'jump', rr = jump ? R * 1.3 : R; if (!cheap) { c.fillStyle = 'rgba(0,0,0,.4)'; c.beginPath(); c.ellipse(q.x + rr * 0.25, q.y + (jump ? 30 : rr * 0.55), rr * 0.95, rr * 0.4, 0, 0, 7); c.fill(); }
      const isW = phase === 'end' && doneShown && q.p.t === winner, isM = mine.has(q.p.t); if (isW || isM) { const a = 0.45 + 0.2 * Math.sin(t * 6); c.fillStyle = isW ? `rgba(255,216,77,${a})` : `rgba(34,211,107,${a})`; c.beginPath(); c.arc(q.x, q.y, rr * 2.1, 0, 7); c.fill(); }
      if (cheap) c.drawImage(sprite(q.p.color), q.x - rr, q.y - rr, rr * 2, rr * 2); else { c.save(); c.translate(q.x, q.y); c.rotate(q.s / R * 0.5); c.drawImage(sprite(q.p.color), -rr, -rr, rr * 2, rr * 2); c.restore(); }
      if (labels) { c.fillStyle = '#fff'; c.font = `900 ${rr * (String(q.p.t).length > 2 ? 0.78 : 0.95)}px Inter`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = rr * 0.3; c.strokeStyle = 'rgba(0,0,0,.8)'; c.strokeText(q.p.t, q.x, q.y + 0.5); c.fillText(q.p.t, q.x, q.y + 0.5); c.textBaseline = 'alphabetic'; } }
    if (lead && phase === 'run') { const pr = R * (2.2 + 0.25 * Math.sin(t * 8)); c.strokeStyle = '#ffd84d'; c.lineWidth = 3 / Math.max(0.6, sc); c.beginPath(); c.arc(lead.x, lead.y, pr, 0, 7); c.stroke(); c.globalAlpha = 0.25; c.lineWidth = 9 / Math.max(0.6, sc); c.stroke(); c.globalAlpha = 1;
      c.font = `${Math.max(14, R * 1.6)}px serif`; c.textAlign = 'center'; c.fillText('👑', lead.x, lead.y - pr - 4); }
    // winner spotlight + fireworks
    if (phase === 'end' && doneShown) { const w = P.find(q => q.p.t === winner); if (w) { const sg = c.createRadialGradient(w.x, w.y, 0, w.x, w.y, 160); sg.addColorStop(0, 'rgba(255,230,140,.35)'); sg.addColorStop(1, 'rgba(255,230,140,0)'); c.fillStyle = sg; c.beginPath(); c.arc(w.x, w.y, 160, 0, 7); c.fill(); }
      if (frame % 18 === 0 && parts.length < 600) { const f = C.at(C.FIN); burst(f.x - 200 + Math.random() * 500, f.y - 120 - Math.random() * 200, 40, [['#ffd84d', '#fff'], ['#ff4d6d', '#fff'], ['#5d9bff', '#fff'], ['#22d36b', '#ffd84d']][frame % 4], 220, 1.2, 3.5); } }
    // particles
    for (let i = parts.length - 1; i >= 0; i--) { const q = parts[i]; q.l -= dt; if (q.l <= 0) { parts.splice(i, 1); continue; } q.vy += 260 * dt; q.vx *= 0.985; q.x += q.vx * dt; q.y += q.vy * dt; c.globalAlpha = Math.min(1, q.l / q.L * 1.5); c.fillStyle = q.c; c.beginPath(); c.arc(q.x, q.y, q.s, 0, 7); c.fill(); } c.globalAlpha = 1;
    // vignette + photo-finish film look
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = vg; c.fillRect(0, 0, cw, ch);
    if (zoomIn) { c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(0, 0, cw, ch * 0.07); c.fillRect(0, ch * 0.93, cw, ch * 0.07); }
    if (frame % 3 === 0) drawMini(P, phase === 'pre' ? null : lead);
    if (phase !== 'pre') { const pct = Math.min(1, lead.s / C.FIN); progI.style.width = (pct * 100).toFixed(1) + '%'; progB.style.left = (pct * 100).toFixed(1) + '%'; progB.style.background = lead.p.color; }
    return order;
  }
  const sync = () => Date.now() + (opts.offset || 0);
  let t0 = opts.live && race.startAt ? Date.parse(race.startAt) : (opts.instant ? sync() - dur - 12000 : sync() + 3600);
  if (opts.live && sync() - t0 > dur + 8000) opts.instant = true;
  const warp = photoEnd ? q => q < 0.78 ? q / 0.78 * 0.9 : 0.9 + (q - 0.78) / 0.22 * 0.1 : q => q < 0.86 ? q / 0.86 * 0.93 : 0.93 + (q - 0.86) / 0.14 * 0.07;
  const lbl = t => `#${t}${nm(t) ? ' ' + short(nm(t)) : ''}`;
  function comm(order, u) { const ld = order[0].p.t, z = C.at(order[0].s).z;
    const zi = zones.find(q => q[0] === z); if (zi && !said[z]) { said[z] = 1; banner(zi[1], zi[2], zi[3]); }
    if (lastLeader !== ld && u > 0.02) { say(lastLeader === null ? `${lbl(ld)} is first out of the gate!` : u > 0.85 ? `${lbl(ld)} hits the front – what a finish!` : `${lbl(ld)} takes the lead!`); if (lastLeader !== null) try { Sound.tick(); } catch { } lastLeader = ld; return; }
    if (z === 'spiral' && !said.sp) { said.sp = 1; return say(`Into the Swale Spiral – round and round they go!`); }
    if (z === 'split' && !said.split2) { said.split2 = 1; return say(`The Splitter! Left lane or right lane?`); }
    if (z === 'jump' && !said.jump2) { said.jump2 = 1; return say(`🚀 The Leysdown Leap – ${lbl(ld)} flies over!`); }
    if (z === 'final' && !said.fin) { said.fin = 1; const gap = order[0].s - order[1].s; return say(gap < 25 ? `Neck and neck down the final straight!` : ending === 'comeback' ? `Here comes a late charge through the pack…` : ending === 'runaway' ? `${lbl(ld)} is clear – nothing can catch them!` : `Into the final straight – ${lbl(ld)} leads!`); } }
  return new Promise(res => {
    let lastCount = null, stop = false, lastB = 0;
    function finish(order) { if (doneShown) return; doneShown = true; const w = race.names && race.names[winner] || {}, wp = ps.find(p => p.t === winner);
      lapEl.textContent = 'FINISHED'; say(`🏆 Marble ${winner} wins${w.name ? ' – congratulations ' + w.name : ''}!`);
      big.innerHTML = `<div class="gx-win mr-win"><div class="mr-ball" style="--c:${wp ? wp.color : '#ffd84d'}"><span>${winner}</span></div><small>🏆 WINNER</small><b>Marble ${winner}</b><span>${esc(w.name || '')}${w.town ? ' · ' + esc(w.town) : ''}</span>${{ photo: '<em>by a whisker! 📸</em>', deadheat: '<em>by a hair! 📸</em>', comeback: '<em>from the back of the pack!</em>', runaway: '<em>by a mile!</em>' }[ending] || ''}</div>`;
      const top3 = ps.slice().sort((a, b) => a.f - b.f).slice(0, 3); pod.innerHTML = `<div class="gx-pod">${[1, 0, 2].map(i => top3[i] ? `<div class="pd p${i + 1}"><span class="pd-dot mr-dot" style="--c:${top3[i].color}">${top3[i].t}</span><b>${who(top3[i].t)}</b><i>${i + 1}</i></div>` : '').join('')}</div>`;
      boardUpd(order, 'end'); if (!opts.instant) { Sound.fanfare(); confetti(root); } setTimeout(() => root.classList.add('podium'), opts.instant ? 0 : 2600); res(); }
    function step() {
      if (stop || !root.isConnected) { ro.disconnect(); return res(); }
      const now = sync(), e = now - t0, t = now / 1000;
      if (e < 0) { const order = render(0, t, 'pre'); if (frame % 20 === 1) boardUpd(order, 'pre'); const sec = Math.ceil(-e / 1000);
        if (sec <= 3) { if (lastCount !== sec) { lastCount = sec; big.innerHTML = `<div class="gx-count mr-cnt">${sec}</div>`; Sound.beep(); } }
        else if (!big.querySelector('.mr-intro')) big.innerHTML = `<div class="mr-intro"><small>SHEPPEY ELITE RAFFLES PRESENTS</small><b>MARBLE RUN</b><span>${n.toLocaleString()} marbles · 1 winner</span><em>Gate opens in <i>${sec}</i>s</em></div>`;
        else big.querySelector('.mr-intro i').textContent = sec;
        lapEl.textContent = `${n.toLocaleString()} marbles`; say(`${n.toLocaleString()} marbles loaded in the hopper – one winner!`); }
      else if (e < dur) { if (lastCount !== 0) { lastCount = 0; big.innerHTML = '<div class="gx-count go mr-cnt">GO!</div>'; Sound.go(); const g0 = C.at(C.hopEnd); burst(700, 30, 40, ['#ffd84d', '#fff', '#ff4d6d'], 260, 0.9, 3); setTimeout(() => { if (big.querySelector('.go')) big.innerHTML = ''; }, 900); }
        const u = warp(e / dur), order = render(u, t, 'run'); lapEl.textContent = `${Math.min(100, Math.round(order[0].s / C.FIN * 100))}%`;
        if (now - lastB > 700) { lastB = now; boardUpd(order, 'run'); comm(order, u); }
        if (photoEnd && u > 0.95 && !big.dataset.photo) { big.dataset.photo = 1; big.innerHTML = `<div class="gx-flash">📸 ${ending === 'deadheat' ? 'TOO CLOSE TO CALL!' : 'PHOTO FINISH!'}</div>`; setTimeout(() => { if (big.querySelector('.gx-flash')) big.innerHTML = ''; }, 2000); } }
      else { const u = 1 + Math.min(0.25, (e - dur) / dur * 0.5), order = render(u, t, 'end');
        if (!doneShown) { if (photoEnd && !opts.instant && e - dur < 2400) { if (!root.dataset.chk) { root.dataset.chk = 1; root.classList.add('flash'); setTimeout(() => root.classList.remove('flash'), 400); Sound.drum(); say('📸 Checking the photo…'); lapEl.textContent = 'PHOTO FINISH'; } } else finish(order); }
        else if (frame % 30 === 0) boardUpd(order, 'end'); }
      requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
    el._stopRace = () => { stop = true; };
  });
}
// ============ ELIMINATION GAMES: Rocket Launch + Tower Drop – everyone starts, the drawn winner is the last one standing ============
function elimPlan(race, winner, salt, endings) {
  const r = prng((race.seed || 1) ^ salt), n = race.field.length, ending = endings[Math.floor(r() * endings.length)];
  const others = race.field.filter(t => t !== winner); for (let i = others.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [others[i], others[j]] = [others[j], others[i]]; }
  const W = n <= 3 ? 1 : n <= 8 ? 3 : n <= 30 ? 4 : n <= 100 ? 5 : 6, waveT = Array.from({ length: W }, (_, j) => W === 1 ? 0.5 : 0.16 + j * (0.62 / (W - 1)));
  // later waves are smaller: weight each wave so the field thins out gradually
  const pool = others.slice(2), wt = waveT.map((_, j) => Math.pow(0.72, j)), ws = wt.reduce((a, b) => a + b, 0); const cnt = wt.map(w => Math.floor(pool.length * w / ws)); let left = pool.length - cnt.reduce((a, b) => a + b, 0); for (let j = 0; left > 0; j = (j + 1) % W, left--) cnt[j]++;
  const out = new Map(); let k = 0; cnt.forEach((cn, j) => { for (let q = 0; q < cn; q++) out.set(pool[k++], { wave: j, at: waveT[j] }); });
  if (others[1] !== undefined) out.set(others[1], { wave: W, at: 0.86 }); if (others[0] !== undefined) out.set(others[0], { wave: W + 1, at: 0.95 });
  const lane = race.field.slice(); for (let i = lane.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [lane[i], lane[j]] = [lane[j], lane[i]]; }
  const ps = race.field.map((t, i) => ({ t, i, color: COLORS[i % COLORS.length], out: out.get(t) || null, lane: lane.indexOf(t), rank: t === winner ? 0 : others.indexOf(t) + 1, f1: 0.6 + r() * 1.6, f2: 1.5 + r() * 2.5, p1: r() * 6.28, p2: r() * 6.28, v: r(), spin: (r() - 0.5) * 8, dx: (r() - 0.5) * 0.25 }));
  return { ending, ps, waveT, W, r };
}
function elimShell(el, race, opts, cls, ico, title, unit) {
  const LB = !((el.getBoundingClientRect().width / (el.currentCSSZoom || 1)) < 640 && !opts.fill);
  el.innerHTML = `<div class="gx gx-marble gx-elim ${cls} ${LB ? 'gx-lb' : ''}"><canvas class="gx-cv"></canvas>
    <div class="gx-top"><span class="gx-title">${ico} ${title}${race.of > 1 ? ` · Draw ${race.index + 1} of ${race.of}` : ''}</span><span class="gx-lap"></span>${sndBtn()}</div>
    ${LB ? `<div class="gx-lbd"><div class="gx-lbh"><span>POS</span><span>${unit} · NAME</span></div><div class="gx-lbr"></div><div class="mr-mine"></div><div class="el-out"></div><div class="mr-count"></div></div>` : '<div class="gx-board"></div>'}
    <div class="mr-ban"></div><div class="gx-ticker"><span>Get ready…</span></div><div class="gx-big"></div><div class="gx-podium"></div></div>`;
  const root = el.firstElementChild, q = s => root.querySelector(s);
  const S = { LB, root, cv: q('.gx-cv'), big: q('.gx-big'), tick: q('.gx-ticker span'), lap: q('.gx-lap'), pod: q('.gx-podium'), board: q('.gx-board'), lbr: q('.gx-lbr'), mineEl: q('.mr-mine'), outEl: q('.el-out'), cnt: q('.mr-count'), ban: q('.mr-ban'), cw: 0, ch: 0, dpr: 1, phone: false };
  S.c = S.cv.getContext('2d');
  S.size = () => { S.cw = root.getBoundingClientRect().width / (root.currentCSSZoom || 1); S.phone = S.cw < 640 && !opts.fill; S.ch = opts.fill ? Math.round(el.getBoundingClientRect().height / (el.currentCSSZoom || 1)) : Math.round(S.cw * (S.phone ? 1.25 : 0.6)); root.style.height = S.ch + 'px'; S.dpr = Math.min(2, window.devicePixelRatio || 1); S.cv.width = S.cw * S.dpr; S.cv.height = S.ch * S.dpr; S.cv.style.width = S.cw + 'px'; S.cv.style.height = S.ch + 'px';
    if (S.lbr) S.lbr.style.setProperty('--rh', Math.max(22, Math.min(40, S.lbr.clientHeight / 10)) + 'px'); };
  S.size(); S.ro = new ResizeObserver(S.size); S.ro.observe(root);
  S.say = s => { if (S.tick.textContent === s) return; S.tick.textContent = s; S.tick.classList.remove('in'); void S.tick.offsetWidth; S.tick.classList.add('in'); };
  S.banner = (i, txt, col) => { S.ban.innerHTML = `<div style="--bc:${col}"><span>${i}</span><b>${txt}</b></div>`; S.ban.classList.remove('go'); void S.ban.offsetWidth; S.ban.classList.add('go'); try { Sound.whoosh(); } catch { } };
  const nm = t => (race.names && race.names[t] ? race.names[t].name : '') || '', short = s2 => { const a = String(s2).trim().split(/\s+/); return a.length > 1 ? a[0] + ' ' + a[a.length - 1][0] + '.' : s2; };
  S.nm = nm; S.short = t => short(nm(t)) || 'Ticket ' + t; S.who = t => esc(S.short(t)); S.mine = new Set((opts.mine || []).map(Number));
  // leaderboard: still in (ordered by the game), recently out in red
  const rows = new Map(), lastRank = new Map();
  S.boardUpd = (alive, outs, phase, winner, total) => {
    if (!S.LB) { if (S.board) S.board.innerHTML = alive.slice(0, S.phone ? 3 : 5).map((p, k) => `<div class="${phase === 'end' && k === 0 ? 'win' : ''}"><i>${k + 1}</i><b style="--c:${p.color}">${p.t}</b><span>${S.who(p.t)}</span></div>`).join(''); return; }
    const rh = parseFloat(S.lbr.style.getPropertyValue('--rh')) || 24, NR = Math.max(3, Math.min(10, Math.floor(S.lbr.clientHeight / rh))), show = alive.slice(0, NR), keep = new Set(show.map(p => p.t));
    if (!S.lbr.querySelector('.mr-rk')) for (let k = 0; k < 10; k++) { const e = document.createElement('div'); e.className = 'mr-rk'; e.textContent = k + 1; S.lbr.appendChild(e); }
    S.lbr.querySelectorAll('.mr-rk').forEach((e, k) => { e.style.transform = `translateY(${k * rh}px)`; e.style.display = k < NR ? '' : 'none'; e.style.opacity = k < show.length ? 1 : 0.2; e.textContent = k === 0 && phase !== 'pre' ? '👑' : k + 1; e.classList.toggle('lead', k === 0 && phase !== 'pre'); });
    for (const [t, r] of rows) if (!keep.has(t)) { rows.delete(t); r.style.opacity = 0; setTimeout(() => r.remove(), 400); }
    show.forEach((p, k) => { let r = rows.get(p.t); if (!r) { r = document.createElement('div'); r.className = 'gx-lrow' + (S.mine.has(p.t) ? ' mine' : ''); r.innerHTML = `<i></i><b style="--c:${p.color}">${p.t}</b><span>${S.who(p.t)}</span><u></u>`; r.style.transform = `translateY(${10.5 * rh}px)`; r.style.opacity = 0; S.lbr.appendChild(r); rows.set(p.t, r); void r.offsetWidth; }
      const was = lastRank.get(p.t), mv = phase === 'run' && was != null ? was - k : 0; if (mv) { const u = r.querySelector('u'); u.textContent = mv > 0 ? '▲' : '▼'; u.className = mv > 0 ? 'up' : 'dn'; clearTimeout(r._mt); r._mt = setTimeout(() => { u.textContent = ''; u.className = ''; }, 1400); }
      r.style.opacity = 1; r.style.transform = `translateY(${k * rh}px)`; r.classList.toggle('lead', k === 0 && phase !== 'pre'); r.classList.toggle('win', phase === 'end' && k === 0); r.classList.toggle('podium', false); });
    alive.forEach((p, k) => lastRank.set(p.t, k));
    const my = alive.map((p, k) => ({ p, k })).filter(o => S.mine.has(o.p.t) && o.k >= NR).slice(0, 2); S.mineEl.innerHTML = my.map(o => `<div class="gx-lrow mine"><i>${o.k + 1}</i><b style="--c:${o.p.color}">${o.p.t}</b><span>Your ${unit.toLowerCase()}</span></div>`).join('');
    S.outEl.innerHTML = outs.length && phase !== 'pre' ? `<small>JUST OUT</small>${outs.slice(0, S.ch < 700 ? 2 : 4).map(p => `<div class="gx-lrow out"><b style="--c:${p.color}">${p.t}</b><span>${S.who(p.t)}</span><u class="dn">OUT</u></div>`).join('')}` : '';
    S.cnt.textContent = `${alive.length.toLocaleString()} of ${total.toLocaleString()} still in`;
  };
  S.finish = (winner, ending, notes, top3, card) => { const w = race.names && race.names[winner] || {};
    S.lap.textContent = 'FINISHED'; S.say(`🏆 ${unit[0] + unit.slice(1).toLowerCase()} ${winner} wins${w.name ? ' – congratulations ' + w.name : ''}!`);
    S.big.innerHTML = `<div class="gx-win mr-win">${card}<small>🏆 WINNER</small><b>${unit[0] + unit.slice(1).toLowerCase()} ${winner}</b><span>${esc(w.name || '')}${w.town ? ' · ' + esc(w.town) : ''}</span>${notes[ending] ? `<em>${notes[ending]}</em>` : ''}</div>`;
    S.pod.innerHTML = `<div class="gx-pod">${[1, 0, 2].map(i => top3[i] ? `<div class="pd p${i + 1}"><span class="pd-dot mr-dot" style="--c:${top3[i].color}">${top3[i].t}</span><b>${S.who(top3[i].t)}</b><i>${i + 1}</i></div>` : '').join('')}</div>`;
    if (!opts.instant) { Sound.fanfare(); confetti(root); } setTimeout(() => root.classList.add('podium'), opts.instant ? 0 : 2800); };
  S.intro = (sec, big, sub) => { if (!S.big.querySelector('.mr-intro')) S.big.innerHTML = `<div class="mr-intro"><small>SHEPPEY ELITE RAFFLES PRESENTS</small><b>${big}</b><span>${sub}</span><em>Starting in <i>${sec}</i>s</em></div>`; else S.big.querySelector('.mr-intro i').textContent = sec; };
  return S;
}
// ---------- ROCKET LAUNCH ----------
function runRocket(el, race, winner, opts = {}) {
  const n = race.field.length, dur = race.dur || 36000, { ending, ps, waveT } = elimPlan(race, winner, 0x51f15e, ['dogfight', 'sputter', 'boost', 'clear']);
  const S = elimShell(el, race, opts, 'gx-rocket', '🚀', 'Rocket Launch', 'ROCKET'), c = S.c, FONT = "'Russo One', Inter, sans-serif";
  const W2 = ps.find(p => p.t === winner), RU = ps.find(p => p.rank === 1), smooth = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  // altitude while the engine burns (0 = pad, 1 = the moon)
  const climb = (p, u) => { if (p.t === winner) { let a = u + 0.03 * Math.sin(u * p.f1 * 6.28 + p.p1) * Math.sin(Math.PI * u); if (ending === 'boost') a -= 0.17 * smooth(0.15, 0.55, u) * (1 - smooth(0.84, 0.99, u)); return a; }
    if (p.rank === 1) { if (ending === 'dogfight') return u * 0.997 - 0.004 + 0.012 * Math.sin(u * 9 + p.p1) * Math.sin(Math.PI * u); if (ending === 'sputter') return u * 1.02 - 0.015; if (ending === 'boost') return u * 0.985; return u * 0.9; }
    return u * (0.8 + 0.16 * p.v) + 0.04 * Math.sin(u * p.f1 * 6.28 + p.p1) * Math.sin(Math.PI * u) + 0.015 * Math.sin(u * p.f2 * 6.28 + p.p2); };
  const outU = p => p.out ? (p.rank === 1 ? (ending === 'sputter' ? 0.955 : ending === 'clear' ? 0.9 : 0.995) : p.out.at + (p.i % 7) * 0.006) : Infinity;
  const alt = (p, u) => { const uo = outU(p); if (u < uo) return Math.max(0, climb(p, u)); const a0 = Math.max(0, climb(p, uo)), d = u - uo; return a0 + 0.06 * d - 6 * d * d; };
  const stars = Array.from({ length: 160 }, (_, i) => { const r = prng(i * 53 + 3); return [r(), r(), r() * 1.8 + 0.3, r() * 6.28]; });
  const parts = [], ex = [], shoot = []; const puff = (x, y, k, cols, sp, life, sz) => { for (let i = 0; i < k; i++) { const a = Math.random() * 6.28, v = sp * (0.3 + Math.random()); parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: life, L: life, c: cols[i % cols.length], s: sz * (0.6 + Math.random()) }); } };
  // pre-rendered nebula (drawn once, then just scrolled – cheap on phones)
  let neb = null; const mkNeb = () => { const o = document.createElement('canvas'); o.width = 512; o.height = 1024; const x = o.getContext('2d'), r = prng(77);
    for (let i = 0; i < 16; i++) { const cx = r() * 512, cy = r() * 1024, R = 90 + r() * 200, col = [[80, 60, 255], [255, 40, 110], [30, 160, 255], [160, 60, 255]][i % 4], g2 = x.createRadialGradient(cx, cy, 0, cx, cy, R); g2.addColorStop(0, `rgba(${col},${0.16 + r() * 0.12})`); g2.addColorStop(1, `rgba(${col},0)`); x.fillStyle = g2; x.fillRect(cx - R, cy - R, R * 2, R * 2); } return o; };
  let frame = 0, lastT = 0, doneShown = false, said = {}, lastLeader = null, cam = { z: 1, y: 0, x: null };
  const geo = () => { const L = S.LB && !S.phone ? S.cw * 0.27 : 0, top = S.ch * 0.2, bot = S.ch - 90; return { L, R: S.cw - 20, top, bot }; };
  function drawRocket(x, y, s, col, ang, burning, t, hi) {
    c.save(); c.translate(x, y); c.rotate(ang);
    if (burning) { const fl = s * (1.6 + 0.5 * Math.sin(t * 40 + x)); const g = c.createLinearGradient(0, s * 0.9, 0, s * 0.9 + fl * 1.6); g.addColorStop(0, '#fff6c8'); g.addColorStop(0.3, '#ffd84d'); g.addColorStop(0.7, '#ff6a00'); g.addColorStop(1, 'rgba(255,60,0,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(-s * 0.32, s * 0.85); c.quadraticCurveTo(0, s * 0.9 + fl * 2, s * 0.32, s * 0.85); c.fill(); }
    if (hi) { c.fillStyle = hi; c.beginPath(); c.arc(0, 0, s * 1.5, 0, 7); c.fill(); }
    const body = c.createLinearGradient(-s * 0.4, 0, s * 0.4, 0); body.addColorStop(0, '#b9c3e0'); body.addColorStop(0.45, '#ffffff'); body.addColorStop(1, '#8e9abd'); c.fillStyle = body;
    c.beginPath(); c.moveTo(0, -s * 1.1); c.bezierCurveTo(s * 0.45, -s * 0.6, s * 0.42, s * 0.4, s * 0.32, s * 0.9); c.lineTo(-s * 0.32, s * 0.9); c.bezierCurveTo(-s * 0.42, s * 0.4, -s * 0.45, -s * 0.6, 0, -s * 1.1); c.fill();
    c.fillStyle = col; c.beginPath(); c.moveTo(0, -s * 1.1); c.bezierCurveTo(s * 0.3, -s * 0.85, s * 0.36, -s * 0.6, s * 0.38, -s * 0.45); c.lineTo(-s * 0.38, -s * 0.45); c.bezierCurveTo(-s * 0.36, -s * 0.6, -s * 0.3, -s * 0.85, 0, -s * 1.1); c.fill();
    c.beginPath(); c.moveTo(s * 0.3, s * 0.3); c.lineTo(s * 0.7, s * 0.95); c.lineTo(s * 0.3, s * 0.8); c.closePath(); c.moveTo(-s * 0.3, s * 0.3); c.lineTo(-s * 0.7, s * 0.95); c.lineTo(-s * 0.3, s * 0.8); c.closePath(); c.fill();
    c.fillStyle = '#1c3a8c'; c.beginPath(); c.arc(0, -s * 0.15, s * 0.2, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = Math.max(1, s * 0.06); c.stroke(); c.restore(); }
  function render(u, t, phase) {
    frame++; const dt = Math.min(0.05, lastT ? t - lastT : 0.016); lastT = t; const g = geo(), w = g.R - g.L;
    c.setTransform(S.dpr, 0, 0, S.dpr, 0, 0); const sk = c.createLinearGradient(0, 0, 0, S.ch), up = Math.min(1, u); sk.addColorStop(0, '#01010a'); sk.addColorStop(0.55, up < 0.3 ? '#0a1a5c' : '#080f3a'); sk.addColorStop(1, up < 0.5 ? '#2a3f9a' : '#16236a'); c.fillStyle = sk; c.fillRect(0, 0, S.cw, S.ch);
    if (!neb) neb = mkNeb(); { c.globalAlpha = 0.5 + 0.3 * up; const nh = S.cw * 2, off = (up * 260) % nh; c.drawImage(neb, g.L - 20, -nh * 0.4 + off * 0.5, S.cw, nh); c.globalAlpha = 1; }
    // far planet with ring (parallax)
    { const px = S.cw * 0.78, py = S.ch * 0.18 + up * 90, pr = Math.max(26, S.cw * 0.06), pg = c.createRadialGradient(px - pr * 0.4, py - pr * 0.4, pr * 0.1, px, py, pr); pg.addColorStop(0, '#ffb86b'); pg.addColorStop(1, '#6a2fb5'); c.save(); c.globalAlpha = 0.85; c.fillStyle = pg; c.beginPath(); c.arc(px, py, pr, 0, 7); c.fill(); c.strokeStyle = 'rgba(255,220,170,.55)'; c.lineWidth = pr * 0.16; c.beginPath(); c.ellipse(px, py, pr * 1.7, pr * 0.42, -0.35, 0, 6.3); c.stroke(); c.restore(); }
    for (const [sx, sy, sr, ph] of stars) { const dz = 0.4 + sr * 0.4; c.globalAlpha = 0.35 + 0.55 * Math.abs(Math.sin(t * 1.6 + ph)); c.fillStyle = sr > 1.7 ? '#fff6d0' : '#dfe8ff'; c.fillRect(g.L + sx * w, ((sy * S.ch + up * 220 * dz) % S.ch), sr * 1.15, sr * 1.15); } c.globalAlpha = 1;
    // shooting stars + speed streaks
    if (phase === 'run' && frame % 90 === 0) shoot.push({ x: g.L + Math.random() * w, y: Math.random() * S.ch * 0.4, l: 0.7 });
    for (let i = shoot.length - 1; i >= 0; i--) { const q = shoot[i]; q.l -= 0.016; q.x -= 7; q.y += 4; if (q.l <= 0) { shoot.splice(i, 1); continue; } const sg = c.createLinearGradient(q.x, q.y, q.x + 70, q.y - 40); sg.addColorStop(0, `rgba(255,255,255,${q.l})`); sg.addColorStop(1, 'rgba(255,255,255,0)'); c.strokeStyle = sg; c.lineWidth = 2; c.beginPath(); c.moveTo(q.x, q.y); c.lineTo(q.x + 70, q.y - 40); c.stroke(); }
    if (phase === 'run') { c.strokeStyle = 'rgba(190,210,255,.10)'; c.lineWidth = 1; for (let i = 0; i < 18; i++) { const sx = g.L + ((i * 97.3) % w), sy = ((t * 380 * (0.5 + (i % 5) * 0.2) + i * 140) % (S.ch + 140)) - 70; c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx, sy + 46 + (i % 4) * 14); c.stroke(); } }
    // finale zoom towards the moon
    const yOf0 = a => g.bot - a * (g.bot - g.top), lw0 = w / n;
    let lx = g.L + w / 2; { let best = -1; for (const p of ps) { const a = alt(p, u); if (u < outU(p) && a > best) { best = a; lx = g.L + (p.lane + 0.5) * lw0; } } }
    const tz = 1; cam.z += (tz - cam.z) * 0.04; cam.x = cam.x == null ? g.L + w / 2 : cam.x + ((phase === 'end' ? g.L + w / 2 : lx) - cam.x) * 0.05;
    const zc = { x: Math.max(g.L + w / 2 / cam.z, Math.min(g.R - w / 2 / cam.z, cam.x)), y: g.top };
    c.setTransform(S.dpr * cam.z, 0, 0, S.dpr * cam.z, S.dpr * (g.L + w / 2 - zc.x * cam.z), S.dpr * (zc.y - zc.y * cam.z + (cam.z - 1) * 60));
    const yOf = a => g.bot - a * (g.bot - g.top);
    // moon
    const mx = g.L + w / 2, my = g.top - 40, mr = Math.min(120, w * 0.09); const mg = c.createRadialGradient(mx, my, mr * 0.2, mx, my, mr * 2.4); mg.addColorStop(0, 'rgba(255,250,220,.35)'); mg.addColorStop(1, 'rgba(255,250,220,0)'); c.fillStyle = mg; c.beginPath(); c.arc(mx, my, mr * 2.4, 0, 7); c.fill();
    const mb = c.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, mr * 0.1, mx, my, mr); mb.addColorStop(0, '#ffffff'); mb.addColorStop(1, '#bfc3d6'); c.fillStyle = mb; c.beginPath(); c.arc(mx, my, mr, 0, 7); c.fill(); c.fillStyle = 'rgba(120,125,150,.35)'; [[-0.3, -0.1, 0.18], [0.25, 0.3, 0.14], [0.1, -0.4, 0.1], [-0.2, 0.45, 0.08]].forEach(([a, b, r2]) => { c.beginPath(); c.arc(mx + a * mr, my + b * mr, r2 * mr, 0, 7); c.fill(); });
    // finish line
    c.setLineDash([14, 10]); c.lineDashOffset = -t * 40; c.strokeStyle = '#ffd84d'; c.lineWidth = 3; c.beginPath(); c.moveTo(g.L + 10, g.top); c.lineTo(g.R - 10, g.top); c.stroke(); c.setLineDash([]);
    c.font = `400 ${Math.max(14, S.cw * 0.012)}px ${FONT}`; c.textAlign = 'left'; c.textBaseline = 'bottom'; c.fillStyle = '#ffd84d'; c.textBaseline = 'top'; c.fillText('🌙 FIRST TO THE MOON WINS', g.L + 16, g.top + 8); c.textBaseline = 'bottom';
    // altitude markers
    c.textAlign = 'right'; c.fillStyle = 'rgba(207,224,255,.45)'; c.font = `800 11px Inter`; for (const q of [0.25, 0.5, 0.75]) { const y = yOf(q); c.fillRect(g.R - 50, y, 40, 1); c.fillText(Math.round(q * 384) + 'k km', g.R - 12, y - 3); }
    // ground + pad
    const gg = c.createLinearGradient(0, g.bot, 0, S.ch); gg.addColorStop(0, '#2a3358'); gg.addColorStop(1, '#0c1230'); c.fillStyle = gg; c.fillRect(g.L, g.bot + 14, w, S.ch); c.fillStyle = '#ffd84d'; c.fillRect(g.L, g.bot + 12, w, 3);
    // rockets
    const rowsR = n <= 24 ? 1 : n <= 60 ? 2 : n <= 110 ? 3 : 4, colsR = Math.ceil(n / rowsR), lw = w / colsR, sz = Math.max(7, Math.min(28, lw * 0.5)), rowGap = rowsR > 1 ? sz * 1.7 : 0, labelsAll = n <= (S.cw < 700 ? 6 : 30), botR = g.bot - (rowsR - 1) * rowGap, yRow = (p, a) => botR + (p.lane % rowsR) * rowGap - a * (botR - g.top);
    const P = ps.map(p => { let a = alt(p, u); const uo = outU(p), out = u >= uo; let x = g.L + (Math.floor(p.lane / rowsR) + 0.5 + ((p.lane % rowsR) % 2) * 0.22) * lw + (out ? p.dx * (u - uo) * 600 : Math.sin(t * 2 + p.p1) * 1.2);
      if (p.t === winner && u > 1) { const k = Math.min(1, (u - 1) / 0.05), e2 = 1 - Math.pow(1 - k, 3); a = 1 + 0.1 * e2; x = x + (g.L + w / 2 - x) * e2; } return { p, a, out, x, y: yRow(p, Math.max(-0.05, a)) }; });
    const alive = P.filter(q => !q.out && (phase === 'pre' || true)).sort((a, b) => b.a - a.a), lead = alive[0];
    for (const q of P) { if (q.y > S.ch + 40 || (q.out && q.y > g.bot + 6 + rowGap * (rowsR - 1))) continue; const p = q.p, uo = outU(p), fall = q.out, ang = fall ? (u - uo) * p.spin * 6 : 0, burning = !fall && phase !== 'pre', isW = phase === 'end' && p.t === winner;
      if (!fall && phase !== 'pre' && q.a > 0.02) { const tg = c.createLinearGradient(0, q.y, 0, Math.min(g.bot, q.y + 140)); tg.addColorStop(0, 'rgba(255,200,80,.35)'); tg.addColorStop(1, 'rgba(255,120,40,0)'); c.strokeStyle = tg; c.lineWidth = sz * 0.5; c.beginPath(); c.moveTo(q.x, q.y + sz); c.lineTo(q.x, Math.min(g.bot, q.y + 140)); c.stroke(); }
      if (fall && frame % 3 === 0 && q.y < g.bot) parts.push({ x: q.x, y: q.y, vx: (Math.random() - 0.5) * 20, vy: -10, l: 1, L: 1, c: 'rgba(170,170,190,.5)', s: sz * 0.5 });
      if (burning && q.a > 0.01 && ex.length < 900 && (q === lead || frame % 2 === 0)) { const k = q === lead ? 3 : 1; for (let j = 0; j < k; j++) ex.push({ x: q.x + (Math.random() - 0.5) * sz * 0.35, y: q.y + sz * 0.95, vx: (Math.random() - 0.5) * 26, vy: 90 + Math.random() * 120, l: 0.55 + Math.random() * 0.35, L: 0.9, s: sz * (0.13 + Math.random() * 0.16), h: q === lead ? 0 : 1 }); }
      if (burning) { c.save(); c.globalCompositeOperation = 'lighter'; const hg = c.createRadialGradient(q.x, q.y + sz * 1.2, 0, q.x, q.y + sz * 1.2, sz * 3); hg.addColorStop(0, q === lead ? 'rgba(255,190,80,.55)' : 'rgba(255,140,60,.28)'); hg.addColorStop(1, 'rgba(255,100,0,0)'); c.fillStyle = hg; c.fillRect(q.x - sz * 3, q.y - sz * 1.8, sz * 6, sz * 6); c.restore(); }
      drawRocket(q.x, q.y, sz, p.color, ang, burning, t, isW ? 'rgba(255,216,77,.5)' : S.mine.has(p.t) ? 'rgba(34,211,107,.45)' : null);
      if (fall && !p._boom && q.y >= botR + (p.lane % rowsR) * rowGap) { p._boom = 1; puff(q.x, q.y, 10, ['#ff6a00', '#ffd84d', '#888'], 90, 0.6, 3); }
      // labels: ticket + name under the rocket
      const showName = !fall && (labelsAll || q === lead || alive.indexOf(q) < (S.cw < 700 ? 2 : 5) || S.mine.has(p.t));
      if (showName && phase !== 'end' || (phase === 'end' && isW)) { const fs = Math.max(11, Math.min(14, sz * 0.8)); c.textAlign = 'center'; c.textBaseline = 'top'; c.font = `900 ${fs}px Inter`; const ty = q.y + sz * 1.05 + (burning ? sz * 1.2 : 2);
        const txt = `#${p.t} ${S.short(p.t)}`, tw = c.measureText(txt).width + 10; c.fillStyle = q === lead ? 'rgba(255,216,77,.95)' : 'rgba(4,8,24,.85)'; c.beginPath(); c.roundRect(q.x - tw / 2, ty, tw, fs + 6, 6); c.fill(); c.fillStyle = q === lead ? '#1a1000' : '#fff'; c.fillText(txt, q.x, ty + 3); }
      else if (!fall && sz >= 9) { c.fillStyle = '#111'; c.font = `900 ${sz * 0.42}px Inter`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(p.t, q.x, q.y + sz * 0.15); } }
    if (lead && phase === 'run') { c.font = `${Math.max(16, sz * 1.2)}px serif`; c.textAlign = 'center'; c.textBaseline = 'bottom'; c.fillText('👑', lead.x, lead.y - sz * 1.2); }
    c.save(); c.globalCompositeOperation = 'lighter'; for (let i = ex.length - 1; i >= 0; i--) { const q = ex[i]; q.l -= dt; if (q.l <= 0) { ex.splice(i, 1); continue; } q.x += q.vx * dt; q.y += q.vy * dt; const k = q.l / q.L; c.globalAlpha = Math.min(0.85, k * 0.9); c.fillStyle = k > 0.6 ? '#fff3b0' : k > 0.3 ? '#ffb02e' : '#ff4a1a'; c.beginPath(); c.arc(q.x, Math.min(q.y, g.bot + 10), q.s * (0.6 + (1 - k) * 0.7), 0, 7); c.fill(); } c.restore(); c.globalAlpha = 1;
    for (let i = parts.length - 1; i >= 0; i--) { const q = parts[i]; q.l -= dt; if (q.l <= 0) { parts.splice(i, 1); continue; } q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 30 * dt; c.globalAlpha = q.l / q.L; c.fillStyle = q.c; c.beginPath(); c.arc(q.x, q.y, q.s * (1.6 - q.l / q.L), 0, 7); c.fill(); } c.globalAlpha = 1;
    if (phase === 'end' && frame % 14 === 0 && parts.length < 500) puff(mx + (Math.random() - 0.5) * mr * 3, my + (Math.random() - 0.5) * mr * 2, 26, ['#ffd84d', '#fff', '#ff4d6d', '#5d9bff'], 160, 1.1, 3);
    c.setTransform(S.dpr, 0, 0, S.dpr, 0, 0); if (u > 0.9 && (ending === 'dogfight') && phase === 'run') { c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(0, 0, S.cw, S.ch * 0.06); c.fillRect(0, S.ch * 0.94, S.cw, S.ch * 0.06); }
    return { alive, outs: P.filter(q => q.out).sort((a, b) => outU(b.p) - outU(a.p)).map(q => q.p), lead };
  }
  const sync = () => Date.now() + (opts.offset || 0);
  let t0 = opts.live && race.startAt ? Date.parse(race.startAt) : (opts.instant ? sync() - dur - 12000 : sync() + 3600);
  if (opts.live && sync() - t0 > dur + 8000) opts.instant = true;
  const warp = q => q < 0.84 ? q / 0.84 * 0.88 : 0.88 + (q - 0.84) / 0.16 * 0.12;
  return new Promise(res => {
    let lastCount = null, stop = false, lastB = 0, wavesSaid = new Set();
    function step() {
      if (stop || !S.root.isConnected) { S.ro.disconnect(); return res(); }
      const now = sync(), e = now - t0, t = now / 1000;
      if (e < 0) { const R = render(0, t, 'pre'); if (frame % 20 === 1) S.boardUpd(R.alive.map(q => q.p), [], 'pre', winner, n); const sec = Math.ceil(-e / 1000);
        if (sec <= 3) { if (lastCount !== sec) { lastCount = sec; S.big.innerHTML = `<div class="gx-count mr-cnt">${sec}</div>`; Sound.beep(); } } else S.intro(sec, 'ROCKET LAUNCH', `${n} rockets · first to the moon wins`);
        S.lap.textContent = `${n} rockets`; S.say(`${n} rockets on the launch pad – fuel loaded, engines primed…`); }
      else if (e < dur) { if (lastCount !== 0) { lastCount = 0; S.big.innerHTML = '<div class="gx-count go mr-cnt">LIFT OFF!</div>'; Sound.go(); setTimeout(() => { if (S.big.querySelector('.go')) S.big.innerHTML = ''; }, 1100); }
        const u = warp(e / dur), R = render(u, t, 'run'); S.lap.textContent = `${R.alive.length} flying`;
        waveT.forEach((wt, j) => { if (u >= wt && !wavesSaid.has(j)) { wavesSaid.add(j); const k = ps.filter(p => p.out && p.out.wave === j).length; S.banner('🔥', 'FUEL LOW!', '#ff7a00'); S.say(`🔥 Fuel low! ${k} rocket${k === 1 ? '' : 's'} fall back to Earth…`); } });
        if (now - lastB > 650) { lastB = now; S.boardUpd(R.alive.map(q => q.p), R.outs, 'run', winner, n); const ld = R.lead && R.lead.p.t; if (ld && ld !== lastLeader && u > 0.04) { if (lastLeader) S.say(`🚀 #${ld} ${S.short(ld)} takes the lead!`); lastLeader = ld; } }
        if (u > 0.8 && !said.f) { said.f = 1; S.banner('🌙', R.alive.length <= 2 ? 'FINAL TWO!' : 'MOON IN SIGHT', '#ffd84d'); S.say(R.alive.length <= 2 ? `Just two left – #${R.alive[0].p.t} vs #${R.alive[1] ? R.alive[1].p.t : ''}!` : 'The moon is in sight…'); }
        if (u > 0.9 && !said.e) { said.e = 1; S.say({ dogfight: '😱 Nose to nose – this is a dogfight to the moon!', sputter: `⚠️ #${RU.t}'s engine is spluttering…`, boost: `💨 TURBO! #${winner} hits the boosters from behind!`, clear: `#${winner} is clear – the moon is waiting!` }[ending]); if (ending === 'boost') S.banner('💨', 'TURBO BOOST!', '#22d36b'); if (ending === 'sputter') S.banner('⚠️', 'ENGINE FAILURE!', '#ff4d6d'); } }
      else { const u = 1 + Math.min(0.15, (e - dur) / dur * 0.4), R = render(u, t, 'end');
        if (!doneShown) { doneShown = true; S.banner('🌙', 'TOUCHDOWN!', '#ffd84d'); const top3 = [W2, ...ps.filter(p => p.rank === 1 || p.rank === 2).sort((a, b) => a.rank - b.rank)];
          S.boardUpd([W2, ...R.alive.map(q => q.p).filter(p => p.t !== winner)], R.outs, 'end', winner, n);
          S.finish(winner, ending, { dogfight: 'by a nose cone! 📸', sputter: 'their rival ran out of fuel!', boost: 'turbo boost from behind!', clear: 'a clear run to the moon!' }, top3, `<div class="mr-ball" style="--c:${W2.color}"><span>🚀</span></div>`); res(); } }
      requestAnimationFrame(step);
    }
    requestAnimationFrame(step); el._stopRace = () => { stop = true; };
  });
}
// ---------- TOWER DROP ----------
function runTower(el, race, winner, opts = {}) {
  const n = race.field.length, dur = race.dur || 38000, { ending, ps, waveT, W } = elimPlan(race, winner, 0x7a3b11, ['wobble', 'domino', 'teeter']);
  const S = elimShell(el, race, opts, 'gx-tower', '🧱', 'Tower Drop', 'BLOCK'), c = S.c, FONT = "'Russo One', Inter, sans-serif";
  const W2 = ps.find(p => p.t === winner), cols = Math.max(2, Math.min(12, Math.round(Math.sqrt(n * 0.9)))), rowsN = Math.ceil(n / cols);
  ps.forEach(p => { p.col = p.lane % cols; p.row0 = Math.floor(p.lane / cols); });
  // when each block leaves (time fraction) – the last two leave in the finale
  const outT = p => !p.out ? Infinity : p.rank === 1 ? 0.9 : p.rank === 2 ? (ending === 'domino' ? 0.9 : 0.86) : p.out.at;
  const domino = ending === 'domino'; if (domino) ps.forEach(p => { if (p.out && p.out.wave >= W - 1) p.out.at = Math.max(p.out.at, 0.88); });
  // row a block sits on after everything below it in its column that has gone
  const rowAt = (p, u) => ps.reduce((k, q) => k + (q.col === p.col && q.row0 < p.row0 && outT(q) + 0.05 > u ? 1 : 0), 0);
  const settle = (p, u) => { const a = rowAt(p, u), b = rowAt(p, u - 0.05); return b + (a - b) * Math.min(1, Math.max(0, 1)); };
  const stars = Array.from({ length: 120 }, (_, i) => { const r = prng(i * 71 + 9); return [r(), r(), r() * 1.6 + 0.3, r() * 6.28]; });
  const parts = []; const puff = (x, y, k, cols2, sp, life, sz) => { for (let i = 0; i < k; i++) { const a = Math.random() * 6.28, v = sp * (0.3 + Math.random()); parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - sp * 0.3, l: life, L: life, c: cols2[i % cols2.length], s: sz * (0.6 + Math.random()) }); } };
  const yPos = new Map(); let frame = 0, lastT = 0, doneShown = false, said = {};
  const geo = () => { const L = S.LB && !S.phone ? S.cw * 0.27 : 0, w = S.cw - L, winY = S.ch * 0.16, floor = S.ch - 70; const bs = Math.min((w * 0.62) / cols, (floor - winY - 120) / rowsN, 120); return { L, w, winY, floor, bw: bs * 1.25 > (w * 0.8) / cols ? (w * 0.8) / cols : bs * 1.25, bh: bs, cx: L + w / 2 }; };
  function block(x, y, bw, bh, p, ang, glow, alpha = 1) {
    c.save(); c.translate(x, y); c.rotate(ang); c.globalAlpha = alpha;
    if (glow) { c.shadowColor = glow; c.shadowBlur = 24; }
    const g = c.createLinearGradient(0, -bh / 2, 0, bh / 2); g.addColorStop(0, p.color); g.addColorStop(1, 'rgba(0,0,0,.55)'); c.fillStyle = p.color; c.beginPath(); c.roundRect(-bw / 2 + 2, -bh / 2 + 2, bw - 4, bh - 4, Math.min(10, bh * 0.18)); c.fill(); c.shadowBlur = 0; c.fillStyle = g; c.fill();
    c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(-bw / 2 + 6, -bh / 2 + 5, bw - 12, Math.max(3, bh * 0.1)); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1.5; c.stroke();
    const big = bh >= 34; c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.strokeStyle = 'rgba(0,0,0,.7)';
    c.font = `400 ${Math.min(bh * (big ? 0.38 : 0.5), bw * 0.32)}px ${FONT}`; c.lineWidth = 3; c.strokeText('#' + p.t, 0, big ? -bh * 0.13 : 1); c.fillText('#' + p.t, 0, big ? -bh * 0.13 : 1);
    if (big) { c.font = `800 ${Math.min(bh * 0.22, bw * 0.13)}px Inter`; c.lineWidth = 2.5; const nmx = S.short(p.t); c.strokeText(nmx, 0, bh * 0.22); c.fillText(nmx, 0, bh * 0.22); }
    c.restore(); }
  function render(u, t, phase) {
    frame++; const dt = Math.min(0.05, lastT ? t - lastT : 0.016); lastT = t; const g = geo();
    c.setTransform(S.dpr, 0, 0, S.dpr, 0, 0); const sk = c.createLinearGradient(0, 0, 0, S.ch); sk.addColorStop(0, '#07051c'); sk.addColorStop(1, '#1d1450'); c.fillStyle = sk; c.fillRect(0, 0, S.cw, S.ch);
    for (const [sx, sy, sr, ph] of stars) { c.globalAlpha = 0.3 + 0.35 * Math.sin(t * 2 + ph); c.fillStyle = '#dfe8ff'; c.fillRect(g.L + sx * g.w, sy * S.ch, sr, sr); } c.globalAlpha = 1;
    // WIN LINE at the top – glowing, labelled, with the crown platform
    const wy = g.winY; c.save(); c.shadowColor = '#ffd84d'; c.shadowBlur = 20; c.setLineDash([18, 10]); c.lineDashOffset = -t * 50; c.strokeStyle = '#ffd84d'; c.lineWidth = 4; c.beginPath(); c.moveTo(g.L + 20, wy); c.lineTo(g.L + g.w - 20, wy); c.stroke(); c.restore(); c.setLineDash([]);
    const plw = Math.max(g.bw * 1.6, 120); c.fillStyle = '#c8961e'; c.beginPath(); c.roundRect(g.cx - plw / 2, wy - 8, plw, 14, 6); c.fill(); c.fillStyle = '#ffd84d'; c.fillRect(g.cx - plw / 2, wy - 8, plw, 4);
    c.font = `400 ${Math.max(15, S.cw * 0.013)}px ${FONT}`; c.textAlign = 'left'; c.textBaseline = 'bottom'; c.fillStyle = '#ffd84d'; c.fillText('🏆 WIN LINE', g.L + 24, wy - 10); if (S.cw >= 700) { c.textAlign = 'right'; c.font = `800 ${Math.max(11, S.cw * 0.009)}px Inter`; c.fillStyle = 'rgba(255,216,77,.85)'; c.fillText('LAST BLOCK STANDING RISES TO THE TOP', g.L + g.w - 24, wy - 12); }
    if (!doneShown) { c.font = `${Math.max(26, g.bh * 0.7)}px serif`; c.textAlign = 'center'; c.textBaseline = 'bottom'; c.globalAlpha = 0.5 + 0.3 * Math.sin(t * 3); c.fillText('👑', g.cx, wy - 10); c.globalAlpha = 1; }
    // arrows pointing up to the win line
    c.fillStyle = `rgba(255,216,77,${0.25 + 0.2 * Math.sin(t * 4)})`; for (const ax of [g.L + g.w * 0.12, g.L + g.w * 0.88]) for (let k = 0; k < 3; k++) { const ay = wy + 40 + k * 26 - ((t * 30) % 26); c.beginPath(); c.moveTo(ax - 10, ay + 10); c.lineTo(ax, ay); c.lineTo(ax + 10, ay + 10); c.fill(); }
    // floor
    c.fillStyle = '#2a2350'; c.fillRect(g.L, g.floor, g.w, S.ch); c.fillStyle = '#ffd84d'; const fw = cols * g.bw + 40; c.fillRect(g.cx - fw / 2, g.floor, fw, 5);
    // tower wobble before each wave
    const nextW = waveT.find(wt => wt > u), wob = nextW !== undefined && nextW - u < 0.025 ? Math.sin(t * 30) * 0.006 * (1 - (nextW - u) / 0.025) : 0;
    const P = []; let alive = [], outs = [];
    const finRise = phase === 'end' ? Math.min(1, (u - 1) / 0.06) : 0;
    for (const p of ps) { const ot = outT(p), isOut = u >= ot, x0 = g.cx + (p.col - (cols - 1) / 2) * g.bw, row = rowAt(p, u);
      let ty = g.floor - (row + 0.5) * g.bh; const prev = yPos.get(p.t); const y = prev == null ? ty : prev + (ty - prev) * Math.min(1, dt * 7); yPos.set(p.t, y);
      if (!isOut) { let x = x0, ang = 0;
        const shake = ot - u < 0.03 && ot !== Infinity ? (1 - (ot - u) / 0.03) : 0; if (shake) { x += Math.sin(t * 60 + p.i) * 3 * shake; ang = Math.sin(t * 45 + p.i) * 0.06 * shake; }
        if (ending === 'teeter' && p.t === winner && u > 0.84 && u < 0.92) ang = Math.sin(t * 7) * 0.18 * (1 - Math.abs(u - 0.88) / 0.04) + 0.05;
        if (ending === 'wobble' && u > 0.82 && u < 0.9 && (p.t === winner || p.rank === 1)) ang = Math.sin(t * 9) * 0.12;
        let yy = y; if (p.t === winner && phase === 'end') { const tw = g.winY - g.bh / 2 - 8; yy = y + (tw - y) * (1 - Math.pow(1 - finRise, 3)); x = x0 + (g.cx - x0) * finRise; }
        P.push({ p, x, y: yy, ang, glow: shake ? 'rgba(255,60,80,.95)' : p.t === winner && phase === 'end' ? '#ffd84d' : S.mine.has(p.t) ? '#22d36b' : null }); alive.push(p); }
      else { const d = u - ot, tt = d * dur / 1000; if (tt < 2.6) { const dir = (p.col < cols / 2 ? -1 : 1) * (0.6 + 0.5 * Math.abs(p.dx) * 4); const x = x0 + dir * 140 * tt, yy = y + 0.5 * 900 * tt * tt - 160 * tt; P.push({ p, x, y: yy, ang: p.spin * tt, glow: null, a: Math.max(0, 1 - tt / 2.6) }); if (!p._dust) { p._dust = 1; puff(x0, y, 8, ['#fff', p.color], 120, 0.6, 3); } } outs.push(p); } }
    // stable leaderboard order for blocks: higher in the tower first
    alive.sort((a, b) => (yPos.get(a.t) || 0) - (yPos.get(b.t) || 0) || a.t - b.t); outs.sort((a, b) => outT(b) - outT(a));
    c.save(); c.translate(g.cx, g.floor); c.rotate(wob); c.translate(-g.cx, -g.floor);
    for (const q of P) block(q.x, q.y, g.bw, g.bh, q.p, q.ang, q.glow, q.a == null ? 1 : q.a);
    c.restore();
    for (let i = parts.length - 1; i >= 0; i--) { const q = parts[i]; q.l -= dt; if (q.l <= 0) { parts.splice(i, 1); continue; } q.vy += 300 * dt; q.x += q.vx * dt; q.y += q.vy * dt; c.globalAlpha = q.l / q.L; c.fillStyle = q.c; c.beginPath(); c.arc(q.x, q.y, q.s, 0, 7); c.fill(); } c.globalAlpha = 1;
    if (phase === 'end' && finRise >= 1) { const sg = c.createRadialGradient(g.cx, g.winY - g.bh / 2, 0, g.cx, g.winY - g.bh / 2, 220); sg.addColorStop(0, 'rgba(255,230,140,.4)'); sg.addColorStop(1, 'rgba(255,230,140,0)'); c.fillStyle = sg; c.beginPath(); c.arc(g.cx, g.winY - g.bh / 2, 220, 0, 7); c.fill();
      c.font = `${Math.max(34, g.bh * 0.9)}px serif`; c.textAlign = 'center'; c.textBaseline = 'bottom'; c.fillText('👑', g.cx, g.winY - g.bh - 6); if (frame % 16 === 0 && parts.length < 500) puff(g.cx + (Math.random() - 0.5) * 500, g.winY + Math.random() * 200, 28, ['#ffd84d', '#fff', '#ff4d6d', '#5d9bff'], 220, 1.1, 3.5); }
    if (phase === 'end' && finRise < 1 && finRise > 0) { c.strokeStyle = 'rgba(255,216,77,.5)'; c.lineWidth = g.bw * 0.6; c.beginPath(); c.moveTo(g.cx, g.floor); c.lineTo(g.cx, g.winY); c.stroke(); }
    return { alive, outs };
  }
  const sync = () => Date.now() + (opts.offset || 0);
  let t0 = opts.live && race.startAt ? Date.parse(race.startAt) : (opts.instant ? sync() - dur - 12000 : sync() + 3600);
  if (opts.live && sync() - t0 > dur + 8000) opts.instant = true;
  return new Promise(res => {
    let lastCount = null, stop = false, lastB = 0, wavesSaid = new Set();
    function step() {
      if (stop || !S.root.isConnected) { S.ro.disconnect(); return res(); }
      const now = sync(), e = now - t0, t = now / 1000;
      if (e < 0) { const R = render(0, t, 'pre'); if (frame % 20 === 1) S.boardUpd(R.alive, [], 'pre', winner, n); const sec = Math.ceil(-e / 1000);
        if (sec <= 3) { if (lastCount !== sec) { lastCount = sec; S.big.innerHTML = `<div class="gx-count mr-cnt">${sec}</div>`; Sound.beep(); } } else S.intro(sec, 'TOWER DROP', `${n} blocks · last one standing rises to the win line`);
        S.lap.textContent = `${n} blocks`; S.say(`${n} blocks stacked high – the last one standing rises to the WIN LINE at the top!`); }
      else if (e < dur) { if (lastCount !== 0) { lastCount = 0; S.big.innerHTML = '<div class="gx-count go mr-cnt">GO!</div>'; Sound.go(); setTimeout(() => { if (S.big.querySelector('.go')) S.big.innerHTML = ''; }, 900); }
        const u = e / dur, R = render(u, t, 'run'); S.lap.textContent = `${R.alive.length} standing`;
        waveT.forEach((wt, j) => { if (u >= wt - 0.03 && !wavesSaid.has(j)) { wavesSaid.add(j); const k = ps.filter(p => p.out && p.out.wave === j).length; S.banner('💥', domino && j === W - 1 ? 'DOMINO COLLAPSE!' : 'CRUMBLE!', '#ff4d6d'); S.say(`💥 The tower shakes… ${k} block${k === 1 ? '' : 's'} about to fall!`); try { Sound.drum(); } catch { } } });
        if (now - lastB > 650) { lastB = now; S.boardUpd(R.alive, R.outs, 'run', winner, n); }
        if (u > 0.8 && !said.f) { said.f = 1; const two = R.alive.length <= 3; S.banner('😱', two ? 'FINAL BLOCKS!' : 'NEARLY THERE', '#ffd84d'); S.say({ wobble: 'The last blocks are wobbling – who holds on?', domino: 'One big shake left – watch the whole tower go!', teeter: `#${winner} is teetering on the edge…` }[ending]); }
        if (u > 0.9 && !said.g) { said.g = 1; S.banner('🏆', 'TO THE WIN LINE!', '#ffd84d'); S.say(`#${winner} ${S.short(winner)} is the last block standing – rising to the WIN LINE!`); } }
      else { const u = 1 + Math.min(0.08, (e - dur) / 1000 * 0.04), R = render(u, t, 'end');
        if (!doneShown && u >= 1.06) { doneShown = true; const top3 = [W2, ...ps.filter(p => p.rank === 1 || p.rank === 2).sort((a, b) => a.rank - b.rank)]; S.boardUpd([W2], R.outs, 'end', winner, n);
          S.finish(winner, ending, { wobble: 'held on through the wobble!', domino: 'last one standing after the collapse!', teeter: 'teetered on the edge – and survived!' }, top3, `<div class="mr-ball" style="--c:${W2.color};border-radius:16px"><span>#${winner}</span></div>`); res(); } }
      requestAnimationFrame(step);
    }
    requestAnimationFrame(step); el._stopRace = () => { stop = true; };
  });
}
function runRace(el, race, winner, opts = {}) {
  if (race.mode === 'rocket') return runRocket(el, race, winner, opts);
  if (race.mode === 'tower') return runTower(el, race, winner, opts);
  if (race.mode === 'marble') return runMarble(el, race, winner, opts);
  const mode = race.mode === 'race' ? 'race' : 'duck', g = geo();
  const lbl = LABEL[mode], n = race.field.length, laps = race.laps || 1, dur = race.dur || (mode === 'race' ? 6000 + laps * 13000 : 2000 + laps * 15000);
  const loop = mode === 'race' ? g.road : g.duck, intro = mode === 'race' ? g.intro.len : 0, L = loop.len, D = intro + laps * L;
  const mine = new Set((opts.mine || []).map(Number));
  const ps = plan(race, winner);
  // duck race: scripted finishes (photo, dead heat, sprint, comeback, runaway) – the drawn winner still always wins
  const dp = mode === 'duck' ? duckPlan(race, winner) : null, ending = dp ? dp.ending : '', photoEnd = ending === 'photo' || ending === 'deadheat';
  if (dp) ps.forEach((p, k) => { p.finish = p.f = dp.ps[k].f; p.tab = dp.ps[k].tab; });
  const LB = mode === 'duck' && !(el.getBoundingClientRect().width / (el.currentCSSZoom || 1) < 640 && !opts.fill);
  // starting grid: rows behind the line
  const cols = mode === 'race' ? 3 : 5, gap = mode === 'race' ? 26 : 20;
  ps.forEach((p, k) => { const row = Math.floor(k / cols), col = k % cols; p.s = mode === 'race' ? (Math.ceil(n / cols) - row) * gap : -row * gap; p.col = col; });
  const posAt = (p, x) => { const v = dp ? Math.min(1, duckPos(p, x)) : prog(p, x); return p.s + v * (D - p.s); };
  const where = (p, d, t) => {
    let pt; if (mode === 'race' && d < intro) pt = g.intro.at(d); else pt = loop.at(d - intro);
    const spread = mode === 'race' ? 9 : 30, off = ((p.col - (cols - 1) / 2) / ((cols - 1) / 2 || 1)) * spread * 0.8 + Math.sin(t * 0.8 + p.weave) * spread * 0.25;
    return { x: pt.x - Math.sin(pt.ang) * off, y: pt.y + Math.cos(pt.ang) * off, ang: pt.ang };
  };
  const title = `${mode === 'race' ? '🏁 Race Around Sheppey' : '🦆 Duck Race'}${race.of > 1 ? ` · Race ${race.index + 1} of ${race.of}` : ''}`;
  el.innerHTML = `<div class="gx gx-${mode} ${LB ? 'gx-lb' : ''}"><canvas class="gx-cv"></canvas>
    <div class="gx-top"><span class="gx-title">${title}</span><span class="gx-lap"></span>${sndBtn()}</div>
    ${LB ? '<div class="gx-lbd"><div class="gx-lbh"><span>POS</span><span>DUCK · NAME</span></div><div class="gx-lbr"></div></div>' : '<div class="gx-board"></div>'}<canvas class="gx-mini" width="240" height="150"></canvas>
    <div class="gx-ticker"><span>Welcome to the Isle of Sheppey…</span></div><div class="gx-big"></div><div class="gx-podium"></div></div>`;
  const root = el.querySelector('.gx'), cv = root.querySelector('.gx-cv'), c = cv.getContext('2d'), mini = root.querySelector('.gx-mini'), mc = mini.getContext('2d');
  const big = root.querySelector('.gx-big'), tick = root.querySelector('.gx-ticker span'), board = root.querySelector('.gx-board'), lapEl = root.querySelector('.gx-lap'), pod = root.querySelector('.gx-podium');
  const bg = buildStatic(mode);
  const lbr = root.querySelector('.gx-lbr'), many = n > 30, lbRows = new Map();
  if (LB) { lbr.classList.toggle('many', many); for (const p of ps) { const d = document.createElement('div'); d.className = 'gx-lrow' + (mine.has(p.t) ? ' mine' : ''); const nmx = race.names && race.names[p.t] || {};
    d.innerHTML = `<i>–</i><b style="--c:${p.color}">${p.t}</b><span>${esc((s => { const a = String(s).trim().split(/\s+/); return a.length > 1 ? a[0] + ' ' + a[a.length - 1][0] + '.' : s; })(nmx.name || '') || 'Ticket ' + p.t)}${nmx.town ? `<small>${esc(nmx.town)}</small>` : ''}</span>`; lbr.appendChild(d); lbRows.set(p.t, d); } }
  const lbSize = () => { if (!LB) return; const rh = Math.max(13, Math.min(42, (many ? lbr.clientHeight * 2 : lbr.clientHeight) / n)); lbr.style.setProperty('--rh', rh + 'px'); };
  let cw = 0, ch = 0, dpr = 1, phone = false;
  const size = () => { cw = root.getBoundingClientRect().width / (root.currentCSSZoom || 1); phone = cw < 640 && !opts.fill; ch = opts.fill ? Math.round(el.getBoundingClientRect().height / (el.currentCSSZoom || 1)) : Math.round(cw * (phone ? 1.12 : 0.6)); root.style.height = ch + 'px'; dpr = Math.min(2.5, window.devicePixelRatio || 1); cv.width = cw * dpr; cv.height = ch * dpr; cv.style.height = ch + 'px'; };
  size(); lbSize(); const ro = new ResizeObserver(() => { size(); lbSize(); }); ro.observe(root);
  // mini map
  const drawMiniBase = () => { mc.clearRect(0, 0, 240, 150); mc.save(); mc.scale(240 / W, 150 / H); mc.fillStyle = '#0a3f86'; mc.fillRect(0, 0, W, H); mc.fillStyle = '#3f8a46'; polyPath(mc, g.island); mc.fill(); mc.beginPath(); mc.moveTo(-60, 802); for (const p of g.main) mc.lineTo(p[0], p[1]); mc.lineTo(1700, 1100); mc.lineTo(-60, 1100); mc.fill(); mc.restore(); };
  let cam = { x: mode === 'race' ? 420 : 520, y: mode === 'race' ? 700 : 720, z: 1 }, last = '', lastLeader = null, lastLap = 0, doneShown = false, stop = false, frame = 0;
  const say = s => { if (s === last) return; last = s; tick.textContent = s; tick.classList.remove('in'); void tick.offsetWidth; tick.classList.add('in'); };
  const near = (x, y) => { let best = null, bd = 1e9; for (const P of PLACES) { const d = Math.hypot(P.x - x, P.y - y); if (d < bd) { bd = d; best = P; } } return bd < 170 ? best.n : ''; };
  const nm = t => (race.names && race.names[t] ? race.names[t].name : '') || '';
  const short = s => { const a = String(s).split(' '); return a.length > 1 ? a[0] + ' ' + a[a.length - 1][0] + '.' : s; };
  function render(x, t, phase) {
    const pos = ps.map(p => { const d = x <= 0 ? p.s : posAt(p, x); return { p, d, w: where(p, d, t) }; }).sort((a, b) => phase === 'end' ? a.p.finish - b.p.finish : (b.d - a.d) || (a.p.finish - b.p.finish));
    const lead = pos[0];
    // camera
    const zk = opts.fill ? 1.15 : 1; let tz = (phase === 'pre' ? (phone ? 1.6 : 1.25) : phase === 'end' ? (phone ? 2.4 : 1.8) : (phone ? 3.0 : 2.0)) * zk, tx = lead.w.x, ty = lead.w.y;
    if (phase === 'pre') { const s = mode === 'race' ? g.intro.at(120) : g.duck.at(-40); tx = s.x; ty = s.y - 40; }
    if (phase === 'end') { const f = loop.at(0); tx = f.x + 30; ty = f.y; }
    const zoomIn = photoEnd && (phase === 'run' ? x > 0.955 : phase === 'end' && !doneShown);
    if (zoomIn) { const f = loop.at(0); tx = f.x; ty = f.y; tz = (phone ? 3.6 : 2.7) * zk; }
    const ck = zoomIn ? 0.12 : 0.07; cam.x += (tx - cam.x) * ck; cam.y += (ty - cam.y) * ck; cam.z += (tz - cam.z) * (zoomIn ? 0.08 : 0.04);
    const scale = (cw / W) * cam.z, mid = LB ? cw * 0.635 : cw / 2; const hw = cw / 2 / scale, hh = ch / 2 / scale;
    const cx = Math.max(hw, Math.min(W - hw, cam.x)), cy = Math.max(Math.min(hh, H / 2), Math.min(H - hh, cam.y));
    c.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * (mid - cx * scale), dpr * (ch / 2 - cy * scale));
    c.drawImage(bg, 0, 0, W, H);
    // shimmering water
    c.save(); c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = 1.3;
    for (let i = 0; i < 70; i++) { const R = prng(i * 97 + 3); const bx = R() * W, by = R() * H, ph = R() * 6.28; const a = 0.5 + 0.5 * Math.sin(t * 1.6 + ph); if (a < 0.4) continue;
      c.globalAlpha = (a - 0.4) * 0.9; const xx = bx + Math.sin(t * 0.5 + ph) * 8; c.beginPath(); c.moveTo(xx, by); c.quadraticCurveTo(xx + 7, by - 3, xx + 14, by); c.stroke(); }
    c.restore();
    // course markers
    if (mode === 'duck') { for (let k = 0; k < 28; k++) { const p = g.duck.at(k * L / 28); const bob = Math.sin(t * 3 + k) * 1.2; for (const s of [-1, 1]) { const ox = -Math.sin(p.ang) * 46 * s, oy = Math.cos(p.ang) * 46 * s; c.fillStyle = s > 0 ? '#ff1f3d' : '#ffc400'; c.beginPath(); c.arc(p.x + ox, p.y + oy + bob, 3.2, 0, 7); c.fill(); c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1; c.stroke(); } } }
    // finish line
    const f = loop.at(0), fl = mode === 'race' ? 15 : 50; c.save(); c.translate(f.x, f.y); c.rotate(f.ang);
    for (let k = -fl; k < fl; k += 5) for (let j = 0; j < 2; j++) { c.fillStyle = ((k / 5 + j) & 1) ? '#111' : '#fff'; c.fillRect(j * 5 - 5, k, 5, 5); }
    c.restore();
    if (mode === 'race') { const s = g.intro.at(205); c.save(); c.translate(s.x, s.y); c.rotate(s.ang); c.fillStyle = '#fff'; c.fillRect(-1.5, -14, 3, 28); c.restore(); }
    // racers – back to front so the leaders are on top
    for (let k = pos.length - 1; k >= 0; k--) { const { p, w } = pos[k]; const isLead = k === 0 && phase !== 'pre';
      if (mode === 'duck') drawDuck(c, w.x, w.y, w.ang, p.color, p.t, t, mine.has(p.t), isLead); else drawCar(c, w.x, w.y, w.ang, p.color, p.t, mine.has(p.t), isLead, phase === 'run' ? 1 : 0); }
    // foreground: bridge towers (ducks swim under the whole bridge)
    drawBridge(c, mode === 'duck' ? 'all' : 'towers');
    // mini map + board (a few times a second)
    if (frame++ % 4 === 0) {
      drawMiniBase(); mc.save(); mc.scale(240 / W, 150 / H);
      mc.strokeStyle = 'rgba(255,255,255,.9)'; mc.lineWidth = 14; mc.strokeRect(cx - hw, cy - hh, hw * 2, hh * 2);
      for (const { p, w } of pos) { mc.fillStyle = p.color; mc.beginPath(); mc.arc(w.x, w.y, mine.has(p.t) ? 26 : 18, 0, 7); mc.fill(); }
      mc.restore();
      const lap = Math.max(1, Math.min(laps, Math.floor((lead.d - intro) / L) + 1));
      lapEl.textContent = phase === 'pre' ? `${laps} lap${laps > 1 ? 's' : ''} · ${n} ${lbl.toLowerCase()}s` : phase === 'end' ? 'FINISHED' : (mode === 'race' && lead.d < intro ? 'Over the bridge…' : `Lap ${lap}/${laps}`);
      const top = LB ? [] : pos.slice(0, phone ? 4 : opts.fill ? 8 : 6), my = pos.filter((q, i) => mine.has(q.p.t) && i >= top.length).slice(0, 2);
      if (LB) { const rh = parseFloat(lbr.style.getPropertyValue('--rh')) || 24, half = Math.ceil(n / 2);
        pos.forEach((q, k) => { const r = lbRows.get(q.p.t); r.style.transform = many ? `translate(${k >= half ? '100%' : '0'}, ${(k % half) * rh}px)` : `translateY(${k * rh}px)`; r.firstChild.textContent = k + 1;
          r.classList.toggle('lead', k === 0 && phase !== 'pre'); r.classList.toggle('win', phase === 'end' && doneShown && k === 0); r.classList.toggle('podium', phase === 'end' && doneShown && k > 0 && k < 3); });
      } else board.innerHTML = top.concat(my).map(q => `<div class="${q.p.t === winner && phase === 'end' ? 'win' : ''} ${mine.has(q.p.t) ? 'mine' : ''}"><i>${pos.indexOf(q) + 1}</i><b style="--c:${q.p.color}">${q.p.t}</b><span>${esc(short(nm(q.p.t)))}</span></div>`).join('');
      if (phase === 'run') {
        const ld = lead.p.t;
        if (lastLeader !== ld && x > 0.04) { const pl = near(lead.w.x, lead.w.y); say(`${lbl} ${ld} ${lastLeader === null ? 'flies off the line' : 'takes the lead'}${pl ? (mode === 'race' && lead.d < intro ? ' on ' : ' at ') + pl : ''}!`); }
        else if (lap !== lastLap && lap > 1) say(`Lap ${lap} of ${laps} – ${lbl} ${ld} leads${near(lead.w.x, lead.w.y) ? ' past ' + near(lead.w.x, lead.w.y) : ''}`);
        else if (x > 0.9 && !big.dataset.photo) { const gapD = (pos[0].d - pos[1].d); big.dataset.photo = 1; if (dp ? photoEnd : gapD < 30) { big.innerHTML = `<div class="gx-flash">📸 ${ending === 'deadheat' ? 'TOO CLOSE TO CALL!' : 'PHOTO FINISH!'}</div>`; setTimeout(() => { if (big.querySelector('.gx-flash')) big.innerHTML = ''; }, 1800); say('It’s neck and neck – photo finish!'); } else say(ending === 'comeback' ? `Here comes a late charge from the back – ${lbl} ${ld} flying!` : ending === 'runaway' ? `${lbl} ${ld} is clear – nothing can catch them!` : ending === 'sprint' ? `Three-way sprint for the line!` : `${lbl} ${ld} is heading for home!`); }
        if (x > 0.04) lastLeader = ld; lastLap = lap;
      }
    }
    return pos;
  }
  const sync = () => Date.now() + (opts.offset || 0);
  let t0 = opts.live && race.startAt ? Date.parse(race.startAt) : (opts.instant ? sync() - dur - 9000 : sync() + 3600);
  if (opts.live && sync() - t0 > dur + 6000) opts.instant = true;
  return new Promise(res => {
    let lastCount = null;
    function finish(pos) {
      if (doneShown) return; doneShown = true;
      root.classList.add('done');
      const top3 = pos.slice(0, 3);
      const who = race.names && race.names[winner] || {};
      say(`${lbl} ${winner} wins${who.name ? ' – congratulations ' + who.name : ''}!`);
      big.innerHTML = `<div class="gx-win"><small>🏆 WINNER</small><b>${lbl} ${winner}</b><span>${esc(who.name || '')}${who.town ? ' · ' + esc(who.town) : ''}</span>${{ photo: '<em>by a beak! 📸</em>', deadheat: '<em>by a feather! 📸</em>', comeback: '<em>from the back of the pack!</em>', runaway: '<em>by a mile!</em>' }[ending] || ''}</div>`;
      pod.innerHTML = `<div class="gx-pod">${[1, 0, 2].map(i => top3[i] ? `<div class="pd p${i + 1}"><span class="pd-dot" style="background:${top3[i].p.color}">${top3[i].p.t}</span><b>${esc(short(nm(top3[i].p.t)))}</b><i>${i + 1}</i></div>` : '').join('')}</div>`;
      if (!opts.instant) { Sound.fanfare(); confetti(root); }
      setTimeout(() => root.classList.add('podium'), opts.instant ? 0 : 2600);
      res();
    }
    function step() {
      if (stop || !root.isConnected) { ro.disconnect(); return res(); }
      const now = sync(), el2 = now - t0, t = now / 1000;
      if (el2 < 0) {
        render(0, t, 'pre');
        const sec = Math.ceil(-el2 / 1000);
        if (sec <= 3) { if (lastCount !== sec) { lastCount = sec; big.innerHTML = `<div class="gx-count">${sec}</div>`; Sound.beep(); } }
        else { big.innerHTML = `<div class="gx-wait">Starting in ${sec}s</div>`; say(mode === 'race' ? `${n} cars on the grid at Iwade – they cross Kingsferry Bridge to start!` : `${n} ducks lined up under Kingsferry Bridge…`); }
      } else if (el2 < dur) {
        if (lastCount !== 0) { lastCount = 0; big.innerHTML = '<div class="gx-count go">GO!</div>'; Sound.go(); setTimeout(() => { if (big.querySelector('.go')) big.innerHTML = ''; }, 900); }
        render(photoEnd ? (q => q < 0.76 ? q / 0.76 * 0.9 : 0.9 + (q - 0.76) / 0.24 * 0.1)(el2 / dur) : warp(el2 / dur), t, 'run');
      } else {
        const x = Math.min(1.3, 1 + (el2 - dur) / dur * 0.6);
        const pos = render(x, t, 'end');
        if (!doneShown) { if (photoEnd && !opts.instant && el2 - dur < 2400) { if (!root.dataset.chk) { root.dataset.chk = 1; root.classList.add('flash'); setTimeout(() => root.classList.remove('flash'), 400); Sound.drum && Sound.drum(); say('📸 Checking the photo…'); lapEl.textContent = 'PHOTO FINISH'; } }
          else finish(ps.map(p => ({ p })).sort((a, b) => a.p.finish - b.p.finish)); }
        if (opts.instant && el2 > dur + 8000) { render(1.3, t, 'end'); }
      }
      requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
    el._stopRace = () => { stop = true; };
  });
}

// ================= ELITE BANKER =================
const PHONE_SVG = `<svg viewBox="0 0 120 110" class="bk-phone-svg" aria-hidden="true"><defs><linearGradient id="phg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff5a6e"/><stop offset="1" stop-color="#a50f25"/></linearGradient><linearGradient id="phgold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe9a3"/><stop offset="1" stop-color="#c9930a"/></linearGradient></defs>
  <path class="bk-handset" d="M14 30 C14 14 30 8 60 8 C90 8 106 14 106 30 L106 36 C106 42 100 44 94 42 L84 38 C80 37 78 34 78 30 L78 26 C70 24 50 24 42 26 L42 30 C42 34 40 37 36 38 L26 42 C20 44 14 42 14 36 Z" fill="url(#phgold)" stroke="#7a5600" stroke-width="2"/>
  <path d="M22 98 L34 52 C36 46 42 42 48 42 L72 42 C78 42 84 46 86 52 L98 98 Z" fill="url(#phg)" stroke="#5c0010" stroke-width="2"/>
  <circle cx="60" cy="72" r="19" fill="#111a33" stroke="url(#phgold)" stroke-width="3"/>${Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * 6.283 - 1.2; return `<circle cx="${(60 + Math.cos(a) * 12.5).toFixed(1)}" cy="${(72 + Math.sin(a) * 12.5).toFixed(1)}" r="2.6" fill="#ffe9a3"/>`; }).join('')}<circle cx="60" cy="72" r="5" fill="url(#phgold)"/></svg>`;

function BankerShow(el, opts = {}) {
  let st = null, lastSeq = -1, queue = [], busy = false, dead = false, hideIdx = -1;
  const admin = !!opts.admin, mine = new Set((opts.mine || []).map(Number));
  el.innerHTML = `<div class="bk2-wrap ${opts.stream ? 'stream' : ''}"><div class="bk2-badge"><i></i><span class="bk2-logo"><span>ELITE</span><b>BANKER</b></span><i></i></div><div class="bk2"><div class="bk2-head"><div class="bk2-players"></div>${sndBtn()}</div>
    <div class="bk2-msg"></div><div class="bk2-stage"><div class="bk2-col lo"></div><div class="bk2-mid"><div class="bk2-boxes"></div><div class="bk2-own"></div></div><div class="bk2-col hi"></div></div>
    <div class="bk2-ctrl"></div><div class="bk2-ov"></div></div></div>`;
  const R = el.querySelector('.bk2'), ov = R.querySelector('.bk2-ov'), msg = R.querySelector('.bk2-msg');
  if (opts.stream) R.classList.add('stream');
  const cur = () => st && st.players[st.current];
  function valuesBoard() {
    const pl = cur(), gone = pl ? pl.opened.map(o => o.value) : [];
    const vals = st.values.slice().sort((a, b) => a - b), struck = vals.map(v => { const k = gone.indexOf(v); if (k >= 0) { gone.splice(k, 1); return true; } return false; });
    const half = vals.length / 2, col = (a, b) => vals.slice(a, b).map((v, i) => `<div class="bk2-v ${struck[a + i] ? 'gone' : ''}" data-val="${v}">${gbp(v)}</div>`).join('');
    R.querySelector('.lo').innerHTML = col(0, half); R.querySelector('.hi').innerHTML = col(half, vals.length);
  }
  function boxes() {
    const pl = cur(), opened = new Map(pl ? pl.opened.map(o => [o.box, o.value]) : []), ph = pl && pl.result === null ? st.phase : 'x';
    R.querySelector('.bk2-boxes').innerHTML = Array.from({ length: 22 }, (_, i) => {
      const isMine = pl && pl.myBox === i, isOpen = opened.has(i), can = admin && !busy && ((ph === 'pick' && !isOpen) || (ph === 'open' && !isMine && !isOpen));
      if (isMine) return `<div class="bk2-box ghost"><span>${i + 1}</span></div>`;
      return `<button class="bk2-box ${isOpen ? 'open' : ''} ${can ? 'can' : ''}" data-i="${i}" ${can ? '' : 'disabled'}>${isOpen ? `<em>${i + 1}</em><b class="${opened.get(i) >= st.values[11] ? 'hi' : 'lo'}">${gbp(opened.get(i))}</b>` : `<span>${i + 1}</span>`}</button>`;
    }).join('');
    R.querySelector('.bk2-own').innerHTML = pl && pl.myBox !== null ? `<div class="bk2-pedestal ${pl.result !== null ? 'revealed' : ''}"><small>${esc(first(pl.name))}'s box</small><div class="bk2-box big"><span>${pl.myBox + 1}</span>${pl.result !== null ? `<b>${gbp(pl.ownValue)}</b>` : ''}</div></div>` : '';
  }
  const first = s => String(s || '').split(' ')[0];
  function players() {
    const tot = st.totalPlayers || 1;
    R.querySelector('.bk2-players').innerHTML = Array.from({ length: tot }, (_, i) => { const p = i === hideIdx ? null : st.players[i];
      return `<span class="bk2-pp ${i === st.current && st.phase !== 'done' ? 'on' : ''} ${p && p.done ? 'done' : ''} ${p && mine.has(p.ticket) ? 'me' : ''}">${p ? `#${p.ticket} ${esc(first(p.name))}${p.done ? ' · ' + gbp(p.result) : ''}` : `Player ${i + 1}`}</span>`; }).join('');
  }
  function controls() {
    const pl = cur(), c = R.querySelector('.bk2-ctrl');
    let m = '', b = '';
    if (!st || st.phase === 'reveal') { const k = st ? st.players.length + 1 : 1; m = `🎰 Up next: <b>Player ${k}</b> of ${st ? st.totalPlayers : '?'} – picked at random from every ticket`; if (admin) b = `<button class="btn lg gold" data-bk="reveal">🎰 Reveal player ${k}</button>`; }
    else if (st.phase === 'pick') { m = `<b>${esc(pl.name)}</b> – choose your box!`; }
    else if (st.phase === 'open') { m = `Open <b>${pl.roundLeft}</b> more box${pl.roundLeft === 1 ? '' : 'es'} before the Banker calls`; }
    else if (st.phase === 'offer') { m = `☎️ The Banker offers <b class="gold-t">${gbp(pl.offer)}</b> – Deal or No Deal?`; }
    else if (st.phase === 'result') { m = pl.dealt ? `🤝 <b>${esc(pl.name)}</b> took the deal – <b class="gold-t">${gbp(pl.result)}</b>` : `📦 <b>${esc(pl.name)}</b> went all the way – <b class="gold-t">${gbp(pl.result)}</b>`; if (admin) b = `<button class="btn lg" data-bk="next">${st.players.length >= st.totalPlayers ? '🏁 Finish game' : 'Next player →'}</button>`; }
    else if (st.phase === 'done') { m = '🏁 Game over – congratulations to all our players!'; }
    msg.innerHTML = m; c.innerHTML = busy ? '' : b;
  }
  function offerCard(amount, round, live) {
    return `<div class="bk2-offer ${live ? 'in' : ''}"><small>ROUND ${round} · THE BANKER OFFERS</small><b>${gbp(amount)}</b>
      ${admin && live ? '<div class="bk2-dd"><button class="dd deal" data-bk="deal">DEAL</button><button class="dd no" data-bk="nodeal">NO DEAL</button></div>' : '<div class="bk2-q">DEAL… OR NO DEAL?</div>'}</div>`;
  }
  function staticView() {
    if (!st) return;
    players(); valuesBoard(); boxes(); controls();
    const pl = cur();
    if (st.phase === 'offer' && pl) ov.innerHTML = `<div class="bk2-dim"></div>${offerCard(pl.offer, pl.offers.length, true)}`;
    else if (st.phase === 'done') ov.innerHTML = `<div class="bk2-dim"></div><div class="bk2-final"><small>GAME RESULTS</small>${st.players.map(p => `<div><b>#${p.ticket} ${esc(p.name)}</b><span>${esc(p.town || '')}</span><em>${p.dealt ? '🤝 Deal' : '📦 Own box'} · ${gbp(p.result)}</em></div>`).join('')}</div>`;
    else ov.innerHTML = '';
  }
  // ---- animations, one event at a time ----
  async function animate(e) {
    const pl = st.players[e.player];
    if (e.type === 'reveal') {
      const names = e.reel && e.reel.length ? e.reel : [[e.ticket, e.name, e.town]];
      const seq = []; for (let k = 0; k < 34; k++) seq.push(names[k % names.length]); seq.push([e.ticket, e.name, e.town]);
      ov.innerHTML = `<div class="bk2-dim"></div><div class="bk2-reveal"><small>🎰 SELECTING PLAYER ${e.player + 1}</small><div class="bk2-reel"><div class="bk2-strip">${seq.map(s => `<div><b>#${s[0]}</b><span>${esc(s[1])}</span></div>`).join('')}</div><i class="bk2-lens"></i></div><div class="bk2-chosen"></div></div>`;
      const strip = ov.querySelector('.bk2-strip'), rowH = 56, total = (seq.length - 1) * rowH;
      const t0 = performance.now(), d = 4800;
      await new Promise(r => { let lastI = -1; (function f(now) { const x = Math.min(1, (now - t0) / d), e2 = 1 - Math.pow(1 - x, 4); strip.style.transform = `translateY(${-e2 * total}px)`; const i = Math.floor(e2 * seq.length); if (i !== lastI) { lastI = i; Sound.tick(); } if (x < 1 && !dead) requestAnimationFrame(f); else r(); })(t0); });
      ov.querySelector('.bk2-reel').classList.add('hit'); Sound.fanfare();
      ov.querySelector('.bk2-chosen').innerHTML = `<b>Ticket #${e.ticket}</b><span>${esc(e.name)}${e.town ? ' · ' + esc(e.town) : ''}</span>${mine.has(e.ticket) ? '<em>🎉 THAT’S YOU!</em>' : ''}`;
      confetti(R, 120); await wait(2600);
    } else if (e.type === 'pick') {
      ov.innerHTML = `<div class="bk2-dim"></div><div class="bk2-pop"><div class="bk2-box big glow"><span>${e.box + 1}</span></div><b>${esc(first(pl && pl.name))} picks box ${e.box + 1}</b><small>Whatever's inside could be theirs…</small></div>`;
      Sound.whoosh(); await wait(1900);
    } else if (e.type === 'open') {
      const hi = e.value >= st.values[11];
      ov.innerHTML = `<div class="bk2-dim light"></div><div class="bk2-pop"><div class="bk2-lid"><div class="bk2-box big"><span>${e.box + 1}</span></div><div class="bk2-inside ${hi ? 'hi' : 'lo'}">${gbp(e.value)}</div></div></div>`;
      Sound.whoosh(); await wait(700); ov.querySelector('.bk2-lid').classList.add('open'); Sound.chime(!hi); await wait(1000);
      const chip = R.querySelector(`.bk2-v[data-val="${e.value}"]:not(.gone)`); if (chip) chip.classList.add('gone', 'zap');
      await wait(400);
    } else if (e.type === 'offer') {
      ov.innerHTML = `<div class="bk2-dim"></div><div class="bk2-call"><div class="bk2-rings"><i></i><i></i><i></i></div><div class="bk2-phone">${PHONE_SVG}</div><b>THE BANKER IS CALLING…</b></div>`;
      R.classList.add('shake'); Sound.ring(); await wait(2700); R.classList.remove('shake');
      ov.querySelector('.bk2-call').classList.add('answered'); await wait(500);
      ov.innerHTML = `<div class="bk2-dim"></div>${offerCard(e.amount, e.round, false)}`; await wait(80); ov.querySelector('.bk2-offer').classList.add('in'); await wait(1400);
    } else if (e.type === 'deal') {
      ov.innerHTML = `<div class="bk2-dim"></div><div class="bk2-stamp deal">DEAL!</div><div class="bk2-sub">${esc(first(pl && pl.name))} wins <b>${gbp(e.amount)}</b></div>`;
      Sound.fanfare(); confetti(R, 180); await wait(2400);
      ov.innerHTML = `<div class="bk2-dim"></div><div class="bk2-pop"><small>…but what was in their box?</small><div class="bk2-lid"><div class="bk2-box big"><span>${(pl ? pl.myBox : 0) + 1}</span></div><div class="bk2-inside ${e.own > e.amount ? 'hi' : 'lo'}">${gbp(e.own)}</div></div><b class="bk2-verdict"></b></div>`;
      Sound.drum(); await wait(1600); ov.querySelector('.bk2-lid').classList.add('open'); Sound.chime(e.own <= e.amount);
      ov.querySelector('.bk2-verdict').textContent = e.own > e.amount ? 'Ouch – their box had more!' : 'Great deal – they beat the Banker! 💰'; await wait(2400);
    } else if (e.type === 'nodeal') {
      ov.innerHTML = `<div class="bk2-dim"></div><div class="bk2-stamp no">NO DEAL!</div>`; Sound.buzz(); await wait(1500);
    } else if (e.type === 'final') {
      ov.innerHTML = `<div class="bk2-dim"></div><div class="bk2-pop"><small>THE FINAL REVEAL – box ${e.box + 1}</small><div class="bk2-lid"><div class="bk2-box big glow"><span>${e.box + 1}</span></div><div class="bk2-inside hi">${gbp(e.own)}</div></div><b class="bk2-verdict"></b></div>`;
      Sound.drum(); await wait(2200); ov.querySelector('.bk2-lid').classList.add('open'); Sound.fanfare(); confetti(R, 200);
      ov.querySelector('.bk2-verdict').innerHTML = `${esc(first(pl && pl.name))} wins <span class="gold-t">${gbp(e.own)}</span>! <small>(the last box had ${gbp(e.otherValue)})</small>`; await wait(3200);
    } else if (e.type === 'done') { Sound.fanfare(); confetti(R, 200); }
  }
  async function pump() {
    if (busy) return; busy = true; controls();
    while (queue.length && !dead) { const { e, snap } = queue.shift(); const keep = st; st = snap; staticViewPartial(e); try { await animate(e); } catch {} st = keep; }
    busy = false; if (!dead) staticView();
  }
  // before each animation show the board as it was just before that event
  function staticViewPartial(e) { hideIdx = e.type === 'reveal' ? e.player : -1; players(); hideIdx = -1; valuesBoard(); boxes(); controls(); if (e.type === 'open') { const chip = R.querySelector(`.bk2-v[data-val="${e.value}"].gone`); if (chip) chip.classList.remove('gone'); const b = R.querySelector(`.bk2-box[data-i="${e.box}"]`); if (b) { b.classList.remove('open'); b.innerHTML = `<span>${e.box + 1}</span>`; } } }
  function update(next) {
    if (!next) { st = null; R.querySelector('.bk2-boxes').innerHTML = ''; msg.innerHTML = admin ? '' : 'The game hasn’t started yet – it’s played live when the competition sells out.'; R.querySelector('.bk2-ctrl').innerHTML = admin ? '<button class="btn lg gold" data-bk="start">💼 Start Elite Banker</button>' : ''; return; }
    const fresh = lastSeq < 0;
    const evs = (next.events || []).filter(e => e.seq > lastSeq);
    st = next; lastSeq = next.seq || 0;
    if (fresh) { // joining mid-game: only replay the very latest moment if it just happened
      const recent = evs.filter(e => Date.now() - Date.parse(e.at) < 6000 && e.type !== 'start').slice(-1);
      for (const e of recent) queue.push({ e, snap: next });
    } else for (const e of evs) if (e.type !== 'start' && e.type !== 'next') queue.push({ e, snap: next });
    if (queue.length) pump(); else if (!busy) staticView();
  }
  R.addEventListener('click', async ev => {
    const b = ev.target.closest('[data-bk],[data-i]'); if (!b || !admin || busy || !opts.onAction) return;
    let act = b.dataset.bk, body = {};
    if (b.dataset.i !== undefined) { act = st.phase === 'pick' ? 'pick' : 'open'; body = { box: +b.dataset.i }; }
    if (act === 'deal' || act === 'nodeal') { body = { deal: act === 'deal' }; act = 'answer'; }
    b.disabled = true;
    try { const s2 = await opts.onAction(act, body); if (s2) update(s2); } catch (er) { msg.innerHTML = `<span style="color:#ff5a6e">${esc(er.message)}</span>`; b.disabled = false; }
  });
  return { update, destroy() { dead = true; }, get busy() { return busy; } };
}


// ================= shared: slot-reel player reveal =================
async function reelReveal(ov, R, e, mine, label, dead) {
  const names = e.reel && e.reel.length ? e.reel : [[e.ticket, e.name, e.town]];
  const seq = []; for (let k = 0; k < 34; k++) seq.push(names[k % names.length]); seq.push([e.ticket, e.name, e.town]);
  ov.innerHTML = `<div class="bk2-dim"></div><div class="bk2-reveal"><small>🎰 ${label}</small><div class="bk2-reel"><div class="bk2-strip">${seq.map(s => `<div><b>#${s[0]}</b><span>${esc(s[1])}</span></div>`).join('')}</div><i class="bk2-lens"></i></div><div class="bk2-chosen"></div></div>`;
  const strip = ov.querySelector('.bk2-strip'), rowH = strip.firstElementChild.offsetHeight || 56, total = (seq.length - 1) * rowH, t0 = performance.now(), d = 4800;
  await new Promise(r => { let lastI = -1; (function f(now) { const x = Math.min(1, (now - t0) / d), e2 = 1 - Math.pow(1 - x, 4); strip.style.transform = `translateY(${-e2 * total}px)`; const i = Math.floor(e2 * seq.length); if (i !== lastI) { lastI = i; Sound.tick(); } if (x < 1 && !dead()) requestAnimationFrame(f); else r(); })(t0); });
  ov.querySelector('.bk2-reel').classList.add('hit'); Sound.fanfare();
  ov.querySelector('.bk2-chosen').innerHTML = `<b>Ticket #${e.ticket}</b><span>${esc(e.name)}${e.town ? ' · ' + esc(e.town) : ''}</span>${mine.has(e.ticket) ? '<em>🎉 THAT’S YOU!</em>' : ''}`;
  confetti(R, 120); await wait(2600);
}
const short = s => { const a = String(s || '').split(' '); return a.length > 1 ? a[0] + ' ' + a[a.length - 1][0] + '.' : s; };

// generic event-driven show (Banker-style): queue events, animate one at a time, then draw the static view
function eventShow(el, opts, cfg) {
  let st = null, lastSeq = -1, queue = [], busy = false, dead = false;
  const admin = !!opts.admin, mine = new Set((opts.mine || []).map(Number));
  el.innerHTML = `<div class="bk2-wrap ${cfg.cls} ${opts.stream ? 'stream' : ''}"><div class="bk2-badge"><i></i><span class="bk2-logo">${cfg.badge}</span><i></i></div><div class="bk2 ${cfg.cls}-b">${cfg.shell}<div class="bk2-msg"></div><div class="bk2-ctrl"></div><div class="bk2-ov"></div></div></div>`;
  const R = el.querySelector('.bk2'), ov = R.querySelector('.bk2-ov'), msg = R.querySelector('.bk2-msg'), ctrl = R.querySelector('.bk2-ctrl');
  if (opts.stream) R.classList.add('stream');
  const ctx = { R, ov, msg, ctrl, admin, mine, get st() { return st; }, get busy() { return busy; }, dead: () => dead };
  const view = () => { if (!dead) { cfg.render(ctx, st); if (busy) ctrl.innerHTML = ''; } };
  async function pump() {
    if (busy) return; busy = true; ctrl.innerHTML = '';
    while (queue.length && !dead) { const e = queue.shift(); if (cfg.before) cfg.before(ctx, st, e); try { await cfg.animate(ctx, st, e); } catch (er) { console.error(er); } }
    busy = false; view();
  }
  function update(next) {
    if (!next || !next.events) { st = null; cfg.render(ctx, null); return; }
    const fresh = lastSeq < 0, evs = next.events.filter(e => e.seq > lastSeq);
    st = next; lastSeq = next.seq || 0;
    if (fresh) { for (const e of evs.filter(e => Date.now() - Date.parse(e.at) < 6000 && cfg.live(e)).slice(-1)) queue.push(e); }
    else for (const e of evs) if (cfg.live(e)) queue.push(e);
    if (queue.length) pump(); else if (!busy) view();
  }
  R.addEventListener('click', async ev => {
    const b = ev.target.closest('[data-act]'); if (!b || !admin || busy || !opts.onAction) return;
    b.disabled = true;
    try { const s2 = await opts.onAction(b.dataset.act, b.dataset.body ? JSON.parse(b.dataset.body) : {}); if (s2) update(s2); } catch (er) { msg.innerHTML = `<span style="color:#ff5a6e">${esc(er.message)}</span>`; b.disabled = false; }
  });
  return { update, destroy() { dead = true; }, get busy() { return busy; } };
}

// ================= LAST MAN STANDING =================
function LmsShow(el, opts = {}) {
  let auto = false, autoT = null;
  const show = eventShow(el, opts, {
    cls: 'lm', badge: '<span>LAST MAN</span><b>STANDING</b>',
    shell: `<div class="lm-head"><div class="lm-prize"></div><div class="lm-count"><b>0</b><small>remaining</small></div></div><div class="lm-grid"></div>`,
    live: e => ['start', 'cut', 'winner'].includes(e.type),
    render(ctx, st) {
      const { R, msg, ctrl, admin } = ctx;
      const grid = R.querySelector('.lm-grid');
      if (!st) { grid.innerHTML = ''; R.querySelector('.lm-prize').innerHTML = ''; msg.innerHTML = admin ? 'Every ticket goes on the board. Each round knocks names out at random until one is left standing.' : 'Last Man Standing starts soon…'; ctrl.innerHTML = admin ? '<button class="btn lg gold" data-act="start">☠️ Start Last Man Standing</button>' : ''; return; }
      const out = new Set(st.out), n = st.field.length, size = n <= 40 ? 'l' : n <= 150 ? 'm' : 's';
      grid.className = 'lm-grid sz-' + size;
      grid.innerHTML = st.field.map(([t, nm, tw]) => `<div class="lm-chip ${out.has(t) ? 'out' : ''} ${st.winner === t ? 'win' : ''} ${ctx.mine.has(t) ? 'me' : ''}" data-t="${t}" title="${esc(nm)} · ${esc(tw)}"><b>#${t}</b><span>${esc(short(nm))}</span></div>`).join('');
      R.querySelector('.lm-prize').innerHTML = `<small>PLAYING FOR</small><b>${esc(st.prize || '')}</b>`;
      R.querySelector('.lm-count b').textContent = st.remaining;
      if (st.phase === 'won') { const w = st.field.find(f => f[0] === st.winner) || []; msg.innerHTML = `🏆 <b>#${st.winner} ${esc(w[1] || '')}</b> is the last one standing!`; ctrl.innerHTML = admin ? '<button class="btn lg gold" data-act="start">☠️ Play for the next prize</button>' : ''; stopAuto(); }
      else { msg.innerHTML = admin ? `Round ${st.round + 1}: <b>${st.remaining}</b> still standing – remove 1, 5 or 10` : `Round ${st.round + 1}: <b>${st.remaining}</b> still standing…`; ctrl.innerHTML = admin ? `<div class="lm-cuts">${[1, 5, 10].map(n => `<button class="btn lg ${n === 1 ? '' : 'ghost'}" data-act="next" data-n="${n}" data-body='{"n":${n}}' ${st.remaining - 1 < n ? 'disabled' : ''}>❌ ${n === 1 ? "Remove player" : "Remove " + n}</button>`).join('')}</div><button class="btn ghost" id="lmAuto">${auto ? '⏸ Stop auto-play' : '▶ Auto-play'}</button>` : ''; }
      const ab = R.querySelector('#lmAuto'); if (ab) ab.onclick = () => { auto = !auto; ab.textContent = auto ? '⏸ Stop auto-play' : '▶ Auto-play'; if (auto) tickAuto(); else stopAuto(); };
      if (auto && st.phase === 'running') tickAuto();
    },
    async animate(ctx, st, e) {
      const { R, ov } = ctx;
      if (e.type === 'start') { ov.innerHTML = `<div class="bk2-dim"></div><div class="bk2-pop"><small>LAST MAN STANDING</small><b class="lm-big">${e.count} tickets</b><span class="lm-sub">playing for <b>${esc(e.prize)}</b></span></div>`; Sound.go(); await wait(2200); ov.innerHTML = ''; this.render(ctx, { ...st, out: [], remaining: e.count, round: 0, phase: 'running', winner: null }); return; }
      if (e.type === 'cut') {
        const chips = e.tickets.map(t => R.querySelector(`.lm-chip[data-t="${t}"]`)).filter(Boolean);
        R.querySelectorAll('.lm-chip').forEach(c => { if (e.tickets.includes(+c.dataset.t)) c.classList.remove('out'); });
        const cnt = R.querySelector('.lm-count b'), start = e.remaining + e.tickets.length;
        const who = t => st.field.find(f => f[0] === t) || [t, '', ''];
        if (e.tickets.length === 1) {
          const live = [...R.querySelectorAll('.lm-chip:not(.out)')], target = chips[0];
          let hops = 18 + Math.floor(Math.random() * 6), last = null;
          for (let i = 0; i < hops; i++) { if (last) last.classList.remove('hunt'); last = i === hops - 1 ? target : live[Math.floor(Math.random() * live.length)]; if (last) last.classList.add('hunt'); Sound.tick(); await wait(70 + i * i * 1.1); }
          if (last) last.classList.remove('hunt');
          const [t, nm, tw] = who(e.tickets[0]);
          ov.innerHTML = `<div class="bk2-dim red"></div><div class="lm-elim"><i class="lm-skull">☠</i><small>ELIMINATED</small><b class="lm-et">#${t}</b><b class="lm-en">${esc(nm)}</b>${tw ? `<span>${esc(tw)}</span>` : ''}<em>${e.remaining} still standing</em></div>`; Sound.buzz();
          R.classList.add('shake'); setTimeout(() => R.classList.remove('shake'), 500);
          target && target.classList.add('out', 'zap'); cnt.textContent = e.remaining; await wait(2300); ov.innerHTML = '';
        } else {
          const list = e.tickets.map(who), fast = list.length > 6;
          ov.innerHTML = `<div class="lm-mtop"><i>☠</i><small>ROUND ${e.round}</small><b>${list.length} ELIMINATED</b></div><div class="lm-lower"></div>`;
          Sound.buzz(); await wait(900);
          const low = ov.querySelector('.lm-lower');
          for (let i = 0; i < list.length; i++) { const [t, nm, tw] = list[i], chip = chips[i];
            low.innerHTML = `<div class="lm-lr"><i>☠</i><b>#${t}</b><span>${esc(nm)}</span>${tw ? `<small>${esc(tw)}</small>` : ''}<em>${start - i - 1} still standing</em></div>`;
            if (chip) { chip.classList.add('hunt'); try { chip.scrollIntoView({ block: 'nearest' }); } catch { } }
            Sound.tick(); await wait(fast ? 330 : 520);
            if (chip) { chip.classList.remove('hunt'); chip.classList.add('out', 'zap'); }
            R.classList.add('shake'); setTimeout(() => R.classList.remove('shake'), 300); Sound.buzz(); cnt.textContent = start - i - 1; await wait(fast ? 260 : 420); }
          await wait(1200); ov.innerHTML = '';
        }
        return;
      }
      if (e.type === 'winner') {
        const chip = R.querySelector(`.lm-chip[data-t="${e.ticket}"]`); if (chip) chip.classList.add('win');
        Sound.drum(); await wait(1500);
        ov.innerHTML = `<div class="bk2-dim gold"></div><div class="lm-rays"></div><div class="lm-gold"><i class="lm-crown">👑</i><small>LAST MAN STANDING</small><b class="lm-gt">#${e.ticket}</b><b class="lm-gn">${esc(e.name)}</b>${e.town ? `<span>${esc(e.town)}</span>` : ''}<em>WINS ${esc(e.prize)}</em></div>`;
        const GOLD = ['#ffd84d', '#ffc400', '#fff2b0', '#c8961e', '#ffffff', '#ffe27a']; Sound.fanfare(); confetti(R, 280, GOLD); setTimeout(() => !ctx.dead() && confetti(R, 220, GOLD), 1200); setTimeout(() => !ctx.dead() && confetti(R, 180), 2600); await wait(6500); ov.innerHTML = '';
      }
    }
  });
  const stopAuto = () => { auto = false; clearTimeout(autoT); };
  const tickAuto = () => { clearTimeout(autoT); autoT = setTimeout(() => { if (!auto || show.busy) return; const left = (el.querySelectorAll('.lm-chip:not(.out)') || []).length, n = left > 20 ? 10 : left > 6 ? 5 : 1; const b = el.querySelector(`[data-act="next"][data-n="${n}"]`) || el.querySelector('[data-act="next"]:not([disabled])'); if (b) b.click(); }, 1500); };
  return show;
}

// ================= HIGHER OR LOWER =================
const SUITS = ['♠', '♥', '♦', '♣'], RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const cardHTML = (i, cls = '') => i === null || i === undefined ? `<div class="pc back ${cls}"><i></i></div>` : `<div class="pc ${cls} ${Math.floor(i / 13) % 3 ? 'red' : ''}"><b>${RANKS[i % 13]}</b><span>${SUITS[Math.floor(i / 13)]}</span><em>${SUITS[Math.floor(i / 13)]}</em></div>`;
function HiloShow(el, opts = {}) {
  return eventShow(el, opts, {
    cls: 'hl', badge: '<span>HIGHER</span><b>OR LOWER</b>',
    shell: `<div class="bk2-head"><div class="bk2-players"></div>${sndBtn()}</div><div class="hl-stage"><div class="hl-table"><div class="hl-past"></div><div class="hl-cards"></div><div class="hl-call"></div></div><div class="hl-ladder"></div></div>`,
    live: e => ['reveal', 'guess', 'cash', 'bust', 'top', 'done'].includes(e.type),
    render(ctx, st) {
      const { R, msg, ctrl, admin, mine } = ctx;
      if (!st) { R.querySelector('.hl-cards').innerHTML = cardHTML(null, 'big'); R.querySelector('.hl-ladder').innerHTML = ''; R.querySelector('.bk2-players').innerHTML = ''; msg.innerHTML = admin ? '' : 'The game starts live when the competition sells out.'; ctrl.innerHTML = admin ? '<button class="btn lg gold" data-act="start">🃏 Start Higher or Lower</button>' : ''; return; }
      const pl = st.players[st.current];
      R.querySelector('.bk2-players').innerHTML = Array.from({ length: st.totalPlayers }, (_, i) => { const p = st.players[i]; return `<span class="bk2-pp ${i === st.current && st.phase !== 'done' ? 'on' : ''} ${p && p.done ? 'done' : ''} ${p && mine.has(p.ticket) ? 'me' : ''}">${p ? `#${p.ticket} ${esc(String(p.name).split(' ')[0])}${p.done ? ' · ' + gbp(p.result) : ''}` : `Player ${i + 1}`}</span>`; }).join('');
      this.ladder(ctx, st, pl ? pl.rung : -1);
      const cards = pl ? pl.cards : [];
      R.querySelector('.hl-past').innerHTML = cards.slice(0, -1).slice(-8).map(c => cardHTML(c, 'mini')).join('');
      R.querySelector('.hl-cards').innerHTML = cards.length ? cardHTML(cards[cards.length - 1], 'big') + cardHTML(null, 'big ghost') : cardHTML(null, 'big');
      R.querySelector('.hl-call').innerHTML = '';
      let b = '';
      if (st.phase === 'reveal') { msg.innerHTML = `🎰 Up next: <b>Player ${st.players.length + 1}</b> of ${st.totalPlayers} – picked at random`; if (admin) b = `<button class="btn lg gold" data-act="reveal">🎰 Reveal player ${st.players.length + 1}</button>`; }
      else if (st.phase === 'play') { msg.innerHTML = `<b>${esc(pl.name)}</b> – higher or lower? Banked so far: <b class="gold-t">${gbp(st.ladder[pl.rung])}</b>`; if (admin) b = `<button class="hl-btn up" data-act="guess" data-body='{"guess":"higher"}'>▲ HIGHER</button><button class="hl-btn down" data-act="guess" data-body='{"guess":"lower"}'>▼ LOWER</button><button class="btn ghost" data-act="cash">💰 Cash out ${gbp(st.ladder[pl.rung])}</button>`; }
      else if (st.phase === 'result') { msg.innerHTML = `<b>${esc(pl.name)}</b> ${pl.how === 'cash' ? 'cashed out with' : pl.how === 'top' ? 'reached the top and wins' : 'drops to the safe level –'} <b class="gold-t">${gbp(pl.result)}</b>`; if (admin) b = `<button class="btn lg" data-act="next">${st.players.length >= st.totalPlayers ? '🏁 Finish game' : 'Next player →'}</button>`; }
      else if (st.phase === 'done') msg.innerHTML = '🏁 Game over – congratulations to all our players!';
      ctrl.innerHTML = b;
    },
    ladder(ctx, st, rung) {
      ctx.R.querySelector('.hl-ladder').innerHTML = st.ladder.map((v, i) => ({ v, i })).reverse().map(({ v, i }) => `<div class="hl-rung ${i === rung ? 'on' : ''} ${i < rung ? 'past' : ''} ${st.safe.includes(i) ? 'safe' : ''} ${i === st.ladder.length - 1 ? 'top' : ''}" data-r="${i}"><i>${i + 1}</i><b>${gbp(v)}</b>${st.safe.includes(i) ? '<em>🔒</em>' : ''}</div>`).join('');
    },
    async animate(ctx, st, e) {
      const { R, ov, mine } = ctx, pl = st.players[e.player ?? st.current];
      if (e.type === 'reveal') {
        await reelReveal(ov, R, e, mine, `SELECTING PLAYER ${e.player + 1}`, ctx.dead); ov.innerHTML = '';
        this.ladder(ctx, st, 0);
        R.querySelector('.hl-past').innerHTML = ''; R.querySelector('.hl-cards').innerHTML = cardHTML(e.card, 'big flip') + cardHTML(null, 'big ghost'); Sound.whoosh(); await wait(1200); return;
      }
      if (e.type === 'guess') {
        const call = R.querySelector('.hl-call'); call.innerHTML = `<div class="hl-says ${e.guess}">${e.guess === 'higher' ? '▲ HIGHER!' : '▼ LOWER!'}</div>`; Sound.beep(); await wait(1100);
        const cards = R.querySelector('.hl-cards'); const cur = cards.firstElementChild;
        cards.innerHTML = (cur ? cur.outerHTML.replace('flip', '') : '') + cardHTML(e.card, 'big flip deal'); Sound.whoosh(); await wait(900);
        call.innerHTML = `<div class="hl-out ${e.outcome}">${e.outcome === 'right' ? '✅ CORRECT!' : e.outcome === 'push' ? '🤝 SAME CARD – no change' : '❌ WRONG!'}</div>`;
        if (e.outcome === 'right') { Sound.chime(true); this.ladder(ctx, st, e.rung); const r = R.querySelector(`.hl-rung[data-r="${e.rung}"]`); r && r.classList.add('climb'); }
        else if (e.outcome === 'wrong') Sound.buzz(); else Sound.tick();
        await wait(1500);
        const past = R.querySelector('.hl-past'); if (cur) { past.insertAdjacentHTML('beforeend', cur.outerHTML.replace(/big|flip|deal/g, '').replace('class="pc', 'class="pc mini')); }
        cards.innerHTML = cardHTML(e.card, 'big') + cardHTML(null, 'big ghost'); call.innerHTML = ''; return;
      }
      if (e.type === 'cash' || e.type === 'top' || e.type === 'bust') {
        if (e.type === 'bust') { this.ladder(ctx, st, e.rung); const r = R.querySelector(`.hl-rung[data-r="${e.rung}"]`); r && r.classList.add('drop'); }
        ov.innerHTML = `<div class="bk2-dim"></div>${e.type === 'bust' ? `<div class="bk2-stamp no" style="font-size:clamp(40px,11vw,84px)">SAFE AT ${gbp(e.amount)}</div>` : `<div class="bk2-stamp deal">${e.type === 'top' ? 'TOP PRIZE!' : 'BANKED!'}</div><div class="bk2-sub">${esc(String(pl && pl.name || '').split(' ')[0])} wins <b>${gbp(e.amount)}</b></div>`}`;
        e.type === 'bust' ? Sound.buzz() : (Sound.fanfare(), confetti(R, e.type === 'top' ? 260 : 160)); await wait(2800); ov.innerHTML = ''; return;
      }
      if (e.type === 'done') { Sound.fanfare(); confetti(R, 200); }
    }
  });
}

// ================= PLINKO (one ball per digit of the winning number) =================
async function plinkoDigits(host, number, digits, dur, seed) {
  const str2 = String(number).padStart(digits, '0'), per = Math.max(1800, (dur - 1200) / digits);
  host.innerHTML = `<div class="pk"><div class="pk-num">${str2.split('').map(() => '<span></span>').join('')}</div><canvas class="pk-cv"></canvas></div>`;
  const cv = host.querySelector('.pk-cv'), c = cv.getContext('2d'), slots = host.querySelectorAll('.pk-num span');
  const Wd = 520, Ht = 560, dpr = Math.min(2.5, window.devicePixelRatio || 1); cv.width = Wd * dpr; cv.height = Ht * dpr; c.scale(dpr, dpr);
  const ROWS = 9, gap = 46, x0 = Wd / 2, y0 = 60, slotY = y0 + ROWS * gap + 24;
  const pegX = (row, k) => x0 + (k - row / 2) * gap;
  const board = (ball, hit) => {
    c.clearRect(0, 0, Wd, Ht);
    for (let r = 1; r <= ROWS; r++) for (let k = 0; k <= r; k++) { c.beginPath(); c.arc(pegX(r, k), y0 + r * gap - gap / 2, 5, 0, 7); c.fillStyle = (r + k) % 2 ? '#5b8cff' : '#ff4a63'; c.shadowColor = c.fillStyle; c.shadowBlur = 10; c.fill(); }
    c.shadowBlur = 0;
    for (let s = 0; s < 10; s++) { const x = pegX(ROWS, s) + gap / 2 - gap / 2; const on = hit === s;
      c.fillStyle = on ? '#ffc400' : 'rgba(255,255,255,.08)'; c.strokeStyle = on ? '#fff' : 'rgba(255,255,255,.25)'; c.lineWidth = 2;
      c.beginPath(); c.roundRect ? c.roundRect(x - gap / 2 + 3, slotY, gap - 6, 54, 8) : c.rect(x - gap / 2 + 3, slotY, gap - 6, 54); c.fill(); c.stroke();
      c.fillStyle = on ? '#2a1c00' : '#fff'; c.font = '400 24px "Russo One", Inter, sans-serif'; c.textAlign = 'center'; c.fillText(s, x, slotY + 36); }
    if (ball) { const g = c.createRadialGradient(ball.x - 3, ball.y - 3, 1, ball.x, ball.y, 11); g.addColorStop(0, '#fff'); g.addColorStop(1, '#ffc400'); c.fillStyle = g; c.shadowColor = '#ffc400'; c.shadowBlur = 18; c.beginPath(); c.arc(ball.x, ball.y, 10, 0, 7); c.fill(); c.shadowBlur = 0; }
  };
  board();
  for (let i = 0; i < digits; i++) {
    const d = +str2[i], R = prng(seed + i * 7919); const moves = Array.from({ length: ROWS }, (_, k) => k < d ? 1 : 0); for (let k = moves.length - 1; k > 0; k--) { const j = Math.floor(R() * (k + 1)); [moves[k], moves[j]] = [moves[j], moves[k]]; }
    // waypoints: start above the top peg, then each row
    const pts = [{ x: x0, y: 10 }]; let pos = 0;
    for (let r = 0; r < ROWS; r++) { pos += moves[r]; pts.push({ x: pegX(r + 1, pos) - (moves[r] ? gap / 2 : -gap / 2) + (moves[r] ? 0 : -gap) + gap / 2 , y: y0 + (r + 1) * gap - gap / 2 - 14 }); }
    pts.push({ x: pegX(ROWS, d), y: slotY + 26 });
    // fix x positions: ball sits between pegs → x = pegX(row,pos) shifted
    for (let r = 1; r < pts.length - 1; r++) { let p2 = 0; for (let q = 0; q < r; q++) p2 += moves[q]; pts[r].x = x0 + (p2 - r / 2) * gap; }
    const t0 = performance.now(), segT = (per - 700) / (pts.length - 1);
    await new Promise(res => { (function f(now) { const el = Math.max(0, now - t0), si = Math.min(pts.length - 2, Math.floor(el / segT)), u = Math.min(1, (el - si * segT) / segT);
      const a = pts[si], b = pts[si + 1], x = a.x + (b.x - a.x) * u, y = a.y + (b.y - a.y) * u - Math.sin(u * Math.PI) * 12;
      board({ x, y }); if (si !== f.last) { f.last = si; Sound.tick(); }
      if (el < segT * (pts.length - 1) && host.isConnected) requestAnimationFrame(f); else res(); })(t0); });
    board({ x: pts[pts.length - 1].x, y: pts[pts.length - 1].y }, d); slots[i].textContent = d; slots[i].classList.add('on'); Sound.chime(true);
    await wait(650);
  }
}

// ================= NUMBER SLOTS (auto draw reveal) =================
// Each digit of the winning ticket number is a reel that spins and then locks in, left to right.
async function slotsDigits(host, number, digits, dur) {
  const str2 = String(number).padStart(digits, '0'), per = Math.max(1100, (dur - 1500) / digits);
  host.innerHTML = `<div class="sl"><div class="sl-top">🔢 NUMBER SLOTS</div><div class="sl-reels">${str2.split('').map(() => '<div class="sl-r spin"><b>0</b></div>').join('')}</div><div class="sl-line"></div><small class="sl-sub">The winning ticket number is being drawn…</small></div>`;
  const reels = [...host.querySelectorAll('.sl-r')];
  const timers = reels.map(r => setInterval(() => { if (!host.isConnected) return; r.firstElementChild.textContent = Math.floor(Math.random() * 10); }, 60));
  for (let i = 0; i < digits; i++) {
    await wait(per);
    if (!host.isConnected) { timers.forEach(clearInterval); return; }
    clearInterval(timers[i]); const r = reels[i]; r.firstElementChild.textContent = str2[i]; r.classList.remove('spin'); r.classList.add('lock'); Sound.chime(true);
  }
  timers.forEach(clearInterval);
  host.querySelector('.sl-sub').textContent = `Winning number: ${number}`; host.querySelector('.sl').classList.add('done');
  await wait(500);
}

// ================= ANIMATED LAST MAN STANDING (auto draw reveal) =================
// A field of tickets is knocked out round by round until one is left – the winning ticket. Purely a show: the winner was drawn first.
async function lmsAnim(host, winner, total, seed, dur, named) {
  const R = prng((seed || 1) ^ 0x2f6b), names = new Map((named || []).map(x => [+x[0], x[1]]));
  let field;
  if (names.size > 1) field = [...names.keys()].sort((a, b) => a - b);
  else { const n = Math.max(2, Math.min(total || 40, 24)), pool = new Set([winner]); let guard = 0; while (pool.size < n && guard++ < 5000) { const t = 1 + Math.floor(R() * Math.max(n, total || n)); pool.add(t); } field = [...pool].sort((a, b) => a - b); }
  host.innerHTML = `<div class="la"><div class="la-top"><span>☠️ LAST MAN STANDING</span><b class="la-left">${field.length}</b></div><div class="la-grid">${field.map(t => `<i class="la-c" data-t="${t}">${names.has(t) ? `<b>${esc(names.get(t))}</b><small>#${t}</small>` : `<b>#${t}</b>`}</i>`).join('')}</div><div class="la-msg">Round 1 coming up…</div></div>`;
  const chips = new Map([...host.querySelectorAll('.la-c')].map(e => [+e.dataset.t, e])), msg = host.querySelector('.la-msg'), left = host.querySelector('.la-left');
  let alive = field.filter(t => t !== winner); alive.push(winner);
  const rounds = Math.max(3, Math.min(6, Math.ceil(Math.log2(field.length)))), step = Math.max(900, (dur - 2500) / rounds);
  await wait(700);
  for (let rd = 1; alive.length > 1; rd++) {
    if (!host.isConnected) return;
    const kill = rd >= rounds || alive.length <= 3 ? alive.length - 1 : Math.max(1, Math.round(alive.length * 0.45));
    const victims = alive.filter(t => t !== winner).sort(() => R() - 0.5).slice(0, kill);
    msg.textContent = `ROUND ${rd} · ${victims.length} out…`; Sound.tick();
    for (const t of victims) { chips.get(t).classList.add('hit'); }
    await wait(step * 0.45);
    for (const t of victims) { const e = chips.get(t); e.classList.remove('hit'); e.classList.add('out'); }
    alive = alive.filter(t => !victims.includes(t)); left.textContent = alive.length; Sound.chime(false);
    await wait(step * 0.55);
  }
  chips.get(winner).classList.add('win'); msg.textContent = `🏆 Last one standing: ${names.get(winner) ? names.get(winner) + ' · ' : ''}#${winner}`; host.querySelector('.la').classList.add('done'); Sound.chime(true);
  await wait(800);
}

// ================= SCRATCH CARD =================
async function scratchReveal(host, w, dur) {
  host.innerHTML = `<div class="sc"><div class="sc-card"><div class="sc-top">🍀 SCRATCH TO REVEAL THE WINNER 🍀</div><div class="sc-area"><div class="sc-under"><small>${esc(w.prize || '')}</small><b>#${w.ticket}</b><span>${esc(w.name || '')}</span><em>${esc(w.town || '')}</em></div><canvas class="sc-foil"></canvas><i class="sc-coin">£</i></div></div></div>`;
  const area = host.querySelector('.sc-area'), cv = host.querySelector('.sc-foil'), coin = host.querySelector('.sc-coin');
  await wait(50);
  const Wd = area.clientWidth, Ht = area.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = Wd * dpr; cv.height = Ht * dpr; const c = cv.getContext('2d'); c.scale(dpr, dpr);
  const g = c.createLinearGradient(0, 0, Wd, Ht); g.addColorStop(0, '#9aa3b5'); g.addColorStop(0.3, '#e9edf5'); g.addColorStop(0.5, '#a9b2c4'); g.addColorStop(0.7, '#eef1f7'); g.addColorStop(1, '#8e97aa'); c.fillStyle = g; c.fillRect(0, 0, Wd, Ht);
  c.fillStyle = 'rgba(80,90,110,.35)'; c.font = '800 15px Inter'; for (let y = 22; y < Ht; y += 30) for (let x = (y / 30 % 2) * 40; x < Wd; x += 80) c.fillText('★ ELITE ★', x, y);
  c.globalCompositeOperation = 'destination-out'; c.lineCap = 'round'; c.lineWidth = Math.max(34, Ht / 5);
  const passes = 7, pts = []; for (let i = 0; i <= passes; i++) { const y = (i + 0.5) * Ht / (passes + 1); pts.push([i % 2 ? Wd - 10 : 10, y], [i % 2 ? 10 : Wd - 10, y + Ht / (passes + 1) / 2]); }
  const t0 = performance.now(), D = dur * 0.8; let last = pts[0];
  await new Promise(res => { (function f(now) { const x = Math.max(0, Math.min(1, (now - t0) / D)), fi = x * (pts.length - 1), i = Math.floor(fi), u = fi - i, a = pts[i], b = pts[Math.min(pts.length - 1, i + 1)];
    const p = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; c.beginPath(); c.moveTo(last[0], last[1]); c.lineTo(p[0], p[1]); c.stroke(); last = p;
    coin.style.transform = `translate(${p[0] - 22}px,${p[1] - 22}px) rotate(${x * 900}deg)`; if (Math.random() < 0.3) Sound.tick();
    if (x < 1 && host.isConnected) requestAnimationFrame(f); else res(); })(t0); });
  cv.style.transition = 'opacity .6s'; cv.style.opacity = 0; coin.style.opacity = 0; host.querySelector('.sc-under').classList.add('shine-in'); Sound.fanfare();
  await wait(700);
}

// ================= LIVE BINGO (90 ball) =================
// Same card maker as the server (core.js) – a ticket number + the game's seed always give the same card.
function bingoCard(seed, ticket) {
  let a = (seed ^ Math.imul(ticket + 1, 0x9E3779B1)) >>> 0;
  const rnd = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const ri = n => Math.floor(rnd() * n);
  for (let tries = 0; tries < 400; tries++) {
    const cnt = Array(9).fill(1); let extra = 6;
    while (extra) { const k = ri(9); if (cnt[k] < 3) { cnt[k]++; extra--; } }
    const room = [5, 5, 5], cols = [...Array(9).keys()].sort((x, y) => cnt[y] - cnt[x] || rnd() - 0.5); let good = true;
    const put = Array.from({ length: 9 }, () => []);
    for (const k of cols) {
      const cand = [0, 1, 2].filter(r => room[r] > 0).sort((x, y) => room[y] - room[x] || rnd() - 0.5);
      if (cand.length < cnt[k]) { good = false; break; }
      const take = cand.slice(0, cnt[k]).sort((x, y) => x - y); take.forEach(r => room[r]--); put[k] = take;
    }
    if (!good || room.some(x => x !== 0)) continue;
    const grid = [Array(9).fill(0), Array(9).fill(0), Array(9).fill(0)];
    for (let k = 0; k < 9; k++) {
      const lo = k === 0 ? 1 : k * 10, hi = k === 8 ? 90 : k * 10 + 9, pool = []; for (let n = lo; n <= hi; n++) pool.push(n);
      for (let i = pool.length - 1; i > 0; i--) { const j = ri(i + 1); [pool[i], pool[j]] = [pool[j], pool[i]]; }
      const nums = pool.slice(0, put[k].length).sort((x, y) => x - y); put[k].forEach((r, i) => { grid[r][k] = nums[i]; });
    }
    return grid;
  }
  return [[1, 10, 20, 0, 40, 0, 60, 70, 0], [2, 0, 21, 30, 0, 50, 0, 71, 80], [0, 11, 0, 31, 41, 0, 61, 0, 81]];
}
const BG_CALL = { 1: 'Kelly’s eye', 2: 'One little duck', 3: 'Cup of tea', 4: 'Knock at the door', 5: 'Man alive', 6: 'Tom Mix', 7: 'Lucky seven', 8: 'Garden gate', 9: 'Doctor’s orders', 11: 'Legs eleven', 13: 'Unlucky for some', 16: 'Sweet sixteen', 21: 'Key of the door', 22: 'Two little ducks', 26: 'Pick and mix', 45: 'Halfway there', 50: 'Bullseye', 57: 'Heinz varieties', 66: 'Clickety click', 77: 'Sunset strip', 88: 'Two fat ladies', 90: 'Top of the shop' };
const BG_COL = ['#e53935', '#fb8c00', '#f2c200', '#2e9e4f', '#00a3b8', '#1e6fe0', '#6a3fd0', '#d3207a', '#8a6a55'];
const BG_KIND = { one: 'ONE LINE', two: 'TWO LINES', full: 'FULL HOUSE' };
// how many numbers a card still needs for the next prize
function bgToGo(card, called, kind) {
  const rows = card.map(r => r.filter(n => n && !called.has(n)).length);
  if (kind === 'full') return rows[0] + rows[1] + rows[2];
  const s = rows.slice().sort((a, z) => a - z); return kind === 'one' ? s[0] : s[0] + s[1];
}
// B = the game from the server { seed, interval, startAt, order, field, stages }, opts { offset, mine, prizes, stream, onEnd }
function BingoShow(el, B, opts = {}) {
  const offset = opts.offset || 0, nowS = () => Date.now() + offset, start = Date.parse(B.startAt), iv = B.interval;
  const mine = new Set((opts.mine || []).filter(t => B.field.includes(t))), prizeNames = opts.prizes || [];
  const cards = new Map(), card = t => { let c = cards.get(t); if (!c) { c = bingoCard(B.seed, t); cards.set(t, c); } return c; };
  const called = new Set(), announced = new Set(); let shown = 0, latest = 0, stopped = false, timer = null, winTimer = null, lastKey = '', endAt = 0;
  el.innerHTML = `<div class="bg ${opts.stream ? 'stream' : ''}">
    <div class="bg-ladder">${B.stages.map((s, i) => `<div class="bg-pz" data-i="${i}"><small>${BG_KIND[s.kind]}</small><b>${esc(prizeNames[i] || '')}</b><em>to be won</em></div>`).join('')}</div>
    <div class="bg-left">
      <div class="bg-call"><div class="bg-ballwrap"><div class="bg-ball"><span>–</span></div></div>
        <div class="bg-callr"><div class="bg-nick">Eyes down…</div><div class="bg-trail"></div><div class="bg-cnt"></div></div></div>
      <div class="bg-board">${Array.from({ length: 90 }, (_, i) => `<i data-n="${i + 1}">${i + 1}</i>`).join('')}</div>
    </div>
    <div class="bg-right"><div class="bg-ch2"></div><div class="bg-cards"></div></div>
    <div class="bg-win"></div></div>`;
  const q = s => el.querySelector(s), root = q('.bg'), ball = q('.bg-ball'), bspan = ball.querySelector('span'), nick = q('.bg-nick'), trail = q('.bg-trail'), cnt = q('.bg-cnt'), cardsEl = q('.bg-cards'), head = q('.bg-ch2'), winEl = q('.bg-win');
  const cells = [...root.querySelectorAll('.bg-board i')], pz = [...root.querySelectorAll('.bg-pz')];
  const nextKind = () => { const i = B.stages.findIndex((_, k) => !announced.has(k)); return i < 0 ? 'full' : B.stages[i].kind; };
  const cardHTML = (t, label, win) => {
    const c = card(t), rows = c.map(r => r.filter(n => n && !called.has(n)).length), kind = nextKind(), tg = win ? 0 : bgToGo(c, called, kind);
    return `<div class="bg-card ${mine.has(t) ? 'mine' : ''} ${tg === 1 ? 'one' : ''} ${tg === 0 ? 'hit' : ''}"><div class="bg-ct"><b>#${t}</b><span>${label}</span><em>${tg === 0 ? 'BINGO!' : tg === 1 ? 'ONE TO GO!' : tg + ' to go'}</em></div>
      <div class="bg-cg">${c.map((r, ri) => r.map(n => n ? `<i class="${called.has(n) ? 'mk' : ''}${n === latest ? ' new' : ''}${rows[ri] === 0 ? ' rd' : ''}">${n}</i>` : '<i class="bl"></i>').join('')).join('')}</div></div>`;
  };
  function featured() {
    const kind = nextKind(), gone = new Set(B.stages.filter((_, k) => announced.has(k)).map(s => s.ticket));
    const rank = B.field.filter(t => !gone.has(t)).map(t => [t, bgToGo(card(t), called, kind)]).sort((a, z) => a[1] - z[1] || a[0] - z[0]);
    const max = opts.stream ? 6 : 4, pick = [], seen = new Set();
    for (const [t] of rank.filter(x => mine.has(x[0])).slice(0, opts.stream ? 3 : 2)) { pick.push([t, 'YOUR CARD']); seen.add(t); }
    for (const [t] of rank) { if (pick.length >= max) break; if (!seen.has(t)) { pick.push([t, mine.has(t) ? 'YOUR CARD' : 'LEADING']); seen.add(t); } }
    return pick;
  }
  function drawCards() {
    const f = featured(), mineN = [...mine].filter(t => B.field.includes(t)).length;
    head.innerHTML = mineN ? `<b>🎟️ You have ${mineN} card${mineN > 1 ? 's' : ''} in play</b> <span>numbers are stamped for you automatically</span>` : `<b>🃏 ${B.field.length.toLocaleString()} cards in play</b> <span>the closest cards are shown</span>`;
    cardsEl.innerHTML = f.map(([t, l]) => cardHTML(t, l)).join('');
  }
  function render(n) {
    let mineHit = false;
    for (let k = shown; k < n; k++) { const b = B.order[k]; called.add(b); const c = cells[b - 1]; c.classList.add('on'); for (const m of mine) if (card(m).some(r => r.includes(b))) mineHit = true; }
    if (n > shown) {
      latest = B.order[n - 1]; cells.forEach(c => c.classList.remove('now')); cells[latest - 1].classList.add('now');
      ball.style.setProperty('--bc', BG_COL[Math.min(8, Math.floor((latest - 1) / 10))]); bspan.textContent = latest; ball.classList.remove('drop'); void ball.offsetWidth; ball.classList.add('drop');
      nick.textContent = BG_CALL[latest] ? `${BG_CALL[latest]} – ${latest}` : `Number ${latest}`;
      trail.innerHTML = B.order.slice(Math.max(0, n - 7), n - 1).reverse().map(x => `<i style="--bc:${BG_COL[Math.min(8, Math.floor((x - 1) / 10))]}">${x}</i>`).join('');
      Sound.tick(); if (mineHit && n - shown === 1) Sound.chime(true);
    }
    shown = n; cnt.textContent = `Ball ${n} of 90`; drawCards();
  }
  function announce(i, quiet) {
    announced.add(i); const s = B.stages[i], p = pz[i]; p.classList.add('won'); p.querySelector('em').textContent = `#${s.ticket} ${s.name}`; drawCards();
    if (quiet) return;
    winEl.innerHTML = `<div class="bg-wc"><small>${BG_KIND[s.kind]}!</small><h3>BINGO!</h3><div class="bg-wcard">${cardHTML(s.ticket, mine.has(s.ticket) ? 'YOUR CARD – YOU WON!' : 'WINNING CARD', true)}</div>
      <b>#${s.ticket} · ${esc(s.name)}</b><span>📍 ${esc(s.town || '')}</span>${prizeNames[i] ? `<div class="bg-wp">🏆 ${esc(prizeNames[i])}</div>` : ''}${s.tie > 1 ? '<small class="bg-tie">Several cards completed on the same ball – the winner was picked by the provable random number.</small>' : ''}</div>`;
    root.classList.add('win'); Sound.fanfare(); confetti(root, 220);
    clearTimeout(winTimer); winTimer = setTimeout(() => root.classList.remove('win'), i === B.stages.length - 1 ? 9000 : 6500);
  }
  const lastBall = B.stages[B.stages.length - 1].ball, endMs = start + lastBall * iv + 1400 + 9500;
  let resolve; const done = new Promise(r => { resolve = r; });
  const stop = () => { if (stopped) return; stopped = true; clearInterval(timer); clearTimeout(winTimer); };
  function tick() {
    if (!el.isConnected) { stop(); resolve(); return; }
    const t = nowS();
    if (t < start) { const s = Math.ceil((start - t) / 1000); nick.textContent = `Eyes down – first ball in ${s}…`; cnt.textContent = ''; if (!shown) drawCards(); return; }
    const n = Math.max(0, Math.min(B.order.length, Math.floor((t - start) / iv) + 1)); if (n !== shown) render(n);
    B.stages.forEach((s, i) => { if (!announced.has(i) && t >= start + s.ball * iv + 1400) announce(i, t > start + s.ball * iv + iv * 2 + 7000); });
    if (announced.size === B.stages.length && t >= endMs) { stop(); nick.textContent = 'Thanks for playing – congratulations to our winners!'; if (opts.onEnd) opts.onEnd(); resolve(); }
  }
  drawCards(); tick(); timer = setInterval(tick, 250);
  return { done, destroy() { stop(); resolve(); } };
}

// a customer's own cards, stamped with every ball called so far (account page)
function bingoStatic(g) {
  const called = new Set(g.order || []), won = new Map((g.stages || []).filter(x => g.mine.includes(x.ticket)).map(x => [x.ticket, x]));
  return g.mine.map(t => {
    const c = bingoCard(g.seed, t), left = c.flat().filter(n => n && !called.has(n)).length, rows = c.map(r => r.filter(n => n && !called.has(n)).length), w = won.get(t);
    return `<div class="bg-card ${w ? 'hit mine' : ''}"><div class="bg-ct"><b>#${t}</b><span>${w ? 'WINNER 🏆' : 'YOUR CARD'}</span><em>${w ? esc(BG_KIND[w.kind]) : (15 - left) + ' of 15'}</em></div>
      <div class="bg-cg">${c.map((r, ri) => r.map(n => n ? `<i class="${called.has(n) ? 'mk' : ''}${rows[ri] === 0 ? ' rd' : ''}">${n}</i>` : '<i class="bl"></i>').join('')).join('')}</div>${w && w.prize ? `<div class="bg-cw">🏆 ${esc(w.prize)}</div>` : ''}</div>`;
  }).join('');
}
window.SERGames = { runRace, BingoShow, bingoStatic, BG_KIND, BankerShow, LmsShow, HiloShow, plinkoDigits, slotsDigits, lmsAnim, scratchReveal, cardHTML, LABEL, COLORS, gbp, Sound, confetti };
})();
