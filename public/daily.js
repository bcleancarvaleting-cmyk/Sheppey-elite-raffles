/* 🎁 Daily free game – The Vault & Grand Wheel (casino style).
   The prize is picked on the server before anything moves; these just act it out.
   DailyGame.mount(host, { state, play, share, login, me }) */
(() => {
  const NS = 'http://www.w3.org/2000/svg', TAU = Math.PI * 2;
  const el = (p, n, a = {}, t) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (t != null) e.textContent = t; p.appendChild(e); return e; };
  const pol = (r, a) => [r * Math.cos(a), r * Math.sin(a)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const S = () => (window.IGames && IGames.Snd) || new Proxy({}, { get: () => () => { } });
  const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch { } };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const ease = t => 1 - Math.pow(1 - t, 4);
  const DEFS = `<defs>
<linearGradient id="dgGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6c9"/><stop offset=".35" stop-color="#ffd24a"/><stop offset=".55" stop-color="#9c6a0e"/><stop offset=".75" stop-color="#ffd85e"/><stop offset="1" stop-color="#7a520a"/></linearGradient>
<linearGradient id="dgGold2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe9a0"/><stop offset=".5" stop-color="#b8820f"/><stop offset="1" stop-color="#ffd65a"/></linearGradient>
<radialGradient id="dgSteel" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="#f2f4f8"/><stop offset=".35" stop-color="#a9b0bd"/><stop offset=".7" stop-color="#4c5260"/><stop offset="1" stop-color="#1c1f26"/></radialGradient>
<linearGradient id="dgBrushed" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#dfe3ea"/><stop offset=".3" stop-color="#8d95a3"/><stop offset=".55" stop-color="#e6e9ef"/><stop offset=".8" stop-color="#6b7280"/><stop offset="1" stop-color="#c4c9d2"/></linearGradient>
<radialGradient id="dgDark" cx=".5" cy=".4"><stop offset="0" stop-color="#2a2f3a"/><stop offset="1" stop-color="#07080b"/></radialGradient>
<radialGradient id="dgRed" cx=".5" cy=".1" r="1"><stop offset="0" stop-color="#ff3b4e"/><stop offset=".6" stop-color="#a3001a"/><stop offset="1" stop-color="#4a000a"/></radialGradient>
<radialGradient id="dgBlk" cx=".5" cy=".1" r="1"><stop offset="0" stop-color="#2b2b38"/><stop offset=".6" stop-color="#0e0e15"/><stop offset="1" stop-color="#000"/></radialGradient>
<radialGradient id="dgGrn" cx=".5" cy=".1" r="1"><stop offset="0" stop-color="#1fbf6b"/><stop offset=".6" stop-color="#05663a"/><stop offset="1" stop-color="#012a17"/></radialGradient>
<radialGradient id="dgJp" cx=".5" cy=".1" r="1"><stop offset="0" stop-color="#fff3b0"/><stop offset=".5" stop-color="#ffc21a"/><stop offset="1" stop-color="#8a5a06"/></radialGradient>
<radialGradient id="dgBulb"><stop offset="0" stop-color="#fff"/><stop offset=".4" stop-color="#ffe9a0"/><stop offset="1" stop-color="#ffb000" stop-opacity="0"/></radialGradient>
<radialGradient id="dgRuby" cx=".35" cy=".3"><stop offset="0" stop-color="#ffb3bd"/><stop offset=".4" stop-color="#e8102e"/><stop offset="1" stop-color="#5a0010"/></radialGradient>
<filter id="dgSh" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="10" stdDeviation="10" flood-color="#000" flood-opacity=".8"/></filter></defs>`;
  const money = p => p < 100 ? p + 'p' : '£' + (p / 100).toFixed(p % 100 ? 2 : 0);
  const winText = r => r.k === 'credit' ? money(r.amount) : r.k === 'ticket' ? ((r.qty || 1) > 1 ? `${r.qty} FREE TICKETS` : '1 FREE TICKET') : '';
  const winSub = r => r.test ? 'TEST WIN – NOTHING ADDED' : r.k === 'credit' ? 'CREDIT ADDED TO YOUR ACCOUNT' : r.k === 'ticket' ? `${esc(r.title || '')} · ${(r.qty || 1) > 1 ? 'TICKETS FROM' : 'TICKET'} #${r.ticket}` : '';

  // ---------- The Vault ----------
  function vaultSVG(svg) {
    svg.innerHTML = DEFS; const g = el(svg, 'g', { filter: 'url(#dgSh)' });
    el(g, 'circle', { r: 160, fill: 'url(#dgGold)' }); el(g, 'circle', { r: 150, fill: '#15171c' }); el(g, 'circle', { r: 144, fill: 'url(#dgBrushed)' });
    for (let i = 0; i < 24; i++) { const [x, y] = pol(128, i / 24 * TAU); el(g, 'circle', { cx: x, cy: y, r: 6, fill: 'url(#dgSteel)', stroke: '#222', 'stroke-width': 1 }); }
    el(g, 'circle', { r: 112, fill: 'url(#dgDark)', stroke: '#6b7280', 'stroke-width': 3 }); el(g, 'circle', { r: 104, fill: 'none', stroke: 'url(#dgGold)', 'stroke-width': 4 });
    const dial = el(g, 'g', { class: 'dg-dial' });
    for (let i = 0; i < 100; i++) { const a = i / 100 * TAU - Math.PI / 2, big = i % 10 === 0, [x1, y1] = pol(100, a), [x2, y2] = pol(big ? 86 : i % 5 ? 95 : 91, a); el(dial, 'line', { x1, y1, x2, y2, stroke: big ? '#ffe58a' : '#c9b88a', 'stroke-width': big ? 2.5 : 1 });
      if (big) { const [tx, ty] = pol(74, a); el(dial, 'text', { x: tx, y: ty + 4, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 700, fill: '#ffe58a', 'font-family': '"Russo One",Inter,sans-serif', transform: `rotate(${a * 180 / Math.PI + 90} ${tx} ${ty})` }, String(i)); } }
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.4, [x, y] = pol(58, a); el(dial, 'line', { x1: 0, y1: 0, x2: x, y2: y, stroke: 'url(#dgBrushed)', 'stroke-width': 9, 'stroke-linecap': 'round' }); el(dial, 'circle', { cx: x, cy: y, r: 9, fill: 'url(#dgSteel)', stroke: '#222' }); }
    const hub = el(svg, 'g', { class: 'dg-hub' }); el(hub, 'circle', { r: 46, fill: 'transparent' }); el(hub, 'circle', { r: 40, class: 'dg-hubring', fill: 'none', stroke: '#ffe58a', 'stroke-width': 3 });
    el(hub, 'circle', { r: 34, fill: 'url(#dgGold)', stroke: '#5a3d06', 'stroke-width': 2 }); el(hub, 'circle', { r: 22, fill: 'url(#dgDark)' });
    const num = el(hub, 'text', { y: 8, 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 700, fill: '#ffd24a', 'font-family': '"Russo One",Inter,sans-serif' }, '00');
    el(svg, 'path', { d: 'M-10 -170 L10 -170 L0 -150 Z', fill: 'url(#dgRuby)', stroke: '#ffe58a', 'stroke-width': 1.5 });
    return { dial, num, hub };
  }
  function vaultOpenSVG(svg) {
    svg.innerHTML = DEFS; const g = el(svg, 'g', { filter: 'url(#dgSh)' });
    el(g, 'circle', { r: 150, fill: 'url(#dgGold2)' }); el(g, 'circle', { r: 140, fill: '#0b0906' }); el(g, 'circle', { r: 140, fill: 'url(#dgBulb)', opacity: 0.55, class: 'dg-inglow' });
    for (let row = 0; row < 3; row++) for (let i = 0; i < 4 - row % 2; i++) { const x = -75 + i * 50 + (row % 2) * 25, y = 60 - row * 28; el(g, 'path', { d: `M${x - 22} ${y + 12} L${x - 16} ${y - 10} L${x + 16} ${y - 10} L${x + 22} ${y + 12} Z`, fill: 'url(#dgGold)', stroke: '#6b4a0a', 'stroke-width': 1 }); }
    const door = el(svg, 'g', { class: 'dg-door' }); el(door, 'circle', { r: 150, fill: 'url(#dgBrushed)', stroke: '#2a2e36', 'stroke-width': 6 }); el(door, 'circle', { r: 110, fill: 'url(#dgSteel)' });
    return door;
  }

  // ---------- The Grand Wheel ----------
  const segFill = (s, i) => s.big ? 'dgJp' : s.k === 'none' || s.k === 'ticket' ? 'dgBlk' : i % 2 ? 'dgGrn' : 'dgRed';
  function wheelSVG(svg, segs) {
    svg.innerHTML = DEFS; const R = 150, N = segs.length, g = el(svg, 'g', { filter: 'url(#dgSh)' });
    el(g, 'circle', { r: R + 14, fill: 'url(#dgGold)' }); el(g, 'circle', { r: R + 4, fill: '#160d04' });
    const bulbs = el(g, 'g', { class: 'dg-bulbs' }); for (let i = 0; i < 28; i++) { const [x, y] = pol(R + 9, i / 28 * TAU), b = el(bulbs, 'g', { class: i % 2 ? 'b1' : 'b2' }); el(b, 'circle', { cx: x, cy: y, r: 7, fill: 'url(#dgBulb)' }); el(b, 'circle', { cx: x, cy: y, r: 2.6, fill: '#fff' }); }
    const rot = el(g, 'g', { class: 'dg-rot' });
    segs.forEach((s, i) => { const a0 = i / N * TAU - Math.PI / 2 - Math.PI / N, a1 = a0 + TAU / N, r = R - 6, [x0, y0] = pol(r, a0), [x1, y1] = pol(r, a1), f = segFill(s, i);
      el(rot, 'path', { d: `M0 0 L${x0} ${y0} A${r} ${r} 0 0 1 ${x1} ${y1} Z`, fill: `url(#${f})`, stroke: 'url(#dgGold)', 'stroke-width': 2.2 });
      const am = (a0 + a1) / 2, [tx, ty] = pol(r * 0.68, am), tg = el(rot, 'g', { transform: `translate(${tx} ${ty}) rotate(${am * 180 / Math.PI + 90})` }), lines = s.label.split('\n');
      lines.forEach((ln, k) => el(tg, 'text', { y: (k - (lines.length - 1) / 2) * 11 + 5, 'text-anchor': 'middle', 'font-size': lines.length > 1 ? 9.5 : (s.big ? 21 : 17), 'font-weight': 800, fill: s.big ? '#3a2200' : '#ffe9b0', 'font-family': lines.length > 1 ? 'Inter,sans-serif' : '"Russo One",Inter,sans-serif', 'letter-spacing': lines.length > 1 ? '.08em' : '0' }, ln)); });
    el(rot, 'circle', { r: R - 6, fill: 'none', stroke: 'rgba(255,255,255,.07)', 'stroke-width': 30 });
    el(g, 'circle', { r: 38, fill: 'url(#dgGold)', stroke: '#5a3d06', 'stroke-width': 2 }); el(g, 'circle', { r: 28, fill: 'url(#dgBlk)', stroke: 'url(#dgGold)', 'stroke-width': 2 });
    el(g, 'circle', { r: 14, fill: 'url(#dgRuby)' }); el(g, 'circle', { cx: -4, cy: -5, r: 4, fill: '#fff', opacity: 0.7 });
    const ptr = el(svg, 'g', { filter: 'url(#dgSh)', class: 'dg-ptr' }); el(ptr, 'path', { d: 'M-18 -176 L18 -176 L0 -136 Z', fill: 'url(#dgGold)', stroke: '#5a3d06', 'stroke-width': 2 }); el(ptr, 'circle', { cx: 0, cy: -166, r: 7, fill: 'url(#dgRuby)' });
    el(svg, 'path', { d: 'M-60 160 L60 160 L80 196 L-80 196 Z', fill: 'url(#dgGold)', stroke: '#5a3d06' });
    return { rot, ptr, bulbs };
  }

  const NAMES = { vault: 'The Vault', wheel: 'Grand Wheel', duck: 'Hook-a-Duck', scratch: 'Golden Scratch', penny: 'Penny Falls', chest: 'Treasure Chests', lights: 'Stop the Lights' };
  const VERB = { vault: 'cracked the vault', wheel: 'spun the wheel', duck: 'hooked a duck', scratch: 'scratched the golden scratchcard', penny: 'played Penny Falls', chest: 'opened a treasure chest', lights: 'played Stop the Lights' };
  function shell(st, title, sub, inner, bottom) {
    return `<div class="dg dg-${st.game}"><div class="dg-spark"></div>${st.tester ? `<div class="dg-test">🧪 TEST MODE · unlimited plays · no prizes paid<br>${Object.keys(NAMES).map(k => `<a href="#daily-${k}">${NAMES[k]}</a>`).join(' · ')}</div>` : ''}<div class="dg-top"><span>${st.pot.max && !st.played ? `◆ PRIZE POT <em class="dg-potv">${money(st.pot.left)}</em> / ${money(st.pot.max)}` : '◆ DAILY FREE GAME'}</span><b>${st.played ? '✓ PLAYED' : '1 GO TODAY'}</b></div>
      <h2 class="dg-h">${title}</h2><div class="dg-orn">◆</div><div class="dg-sub">${sub}</div><div class="dg-stage">${inner}</div><div class="dg-bot">${bottom}</div></div>`;
  }
  const potHTML = () => '';

  function resultHTML(st, r, o) {
    const won = r.k !== 'none', dbl = r.k === 'credit' ? `double it to ${money(r.amount * 2)}` : `get ${(r.qty || 1) * 2} tickets`;
    return `<div class="dg-res ${won ? "dgw" : "dgl"}">${won ? `<div class="dg-amt ${r.k === 'ticket' ? 'sm' : ''}">${winText(r)}</div><small>${winSub(r)}</small>` : `<div class="dg-amt sm">SO CLOSE</div><small>NOT TODAY – COME BACK TOMORROW FOR ANOTHER FREE GO</small>`}</div>
      ${st.share ? `<div class="dg-share ${st.played && st.played.shared ? 'done' : ''}"><b>📣 Share to the group · <i>win cash or credit</i></b><small>${st.played && st.played.shared ? '✓ Shared – you’re in tonight’s draw' : 'Everyone who shares goes into tonight’s draw for a cash or credit prize'}</small>${st.played && st.played.shared ? (st.groupUrl ? `<a class="dg-fb dg-grp" href="${esc(st.groupUrl)}" target="_blank" rel="noopener">Open ${esc(st.groupName)} ›</a>` : '') : `<button class="dg-fb" type="button">f&nbsp;&nbsp;SHARE TO THE GROUP</button>`}<div class="dg-msg"><span>${esc(shareText(r, st, o.siteName)).replace(/\n/g, '<br>')}</span><button type="button" class="dg-copy">Copy</button></div></div>` : ''}
      ${st.tester ? `<div class="dg-test">🧪 TEST PLAY – nothing was added to your account</div><button class="dg-btn" type="button" data-dg-again>PLAY AGAIN</button>` : `<a class="dg-btn ghost" href="#home">${o.tomorrow}</a>`}`;
  }

  function mount(host, o) {
    let st = o.state, dead = false; const tomorrowGame = (NAMES[st.tomorrow || st.game] || 'the daily game').toUpperCase();
    o.tomorrow = `BACK TOMORROW · ${tomorrowGame}`;
    const gate = !o.me ? `<button class="dg-btn" data-dg-login>LOG IN TO PLAY</button>` : !st.registered ? `<div class="dg-note">Set up your account on the new site to play – tap “Forgot password” on the log in screen.</div>` : '';
    const wireShare = r => { const b = host.querySelector('.dg-fb'); if (!b) return; b.onclick = async () => { b.disabled = true; try { await o.share(r); if (st.played) st.played.shared = true; } catch (e) { b.disabled = false; return; }
      const box = host.querySelector('.dg-share'); box.classList.add('done'); box.querySelector('small').textContent = '✓ Shared – you’re in tonight’s draw'; b.remove(); if (st.groupUrl) box.insertAdjacentHTML('beforeend', `<a class="dg-fb dg-grp" href="${esc(st.groupUrl)}" target="_blank" rel="noopener">Open ${esc(st.groupName)} ›</a>`); }; };
    const showResult = (r, live) => { const bot = host.querySelector('.dg-bot'); bot.innerHTML = resultHTML(st, r, o); wireShare(r); const cp = bot.querySelector('.dg-copy'); if (cp) cp.onclick = async () => { try { await navigator.clipboard.writeText(shareText(r, st, o.siteName)); cp.textContent = 'Copied ✓'; } catch { cp.textContent = 'Press & hold to copy'; } }; const ag = bot.querySelector('[data-dg-again]'); if (ag) ag.onclick = () => o.again();
      if (live) { const sb = host.querySelector('.dg-sub'); if (sb) sb.textContent = r.k === 'none' ? (st.game === 'vault' ? 'So close – the last number slipped' : 'So close – not this time') : ({ vault: 'You cracked the combination!', wheel: 'The wheel has spoken!', duck: 'You hooked a winner!', scratch: 'Three of a kind!', penny: 'Over the edge!', chest: 'You found the treasure!', lights: 'You stopped on a winner!' })[st.game] || 'Winner!';
        setTimeout(() => { const b = bot.getBoundingClientRect(), over = b.bottom - (innerHeight - (innerWidth < 700 ? 120 : 20)); if (over > 0) window.scrollBy({ top: over, behavior: 'smooth' }); }, 300); } if (r.k !== 'none') { host.querySelector('.dg').classList.add('won'); host.querySelector('.dg-h').textContent = st.game === 'vault' ? 'VAULT OPEN' : r.k === 'ticket' ? ((r.qty || 1) > 1 ? 'FREE TICKETS' : 'FREE TICKET') : 'WINNER'; } };

    // ---------- the five extra games: each acts out the result the server already picked ----------
    const segLabel = s => s.k === 'none' ? '✖' : s.k === 'ticket' ? (s.label.includes('TICKETS') ? s.label.split('\n')[0] + ' 🎟️' : '🎟️') : s.label;
    const resLabel = r => r.k === 'none' ? '✖' : r.k === 'ticket' ? ((r.qty || 1) > 1 ? r.qty + ' 🎟️' : '🎟️') : money(r.amount);
    const pool = () => { const L = (st.segs || []).filter(x => x.k !== 'none').map(segLabel); return L.length ? [...new Set(L)] : ['10p', '20p', '🎟️']; };
    const fakeOther = not => { const P = pool().filter(x => x !== not); return P[Math.floor(Math.random() * P.length)] || '10p'; };
    const doPlay = async () => { const r = await o.play(); st = r.state; return r.res; };
    const winFx = res => { if (res.k !== 'none') { (res.k === 'credit' && res.amount >= 100 ? S().big : S().win)(); buzz([40, 60, 40, 60, 140]); try { IGames.burst(host.querySelector('.dg'), 'standard'); } catch { } } else { S().lose(); buzz([60, 40, 60]); } };
    const anim = (ms, f) => new Promise(done => { const t0 = performance.now(), step = n => { if (dead) return done(); const k = Math.min(1, (n - t0) / ms); f(k); if (k < 1) requestAnimationFrame(step); else done(); }; requestAnimationFrame(step); });
    const P = st.played;

    if (st.game === 'duck') {
      host.innerHTML = shell(st, 'HOOK-A-DUCK', P ? (P.res.k !== 'none' ? 'You hooked a winner today' : 'No luck on the hook today') : 'Tap HOOK as a duck floats under the line',
        `<svg class="dg-svg" viewBox="-170 -40 340 400"></svg>`, P ? '' : (gate || '<button class="dg-btn" data-dg-go>🪝 HOOK!</button>'));
      const svg = host.querySelector('.dg-svg'); svg.innerHTML = DEFS + `<linearGradient id="dgWater" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d3a7a"/><stop offset="1" stop-color="#03122e"/></linearGradient><linearGradient id="dgDuck" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset=".45" stop-color="#ffd24a"/><stop offset="1" stop-color="#c8891a"/></linearGradient><linearGradient id="dgWood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a3d16"/><stop offset=".5" stop-color="#4a220a"/><stop offset="1" stop-color="#2a1205"/></linearGradient>`;
      const g = el(svg, 'g', { filter: 'url(#dgSh)' }); el(g, 'rect', { x: -160, y: -30, width: 320, height: 380, rx: 22, fill: '#0e0b05', stroke: 'url(#dgGold)', 'stroke-width': 5 });
      const bl = el(g, 'g', { class: 'dg-bulbs' }); for (let i = 0; i < 30; i++) { const t = i / 30, x = t < .25 ? -160 + t * 4 * 320 : t < .5 ? 160 : t < .75 ? 160 - (t - .5) * 4 * 320 : -160, y = t < .25 ? -30 : t < .5 ? -30 + (t - .25) * 4 * 380 : t < .75 ? 350 : 350 - (t - .75) * 4 * 380, b = el(bl, 'g', { class: i % 2 ? 'b1' : 'b2' }); el(b, 'circle', { cx: x, cy: y, r: 7, fill: 'url(#dgBulb)' }); el(b, 'circle', { cx: x, cy: y, r: 2.2, fill: '#fff' }); }
      el(g, 'rect', { x: -148, y: -18, width: 296, height: 356, rx: 14, fill: 'url(#dgWater)' });
      [162, 262].forEach((y, k) => el(g, 'path', { d: `M-148 ${y} Q-120 ${y - 12} -92 ${y} T-36 ${y} T20 ${y} T76 ${y} T132 ${y}`, stroke: '#7fc3ff', 'stroke-width': 2.5 - k, fill: 'none', opacity: k ? .35 : .7 }));
      el(g, 'rect', { x: -148, y: -18, width: 296, height: 40, fill: 'url(#dgWood)' }); el(g, 'text', { y: 9, 'text-anchor': 'middle', 'font-size': 15, fill: '#ffd24a', 'font-family': '"Russo One",Inter,sans-serif', 'letter-spacing': 4 }, 'HOOK · A · DUCK');
      const cp = el(svg, 'clipPath', { id: 'dgPond' }); el(cp, 'rect', { x: -148, y: -18, width: 296, height: 356, rx: 14 }); const pond = el(svg, 'g', { 'clip-path': 'url(#dgPond)' });
      const hook = el(pond, 'g'); el(hook, 'line', { x1: 0, y1: 22, x2: 0, y2: 104, stroke: '#e8c55a', 'stroke-width': 2.5 }); el(hook, 'path', { d: 'M0 104 q0 14 -11 14 q-9 0 -9 -9', fill: 'none', stroke: 'url(#dgGold)', 'stroke-width': 4, 'stroke-linecap': 'round' });
      const mkDuck = (row) => { const d = el(pond, 'g'), inner = el(d, 'g'); el(inner, 'ellipse', { cx: 0, cy: 18, rx: 34, ry: 18, fill: 'url(#dgDuck)', stroke: '#8a5a06', 'stroke-width': 1.5 }); el(inner, 'circle', { cx: -14, cy: -8, r: 16, fill: 'url(#dgDuck)', stroke: '#8a5a06', 'stroke-width': 1.5 });
        el(inner, 'path', { d: 'M-29 -6 L-44 -2 L-30 2Z', fill: '#ff7a1a', stroke: '#a33a00' }); el(inner, 'circle', { cx: -19, cy: -12, r: 3.2, fill: '#111' }); el(inner, 'rect', { x: -18, y: 22, width: 36, height: 13, rx: 6, fill: '#0b0a12', stroke: 'url(#dgGold)', 'stroke-width': 1.5 });
        const lab = el(inner, 'text', { y: 32, 'text-anchor': 'middle', 'font-size': 9, 'font-weight': 900, fill: '#ffd24a', 'font-family': 'Inter,sans-serif' }, '?'); return { d, inner, lab, row, x: 0 }; };
      const ducks = []; for (let i = 0; i < 4; i++) { const k = mkDuck(0); k.x = -170 + i * 110; ducks.push(k); } for (let i = 0; i < 3; i++) { const k = mkDuck(1); k.x = -120 + i * 140; ducks.push(k); }
      let run = !P, tt = 0; const place = () => ducks.forEach((k, i) => { const y = (k.row ? 250 : 150) + Math.sin(tt / 300 + i) * 3; k.d.setAttribute('transform', `translate(${k.x} ${y})${k.row ? ' scale(.92)' : ''}`); });
      const loop = () => { if (dead || !run) return; tt += 16; ducks.forEach(k => { k.x += k.row ? -0.55 : 0.8; if (k.x > 200) k.x -= 440; if (k.x < -200) k.x += 420; }); place(); requestAnimationFrame(loop); };
      if (P) { ducks.forEach(k => { k.x = k.row ? k.x : 999; }); const k = ducks[0]; k.x = 0; place(); k.d.setAttribute('transform', 'translate(0 70)'); k.lab.textContent = resLabel(P.res); showResult(P.res); return { destroy() { dead = true; } }; }
      place(); requestAnimationFrame(loop);
      const lg = host.querySelector('[data-dg-login]'); if (lg) lg.onclick = o.login; const go = host.querySelector('[data-dg-go]');
      if (go) go.onclick = async () => { go.disabled = true; let res; try { res = await doPlay(); } catch { go.disabled = false; return; } run = false;
        const top = ducks.filter(k => !k.row).sort((a, z) => Math.abs(a.x) - Math.abs(z.x))[0], x0 = top.x; S().whoosh();
        await anim(500, k => { top.x = x0 * (1 - ease(k)); place(); });
        await anim(500, k => { const y = 150 - 80 * ease(k); top.d.setAttribute('transform', `translate(0 ${y})`); hook.setAttribute('transform', `translate(0 ${-80 * ease(k) + 30})`); }); S().clack();
        await anim(260, k => top.inner.setAttribute('transform', `scale(${1 - k} 1)`)); top.lab.textContent = resLabel(res); top.lab.setAttribute('font-size', resLabel(res).length > 4 ? 7.5 : 10);
        if (res.k === 'none') top.lab.setAttribute('fill', '#ff6b6b');
        await anim(260, k => top.inner.setAttribute('transform', `scale(${k} 1)`)); await wait(250); winFx(res); showResult(res, true); };
      return { destroy() { dead = true; } };
    }

    if (st.game === 'scratch') {
      host.innerHTML = shell(st, 'GOLDEN SCRATCH', P ? (P.res.k !== 'none' ? 'You matched 3 today' : 'No match today') : 'Scratch all 3 panels – match 3 to win',
        `<div class="sc-card"><div class="sc-h"><small>GOLDEN</small><b>SCRATCH</b><i>MATCH 3 · WIN THE PRIZE SHOWN</i></div><div class="sc-row">${[0, 1, 2].map(i => `<div class="sc-p"><span class="sc-s">?</span><canvas></canvas></div>`).join('')}</div><div class="sc-coin"></div></div>`,
        P ? '' : (gate || '<button class="dg-btn ghost" data-dg-go>REVEAL ALL</button>'));
      const panes = [...host.querySelectorAll('.sc-p')], syms = r => { if (r.k !== 'none') { const s = resLabel(r); return [s, s, s]; } const a = fakeOther(), b = fakeOther(a); return Math.random() < .5 ? [a, a, b] : [a, b, a]; };
      const setSyms = S3 => panes.forEach((p, i) => { p.querySelector('.sc-s').textContent = S3[i]; });
      if (P) { setSyms(syms(P.res)); panes.forEach(p => p.classList.add('done')); if (P.res.k !== 'none') panes.forEach(p => p.classList.add('win')); showResult(P.res); return { destroy() { dead = true; } }; }
      const lg = host.querySelector('[data-dg-login]'); if (lg) { lg.onclick = o.login; panes.forEach(p => p.classList.add('locked')); }
      let res = null, busy = false, done = 0, finished = false;
      const finish = async () => { if (finished) return; finished = true; if (res.k !== 'none') panes.forEach(p => p.classList.add('win')); await wait(300); winFx(res); showResult(res, true); };
      const clearPane = p => { if (p.classList.contains('done')) return; p.classList.add('done'); S().clack(); buzz(15); if (++done === 3) finish(); };
      const ensure = async () => { if (res || busy) return !!res; busy = true; try { res = await doPlay(); setSyms(syms(res)); } catch { busy = false; return false; } busy = false; return true; };
      panes.forEach(p => { const cv = p.querySelector('canvas'), ctx = cv.getContext('2d'); const fit = () => { const r = p.getBoundingClientRect(); cv.width = r.width * 2; cv.height = r.height * 2;
          const gr = ctx.createLinearGradient(0, 0, cv.width, cv.height); ['#e9edf5', '#9aa3b5', '#f5f7fb', '#8790a3', '#d7dce6'].forEach((c, i) => gr.addColorStop(i / 4, c)); ctx.fillStyle = gr; ctx.fillRect(0, 0, cv.width, cv.height);
          ctx.fillStyle = 'rgba(80,88,104,.7)'; ctx.font = `900 ${cv.width / 7}px Inter,Arial`; ctx.textAlign = 'center'; ctx.fillText('SCRATCH', cv.width / 2, cv.height / 2 + cv.width / 20); ctx.globalCompositeOperation = 'destination-out'; };
        requestAnimationFrame(fit); let down = false, n = 0;
        const scr = async e => { if (lg || !down) return; if (!res) { if (!(await ensure())) return; } const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * 2, y = (e.clientY - r.top) * 2; ctx.beginPath(); ctx.arc(x, y, cv.width / 7, 0, 7); ctx.fill(); if (++n % 6 === 0) S().tick();
          if (n % 8 === 0) { const d = ctx.getImageData(0, 0, cv.width, cv.height).data; let c = 0; for (let i = 3; i < d.length; i += 64) if (!d[i]) c++; if (c / (d.length / 64) > .5) clearPane(p); } };
        cv.addEventListener('pointerdown', e => { down = true; cv.setPointerCapture(e.pointerId); scr(e); }); cv.addEventListener('pointermove', scr); cv.addEventListener('pointerup', () => down = false); cv.addEventListener('pointercancel', () => down = false); });
      const go = host.querySelector('[data-dg-go]'); if (go) go.onclick = async () => { go.disabled = true; if (!(await ensure())) { go.disabled = false; return; } for (const p of panes) { clearPane(p); await wait(350); } go.remove(); };
      return { destroy() { dead = true; } };
    }

    if (st.game === 'penny') {
      host.innerHTML = shell(st, 'PENNY FALLS', P ? (P.res.k !== 'none' ? 'Over the edge – you won!' : 'Teetering on the edge today') : 'Drop your coin – push the pile over the edge',
        `<svg class="dg-svg" viewBox="-170 -20 340 410"></svg>`, P ? '' : (gate || '<button class="dg-btn" data-dg-go>🪙 DROP COIN</button>'));
      const svg = host.querySelector('.dg-svg'); svg.innerHTML = DEFS + `<linearGradient id="dgWood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a3d16"/><stop offset=".5" stop-color="#4a220a"/><stop offset="1" stop-color="#2a1205"/></linearGradient><linearGradient id="dgGlass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="rgba(255,255,255,.16)"/><stop offset=".5" stop-color="rgba(255,255,255,.02)"/><stop offset="1" stop-color="rgba(255,255,255,.08)"/></linearGradient>`;
      const coin = (p, x, y, r = 11) => { const c = el(p, 'g', { transform: `translate(${x} ${y})` }); el(c, 'ellipse', { rx: r, ry: r * .42, cy: r * .18, fill: '#7a520a' }); el(c, 'ellipse', { rx: r, ry: r * .42, fill: 'url(#dgGold)', stroke: '#5a3d06', 'stroke-width': .8 }); return c; };
      const g = el(svg, 'g', { filter: 'url(#dgSh)' }); el(g, 'rect', { x: -160, y: -10, width: 320, height: 390, rx: 18, fill: '#14070a', stroke: 'url(#dgGold)', 'stroke-width': 5 });
      el(g, 'rect', { x: -156, y: -6, width: 312, height: 52, rx: 14, fill: 'url(#dgRed)' }); el(g, 'text', { y: 28, 'text-anchor': 'middle', 'font-size': 24, fill: 'url(#dgGold)', 'font-family': '"Russo One",Inter,sans-serif', 'letter-spacing': 4 }, 'PENNY FALLS');
      const bl = el(g, 'g', { class: 'dg-bulbs' }); for (let i = 0; i < 18; i++) { const b = el(bl, 'g', { class: i % 2 ? 'b1' : 'b2' }); el(b, 'circle', { cx: -150 + i * 17.6, cy: 44, r: 6, fill: 'url(#dgBulb)' }); el(b, 'circle', { cx: -150 + i * 17.6, cy: 44, r: 2, fill: '#fff' }); }
      el(g, 'rect', { x: -148, y: 56, width: 296, height: 250, fill: '#07070c' }); el(g, 'path', { d: 'M-140 120 H140 L150 300 H-150Z', fill: '#1a1410' });
      const pusher = el(g, 'g'); el(pusher, 'rect', { x: -120, y: 70, width: 240, height: 40, rx: 4, fill: 'url(#dgSteel)' }); el(pusher, 'text', { y: 96, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 900, fill: '#1c1f26', 'font-family': 'Inter,sans-serif', 'letter-spacing': 3 }, '◀ PUSHER ▶');
      const pile = el(g, 'g'); for (let i = 0; i < 40; i++) coin(pile, -120 + (i * 37) % 240 + (i * 13) % 9, 130 + Math.floor(i / 9) * 26 + (i * 7) % 8);
      const edge = el(g, 'g'); const edgeC = [-90, -45, 0, 45, 90].map(x => coin(edge, x, 282));
      const tok = el(g, 'g', { transform: 'translate(-20 262)' }); el(tok, 'rect', { x: -26, y: -13, width: 52, height: 26, rx: 6, fill: 'url(#dgGold)', stroke: '#5a3d06' }); const tl = el(tok, 'text', { y: 5, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 900, fill: '#3a2200', 'font-family': '"Russo One",Inter,sans-serif' }, '?');
      el(g, 'rect', { x: -148, y: 306, width: 296, height: 64, fill: 'url(#dgWood)' }); el(g, 'text', { y: 344, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 900, fill: '#ffd24a', 'font-family': 'Inter,sans-serif', 'letter-spacing': 4 }, 'PRIZE TRAY'); el(g, 'rect', { x: -148, y: 56, width: 296, height: 250, fill: 'url(#dgGlass)' });
      if (P) { tl.textContent = resLabel(P.res); if (P.res.k !== 'none') tok.setAttribute('transform', 'translate(0 340) rotate(-8)'); showResult(P.res); return { destroy() { dead = true; } }; }
      let px = 0, run = true; const sway = () => { if (dead || !run) return; px += .03; pusher.setAttribute('transform', `translate(0 ${Math.sin(px) * 6 + 6})`); requestAnimationFrame(sway); }; requestAnimationFrame(sway);
      const lg = host.querySelector('[data-dg-login]'); if (lg) lg.onclick = o.login; const go = host.querySelector('[data-dg-go]');
      if (go) go.onclick = async () => { go.disabled = true; let res; try { res = await doPlay(); } catch { go.disabled = false; return; } tl.textContent = resLabel(res);
        const dc = coin(g, 0, 0, 13); await anim(600, k => dc.setAttribute('transform', `translate(0 ${10 + 115 * k * k})`)); S().clack(); dc.remove();
        for (let r = 0; r < 2; r++) { await anim(450, k => { const v = Math.sin(k * Math.PI); pusher.setAttribute('transform', `translate(0 ${14 * v + 6})`); pile.setAttribute('transform', `translate(0 ${(r * 8) + 8 * ease(k)})`); edge.setAttribute('transform', `translate(0 ${(r * 6) + 6 * ease(k)})`); tok.setAttribute('transform', `translate(-20 ${262 + r * 6 + 6 * ease(k)})`); }); S().tick(); }
        if (res.k !== 'none') { S().whoosh(); await anim(700, k => { tok.setAttribute('transform', `translate(${-20 + 20 * k} ${274 + 66 * k * k}) rotate(${-8 * k})`); edgeC.forEach((c, i) => c.setAttribute('transform', `translate(${[-90, -45, 0, 45, 90][i]} ${282 + 60 * k * k})`)); }); }
        else { await anim(900, k => { const w = Math.sin(k * Math.PI * 6) * (1 - k) * 8; tok.setAttribute('transform', `translate(-20 274) rotate(${w})`); }); }
        run = false; await wait(200); winFx(res); showResult(res, true); };
      return { destroy() { dead = true; } };
    }

    if (st.game === 'chest') {
      host.innerHTML = shell(st, 'TREASURE CHESTS', P ? (P.res.k !== 'none' ? 'You found the treasure today' : 'Empty chest today') : 'Three chests washed up on Sheppey beach – pick one',
        `<svg class="dg-svg" viewBox="-170 -40 340 360"></svg>`, P ? '' : (gate || '<div class="dg-tap" data-dg-hint>👆 TAP A CHEST TO OPEN IT</div>'));
      const svg = host.querySelector('.dg-svg'); svg.innerHTML = DEFS + `<linearGradient id="dgWood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a3d16"/><stop offset=".5" stop-color="#4a220a"/><stop offset="1" stop-color="#2a1205"/></linearGradient><linearGradient id="dgSand" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a2a12"/><stop offset="1" stop-color="#120c04"/></linearGradient>`;
      el(svg, 'circle', { cx: 120, cy: -6, r: 20, fill: '#fff6c9', opacity: .5 }); el(svg, 'ellipse', { cx: 0, cy: 270, rx: 190, ry: 90, fill: 'url(#dgSand)' }); el(svg, 'path', { d: 'M-170 190 Q-80 170 0 184 T170 180', stroke: '#7fc3ff', 'stroke-width': 2, fill: 'none', opacity: .35 });
      const C = [[-108, 232, .82], [0, 206, 1.05], [108, 232, .82]].map(([x, y, s], i) => { const c = el(svg, 'g', { transform: `translate(${x} ${y}) scale(${s})`, filter: 'url(#dgSh)', class: 'dg-chest', 'data-i': i }), glow = el(c, 'ellipse', { cx: 0, cy: -40, rx: 70, ry: 50, fill: '#ffd24a', opacity: 0 });
        el(c, 'rect', { x: -50, y: -30, width: 100, height: 62, rx: 6, fill: 'url(#dgWood)', stroke: 'url(#dgGold)', 'stroke-width': 3 }); const loot = el(c, 'text', { y: -40, 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 900, fill: '#ffd24a', 'font-family': '"Russo One",Inter,sans-serif', opacity: 0 }, '');
        const lid = el(c, 'path', { d: 'M-50 -30 Q-50 -72 0 -72 Q50 -72 50 -30Z', fill: 'url(#dgWood)', stroke: 'url(#dgGold)', 'stroke-width': 3 });
        el(c, 'rect', { x: -50, y: -8, width: 100, height: 8, fill: 'url(#dgGold)' }); el(c, 'rect', { x: -26, y: -34, width: 8, height: 66, fill: 'url(#dgGold)' }); el(c, 'rect', { x: 18, y: -34, width: 8, height: 66, fill: 'url(#dgGold)' }); el(c, 'rect', { x: -9, y: -14, width: 18, height: 22, rx: 3, fill: 'url(#dgGold)', stroke: '#5a3d06' });
        const q = el(c, 'text', { y: -84, 'text-anchor': 'middle', 'font-size': 26, 'font-weight': 900, fill: '#ffd24a', 'font-family': '"Russo One",Inter,sans-serif' }, '?'); return { c, lid, loot, glow, q }; });
      const open = async (k, lab, good, fast) => { C[k].q.remove(); await anim(fast ? 1 : 450, t => C[k].lid.setAttribute('transform', `translate(0 ${-26 * ease(t)}) rotate(${-18 * ease(t)} -50 -30)`)); C[k].loot.textContent = lab; C[k].loot.setAttribute('fill', good ? '#ffd24a' : '#ff6b6b'); C[k].loot.setAttribute('opacity', 1); if (good) C[k].glow.setAttribute('opacity', .45); };
      if (P) { await0(); return { destroy() { dead = true; } }; }
      function await0() { open(1, resLabel(P.res), P.res.k !== 'none', true); [0, 2].forEach(k => { C[k].c.setAttribute('opacity', .45); }); showResult(P.res); }
      const lg = host.querySelector('[data-dg-login]'); if (lg) lg.onclick = o.login; let busy = !!lg;
      C.forEach((ch, k) => ch.c.addEventListener('click', async () => { if (busy) return; busy = true; let res; try { res = await doPlay(); } catch { busy = false; return; }
        S().antic(1); await anim(500, t => ch.c.setAttribute('transform', ch.c.getAttribute('transform').replace(/ rotate\([^)]*\)/, '') + ` rotate(${Math.sin(t * Math.PI * 6) * 4})`)); S().lever();
        await open(k, resLabel(res), res.k !== 'none'); await wait(500); const others = [0, 1, 2].filter(i => i !== k), lose = res.k === 'none';
        for (const [n, i] of others.entries()) { await open(i, lose && n === 0 ? fakeOther() : '✖', lose && n === 0); C[i].c.setAttribute('opacity', .55); await wait(250); }
        winFx(res); showResult(res, true); }));
      return { destroy() { dead = true; } };
    }

    if (st.game === 'lights') {
      host.innerHTML = shell(st, 'STOP THE LIGHTS', P ? (P.res.k !== 'none' ? 'You stopped on a winner' : 'Just missed it today') : 'Lights race round – hit STOP on a prize',
        `<svg class="dg-svg" viewBox="-170 -170 340 340"></svg>`, P ? '' : (gate || '<button class="dg-btn" data-dg-go>✋ STOP!</button>'));
      const svg = host.querySelector('.dg-svg'); svg.innerHTML = DEFS; const g = el(svg, 'g', { filter: 'url(#dgSh)' }); el(g, 'circle', { r: 160, fill: 'url(#dgGold)' }); el(g, 'circle', { r: 150, fill: '#0b0a12' });
      const segs = st.segs || [], N = 24, labs = Array.from({ length: N }, (_, i) => segs.length ? segs[i % segs.length] : { k: 'none', label: '✖' }), top = Math.max(0, ...segs.filter(x => x.k === 'credit').map(x => parseFloat(String(x.label).replace(/[£p]/g, '')) * (String(x.label).includes('£') ? 100 : 1)));
      const L = labs.map((s, i) => { const a = i / N * TAU - Math.PI / 2, x = 126 * Math.cos(a), y = 126 * Math.sin(a), lg = el(g, 'g', { transform: `translate(${x} ${y})` }), halo = el(lg, 'circle', { r: 25, fill: 'url(#dgBulb)', opacity: 0 }),
        b = el(lg, 'circle', { r: 17, fill: s.big ? 'url(#dgGold)' : 'url(#dgBlk)', stroke: s.big ? '#fff6c9' : '#6b5a2a', 'stroke-width': 2 }), t = el(lg, 'text', { y: 4, 'text-anchor': 'middle', 'font-size': segLabel(s).length > 3 ? 8.5 : 11, 'font-weight': 900, fill: s.big ? '#3a2200' : '#e8d9a8', 'font-family': 'Inter,sans-serif' }, segLabel(s)); return { s, halo, b, t }; });
      el(g, 'circle', { r: 84, fill: 'url(#dgRed)', stroke: 'url(#dgGold)', 'stroke-width': 4 }); el(g, 'circle', { r: 70, fill: 'none', stroke: '#ffe58a', 'stroke-width': 1, 'stroke-dasharray': '2 4' });
      el(g, 'text', { y: -16, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 800, fill: '#ffd9a0', 'font-family': 'Inter,sans-serif', 'letter-spacing': 3 }, 'STOP ON'); el(g, 'text', { y: 22, 'text-anchor': 'middle', 'font-size': 38, 'font-family': '"Russo One",Inter,sans-serif', 'font-weight': 700, fill: 'url(#dgGold)' }, top ? money(top) : 'A PRIZE'); el(g, 'text', { y: 42, 'text-anchor': 'middle', 'font-size': 10, 'font-weight': 800, fill: '#ffd9a0', 'font-family': 'Inter,sans-serif', 'letter-spacing': 3 }, 'TOP PRIZE');
      let cur = 0; const light = (i, on) => { const x = L[i]; x.halo.setAttribute('opacity', on ? .95 : 0); x.b.setAttribute('fill', on ? '#ffe9a0' : x.s.big ? 'url(#dgGold)' : 'url(#dgBlk)'); x.t.setAttribute('fill', on || x.s.big ? '#3a2200' : '#e8d9a8'); };
      const findIdx = r => { const want = (r.k === 'none' ? L.map((x, i) => [x, i]).filter(([x]) => x.s.k === 'none') : L.map((x, i) => [x, i]).filter(([x]) => x.s.k === r.k && x.s.label === r.label)).map(([, i]) => i);
        if (r.k === 'none') { const nearBig = want.filter(i => L[(i + 1) % N].s.big || L[(i + N - 1) % N].s.big); if (nearBig.length) return nearBig[0]; } return want.length ? want[Math.floor(Math.random() * want.length)] : 0; };
      if (P) { light(findIdx(P.res), true); showResult(P.res); return { destroy() { dead = true; } }; }
      let run = true, spd = 70; const chase = () => { if (dead || !run) return; light(cur, false); cur = (cur + 1) % N; light(cur, true); setTimeout(chase, spd); }; chase();
      const lg = host.querySelector('[data-dg-login]'); if (lg) lg.onclick = o.login; const go = host.querySelector('[data-dg-go]');
      if (go) go.onclick = async () => { go.disabled = true; let res; try { res = await doPlay(); } catch { go.disabled = false; return; } run = false; const target = findIdx(res); let steps = ((target - cur + N) % N) + N; S().antic(1);
        while (steps-- > 0 && !dead) { light(cur, false); cur = (cur + 1) % N; light(cur, true); S().tick(); await wait(60 + Math.pow(Math.max(0, 14 - steps), 2) * 3.2); }
        for (let f = 0; f < 6; f++) { light(cur, f % 2 === 1); await wait(110); } light(cur, true); winFx(res); showResult(res, true); };
      return { destroy() { dead = true; } };
    }

    if (st.game === 'vault') {
      host.innerHTML = shell(st, 'THE VAULT', st.played ? (st.played.res.k !== 'none' ? 'You cracked it today' : 'Locked tight today') : 'Tap LOCK IN to stop the dial on each number',
        `<svg class="dg-svg" viewBox="-165 -170 330 340"></svg><div class="dg-code"><span>–</span><span>–</span><span>–</span></div>`,
        st.played ? '' : `${potHTML(st)}${gate || '<div class="dg-tap" data-dg-hint>👆 TAP THE CENTRE OF THE DIAL TO LOCK IN</div>'}`);
      const svg = host.querySelector('.dg-svg'), boxes = [...host.querySelectorAll('.dg-code span')];
      if (st.played) { const r = st.played.res; if (r.k !== 'none') { vaultOpenSVG(svg).setAttribute('transform', 'translate(-150 0) scale(.3 1)'); boxes.forEach(b => { b.className = 'ok'; b.textContent = '✓'; }); } else { vaultSVG(svg); boxes.forEach((b, i) => { b.className = i < 2 ? 'ok' : 'bad'; b.textContent = i < 2 ? '✓' : '✗'; }); } showResult(r); return { destroy() { dead = true; } }; }
      const { dial, num, hub } = vaultSVG(svg); let ang = 0, spinning = true, last = 0, step = 0, res = null, busy = false;
      const code = [3 + Math.floor(Math.random() * 30), 35 + Math.floor(Math.random() * 30), 66 + Math.floor(Math.random() * 30)];
      host.querySelector('.dg-sub').innerHTML = `Combination <b style="color:#ffd24a">${code.join(' · ')}</b> – tap the centre to stop on each number`;
      const show = () => { dial.setAttribute('transform', `rotate(${ang})`); const n = ((Math.round(-ang / 3.6) % 100) + 100) % 100; num.textContent = String(n).padStart(2, '0'); const tk = Math.floor(ang / 3.6); if (tk !== last) { last = tk; if (Math.random() < 0.5) S().tick(); } };
      const loop = t => { if (dead) return; if (spinning) { ang += 2.4 + step * 0.9; show(); } requestAnimationFrame(loop); }; requestAnimationFrame(loop);
      const lg = host.querySelector('[data-dg-login]'), hint = host.querySelector('[data-dg-hint]'); if (lg) lg.onclick = o.login;
      const go = { set disabled(v) { hub.classList.toggle('off', v); }, set textContent(v) { if (hint) hint.textContent = '👆 ' + v; } };
      if (!lg && hint) hub.classList.add('live'); else hub.classList.add('off');
      if (hint) hub.addEventListener('click', async () => { if (busy) return; busy = true; go.disabled = true;
        try { if (!res) { const r = await o.play(); res = r.res; st = r.state; } } catch (e) { busy = false; go.disabled = false; return; }
        spinning = false; const near = res.k === 'none' && step === 2, target = near ? code[step] + (Math.random() < 0.5 ? 1 : -1) * (1 + Math.floor(Math.random() * 2)) : code[step];
        const want = -target * 3.6, from = ang; let to = want; while (to <= from + 200) to += 360; const T = 900 + step * 300, t0 = performance.now();
        await new Promise(done => { const f = now => { if (dead) return done(); const k = Math.min(1, (now - t0) / T); ang = from + (to - from) * ease(k); show(); if (k < 1) requestAnimationFrame(f); else done(); }; requestAnimationFrame(f); });
        const b = boxes[step]; if (near) { b.className = 'bad'; b.textContent = String(((target % 100) + 100) % 100); S().lose(); buzz([60, 40, 60]); }
        else { b.className = 'ok'; b.textContent = String(target); S().clack(); buzz(25); }
        step++;
        if (near) { await wait(700); showResult(res, true); return; }
        if (step < 3) { await wait(250); spinning = true; busy = false; go.disabled = false; go.textContent = step === 2 ? 'TAP THE CENTRE FOR THE LAST NUMBER' : 'TAP THE CENTRE TO LOCK IN'; return; }
        // cracked – swing the door open
        S().lever(); await wait(400); const door = vaultOpenSVG(svg), d0 = performance.now(); S().thud();
        (function sw(n) { if (dead) return; const k = ease(Math.min(1, (n - d0) / 1100)); door.setAttribute('transform', `translate(${-150 * k} 0) scale(${1 - 0.7 * k} 1)`); if (k < 1) requestAnimationFrame(sw); })(d0);
        await wait(700); (res.k === 'credit' && res.amount >= 100 ? S().big : S().win)(); buzz([40, 60, 40, 60, 140]); try { IGames.burst(host.querySelector('.dg'), 'standard'); } catch { }
        showResult(res, true); });
      return { destroy() { dead = true; } };
    }

    // wheel
    const segs = st.segs || [], N = segs.length || 1;
    host.innerHTML = shell(st, 'GRAND WHEEL', st.played ? (st.played.res.k !== 'none' ? 'The wheel has spoken' : 'Not today') : 'Hold to power up · let go to spin',
      `<svg class="dg-svg" viewBox="-170 -180 340 380"></svg>`,
      st.played ? '' : `<div class="dg-pot dg-pow"><span>POWER</span><i><em></em></i></div>${potHTML(st)}${gate || '<button class="dg-btn" data-dg-go>HOLD &amp; SPIN</button>'}`);
    const svg = host.querySelector('.dg-svg'), { rot, ptr, bulbs } = wheelSVG(svg, segs); let ang = 0;
    const setA = a => { ang = a; rot.setAttribute('transform', `rotate(${a})`); };
    if (st.played) { setA(-(st.played.res.seg || 0) * 360 / N); showResult(st.played.res); return { destroy() { dead = true; } }; }
    let idle = true; const drift = () => { if (dead || !idle) return; setA(ang + 0.15); requestAnimationFrame(drift); }; requestAnimationFrame(drift);
    const go = host.querySelector('[data-dg-go]'), lg = host.querySelector('[data-dg-login]'), bar = host.querySelector('.dg-pow em'); if (lg) lg.onclick = o.login;
    if (go) { let pow = 0, dir = 1, holding = false, raf, done = false;
      const pump = () => { if (!holding) return; pow += dir * 0.022; if (pow >= 1) { pow = 1; dir = -1; } if (pow <= 0.15) { pow = 0.15; dir = 1; } bar.style.width = (pow * 100) + '%'; raf = requestAnimationFrame(pump); };
      const down = e => { e.preventDefault(); if (done || holding) return; holding = true; pow = 0.15; dir = 1; go.classList.add('dg-holding'); S().antic(1); pump(); };
      const up = async e => { if (!holding || done) return; holding = false; cancelAnimationFrame(raf); done = true; go.classList.remove('dg-holding'); go.disabled = true; go.textContent = 'SPINNING…';
        let res; try { const r = await o.play(); res = r.res; st = r.state; } catch (er) { done = false; go.disabled = false; go.textContent = 'HOLD & SPIN'; return; }
        idle = false; bulbs.classList.add('chase'); const turns = 4 + Math.round(pow * 4), jitter = (Math.random() - 0.5) * (360 / N) * 0.6, target = -res.seg * 360 / N + jitter;
        const from = ang; let to = target; while (to < from + turns * 360) to += 360; const T = 4200 + pow * 2200, t0 = performance.now(); let lastSeg = Math.floor(from / (360 / N));
        S().whoosh(); await new Promise(fin => { const f = now => { if (dead) return fin(); const k = Math.min(1, (now - t0) / T); setA(from + (to - from) * ease(k)); const sg = Math.floor((ang + 180 / N) / (360 / N));
          if (sg !== lastSeg) { lastSeg = sg; S().tick(); ptr.setAttribute('transform', 'rotate(-7 0 -150)'); setTimeout(() => ptr.removeAttribute('transform'), 70); } if (k < 1) requestAnimationFrame(f); else fin(); }; requestAnimationFrame(f); });
        bulbs.classList.remove('chase'); bulbs.classList.add(res.k !== 'none' ? 'flash' : 'dim'); await wait(350);
        if (res.k !== 'none') { (res.k === 'credit' && res.amount >= 100 ? S().big : S().win)(); buzz([40, 60, 40, 60, 140]); try { IGames.burst(host.querySelector('.dg'), 'standard'); } catch { } } else { S().lose(); }
        showResult(res, true); };
      go.addEventListener('pointerdown', down); go.addEventListener('pointerup', up); go.addEventListener('pointerleave', up); go.addEventListener('pointercancel', up);
      go.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) down(e); }); go.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') up(e); }); }
    return { destroy() { dead = true; } };
  }
  const ago = t => { const m = Math.max(0, Math.round((Date.now() - Date.parse(t)) / 6e4)); return m < 1 ? 'now' : m < 60 ? m + 'm' : m < 1440 ? Math.round(m / 60) + 'h' : Math.round(m / 1440) + 'd'; };
  const feedHTML = L => !L || !L.length ? '' : `<div class="dg-feed"><h3><i></i>RECENT PLAYERS</h3>${L.map(x => `<div class="dgf ${x.prize ? 'won' : ''}"><span class="dgf-n"><b>${esc(x.name)}</b>${x.town ? `, ${esc(x.town)}` : ''}</span><span class="dgf-p">${x.prize ? '🏆 ' + esc(x.prize) : '<em>no prize this time</em>'}</span><small>${ago(x.at)}</small></div>`).join('')}</div>`;
  // the ready-made post text people paste into the group (Facebook doesn't let websites fill it in for them)
  const shareText = (r, st, name) => { const g = VERB[(st && st.game)] || 'played', w = r && r.k !== 'none' ? ` and won ${winText(r).toLowerCase().replace('1 free ticket', 'a free ticket')}${r.k === 'credit' ? ' credit' : ''} 🎉` : '';
    return `I played the free daily game on ${name || 'Sheppey Comps'} today – ${g}${w}! It's free to play every day, give it a go 👇\n${location.origin}/daily`; };
  // today's prizes – counts go down as prizes are won and the day's pot is used up
  const boardHTML = st => { const B = st && st.on && st.board; if (!B || !B.length) return '';
    const pct = st.pot && st.pot.max ? Math.max(0, Math.min(100, st.pot.left / st.pot.max * 100)) : 0, all = B.every(x => !x.left);
    return `<div class="dg-board"><h3><i></i>TODAY’S PRIZES</h3>
      ${st.pot && st.pot.max ? `<div class="dgb-pot"><div class="dgb-pt"><span>Prize pot left today</span><b>${money(st.pot.left)} <small>of ${money(st.pot.max)}</small></b></div><div class="dgb-bar"><em style="width:${pct}%"></em></div></div>` : ''}
      ${B.map(x => `<div class="dgb-row ${x.left ? '' : 'gone'}"><span class="dgb-ico">${x.k === 'credit' ? '💷' : '🎟️'}</span><span class="dgb-l"><b>${esc(x.label)}</b>${x.comp ? `<small>${esc(x.comp)}</small>` : ''}</span><span class="dgb-r">${x.left ? `<b data-n="${x.left}">${x.left}</b><small>left</small>` : '<b class="dgb-gone">GONE</b>'}${x.won ? `<em>${x.won} won today</em>` : ''}</span></div>`).join('')}
      <p class="dgb-note">${all ? 'All of today’s prizes have been won – new prizes from midnight.' : 'Every prize comes from one daily pot, so the numbers go down as prizes are won. New prizes every day at midnight.'}</p></div>`; };
  window.DailyGame = { mount, money, feedHTML, boardHTML, shareText, NAMES };
})();
