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
      if (big) { const [tx, ty] = pol(74, a); el(dial, 'text', { x: tx, y: ty + 4, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 700, fill: '#ffe58a', 'font-family': 'Georgia,serif', transform: `rotate(${a * 180 / Math.PI + 90} ${tx} ${ty})` }, String(i)); } }
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.4, [x, y] = pol(58, a); el(dial, 'line', { x1: 0, y1: 0, x2: x, y2: y, stroke: 'url(#dgBrushed)', 'stroke-width': 9, 'stroke-linecap': 'round' }); el(dial, 'circle', { cx: x, cy: y, r: 9, fill: 'url(#dgSteel)', stroke: '#222' }); }
    const hub = el(svg, 'g', { class: 'dg-hub' }); el(hub, 'circle', { r: 46, fill: 'transparent' }); el(hub, 'circle', { r: 40, class: 'dg-hubring', fill: 'none', stroke: '#ffe58a', 'stroke-width': 3 });
    el(hub, 'circle', { r: 34, fill: 'url(#dgGold)', stroke: '#5a3d06', 'stroke-width': 2 }); el(hub, 'circle', { r: 22, fill: 'url(#dgDark)' });
    const num = el(hub, 'text', { y: 8, 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 700, fill: '#ffd24a', 'font-family': 'Georgia,serif' }, '00');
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
      lines.forEach((ln, k) => el(tg, 'text', { y: (k - (lines.length - 1) / 2) * 11 + 5, 'text-anchor': 'middle', 'font-size': lines.length > 1 ? 9.5 : (s.big ? 21 : 17), 'font-weight': 800, fill: s.big ? '#3a2200' : '#ffe9b0', 'font-family': lines.length > 1 ? 'Inter,Arial' : 'Georgia,serif', 'letter-spacing': lines.length > 1 ? '.08em' : '0' }, ln)); });
    el(rot, 'circle', { r: R - 6, fill: 'none', stroke: 'rgba(255,255,255,.07)', 'stroke-width': 30 });
    el(g, 'circle', { r: 38, fill: 'url(#dgGold)', stroke: '#5a3d06', 'stroke-width': 2 }); el(g, 'circle', { r: 28, fill: 'url(#dgBlk)', stroke: 'url(#dgGold)', 'stroke-width': 2 });
    el(g, 'circle', { r: 14, fill: 'url(#dgRuby)' }); el(g, 'circle', { cx: -4, cy: -5, r: 4, fill: '#fff', opacity: 0.7 });
    const ptr = el(svg, 'g', { filter: 'url(#dgSh)', class: 'dg-ptr' }); el(ptr, 'path', { d: 'M-18 -176 L18 -176 L0 -136 Z', fill: 'url(#dgGold)', stroke: '#5a3d06', 'stroke-width': 2 }); el(ptr, 'circle', { cx: 0, cy: -166, r: 7, fill: 'url(#dgRuby)' });
    el(svg, 'path', { d: 'M-60 160 L60 160 L80 196 L-80 196 Z', fill: 'url(#dgGold)', stroke: '#5a3d06' });
    return { rot, ptr, bulbs };
  }

  function shell(st, title, sub, inner, bottom) {
    return `<div class="dg dg-${st.game}"><div class="dg-spark"></div>${st.tester ? '<div class="dg-test">🧪 TEST MODE · unlimited plays · no prizes paid · <a href="#daily-vault">Vault</a> · <a href="#daily-wheel">Wheel</a></div>' : ''}<div class="dg-top"><span>${st.pot.max && !st.played ? `◆ PRIZE POT <em class="dg-potv">${money(st.pot.left)}</em> / ${money(st.pot.max)}` : '◆ DAILY FREE GAME'}</span><b>${st.played ? '✓ PLAYED' : st.game === 'wheel' ? '1 SPIN TODAY' : '1 TRY TODAY'}</b></div>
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
    let st = o.state, dead = false; const tomorrowGame = (st.tomorrow || st.game) === 'wheel' ? 'GRAND WHEEL' : 'THE VAULT';
    o.tomorrow = `BACK TOMORROW · ${tomorrowGame}`;
    const gate = !o.me ? `<button class="dg-btn" data-dg-login>LOG IN TO PLAY</button>` : !st.registered ? `<div class="dg-note">Set up your account on the new site to play – tap “Forgot password” on the log in screen.</div>` : '';
    const wireShare = r => { const b = host.querySelector('.dg-fb'); if (!b) return; b.onclick = async () => { b.disabled = true; try { await o.share(r); if (st.played) st.played.shared = true; } catch (e) { b.disabled = false; return; }
      const box = host.querySelector('.dg-share'); box.classList.add('done'); box.querySelector('small').textContent = '✓ Shared – you’re in tonight’s draw'; b.remove(); if (st.groupUrl) box.insertAdjacentHTML('beforeend', `<a class="dg-fb dg-grp" href="${esc(st.groupUrl)}" target="_blank" rel="noopener">Open ${esc(st.groupName)} ›</a>`); }; };
    const showResult = (r, live) => { const bot = host.querySelector('.dg-bot'); bot.innerHTML = resultHTML(st, r, o); wireShare(r); const cp = bot.querySelector('.dg-copy'); if (cp) cp.onclick = async () => { try { await navigator.clipboard.writeText(shareText(r, st, o.siteName)); cp.textContent = 'Copied ✓'; } catch { cp.textContent = 'Press & hold to copy'; } }; const ag = bot.querySelector('[data-dg-again]'); if (ag) ag.onclick = () => o.again();
      if (live) { const sb = host.querySelector('.dg-sub'); if (sb) sb.textContent = r.k === 'none' ? 'So close – the last number slipped' : st.game === 'vault' ? 'You cracked the combination!' : 'The wheel has spoken!';
        setTimeout(() => { const b = bot.getBoundingClientRect(), over = b.bottom - (innerHeight - (innerWidth < 700 ? 120 : 20)); if (over > 0) window.scrollBy({ top: over, behavior: 'smooth' }); }, 300); } if (r.k !== 'none') { host.querySelector('.dg').classList.add('won'); host.querySelector('.dg-h').textContent = st.game === 'vault' ? 'VAULT OPEN' : r.k === 'ticket' ? ((r.qty || 1) > 1 ? 'FREE TICKETS' : 'FREE TICKET') : 'WINNER'; } };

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
  const shareText = (r, st, name) => { const g = (st && st.game) === 'wheel' ? 'spun the wheel' : 'cracked the vault', w = r && r.k !== 'none' ? ` and won ${winText(r).toLowerCase().replace('1 free ticket', 'a free ticket')}${r.k === 'credit' ? ' credit' : ''} 🎉` : '';
    return `I played the free daily game on ${name || 'Sheppey Comps'} today – ${g}${w}! It's free to play every day, give it a go 👇\n${location.origin}/daily`; };
  window.DailyGame = { mount, money, feedHTML, shareText };
})();
