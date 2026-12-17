/* Sheppey Elite – instant-win games (casino edition).
   Every result is decided on the server before the animation starts (the winning ticket numbers were locked when
   the competition was saved). These games only *reveal* the result – they never change it.
   IGames.create(kind, host, { theme, prizes, logo }) → { play(results) : Promise, mode, labels, destroy() }
   results = [{ ticket, win: null | { i, prize, icon } }]
   The host fires an 'igaction' event when a player pulls the slot lever (the page treats it like the Play button). */
(() => {
  'use strict';
  const TAU = Math.PI * 2;
  const DPR = () => Math.min(2, window.devicePixelRatio || 1);
  // pre-drawn glossy balls/bulbs: drawing a gradient + glow every frame is what makes phones stutter, so draw each look once and stamp it
  const spriteCache = {};
  function orb(col, r, glow = 0, cap = false) { const k = col + '|' + r.toFixed(1) + '|' + glow + '|' + cap; if (spriteCache[k]) return spriteCache[k];
    const m = Math.ceil(r + glow + 3), d = DPR(), x = document.createElement('canvas'); x.width = x.height = m * 2 * d; const c = x.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); c.translate(m, m);
    if (glow) { c.shadowColor = col; c.shadowBlur = glow; } const g = c.createRadialGradient(-r * 0.35, -r * 0.35, 0.4, 0, 0, r); g.addColorStop(0, '#fff'); g.addColorStop(0.42, col); g.addColorStop(1, mix(col, -0.55)); c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.shadowBlur = 0;
    if (cap) { c.fillStyle = '#c9a02c'; c.fillRect(-1.6, -r - 2.4, 3.2, 2.6); } return (spriteCache[k] = { x, m }); }
  const stamp = (c, sp, x, y, sc = 1) => { const w = sp.m * 2 * sc; c.drawImage(sp.x, x - w / 2, y - w / 2, w, w); };
  // only animate what's on screen
  const onScreen = el => { const st = { v: true }; try { const io = new IntersectionObserver(e => { st.v = e[0].isIntersecting; }); io.observe(el); st.stop = () => io.disconnect(); } catch { st.stop = () => { }; } return st; };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const rint = (a, b) => Math.floor(rnd(a, b + 1));
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const isImg = v => /^(\/uploads\/|data:image\/|[a-z0-9_-]+\.(png|jpe?g|webp|svg)$)/i.test(String(v || ''));
  const iconHTML = (v, cls = '') => isImg(v) ? `<img class="ig-ic ${cls}" src="${esc(v)}" alt="">` : `<span class="ig-ic ${cls}">${esc(v || '⭐')}</span>`;
  const list = v => String(v || '').split(',').map(x => x.trim()).filter(Boolean);
  const imgCache = {};
  const loadImg = src => imgCache[src] || (imgCache[src] = new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; }));
  const DECOS = ['classic', 'xmas', 'spooky', 'party'];
  const decoOf = t => DECOS.includes(t && t.deco) ? t.deco : 'classic';
  const valOf = p => p ? (p.cash || p.value || 0) : 0;
  const topPrize = P => (P || []).slice().sort((a, z) => valOf(z) - valOf(a) || a.count - z.count)[0] || null;
  const short = p => { const m = String(p && p.prize || '').match(/£[\d,.]+[kK]?/); return m ? m[0] : String(p && p.prize || '').split(' ')[0].slice(0, 7); };
  const winText = w => w ? (w.prize || 'Winner!') : '';
  const gbp = p => '£' + (p / 100).toFixed(p % 100 ? 2 : 0);
  const hexA = (h, a) => { h = String(h || '#ffffff').replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); const n = parseInt(h.slice(0, 6), 16) || 0; return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; };
  const mix = (h, k) => { h = String(h || '#000000').replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); const n = parseInt(h.slice(0, 6), 16) || 0; const f = v => Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)))); return `rgb(${f(n >> 16 & 255)},${f(n >> 8 & 255)},${f(n & 255)})`; };
  const put = (el, html) => { el.insertAdjacentHTML('beforeend', html); return el.lastElementChild; };
  const GOLD = ['#6e4f0e', '#f5dc8a', '#a97c17', '#fff0b8', '#8a6514'];
  const goldGrad = (c, x0, y0, x1, y1, stops = GOLD) => { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach((s, k) => g.addColorStop(k / (stops.length - 1), s)); return g; };

  // ---------- sound: a small synth with a compressor – coins, fanfares, crowd ----------
  const Snd = (() => {
    let ac = null, out = null, nb = null, on = true; try { on = localStorage.getItem('ser_igsound') !== '0'; } catch { }
    const ctx = () => { if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); const comp = ac.createDynamicsCompressor(); out = ac.createGain(); out.gain.value = 0.9; comp.connect(out).connect(ac.destination); out = comp; } catch { ac = null; } } if (ac && ac.state === 'suspended') ac.resume(); return ac; };
    const tone = (f, d = 0.08, type = 'sine', v = 0.05, slide = 0, delay = 0) => { if (!on) return; const a = ctx(); if (!a) return; const t0 = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t0); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t0 + d);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d); o.connect(g).connect(out); o.start(t0); o.stop(t0 + d + 0.03); };
    const noise = (d = 0.4, v = 0.05, f = 1200, q = 0.8, delay = 0) => { if (!on) return; const a = ctx(); if (!a) return;
      if (!nb) { nb = a.createBuffer(1, a.sampleRate * 2, a.sampleRate); const ch = nb.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1; }
      const s = a.createBufferSource(), bp = a.createBiquadFilter(), g = a.createGain(), t0 = a.currentTime + delay; s.buffer = nb; bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q;
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + d * 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d); s.connect(bp).connect(g).connect(out); s.start(t0, Math.random()); s.stop(t0 + d + 0.05); };
    const S = {
      tick: () => tone(1900 + Math.random() * 300, 0.022, 'square', 0.016),
      peg: () => tone(1100 + Math.random() * 900, 0.06, 'sine', 0.028),
      // arcade pin "beep": a bright square blip with a little drop, pitched by how high the pin is on the board
      beep: (n = 4) => { const sc = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568], f = sc[Math.max(0, Math.min(sc.length - 1, n))]; tone(f, 0.07, 'square', 0.022, -f * 0.08); tone(f * 2, 0.04, 'sine', 0.012); },
      bumper: () => { tone(988, 0.06, 'square', 0.03); tone(1319, 0.1, 'square', 0.028, 0, 0.055); tone(660, 0.12, 'sine', 0.03, 400); },
      coin: (d = 0) => { tone(1975, 0.08, 'sine', 0.035, 0, d); tone(2637, 0.16, 'sine', 0.03, 0, d + 0.05); },
      win: () => { [523, 659, 784, 1046].forEach((f, i) => { tone(f, 0.24, 'triangle', 0.06, 0, i * 0.09); tone(f * 2, 0.12, 'sine', 0.015, 0, i * 0.09); }); for (let k = 0; k < 6; k++) S.coin(0.38 + k * 0.07); },
      big: () => { [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => { tone(f, 0.3, 'triangle', 0.06, 0, i * 0.11); tone(f / 2, 0.3, 'sawtooth', 0.014, 0, i * 0.11); }); for (let k = 0; k < 16; k++) S.coin(0.5 + k * 0.06); noise(1.8, 0.03, 3200, 0.5, 0.2); },
      lose: () => { tone(392, 0.16, 'triangle', 0.035); tone(311, 0.32, 'triangle', 0.035, -60, 0.14); },
      thud: () => { tone(90, 0.18, 'sine', 0.09, -40); noise(0.08, 0.03, 420, 1); },
      stop: () => { tone(150, 0.09, 'square', 0.03, -60); noise(0.05, 0.025, 2600, 1.5); },
      whoosh: () => noise(0.35, 0.05, 900, 0.6),
      scratch: () => noise(0.04, 0.012, 5200, 2),
      pop: () => tone(620, 0.09, 'sine', 0.05, 520),
      dab: () => { tone(230, 0.08, 'sine', 0.06, -120); noise(0.06, 0.02, 1800, 1); },
      crowd: big => { noise(big ? 2.4 : 1.2, big ? 0.07 : 0.035, 700, 0.4); noise(big ? 2.2 : 1, 0.03, 1900, 0.5, 0.05); },
      antic: (d = 1.2) => tone(280, d, 'sawtooth', 0.012, 520),
      clack: () => { tone(760 + Math.random() * 160, 0.035, 'triangle', 0.075); noise(0.03, 0.05, 2400, 1.2); },
      whirr: (d = 5) => { if (!on) return; const a = ctx(); if (!a) return; noise(0.01, 0.0001); const s = a.createBufferSource(), bp = a.createBiquadFilter(), gn = a.createGain(), t0 = a.currentTime; s.buffer = nb; s.loop = true; bp.type = 'bandpass'; bp.Q.value = 1.4;
        bp.frequency.setValueAtTime(500, t0); bp.frequency.exponentialRampToValueAtTime(1700, t0 + d * 0.25); bp.frequency.exponentialRampToValueAtTime(380, t0 + d);
        gn.gain.setValueAtTime(0.0001, t0); gn.gain.exponentialRampToValueAtTime(0.06, t0 + 0.25); gn.gain.setValueAtTime(0.06, t0 + d * 0.5); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + d); s.connect(bp).connect(gn).connect(out); s.start(t0, Math.random()); s.stop(t0 + d + 0.05); },
      lever: () => { tone(300, 0.12, 'square', 0.02, -150); noise(0.1, 0.02, 1500, 1); },
      get on() { return on; }, toggle() { on = !on; try { localStorage.setItem('ser_igsound', on ? '1' : '0'); } catch { } return on; } };
    return S;
  })();
  const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch { } };

  // ---------- a full-size canvas on top of an element, for particle effects ----------
  function fxCanvas(root, cls) { const cv = document.createElement('canvas'); cv.className = cls; root.appendChild(cv); const r = root.getBoundingClientRect(), d = DPR(); cv.width = r.width * d; cv.height = r.height * d; const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); return { cv, c, W: r.width, H: r.height, r }; }
  function drawCoin(c, x, y, r, ph) { const sx = Math.max(0.12, Math.abs(Math.cos(ph))); c.save(); c.translate(x, y); c.scale(sx, 1);
    c.fillStyle = '#8a6514'; c.beginPath(); c.arc(0, 1.5, r, 0, TAU); c.fill(); c.fillStyle = goldGrad(c, -r, -r, r, r); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(110,79,14,.8)'; c.lineWidth = 1; c.beginPath(); c.arc(0, 0, r * 0.72, 0, TAU); c.stroke();
    if (sx > 0.5) { c.fillStyle = 'rgba(110,79,14,.85)'; c.font = `900 ${r * 1.05}px Inter, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('£', 0, 1); } c.restore(); }
  // gold coins + the season's emojis exploding out and raining down
  function coins(root, t, n = 50, ox, oy) {
    const { cv, c, W, H } = fxCanvas(root, 'ig-burst'); const em = list(t.particles).filter(v => !isImg(v));
    const P = Array.from({ length: n }, (_, k) => { const fromTop = k % 3 === 0; return { x: fromTop ? rnd(0, W) : (ox ?? W / 2) + rnd(-20, 20), y: fromTop ? rnd(-H * 0.6, -10) : (oy ?? H * 0.45), vx: fromTop ? rnd(-1, 1) : rnd(-7, 7), vy: fromTop ? rnd(1, 4) : rnd(-13, -4), r: rnd(7, 12), ph: rnd(0, TAU), vp: rnd(0.15, 0.35), e: k % 4 === 3 && em.length ? pick(em) : null, s: rnd(16, 26), rot: rnd(0, TAU) }; });
    let f = 0; const L = 120; const step = () => { c.clearRect(0, 0, W, H); f++;
      for (const p of P) { p.vy += 0.3; p.vx *= 0.995; p.x += p.vx; p.y += p.vy; p.ph += p.vp; p.rot += 0.05; c.globalAlpha = Math.max(0, Math.min(1, (L - f) / 30));
        if (p.e) { c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.font = `${p.s}px serif`; c.textAlign = 'center'; c.fillText(p.e, 0, 0); c.restore(); } else drawCoin(c, p.x, p.y, p.r, p.ph); }
      if (f < L) requestAnimationFrame(step); else cv.remove(); }; requestAnimationFrame(step);
  }
  // a small sparkle burst at a point on screen (client coordinates)
  function sparkle(root, t, cx, cy, n = 16) { const { cv, c, W, H, r } = fxCanvas(root, 'ig-burst'); const x0 = cx - r.left, y0 = cy - r.top;
    const P = Array.from({ length: n }, () => ({ x: x0, y: y0, vx: rnd(-4, 4), vy: rnd(-6, -1), s: rnd(2, 4.5), c: pick([t.accent, '#fff', t.win, '#ffe9a3']) })); let f = 0;
    const step = () => { c.clearRect(0, 0, W, H); f++; for (const p of P) { p.vy += 0.22; p.x += p.vx; p.y += p.vy; c.globalAlpha = Math.max(0, 1 - f / 50); c.fillStyle = p.c; c.save(); c.translate(p.x, p.y); c.rotate(f / 8); c.fillRect(-p.s / 2, -p.s / 2, p.s, p.s); c.restore(); }
      if (f < 50) requestAnimationFrame(step); else cv.remove(); }; requestAnimationFrame(step); }
  // the big win / loss moment: light rays, gold card, counting cash, coin shower
  function celebrate(root, t, res, prizes) {
    return new Promise(done => {
      const w = res.win, P = w && ((prizes || []).find(p => p.i === w.i) || w), top = topPrize(prizes), big = !!(w && (prizes || []).length > 1 && top && w.i === top.i);
      const el = document.createElement('div'); el.className = 'igx-cel ' + (w ? (big ? 'is-big' : 'is-win') : 'is-lose');
      el.innerHTML = w ? `<div class="igx-rays"></div><div class="igx-card"><small>TICKET #${res.ticket}</small><em>${esc(res.label || (big ? 'BIG WIN' : 'WINNER'))}</em><div class="igx-ic">${iconHTML(w.icon)}</div>${P && P.cash ? `<strong class="igx-amt">£0</strong>` : ''}<b>${esc(winText(w))}</b>${P && P.cash ? `<i>${P.credit ? 'Added to your site credit' : 'Added to your cash balance'}</i>` : `<i>We'll be in touch to arrange your prize</i>`}</div>`
        : `<div class="igx-card l"><small>TICKET #${res.ticket}</small><b>${esc(t.lose || 'Not this time')}</b></div>`;
      root.appendChild(el); requestAnimationFrame(() => el.classList.add('on'));
      if (w) { (big ? Snd.big : Snd.win)(); coins(root, t, big ? 90 : 46); buzz(big ? [40, 60, 40, 60, 140] : [30, 40, 60]);
        const amt = el.querySelector('.igx-amt'); if (amt) { const tgt = P.cash, t0 = performance.now(), D = big ? 1500 : 900; const f = now => { const e = Math.min(1, (now - t0) / D), v = Math.round(tgt * (1 - Math.pow(1 - e, 3))); amt.textContent = gbp(v); if (e < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); } }
      else Snd.lose();
      let shut = false; const close = () => { if (shut) return; shut = true; el.classList.remove('on'); setTimeout(() => { el.remove(); done(res); }, 320); };
      el.addEventListener('click', close); setTimeout(close, w ? (big ? 3000 : 2200) : 1100);
    });
  }
  // the round-up after playing several at once
  function summary(root, t, R) {
    const W = R.filter(r => r.win); if (!W.length) return Promise.resolve();
    const m = new Map(); W.forEach(r => m.set(r.win.prize, { n: (m.get(r.win.prize) || { n: 0 }).n + 1, icon: r.win.icon }));
    return new Promise(done => { const el = document.createElement('div'); el.className = 'igx-cel is-win';
      el.innerHTML = `<div class="igx-rays"></div><div class="igx-card"><small>${R.length} PLAYS REVEALED</small><em>${W.length} INSTANT WIN${W.length > 1 ? 'S' : ''}</em><div class="igx-sum">${[...m].map(([p, v]) => `<span>${iconHTML(v.icon)} ${v.n} × ${esc(p)}</span>`).join('')}</div></div>`;
      root.appendChild(el); requestAnimationFrame(() => el.classList.add('on')); Snd.win(); coins(root, t, 60);
      let shut = false; const close = () => { if (shut) return; shut = true; el.classList.remove('on'); setTimeout(() => { el.remove(); done(); }, 320); }; el.addEventListener('click', close); setTimeout(close, 2600); });
  }

  // ---------- the cabinet: gold bezel with chasing bulbs + a seasonal ambient layer ----------
  function bulbs(host) {
    const ring = document.createElement('div'); ring.className = 'igx-bulbs'; host.appendChild(ring);
    const lay = () => { const W = host.offsetWidth, H = host.offsetHeight; if (!W || !H) return; const inset = 4.5, w = W - inset * 2, h = H - inset * 2, per = 2 * (w + h), n = Math.max(16, Math.round(per / 19));
      let html = ''; for (let k = 0; k < n; k++) { let s = k / n * per, x, y; if (s < w) { x = s; y = 0; } else if ((s -= w) < h) { x = w; y = s; } else if ((s -= h) < w) { x = w - s; y = h; } else { s -= w; x = 0; y = h - s; }
        html += `<i style="left:${(x + inset).toFixed(1)}px;top:${(y + inset).toFixed(1)}px;animation-delay:${-(k % 3) * 0.3}s" class="b${k % 3}"></i>`; } ring.innerHTML = html; };
    lay(); const ro = new ResizeObserver(lay); ro.observe(host); return () => ro.disconnect();
  }
  function ambient(root, t) {
    const dk = decoOf(t), cv = document.createElement('canvas'); cv.className = 'igx-amb'; root.prepend(cv); const c = cv.getContext('2d'); let W = 0, H = 0, raf = 0, alive = true;
    const fit = () => { const d = DPR(); W = root.clientWidth; H = root.clientHeight; cv.width = W * d; cv.height = H * d; c.setTransform(d, 0, 0, d, 0, 0); };
    const cols = { classic: [t.accent, '#fff'], xmas: ['#fff'], spooky: ['#1a0d24'], party: [t.c1, t.c2, t.accent, '#fff'] }[dk];
    const N = { classic: 16, xmas: 44, spooky: 6, party: 22 }[dk];
    const mk = init => ({ x: rnd(0, W || 380), y: init ? rnd(0, H || 500) : -12, r: rnd(1, 3.2), vy: dk === 'spooky' ? rnd(-0.2, 0.2) : rnd(0.25, 0.9), vx: dk === 'spooky' ? rnd(0.5, 1.2) * (Math.random() < 0.5 ? -1 : 1) : rnd(-0.3, 0.3), ph: rnd(0, TAU), col: pick(cols), life: rnd(60, 160), age: 0 });
    fit(); const P = Array.from({ length: N }, () => mk(true));
    const vis = onScreen(root); let lastF = 0;
    const step = now => { if (!alive) return; raf = requestAnimationFrame(step); if (document.hidden || !vis.v || now - lastF < 32) return; lastF = now; c.clearRect(0, 0, W, H);
      for (const p of P) { p.ph += 0.05; p.age++;
        if (dk === 'classic') { // twinkling glints
          const a = Math.sin(p.age / p.life * Math.PI); if (p.age > p.life) Object.assign(p, mk(true), { age: 0 }); const s = p.r * 2.4 * a; c.globalAlpha = 0.7 * a; c.fillStyle = p.col;
          c.beginPath(); c.moveTo(p.x, p.y - s * 2); c.lineTo(p.x + s * 0.4, p.y - s * 0.4); c.lineTo(p.x + s * 2, p.y); c.lineTo(p.x + s * 0.4, p.y + s * 0.4); c.lineTo(p.x, p.y + s * 2); c.lineTo(p.x - s * 0.4, p.y + s * 0.4); c.lineTo(p.x - s * 2, p.y); c.lineTo(p.x - s * 0.4, p.y - s * 0.4); c.fill(); continue; }
        p.x += p.vx + (dk === 'xmas' ? Math.sin(p.ph) * 0.35 : 0); p.y += p.vy + (dk === 'spooky' ? Math.sin(p.ph * 1.6) * 0.8 : 0);
        if (p.y > H + 12 || p.x < -30 || p.x > W + 30) Object.assign(p, mk(false), dk === 'spooky' ? { x: p.vx > 0 ? -20 : W + 20, y: rnd(10, H * 0.6) } : {});
        if (dk === 'xmas') { c.globalAlpha = 0.55 + p.r / 8; c.fillStyle = '#fff'; c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.fill(); }
        else if (dk === 'spooky') { const f = Math.sin(p.ph * 4) * 0.6; c.globalAlpha = 0.7; c.fillStyle = '#05020a'; c.save(); c.translate(p.x, p.y); c.scale(p.vx > 0 ? 1 : -1, 1); const s = 5 + p.r * 2;
          c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-s, -s * f - 2, -s * 1.8, s * 0.2); c.quadraticCurveTo(-s, 0, -s * 0.5, s * 0.3); c.lineTo(0, s * 0.1); c.lineTo(s * 0.5, s * 0.3); c.quadraticCurveTo(s, 0, s * 1.8, s * 0.2); c.quadraticCurveTo(s, -s * f - 2, 0, 0); c.fill(); c.restore(); }
        else { c.globalAlpha = 0.75; c.fillStyle = p.col; c.save(); c.translate(p.x, p.y); c.rotate(p.ph); c.scale(1, Math.cos(p.ph * 1.7)); c.fillRect(-p.r * 1.4, -p.r * 0.7, p.r * 2.8, p.r * 1.4); c.restore(); } }
      c.globalAlpha = 1; };
    raf = requestAnimationFrame(step); const ro = new ResizeObserver(fit); ro.observe(root);
    return () => { alive = false; cancelAnimationFrame(raf); ro.disconnect(); vis.stop(); cv.remove(); };
  }
  const canvasIn = (host, h) => { const cv = document.createElement('canvas'); host.appendChild(cv); const fit = () => { const w = host.clientWidth, d = DPR(); cv.width = w * d; cv.height = h(w) * d; cv.style.width = w + 'px'; cv.style.height = h(w) + 'px'; cv.getContext('2d').setTransform(d, 0, 0, d, 0, 0); return w; }; return { cv, fit }; };

  // =====================================================================================
  // PLINKO – drop one or drop them all. Christmas turns the board into a tree with baubles and presents.
  function Plinko(host, o) {
    const t = o.theme, dk = decoOf(t), root = o.root, ROWS = 10, BINS = ROWS + 1; host.classList.add('ig-plinko');
    const { cv, fit } = canvasIn(host, w => Math.round(w * 1.26)); const c = cv.getContext('2d');
    const pr = (o.prizes || []).slice().sort((a, z) => valOf(z) - valOf(a) || a.count - z.count);
    // bottom zones alternate win / lose: W L W L W W W L W L W – the best prizes sit on the hard-to-reach edges, the smallest in the middle
    const bins = Array.from({ length: BINS }, () => null); const WINZ = [0, 10, 2, 8, 4, 6, 5]; if (pr.length) WINZ.forEach((z, k) => { bins[z] = pr[k % pr.length]; });
    let W = fit(), H = cv.clientHeight, balls = [], flash = {}, hits = {}, floats = [], raf = 0, stat = null;
    const geo = () => { const pad = W * 0.05, top = W * (dk === 'xmas' ? 0.17 : 0.11), gap = (W - pad * 2) / BINS, rowH = (H - top - W * 0.2) / ROWS; return { pad, top, gap, rowH }; };
    const peg = (r, k) => { const g = geo(); return { x: W / 2 + (k - (r + 2) / 2) * g.gap, y: g.top + r * g.rowH }; };
    const binX = k => { const g = geo(); return g.pad + g.gap * (k + 0.5); };
    const BY = () => H - W * 0.165, BH = () => W * 0.15;
    const BAUBLE = ['#e3262f', '#ffd84d', '#e8eeff', '#2f7bff'], CANDY = ['#ff4fa3', '#3ddbd9', '#ffd84d', '#9b6bff'];
    // everything that never moves is painted once
    function paintStatic() {
      stat = document.createElement('canvas'); const d = DPR(); stat.width = W * d; stat.height = H * d; const s = stat.getContext('2d'); s.setTransform(d, 0, 0, d, 0, 0); const g = geo();
      if (dk === 'xmas') {
        const sky = s.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#061a2e'); sky.addColorStop(1, '#03100c'); s.fillStyle = sky; s.fillRect(0, 0, W, H);
        const apexY = g.top - g.rowH * 1.5, baseY = g.top + (ROWS - 1) * g.rowH + g.rowH * 0.7, HT = baseY - apexY, HW = (ROWS + 3) / 2 * g.gap;
        // trunk
        const tw = g.gap * 1.3; const tg = s.createLinearGradient(W / 2 - tw / 2, 0, W / 2 + tw / 2, 0); tg.addColorStop(0, '#2a170a'); tg.addColorStop(0.5, '#6b4220'); tg.addColorStop(1, '#2a170a'); s.fillStyle = tg; s.fillRect(W / 2 - tw / 2, baseY - 4, tw, BY() - baseY + 4);
        // three tiers of branches
        [[0, 0.42, 0.5], [0.2, 0.72, 0.8], [0.45, 1, 1.07]].forEach(([a, b, wk]) => { const y0 = apexY + HT * a, y1 = apexY + HT * b, hw = HW * wk;
          const gr = s.createLinearGradient(W / 2 - hw, 0, W / 2 + hw, 0); gr.addColorStop(0, '#0a3d22'); gr.addColorStop(0.45, '#1c8a4a'); gr.addColorStop(0.55, '#23a057'); gr.addColorStop(1, '#0a3d22');
          s.fillStyle = gr; s.beginPath(); s.moveTo(W / 2, y0 - (a ? g.rowH * 0.4 : 0)); s.lineTo(W / 2 + hw, y1);
          const sc = 7; for (let i = sc; i >= 0; i--) { const x = W / 2 - hw + (2 * hw) * i / sc; s.quadraticCurveTo(x + hw / sc, y1 + g.rowH * 0.35, x, y1); } s.closePath(); s.fill();
          s.strokeStyle = 'rgba(255,255,255,.08)'; s.lineWidth = 1; s.stroke(); });
        // tinsel garlands
        [2.5, 5.5, 8.5].forEach(rr => { const y = g.top + rr * g.rowH, hw = (rr + 3.4) / 2 * g.gap; s.strokeStyle = 'rgba(255,216,77,.75)'; s.lineWidth = 2; s.setLineDash([2, 4]); s.beginPath(); s.moveTo(W / 2 - hw, y - g.rowH * 0.25); s.quadraticCurveTo(W / 2, y + g.rowH * 0.9, W / 2 + hw, y - g.rowH * 0.25); s.stroke(); s.setLineDash([]); });
        // snow on the ground
        s.fillStyle = 'rgba(235,242,255,.9)'; s.beginPath(); s.moveTo(0, BY() - 2); for (let x = 0; x <= W; x += W / 10) s.quadraticCurveTo(x + W / 20, BY() - 9, x + W / 10, BY() - 2); s.lineTo(W, BY() + 4); s.lineTo(0, BY() + 4); s.fill();
      } else if (dk === 'spooky') {
        const sky = s.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#1b0b2e'); sky.addColorStop(1, '#07030c'); s.fillStyle = sky; s.fillRect(0, 0, W, H);
        const mx = W * 0.8, my = W * 0.16, mr = W * 0.1; const mg = s.createRadialGradient(mx, my, mr * 0.5, mx, my, mr * 3); mg.addColorStop(0, 'rgba(255,214,140,.35)'); mg.addColorStop(1, 'rgba(255,214,140,0)'); s.fillStyle = mg; s.fillRect(0, 0, W, H);
        s.fillStyle = '#ffe2a8'; s.beginPath(); s.arc(mx, my, mr, 0, TAU); s.fill(); s.fillStyle = 'rgba(180,140,80,.35)'; [[-0.3, -0.2, 0.22], [0.25, 0.15, 0.16], [-0.1, 0.4, 0.12]].forEach(([a, b, r]) => { s.beginPath(); s.arc(mx + a * mr, my + b * mr, r * mr, 0, TAU); s.fill(); });
        s.strokeStyle = 'rgba(255,255,255,.18)'; s.lineWidth = 0.8; for (let k = 0; k < 6; k++) { const a = k / 6 * (Math.PI / 2); s.beginPath(); s.moveTo(0, 0); s.lineTo(Math.cos(a) * W * 0.25, Math.sin(a) * W * 0.25); s.stroke(); } for (let r = 1; r < 5; r++) { s.beginPath(); for (let k = 0; k <= 6; k++) { const a = k / 6 * (Math.PI / 2), rr = r * W * 0.055; k ? s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } s.stroke(); }
        s.fillStyle = '#05020a'; s.beginPath(); s.moveTo(0, BY()); for (let x = 0; x <= W; x += W / 6) s.quadraticCurveTo(x + W / 12, BY() - rnd(6, 18), x + W / 6, BY()); s.lineTo(W, BY() + 4); s.lineTo(0, BY() + 4); s.fill();
      } else {
        const bg = s.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, dk === 'party' ? mix(t.bg, 0.06) : '#0b1438'); bg.addColorStop(1, dk === 'party' ? mix(t.bg, -0.3) : '#050918'); s.fillStyle = bg; s.fillRect(0, 0, W, H);
        const gl = s.createRadialGradient(W / 2, g.top, 4, W / 2, g.top, W * 0.7); gl.addColorStop(0, hexA(t.c1, 0.32)); gl.addColorStop(1, hexA(t.c1, 0)); s.fillStyle = gl; s.fillRect(0, 0, W, H);
        const gl2 = s.createRadialGradient(W / 2, H, 4, W / 2, H, W * 0.7); gl2.addColorStop(0, hexA(t.c2, 0.3)); gl2.addColorStop(1, hexA(t.c2, 0)); s.fillStyle = gl2; s.fillRect(0, 0, W, H);
        s.strokeStyle = 'rgba(255,255,255,.035)'; s.lineWidth = 1; for (let x = -H; x < W; x += 22) { s.beginPath(); s.moveTo(x, 0); s.lineTo(x + H, H); s.stroke(); s.beginPath(); s.moveTo(x + H, 0); s.lineTo(x, H); s.stroke(); }
        if (dk === 'party') { s.strokeStyle = 'rgba(255,255,255,.5)'; s.lineWidth = 1; s.beginPath(); s.moveTo(0, 8); s.quadraticCurveTo(W / 2, 34, W, 8); s.stroke(); const fl = [t.c1, t.c2, t.accent, '#9b6bff']; for (let k = 0; k < 13; k++) { const x = (k + 0.5) / 13 * W, y = 8 + 26 * (1 - Math.pow(2 * x / W - 1, 2)) ; s.fillStyle = fl[k % 4]; s.beginPath(); s.moveTo(x - 9, y); s.lineTo(x + 9, y); s.lineTo(x, y + 15); s.fill(); } }
        // gold side rails
        [[2, 5], [W - 7, W - 2]].forEach(([a, b]) => { s.fillStyle = goldGrad(s, a, 0, b, 0); s.fillRect(a, 0, b - a, BY()); });
      }
      // bin dividers / trays
      const by = BY(), bh = BH();
      for (let k = 0; k < BINS; k++) { const x = g.pad + g.gap * k, b = bins[k], w = g.gap - 3, cx = x + g.gap / 2;
        if (dk === 'xmas') { // presents
          const wrap = b ? ['#e3262f', '#2f7bff', '#9b2bd8', '#e3262f'][pr.indexOf(b) % 4] : '#145a34'; s.fillStyle = wrap; s.beginPath(); s.roundRect(x + 1.5, by + 6, w, bh - 6, 3); s.fill();
          s.fillStyle = 'rgba(255,255,255,.12)'; s.fillRect(x + 1.5, by + 6, w, 4); s.fillStyle = b ? '#ffd84d' : 'rgba(255,216,77,.35)'; s.fillRect(cx - 1.5, by + 6, 3, bh - 6); s.fillRect(x + 1.5, by + 6 + (bh - 6) * 0.42, w, 3);
          s.beginPath(); s.ellipse(cx - 4, by + 5, 4, 2.6, -0.5, 0, TAU); s.ellipse(cx + 4, by + 5, 4, 2.6, 0.5, 0, TAU); s.fill(); }
        else if (dk === 'spooky') { s.fillStyle = b ? '#1d0f2c' : '#120a1a'; s.beginPath(); s.moveTo(x + 2, by + 8); s.lineTo(x + 2 + w, by + 8); s.quadraticCurveTo(x + 2 + w, by + bh, cx, by + bh); s.quadraticCurveTo(x + 2, by + bh, x + 2, by + 8); s.fill(); s.fillStyle = b ? '#9bff4d' : 'rgba(155,255,77,.15)'; s.fillRect(x + 1, by + 6, w + 2, 3); }
        else { const gr = s.createLinearGradient(0, by, 0, by + bh); if (b) { gr.addColorStop(0, '#b9ffd2'); gr.addColorStop(0.5, '#22d36b'); gr.addColorStop(1, '#0a7a3b'); } else { gr.addColorStop(0, '#ff6a7e'); gr.addColorStop(0.5, '#d4152f'); gr.addColorStop(1, '#6a0718'); }
          s.fillStyle = gr; s.beginPath(); s.roundRect(x + 1.5, by, w, bh, 7); s.fill(); s.strokeStyle = b ? 'rgba(220,255,235,.8)' : 'rgba(255,170,180,.6)'; s.lineWidth = 1; s.stroke();
          if (dk === 'party' && b) { s.save(); s.beginPath(); s.roundRect(x + 1.5, by, w, bh, 7); s.clip(); s.fillStyle = 'rgba(255,79,163,.25)'; for (let i = -bh; i < w; i += 8) { s.beginPath(); s.moveTo(x + i, by + bh); s.lineTo(x + i + bh, by); s.lineTo(x + i + bh + 4, by); s.lineTo(x + i + 4, by + bh); s.fill(); } s.restore(); } }
        s.textAlign = 'center'; s.textBaseline = 'middle'; const lc = dk === 'classic' || dk === 'party' ? (b ? '#032b14' : '#fff') : (b ? '#fff' : 'rgba(255,255,255,.35)');
        if (b) { const ic = b.icon && !isImg(b.icon) ? b.icon : ''; s.fillStyle = lc; if (ic && g.gap > 22) { s.font = `${Math.min(15, g.gap * 0.5)}px serif`; s.fillText(ic, cx, by + bh * 0.42); s.font = `900 ${Math.min(10, g.gap * 0.32)}px Inter, sans-serif`; s.fillText(short(b), cx, by + bh * 0.78); }
          else { s.font = `900 ${Math.min(12, g.gap * 0.36)}px Inter, sans-serif`; s.fillText(short(b), cx, by + bh * 0.55); } }
        else { s.fillStyle = lc; s.font = `800 ${Math.min(11, g.gap * 0.36)}px Inter`; s.fillText('✕', cx, by + bh * 0.58); } }
    }
    function star(x, y, r, now) { c.save(); c.translate(x, y); c.rotate(Math.sin(now / 900) * 0.08); c.shadowColor = '#ffd84d'; c.shadowBlur = 18 + Math.sin(now / 300) * 8;
      c.fillStyle = goldGrad(c, -r, -r, r, r); c.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.45 : r; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.closePath(); c.fill(); c.restore(); }
    function draw(now) {
      c.clearRect(0, 0, W, H); if (!stat) paintStatic(); c.drawImage(stat, 0, 0, W, H); const g = geo();
      if (dk === 'xmas') star(W / 2, g.top - g.rowH * 1.55, g.gap * 0.85, now);
      for (let r = 0; r < ROWS; r++) for (let k = 0; k < r + 3; k++) { const p = peg(r, k), h = hits[r + '-' + k], f = h && now - h < 260 ? 1 - (now - h) / 260 : 0;
        const col = dk === 'xmas' ? BAUBLE[(r + k) % 4] : dk === 'spooky' ? ((r + k) % 2 ? '#ff7a00' : '#a54dff') : dk === 'party' ? CANDY[(r + k) % 4] : '#cfd7ea', rr = dk === 'xmas' ? 5.4 : 4.6;
        stamp(c, orb(col, rr, dk === 'spooky' || dk === 'party' ? 7 : 0, dk === 'xmas'), p.x, p.y);
        if (f) { c.globalAlpha = f; stamp(c, orb(dk === 'classic' ? t.accent : col, rr, 14, dk === 'xmas'), p.x, p.y, 1 + f * 0.3); c.globalAlpha = 1; } }
      const by = BY(), bh = BH();
      for (const k in flash) { const f = now - flash[k] < 700 ? 1 - (now - flash[k]) / 700 : 0; if (!f) continue; const x = g.pad + g.gap * k; c.fillStyle = bins[k] ? hexA('#fff2bd', 0.65 * f) : `rgba(255,255,255,${0.2 * f})`; c.beginPath(); c.roundRect(x + 1.5, by - 2, g.gap - 3, bh + 2, 7); c.fill();
        if (bins[k]) { c.save(); c.globalAlpha = f * 0.8; const lg = c.createLinearGradient(0, by, 0, by - H * 0.35); lg.addColorStop(0, hexA(t.accent, 0.55)); lg.addColorStop(1, hexA(t.accent, 0)); c.fillStyle = lg; c.fillRect(x + 2, by - H * 0.35, g.gap - 4, H * 0.35); c.restore(); } }
      for (const fl of floats) { const e = (now - fl.t0) / 1100; if (e > 1) continue; c.globalAlpha = 1 - e; c.fillStyle = '#fff'; c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 3; c.font = '900 15px Inter, sans-serif'; c.textAlign = 'center'; c.strokeText(fl.txt, fl.x, fl.y - e * 50); c.fillStyle = t.accent; c.fillText(fl.txt, fl.x, fl.y - e * 50); c.globalAlpha = 1; }
      floats = floats.filter(f => now - f.t0 < 1100);
      for (const bl of balls) { const R = 7.2;
        bl.trail.forEach((p, k) => { c.globalAlpha = (k + 1) / bl.trail.length * 0.25; c.fillStyle = dk === 'xmas' ? '#fff' : t.accent; c.beginPath(); c.arc(p.x, p.y, R * (0.5 + k / bl.trail.length * 0.4), 0, TAU); c.fill(); }); c.globalAlpha = 1;
        const bc = dk === 'xmas' ? '#dbe9ff' : dk === 'spooky' ? '#9bff4d' : t.accent; c.save(); c.translate(bl.x, bl.y); c.scale(bl.sq, 1 / bl.sq); stamp(c, orb(bc, R, 12), 0, 0); c.restore(); }
    }
    function loop(now) { let busy = false;
      for (const bl of balls) { if (bl.done) continue; busy = true; const e = Math.min(1, (now - bl.t0) / bl.seg), a = bl.pts[bl.step], b = bl.pts[bl.step + 1];
        bl.x = a.x + (b.x - a.x) * e; bl.y = a.y + (b.y - a.y) * (e * e) - Math.sin(Math.PI * e) * (bl.step === 0 ? 0 : bl.hop); bl.sq = 1 + Math.max(0, 0.18 - e * 0.6);
        bl.trail.push({ x: bl.x, y: bl.y }); if (bl.trail.length > 6) bl.trail.shift();
        if (e >= 1) { bl.step++; bl.t0 = now; const r = bl.step - 1; if (r < ROWS && bl.cols[r] != null) hits[r + '-' + (bl.cols[r] + 1)] = now;
          if (bl.step < bl.pts.length - 1 && !bl.fast) Snd.peg(); else if (bl.step < bl.pts.length - 1 && Math.random() < 0.12) Snd.peg();
          if (bl.step >= bl.pts.length - 1) { bl.done = true; bl.end = now; flash[bl.bin] = now; if (bins[bl.bin]) { floats.push({ txt: bins[bl.bin].cash ? '+' + gbp(bins[bl.bin].cash) : (bins[bl.bin].icon && !isImg(bins[bl.bin].icon) ? bins[bl.bin].icon : '★'), x: binX(bl.bin), y: BY() - 8, t0: now }); } bl.cb(); } } }
      balls = balls.filter(b => !b.done || now - b.end < 250); draw(now); if (busy || balls.length || floats.length || Object.values(flash).some(f => now - f < 700)) raf = requestAnimationFrame(loop); else { raf = 0; draw(now); } }
    const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
    function drop(res, fast, segMs) { return new Promise(done => {
      const want = res.win ? bins.map((b, k) => b && b.i === res.win.i ? k : -1).filter(k => k >= 0) : bins.map((b, k) => b ? -1 : k).filter(k => k >= 0);
      const bin = want.length ? pick(want) : res.win ? pick(bins.map((b, k) => b ? k : -1).filter(k => k >= 0)) : Math.floor(BINS / 2);
      // a path through the pegs with exactly `bin` right-hand bounces lands in that bin
      const steps = shuffle(Array.from({ length: ROWS }, (_, i) => i < bin ? 1 : 0)); const g = geo();
      let col = 0; const cols = [], pts = [{ x: W / 2 + rnd(-3, 3), y: dk === 'xmas' ? g.top - g.rowH * 1.2 : g.top - 30 }];
      for (let r = 0; r < ROWS; r++) { cols.push(col); pts.push({ x: W / 2 + (col - r / 2) * g.gap + rnd(-1.2, 1.2), y: g.top + r * g.rowH - 9.5 }); col += steps[r]; }
      pts.push({ x: binX(Math.max(0, Math.min(BINS - 1, bin))) + rnd(-2, 2), y: BY() + BH() * 0.35 });
      balls.push({ pts, cols, step: 0, t0: performance.now(), seg: segMs ? segMs + rnd(-8, 8) : fast ? 70 : rnd(150, 175), hop: segMs ? rnd(7, 11) : fast ? 6 : rnd(9, 13), x: pts[0].x, y: pts[0].y, sq: 1, trail: [], bin, fast, cb: () => done(res) }); kick(); }); }
    draw(performance.now()); const ro = new ResizeObserver(() => { const w = host.clientWidth; if (Math.abs(w - W) < 1) return; W = fit(); H = cv.clientHeight; stat = null; draw(performance.now()); }); ro.observe(host);
    const vis = onScreen(cv), idle = setInterval(() => { if (!raf && dk === 'xmas' && vis.v && !document.hidden) draw(performance.now()); }, 120);
    return { mode: 'drop', labels: { one: '⬇ Drop 1', all: '⬇⬇ Drop all' },
      async play(R) { if (R.length === 1) { const r = await drop(R[0], false); await sleep(250); await celebrate(root, t, r, o.prizes); return; }
        const show = R.slice(0, 120); for (let i = 0; i < show.length; i += 10) await Promise.all(show.slice(i, i + 10).map(r => drop(r, true, 175).then(x => { if (x.win) { Snd.coin(); buzz(15); } }))); await sleep(300); await summary(root, t, R); },
      destroy() { ro.disconnect(); clearInterval(idle); vis.stop(); cancelAnimationFrame(raf); } };
  }

  // =====================================================================================
  // SPIN THE WHEEL – gold rim, blue & red bulb ring, logo hub, ticking flapper
  function Wheel(host, o) {
    const t = o.theme, dk = decoOf(t), root = o.root; host.classList.add('ig-wheel');
    const pr = (o.prizes || []).slice(0, 5), N = Math.max(10, pr.length * 2 + 6);
    const seg = Array.from({ length: N }, () => null), slots = pr.length <= 3 ? pr.concat(pr) : pr.slice(); slots.forEach((p, j) => { seg[Math.round(j * N / slots.length) % N] = p; });
    put(host, `<div class="igw-wrap"><canvas class="igw-rim"></canvas><canvas class="igw-face"></canvas><canvas class="igw-top"></canvas><div class="igw-ptr"><svg viewBox="0 0 44 62"><defs><linearGradient id="igwg" x1="0" x2="1"><stop offset="0" stop-color="#8a6514"/><stop offset=".45" stop-color="#fff0b8"/><stop offset=".6" stop-color="#e8bb45"/><stop offset="1" stop-color="#6e4f0e"/></linearGradient></defs><path d="M22 60 L4 21 A18 18 0 1 1 40 21 Z" fill="rgba(0,0,0,.45)"/><path d="M22 58 L4 18 A18 18 0 1 1 40 18 Z" fill="url(#igwg)" stroke="#5a3f08" stroke-width="2"/><circle cx="22" cy="18" r="7" fill="${esc(t.c2)}" stroke="#fff3c4" stroke-width="2"/></svg></div><div class="igw-hub"><img src="${esc(o.logo || 'logo-sm.jpg')}" alt=""></div></div>`);
    const wrap = host.querySelector('.igw-wrap'), cv = host.querySelector('.igw-rim'), c = cv.getContext('2d'), fcv = host.querySelector('.igw-face'), fc = fcv.getContext('2d'), tcv = host.querySelector('.igw-top'), tc = tcv.getContext('2d'), ptr = host.querySelector('.igw-ptr');
    let ang = 0, S = 0, icons = {}, face = null, rim = null, hl = -1, hlT = 0, flashAll = 0, raf = 0;
    const BULB = dk === 'xmas' ? ['#ff3b3b', '#3bff7a', '#ffd84d'] : dk === 'spooky' ? ['#ff9f1a', '#b06bff'] : dk === 'party' ? [t.c1, t.c2, t.accent] : ['#fff6cf', t.accent];
    Promise.all(pr.filter(p => isImg(p.icon)).map(p => loadImg(p.icon).then(im => { icons[p.icon] = im; }))).then(() => { face = null; draw(); });
    function size() { S = Math.min(host.clientWidth - 20, 430); const d = DPR(); for (const [x, g] of [[cv, c], [fcv, fc], [tcv, tc]]) { x.width = x.height = S * d; x.style.width = x.style.height = S + 'px'; g.setTransform(d, 0, 0, d, 0, 0); } wrap.style.width = wrap.style.height = S + 'px'; face = rim = null; lastKey = ''; }
    const off = () => { const x = document.createElement('canvas'), d = DPR(); x.width = x.height = S * d; const g = x.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); return [x, g]; };
    const RF = () => S / 2 - S * 0.085;
    function paintFace() { const [x, g] = off(); face = x; const R = S / 2, rf = RF(), a0 = -Math.PI / 2; g.translate(R, R);
      for (let k = 0; k < N; k++) { const s0 = a0 + k / N * TAU - Math.PI / N, s1 = s0 + TAU / N, p = seg[k], col = p ? t.accent : (k % 2 ? t.c1 : t.c2);
        const gr = g.createRadialGradient(0, 0, rf * 0.15, 0, 0, rf); gr.addColorStop(0, mix(col, -0.75)); gr.addColorStop(0.55, mix(col, -0.25)); gr.addColorStop(0.92, col); gr.addColorStop(1, mix(col, 0.25));
        g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, rf, s0, s1); g.closePath(); g.fill();
        g.save(); g.rotate(a0 + k / N * TAU); g.translate(rf * 0.66, 0); g.rotate(Math.PI / 2); g.textAlign = 'center'; g.textBaseline = 'middle';
        if (p) { if (isImg(p.icon) && icons[p.icon]) g.drawImage(icons[p.icon], -14, -28, 28, 28); else { g.font = `${Math.max(18, S / 17)}px serif`; g.fillText(p.icon || '⭐', 0, -12); }
          g.fillStyle = '#2a1a00'; g.font = `900 ${Math.max(10, S / 30)}px Inter, sans-serif`; g.fillText(short(p), 0, S / 40); }
        else { g.fillStyle = 'rgba(255,255,255,.8)'; g.font = `900 ${Math.max(7.5, S / 48)}px Inter, sans-serif`; g.fillText('TRY', 0, -5); g.fillText('AGAIN', 0, 6); }
        g.restore(); }
      for (let k = 0; k < N; k++) { const a = a0 + k / N * TAU - Math.PI / N; g.strokeStyle = goldGrad(g, 0, 0, Math.cos(a) * rf, Math.sin(a) * rf); g.lineWidth = 2.2; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * rf, Math.sin(a) * rf); g.stroke();
        const px = Math.cos(a) * (rf - 6), py = Math.sin(a) * (rf - 6); const pg = g.createRadialGradient(px - 1, py - 1, 0.3, px, py, 3.6); pg.addColorStop(0, '#fff'); pg.addColorStop(1, '#a97c17'); g.fillStyle = pg; g.beginPath(); g.arc(px, py, 3.4, 0, TAU); g.fill(); } }
    function paintRim() { const [x, g] = off(); rim = x; const R = S / 2, rf = RF(); g.translate(R, R);
      g.fillStyle = goldGrad(g, -R, -R, R, R); g.beginPath(); g.arc(0, 0, R - 1, 0, TAU); g.fill();
      const ring = g.createLinearGradient(-R, 0, R, 0); ring.addColorStop(0, mix(t.c1, -0.2)); ring.addColorStop(0.5, mix(t.c1, -0.55)); ring.addColorStop(0.5, mix(t.c2, -0.55)); ring.addColorStop(1, mix(t.c2, -0.2)); g.fillStyle = ring; g.beginPath(); g.arc(0, 0, R - 5, 0, TAU); g.fill();
      const sh = g.createRadialGradient(0, 0, rf, 0, 0, R - 5); sh.addColorStop(0, 'rgba(0,0,0,.55)'); sh.addColorStop(0.5, 'rgba(255,255,255,.08)'); sh.addColorStop(1, 'rgba(0,0,0,.4)'); g.fillStyle = sh; g.beginPath(); g.arc(0, 0, R - 5, 0, TAU); g.fill();
      g.fillStyle = goldGrad(g, R, -R, -R, R); g.beginPath(); g.arc(0, 0, rf + 3.5, 0, TAU); g.fill(); }
    // the wheel face is drawn once and spun with a CSS transform (the phone's graphics chip does the work);
    // only the bulbs (a few times a second) and the win highlight are ever redrawn
    let faceDrawn = false, topKey = '';
    function draw(now = performance.now(), bulbsToo = true) {
      if (!face) { paintFace(); faceDrawn = false; } if (!rim) paintRim(); const R = S / 2, rf = RF();
      if (!faceDrawn) { fc.clearRect(0, 0, S, S); fc.drawImage(face, 0, 0, S, S); faceDrawn = true; }
      fcv.style.transform = `rotate(${ang}rad)`;
      if (bulbsToo) { c.clearRect(0, 0, S, S); c.drawImage(rim, 0, 0, S, S);
        const NB = 24, ph = Math.floor(now / 140); for (let k = 0; k < NB; k++) { const a = k / NB * TAU, x = R + Math.cos(a) * (R - S * 0.042), y = R + Math.sin(a) * (R - S * 0.042), lit = flashAll > now ? (Math.floor(now / 110) % 2 === 0) : ((k + ph) % 3 === 0);
          const col = BULB[k % BULB.length]; stamp(c, lit ? orb(col, S * 0.016, 10) : orb(mix(col, -0.45), S * 0.016, 0), x, y); } }
      const hk = hl >= 0 && hlT > now ? 'h' + Math.round(now / 40) : 'x' + S; if (hk === topKey) return; topKey = hk;
      tc.clearRect(0, 0, S, S);
      if (hl >= 0 && hlT > now) { const a0 = -Math.PI / 2 + hl / N * TAU - Math.PI / N + ang, f = 0.35 + 0.35 * Math.sin(now / 90); tc.fillStyle = `rgba(255,255,255,${f})`; tc.beginPath(); tc.moveTo(R, R); tc.arc(R, R, rf, a0, a0 + TAU / N); tc.closePath(); tc.fill(); }
      const gl = tc.createLinearGradient(0, 0, 0, S); gl.addColorStop(0, 'rgba(255,255,255,.22)'); gl.addColorStop(0.45, 'rgba(255,255,255,0)'); tc.fillStyle = gl; tc.beginPath(); tc.arc(R, R, rf, Math.PI, 0); tc.fill();
    }
    let spinning = false, lastKey = ''; const vis = onScreen(wrap);
    const anim = () => { raf = requestAnimationFrame(anim); if (document.hidden || (!vis.v && !spinning)) return; const n = performance.now(), key = Math.floor(n / (flashAll > n ? 110 : 140)) + '|' + (flashAll > n);
      if (key !== lastKey) { lastKey = key; draw(n, true); } else if (spinning || hlT > n) draw(n, false); }; size(); raf = requestAnimationFrame(anim);
    const ro = new ResizeObserver(() => { size(); }); ro.observe(host);
    let lastTk = 0; const tick = now => { Snd.clack(); if (now - lastTk > 45) { lastTk = now; ptr.classList.remove('tick'); void ptr.offsetWidth; ptr.classList.add('tick'); } };
    async function spin(res, dur) {
      const want = res.win ? seg.map((p, k) => p && p.i === res.win.i ? k : -1).filter(k => k >= 0) : seg.map((p, k) => p ? -1 : k).filter(k => k >= 0);
      const k = want.length ? pick(want) : 0, sw = TAU / N, target = -(k / N) * TAU + rnd(-0.3, 0.18) * sw, from = ang, turns = TAU * (dur > 2000 ? 7 : 3);
      const to = from + turns + (((target - from) % TAU) + TAU) % TAU, over = sw * 0.3, t0 = performance.now(), split = dur * 0.86; let lastSeg = null; Snd.whoosh(); if (dur > 2000) Snd.whirr(dur / 1000 * 0.9); spinning = true;
      await new Promise(done => { const f = now => { const el = now - t0;
        if (el < split) { const e = el / split; ang = from + (to + over - from) * (1 - Math.pow(1 - e, 3.4)); } else { const e = Math.min(1, (el - split) / (dur - split)); ang = to + over - over * (e * e * (3 - 2 * e)); }
        const sIdx = Math.floor((((ang + Math.PI / N) % TAU) + TAU) % TAU / sw); if (sIdx !== lastSeg) { if (lastSeg !== null) tick(now); lastSeg = sIdx; }
        if (el < dur) requestAnimationFrame(f); else done(); }; requestAnimationFrame(f); });
      spinning = false; ang = ((ang % TAU) + TAU) % TAU; hl = k; hlT = performance.now() + 1800; if (res.win) flashAll = performance.now() + 1800; return res;
    }
    const hub = host.querySelector('.igw-hub'); if (hub) { hub.classList.add('igw-go'); hub.addEventListener('click', () => { if (spinning) return; Snd.lever(); root.dispatchEvent(new CustomEvent('igaction', { bubbles: true })); }); }
    return { mode: 'spin', labels: { one: '🎡 Spin', all: '⚡ Auto spin' },
      async play(R, fast) { if (fast) { for (const r of R) { const x = await spin(r, 2100); if (x.win) { Snd.coin(); buzz(20); await sleep(900); } } return; }
        if (R.length === 1) { await celebrate(root, t, await spin(R[0], 5200), o.prizes); return; }
        for (const r of R.slice(0, 12)) { const x = await spin(r, 1500); if (x.win) { Snd.coin(); buzz(20); await sleep(500); } else await sleep(120); } await summary(root, t, R); },
      destroy() { ro.disconnect(); vis.stop(); cancelAnimationFrame(raf); } };
  }

  // =====================================================================================
  // SCRATCHCARDS – metallic foil tickets, 3 across, scratch with a finger or scratch all
  const FOILS = { classic: ['#6e4f0e', '#f5dc8a', '#b8901e', '#fff0b8', '#9c7417'], xmas: ['#7d0a19', '#e94a5a', '#b3122a', '#ff8a95', '#8e0f22'], spooky: ['#2a0d47', '#7d3cc2', '#3b1460', '#a56bf0', '#2a0d47'], party: ['#ff9ad1', '#9ef0ff', '#fff59e', '#c6a6ff', '#ff9ad1'] };
  const FOIL_MARK = { classic: '★', xmas: '❄', spooky: '✦', party: '✦' };
  let flakes = null; // one shared screen-size layer for the little foil flakes
  function flake(cx, cy, cols) { if (!flakes) { const cv = document.createElement('canvas'); cv.className = 'igs-flakes'; document.body.appendChild(cv); const d = DPR(); cv.width = innerWidth * d; cv.height = innerHeight * d; const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); flakes = { cv, c, P: [], raf: 0 }; }
    for (let k = 0; k < 2; k++) flakes.P.push({ x: cx + rnd(-6, 6), y: cy + rnd(-4, 4), vx: rnd(-1.4, 1.4), vy: rnd(-1.5, 0.5), s: rnd(1.5, 3.2), r: rnd(0, 6), col: pick(cols), a: 1 });
    if (!flakes.raf) { const step = () => { const F = flakes; F.c.clearRect(0, 0, innerWidth, innerHeight); for (const p of F.P) { p.vy += 0.18; p.x += p.vx; p.y += p.vy; p.r += 0.2; p.a -= 0.025; F.c.globalAlpha = Math.max(0, p.a); F.c.fillStyle = p.col; F.c.save(); F.c.translate(p.x, p.y); F.c.rotate(p.r); F.c.fillRect(-p.s, -p.s / 2, p.s * 2, p.s); F.c.restore(); }
      F.P = F.P.filter(p => p.a > 0); if (F.P.length) F.raf = requestAnimationFrame(step); else { F.raf = 0; F.cv.remove(); flakes = null; } }; flakes.raf = requestAnimationFrame(step); } }
  function Scratch(host, o) {
    const t = o.theme, dk = decoOf(t), root = o.root; host.classList.add('ig-scratch'); const grid = put(host, '<div class="igs-grid"></div>'); let cards = [], tex = {}, summed = false;
    const FC = FOILS[dk];
    function texture(w, h) { const key = w + 'x' + h; if (tex[key]) return tex[key]; const d = DPR(), x = document.createElement('canvas'); x.width = w * d; x.height = h * d; const c = x.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0);
      c.fillStyle = goldGrad(c, 0, 0, w, h, FC); c.fillRect(0, 0, w, h);
      if (dk === 'party') { const hg = c.createLinearGradient(0, h, w, 0); ['rgba(255,0,150,.25)', 'rgba(0,200,255,.25)', 'rgba(255,240,0,.25)', 'rgba(150,0,255,.25)'].forEach((s, k) => hg.addColorStop(k / 3, s)); c.fillStyle = hg; c.fillRect(0, 0, w, h); }
      for (let k = 0; k < w * h / 18; k++) { c.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.1)'; c.fillRect(Math.random() * w, Math.random() * h, 1, 1); }
      c.globalAlpha = 0.16; c.fillStyle = '#fff'; c.font = '10px serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; for (let y = 6; y < h; y += 15) for (let xx = (y / 15 % 2) * 9 + 5; xx < w; xx += 18) c.fillText(FOIL_MARK[dk], xx, y); c.globalAlpha = 1;
      const sh = c.createLinearGradient(0, 0, w, h); sh.addColorStop(0.35, 'rgba(255,255,255,0)'); sh.addColorStop(0.5, 'rgba(255,255,255,.35)'); sh.addColorStop(0.65, 'rgba(255,255,255,0)'); c.fillStyle = sh; c.fillRect(0, 0, w, h);
      const r = Math.min(w, h) * 0.3; c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.roundRect(w / 2 - w * 0.36, h / 2 - r * 0.75, w * 0.72, r * 1.5, r * 0.75); c.fill(); c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 1; c.stroke();
      c.fillStyle = '#fff'; c.font = `900 ${Math.max(9, w * 0.1)}px Inter, sans-serif`; c.fillText('SCRATCH', w / 2, h / 2 - 3); c.font = `800 ${Math.max(7, w * 0.065)}px Inter`; c.fillStyle = 'rgba(255,255,255,.8)'; c.fillText('★ TO WIN ★', w / 2, h / 2 + w * 0.085);
      c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(1, h - 1); c.lineTo(1, 1); c.lineTo(w - 1, 1); c.stroke(); c.strokeStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.moveTo(w - 1, 1); c.lineTo(w - 1, h - 1); c.lineTo(1, h - 1); c.stroke();
      return (tex[key] = x); }
    function foil(cv) { const c = cv.getContext('2d'), w = cv.clientWidth, h = cv.clientHeight, d = DPR(); cv.width = w * d; cv.height = h * d; c.setTransform(d, 0, 0, d, 0, 0); c.drawImage(texture(w, h), 0, 0, w, h); return c; }
    function makeCard(res) {
      const el = document.createElement('div'); el.className = 'igs-card ' + (res.win ? 'w' : 'l');
      el.innerHTML = `<div class="igs-under">${res.win ? `<i class="igs-sheen"></i>${iconHTML(res.win.icon)}<b>${esc(winText(res.win))}</b><em>WINNER</em>` : `<span class="igs-x">✕</span><small>${esc(t.lose || 'No win')}</small>`}<i class="igs-no">#${res.ticket}</i></div><canvas></canvas>`;
      grid.appendChild(el); const cv = el.querySelector('canvas'); let c = null, done = false, last = null, sc = 0;
      const card = { el, res }; requestAnimationFrame(() => { c = foil(cv); });
      const clear = (x, y, r = 15, fl = true) => { if (!c) return; c.globalCompositeOperation = 'destination-out'; c.beginPath(); if (last) { c.lineWidth = r * 2; c.lineCap = 'round'; c.moveTo(last.x, last.y); c.lineTo(x, y); c.stroke(); } c.arc(x, y, r, 0, TAU); c.fill(); last = { x, y };
        if (++sc % 3 === 0) Snd.scratch(); if (fl && sc % 2 === 0) { const b = cv.getBoundingClientRect(); flake(b.left + x, b.top + y, FC); } };
      const pct = () => { const d = c.getImageData(0, 0, cv.width, cv.height).data; let n = 0; for (let i = 3; i < d.length; i += 64) if (d[i] < 40) n++; return n / (d.length / 64); };
      card.reveal = () => { if (done) return; done = true; cv.style.transition = 'opacity .4s'; cv.style.opacity = '0'; setTimeout(() => cv.remove(), 420); el.classList.add('open');
        if (res.win) { Snd.coin(); buzz(25); const b = el.getBoundingClientRect(); sparkle(root, t, b.left + b.width / 2, b.top + b.height / 2, 22); }
        if (!summed && !cards.some(k => !k.el.classList.contains('open'))) { summed = true; const R = cards.map(k => k.res); if (R.some(r => r.win)) setTimeout(() => summary(root, t, R), 500); else Snd.lose(); } };
      const pos = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
      let down = false;
      cv.addEventListener('pointerdown', e => { down = true; last = null; cv.setPointerCapture(e.pointerId); const p = pos(e); clear(p.x, p.y); });
      cv.addEventListener('pointermove', e => { if (!down || done) return; const p = pos(e); clear(p.x, p.y); });
      const up = () => { down = false; last = null; if (!done && c && pct() > 0.4) card.reveal(); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.style.touchAction = 'none';
      card.auto = async () => { if (done || !c) return; const w = cv.clientWidth, h = cv.clientHeight; let dir = 1;
        for (let y = 5; y < h + 6; y += 12) { last = null; const xs = []; for (let x = -8; x <= w + 8; x += 16) xs.push(x); if (dir < 0) xs.reverse(); dir = -dir; for (const x of xs) clear(x, y + Math.sin(x / 8) * 3, 12, Math.random() < 0.25); await sleep(14); } card.reveal(); };
      cards.push(card); return card;
    }
    return { mode: 'scratch', labels: { one: '🃏 Deal 21 cards', all: '✨ Scratch all' }, grid: true,
      deal(R) { grid.innerHTML = ''; cards = []; summed = false; R.forEach((r, k) => { const c = makeCard(r); c.el.style.animationDelay = (k * 0.025) + 's'; }); host.scrollTop = 0; },
      async scratchAll() { await Promise.all(cards.map((k, i) => sleep(i * 65).then(() => k.auto()))); },
      unrevealed() { return cards.filter(k => !k.el.classList.contains('open')).length; },
      async play(R) { this.deal(R); }, destroy() { } };
  }

  // =====================================================================================
  // SLOTS – a full cabinet: marquee, jackpot board, 3×3 reels, payline, lever, win meter, pay table
  function Slots(host, o) {
    const t = o.theme, dk = decoOf(t), root = o.root; host.classList.add('ig-slots');
    const prizes = o.prizes || [], top = topPrize(prizes);
    const prizeSyms = prizes.map(p => ({ v: p.icon || '⭐', i: p.i, p })), fill = list(t.fill).map(v => ({ v, i: -1 }));
    const fillers = fill.length ? fill : [{ v: '🍒', i: -1 }, { v: '🍋', i: -1 }, { v: '🔔', i: -1 }, { v: '7️⃣', i: -1 }];
    const pool = prizeSyms.concat(fillers, fillers);
    const cab = put(host, `<div class="sl-cab">
      ${brandHead('slots', o)}
      <div class="sl-body"><div class="sl-win"><span class="sl-arw l"></span><div class="sl-reels">${[0, 1, 2].map(() => '<div class="sl-reel"><div class="sl-strip"></div><i class="sl-glass"></i></div>').join('')}</div><span class="sl-arw r"></span><i class="sl-pay"></i></div>
        <div class="sl-lever" role="button" tabindex="0" aria-label="Pull the lever to spin"><i class="sl-slot"></i><i class="sl-arm"><b></b></i></div></div>
      <div class="sl-panel"><div class="sl-led"><small>TICKET</small><b class="sl-tk">– – –</b></div><div class="sl-led w"><small>WIN</small><b class="sl-wn">£0</b></div></div>
      ${prizeSyms.length ? `<div class="sl-table">${prizeSyms.map(s => `<span>${iconHTML(s.v)}${iconHTML(s.v)}${iconHTML(s.v)}<b${s.p.was ? ' class="bst-now"' : ''}>${s.p.was ? `<s class="bst-was">${esc(s.p.was)}</s> ` : ''}${esc(s.p.prize)}</b></span>`).join('')}</div>` : ''}</div>`);
    const reels = [...cab.querySelectorAll('.sl-reel')], strips = reels.map(r => r.querySelector('.sl-strip')), lever = cab.querySelector('.sl-lever'), tk = cab.querySelector('.sl-tk'), wn = cab.querySelector('.sl-wn');
    const CELL = () => reels[0].clientHeight / 3, cell = s => `<div class="sl-cell">${iconHTML(s.v)}</div>`, rndSym = () => pick(pool);
    const vis = strips.map(() => [rndSym(), rndSym(), rndSym()]); strips.forEach((s, k) => { s.innerHTML = vis[k].map(cell).join(''); });
    let spinning = false;
    const pull = () => { if (spinning) return; lever.classList.remove('pull'); void lever.offsetWidth; lever.classList.add('pull'); Snd.lever(); setTimeout(() => root.dispatchEvent(new CustomEvent('igaction', { bubbles: true })), 260); };
    lever.addEventListener('pointerdown', pull); lever.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pull(); } });
    function outcome(res) {
      if (res.win) { const s = prizeSyms.find(p => p.i === res.win.i) || prizeSyms[0]; return [s, s, s]; }
      let a; do { a = [0, 1, 2].map(rndSym); } while (a[0].v === a[1].v && a[1].v === a[2].v);
      if (Math.random() < 0.4 && prizeSyms.length) { const s = pick(prizeSyms); a[0] = s; a[1] = s; if (a[2].v === s.v) a[2] = pick(fillers); } // near miss
      return a;
    }
    async function spin(res, fast) {
      spinning = true; const out = outcome(res), h = CELL(); cab.classList.remove('won'); reels.forEach(r => r.classList.remove('antic')); strips.forEach(s => s.querySelectorAll('.hit').forEach(x => x.classList.remove('hit')));
      tk.textContent = '#' + res.ticket; wn.textContent = '£0'; const antic = out[0].v === out[1].v && out[0].i >= 0;
      if (!fast) { lever.classList.remove('pull'); void lever.offsetWidth; lever.classList.add('pull'); }
      await Promise.all(strips.map(async (s, k) => {
        const n = (fast ? 8 : 16) + k * (fast ? 3 : 6) + (antic && k === 2 ? (fast ? 5 : 14) : 0), final = [rndSym(), out[k], rndSym()];
        const seq = vis[k].concat(Array.from({ length: n }, rndSym), final); s.style.transition = 'none'; s.innerHTML = seq.map(cell).join(''); s.style.transform = 'translateY(0)'; s.classList.add('blur'); void s.offsetHeight;
        const dur = (fast ? 480 : 950) + k * (fast ? 160 : 360) + (antic && k === 2 ? (fast ? 380 : 1300) : 0);
        s.style.transition = `transform ${dur}ms cubic-bezier(.2,.75,.28,1.06)`; s.style.transform = `translateY(-${(seq.length - 3) * h}px)`;
        if (antic && k === 2) setTimeout(() => { reels[2].classList.add('antic'); if (!fast) Snd.antic(1.3); }, dur - (fast ? 380 : 1300));
        const ti = setInterval(Snd.tick, fast ? 90 : 75); await sleep(dur - 120); s.classList.remove('blur'); await sleep(120); clearInterval(ti); Snd.stop();
        s.style.transition = 'none'; s.innerHTML = final.map(cell).join(''); s.style.transform = 'translateY(0)'; vis[k] = final; reels[k].classList.remove('antic');
      }));
      if (res.win) { cab.classList.add('won'); strips.forEach(s => s.children[1].classList.add('hit')); const P = prizes.find(p => p.i === res.win.i); wn.textContent = P && P.cash ? gbp(P.cash) : short(res.win); }
      spinning = false; return res;
    }
    return { mode: 'spin', labels: { one: '🎰 Spin', all: '🎰 Auto-spin all' },
      async play(R) { if (R.length === 1) { const r = await spin(R[0], false); await sleep(r.win ? 500 : 150); await celebrate(root, t, r, prizes); return; }
        for (const r of R.slice(0, 15)) { const x = await spin(r, true); if (x.win) { Snd.coin(); buzz(25); await sleep(700); } else await sleep(140); } await summary(root, t, R); },
      destroy() { } };
  }

  // =====================================================================================
  // SMASH THE PIÑATA – three hits with the stick, then it bursts into sweets, coins and (maybe) your prize
  function starPinata(t, logo) {
    const pts = []; for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? 22 : 48; pts.push((50 + Math.cos(a) * r).toFixed(1) + ',' + (54 + Math.sin(a) * r).toFixed(1)); }
    const stripes = [t.c1, t.accent, t.c2, '#fff', t.c1, t.accent, t.c2].map((c, k) => `<stop offset="${k / 7}" stop-color="${esc(c)}"/><stop offset="${(k + 1) / 7}" stop-color="${esc(c)}"/>`).join('');
    return `<svg class="igp-svg" viewBox="0 0 100 108"><defs><linearGradient id="igps" x1="0" y1="0" x2="0" y2="1">${stripes}</linearGradient><radialGradient id="igpl" cx=".35" cy=".3"><stop offset="0" stop-color="rgba(255,255,255,.55)"/><stop offset="1" stop-color="rgba(255,255,255,0)"/></radialGradient><clipPath id="igpc"><circle cx="50" cy="54" r="15"/></clipPath></defs>
      <polygon points="${pts.join(' ')}" fill="url(#igps)" stroke="#2a1a00" stroke-width="2" stroke-linejoin="round"/>
      ${[0, 1, 2, 3, 4].map(k => { const a = -Math.PI / 2 + k * TAU / 5, x = 50 + Math.cos(a) * 48, y = 54 + Math.sin(a) * 48; return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(a * 180 / Math.PI + 90).toFixed(0)})">${[-6, -3, 0, 3, 6].map((dx, j) => `<path d="M${dx * 0.5} 0 Q${dx * 0.9} 7 ${dx * 1.3} ${13 - Math.abs(dx) * 0.4}" fill="none" stroke="${esc([t.c1, t.accent, t.c2, '#fff', t.c1][(j + k) % 5])}" stroke-width="2" stroke-linecap="round"/>`).join('')}</g>`; }).join('')}
      <polygon points="${pts.join(' ')}" fill="url(#igpl)"/><circle cx="50" cy="54" r="17" fill="#e8bb45" stroke="#6e4f0e" stroke-width="2"/><image href="${esc(logo || 'logo-sm.jpg')}" x="35" y="39" width="30" height="30" clip-path="url(#igpc)" preserveAspectRatio="xMidYMid slice"/></svg>`;
  }
  function Pinata(host, o) {
    const t = o.theme, dk = decoOf(t), root = o.root; host.classList.add('ig-pinata');
    const custom = t.pinata && t.pinata !== '🪅';
    const stage = put(host, `<div class="igp-stage"><div class="igp-spot"></div><div class="igp-swing"><div class="igp-rope"></div><button type="button" class="igp-p" aria-label="Hit the piñata">${custom ? iconHTML(t.pinata, 'big') : starPinata(t, o.logo)}<svg class="igp-crack" viewBox="0 0 100 100"><path class="c1" d="M50 20 L44 38 L54 46 L46 62"/><path class="c2" d="M54 46 L70 52 L66 66 M44 38 L28 44"/><path class="c3" d="M46 62 L36 78 M66 66 L76 80 M28 44 L22 60 L32 66"/></svg></button></div>
      <div class="igp-bat"><svg viewBox="0 0 24 140"><defs><linearGradient id="igpb" x1="0" x2="1"><stop offset="0" stop-color="#6b4220"/><stop offset=".5" stop-color="#c99560"/><stop offset="1" stop-color="#6b4220"/></linearGradient></defs><rect x="6" y="0" width="12" height="140" rx="6" fill="url(#igpb)"/>${[20, 34, 48].map(y => `<rect x="6" y="${y}" width="12" height="5" fill="${esc(t.c2)}"/>`).join('')}<rect x="5" y="104" width="14" height="34" rx="5" fill="#222"/></svg></div>
      <div class="igp-hp"><i></i><i></i><i></i></div><div class="igp-hint">Tap the piñata to smash it!</div><div class="igp-out"></div><div class="igp-floor"></div></div>`);
    const btn = stage.querySelector('.igp-p'), out = stage.querySelector('.igp-out'), hint = stage.querySelector('.igp-hint'), bat = stage.querySelector('.igp-bat'), hp = [...stage.querySelectorAll('.igp-hp i')];
    let cur = null, hits = 0, resolve = null, auto = false;
    const sweets = dk === 'xmas' ? ['🍬', '🍭', '🎁', '⭐', '🍪'] : dk === 'spooky' ? ['🍬', '🍭', '🍫', '🎃', '🍬'] : ['🍬', '🍭', '🍫', '🍬', '🧁'];
    function shower(n, win) { const { cv, c, W, H } = fxCanvas(stage, 'igp-fx'); const b = btn.getBoundingClientRect(), s = stage.getBoundingClientRect(), ox = b.left - s.left + b.width / 2, oy = b.top - s.top + b.height / 2, floor = H - 26;
      const P = Array.from({ length: n }, (_, k) => ({ x: ox + rnd(-12, 12), y: oy + rnd(-12, 12), vx: rnd(-6.5, 6.5), vy: rnd(-10, -2), coin: win ? k % 2 === 0 : k % 5 === 0, e: pick(sweets), s: rnd(18, 26), ph: rnd(0, TAU), rot: rnd(0, TAU), vr: rnd(-0.2, 0.2), rest: 0 })); let f = 0;
      const step = () => { c.clearRect(0, 0, W, H); f++; for (const p of P) { p.vy += 0.38; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.ph += 0.25;
          if (p.y > floor) { p.y = floor; p.vy *= -0.38; p.vx *= 0.72; p.vr *= 0.7; if (Math.abs(p.vy) < 1) p.vy = 0; } if (p.x < 10 || p.x > W - 10) p.vx *= -0.8;
          c.globalAlpha = f > 110 ? Math.max(0, (150 - f) / 40) : 1; if (p.coin) drawCoin(c, p.x, p.y, 9, p.ph); else { c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.font = `${p.s}px serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(p.e, 0, 0); c.restore(); } }
        if (f < 150) requestAnimationFrame(step); else cv.remove(); }; requestAnimationFrame(step); }
    function hit() { if (!cur || btn.classList.contains('burst')) return; hits++;
      bat.classList.remove('swing'); void bat.offsetWidth; bat.classList.add('swing'); stage.classList.remove('shake'); void stage.offsetWidth; stage.classList.add('shake');
      setTimeout(() => { Snd.thud(); buzz(18); btn.classList.remove('hit'); void btn.offsetWidth; btn.classList.add('hit'); btn.dataset.crack = hits; hp.forEach((x, k) => x.classList.toggle('off', k < hits)); if (hits < 3) shower(4, false); }, 120);
      if (hits >= 3) { const r = cur; cur = null; setTimeout(async () => { btn.classList.add('burst'); Snd.whoosh(); shower(r.win ? 46 : 22, !!r.win); hint.textContent = '';
          if (auto) { out.innerHTML = r.win ? `<div class="igp-prize">${iconHTML(r.win.icon)}<b>${esc(winText(r.win))}</b><small>Ticket #${r.ticket}</small></div>` : `<div class="igp-prize l"><b>${esc(t.lose || 'Not this time')}</b><small>Ticket #${r.ticket}</small></div>`; if (r.win) Snd.coin(); await sleep(750); }
          else { out.innerHTML = r.win ? `<div class="igp-prize drop">${iconHTML(r.win.icon)}</div>` : ''; await sleep(r.win ? 700 : 300); await celebrate(root, t, r, o.prizes); }
          out.innerHTML = ''; btn.classList.remove('burst', 'hit'); btn.dataset.crack = 0; hp.forEach(x => x.classList.remove('off')); resolve && resolve(r); }, 260); } }
    btn.addEventListener('click', () => { if (!auto) hit(); });
    const one = (r, a) => new Promise(done => { cur = r; hits = 0; resolve = done; auto = a; out.innerHTML = ''; hint.textContent = a ? '' : 'Tap the piñata – 3 hits to smash it!'; if (a) (async () => { for (let k = 0; k < 3; k++) { await sleep(230); hit(); } })(); });
    return { mode: 'tap', labels: { one: '🪅 Get a piñata', all: '💥 Smash all' },
      async play(R, auto) { if (R.length === 1 && !auto) { await one(R[0], false); hint.textContent = 'Tap the piñata to smash it!'; return; } for (const r of R.slice(0, 12)) { const x = await one(r, true); if (auto && x && x.win) { Snd.coin(); buzz(25); await sleep(900); } } hint.textContent = ''; if (!auto) await summary(root, t, R); },
      destroy() { } };
  }

  // =====================================================================================
  // PENALTY SHOOT-OUT – floodlit stadium, pick your spot, curl it past the keeper
  const BALL_SVG = `<svg viewBox="0 0 64 64"><defs><radialGradient id="igkb" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#fff"/><stop offset=".7" stop-color="#e6e9f2"/><stop offset="1" stop-color="#9aa1b5"/></radialGradient></defs><circle cx="32" cy="32" r="30" fill="url(#igkb)" stroke="#333" stroke-width="1.5"/><polygon points="32,20 43,28 39,41 25,41 21,28" fill="#1b1b22"/><path d="M32 20 L32 4 M43 28 L58 23 M39 41 L48 55 M25 41 L16 55 M21 28 L6 23" stroke="#1b1b22" stroke-width="2"/><path d="M26 3 L32 4 L38 3 M55 17 L58 23 L61 30 M52 52 L48 55 L42 60 M22 60 L16 55 L12 52 M3 30 L6 23 L9 17" stroke="#1b1b22" stroke-width="4" fill="none" stroke-linecap="round"/></svg>`;
  function Penalty(host, o) {
    const t = o.theme, dk = decoOf(t), root = o.root; host.classList.add('ig-pen');
    const keeper = `<svg viewBox="0 0 80 100"><g class="kp-body"><rect x="30" y="66" width="8" height="30" rx="4" fill="#1b1b22"/><rect x="42" y="66" width="8" height="30" rx="4" fill="#1b1b22"/><path d="M24 34 Q40 26 56 34 L54 70 L26 70 Z" fill="${esc(t.keeper || t.c2)}" stroke="rgba(0,0,0,.35)"/><text x="40" y="58" font-size="14" font-weight="900" text-anchor="middle" fill="#fff" font-family="Inter,sans-serif">1</text>
      <g class="kp-arm l"><rect x="6" y="34" width="22" height="8" rx="4" fill="${esc(t.keeper || t.c2)}"/><circle cx="6" cy="38" r="6.5" fill="#fff" stroke="${esc(t.accent)}" stroke-width="2"/></g><g class="kp-arm r"><rect x="52" y="34" width="22" height="8" rx="4" fill="${esc(t.keeper || t.c2)}"/><circle cx="74" cy="38" r="6.5" fill="#fff" stroke="${esc(t.accent)}" stroke-width="2"/></g>
      <circle cx="40" cy="20" r="11" fill="#f1c7a0"/><path d="M29 18 Q40 4 51 18 Q46 12 40 12 Q34 12 29 18" fill="#3a2210"/></g></svg>`;
    const Z = { tl: [14, 24], tc: [50, 18], tr: [86, 24], bl: [14, 76], bc: [50, 80], br: [86, 76] };
    const sc = put(host, `<div class="igk-scene"><div class="igk-crowd"></div><div class="igk-flashes"></div><i class="igk-light l"></i><i class="igk-light r"></i>
      <div class="igk-board"><span>${esc(t.title || 'INSTANT WINS')} ✦ SHEPPEY ELITE RAFFLES ✦ ${esc(t.title || 'INSTANT WINS')} ✦ SHEPPEY ELITE RAFFLES ✦&nbsp;</span><span>${esc(t.title || 'INSTANT WINS')} ✦ SHEPPEY ELITE RAFFLES ✦ ${esc(t.title || 'INSTANT WINS')} ✦ SHEPPEY ELITE RAFFLES ✦&nbsp;</span></div>
      <div class="igk-pitch"><i class="igk-box"></i><i class="igk-spot"></i></div>
      <div class="igk-goal"><div class="igk-net"><i class="igk-bulge"></i></div>${Object.keys(Z).map(z => `<button type="button" class="igk-z" data-z="${z}" style="left:${Z[z][0]}%;top:${Z[z][1]}%" aria-label="Shoot ${z}"><i></i></button>`).join('')}<div class="igk-keeper">${keeper}</div></div>
      <div class="igk-shadow"></div><div class="igk-ball">${BALL_SVG}</div><div class="igk-msg">Pick your spot</div></div>`);
    const kp = sc.querySelector('.igk-keeper'), ball = sc.querySelector('.igk-ball'), shadow = sc.querySelector('.igk-shadow'), msg = sc.querySelector('.igk-msg'), goal = sc.querySelector('.igk-goal'), bulge = sc.querySelector('.igk-bulge');
    let cur = null, resolve = null;
    const home = () => { const s = sc.getBoundingClientRect(); return { x: s.width / 2, y: s.height * 0.86 }; };
    const place = (x, y, sz, rot) => { ball.style.transform = `translate(${x - sz / 2}px,${y - sz / 2}px) rotate(${rot}deg)`; ball.style.width = ball.style.height = sz + 'px'; };
    const rest = () => { const h = home(); place(h.x, h.y, 44, 0); shadow.style.transform = `translate(${h.x - 22}px,${h.y + 14}px)`; shadow.style.width = '44px'; shadow.style.opacity = '.5'; }; requestAnimationFrame(rest);
    const ro = new ResizeObserver(() => { if (!sc.classList.contains('busy')) rest(); }); ro.observe(sc);
    function fly(from, to, ctrl, d, s0, s1, r0, r1, shY) { return new Promise(done => { const t0 = performance.now(); const f = now => { const e = Math.min(1, (now - t0) / d), u = 1 - e;
      const x = u * u * from.x + 2 * u * e * ctrl.x + e * e * to.x, y = u * u * from.y + 2 * u * e * ctrl.y + e * e * to.y, sz = s0 + (s1 - s0) * e; place(x, y, sz, r0 + (r1 - r0) * e);
      if (shY != null) { const sy = from.y + 14 + (shY - from.y - 14) * e; shadow.style.transform = `translate(${x - sz / 2}px,${sy}px)`; shadow.style.width = sz + 'px'; shadow.style.opacity = String(0.5 - e * 0.3); }
      if (e < 1) requestAnimationFrame(f); else done(); }; requestAnimationFrame(f); }); }
    async function shoot(z, isAuto) { if (!cur) return; const r = cur; cur = null; sc.classList.add('busy'); msg.className = 'igk-msg'; msg.textContent = '';
      const save = !r.win, others = Object.keys(Z).filter(k => k !== z && (z[1] === 'c' ? true : k[1] !== z[1])), diveTo = save ? z : pick(others);
      sc.querySelectorAll('.igk-z').forEach(b => b.classList.toggle('aim', b.dataset.z === z));
      const s = sc.getBoundingClientRect(), g = goal.getBoundingClientRect(), [px, py] = Z[z], to = { x: g.left - s.left + g.width * px / 100, y: g.top - s.top + g.height * py / 100 }, from = home();
      const curl = (px < 50 ? -1 : px > 50 ? 1 : (Math.random() < 0.5 ? -1 : 1)) * s.width * 0.12, ctrl = { x: (from.x + to.x) / 2 - curl, y: Math.min(from.y, to.y) - s.height * 0.06 };
      Snd.whoosh(); setTimeout(() => { kp.className = 'igk-keeper dive-' + diveTo; }, isAuto ? 60 : 140);
      await fly(from, to, ctrl, isAuto ? 420 : 620, 44, 22, 0, 720, g.bottom - s.top - 4); Snd.thud();
      if (save) { const away = { x: to.x + (px < 50 ? -1 : 1) * s.width * 0.22, y: to.y + s.height * 0.28 }; fly(to, away, { x: (to.x + away.x) / 2, y: to.y - 20 }, 480, 22, 30, 720, 900, null);
        msg.innerHTML = `🧤 SAVED!<small>${esc(t.lose || 'Not this time')} · #${r.ticket}</small>`; msg.classList.add('on', 'save'); Snd.crowd(false); }
      else { bulge.style.left = px + '%'; bulge.style.top = py + '%'; goal.classList.remove('scored'); void goal.offsetWidth; goal.classList.add('scored'); sc.classList.add('roar');
        msg.innerHTML = `GOAL!<small>${iconHTML(r.win.icon)} ${esc(winText(r.win))} · #${r.ticket}</small>`; msg.classList.add('on', 'goal'); Snd.crowd(true); buzz([30, 40, 60]); }
      await sleep(isAuto ? 800 : 1300);
      if (!isAuto && r.win) await celebrate(root, t, r, o.prizes); else if (!isAuto) Snd.lose(); else if (r.win) Snd.coin();
      goal.classList.remove('scored'); sc.classList.remove('roar'); kp.className = 'igk-keeper'; sc.querySelectorAll('.igk-z').forEach(b => b.classList.remove('aim')); rest(); sc.classList.remove('busy'); msg.className = 'igk-msg'; msg.textContent = 'Pick your spot';
      resolve && resolve(r); }
    sc.querySelectorAll('[data-z]').forEach(b => b.addEventListener('click', () => shoot(b.dataset.z, false)));
    const one = (r, a) => new Promise(done => { cur = r; resolve = done; msg.textContent = a ? '' : 'Pick your spot'; sc.classList.toggle('ready', !a); if (a) setTimeout(() => shoot(pick(Object.keys(Z)), true), 220); });
    return { mode: 'tap', labels: { one: '⚽ Take a penalty', all: '⚽ Shoot all' },
      async play(R, auto) { if (R.length === 1 && !auto) { await one(R[0], false); sc.classList.remove('ready'); return; } for (const r of R.slice(0, 12)) { const x = await one(r, true); if (auto && x && x.win) { Snd.coin(); buzz(25); await sleep(900); } } if (!auto) await summary(root, t, R); },
      destroy() { ro.disconnect(); } };
  }

  // =====================================================================================
  // BINGO – a ball blower calls 14 numbers; complete any line on your card to win
  const LINES = (() => { const L = []; for (let r = 0; r < 5; r++) L.push([0, 1, 2, 3, 4].map(c => r * 5 + c)); for (let c = 0; c < 5; c++) L.push([0, 1, 2, 3, 4].map(r => r * 5 + c)); L.push([0, 6, 12, 18, 24], [4, 8, 12, 16, 20]); return L; })();
  function Bingo(host, o) {
    const t = o.theme, dk = decoOf(t), root = o.root, CALLS = 14, COLS = 'BINGO'; host.classList.add('ig-bingo');
    const BC = [t.c1, t.c2, t.accent, t.win || '#22d36b', '#9b6bff'];
    const ballHTML = (n, cls = '') => { const k = Math.min(4, Math.floor((n - 1) / 15)); return `<span class="igb-ball ${cls}" style="--bc:${esc(BC[k])}"><i>${COLS[k]}</i><b>${n}</b></span>`; };
    const box = put(host, `<div class="igb-wrap"><div class="igb-top"><div class="igb-dome"><canvas></canvas><i class="igb-glass"></i></div><div class="igb-callbox"><small>NOW CALLING</small><div class="igb-now"></div><div class="igb-row"></div></div></div>
      <div class="igb-card"><div class="igb-head">${[...COLS].map((L, k) => `<b style="--bc:${esc(BC[k])}">${L}</b>`).join('')}</div><div class="igb-grid"></div><div class="igb-foot"><span class="igb-tk">Ticket –</span><span class="igb-calls">0 / ${CALLS} calls</span></div></div>
      <div class="igb-msg">Complete any line to win</div></div>`);
    const grid = box.querySelector('.igb-grid'), now = box.querySelector('.igb-now'), row = box.querySelector('.igb-row'), msg = box.querySelector('.igb-msg'), tkEl = box.querySelector('.igb-tk'), callsEl = box.querySelector('.igb-calls');
    // the blower: little balls bouncing inside a glass dome
    const dcv = box.querySelector('.igb-dome canvas'), dc = dcv.getContext('2d'); let DS = 0, dballs = [], agit = 0, raf = 0;
    const domeEl = box.querySelector('.igb-dome'); const dfit = () => { DS = domeEl.clientWidth; if (!DS) return; const d = DPR(); dcv.width = dcv.height = DS * d; dcv.style.width = dcv.style.height = DS + 'px'; dc.setTransform(d, 0, 0, d, 0, 0);
      if (!dballs.length) dballs = Array.from({ length: 18 }, (_, k) => ({ x: DS / 2 + rnd(-DS * 0.2, DS * 0.2), y: DS * 0.7 + rnd(-8, 8), vx: rnd(-1, 1), vy: rnd(-1, 1), c: BC[k % 5] })); };
    const dvis = onScreen(domeEl); let dLast = 0; const dstep = now => { raf = requestAnimationFrame(dstep); if (document.hidden || !dvis.v || (agit < now && now - dLast < 40)) return; dLast = now; if (domeEl.clientWidth !== DS) dfit(); if (!DS) return; dc.clearRect(0, 0, DS, DS); const R = DS / 2 - 6, cx = DS / 2, cy = DS / 2, br = Math.max(5, DS * 0.06), pw = agit > performance.now() ? 1.6 : 0.35;
      for (const b of dballs) { b.vy += 0.12 - (Math.random() < 0.08 * pw ? rnd(1.5, 4) * pw : 0); b.vx += rnd(-0.25, 0.25) * pw; b.vx *= 0.99; b.vy *= 0.99; b.x += b.vx; b.y += b.vy;
        const dx = b.x - cx, dy = b.y - cy, dd = Math.hypot(dx, dy); if (dd > R - br) { const nx = dx / dd, ny = dy / dd, dot = b.vx * nx + b.vy * ny; b.vx -= 1.8 * dot * nx; b.vy -= 1.8 * dot * ny; b.x = cx + nx * (R - br); b.y = cy + ny * (R - br); }
        stamp(dc, orb(b.c, br), b.x, b.y); } };
    dfit(); raf = requestAnimationFrame(dstep); const ro = new ResizeObserver(dfit); ro.observe(box.querySelector('.igb-dome'));
    let nums = [], marks = new Set();
    function newCard(ticket) { nums = []; for (let k = 0; k < 5; k++) { const pool = shuffle(Array.from({ length: 15 }, (_, i) => k * 15 + i + 1)).slice(0, 5).sort((a, b) => a - b); pool.forEach((n, r) => { nums[r * 5 + k] = n; }); } nums[12] = 0;
      marks = new Set([12]); grid.innerHTML = nums.map((n, i) => i === 12 ? `<div class="igb-c free on"><span>★</span><small>FREE</small></div>` : `<div class="igb-c" data-i="${i}"><span>${n}</span></div>`).join('');
      row.innerHTML = ''; now.innerHTML = ''; tkEl.textContent = 'Ticket #' + ticket; callsEl.textContent = `0 / ${CALLS} calls`; msg.className = 'igb-msg'; msg.textContent = 'Complete any line to win'; }
    const complete = (S, L) => L.every(i => S.has(i));
    function plan(win) { // which cells get called – decided from the locked result, with a near miss when it's a loss
      for (let tries = 0; tries < 60; tries++) { const target = pick(LINES), S = new Set([12]), cells = shuffle(Array.from({ length: 25 }, (_, i) => i).filter(i => i !== 12));
        const need = target.filter(i => i !== 12); let last = null;
        if (win) { need.forEach(i => S.add(i)); last = pick(need); } else { const miss = pick(need); need.forEach(i => { if (i !== miss) S.add(i); }); }
        const extra = win ? rint(2, 4) : rint(3, 5); let added = 0;
        for (const i of cells) { if (added >= extra) break; if (S.has(i)) continue; S.add(i); if (LINES.some(L => (win ? L !== target : true) && complete(S, L))) S.delete(i); else added++; }
        if (!win && LINES.some(L => complete(S, L))) continue; if (win && LINES.filter(L => complete(S, L)).length !== 1) continue;
        const onCard = [...S].filter(i => i !== 12 && i !== last).map(i => nums[i]), cardSet = new Set(nums), off = shuffle(Array.from({ length: 75 }, (_, i) => i + 1).filter(n => !cardSet.has(n)));
        const calls = shuffle(onCard.concat(off.slice(0, CALLS - onCard.length - (last != null ? 1 : 0)))); if (last != null) calls.push(nums[last]); return { calls, target };
      } return { calls: shuffle(Array.from({ length: 75 }, (_, i) => i + 1)).slice(0, CALLS), target: null };
    }
    async function game(res, fast) {
      newCard(res.ticket); const { calls } = plan(!!res.win); await sleep(fast ? 120 : 400);
      for (let k = 0; k < calls.length; k++) { const n = calls[k]; agit = performance.now() + (fast ? 150 : 520); if (!fast) await sleep(260);
        now.innerHTML = ballHTML(n, 'big igb-in'); Snd.pop(); row.insertAdjacentHTML('afterbegin', ballHTML(n)); while (row.children.length > 6) row.lastElementChild.remove(); callsEl.textContent = `${k + 1} / ${CALLS} calls`;
        const i = nums.indexOf(n); if (i >= 0) { await sleep(fast ? 40 : 200); marks.add(i); const el = grid.children[i]; el.classList.add('on', 'dab'); Snd.dab(); if (!fast) buzz(8);
          const near = new Set(); LINES.forEach(L => { if (L.filter(x => marks.has(x)).length === 4) L.forEach(x => { if (!marks.has(x)) near.add(x); }); }); [...grid.children].forEach((c, j) => c.classList.toggle('near', near.has(j)));
          if (near.size && !LINES.some(L => complete(marks, L))) { msg.textContent = near.size > 1 ? `${near.size} TO GO!` : 'ONE TO GO!'; msg.className = 'igb-msg hot'; if (!fast) Snd.antic(0.5); }
          const done = LINES.find(L => complete(marks, L)); if (done) { [...grid.children].forEach(c => c.classList.remove('near')); for (const j of done) { grid.children[j].classList.add('line'); if (!fast) { Snd.tick(); await sleep(90); } }
            msg.textContent = 'BINGO!'; msg.className = 'igb-msg bingo'; box.classList.add('won'); await sleep(fast ? 500 : 700); box.classList.remove('won'); return res; } }
        await sleep(fast ? 110 : 180); }
      msg.textContent = t.lose || 'No line this time'; msg.className = 'igb-msg lose'; await sleep(fast ? 300 : 500); return res;
    }
    return { mode: 'spin', labels: { one: '🎱 Play a card', all: '🎱 Play all cards' },
      async play(R, auto) { if (R.length === 1 && !auto) { const r = await game(R[0], false); await celebrate(root, t, r, o.prizes); return; }
        for (const r of R.slice(0, 12)) { const x = await game(r, true); if (x.win) { Snd.coin(); buzz(25); if (auto) await sleep(900); } } if (!auto) await summary(root, t, R); },
      destroy() { ro.disconnect(); dvis.stop(); cancelAnimationFrame(raf); } };
  }

  // =====================================================================================
  // NEW GAMES (casino edition): Mystery Boxes, Balloon Pop, Match 3 Cards, Dice Roll, Coin Flip
  const decoyPool = (t, o) => [...(o.prizes || []).map(p => p.icon).filter(Boolean), ...String(t.fill || '🍒,🍋,🔔,⭐').split(',').map(s => s.trim()).filter(Boolean)];
  // casino cabinet shared by the new games: marquee header, gold-bezel velvet playfield with sweeping spotlights, LED readouts, prize table
  // one branded header for every instant-win game: logo + wordmark + game name (same as the homepage header)
  const GAME_ICON = { plinko: '🔴', wheel: '🎡', scratch: '🃏', slots: '🎰', pinata: '🪅', penalty: '⚽', bingo: '🎱', boxes: '🎁', balloons: '🎈', cards: '🃏', dice: '🎲', coin: '🪙', battle: '⚓', dropper: '🎰', claw: '🧸' };
  const boostBar = prizes => { const B = (prizes || []).filter(p => p.was); if (!B.length) return ''; const P = B.slice().sort((a, b) => (Date.parse(a.until) || 9e15) - (Date.parse(b.until) || 9e15))[0],
      seg = `<span class="bb-s"><b>BOOSTED</b><s>${esc(P.was)}</s><i>→</i><em>${esc(P.prize)}</em></span>`;
    return `<div class="sl-boost"><span class="bb-fl">🔥</span><span class="bb-win"><span class="bb-track">${seg.repeat(4)}</span></span>${P.until ? `<span class="bst-cd" data-until="${esc(P.until)}">⏱ …</span>` : ''}</div>`; };
  const brandHead = (kind, o) => `<div class="sl-top igt-top"><div class="igt-brand"><img src="${esc((o && o.logo) || 'logo-sm.jpg')}" alt=""><span class="igt-bt">SHEPPEY <i>EL</i><b>ITE</b><br>RAFFLES<small>PLAY • WIN • BE ELITE</small></span></div><div class="igt-game"><u></u><span>${GAME_ICON[kind] || '🎮'} ${esc(String(NAMES[kind] || 'Instant Win').toUpperCase())}</span><u></u></div></div>`;
  function frame(host, o, playHTML, hint) {
    const t = o.theme, prizes = o.prizes || [], top = topPrize(prizes);
    const head = brandHead(o.kind, o);
    const cab = put(host, `<div class="sl-cab ign-cab">${head}
      <div class="ign-mw"><div class="ign-msg">${hint}</div></div><div class="ign-felt"><i class="ign-spot"></i><i class="ign-sweep a"></i><i class="ign-sweep b"></i><i class="ign-dust"></i><i class="ign-orn tl">✦</i><i class="ign-orn tr">✦</i><i class="ign-orn bl">✦</i><i class="ign-orn br">✦</i><div class="ign-play">${playHTML}</div></div>
      <div class="sl-panel"><div class="sl-led"><small>TICKET</small><b class="ign-tk">– – –</b></div><div class="sl-led w"><small>WIN</small><b class="ign-wn">£0</b></div></div>
      ${prizes.length ? `${boostBar(prizes)}<div class="sl-table">${prizes.map(p => `<span class="${p.was ? 'sl-bst' : ''}">${iconHTML(p.icon)}<b>${p.was ? `<em class="slb-t">🔥 BOOSTED</em><s class="bst-was">${esc(p.was)}</s> <u class="bst-now">${esc(p.prize)}</u>` : esc(p.prize)}</b></span>`).join('')}</div>` : ''}</div>`);
    const tk = cab.querySelector('.ign-tk'), wn = cab.querySelector('.ign-wn');
    return { cab, play: cab.querySelector('.ign-play'), msg: cab.querySelector('.ign-msg'),
      start(r) { tk.textContent = '#' + r.ticket; wn.textContent = '£0'; cab.classList.remove('won'); },
      end(r) { if (r.win) { const P = prizes.find(x => x.i === r.win.i); wn.textContent = P && P.cash ? gbp(P.cash) : '🏆'; cab.classList.add('won'); } } };
  }
  // single play = animated + celebration, several = quick auto-play + round-up
  function finishAll(R, t, o, root, one, auto) { return (async () => { if (R.length === 1 && !auto) { const r = await one(R[0], false); await celebrate(root, t, r, o.prizes); return; }
    for (const r of R.slice(0, 12)) { const x = await one(r, true); if (x.win) { Snd.coin(); buzz(25); if (auto) await sleep(900); } } if (!auto) await summary(root, t, R); })(); }
  const mid = el => { const b = el.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; };
  // shards / confetti thrown from a point (client coords) – used for balloon pops and box openings
  function shards(root, cx, cy, cols, n = 26, grav = 0.32) {
    const { cv, c, W, H, r } = fxCanvas(root, 'ig-burst'), x0 = cx - r.left, y0 = cy - r.top;
    const P = Array.from({ length: n }, () => { const a = rnd(0, TAU), v = rnd(2, 9); return { x: x0, y: y0, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 3, s: rnd(5, 12), rot: rnd(0, TAU), vr: rnd(-0.3, 0.3), c: pick(cols), tri: Math.random() < 0.6 }; }); let f = 0;
    const step = () => { c.clearRect(0, 0, W, H); f++; for (const p of P) { p.vy += grav; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.rot += p.vr; c.globalAlpha = Math.max(0, 1 - f / 70); c.fillStyle = p.c; c.save(); c.translate(p.x, p.y); c.rotate(p.rot);
        if (p.tri) { c.beginPath(); c.moveTo(0, -p.s); c.lineTo(p.s * 0.8, p.s * 0.6); c.lineTo(-p.s * 0.8, p.s * 0.6); c.closePath(); c.fill(); } else c.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); c.restore(); }
      if (f < 70) requestAnimationFrame(step); else cv.remove(); }; requestAnimationFrame(step);
  }
  // a flash ring (shockwave) at a point
  function ring(root, cx, cy, col) { const r = root.getBoundingClientRect(), e = document.createElement('i'); e.className = 'ign-ring'; e.style.cssText = `left:${cx - r.left}px;top:${cy - r.top}px;--rc:${col}`; root.appendChild(e); setTimeout(() => e.remove(), 800); }

  // ---------- pick-one games (Mystery Boxes, Balloon Pop) ----------
  function pickGame(host, o, cfg) {
    const t = o.theme, root = o.root; host.classList.add('ig-pick', 'ig-' + cfg.cls);
    const F = frame(host, o, `<div class="ign-row n${cfg.n} ${cfg.cls}"></div>`, cfg.hint), row = F.play.firstChild, msg = F.msg;
    async function one(r, fast) {
      F.start(r); row.innerHTML = Array.from({ length: cfg.n }, (_, i) => `<button type="button" class="ign-it" style="--i:${i}" aria-label="${cfg.noun} ${i + 1}">${cfg.build(i, t)}</button>`).join('');
      const its = [...row.children]; msg.textContent = fast ? '' : cfg.hint; msg.className = 'ign-msg';
      let k; if (fast) { await sleep(120); k = rint(0, cfg.n - 1); } else k = await new Promise(res => its.forEach((b, i) => b.onclick = () => res(i)));
      its.forEach(b => { b.onclick = null; b.disabled = true; });
      await cfg.reveal({ its, k, r, t, o, root, fast, dp: shuffle(decoyPool(t, o).slice()), msg });
      if (r.win) { msg.textContent = winText(r.win); msg.className = 'ign-msg win'; } else { msg.textContent = t.lose || 'Not this time'; msg.className = 'ign-msg lose'; }
      F.end(r); await sleep(fast ? 350 : 600); return r;
    }
    return { mode: 'spin', labels: cfg.labels, play: (R, auto) => finishAll(R, t, o, root, one, auto), destroy() { } };
  }
  const tint = (t, i) => [t.c1, t.c2, t.accent, t.win || '#22d36b', '#9b6bff', '#ff8a2b'][i % 6];
  function boxSvg(t, i) {
    const c = [t.c1, t.c2, '#9b6bff'][i % 3];
    return `<svg viewBox="0 0 120 120" class="igv-svg" aria-hidden="true"><defs><linearGradient id="gbs${i}" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".45"/><stop offset=".35" stop-color="#fff" stop-opacity=".18"/><stop offset=".6" stop-color="#000" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></linearGradient><linearGradient id="ggd${i}" x1="0" x2="1"><stop offset="0" stop-color="#8a5a00"/><stop offset=".25" stop-color="#fff2b0"/><stop offset=".5" stop-color="#e8b52e"/><stop offset=".75" stop-color="#fff0b8"/><stop offset="1" stop-color="#8a5a00"/></linearGradient></defs>
      <g class="igv-body"><rect x="14" y="52" width="92" height="62" rx="8" fill="${esc(c)}"/><rect x="14" y="52" width="92" height="62" rx="8" fill="url(#gbs${i})"/><rect x="14" y="52" width="92" height="62" rx="8" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="1.5"/>
        <rect x="52" y="52" width="16" height="62" fill="url(#ggd${i})"/><text x="60" y="94" text-anchor="middle" font-size="26" font-family="Russo One,sans-serif" fill="rgba(255,255,255,.9)" stroke="rgba(0,0,0,.35)" stroke-width="1">?</text></g></svg>`;
  }
  function lidSvg(t, i) {
    const c = [t.c1, t.c2, '#9b6bff'][i % 3];
    return `<svg viewBox="0 0 120 70" class="igv-svg" aria-hidden="true"><rect x="8" y="34" width="104" height="26" rx="7" fill="${esc(c)}"/><rect x="8" y="34" width="104" height="26" rx="7" fill="url(#gbs${i})"/><rect x="8" y="34" width="104" height="26" rx="7" fill="none" stroke="rgba(255,255,255,.45)" stroke-width="1.5"/><rect x="52" y="34" width="16" height="26" fill="url(#ggd${i})"/>
      <path d="M60 34 C34 4 8 18 40 34 M60 34 C86 4 112 18 80 34" fill="none" stroke="url(#ggd${i})" stroke-width="9" stroke-linecap="round"/><circle cx="60" cy="33" r="8" fill="url(#ggd${i})" stroke="#8a5a00" stroke-width="1"/></svg>`;
  }
  function Boxes(host, o) {
    return pickGame(host, o, { cls: 'boxes', n: 3, noun: 'Box', hint: 'Pick a mystery box!', labels: { one: '🎁 Open a box', all: '🎁 Open all' },
      build: (i, t) => `<span class="igv-bx" style="--i:${i}"><i class="igv-shadow"></i><i class="igv-beam"></i><span class="igv-pz"></span>${boxSvg(t, i)}<span class="igv-lid">${lidSvg(t, i)}</span></span>`,
      async reveal({ its, k, r, t, root, fast, dp, msg }) {
        const pk = its[k], pz = pk.querySelector('.igv-pz'); pk.classList.add('chosen'); its.forEach((b, i) => i !== k && b.classList.add('fade'));
        if (!fast) { msg.textContent = 'Here we go…'; pk.classList.add('shake'); Snd.antic(1); buzz([20, 50, 20, 50, 20]); } await sleep(fast ? 200 : 1050);
        pk.classList.remove('shake'); pz.innerHTML = r.win ? iconHTML(r.win.icon, 'big') : '<span class="igv-x">💨</span>'; pk.classList.add('open'); Snd.pop(); Snd.whoosh(); buzz(30);
        const [x, y] = mid(pk); ring(root, x, y, t.accent); shards(root, x, y - 20, [t.accent, '#fff', t.win, t.c1, t.c2], r.win ? 34 : 10); if (r.win) { Snd.coin(); coins(root, t, 14, x, y); }
        await sleep(fast ? 280 : 900);
        its.forEach((b, i) => { if (i === k) return; b.classList.remove('fade'); setTimeout(() => { b.querySelector('.igv-pz').innerHTML = iconHTML(dp[i % dp.length] || '⭐', 'big'); b.classList.add('open', 'dim'); }, fast ? 0 : 140 * i); });
        await sleep(fast ? 120 : 500); if (r.win) pk.classList.add('won');
      } });
  }
  const balloonSvg = (t, i) => { const c = tint(t, i); return `<svg viewBox="0 0 90 140" class="igv-svg" aria-hidden="true"><defs><radialGradient id="gbl${i}" cx=".33" cy=".28" r=".85"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".18" stop-color="#fff" stop-opacity=".25"/><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient></defs>
      <path class="igv-str" d="M45 98 C38 108 54 116 45 126 C38 134 50 138 46 140" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M45 6 C74 6 86 32 80 56 C75 76 60 90 45 93 C30 90 15 76 10 56 C4 32 16 6 45 6Z" fill="${esc(c)}"/><path d="M45 6 C74 6 86 32 80 56 C75 76 60 90 45 93 C30 90 15 76 10 56 C4 32 16 6 45 6Z" fill="url(#gbl${i})"/>
      <path d="M45 93 L38 103 Q45 99 52 103Z" fill="${esc(c)}"/><ellipse cx="30" cy="30" rx="7" ry="13" fill="#fff" opacity=".5" transform="rotate(25 30 30)"/><ellipse cx="62" cy="62" rx="3" ry="6" fill="#fff" opacity=".22" transform="rotate(25 62 62)"/></svg>`; };
  function Balloons(host, o) {
    return pickGame(host, o, { cls: 'balloons', n: 6, noun: 'Balloon', hint: 'Pop a balloon!', labels: { one: '🎈 Pop a balloon', all: '🎈 Pop all' },
      build: (i, t) => `<span class="igv-bl" style="--i:${i}"><span class="igv-pz"></span>${balloonSvg(t, i)}</span>`,
      async reveal({ its, k, r, t, root, fast, dp, msg }) {
        const pk = its[k], cols = i => [tint(t, i), '#fff', t.accent];
        if (!fast) { msg.textContent = 'Pop!'; pk.classList.add('pump'); Snd.antic(0.7); buzz([15, 40, 15]); } await sleep(fast ? 120 : 750);
        const burst = (b, i, win) => { const [x, y] = mid(b); b.classList.add('burst'); ring(root, x, y, tint(t, i)); shards(root, x, y, cols(i), win ? 34 : 22); };
        pk.classList.remove('pump'); burst(pk, k, r.win); pk.querySelector('.igv-pz').innerHTML = r.win ? iconHTML(r.win.icon, 'big') : '<span class="igv-x">💨</span>'; pk.classList.add('shown'); Snd.pop(); Snd.thud(); buzz(35);
        if (r.win) { Snd.coin(); const [x, y] = mid(pk); coins(root, t, 12, x, y); }
        await sleep(fast ? 250 : 800);
        for (let i = 0; i < its.length; i++) { if (i === k) continue; const b = its[i]; setTimeout(() => { b.querySelector('.igv-pz').innerHTML = iconHTML(dp[i % dp.length] || '⭐', 'big'); b.classList.add('shown', 'dim'); burst(b, i, false); Snd.pop(); }, fast ? 0 : 110 * i); }
        await sleep(fast ? 100 : 700); if (r.win) pk.classList.add('won');
      } });
  }

  // ---------- Match 3 Cards: proper playing cards, dealt from a shoe ----------
  const cardPips = ['A', 'K', 'Q', 'J'];
  function Cards(host, o) {
    const t = o.theme, root = o.root; host.classList.add('ig-cards');
    const F = frame(host, o, `<div class="ign-row n3 cards"></div>`, 'Flip 3 cards – match to win'), row = F.play.firstChild, msg = F.msg;
    async function one(r, fast) {
      const pool = decoyPool(t, o), w = r.win && r.win.icon; let faces;
      if (w) faces = [w, w, w]; else { const a = pick(pool), b = pick(pool.filter(x => x !== a).concat(['⭐'])); faces = shuffle(Math.random() < 0.6 ? [a, a, b === a ? '💎' : b] : [a, b === a ? '💎' : b, pick(pool.filter(x => x !== a && x !== b).concat(['🍀']))]); if (faces[0] === faces[1] && faces[1] === faces[2]) faces[2] = '🍀'; }
      F.start(r); const idx = shuffle(cardPips.slice());
      row.innerHTML = faces.map((f, i) => `<button type="button" class="ign-card deal" style="--i:${i}" aria-label="Card ${i + 1}"><span class="igv-cbody"><span class="igv-back"><i class="igv-crest">${t.title ? '' : ''}★</i></span><span class="igv-face"><em class="tl">${idx[i % 4]}${iconHTML(f)}</em><span class="mid">${iconHTML(f, 'big')}</span><em class="br">${idx[i % 4]}${iconHTML(f)}</em></span></span></button>`).join('');
      const its = [...row.children]; let n = 0; msg.textContent = fast ? '' : 'Flip 3 cards – match to win'; msg.className = 'ign-msg';
      if (!fast) { Snd.whoosh(); await sleep(520); }
      const flip = async b => { if (b.classList.contains('up')) return; b.classList.add('up'); n++; Snd.thud(); Snd.tick(); buzz(12); const up = faces.filter((_, i) => its[i].classList.contains('up'));
        if (n === 2 && up[0] === up[1]) { const last = its.find(x => !x.classList.contains('up')); if (last && !fast) { last.classList.add('tease'); msg.textContent = 'ONE MORE TO MATCH… 👀'; msg.className = 'ign-msg hot'; Snd.antic(1); } } };
      if (fast) { await sleep(100); for (const b of its) { await sleep(140); flip(b); } } else await new Promise(res => its.forEach(b => b.onclick = async () => { await flip(b); if (n >= 3) res(); }));
      its.forEach(b => { b.disabled = true; b.classList.remove('tease'); }); await sleep(fast ? 250 : 650);
      if (r.win) { its.forEach(b => b.classList.add('won')); msg.textContent = 'MATCH! ' + winText(r.win); msg.className = 'ign-msg win'; Snd.coin(); const [x, y] = mid(its[1]); if (!fast) { ring(root, x, y, t.accent); shards(root, x, y, [t.accent, '#fff', t.win], 30); coins(root, t, 16, x, y); } }
      else { msg.textContent = t.lose || 'No match this time'; msg.className = 'ign-msg lose'; }
      F.end(r); await sleep(fast ? 350 : 600); return r;
    }
    return { mode: 'spin', labels: { one: '🃏 Deal a hand', all: '🃏 Deal all' }, play: (R, auto) => finishAll(R, t, o, root, one, auto), destroy() { } };
  }

  // ---------- Dice Roll: real 3D cubes on a casino craps table ----------
  const PIPS = { 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  const faceHTML = n => `<span class="igv-df f${n}">${Array.from({ length: 9 }, (_, i) => `<i class="${PIPS[n].includes(i) ? 'p' : ''}"></i>`).join('')}</span>`;
  const cubeHTML = () => `<span class="igv-cube">${[1, 2, 3, 4, 5, 6].map(faceHTML).join('')}</span>`;
  const DROT = { 1: [0, 0], 2: [0, -90], 3: [-90, 0], 4: [90, 0], 5: [0, 90], 6: [0, 180] };
  function Dice(host, o) {
    const t = o.theme, root = o.root; host.classList.add('ig-dice');
    const F = frame(host, o, `<div class="igv-table"><i class="igv-rail"></i><b class="igv-line">PASS LINE · DOUBLES WIN</b><button type="button" class="igv-dice"><span class="igv-die d1"><i class="igv-dshadow"></i><span class="igv-dwrap">${cubeHTML()}</span></span><span class="igv-die d2"><i class="igv-dshadow"></i><span class="igv-dwrap">${cubeHTML()}</span></span></button></div>`, 'Roll a double to win!'), msg = F.msg, btn = F.play.querySelector('.igv-dice');
    const cubes = [...btn.querySelectorAll('.igv-cube')], dies = [...btn.querySelectorAll('.igv-die')], ang = [[0, 0], [0, 0]];
    const set = (i, n, spins, ms) => { const [rx, ry] = DROT[n]; const bx = Math.round(ang[i][0] / 360) * 360, by = Math.round(ang[i][1] / 360) * 360; ang[i] = [bx + rx + 360 * spins[0], by + ry + 360 * spins[1]]; cubes[i].style.transition = `transform ${ms}ms cubic-bezier(.2,.75,.25,1)`; cubes[i].style.transform = `rotateX(${ang[i][0]}deg) rotateY(${ang[i][1]}deg)`; };
    set(0, 5, [0, 0], 0); set(1, 2, [0, 0], 0);
    async function one(r, fast) {
      const d = rint(1, 6), a = d, b = r.win ? d : pick([1, 2, 3, 4, 5, 6].filter(x => x !== d)); F.start(r); msg.textContent = fast ? '' : 'Tap the dice to roll!'; msg.className = 'ign-msg'; btn.disabled = false; btn.classList.remove('won');
      if (!fast) await new Promise(res => { btn.onclick = res; }); btn.onclick = null; btn.disabled = true;
      const T = fast ? 900 : 1900; Snd.whoosh(); buzz([20, 30, 20]); dies.forEach((x, i) => { x.classList.remove('land'); void x.offsetWidth; x.style.setProperty('--dly', i * 90 + 'ms'); x.style.setProperty('--dur', T + 'ms'); x.classList.add('toss'); });
      set(0, a, [3 + rint(0, 2), 2 + rint(0, 2)], T); set(1, b, [2 + rint(0, 2), 3 + rint(0, 2)], T + 160);
      if (!fast) for (let k = 0; k < 7; k++) setTimeout(Snd.clack, 700 + k * 150 + Math.random() * 60);
      await sleep(T + 220); dies.forEach(x => { x.classList.remove('toss'); x.classList.add('land'); }); Snd.thud(); buzz(25); await sleep(fast ? 200 : 500);
      if (r.win) { btn.classList.add('won'); msg.textContent = `DOUBLE ${d}! ${winText(r.win)}`; msg.className = 'ign-msg win'; Snd.coin(); if (!fast) { const [x, y] = mid(btn); ring(root, x, y, t.accent); shards(root, x, y, [t.accent, '#fff', t.win], 24); coins(root, t, 16, x, y); } }
      else { msg.textContent = `${a} and ${b} – ${t.lose || 'not a double'}`; msg.className = 'ign-msg lose'; }
      F.end(r); await sleep(fast ? 350 : 600); return r;
    }
    return { mode: 'spin', labels: { one: '🎲 Roll the dice', all: '🎲 Roll all' }, play: (R, auto) => finishAll(R, t, o, root, one, auto), destroy() { } };
  }

  // ---------- Battleships: classic 10x10 board – take your shots, sink the whole prize boat to win ----------
  // boats by prize rank (biggest prize = biggest boat): [name, length, look]
  const FLEETS = { 1: [['Battleship', 4, 'bb']], 2: [['Aircraft Carrier', 5, 'cv'], ['Cruiser', 3, 'ca']], 3: [['Aircraft Carrier', 5, 'cv'], ['Battleship', 4, 'bb'], ['Destroyer', 2, 'dd']],
    4: [['Aircraft Carrier', 5, 'cv'], ['Battleship', 4, 'bb'], ['Cruiser', 3, 'ca'], ['Destroyer', 2, 'dd']], 5: [['Aircraft Carrier', 5, 'cv'], ['Battleship', 4, 'bb'], ['Cruiser', 3, 'ca'], ['Submarine', 3, 'sub'], ['Destroyer', 2, 'dd']],
    6: [['Aircraft Carrier', 5, 'cv'], ['Battleship', 4, 'bb'], ['Cruiser', 3, 'ca'], ['Submarine', 3, 'sub'], ['Destroyer', 2, 'dd'], ['Patrol Boat', 2, 'dd']] };
  const BN = 10, SHOTS = 6, SEGS = {};
  // every straight run of L squares on the board
  const segsOf = L => SEGS[L] || (SEGS[L] = (() => { const out = []; for (let r = 0; r < BN; r++) for (let c = 0; c < BN; c++) { if (c + L <= BN) out.push(Array.from({ length: L }, (_, k) => r * BN + c + k)); if (L > 1 && r + L <= BN) out.push(Array.from({ length: L }, (_, k) => (r + k) * BN + c)); } return out; })());
  // a warship seen from above, bow to the right, drawn in a (len x 1) box
  const shipSvg = (kind, len, uid, acc) => { const W = len * 100, a = esc(acc), g = `igbh${uid}`, d = `igbd${uid}`, sub = kind === 'sub';
    const hull = sub ? `M6 50 C6 26 40 22 70 22 H${W - 70} C${W - 26} 24 ${W - 6} 40 ${W - 6} 50 C${W - 6} 60 ${W - 26} 76 ${W - 70} 78 H70 C40 78 6 74 6 50Z` : `M6 50 C6 20 24 8 46 8 H${W - 74} C${W - 34} 12 ${W - 8} 40 ${W - 3} 50 C${W - 8} 60 ${W - 34} 88 ${W - 74} 92 H46 C24 92 6 80 6 50Z`;
    const tur = x => `<g><circle cx="${x}" cy="50" r="13" fill="url(#${d})" stroke="#1d2540" stroke-width="2.5"/><rect x="${x}" y="43" width="28" height="5" rx="2" fill="#1d2540"/><rect x="${x}" y="52" width="28" height="5" rx="2" fill="#1d2540"/><circle cx="${x - 2}" cy="50" r="4.5" fill="#e9edf8"/></g>`;
    const bridge = (x, w = 34) => `<rect x="${x}" y="34" width="${w}" height="32" rx="6" fill="url(#${d})" stroke="#1d2540" stroke-width="2.5"/><rect x="${x + 6}" y="40" width="${w - 12}" height="7" rx="2" fill="#223055"/><circle cx="${x + w / 2}" cy="57" r="4.5" fill="${a}" stroke="#1d2540" stroke-width="1.5"/><path d="M${x + w / 2} 57 v-22" stroke="#1d2540" stroke-width="2.5"/>`;
    let body = '';
    if (kind === 'cv') body = `<rect x="16" y="22" width="${W - 56}" height="56" rx="12" fill="#39435e" stroke="#1d2540" stroke-width="2.5"/><path d="M34 50 H${W - 70}" stroke="#e9edf8" stroke-width="3" stroke-dasharray="16 11" opacity=".85"/>${[0.2, 0.36, 0.52].map(f => `<path d="M${W * f - 9} 62 h18 M${W * f} 54 v16" stroke="#cfd6e6" stroke-width="4" stroke-linecap="round"/>`).join('')}<rect x="${W * 0.62}" y="8" width="52" height="18" rx="5" fill="url(#${d})" stroke="#1d2540" stroke-width="2.5"/><rect x="${W * 0.62 + 8}" y="12" width="36" height="5" rx="2" fill="#223055"/>`;
    else if (kind === 'bb') body = `${tur(W * 0.17)}${tur(W * 0.33)}${bridge(W * 0.48)}${tur(W * 0.74)}<rect x="${W * 0.62}" y="42" width="16" height="16" rx="3" fill="#5b6688" stroke="#1d2540" stroke-width="2"/>`;
    else if (kind === 'ca') body = `${tur(W * 0.2)}${bridge(W * 0.42)}${tur(W * 0.72)}`;
    else if (kind === 'dd') body = `${tur(W * 0.24)}${bridge(W * 0.46, 30)}<circle cx="${W * 0.78}" cy="50" r="8" fill="#5b6688" stroke="#1d2540" stroke-width="2"/>`;
    else body = `<path d="M30 50 H${W - 40}" stroke="rgba(255,255,255,.18)" stroke-width="3"/><rect x="${W * 0.42}" y="36" width="46" height="28" rx="14" fill="#3c4668" stroke="#0d1226" stroke-width="2.5"/><path d="M${W * 0.5} 36 v-14 h12" stroke="#0d1226" stroke-width="3" fill="none"/>`;
    return `<svg viewBox="0 0 ${W} 100" class="igb-svg" aria-hidden="true"><defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sub ? '#56628a' : '#d3dae9'}"/><stop offset=".5" stop-color="${sub ? '#2d3658' : '#8e99b4'}"/><stop offset="1" stop-color="${sub ? '#161c36' : '#475070'}"/></linearGradient><linearGradient id="${d}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c3cbe0"/><stop offset="1" stop-color="#6f7b99"/></linearGradient></defs>
      <ellipse cx="${W / 2}" cy="52" rx="${W * 0.5}" ry="40" fill="rgba(0,20,50,.35)"/><ellipse cx="10" cy="50" rx="16" ry="26" fill="rgba(255,255,255,.4)"/>
      <path d="${hull}" fill="url(#${g})" stroke="#1d2540" stroke-width="3"/>${sub ? '' : `<path d="M22 14 H${W - 80}" stroke="rgba(255,255,255,.55)" stroke-width="3" stroke-linecap="round"/><path d="M22 ${sub ? 70 : 86} H${W - 80}" stroke="${a}" stroke-width="3" stroke-linecap="round" opacity=".8"/>`}${body}</svg>`; };
  function Battle(host, o) {
    const t = o.theme, root = o.root, prizes = o.prizes || []; host.classList.add('ig-battle');
    const cellsHTML = Array.from({ length: BN * BN }, (_, i) => `<button type="button" class="igb-cell" data-i="${i}" aria-label="Square ${'ABCDEFGHIJ'[Math.floor(i / BN)]}${i % BN + 1}"><i class="igb-pg"></i></button>`).join('');
    const F = frame(host, o, `<div class="igb-wrap"><div class="igb-ammo" aria-label="Shots left"></div><div class="igb-sea"><i class="igb-w1"></i><i class="igb-w2"></i><div class="igb-ships"></div><div class="igb-grid">${cellsHTML}</div><div class="igb-fx"></div></div></div>`, `Take ${SHOTS} shots – sink the boat!`);
    const sea = F.play.querySelector('.igb-sea'), shipsEl = F.play.querySelector('.igb-ships'), fx = F.play.querySelector('.igb-fx'), cells = [...F.play.querySelectorAll('.igb-cell')], ammo = F.play.querySelector('.igb-ammo'), msg = F.msg;
    const ranked = prizes.slice().sort((a, b) => valOf(b) - valOf(a) || a.count - b.count).slice(0, 6), plan = FLEETS[Math.max(1, ranked.length)] || FLEETS[6];
    const fleet = ranked.map((p, k) => ({ prize: p, name: plan[k][0], len: plan[k][1], kind: plan[k][2] }));
    const shipFor = win => fleet.find(s => s.prize.i === win.i) || { prize: { i: win.i, icon: win.icon, prize: win.prize }, name: 'Battleship', len: 4, kind: 'bb' };
    let uid = 0;
    const mkShip = (s, seg) => { const v = seg.length > 1 && seg[1] - seg[0] === BN, el = document.createElement('div'); el.className = 'igb-ship' + (v ? ' v' : ''); el.style.cssText = `--c:${seg[0] % BN};--r:${Math.floor(seg[0] / BN)};--l:${s.len}`;
      el.innerHTML = `<span class="igb-hull">${shipSvg(s.kind, s.len, ++uid, t.accent)}</span><span class="igb-badge">${iconHTML(s.prize.icon, 'big')}</span>`; shipsEl.appendChild(el); return el; };
    const drawAmmo = n => { ammo.innerHTML = '<b>SHOTS</b>' + Array.from({ length: SHOTS }, (_, i) => `<i class="sh${i < n ? '' : ' used'}"></i>`).join(''); };
    const at = el => { const a = el.getBoundingClientRect(), b = sea.getBoundingClientRect(); return [a.left + a.width / 2 - b.left, a.top + a.height / 2 - b.top]; };
    const burst = (cls, x, y, html, ms) => { const d = document.createElement('div'); d.className = cls; d.style.cssText = `left:${x}px;top:${y}px`; d.innerHTML = html; fx.appendChild(d); setTimeout(() => d.remove(), ms); };
    const splash = (x, y, big) => burst('igb-sp' + (big ? ' big' : ''), x, y, '<u></u><u class="b"></u><s></s>' + Array.from({ length: big ? 14 : 9 }, (_, n) => `<i style="--a:${Math.round(n * (360 / (big ? 14 : 9)) + rint(-10, 10))}deg;--d:${rint(big ? 24 : 14, big ? 46 : 30)}px"></i>`).join(''), 1600);
    const blast = (x, y) => burst('igb-ex', x, y, '<em></em><u></u>' + Array.from({ length: 5 }, (_, n) => `<i style="--x:${rint(-14, 14)}px;--dl:${n * 90}ms"></i>`).join(''), 1800);
    async function one(r, fast) {
      F.start(r); shipsEl.innerHTML = ''; fx.innerHTML = ''; cells.forEach(b => { b.className = 'igb-cell'; b.disabled = false; });
      sea.classList.remove('won'); msg.className = 'ign-msg'; msg.textContent = fast ? '' : `Take ${SHOTS} shots – sink the boat!`; drawAmmo(SHOTS);
      // a win needs every square of the prize boat hit inside the shots; the boat is placed to fit the player's own shots
      const s = r.win ? shipFor(r.win) : null, L = s ? s.len : 0, shot = new Set(), hits = []; let hAt = r.win ? rint(0, SHOTS - L) : -1, cands = null, sunk = null;
      for (let k = 0; k < SHOTS && !sunk; k++) {
        const free = [...Array(BN * BN).keys()].filter(x => !shot.has(x)), allowed = cands ? [...new Set(cands.flat())].filter(x => !shot.has(x)) : free;
        cells.forEach(b => b.classList.toggle('cand', !fast && !!cands && allowed.includes(+b.dataset.i)));
        const i = await new Promise(res => { if (fast) setTimeout(() => res(pick(allowed)), 110); else cells.forEach(b => { b.onclick = () => { if (!b.disabled && allowed.includes(+b.dataset.i)) res(+b.dataset.i); }; }); });
        cells.forEach(b => { b.onclick = null; b.classList.remove('cand'); }); shot.add(i); drawAmmo(SHOTS - k - 1);
        let isHit = false;
        if (r.win) {
          if (cands) { isHit = true; cands = cands.filter(sg => sg.includes(i)); }
          else if (k === hAt) { let cs = segsOf(L).filter(sg => sg.includes(i) && sg.every(x => x === i || !shot.has(x)));
            if (!cs.length && k < SHOTS - L) hAt = k + 1;
            else { if (!cs.length) { cs = segsOf(L).filter(sg => sg.includes(i)); cs.slice(0, 1).flat().forEach(x => { if (x !== i && shot.has(x)) { shot.delete(x); cells[x].className = 'igb-cell'; } }); } cands = cs; isHit = true; } }
        }
        const cel = cells[i], [x, y] = at(cel);
        if (!fast) { msg.textContent = 'Incoming…'; msg.className = 'ign-msg hot'; const sh = document.createElement('i'); sh.className = 'igb-shell'; sh.style.cssText = `left:${x}px;top:${y}px`; fx.appendChild(sh); Snd.whoosh(); buzz(15); await sleep(40); sh.classList.add('fall'); await sleep(720); sh.remove(); }
        cel.disabled = true;
        if (isHit) {
          hits.push(i); cel.classList.add('hit'); if (!fast) { blast(x, y); Snd.thud(); buzz([40, 30, 40]); const [px, py] = mid(cel); shards(root, px, py, ['#ffb23d', '#ff4d2e', '#fff3b0'], 18); }
          if (hits.length === L) { sunk = { s, seg: cands[0] }; } else if (!fast) { msg.textContent = 'DIRECT HIT! Fire nearby to finish it!'; msg.className = 'ign-msg hot'; }
          await sleep(fast ? 200 : 900);
        } else {
          cel.classList.add('miss'); if (!fast) { splash(x, y); Snd.pop(); buzz(25); const left = SHOTS - k - 1; msg.textContent = left ? `Splash – missed! ${left} shot${left > 1 ? 's' : ''} left` : 'Splash – missed!'; msg.className = 'ign-msg'; } await sleep(fast ? 220 : 800);
        }
      }
      cells.forEach(b => { b.onclick = null; b.disabled = true; b.classList.remove('cand'); });
      if (sunk) {
        // every square is hit – the boat appears burning, the win is verified, then she goes down
        const el = mkShip(sunk.s, sunk.seg); await sleep(40); el.classList.add('in', 'burn'); const [bx, by] = mid(el);
        if (!fast) { msg.textContent = `${sunk.s.name.toUpperCase()} HIT! Verifying ticket #${r.ticket}…`; msg.className = 'ign-msg hot'; el.classList.add('verify'); ring(root, bx, by, '#ffb23d'); for (let n = 0; n < 6; n++) setTimeout(Snd.tick, n * 230); await sleep(1500); } else await sleep(250);
        if (!fast) { Snd.big ? Snd.big() : Snd.thud(); buzz([40, 30, 40, 30, 80]); ring(root, bx, by, '#ffb23d'); shards(root, bx, by, ['#ffb23d', '#ff4d2e', '#fff3b0', '#6b7597'], 36); sunk.seg.forEach((ci, n) => setTimeout(() => { const [cx, cy] = at(cells[ci]); blast(cx, cy); }, n * 120)); }
        await sleep(fast ? 200 : 700); el.classList.remove('burn', 'verify'); el.classList.add('sunk'); if (!fast) { const [cx, cy] = at(cells[sunk.seg[Math.floor(sunk.seg.length / 2)]]); splash(cx, cy, true); Snd.pop(); msg.textContent = `${sunk.s.name.toUpperCase()} SUNK – VERIFIED!`; msg.className = 'ign-msg hot'; }
        await sleep(fast ? 250 : 1300);
        sea.classList.add('won'); msg.textContent = `SUNK! ${winText(r.win)}`; msg.className = 'ign-msg win'; Snd.coin(); if (!fast) { ring(root, bx, by, t.accent); shards(root, bx, by, [t.accent, '#fff', t.win], 28); coins(root, t, 16, bx, by); }
      } else {
        // no boat down: show the fleet that was hiding on the board
        const used = new Set(shot); fleet.forEach(f => { for (let n = 0; n < 60; n++) { const sg = pick(segsOf(f.len)); if (sg.some(x => used.has(x))) continue; sg.forEach(x => used.add(x)); mkShip(f, sg).classList.add('in', 'ghost'); break; } });
        msg.textContent = t.lose || 'All shots missed – no boats sunk'; msg.className = 'ign-msg lose';
      }
      F.end(r); await sleep(fast ? 350 : 1100); return r;
    }
    return { mode: 'spin', labels: { one: '💥 Fire the shots', all: '💥 Fire all' }, play: (R, auto) => finishAll(R, t, o, root, one, auto), destroy() { } };
  }

  // ---------- Coin Flip: a Sheppey Elite poker chip, flipped with real-life physics ----------
  function Coin(host, o) {
    const t = o.theme, root = o.root, logo = esc(o.logo || 'logo-sm.jpg'); host.classList.add('ig-coin'); let ang = 0, spin = 0;
    const N = 48, R = 64, T = 14, W = Math.ceil(2 * Math.PI * R / N) + 1;
    const rim = Array.from({ length: N }, (_, i) => `<i class="${i % 6 < 2 ? 'w' : ''}" style="width:${W}px;height:${T}px;margin:${-T / 2}px 0 0 ${-W / 2}px;transform:rotateZ(${(i * 360 / N).toFixed(2)}deg) translateY(${-R}px) rotateX(90deg)"></i>`).join('');
    const ringTxt = id => `<svg class="igc-txt" viewBox="0 0 100 100"><defs><path id="${id}" d="M50 50 m-35 0 a35 35 0 1 1 70 0 a35 35 0 1 1 -70 0"/></defs><text><textPath href="#${id}" startOffset="0">SHEPPEY ELITE RAFFLES • PLAY • WIN • BE ELITE •</textPath></text></svg>`;
    const uid = Math.random().toString(36).slice(2, 7);
    const F = frame(host, o, `<div class="igv-coinarea"><i class="igv-cshadow"></i><div class="igv-toss"><div class="igv-coin"><span class="igv-rim">${rim}</span>
      <span class="igv-cf h"><em class="igc-core"><img src="${logo}" alt=""></em>${ringTxt('igch' + uid)}<small>HEADS</small></span>
      <span class="igv-cf tl"><em class="igc-core"><b>SER</b><s>★ ★ ★</s></em>${ringTxt('igct' + uid)}<small>TAILS</small></span></div></div></div><div class="ign-call"><button type="button" data-c="0">HEADS</button><button type="button" data-c="1">TAILS</button></div>`, 'Call it – heads or tails?');
    const msg = F.msg, area = F.play.querySelector('.igv-coinarea'), tossEl = F.play.querySelector('.igv-toss'), coin = F.play.querySelector('.igv-coin'), shadow = F.play.querySelector('.igv-cshadow'), calls = [...F.play.querySelectorAll('.ign-call button')];
    const pose = (a, y, tiltY, rz) => { const h = Math.max(0, -y), k = Math.min(1, h / 105); tossEl.style.transform = `translateY(${y}px) scale(${(1 + 0.32 * k).toFixed(3)})`; coin.style.transform = `rotateX(${a}deg) rotateY(${tiltY}deg) rotateZ(${rz}deg)`;
      shadow.style.transform = `scale(${(1 - 0.45 * k).toFixed(3)})`; shadow.style.opacity = (0.85 - 0.55 * k).toFixed(2); };
    pose(0, 0, 0, 0);
    // toss: constant-speed flip on a parabola, then two bounces and a rocking settle – like a chip dropped on the felt
    const flip = (from, to, D, rzEnd, sounds) => new Promise(res => { const t0 = performance.now(), F1 = 0.64, B1 = 0.82, B2 = 0.92, rock = rzEnd < 0 ? -1 : 1; let s1 = 0, s2 = 0;
      const step = now => { const p = Math.min(1, (now - t0) / D); let y = 0, a = to, tiltY = 0, rz = rzEnd;
        if (p < F1) { const u = p / F1; y = -105 * 4 * u * (1 - u); a = from + (to - from) * u; tiltY = 9 * Math.sin(u * Math.PI * 3) * (1 - u * 0.4); rz = rzEnd * u; }
        else if (p < B1) { const u = (p - F1) / (B1 - F1); y = -26 * 4 * u * (1 - u); a = to + rock * 11 * Math.sin(u * Math.PI); tiltY = 3 * Math.sin(u * Math.PI * 2); if (!s1) { s1 = 1; sounds(0); } }
        else if (p < B2) { const u = (p - B1) / (B2 - B1); y = -9 * 4 * u * (1 - u); a = to - rock * 5 * Math.sin(u * Math.PI); if (!s2) { s2 = 1; sounds(1); } }
        else { const u = (p - B2) / (1 - B2); a = to + rock * 3 * Math.sin(u * Math.PI * 4) * (1 - u); }
        pose(a, y, tiltY, rz); if (p < 1) requestAnimationFrame(step); else { pose(to, 0, 0, rzEnd); res(); } };
      requestAnimationFrame(step); });
    async function one(r, fast) {
      F.start(r); msg.textContent = fast ? '' : 'Call it – heads or tails?'; msg.className = 'ign-msg'; area.classList.remove('won'); calls.forEach(b => { b.disabled = false; b.classList.remove('on'); });
      const c = fast ? rint(0, 1) : await new Promise(res => calls.forEach(b => b.onclick = () => res(+b.dataset.c)));
      calls.forEach(b => { b.onclick = null; b.disabled = true; }); calls[c].classList.add('on'); const land = r.win ? c : 1 - c, D = fast ? 1300 : 2600;
      const base = Math.round(ang / 360) * 360, to = base + 360 * (fast ? 4 : 7) + (land ? 180 : 0), rzEnd = spin + rint(-50, 50); Snd.whoosh(); buzz(20);
      if (!fast) for (let k = 0; k < 12; k++) setTimeout(Snd.tick, 120 + k * 120);
      await flip(ang, to, D, rzEnd, n => { Snd.clack(); if (!n) { Snd.thud(); buzz(25); } else Snd.clack(); });
      ang = to; spin = rzEnd % 360; await sleep(fast ? 200 : 450); Snd.coin();
      if (r.win) { area.classList.add('won'); msg.textContent = `${land ? 'TAILS' : 'HEADS'}! ${winText(r.win)}`; msg.className = 'ign-msg win'; if (!fast) { const [x, y] = mid(coin); ring(root, x, y, t.accent); shards(root, x, y, [t.accent, '#fff', t.win], 26); coins(root, t, 14, x, y); } }
      else { msg.textContent = `It's ${land ? 'tails' : 'heads'} – ${t.lose || 'not this time'}`; msg.className = 'ign-msg lose'; }
      F.end(r); await sleep(fast ? 350 : 600); return r;
    }
    return { mode: 'spin', labels: { one: '🪙 Flip the chip', all: '🪙 Flip all' }, play: (R, auto) => finishAll(R, t, o, root, one, auto), destroy() { } };
  }

  // =====================================================================================
  // COIN DROPPER – an arcade coin pusher (like the Namco machines): the coin falls through a pinball back-board, lands on the
  // plate in front of the pusher, the pusher sweeps forward and shoves the whole pile of coins and prize tokens towards the
  // front edge. Prize tokens that tip over the edge land in the tray. The result is fixed by the server – the pile is laid
  // out and the sweep is sized so that only the winning token can reach the edge.
  const DW = 360, DH = 556, DR = 11, DG = 800, EDGE = 470, TRR = 16, HOME = 278;
  const DWORLD = (() => {
    const circles = [], segs = [];
    [[84, 88, 17], [180, 66, 17], [276, 88, 17], [132, 142, 15], [228, 142, 15]].forEach(([x, y, r], i) => circles.push({ x, y, r, kick: 330, bump: i, lit: 0 }));
    [[48, 52], [132, 50], [228, 50], [312, 52], [44, 116], [180, 104], [316, 116], [96, 178], [180, 176], [264, 178], [130, 210], [230, 210]].forEach(([x, y]) => circles.push({ x, y, r: 4.2, kick: 0, lit: 0 }));
    const seg = (x1, y1, x2, y2, e = 0.5) => segs.push({ x1, y1, x2, y2, e });
    seg(8, 4, 8, 214); seg(352, 4, 352, 214); seg(8, 4, 352, 4, 0.3);
    seg(8, 150, 50, 190, 0.9); seg(352, 150, 310, 190, 0.9);      // slingshots
    seg(8, 214, 150, 248, 0.35); seg(352, 214, 210, 248, 0.35);   // funnel into the slot
    seg(150, 248, 150, 268, 0.2); seg(210, 248, 210, 268, 0.2);
    return { circles, segs };
  })();
  function dropStep(p, dt, ev) {
    p.vy += DG * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.ph += (p.vx / 20) * dt * 3;
    for (const c of DWORLD.circles) { const dx = p.x - c.x, dy = p.y - c.y, d = Math.hypot(dx, dy), m = DR + c.r;
      if (d < m && d > 0.001) { const nx = dx / d, ny = dy / d; p.x = c.x + nx * m; p.y = c.y + ny * m; const vn = p.vx * nx + p.vy * ny;
        if (vn < 0) { const k = 1.55 - (c.kick ? 0 : 0.2); p.vx -= k * vn * nx; p.vy -= k * vn * ny; if (c.kick) { p.vx += nx * c.kick; p.vy += ny * c.kick; } p.vx += (Math.random() - 0.5) * 14; ev && ev(c); } } }
    for (const s of DWORLD.segs) { const ex = s.x2 - s.x1, ey = s.y2 - s.y1, L2 = ex * ex + ey * ey; let u = ((p.x - s.x1) * ex + (p.y - s.y1) * ey) / L2; u = Math.max(0, Math.min(1, u));
      const cx = s.x1 + ex * u, cy = s.y1 + ey * u, dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy);
      if (d < DR && d > 0.0001) { const nx = dx / d, ny = dy / d; p.x = cx + nx * DR; p.y = cy + ny * DR; const vn = p.vx * nx + p.vy * ny;
        if (vn < 0) { const tx = -ny, ty = nx, vt = p.vx * tx + p.vy * ty; p.vx = tx * vt * 0.985 + nx * -vn * s.e; p.vy = ty * vt * 0.985 + ny * -vn * s.e; } } }
    p.vx = Math.max(-520, Math.min(520, p.vx)); p.vy = Math.max(-520, Math.min(700, p.vy));
  }
  function dropSim(x0) { const p = { x: x0, y: 30, vx: (Math.random() - 0.5) * 60, vy: 0, ph: 0 }; let t = 0, slow = 0;
    while (p.y < 264 && t < 40) { dropStep(p, 1 / 120); t += 1 / 120; if (Math.hypot(p.vx, p.vy) < 14 && p.y > 100 && p.y < 246) { slow += 1 / 120; if (slow > 0.5) { p.vx += p.x > 180 ? -80 : 80; slow = 0; } } else slow = 0; }
    return { t, ok: p.y >= 264 && p.x > 150 && p.x < 210, pos: [Math.round(p.x), Math.round(p.y)] }; }
  // the pile of coins on the plate: position-based, so a pushed row shoves the rows in front of it
  function pileStep(tokens, front, noCross, iters = 6) {
    for (let it = 0; it < iters; it++) {
      for (let i = 0; i < tokens.length; i++) { const a = tokens[i]; if (a.fall) continue;
        for (let j = i + 1; j < tokens.length; j++) { const b = tokens[j]; if (b.fall) continue; const dx = b.x - a.x, dy = b.y - a.y, m = TRR * 2 - 0.5;
          if (Math.abs(dx) < m && Math.abs(dy) < m) { const d = Math.hypot(dx, dy); if (d < m) { const nx = d > 0.001 ? dx / d : 1, ny = d > 0.001 ? dy / d : 0, o = (m - d) / 2;
              // the one nearer the pusher gives way less
              a.x -= nx * o; a.y -= ny * o; b.x += nx * o; b.y += ny * o; } } } }
      for (const a of tokens) { if (a.fall) continue; a.x = Math.max(20 + TRR, Math.min(340 - TRR, a.x)); if (a.y < front + TRR) a.y = front + TRR; if (noCross && a.keep && a.y > EDGE - 2) a.y = EDGE - 2; if (a.tease && a.y > EDGE + 1.5) a.y = EDGE + 1.5; }
    }
  }

  function Dropper(host, o) {
    const t = o.theme, root = o.root; host.classList.add('ig-dropper');
    const prizes = (o.prizes && o.prizes.length) ? o.prizes : [{ i: 0, prize: 'WIN', icon: '⭐', cash: 0 }];
    const F = frame(host, o, `<div class="igd-wrap"><canvas class="igd-a"></canvas><div class="igd-3d"><canvas class="igd-b"></canvas><i class="igd-gloss"></i></div></div>`, 'Drop the coin – and watch where it lands');
    const SP = 250, ca = F.play.querySelector('.igd-a'), cb = F.play.querySelector('.igd-b'), a = ca.getContext('2d'), c = cb.getContext('2d'), d = DPR();
    ca.width = DW * d; ca.height = SP * d; cb.width = DW * d; cb.height = (DH - SP) * d; a.setTransform(d, 0, 0, d, 0, 0); c.setTransform(d, 0, 0, d, 0, -SP * d);
    const msg = F.msg;
    const tokText = p => { if (p.cash) return gbp(p.cash); const m = String(p.prize || '').match(/£[\d,.]+[kK]?/); if (m) return m[0]; return String(p.prize || 'WIN').split(/\s+/)[0].slice(0, 6).toUpperCase(); };
    const emo = p => isImg(p.icon) ? '⭐' : (p.icon || '⭐');
    const rank = p => { const top = topPrize(prizes); return top && p.i === top.i ? 'top' : p.cash ? 'cash' : 'item'; };
    // ---- static scenery, drawn once onto one tall canvas and then split into the board (top) and the tilted plate (bottom)
    const full = document.createElement('canvas'); full.width = DW * d; full.height = DH * d; const b = full.getContext('2d'); b.setTransform(d, 0, 0, d, 0, 0);
    (() => { const gr = b.createLinearGradient(0, 0, 0, 270); gr.addColorStop(0, '#2a0f5e'); gr.addColorStop(0.6, '#150b3d'); gr.addColorStop(1, '#0a0724'); b.fillStyle = gr; b.fillRect(0, 0, DW, DH);
      for (let k = 0; k < 80; k++) { b.globalAlpha = rnd(0.12, 0.5); b.fillStyle = pick(['#fff', '#8fb4ff', '#ff8fb0', '#ffe28a']); b.fillRect(rnd(10, DW - 10), rnd(24, 240), 1.4, 1.4); } b.globalAlpha = 1;
      b.strokeStyle = 'rgba(120,90,255,.18)'; b.lineWidth = 2; for (let k = 1; k < 5; k++) { b.beginPath(); b.arc(180, 120, 30 + k * 34, 0, TAU); b.stroke(); }
      b.save(); b.shadowColor = '#ff2d7a'; b.shadowBlur = 14; b.strokeStyle = '#ff4f95'; b.lineWidth = 3; b.beginPath(); b.moveTo(8, 56); b.quadraticCurveTo(8, 12, 70, 10); b.lineTo(290, 10); b.quadraticCurveTo(352, 12, 352, 56); b.stroke(); b.restore();
      b.fillStyle = goldGrad(b, 0, 0, 0, 36); b.font = '400 14px "Russo One", Inter, sans-serif'; b.textAlign = 'center'; b.textBaseline = 'middle'; b.fillText('SHEPPEY ELITE  •  COIN DROPPER', 180, 28);
      b.save(); b.shadowColor = '#2fd8ff'; b.shadowBlur = 10; b.strokeStyle = '#59e0ff'; b.lineWidth = 3; b.lineCap = 'round'; DWORLD.segs.forEach(s => { b.beginPath(); b.moveTo(s.x1, s.y1); b.lineTo(s.x2, s.y2); b.stroke(); }); b.restore();
      b.fillStyle = 'rgba(255,72,140,.55)'; [[8, 150, 50, 190], [352, 150, 310, 190]].forEach(([x1, y1, x2, y2]) => { b.beginPath(); b.moveTo(x1, y1); b.lineTo(x2, y2); b.lineTo(x1, y2); b.closePath(); b.fill(); });
      // pins and bumpers (unlit) – baked in so only a lit bumper costs anything while playing
      DWORLD.circles.forEach(q => { if (q.kick) { b.save(); b.shadowColor = '#ff2d7a'; b.shadowBlur = 8; const g = b.createRadialGradient(q.x - 5, q.y - 6, 2, q.x, q.y, q.r); g.addColorStop(0, '#ff8fb8'); g.addColorStop(0.6, '#e02068'); g.addColorStop(1, '#6a0b3a'); b.fillStyle = g; b.beginPath(); b.arc(q.x, q.y, q.r, 0, TAU); b.fill(); b.restore();
          b.strokeStyle = '#ffd84d'; b.lineWidth = 2.5; b.beginPath(); b.arc(q.x, q.y, q.r - 3.5, 0, TAU); b.stroke(); b.font = `${q.r * 1.05}px "Apple Color Emoji","Segoe UI Emoji",sans-serif`; b.textAlign = 'center'; b.textBaseline = 'middle'; b.fillStyle = '#fff'; b.fillText('🎁', q.x, q.y + 1); }
        else { b.save(); b.fillStyle = '#cfd6ff'; b.shadowColor = '#7aa0ff'; b.shadowBlur = 4; b.beginPath(); b.arc(q.x, q.y, q.r, 0, TAU); b.fill(); b.restore(); } });
      // cabinet + steel plate with chrome rails, coin slot, front lip and the prize tray
      const cg = b.createLinearGradient(0, 250, 0, DH); cg.addColorStop(0, '#15102c'); cg.addColorStop(1, '#07061a'); b.fillStyle = cg; b.fillRect(0, 250, DW, DH - 250);
      b.fillStyle = 'rgba(255,216,77,.25)'; b.fillRect(150, 248, 60, 18); b.fillStyle = '#ffd84d'; b.font = '900 9px Inter, sans-serif'; b.textAlign = 'center'; b.fillText('COIN SLOT', 180, 258);
      b.strokeStyle = '#59e0ff'; b.lineWidth = 3; [150, 210].forEach(x => { b.beginPath(); b.moveTo(x, 248); b.lineTo(x, 268); b.stroke(); });
      const pl = b.createLinearGradient(0, 268, 0, EDGE); pl.addColorStop(0, '#5d647a'); pl.addColorStop(0.5, '#a3abbf'); pl.addColorStop(1, '#8a92a8'); b.fillStyle = pl; b.fillRect(20, 268, 320, EDGE - 268);
      b.globalAlpha = 0.12; for (let k = 0; k < 320; k += 3) { b.fillStyle = k % 6 ? '#fff' : '#000'; b.fillRect(20 + k, 268, 1, EDGE - 268); } b.globalAlpha = 1;
      [[0, 20], [340, 20]].forEach(([x, w]) => { const rg = b.createLinearGradient(x, 0, x + w, 0); rg.addColorStop(0, '#3a3f55'); rg.addColorStop(0.5, '#e8ecf6'); rg.addColorStop(1, '#4a5069'); b.fillStyle = rg; b.fillRect(x, 266, w, EDGE - 266);
        for (let y = 280; y < EDGE - 6; y += 20) { b.fillStyle = (y / 20 | 0) % 2 ? '#ffd84d' : '#ff5a8a'; b.beginPath(); b.arc(x + w / 2, y, 3, 0, TAU); b.fill(); } });
      b.fillStyle = goldGrad(b, 0, EDGE, DW, EDGE + 8); b.fillRect(0, EDGE, DW, 8); for (let k = 0; k < DW; k += 16) { b.fillStyle = '#111'; b.fillRect(k, EDGE + 1, 8, 6); }
      const tg = b.createLinearGradient(0, EDGE + 8, 0, DH - 14); tg.addColorStop(0, '#1b1840'); tg.addColorStop(1, '#2a2460'); b.fillStyle = tg; b.fillRect(14, EDGE + 14, DW - 28, DH - EDGE - 30); b.strokeStyle = '#ffd84d'; b.lineWidth = 2.5; b.strokeRect(14, EDGE + 14, DW - 28, DH - EDGE - 30);
      b.fillStyle = 'rgba(255,216,77,.8)'; b.font = '400 10px "Russo One", Inter, sans-serif'; b.fillText('PRIZE TRAY', 180, DH - 24);
      for (let k = 0; k < 19; k++) { b.fillStyle = k % 2 ? '#ffd84d' : '#ff5a8a'; b.beginPath(); b.arc(10 + k * 19.6, DH - 8, 3, 0, TAU); b.fill(); } })();

    // ---- pre-drawn coin / token sprites (drawing gradients for 50 coins every frame is what makes phones lag)
    const sc = {};
    const sprite = (key, r, fn) => sc[key] || (sc[key] = (() => { const m = Math.ceil(r + 7), cv = document.createElement('canvas'); cv.width = cv.height = m * 2 * d; const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, m * d, m * d); fn(g); return { cv, m }; })());
    const COPPER = ['#e0a070', '#c77b4a', '#6a3515'], GOLDC = ['#fff0b8', '#e0b030', '#7a5810'], SILV = ['#f2f4fa', '#b4bccd', '#58607a'];
    // a coin seen from above with a visible rim thickness and a soft shadow, so the pile reads as solid metal
    const plainSpr = (m, ri) => sprite('p' + m[1] + ri, TRR, g => { const r = TRR; g.fillStyle = 'rgba(0,0,0,.34)'; g.beginPath(); g.ellipse(2.5, 5.5, r, r * 0.95, 0, 0, TAU); g.fill();
      g.fillStyle = m[2]; g.beginPath(); g.arc(0, 2.6, r, 0, TAU); g.fill(); const gr = g.createRadialGradient(-r * 0.35, -r * 0.4, 1, 0, 0, r); gr.addColorStop(0, m[0]); gr.addColorStop(0.55, m[1]); gr.addColorStop(1, mix(m[1], -0.35)); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(40,20,5,.5)'; g.lineWidth = 1; g.beginPath(); g.arc(0, 0, r - 2.6, 0, TAU); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.arc(0, 0, r - 0.6, Math.PI * 1.05, Math.PI * 1.7); g.stroke();
      g.rotate(ri * 1.05); g.fillStyle = 'rgba(50,25,8,.38)'; g.fillRect(-1.2, -5.5, 2.4, 11); g.fillRect(-5.5, -1.2, 11, 2.4); });
    // every prize token is a mystery 🎁 – what's inside is only revealed when it drops into the tray
    const EMOF = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    const prizeSpr = () => sprite('gift', TRR, g => { const r = TRR, col = ['#ffe9f4', '#ff3d8b', '#7a1fff'];
      g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.ellipse(2.5, 6, r, r * 0.95, 0, 0, TAU); g.fill(); g.fillStyle = mix(col[1], -0.5); g.beginPath(); g.arc(0, 3, r, 0, TAU); g.fill();
      const gr = g.createLinearGradient(-r, -r, r, r); gr.addColorStop(0, '#fff4c2'); gr.addColorStop(0.5, '#e0a21a'); gr.addColorStop(1, mix('#e0a21a', -0.4)); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
      const ig = g.createRadialGradient(-3, -4, 1, 0, 0, r - 3.4); ig.addColorStop(0, '#b05cff'); ig.addColorStop(1, col[2]); g.fillStyle = ig; g.beginPath(); g.arc(0, 0, r - 3.4, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 1; g.beginPath(); g.arc(0, 0, r - 3.4, 0, TAU); g.stroke();
      g.font = `${r * 1.15}px ${EMOF}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🎁', 0, 1.5); });
    const faceSpr = () => sprite('face', DR, g => { const r = DR; g.fillStyle = '#8a6514'; g.beginPath(); g.arc(0, 1.5, r, 0, TAU); g.fill(); g.fillStyle = goldGrad(g, -r, -r, r, r); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(110,79,14,.8)'; g.lineWidth = 1; g.beginPath(); g.arc(0, 0, r * 0.72, 0, TAU); g.stroke(); g.fillStyle = 'rgba(110,79,14,.85)'; g.font = `900 ${r * 1.05}px Inter, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('£', 0, 1); });
    const stamp2 = (g, s, x, y, k = 1, sx = 1) => { const w = s.m * 2 * k; g.drawImage(s.cv, x - w * sx / 2, y - w / 2, w * sx, w); };
    const plain = (x, y) => { const m = pick([COPPER, COPPER, COPPER, GOLDC, SILV]); return { x, y, m, ri: rint(0, 5) }; };

    // ---- state
    const st = { toks: [], front: HOME, coins: [], parts: [], hang: true, glow: false, landed: 0, lastClack: 0 };
    const COLS = 9, ROWS = 5, cellX = (k, ro) => 180 + (k - 4) * 33 + (ro % 2 ? 7 : -7), cellY = ro => EDGE - 18 - ro * 31;
    const layout = (r, pure) => { const win = r && r.win ? (prizes.find(p => p.i === r.win.i) || r.win) : null, pool = shuffle(prizes.slice()), toks = [];
      for (let ro = 0; ro < ROWS; ro++) for (let k = 0; k < COLS; k++) toks.push(plain(cellX(k, ro) + rnd(-1, 1), cellY(ro) + rnd(-1, 1)));
      const at = (ro, k) => toks[ro * COLS + k], setP = (tk, p, keep) => { tk.p = p; tk.keep = keep; };
      if (win && !pure) { const w = at(rint(0, 1), rint(2, 6)); setP(w, win, false); w.win = true; [3, 4, 3, 4, 3].forEach((ro, n) => { const tk = at(ro, (n * 2 + rint(0, 1)) % COLS); if (!tk.p) setP(tk, pool[n % pool.length], true); }); }
      else if (pure) { [2, 3, 3, 4, 4, 3, 4, 2].forEach((ro, n) => { const tk = at(ro, (n * 2 + rint(0, 1)) % COLS); if (!tk.p) setP(tk, pool[n % pool.length], true); }); }
      else { if (r && r.ticket && Math.random() < 0.4) { const tz = at(0, rint(3, 5)); setP(tz, pool[0], false); tz.tease = true; } else setP(at(1, rint(2, 6)), pool[0], true); [2, 3, 3, 4, 4].forEach((ro, n) => { const tk = at(ro, (n * 2 + rint(0, 1)) % COLS); if (!tk.p) setP(tk, pool[(n + 1) % pool.length], true); }); }
      st.toks = toks; st.front = HOME; st.coins = []; st.parts = []; st.hang = true; st.glow = false; st.landed = 0; };
    // ---- drawing
    const drawCoinOn = (g, x, y, r, ph) => { const s = faceSpr(), sx = Math.max(0.14, Math.abs(Math.cos(ph))); stamp2(g, s, x, y, r / DR, sx); };
    const draw = () => { a.clearRect(0, 0, DW, SP); c.clearRect(0, SP, DW, DH - SP); a.drawImage(full, 0, 0, DW * d, SP * d, 0, 0, DW, SP); c.drawImage(full, 0, SP * d, DW * d, (DH - SP) * d, 0, SP, DW, DH - SP);
      DWORLD.circles.forEach(q => { if (q.lit > 0) { a.save(); a.globalCompositeOperation = 'lighter'; const gl = a.createRadialGradient(q.x, q.y, 2, q.x, q.y, q.r + 14); gl.addColorStop(0, `rgba(255,230,140,${0.7 * q.lit})`); gl.addColorStop(1, 'rgba(255,60,140,0)'); a.fillStyle = gl; a.beginPath(); a.arc(q.x, q.y, q.r + 14, 0, TAU); a.fill(); a.restore(); } });
      if (st.hang) drawCoinOn(a, 180, 36, DR, 0);
      // coins and tokens on the plate
      const nowD = performance.now(); for (const tk of st.toks) { if (tk.fall) continue; const k = tk.pop !== undefined && tk.pop < 1 ? Math.max(0.05, tk.pop) : 1, hg = tk.hang && tk.p;
        if (hg) { c.save(); c.globalCompositeOperation = 'lighter'; const gp = 0.45 + 0.3 * Math.sin(nowD / 90), gl = c.createRadialGradient(tk.x, tk.y, 4, tk.x, tk.y, 30); gl.addColorStop(0, `rgba(255,140,60,${gp})`); gl.addColorStop(1, 'rgba(255,80,0,0)'); c.fillStyle = gl; c.beginPath(); c.arc(tk.x, tk.y, 30, 0, TAU); c.fill(); c.restore(); }
        stamp2(c, tk.p ? prizeSpr(tk.p) : plainSpr(tk.m, tk.ri), tk.x + (hg ? Math.sin(nowD / 38) * 1.3 : 0), tk.y + (hg ? Math.abs(Math.sin(nowD / 55)) * 1.8 : 0), k);
        if (tk.win && st.glow) { c.save(); c.globalCompositeOperation = 'lighter'; const gl = c.createRadialGradient(tk.x, tk.y, 4, tk.x, tk.y, 34); gl.addColorStop(0, 'rgba(255,220,100,.7)'); gl.addColorStop(1, 'rgba(255,200,0,0)'); c.fillStyle = gl; c.beginPath(); c.arc(tk.x, tk.y, 34, 0, TAU); c.fill(); c.restore(); } }
      // pusher: chrome face with a hazard strip, piston arms, and the shadow it throws on the pile
      const f = st.front, pg = c.createLinearGradient(0, f - 32, 0, f); pg.addColorStop(0, '#f4f6fc'); pg.addColorStop(0.5, '#a8b0c6'); pg.addColorStop(1, '#585f78');
      const sh = c.createLinearGradient(0, f, 0, f + 22); sh.addColorStop(0, 'rgba(0,0,0,.45)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = sh; c.fillRect(20, f, 320, 22);
      c.fillStyle = '#2e3248'; c.fillRect(30, 250, 12, f - 250); c.fillRect(318, 250, 12, f - 250);
      c.fillStyle = pg; c.fillRect(20, f - 30, 320, 30); c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(20, f - 30, 320, 2.5); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(20, f - 4, 320, 4);
      for (let k = 20; k < 340; k += 20) { c.fillStyle = (k / 20) % 2 ? '#ffd84d' : '#15151f'; c.fillRect(k, f - 11, 20, 6); }
      // coins in flight (board + slot + plate)
      for (const cn of st.coins) { if (cn.delay > 0 || cn.done) continue; const rr = DR * (cn.s || 1); drawCoinOn(a, cn.x, cn.y, rr, cn.ph); drawCoinOn(c, cn.x, cn.y, rr, cn.ph); }
      // tokens falling into the tray get bigger as they come towards you
      for (const tk of st.toks) { if (!tk.fall) continue; const fl = tk.fall, z = 1 + Math.min(0.5, Math.max(0, fl.y - EDGE) / 140); c.save(); c.globalAlpha = 0.3; c.fillStyle = '#000'; c.beginPath(); c.ellipse(fl.x + 4, Math.max(fl.y, EDGE + 20) + 16, TRR, TRR * 0.4, 0, 0, TAU); c.fill(); c.restore(); stamp2(c, tk.p ? prizeSpr(tk.p) : plainSpr(tk.m, tk.ri), fl.x, fl.y, z); }
      for (const q of st.parts) { const g = q.y < SP ? a : c; g.globalAlpha = Math.max(0, q.l / 40); g.fillStyle = q.c; g.beginPath(); g.arc(q.x, q.y, q.s, 0, TAU); g.fill(); g.globalAlpha = 1; } };
    const burstAt = (x, y, n, cols) => { for (let k = 0; k < n; k++) st.parts.push({ x, y, vx: rnd(-3, 3), vy: rnd(-5, -0.5), s: rnd(1.5, 3.4), l: rint(26, 40), c: pick(cols) }); };
    let raf = 0, dead = false, rep = null, SPD = 1;
    // coins: each one falls through the pinball board, drops from the slot onto the plate in front of the pusher and joins the pile
    const spawnCoin = (delay, spread) => st.coins.push({ x: rnd(120, 240), y: 36, vx: rnd(-50, 50), vy: 0, ph: 0, stage: 0, delay, t: 0, slow: 0, spread });
    const tickCoins = dt => { const sp = SPD; for (const cn of st.coins) { if (cn.done) continue; if (cn.delay > 0) { cn.delay -= dt; continue; }
        if (cn.stage === 0) { const n = Math.ceil(dt * sp / (1 / 120)); for (let k = 0; k < n; k++) dropStep(cn, dt * sp / n, q => { q.lit = 1; const now = performance.now(); if (!q.kick && now - (q.hitAt || 0) > 90) { q.hitAt = now; burstAt(q.x, q.y, 2, ['#fff', '#bfe0ff']); } if (now - st.lastClack > 38) { st.lastClack = now; q.kick ? (Snd.bumper(), buzz(8)) : Snd.beep(8 - Math.round((q.y - 50) / 24)); if (q.kick) burstAt(q.x, q.y, 5, ['#ffd84d', '#ff8fb8', '#fff']); } });
          cn.t += dt * sp; if (Math.hypot(cn.vx, cn.vy) < 16 && cn.y > 100 && cn.y < 246) { cn.slow += dt; if (cn.slow > 0.5) { cn.vx += cn.x > 180 ? -90 : 90; cn.vy -= 60; cn.slow = 0; } } else cn.slow = 0;
          if (cn.t > 9 && cn.y < 246) { cn.x += (180 - cn.x) * 0.15; cn.y += 3; cn.vx = 0; cn.vy = 80; }
          if (cn.y >= 264) { cn.stage = 1; cn.vy = 160; cn.tx = cn.spread ? rnd(50, 310) : 180 + rnd(-6, 6); cn.y0 = cn.y; } }
        else { cn.vy += 900 * dt * sp; cn.y += cn.vy * dt * sp; cn.x += (cn.tx - cn.x) * 0.25; const ty = st.front + 17; cn.s = 1 + 0.45 * Math.min(1, (cn.y - 248) / (ty - 248));
          if (cn.y >= ty) { cn.done = 1; st.landed++; const nt = plain(cn.x, ty); nt.m = GOLDC; st.toks.push(nt); if (performance.now() - st.lastClack > 60) { st.lastClack = performance.now(); Snd.clack(); } } } }
      if (st.coins.length && st.coins.every(cn => cn.done)) st.coins = []; };
    const frameLoop = fn => new Promise(res => { let last = performance.now(); const step = now => { if (dead) return res(); const dt = Math.min(0.05, (now - last) / 1000); last = now; DWORLD.circles.forEach(q => { if (q.lit > 0) q.lit = Math.max(0, q.lit - dt * 4); });
        st.parts.forEach(q => { q.x += q.vx; q.y += q.vy; q.vy += 0.25; q.l--; }); st.parts = st.parts.filter(q => q.l > 0); for (const tk of st.toks) if (tk.pop !== undefined && tk.pop < 1) tk.pop += dt * 4; if (st.coins.length) tickCoins(dt);
        const done = fn(dt); draw(); if (done) res(); else raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step); });
    layout({}); draw();
    const waitLanded = n => frameLoop(() => st.landed >= n);
    // the pusher sweeps forward and back; wins fall, everything else is held back at the lip
    async function sweep(A, T, fast) { let el = 0, nPlain = 0, nPrize = 0; if (!fast) Snd.whirr(T + 0.4); const winners = st.toks.filter(x => x.win && !x.fall);
      const teasers = st.toks.filter(x => x.tease && !x.fall), HANG = fast ? 0 : 0.84; let lastCreak = 0;
      await frameLoop(dt => { el += dt; const u = Math.min(1, el / T), e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2; st.front = HOME + A * e; pileStep(st.toks, st.front, true);
        winners.forEach(w => { if (!w.fall && u > 0.55 && w.y < EDGE + 2) w.y += Math.min(1.6, ((u < HANG ? EDGE + 1.5 : EDGE + 4)) - w.y); });
        teasers.forEach(w => { if (u > 0.5 && w.y < EDGE + 1.5) w.y += Math.min(1.4, EDGE + 1.5 - w.y); });
        const hanging = st.toks.filter(x => !x.fall && x.p && x.y > EDGE - 1); hanging.forEach(x => { x.hang = 1; }); const nowT = performance.now(); if (hanging.length && nowT - lastCreak > 150) { lastCreak = nowT; Snd.tick(); }
        for (const tk of st.toks) { if (tk.fall || tk.y <= EDGE) continue; if (tk.p && !tk.win) continue; if (tk.win && u < HANG) continue; tk.fall = { x: tk.x, y: tk.y, vy: 40 + A, vx: rnd(-14, 14) }; if (tk.p) { nPrize++; Snd.thud(); buzz(30); } else { nPlain++; if (nPlain < 6) Snd.clack(); } }
        for (const tk of st.toks) { const fl = tk.fall; if (!fl || fl.done) continue; fl.vy += 700 * dt; fl.y += fl.vy * dt; fl.x += fl.vx * dt; const floor = 500 + (tk.p ? 6 : rnd(-10, 14)); if (fl.y >= floor) { fl.y = floor; if (fl.vy > 120) { fl.vy *= -0.3; fl.vx *= 0.4; Snd.clack(); } else { fl.done = 1; fl.vy = 0; fl.vx = 0; } } }
        if (u >= 1) winners.forEach(w => { if (!w.fall) { w.y = Math.min(w.y, EDGE + 1); w.fall = { x: w.x, y: w.y, vy: 60, vx: rnd(-10, 10) }; nPrize++; Snd.thud(); } });
        return u >= 1 && st.toks.every(tk => !tk.fall || tk.fall.done); });
      return { nPlain, nPrize, winners }; }
    const retract = async fast => { let back = 0; const f0 = st.front; await frameLoop(dt => { back += dt; const u = Math.min(1, back / (fast ? 0.3 : 0.8)); st.front = f0 + (HOME - f0) * u; return u >= 1; }); };
    // ---- the pile is topped up behind the pusher, and prize tokens are swapped around so only this sweep's winners are in reach
    const live = () => st.toks.filter(x => !x.fall), dist = x => EDGE - x.y;
    const swapPos = (p, q) => { [p.x, q.x] = [q.x, p.x]; [p.y, q.y] = [q.y, p.y]; };
    function prep(wins, A) { const reach = A + 8; for (const x of st.toks) x.win = false;
      const L = live(), isP = x => x.p, plains = () => L.filter(x => !x.p);
      L.filter(x => x.p && dist(x) < reach + 6).forEach(x => { const q = plains().filter(z => dist(z) > reach + 36).sort(() => Math.random() - 0.5)[0]; if (q) swapPos(x, q); else { x.p = null; x.m = COPPER; x.ri = 0; } });
      wins.forEach(w => { const used = L.filter(x => x.win); const cand = L.filter(x => x.p && x.p.i === w.i && !x.win).sort((u, v) => dist(u) - dist(v))[0]; const zone = plains().filter(z => dist(z) > 14 && dist(z) < 48 && !z.win).sort(() => Math.random() - 0.5)[0];
        if (cand && zone) { swapPos(cand, zone); cand.win = true; cand.keep = false; } else if (zone) { zone.p = w; zone.win = true; zone.keep = false; } else if (cand) { cand.win = true; cand.keep = false; } });
      L.filter(x => x.p && !x.win).forEach(x => { x.keep = true; }); }
    function refill() { const L = live(); let n = 0; for (let ro = 0; ro < ROWS; ro++) for (let k = 0; k < COLS; k++) { const x = cellX(k, ro), y = cellY(ro); if (y < st.front + TRR + 36) continue; if (L.some(q => Math.hypot(q.x - x, q.y - y) < 29)) continue;
        const tk = plain(x, y); tk.pop = 0; if (ro >= 3 && Math.random() < 0.12) { tk.p = pick(prizes); tk.keep = true; } st.toks.push(tk); L.push(tk); n++; }
      const gone = st.toks.filter(x => x.fall); if (gone.length > 30) { const drop = new Set(gone.slice(0, gone.length - 30)); st.toks = st.toks.filter(x => !drop.has(x)); } return n; }

    // 🎁 reveal: the gift shakes, bursts open and shows what's inside (tap to carry on)
    const giftReveal = (list, quick) => new Promise(res => { if (!list.length) return res();
      const P = list.map(w => Object.assign({}, prizes.find(p => p.i === w.i) || {}, w)), one1 = P.length === 1, v = p => p.cash ? (p.credit ? gbp(p.cash) + ' site credit' : gbp(p.cash) + ' cash') : p.value ? `Worth ${gbp(p.value)}` : '';
      const ov = document.createElement('div'); ov.className = 'igd-rv' + (one1 ? '' : ' many');
      ov.innerHTML = `<div class="igd-rv-rays"></div><div class="igd-rv-box"><div class="igd-rv-gift">🎁</div><div class="igd-rv-in">${one1 ? `<div class="igd-rv-ic">${iconHTML(P[0].icon || '⭐')}</div><small>YOU'VE WON</small><b>${esc(P[0].prize)}</b>${v(P[0]) ? `<em>${v(P[0])}</em>` : ''}${P[0].alt ? `<i class="igd-rv-alt">or take ${gbp(P[0].alt)} cash – choose in My account</i>` : ''}`
        : `<small>${P.length} GIFTS OPENED</small>${P.slice(0, 3).map(p => `<div class="igd-rv-row">${iconHTML(p.icon || '⭐')}<b>${esc(p.prize)}</b></div>`).join('')}${P.length > 3 ? `<i class="igd-rv-alt">+ ${P.length - 3} more</i>` : ''}`}</div><span class="igd-rv-tap">Tap to continue</span></div>`;
      F.play.appendChild(ov); let done = false; const close = () => { if (done) return; done = true; ov.classList.add('out'); setTimeout(() => { ov.remove(); res(); }, 260); };
      const T0 = quick ? 450 : 1100; for (let k = 0; k < (quick ? 3 : 7); k++) setTimeout(() => !done && Snd.tick(), k * (T0 / (quick ? 3 : 7)));
      setTimeout(() => { if (done) return; ov.classList.add('open'); one1 && !quick ? Snd.big() : Snd.win(); buzz([30, 40, 60]); coins(root, t, quick ? 14 : 30); }, T0);
      setTimeout(() => ov.addEventListener('click', close), T0 + 300); setTimeout(close, T0 + (quick ? 1700 : 3800)); });
    async function one(r, fast) {
      F.start(r); msg.textContent = fast ? '' : 'Dropping the coin…'; msg.className = 'ign-msg'; layout(r); SPD = fast ? 2.2 : 1; draw(); Snd.whoosh(); st.hang = false; spawnCoin(0);
      await waitLanded(1); buzz(15); Snd.thud(); msg.textContent = fast ? '' : 'The pusher moves…'; await sleep(fast ? 100 : 400);
      const res = await sweep(r.win ? 76 : 42, fast ? 0.8 : (r.win ? 2.4 : 2.0), fast); const winTk = res.winners[0];
      rep = { win: !!r.win, winnerFell: !!(winTk && winTk.fall), otherPrizeFell: st.toks.some(tk => tk.fall && tk.p && !tk.win) };
      if (r.win) { st.glow = true; const w = winTk && winTk.fall ? winTk.fall.x : 180; Snd.coin(); burstAt(w, 500, 28, ['#ffd84d', '#fff', t.win || '#22d36b']); if (!fast) { const rc = cb.getBoundingClientRect(); coins(root, t, 14, rc.left + w / DW * rc.width, rc.top + rc.height * 0.85); } msg.textContent = 'A 🎁 dropped – opening it…'; msg.className = 'ign-msg win'; await sleep(fast ? 150 : 500); await giftReveal([r.win], fast); msg.textContent = winText(r.win) + '!'; }
      else if (st.toks.some(x => x.tease && x.hang && !x.fall)) { Snd.lose(); buzz([20, 60, 20]); msg.textContent = 'Sooo close! 😱 The 🎁 is hanging over the edge…'; msg.className = 'ign-msg lose'; }
      else { Snd.stop(); msg.textContent = res.nPlain ? 'Only coppers fell – no prize token' : 'So close – nothing fell'; msg.className = 'ign-msg lose'; }
      F.end(r); await sleep(fast ? 300 : 900); await retract(fast); await sleep(fast ? 120 : 450); return r;
    }
    // drop all, like a real machine: coins pour in 250 at a time and pile up in front of the pusher, then it pushes; repeat.
    // About 22 coins per wave are actually animated (each stands for a share of the 250), the pile keeps what lands so it
    // builds up towards the edge, later waves speed up, and "Skip" jumps straight to the results.
    async function dropAll(R) {
      layout({}, true); draw(); st.hang = false; const N = R.length, WAVE = 250, waves = []; for (let i = 0; i < N; i += WAVE) waves.push(R.slice(i, i + WAVE));
      const nf = n => n.toLocaleString('en-GB'); let skip = false, done = 0, wonN = 0, revealed = 0; rep = { batch: [] };
      const sk = waves.length > 2 ? Object.assign(document.createElement('button'), { type: 'button', className: 'igd-skip', textContent: '⏩ Skip to results' }) : null; if (sk) { sk.onclick = () => { skip = true; sk.disabled = true; sk.textContent = 'Skipping…'; }; F.play.appendChild(sk); }
      for (let wi = 0; wi < waves.length && !skip; wi++) { const g = waves[wi], quick = wi >= 3; SPD = wi < 3 ? 2 : wi < 8 ? 2.6 : 3.2;
        const V = Math.min(g.length, 22); st.landed = 0; Snd.whoosh(); for (let k = 0; k < V; k++) spawnCoin(k * (quick ? 0.035 : 0.06), true);
        msg.textContent = `🪙 Dropping ${nf(g.length)} coins…  ${nf(done + g.length)} / ${nf(N)}`; msg.className = 'ign-msg'; F.start(g[g.length - 1]);
        await waitLanded(Math.ceil(V * 0.8)); if (skip) break; done += g.length; // stragglers keep falling while it pushes
        const W = g.filter(r => r.win), wins = W.slice(0, 5).map(r => prizes.find(p => p.i === r.win.i) || r.win), A = wins.length ? 74 : 46;
        msg.textContent = `The pusher moves…  ${nf(done)} / ${nf(N)}`; prep(wins, A); await sleep(quick ? 40 : 120);
        const res = await sweep(A, (wins.length ? 1.2 : 0.85) / (quick ? 1.4 : 1), quick); wonN += W.length; rep.batch.push({ n: wins.length, fell: res.winners.filter(x => x.fall).length, other: st.toks.some(x => x.fall && x.p && !x.win && !x.was), nPrize: res.nPrize });
        if (W.length) { st.glow = true; Snd.coin(); res.winners.filter(x => x.fall).forEach(x => burstAt(x.fall.x, 500, 10, ['#ffd84d', '#fff', t.win || '#22d36b'])); msg.textContent = `🎁 ${W.length} gift${W.length > 1 ? 's' : ''} dropped!  ${nf(wonN)} so far`; msg.className = 'ign-msg win'; F.end(W[W.length - 1]);
          if (revealed < 3 && !skip) { revealed++; await sleep(200); await giftReveal(W.map(r => r.win), true); } else await sleep(quick ? 200 : 380); }
        else { Snd.stop(); msg.textContent = res.nPlain ? `Coppers fell – no gift  ${nf(done)} / ${nf(N)}` : `Nothing fell – it's piling up…  ${nf(done)} / ${nf(N)}`; msg.className = 'ign-msg lose'; await sleep(quick ? 120 : 300); }
        st.glow = false; st.toks.forEach(x => { if (x.fall && x.p) x.was = true; x.hang = 0; });
        // keep the pile big but not endless: trim the coins furthest back (they're hidden by the pusher anyway)
        const L = st.toks.filter(x => !x.fall && !x.p); if (L.length > 95) { const cut = new Set(L.sort((u, v) => u.y - v.y).slice(0, L.length - 95)); st.toks = st.toks.filter(x => !cut.has(x)); }
        await retract(quick || wi === waves.length - 1); refill(); }
      if (sk) sk.remove(); SPD = 1;
      wonN = R.filter(r => r.win).length; await sleep(200); await summary(root, t, R); msg.textContent = wonN ? `${nf(wonN)} instant win${wonN > 1 ? 's' : ''} from ${nf(N)} coins!` : `${nf(N)} coins dropped – no wins this time`; msg.className = 'ign-msg ' + (wonN ? 'win' : 'lose'); }
    return { mode: 'batch', labels: { one: '🪙 Drop 1', all: '🪙 Drop all' }, play: (R, auto) => (R.length > 1 && !auto) ? dropAll(R) : finishAll(R, t, o, root, one, auto), get rep() { return rep; }, destroy() { dead = true; cancelAnimationFrame(raf); } };
  }

  // =====================================================================================
  // CLAW GRABBER – steer the claw with ◀ ▶ (or tap/drag in the machine), hit GRAB and watch it carry a prize to the chute.
  // The result is already decided by the ticket; the claw just shows it. Filled with teddies, gift boxes, prize capsules
  // (each prize's own photo or icon inside) or a mix – set per competition.
  const CLAW_FILLS = ['mix', 'bears', 'boxes', 'capsules'];
  const BEAR_COLS = ['#b07a4a', '#e6cba2', '#f0a6c1', '#8db6e6', '#c8c0b6', '#7a5232', '#f4e1c1', '#a7d8b8'];
  const spriteCanvas = S => { const cv = document.createElement('canvas'), d = DPR(); cv.width = cv.height = Math.ceil(S * d); const c = cv.getContext('2d'); c.scale(d, d); return { cv, c }; };
  function bearSprite(r, col) {
    const S = r * 2.8, { cv, c } = spriteCanvas(S), x = S / 2, y = S / 2 + r * 0.1, lt = mix(col, 0.5), ink = '#1b120c';
    const blob = (cx, cy, rx, ry, f, rot = 0) => { const g = c.createRadialGradient(cx - rx * 0.4, cy - ry * 0.45, Math.max(1, rx * 0.1), cx, cy, Math.max(rx, ry) * 1.15);
      g.addColorStop(0, mix(f, 0.32)); g.addColorStop(0.65, f); g.addColorStop(1, mix(f, -0.38)); c.fillStyle = g; c.beginPath(); c.ellipse(cx, cy, rx, ry, rot, 0, TAU); c.fill(); };
    c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = r * 0.25; c.shadowOffsetY = r * 0.12;
    blob(x, y + r * 0.62, r * 0.78, r * 0.68, col); c.shadowColor = 'transparent';
    blob(x, y + r * 0.7, r * 0.42, r * 0.4, lt); // tummy
    blob(x - r * 0.72, y + r * 0.45, r * 0.24, r * 0.4, col, 0.5); blob(x + r * 0.72, y + r * 0.45, r * 0.24, r * 0.4, col, -0.5); // arms
    blob(x - r * 0.42, y + r * 1.18, r * 0.3, r * 0.22, col); blob(x + r * 0.42, y + r * 1.18, r * 0.3, r * 0.22, col); // feet
    blob(x - r * 0.42, y + r * 1.2, r * 0.16, r * 0.12, lt); blob(x + r * 0.42, y + r * 1.2, r * 0.16, r * 0.12, lt);
    blob(x - r * 0.52, y - r * 0.78, r * 0.25, r * 0.25, col); blob(x + r * 0.52, y - r * 0.78, r * 0.25, r * 0.25, col); // ears
    blob(x - r * 0.52, y - r * 0.76, r * 0.13, r * 0.13, lt); blob(x + r * 0.52, y - r * 0.76, r * 0.13, r * 0.13, lt);
    blob(x, y - r * 0.25, r * 0.64, r * 0.58, col); // head
    blob(x, y - r * 0.08, r * 0.3, r * 0.22, lt); // muzzle
    c.fillStyle = ink; c.beginPath(); c.ellipse(x, y - r * 0.17, r * 0.1, r * 0.07, 0, 0, TAU); c.fill();
    c.strokeStyle = ink; c.lineWidth = Math.max(1, r * 0.04); c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y - r * 0.1); c.lineTo(x, y - r * 0.02); c.arc(x - r * 0.07, y - r * 0.02, r * 0.07, 0, Math.PI * 0.8); c.moveTo(x, y - r * 0.02); c.arc(x + r * 0.07, y - r * 0.02, r * 0.07, Math.PI, Math.PI * 0.2, true); c.stroke();
    for (const s of [-1, 1]) { c.fillStyle = ink; c.beginPath(); c.arc(x + s * r * 0.24, y - r * 0.38, r * 0.075, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.arc(x + s * r * 0.24 - r * 0.025, y - r * 0.4, r * 0.025, 0, TAU); c.fill(); }
    c.fillStyle = 'rgba(255,120,140,.25)'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(x + s * r * 0.38, y - r * 0.12, r * 0.1, r * 0.06, 0, 0, TAU); c.fill(); }
    // a ribbon bow on the neck
    const bc = pick(['#e8263c', '#ffd24a', '#2f6bff', '#ffffff']); c.fillStyle = bc; c.beginPath(); c.ellipse(x - r * 0.17, y + r * 0.22, r * 0.17, r * 0.1, 0.3, 0, TAU); c.ellipse(x + r * 0.17, y + r * 0.22, r * 0.17, r * 0.1, -0.3, 0, TAU); c.fill(); c.fillStyle = mix(bc, -0.3); c.beginPath(); c.arc(x, y + r * 0.22, r * 0.07, 0, TAU); c.fill();
    // fuzz
    c.globalAlpha = 0.18; for (let i = 0; i < 140; i++) { const a = rnd(0, TAU), q = Math.sqrt(Math.random()); c.fillStyle = Math.random() < 0.5 ? '#fff' : '#000'; c.fillRect(x + Math.cos(a) * q * r * 0.6, y + r * 0.6 + Math.sin(a) * q * r * 0.6, 1, 1); c.fillRect(x + Math.cos(a) * q * r * 0.55, y - r * 0.25 + Math.sin(a) * q * r * 0.5, 1, 1); } c.globalAlpha = 1;
    return { cv, S };
  }
  function boxSprite(r, col, rib) {
    const S = r * 2.8, { cv, c } = spriteCanvas(S), x = S / 2, y = S / 2 + r * 0.25, w = r * 1.55, h = r * 1.15;
    c.shadowColor = 'rgba(0,0,0,.4)'; c.shadowBlur = r * 0.25; c.shadowOffsetY = r * 0.12;
    let g = c.createLinearGradient(x - w / 2, 0, x + w / 2, 0); g.addColorStop(0, mix(col, -0.4)); g.addColorStop(0.35, mix(col, 0.15)); g.addColorStop(0.6, col); g.addColorStop(1, mix(col, -0.45));
    c.fillStyle = g; c.beginPath(); c.roundRect(x - w / 2, y - h / 2 + r * 0.1, w, h, r * 0.1); c.fill(); c.shadowColor = 'transparent';
    g = c.createLinearGradient(0, y - h / 2 - r * 0.12, 0, y - h / 2 + r * 0.2); g.addColorStop(0, mix(col, 0.35)); g.addColorStop(1, mix(col, -0.2));
    c.fillStyle = g; c.beginPath(); c.roundRect(x - w / 2 - r * 0.08, y - h / 2 - r * 0.12, w + r * 0.16, r * 0.32, r * 0.08); c.fill();
    const rg = goldGrad(c, x - r * 0.12, 0, x + r * 0.12, 0, rib === 'gold' ? GOLD : [mix(rib, -0.4), mix(rib, 0.4), rib, mix(rib, 0.3), mix(rib, -0.4)]);
    c.fillStyle = rg; c.fillRect(x - r * 0.11, y - h / 2 - r * 0.12, r * 0.22, h + r * 0.22);
    c.fillStyle = goldGrad(c, 0, y - r * 0.1, 0, y + r * 0.12, rib === 'gold' ? GOLD : [mix(rib, -0.4), mix(rib, 0.4), rib, mix(rib, 0.3), mix(rib, -0.4)]); c.fillRect(x - w / 2, y - r * 0.05, w, r * 0.2);
    c.fillStyle = rg; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(x, y - h / 2 - r * 0.1); c.bezierCurveTo(x + s * r * 0.75, y - h / 2 - r * 0.75, x + s * r * 0.75, y - h / 2 + r * 0.05, x, y - h / 2 - r * 0.1); c.fill(); }
    c.beginPath(); c.arc(x, y - h / 2 - r * 0.12, r * 0.12, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,255,255,.14)'; c.beginPath(); c.moveTo(x - w / 2 + r * 0.1, y - h / 2 + r * 0.25); c.lineTo(x - w / 2 + r * 0.35, y - h / 2 + r * 0.25); c.lineTo(x - w / 2 + r * 0.1, y + h / 2); c.closePath(); c.fill();
    return { cv, S };
  }
  function capsuleSprite(r, col, icon, im) {
    const S = r * 2.8, { cv, c } = spriteCanvas(S), x = S / 2, y = S / 2 + r * 0.15, R = r * 0.82;
    c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = r * 0.3; c.shadowOffsetY = r * 0.14;
    let g = c.createRadialGradient(x - R * 0.3, y + R * 0.1, R * 0.1, x, y + R * 0.2, R * 1.1); g.addColorStop(0, mix(col, 0.35)); g.addColorStop(0.7, col); g.addColorStop(1, mix(col, -0.45));
    c.fillStyle = g; c.beginPath(); c.arc(x, y, R, 0, Math.PI); c.fill(); c.shadowColor = 'transparent';
    c.fillStyle = 'rgba(210,230,255,.16)'; c.beginPath(); c.arc(x, y, R, Math.PI, TAU); c.fill();
    // what's inside
    c.save(); c.beginPath(); c.arc(x, y, R * 0.92, 0, TAU); c.clip();
    if (im) { const k = Math.min(R * 1.45 / im.width, R * 1.45 / im.height), iw = im.width * k, ih = im.height * k; c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y - R * 0.05, R * 0.78, 0, TAU); c.fill(); c.drawImage(im, x - iw / 2, y - R * 0.05 - ih / 2, iw, ih); }
    else { c.font = `${R * 1.05}px "Apple Color Emoji","Segoe UI Emoji",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.fillText(icon || '⭐', x, y - R * 0.02); }
    c.restore();
    g = c.createLinearGradient(x, y - R, x, y); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.beginPath(); c.ellipse(x - R * 0.3, y - R * 0.55, R * 0.42, R * 0.22, -0.5, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = Math.max(1, r * 0.05); c.beginPath(); c.arc(x, y, R, Math.PI, TAU); c.stroke();
    c.strokeStyle = mix(col, -0.5); c.lineWidth = Math.max(1.5, r * 0.08); c.beginPath(); c.moveTo(x - R, y); c.lineTo(x + R, y); c.stroke();
    return { cv, S };
  }
  function Claw(host, o) {
    const t = o.theme, root = o.root, fill = CLAW_FILLS.includes(o.claw) ? o.claw : 'mix', prizes = (o.prizes || []).filter(p => p.count > 0 || p.icon);
    host.classList.add('ig-claw');
    const F = frame(host, o, `<div class="igc-wrap"><canvas class="igc-cv"></canvas><div class="igc-time" hidden><b>15</b><small>SEC</small></div></div>
      <div class="igc-ctrl"><button type="button" class="igc-mv" data-d="-1" aria-label="Move left">◀</button><button type="button" class="igc-go" disabled><span>GRAB</span></button><button type="button" class="igc-mv" data-d="1" aria-label="Move right">▶</button></div>`, 'Steer the claw ◀ ▶ then hit GRAB!');
    const wrap = F.play.querySelector('.igc-wrap'), cv = wrap.querySelector('canvas'), c = cv.getContext('2d'), tEl = wrap.querySelector('.igc-time'), goBtn = F.play.querySelector('.igc-go'), mvBtns = [...F.play.querySelectorAll('.igc-mv')], msg = F.msg;
    let W = 300, H = 330, dead = false, raf = 0, bg = null, fg = null, items = [], dir = 0, steer = false, aim = null, tPrev = performance.now(), glow = 0;
    const C = { x: 0, len: 0, open: 1, held: null, sway: 0, swayV: 0, lamp: 0, drop: null };
    const G = () => ({ rail: 16, floor: H - 12, chX: W * 0.13, chW: W * 0.22, chTop: H * 0.58, pit0: W * 0.27, pit1: W - 12, r: Math.max(20, Math.min(36, W * 0.088)) });
    const kindAt = k => fill === 'mix' ? ['bear', 'box', 'cap'][k % 3] : fill === 'bears' ? 'bear' : fill === 'boxes' ? 'box' : 'cap';
    const icons = () => { const L = prizes.map(p => p.icon).filter(Boolean); return L.length ? L : ['🎁', '⭐', '💷']; };
    async function makeSprite(it, r) {
      if (it.kind === 'bear') it.spr = bearSprite(r, it.col);
      else if (it.kind === 'box') it.spr = boxSprite(r, it.col, it.rib);
      else { it.spr = capsuleSprite(r, it.col, isImg(it.icon) ? '' : it.icon, null); if (isImg(it.icon)) { const im = await loadImg(it.icon); if (im && !dead) it.spr = capsuleSprite(r, it.col, '', im); } }
    }
    const newItem = (u, row, k) => ({ u, row, j: rnd(-0.25, 0.25), rot: rnd(-0.35, 0.35), kind: kindAt(k), col: pick(kindAt(k) === 'bear' ? BEAR_COLS : [t.c1, t.c2, '#9b6bff', '#ff8a2b', '#22b8d3', t.accent, '#e8263c']), rib: pick(['gold', '#ffffff', '#e8263c', '#ffd24a']), icon: pick(icons()), y0: null, fall: 0 });
    function buildPile() { items = []; let k = 0; const rows = [8, 7, 6, 5, 3, 1]; rows.forEach((n, row) => { const span = 1 - row * 0.15; for (let i = 0; i < n; i++) items.push(newItem((0.5 - span / 2) + span * (i + 0.5) / n + rnd(-0.02, 0.02), row, k++)); }); shuffle(items); items.forEach((it, i) => it.kind = it.kind || kindAt(i)); }
    function pos(it) { const g = G(), r = g.r; return { x: g.pit0 + r * 0.6 + (g.pit1 - g.pit0 - r * 1.2) * it.u + it.j * r, y: g.floor - r * 0.8 - it.row * r * 0.92 + Math.abs(it.u - 0.5) * r * 0.7 - it.fall } }
    function drawBg() {
      const g = G(); bg = document.createElement('canvas'); const d = DPR(); bg.width = W * d; bg.height = H * d; const b = bg.getContext('2d'); b.scale(d, d);
      let gr = b.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, mix(t.bg || '#0b0a12', 0.12)); gr.addColorStop(0.6, t.bg || '#0b0a12'); gr.addColorStop(1, '#000'); b.fillStyle = gr; b.fillRect(0, 0, W, H);
      b.globalAlpha = 0.07; for (let y = 30; y < H; y += 14) for (let x = (y / 14 % 2) * 7; x < W; x += 14) { b.fillStyle = '#fff'; b.beginPath(); b.arc(x, y, 1.2, 0, TAU); b.fill(); } b.globalAlpha = 1;
      gr = b.createRadialGradient(W * 0.6, 0, 10, W * 0.6, H * 0.3, H * 0.8); gr.addColorStop(0, hexA(t.accent || '#ffd24a', 0.22)); gr.addColorStop(1, 'rgba(0,0,0,0)'); b.fillStyle = gr; b.fillRect(0, 0, W, H);
      b.save(); b.font = `${Math.round(W * 0.1)}px "Russo One",Inter,sans-serif`; b.textAlign = 'center'; b.fillStyle = hexA(t.accent || '#ffd24a', 0.14); b.shadowColor = t.accent || '#ffd24a'; b.shadowBlur = 18; b.fillText('GRAB A PRIZE', W * 0.62, H * 0.32); b.restore();
      gr = b.createLinearGradient(0, g.floor - g.r, 0, H); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.65)'); b.fillStyle = gr; b.fillRect(g.pit0 - 6, g.floor - g.r, W, H);
      b.fillStyle = goldGrad(b, 0, g.rail - 5, 0, g.rail + 5, ['#5b5f66', '#f2f4f7', '#9aa1aa', '#ffffff', '#4a4e55']); b.fillRect(0, g.rail - 4, W, 8);
      b.fillStyle = 'rgba(0,0,0,.55)'; b.fillRect(g.chX - g.chW / 2 + 4, g.chTop + 4, g.chW - 8, 14);
      fg = document.createElement('canvas'); fg.width = W * d; fg.height = H * d; const f = fg.getContext('2d'); f.scale(d, d);
      // prize chute: chrome-edged glass box with a neon PRIZE sign
      gr = f.createLinearGradient(0, g.chTop, 0, H); gr.addColorStop(0, 'rgba(255,255,255,.1)'); gr.addColorStop(1, 'rgba(255,255,255,.03)');
      f.fillStyle = gr; f.fillRect(g.chX - g.chW / 2, g.chTop + 14, g.chW, H - g.chTop - 14);
      f.strokeStyle = goldGrad(f, g.chX - g.chW / 2, 0, g.chX + g.chW / 2, 0, ['#4a4e55', '#ffffff', '#9aa1aa', '#f2f4f7', '#4a4e55']); f.lineWidth = 4; f.beginPath(); f.moveTo(g.chX - g.chW / 2, H); f.lineTo(g.chX - g.chW / 2, g.chTop); f.lineTo(g.chX + g.chW / 2, g.chTop); f.lineTo(g.chX + g.chW / 2, H); f.stroke();
      f.save(); f.font = `${Math.round(g.chW * 0.2)}px "Russo One",Inter,sans-serif`; f.textAlign = 'center'; f.fillStyle = '#fff'; f.shadowColor = t.accent || '#ffd24a'; f.shadowBlur = 12; f.fillText('PRIZE', g.chX, g.chTop + g.chW * 0.62); f.font = `${Math.round(g.chW * 0.26)}px sans-serif`; f.fillText('⬇', g.chX, g.chTop + g.chW * 1.0); f.restore();
      gr = f.createLinearGradient(0, 0, W, H); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.18, 'rgba(255,255,255,.08)'); gr.addColorStop(0.24, 'rgba(255,255,255,0)'); gr.addColorStop(0.62, 'rgba(255,255,255,0)'); gr.addColorStop(0.66, 'rgba(255,255,255,.06)'); gr.addColorStop(0.7, 'rgba(255,255,255,0)'); f.fillStyle = gr; f.fillRect(0, 0, W, H);
    }
    function layout() { const w = wrap.clientWidth || 300; if (Math.abs(w - W) < 2 && bg) return; W = w; H = Math.round(Math.min(W * 1.08, 430)); const d = DPR(); cv.width = W * d; cv.height = H * d; cv.style.height = H + 'px'; c.setTransform(d, 0, 0, d, 0, 0); drawBg(); const g = G(); if (!C.x) C.x = g.chX; items.forEach(it => makeSprite(it, g.r)); }
    function drawSpr(it, x, y, rot = it.rot, a = 1) { if (!it.spr) return; const S = it.spr.S; c.save(); c.globalAlpha = a; c.translate(x, y); c.rotate(rot); c.drawImage(it.spr.cv, -S / 2, -S / 2, S, S); c.restore(); }
    function drawClaw() {
      const g = G(), x = C.x + C.sway, top = g.rail + 6, y = top + 10 + C.len, L = g.r * 1.25, open = C.open;
      c.fillStyle = goldGrad(c, x - 16, 0, x + 16, 0, ['#3d4046', '#e9edf2', '#8f969f', '#ffffff', '#3d4046']); c.beginPath(); c.roundRect(x - 16 - C.sway, g.rail - 7, 32, 14, 4); c.fill();
      c.fillStyle = C.lamp > 0.5 ? (t.win || '#22d36b') : '#ff2a3d'; c.shadowColor = c.fillStyle; c.shadowBlur = 8; c.beginPath(); c.arc(x - C.sway + 10, g.rail, 2.2, 0, TAU); c.fill(); c.shadowBlur = 0;
      c.strokeStyle = '#c9ced6'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x - C.sway, g.rail + 6); c.lineTo(x, y); c.stroke();
      const prong = (s, back) => { c.save(); c.translate(x + s * 5, y + 15); c.rotate(back ? 0 : -s * (0.08 + open * 0.62)); c.lineCap = 'round'; c.lineJoin = 'round';
        const path = () => { c.beginPath(); c.moveTo(0, 0); c.lineTo(s * L * 0.34, L * 0.42); c.lineTo(s * L * 0.2, L * 0.92); c.lineTo(-s * L * 0.06, L * 1.04); };
        c.strokeStyle = '#2a2d33'; c.lineWidth = back ? 6 : 7.5; path(); c.stroke(); c.strokeStyle = back ? '#7d848d' : goldGrad(c, -6, 0, 6, L, ['#5b5f66', '#ffffff', '#a8afb8', '#eef1f5', '#5b5f66']); c.lineWidth = back ? 3.5 : 4.5; path(); c.stroke(); c.restore(); };
      prong(0, true);
      if (C.held) { const L2 = L * 0.78; drawSpr(C.held, x, y + 15 + L2 + C.held.spr.S * 0.08, C.held.rot * 0.4); }
      prong(-1); prong(1);
      c.fillStyle = goldGrad(c, x - 12, 0, x + 12, 0, ['#3d4046', '#f4f6f9', '#8f969f', '#ffffff', '#3d4046']); c.beginPath(); c.roundRect(x - 12, y, 24, 17, 5); c.fill();
      c.fillStyle = hexA(t.accent || '#ffd24a', 0.9); c.fillRect(x - 8, y + 6, 16, 2);
    }
    function frameDraw(now) {
      if (dead) return; raf = requestAnimationFrame(frameDraw); const dt = Math.min(0.05, (now - tPrev) / 1000); tPrev = now; glow += dt;
      const g = G();
      if (steer && (dir || aim !== null)) { const sp = W * 0.55, tx = aim !== null ? aim : null; const v = tx !== null ? Math.sign(tx - C.x) * Math.min(sp * dt, Math.abs(tx - C.x)) : dir * sp * dt; if (tx !== null && Math.abs(tx - C.x) < 1) aim = null; C.swayV -= v * 0.6; C.x = Math.max(g.chX, Math.min(g.pit1 - g.r * 0.4, C.x + v)); }
      C.swayV += -C.sway * 60 * dt; C.swayV *= Math.pow(0.04, dt); C.sway += C.swayV * dt;
      c.drawImage(bg, 0, 0, W, H);
      const L = items.map(it => ({ it, p: pos(it) })).sort((a, z) => a.p.y - z.p.y);
      for (const { it, p } of L) if (!it.gone) drawSpr(it, p.x, p.y);
      drawClaw();
      if (C.drop) drawSpr(C.drop.it, g.chX, C.drop.y, C.drop.rot);
      c.drawImage(fg, 0, 0, W, H);
      // neon side tubes, pulsing
      const pa = 0.55 + Math.sin(glow * 3) * 0.25; c.save(); c.shadowColor = t.accent || '#ffd24a'; c.shadowBlur = 14; c.strokeStyle = hexA(t.accent || '#ffd24a', pa); c.lineWidth = 3; c.beginPath(); c.moveTo(3, g.rail + 10); c.lineTo(3, H - 4); c.moveTo(W - 3, g.rail + 10); c.lineTo(W - 3, H - 4); c.stroke(); c.restore();
    }
    const heldY = h => G().rail + 16 + C.len + 15 + G().r * 1.25 * 0.78 + (h.spr ? h.spr.S * 0.08 : 0);
    const tween = (ms, f, ease = e => e) => new Promise(res => { const t0 = performance.now(); const st = now => { if (dead) return res(); const e = Math.min(1, (now - t0) / ms); f(ease(e)); if (e < 1) requestAnimationFrame(st); else res(); }; requestAnimationFrame(st); });
    const io = e => e < 0.5 ? 2 * e * e : 1 - Math.pow(-2 * e + 2, 2) / 2, out = e => 1 - Math.pow(1 - e, 3), inn = e => e * e * e;
    const target = x => { const g = G(); let best = null, by = 1e9; for (const it of items) { if (it.gone) continue; const p = pos(it); if (Math.abs(p.x - x) < g.r * 0.95 && p.y < by) { by = p.y; best = it; } } return best; };
    const nearest = x => { let best = null, bd = 1e9; for (const it of items) { if (it.gone) continue; const d = Math.abs(pos(it).x - x); if (d < bd) { bd = d; best = it; } } return best; };
    function controls(on) { goBtn.disabled = !on; mvBtns.forEach(b => b.disabled = !on); steer = on; if (!on) { dir = 0; aim = null; } }
    const hold = e => { const b = e.target.closest('.igc-mv'); if (!b || b.disabled) return; e.preventDefault(); dir = +b.dataset.d; aim = null; Snd.tick && Snd.tick(); };
    const rel = () => { dir = 0; };
    F.play.addEventListener('pointerdown', hold); window.addEventListener('pointerup', rel); window.addEventListener('pointercancel', rel);
    const aimAt = e => { if (!steer) return; const b = cv.getBoundingClientRect(); aim = Math.max(G().chX, Math.min(G().pit1, e.clientX - b.left)); };
    cv.addEventListener('pointerdown', e => { aimAt(e); cv.setPointerCapture && cv.setPointerCapture(e.pointerId); }); cv.addEventListener('pointermove', e => { if (e.buttons) aimAt(e); });
    const keys = e => { if (!steer) return; if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { dir = e.key === 'ArrowLeft' ? -1 : 1; e.preventDefault(); } if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); goBtn.click(); } };
    const keyUp = e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') dir = 0; };
    window.addEventListener('keydown', keys); window.addEventListener('keyup', keyUp);
    const ro = new ResizeObserver(() => layout()); ro.observe(wrap);
    buildPile(); layout(); raf = requestAnimationFrame(frameDraw);

    async function one(r, fast) {
      F.start(r); const g = G(); C.open = 1; C.held = null; C.lamp = 0; msg.className = 'ign-msg';
      if (C.x !== g.chX || C.len) { await tween(fast ? 105 : 400, e => { C.len *= 1 - e; }); }
      if (fast) { const tgt = nearest(rnd(g.pit0, g.pit1)), x0 = C.x, x1 = tgt ? pos(tgt).x : rnd(g.pit0, g.pit1); msg.textContent = ''; await tween(320, e => { C.x = x0 + (x1 - x0) * e; }, io); }
      else {
        msg.textContent = 'Steer the claw ◀ ▶ then hit GRAB!'; controls(true); tEl.hidden = false; Snd.lever(); let left = 15;
        await new Promise(res => { const tick = setInterval(() => { if (dead) { clearInterval(tick); return res(); } left--; tEl.querySelector('b').textContent = left; tEl.classList.toggle('low', left <= 5); if (left <= 5 && left > 0) Snd.tick && Snd.tick(); if (left <= 0) { clearInterval(tick); res(); } }, 1000);
          goBtn.onclick = () => { clearInterval(tick); res(); }; });
        controls(false); tEl.hidden = true; tEl.querySelector('b').textContent = '15'; tEl.classList.remove('low'); goBtn.onclick = null; Snd.lever();
      }
      // decide what the claw ends up holding: a win always grabs the nearest prize; a loss either slips or closes on fresh air
      let it = target(C.x); const near = nearest(C.x);
      if (r.win && !it) it = near;
      const miss = !r.win && (!it || Math.random() < 0.3);
      if (r.win && it) { const px = pos(it).x, x0 = C.x; await tween(fast ? 84 : 260, e => { C.x = x0 + (px - x0) * e; }, io); }
      if (r.win && it && it.kind === 'cap' && r.win.icon) { it.icon = r.win.icon; await makeSprite(it, g.r); }
      const L = g.r * 1.25, off = (g.rail + 16) + 15 + L * 0.78 + (it && it.spr ? it.spr.S * 0.08 : g.r * 0.22), stopAt = it && !miss ? pos(it).y - off : (it ? pos(it).y - g.r * 1.1 : g.floor - g.r * 0.8) - off;
      msg.textContent = fast ? '' : 'Here it comes…'; Snd.whirr(fast ? 0.6 : 1.4);
      await tween(fast ? 266 : 1100, e => { C.len = Math.max(0, stopAt) * e; }, out);
      await sleep(fast ? 60 : 220); Snd.clack(); buzz(20);
      const grip = r.win || (!miss && it) ? 0.28 : 0; await tween(fast ? 98 : 360, e => { C.open = 1 - (1 - grip) * e; });
      if (it && !miss) { it.gone = true; C.held = it; } if (!fast) await sleep(250);
      const len0 = C.len; Snd.whirr(fast ? 0.6 : 1.4);
      if (!r.win && C.held) { // the classic slip: gets halfway up, wobbles, drops back onto the pile
        await tween(fast ? 182 : 700, e => { C.len = len0 * (1 - e * 0.55); }, io); C.swayV += 40; await sleep(fast ? 60 : 300);
        const h = C.held, from = heldY(h), to = pos(h).y; C.held = null; C.open = 0.7; Snd.whoosh(); h.gone = false; h.fall = to - from;
        await tween(fast ? 182 : 520, e => { h.fall = (to - from) * (1 - e); }, inn); h.fall = 0; Snd.thud(); buzz(25); if (!fast) msg.textContent = 'So close!';
        await tween(fast ? 140 : 500, e => { C.len = C.len * (1 - e); });
      } else await tween(fast ? 182 : 800, e => { C.len = len0 * (1 - e); }, io);
      if (r.win) { // carry it home to the chute
        const x0 = C.x; await tween(fast ? 266 : 1000, e => { C.x = x0 + (g.chX - x0) * e; }, io); C.swayV += 30; await sleep(fast ? 60 : 260);
        C.lamp = 1; await tween(fast ? 84 : 260, e => { C.open = 0.28 + 0.72 * e; }); const h = C.held; C.held = null;
        const dropFrom = heldY(h); C.drop = { it: h, y: dropFrom, rot: h.rot * 0.4 }; Snd.whoosh();
        await tween(fast ? 182 : 520, e => { C.drop.y = dropFrom + (H + h.spr.S - dropFrom) * e; C.drop.rot = h.rot * 0.4 + e * 1.2; }, inn); C.drop = null;
        const b = cv.getBoundingClientRect(); ring(root, b.left + g.chX, b.top + g.chTop, t.accent); shards(root, b.left + g.chX, b.top + g.chTop, [t.accent, '#fff', t.win, t.c1, t.c2], fast ? 60 : 30); coins(root, t, fast ? 60 : 18, b.left + g.chX, b.top + g.chTop); Snd.coin(); buzz([30, 40, 60]);
        msg.textContent = winText(r.win); msg.className = 'ign-msg win';
        // restock: a new prize drops into the gap
        h.gone = false; Object.assign(h, newItem(h.u, h.row, rint(0, 2)), { u: h.u, row: h.row }); h.spr = null; makeSprite(h, g.r); h.fall = H; tween(700, e => { h.fall = H * (1 - e); }, e => { const n = 7.5625; return e < 1 / 2.75 ? n * e * e : e < 2 / 2.75 ? n * (e -= 1.5 / 2.75) * e + 0.75 : n * (e -= 2.25 / 2.75) * e + 0.9375; });
      } else { const x0 = C.x; await tween(fast ? 140 : 650, e => { C.x = x0 + (g.chX - x0) * e; }, io); if (!fast) msg.textContent = msg.textContent === 'So close!' ? 'So close! ' + (t.lose || 'Not this time') : (t.lose || 'Not this time'); msg.className = 'ign-msg lose'; C.open = 1; }
      F.end(r); await sleep(fast ? 175 : 500); C.lamp = 0; return r;
    }
    return { mode: 'spin', labels: { one: '🕹️ Play the claw', all: '🕹️ Play all' }, play: (R, auto) => finishAll(R, t, o, root, one, auto),
      destroy() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('pointerup', rel); window.removeEventListener('pointercancel', rel); window.removeEventListener('keydown', keys); window.removeEventListener('keyup', keyUp); } };
  }

  const CAB = new Set(['slots', 'boxes', 'balloons', 'cards', 'dice', 'coin', 'battle', 'dropper', 'claw']);
  const KINDS = { plinko: Plinko, wheel: Wheel, scratch: Scratch, slots: Slots, pinata: Pinata, penalty: Penalty, bingo: Bingo, boxes: Boxes, balloons: Balloons, cards: Cards, dice: Dice, coin: Coin, battle: Battle, dropper: Dropper, claw: Claw };
  const NAMES = { plinko: 'Plinko', wheel: 'Spin the Wheel', scratch: 'Scratchcards', slots: 'Slots', pinata: 'Smash the Piñata', penalty: 'Penalty Shoot-out', bingo: 'Bingo', boxes: 'Mystery Boxes', balloons: 'Balloon Pop', cards: 'Match 3 Cards', dice: 'Dice Roll', coin: 'Coin Flip', battle: 'Battleships', dropper: 'Coin Dropper', claw: 'Claw Grabber' };
  const setVars = (host, t) => { for (const [k, v] of Object.entries({ c1: t.c1, c2: t.c2, bg: t.bg, acc: t.accent, win: t.win, keeper: t.keeper || t.c2, kit: t.kit || t.c1 })) if (v) host.style.setProperty('--ig-' + k, v); };
  // safety net: any game whose page has gone (navigated away, re-rendered) is stopped so nothing keeps running in the background
  const LIVE = new Set(); setInterval(() => { for (const g of LIVE) if (!g.host.isConnected) g.destroy(); }, 1500);
  // REVEAL ALL – no game, just the results: a fast count-up, then every win, then all ticket numbers (drawn in chunks so thousands stay smooth)
  function revealAll(el, R, theme) {
  if (!el) return; R = R.slice().sort((a, b) => a.ticket - b.ticket);
  const N = R.length, W = R.filter(r => r.win), nf = n => n.toLocaleString('en-GB'), S = Snd, ic = p => iconHTML(p.icon);
  const cash = W.reduce((a, r) => a + (r.win.cash || 0), 0);
  el.innerHTML = `<div class="rv"><div class="rv-top"><span class="rv-zap">⚡</span><div><b class="rv-n">0</b><small>of ${nf(N)} tickets revealed</small></div><div class="rv-w"><b class="rv-wn">0</b><small>wins</small></div></div>
    <div class="rv-bar"><i></i></div><div class="rv-msg"></div><div class="rv-wins"></div><div class="rv-grid-h" hidden><b>All your tickets</b><small><i class="rv-k w"></i> win <i class="rv-k"></i> no win</small></div><div class="rv-grid"></div><button class="btn ghost block rv-more" hidden></button></div>`;
  el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const nEl = el.querySelector('.rv-n'), wEl = el.querySelector('.rv-wn'), bar = el.querySelector('.rv-bar i'), wins = el.querySelector('.rv-wins'), grid = el.querySelector('.rv-grid'), more = el.querySelector('.rv-more');
  const card = r => `<div class="rv-card"><span class="rv-ic">${ic(r.win)}</span><div><b>${esc(r.win.prize)}</b><small>Ticket #${r.ticket}${r.win.cash ? ' · paid to your ' + (r.win.credit ? 'credit' : 'balance') : ''}</small></div></div>`;
  const T = Math.min(2600, 500 + N * 0.6), t0 = performance.now(); let shown = 0, lastSnd = 0;
  const step = now => { const u = Math.min(1, (now - t0) / T), k = Math.floor(N * (1 - Math.pow(1 - u, 2)));
    nEl.textContent = nf(k); bar.style.width = (k / N * 100) + '%'; let add = '';
    while (shown < W.length && W[shown].ticket <= (R[k - 1] || R[0]).ticket && k > 0) { add += card(W[shown]); shown++; if (S && now - lastSnd > 90) { lastSnd = now; S.coin(); } }
    if (add) { wins.insertAdjacentHTML('beforeend', add); wEl.textContent = nf(shown); }
    if (u < 1) return requestAnimationFrame(step);
    if (shown < W.length) { wins.insertAdjacentHTML('beforeend', W.slice(shown).map(card).join('')); shown = W.length; }
    nEl.textContent = nf(N); wEl.textContent = nf(W.length); bar.style.width = '100%';
    el.querySelector('.rv-msg').innerHTML = W.length ? `🎉 <b>${nf(W.length)} instant win${W.length > 1 ? 's' : ''}</b>${cash ? ` · ${gbp(cash)} cash & credit paid in` : ''}` : 'No wins this time – better luck next time!';
    el.querySelector('.rv').classList.add(W.length ? 'won' : 'lost'); if (S) W.length ? S.win() : S.lose && S.lose();
    if (W.length) coins(el.querySelector('.rv'), theme || {}, 36);
    // every ticket number, 1,000 at a time
    el.querySelector('.rv-grid-h').hidden = false; let gi = 0; const CH = 1000;
    const page = () => { const part = R.slice(gi, gi + CH); grid.insertAdjacentHTML('beforeend', part.map(r => `<span${r.win ? ' class="w"' : ''}>${r.ticket}</span>`).join('')); gi += part.length; more.hidden = gi >= N; more.textContent = `Show more tickets (${nf(N - gi)} left)`; };
    more.onclick = page; page(); };
  requestAnimationFrame(step);
}
  // ---------- shared with the play page and the admin Game Centre preview ----------
  const gbp2 = p => '£' + (p / 100).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  // the two choices for a prize the player still has to claim
  function claimBtns(w) { if (w.choice.alt) return `<div class="pc-choose"><button class="btn block" data-choose="prize" data-comp="${w.compId}" data-tk="${w.ticket}">🎁 Take the prize</button><button class="btn block ghost" data-choose="cash" data-comp="${w.compId}" data-tk="${w.ticket}">💷 Take ${gbp2(w.choice.cash)} cash instead</button></div>`;
    return `<div class="pc-choose"><button class="btn block" data-choose="cash" data-comp="${w.compId}" data-tk="${w.ticket}">💷 Take ${gbp2(w.choice.cash)} cash</button><button class="btn block ghost" data-choose="tickets" data-comp="${w.compId}" data-tk="${w.ticket}">🎟️ Take ${w.choice.qty} tickets${w.choice.ticketsIn ? ' in ' + esc(w.choice.ticketsIn) : ''}</button></div>`; }
  // "Your review" under the game: this visit's plays and wins, then every prize won in the competition with Claim buttons
  function reviewHTML({ plays, sw, mine }) { const nf = n => n.toLocaleString('en-GB'), pend = mine.filter(w => w.choice && w.choice.state === 'pending'), tot = mine.length, won = sw.reduce((a, w) => a + (w.cash || 0), 0);
    const pendCash = pend.filter(w => w.choice.alt || w.choice.cash).reduce((a, w) => a + (w.choice.cash || 0), 0), anyAlt = pend.some(w => w.choice.alt);
    const st = w => w.choice ? (w.choice.state === 'pending' ? `<button class="btn sm ring-glow" data-claimrow="${w.ticket}">Claim</button>` : w.choice.state === 'cash' ? `<span class="pr-ok">💷 Cash taken</span>` : w.choice.state === 'prize' ? `<span class="pr-ok">🎁 Claimed</span>` : `<span class="pr-ok">🎟️ Tickets added</span>`)
      : w.paid ? `<span class="pr-ok">✅ ${gbp2(w.paid)} ${w.credit ? 'credit' : 'paid in'}</span>` : `<span class="pr-ok">🎁 We’ll be in touch</span>`;
    return `<div class="play-rev"><b>📊 Your review</b><div class="pr-grid"><div><i>${nf(plays)}</i><small>play${plays === 1 ? '' : 's'}</small></div><div class="${sw.length ? 'g' : ''}"><i>${nf(sw.length)}</i><small>${sw.length === 1 ? 'win' : 'wins'}</small></div><div><i>${nf(plays - sw.length)}</i><small>no win</small></div></div><div class="pr-total ${won ? 'g' : ''}"><small>Cash & credit won</small><b>${gbp2(won)}</b></div>
      <small class="muted">${!plays ? '🎮 Play to see your results here' : sw.length ? '🎉 Congratulations!' : 'No wins this time – better luck next time!'} · ${tot} win${tot === 1 ? '' : 's'} in total in this competition</small>
      ${tot ? `<div class="pr-list-h"><b>🏆 Your prizes</b>${pend.length ? `<span class="pr-badge">${pend.length} to claim</span>` : ''}</div>
      ${pend.length > 1 ? `<div class="pr-all">${pendCash ? `<button class="btn sm" data-claimall="cash">💷 Take cash for all ${pend.length} (${gbp2(pendCash)})</button>` : ''}${anyAlt ? `<button class="btn ghost sm" data-claimall="prize">🎁 Take all the prizes</button>` : ''}</div>` : ''}
      <div class="pr-list">${mine.map(w => `<div class="pr-row${w.choice && w.choice.state === 'pending' ? ' due' : ''}" data-row="${w.ticket}"><span class="pr-ic">${iconHTML(w.icon || '🎁')}</span><div class="pr-t"><b>${esc(String(w.prize).replace(/^⚡\s*/, ''))}</b><small>Ticket #${w.ticket}${w.choice && w.choice.state === 'pending' && w.choice.alt ? ` · or ${gbp2(w.choice.cash)} cash` : ''}</small></div>${st(w)}</div>`).join('')}</div>` : ''}</div>`; }
  // after playing: one choice for everything still to claim – total cash, the prizes, or think about it
  function claimPrompt({ pend, paid = 0, onCash, onPrize, onThink }) { return new Promise(res => { if (!pend.length) return res(null);
    const cash = pend.reduce((a, w) => a + (w.choice.cash || 0), 0), worth = pend.reduce((a, w) => a + (w.value || 0), 0), alts = pend.filter(w => w.choice.alt).length, n = pend.length, one = n === 1;
    const ov = document.createElement('div'); ov.className = 'cp-ov';
    ov.innerHTML = `<div class="cp-card"><div class="cp-gift">🎁</div><h3>${one ? 'You’ve won a prize!' : `You’ve won ${n} prizes!`}</h3>
      <div class="cp-list">${pend.slice(0, 4).map(w => `<div><span>${iconHTML(w.icon || '🎁')}</span><b>${esc(String(w.prize).replace(/^⚡\s*/, ''))}</b><small>#${w.ticket}</small></div>`).join('')}${n > 4 ? `<i>+ ${n - 4} more</i>` : ''}</div>
      <div class="cp-tot">${worth ? `<div><small>Prize${one ? '' : 's'} worth</small><b>${gbp2(worth)}</b></div>` : ''}<div class="c"><small>Or take cash</small><b>${gbp2(cash)}</b></div></div>
      ${paid ? `<p class="cp-paid">✅ Plus ${gbp2(paid)} cash & credit already paid into your account</p>` : ''}
      <button class="btn block ring-glow" data-cp="cash">💷 Take ${gbp2(cash)} cash</button>${alts ? `<button class="btn block ghost" data-cp="prize">🎁 Take the prize${one ? '' : 's'}</button>` : ''}<button class="btn block ghost cp-think" data-cp="think">🤔 Let me think about it</button>
      <small class="cp-note">No rush – you can choose any time in My account → Wins.</small></div>`;
    document.body.appendChild(ov); requestAnimationFrame(() => ov.classList.add('in')); Snd.coin && Snd.coin();
    const close = v => { ov.classList.remove('in'); setTimeout(() => ov.remove(), 220); res(v); };
    ov.addEventListener('click', async e => { const b = e.target.closest('[data-cp]'); if (!b) return; const k = b.dataset.cp; ov.querySelectorAll('[data-cp]').forEach(x => x.disabled = true);
      try { if (k === 'cash' && onCash) await onCash(cash); if (k === 'prize' && onPrize) await onPrize(); if (k === 'think' && onThink) await onThink(); close(k); } catch (er) { ov.querySelectorAll('[data-cp]').forEach(x => x.disabled = false); } }); }); }
  window.IGames = {
    KINDS: Object.keys(KINDS), NAMES, _dropSim: dropSim, DECOS, Snd, iconHTML, revealAll, claimBtns, reviewHTML, claimPrompt, burst: (host, theme) => coins(host, theme, 36),
    create(kind, host, o) {
      if (host._ig) { try { host._ig.destroy(); } catch { } } host.innerHTML = '';
      const F = KINDS[kind] || KINDS.scratch, dk = decoOf(o.theme); host.className = `ig-host deco-${dk} igk-${kind}`; setVars(host, o.theme);
      const inner = document.createElement('div'); inner.className = 'igx-inner'; host.appendChild(inner);
      const stage = document.createElement('div'); stage.className = 'igx-stage'; inner.appendChild(stage);
      const stopAmb = ambient(inner, o.theme), stopBulbs = bulbs(host);
      if (!CAB.has(kind)) { stage.insertAdjacentHTML('beforeend', brandHead(kind, o)); stage.firstElementChild.classList.add('igt-solo'); }
      const g = F(stage, { ...o, root: inner, kind }); const d0 = g.destroy; let dead = false; g.destroy = () => { if (dead) return; dead = true; LIVE.delete(g); try { d0 && d0.call(g); } catch { } stopAmb(); stopBulbs(); }; g.host = host; host._ig = g; LIVE.add(g); return g;
    },
    // full-screen jackpot win moment (used on any page when the winner next opens the site)
    jackpotWin(w, theme) { const t = { c1: '#1f5bff', c2: '#ff1f3d', bg: '#070c20', accent: '#ffd84d', win: '#22d36b', particles: '💰,💷,✨,⭐', ...(theme || {}) };
      const box = document.createElement('div'); box.className = 'ig-jpwin'; setVars(box, t); document.body.appendChild(box);
      const P = [{ i: 0, prize: 'JACKPOT', icon: '💰', cash: w.amount, credit: !!w.credit, count: 1 }, { i: 1, prize: '', cash: 0, count: 1 }];
      return celebrate(box, t, { ticket: w.ticket, label: 'JACKPOT!', win: { i: 0, prize: `Jackpot – ${w.comp || ''}`.replace(/ – $/, ''), icon: '💰' } }, P).then(() => box.remove()); },
    // a set of fake results for previews (Game Centre / demo)
    sample(prizes, n) { return Array.from({ length: n }, (_, k) => ({ ticket: 100 + k * 7, win: k % 3 === 1 && prizes.length ? { ...prizes[k % prizes.length], i: prizes[k % prizes.length].i } : null })); }
  };
})();
