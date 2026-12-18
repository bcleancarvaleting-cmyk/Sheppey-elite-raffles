/* Sheppey Elite Raffles – admin panel */
(function () {
'use strict';
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const gbp = p => '£' + (p / 100).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const gbp0 = p => '£' + Math.round(p / 100).toLocaleString('en-GB');
const dt = s => s ? new Date(s).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';
const ago = s => { const m = Math.round((Date.now() - Date.parse(s)) / 6e4); return m < 1 ? 'just now' : m < 60 ? m + 'm ago' : m < 1440 ? Math.round(m / 60) + 'h ago' : Math.round(m / 1440) + 'd ago'; };
const img = src => src ? `background-image:url('${String(src).replace(/'/g, '%27')}')` : '';
const TOWNS = window.UK_TOWNS || [];
const ST = { pending: 'Pending', confirmed: 'Confirmed', expired: 'Expired', cancelled: 'Cancelled' };
let ME = null, view = '', cache = {}, ordOpen = new Set(), ordFilter = 'all', ordQ = '', custQ = '';

async function api(url, body, method) {
  const m = method || (body ? 'POST' : 'GET');
  for (let n = 0; ; n++) {
    let r; try { r = await fetch(url, { method: m, credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'SER' }, body: body ? JSON.stringify(body) : undefined }); }
    catch (e) { if (m === 'GET' && n < 3) { await new Promise(z => setTimeout(z, 1500)); continue; } throw new Error('No connection – check your signal and try again'); }
    // the site restarts for a minute or so when an update goes live – quietly retry reads instead of showing an error
    if (m === 'GET' && [502, 503, 504].includes(r.status) && n < 4) { await new Promise(z => setTimeout(z, 2000)); continue; }
    const j = await r.json().catch(() => ({}));
    if (r.status === 401 && !url.endsWith('/login')) { ME = null; renderLogin(); throw new Error('Signed out'); }
    if (!r.ok) { const e = new Error(j.error || ([502, 503, 504].includes(r.status) ? 'The site is updating – give it a moment and refresh' : `Something went wrong (${r.status})`)); e.data = j; throw e; }
    return j;
  }
}
function toast(m, bad) { const t = $('#toast'); t.textContent = m; t.style.borderLeftColor = bad ? 'var(--red)' : 'var(--green)'; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 2600); }
const dlg = () => $('#dlg');
function openDlg(html, size) { $('#dlgBody').innerHTML = html; dlg().className = size || ''; if (!dlg().open) dlg().showModal(); }
const closeDlg = () => dlg().open && dlg().close();
function blockDlg(id, name, after) {
  openDlg(`<h3 class="d">⛔ Block ${esc(name)}?</h3><p class="muted" style="margin:8px 0">Signs them out straight away. They can’t log in, enter or get marketing emails.</p><label>Reason (only you will see this)</label><input id="bkR" value="Suspected scam" maxlength="200">
    <div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:14px"><button class="btn ghost" data-close>Cancel</button><button class="btn ghost" id="bk1">⛔ Block</button><button class="btn red" id="bk2">⛔ Block + remove tickets</button></div>
    <p class="muted" style="font-size:12px;margin:10px 0 0"><b>Block + remove tickets</b> also cancels their orders on competitions that haven’t been drawn yet, so those tickets go back in the pot. Money they paid is not refunded automatically.</p><div class="err" id="bkE"></div>`);
  const go = async rm => { $('#bk1').disabled = $('#bk2').disabled = true; try { const r = await api(`/api/admin/users/${id}/block`, { blocked: true, reason: $('#bkR').value, removeTickets: rm }); closeDlg(); toast(rm && r.removed ? `Blocked – ${r.removed.tickets} ticket${r.removed.tickets === 1 ? '' : 's'} removed${r.removed.paid ? ` (${gbp(r.removed.paid)} paid – refund separately if needed)` : ''}` : 'Customer blocked'); after && after(); } catch (e) { $('#bkE').textContent = e.message; $('#bk1').disabled = $('#bk2').disabled = false; } };
  $('#bk1').onclick = () => go(false); $('#bk2').onclick = () => go(true);
}
function confirmDlg(title, html, label, fn, danger) {
  openDlg(`<h3 class="d">${title}</h3><div style="margin:10px 0 16px">${html}</div><div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn ghost" data-close>Cancel</button><button class="btn ${danger ? 'red' : ''}" id="okb">${label}</button></div><div class="err" id="okErr"></div>`);
  $('#okb').onclick = async () => { $('#okb').disabled = true; try { await fn(); closeDlg(); } catch (e) { $('#okErr').textContent = e.message; $('#okb').disabled = false; } };
}

// ================= LOGIN =================
function renderLogin(need2fa, keep) {
  document.title = 'Admin sign in';
  $('#app').innerHTML = `<div class="login"><form class="box" id="lf" autocomplete="on">
    <img src="logo.jpg" alt="">
    <h2 class="d" style="text-align:center;margin:0 0 4px">Admin sign in</h2>
    <p class="muted" style="text-align:center;margin:0 0 8px">Authorised staff only. All activity is logged.</p>
    <div ${need2fa ? 'class="hidden"' : ''}><label>Email</label><input id="le" type="email" autocomplete="username" required value="${esc(keep?.email || '')}">
    <label>Password</label><input id="lp" type="password" autocomplete="current-password" required></div>
    ${need2fa ? `<label>6-digit code from your authenticator app</label><input id="lc" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="\\d{6}" required autofocus style="font-size:22px;letter-spacing:.3em;text-align:center">` : ''}
    <button class="btn lg block" style="margin-top:18px">${need2fa ? 'Verify' : 'Sign in'}</button>
    <div class="err" id="lerr"></div>
    ${window.SER_DEMO_ADMIN ? `<div class="good" style="font-size:13px">${window.SER_DEMO_ADMIN}</div>` : ''}
    <div class="lock">🔒 Encrypted session · locks after 5 failed attempts</div></form></div>`;
  if (need2fa) { $('#le').value = keep.email; $('#lp').value = keep.password; }
  $('#lf').onsubmit = async e => {
    e.preventDefault(); const b = e.target.querySelector('.btn'); b.disabled = true; $('#lerr').textContent = '';
    const creds = { email: $('#le').value, password: $('#lp').value, code: need2fa ? $('#lc').value : undefined };
    try { await api('/api/admin/login', creds); await boot(); }
    catch (er) { if (er.data?.need2fa && !need2fa) return renderLogin(true, creds); $('#lerr').textContent = er.message; b.disabled = false; }
  };
}

// ================= SHELL =================
const NAV = [['dashboard', '📊', 'Dashboard'], ['analytics', '📈', 'Analytics'], ['orders', '🧾', 'Orders'], ['comps', '🎟️', 'Competitions'], ['draws', '🎡', 'Draws'], ['customers', '👥', 'Customers'], ['import', '📥', 'Import customers'], ['payouts', '💷', 'Payouts & ID'], ['topups', '➕', 'Top-ups (add funds)'], ['iwwins', '⚡', 'Instant winners'], ['insights', '🛡️', 'Fairness & prize fund'], ['boost', '🔥', 'Boost instant wins'], ['choices', '🎁', 'Prize choices'], ['ideas', '💡', 'Prize ideas'], ['board', '🏅', 'Leaderboard & levels'], ['app', '📱', 'App & alerts'], ['promos', '🏷️', 'Promo codes'], ['games', '🎮', 'Game Centre'], ['jackpot', '💰', 'Jackpot'], ['hold', '🚧', 'Launch / maintenance'], ['social', '🖼️', 'Social images'], ['dailygame', '🎁', 'Daily free game'], ['live', '📺', 'Live stream mode'], ['marketing', '📣', 'Email marketing'], ['flash', '⚡', 'Happy Hour sales'], ['donations', '❤️', 'Charity'], ['chat', '💬', 'Chat'], ['inbox', '📨', 'Messages & complaints'], ['emails', '✉️', 'Emails'], ['site-settings', '⚙️', 'Settings'], ['security', '🔒', 'Security & log']];
const NAV_NEED = { dailygame: 'money', insights: 'money', topups: 'money', analytics: 'money', boost: 'money', import: 'staff', flash: 'money', marketing: 'money', games: 'settings', orders: 'orders', payouts: 'payouts', donations: 'money', promos: 'money', emails: 'money', 'site-settings': 'settings' };
const navOk = k => !NAV_NEED[k] || can(NAV_NEED[k]);
const NAV_GROUPS = [['Overview', ['dashboard', 'analytics']], ['Sales', ['orders', 'comps', 'draws', 'iwwins', 'insights', 'boost', 'choices', 'flash', 'jackpot', 'promos']], ['Customers', ['customers', 'board', 'inbox', 'chat', 'import']], ['Money', ['payouts', 'topups', 'donations']],
  ['Marketing', ['marketing', 'emails', 'app', 'dailygame', 'social', 'ideas']], ['Site', ['games', 'hold', 'site-settings', 'security']]];
const navOpen = new Set(['Overview', 'Sales']);
function shell(active, pending, D) {
  const todo = D?.todo || {}, payN = (todo.withdrawals || 0) + (todo.ids || 0), live = !!D?.live;
  return `<div class="shell"><aside class="side" id="side">
    <div class="logo"><img src="logo-sm.jpg" alt=""><span>SHEPPEY ELITE<br><small class="muted" style="font:700 10px Inter;letter-spacing:.2em">ADMIN</small></span></div>
    ${NAV_GROUPS.map(([g, keys]) => { const items = keys.map(k => NAV.find(n => n[0] === k)).filter(n => n && navOk(n[0])); if (!items.length) return '';
      const badge = k => (k === 'orders' && pending ? pending : k === 'payouts' && payN ? payN : k === 'iwwins' && (todo.iwToPay || iwNewN(D)) ? (todo.iwToPay || 0) + iwNewN(D) : 0), gb = items.reduce((a, [k]) => a + badge(k), 0), has = items.some(([k]) => k === active);
      return `<details class="nv-g" data-ng="${g}" ${has || navOpen.has(g) ? 'open' : ''}><summary>${g}${gb ? `<span class="b">${gb}</span>` : ''}</summary>${items.map(([k, i, l]) => `<a href="#${k}" class="${active === k ? 'on' : ''}">${i} ${l}${badge(k) ? `<span class="b">${badge(k)}</span>` : ''}</a>`).join('')}</details>`; }).join('')}
    <div class="live-sw ${live ? 'on' : ''}"><div><b>${live ? '🔴 LIVE NOW' : 'Live mode'}</b><small>${live ? 'Chat & live banner on for everyone' : 'Turn on for the whole live draw'}</small></div><button class="sw-btn" data-golive="${live ? 0 : 1}" aria-label="Toggle live mode"><i></i></button></div>
    <a href="#live" class="${active === 'live' ? 'on' : ''}">📺 Stream screen</a>
    <a href="./#stream" target="_blank" rel="noopener">🎥 OBS output</a>
    <a href="./" target="_blank" rel="noopener">↗ View site</a>
    <div class="who">${esc(ME.email)}<br><span class="role-chip r-${ME.perms.role}">${ROLE_INFO[ME.perms.role][0]}${ME.perms.canPay && !ME.perms.money ? ' · payments' : ''}</span><br><span class="muted">${ME.twoFactor ? '🔐 2FA on' : '<span style="color:var(--orange)">⚠ 2FA off</span>'}</span><button class="btn ghost sm block" data-logout style="margin-top:8px">Sign out</button></div>
  </aside>
  <div><div class="mtop"><button class="btn ghost sm" data-side>☰</button><b class="d">Admin</b></div><div id="iwAlert">${active === 'dashboard' ? iwAlertHTML(D) : ''}</div><main class="mainx" id="main"><div class="skeleton" style="min-height:200px"></div></main></div></div>`;
}

async function route() {
  if (!ME) return;
  const h = (location.hash || '#dashboard').slice(1);
  let m, key = h.split('-')[0];
  if (h.startsWith('comp-edit') || h.startsWith('comp-dup') || h === 'comps') key = 'comps';
  if (h.startsWith('draw')) key = 'draws';
  if (h.startsWith('customer')) key = 'customers';
  if (h.startsWith('payouts')) key = 'payouts';
  if (h === 'iwwins') key = 'iwwins';
  if (h === 'analytics') key = 'analytics';
  if (h.startsWith('app')) key = 'app';
  if (h.startsWith('board')) key = 'board';
  if (h === 'site-settings') key = 'site-settings';
  let pending = 0, D = null;
  try { D = cache.dash = await api('/api/admin/dashboard'); pending = cache.pendingCount = D.pending.count; } catch { return; }
  $('#app').innerHTML = shell(key, pending, D);
  if (!navOk(key)) { location.hash = 'dashboard'; return; }
  if (!can('write')) $('#main').insertAdjacentHTML('beforebegin', '<div class="ro-bar">👀 View-only account – you can look around but changes are switched off.</div>');
  document.title = 'Admin · ' + (NAV.find(n => n[0] === key)?.[2] || 'Dashboard');
  try {
    if (h === 'dashboard') return D.staff ? vStaffDash(D) : await vDashboard();
    if (h === 'orders') { ordFilter = 'all'; ordQ = ''; return await vOrders(); } // always opens on All
    if (h === 'comps') return await vComps();
    if ((m = /^comp-edit-(new|[a-f0-9]{16})$/.exec(h))) return await vCompEdit(m[1]);
    if ((m = /^comp-dup-([a-f0-9]{16})$/.exec(h))) return await vCompEdit('new', m[1]);
    if (h === 'draws') return await vDraws();
    if ((m = /^draw-([a-f0-9]{16})$/.exec(h))) return await vDrawStudio(m[1]);
    if (h === 'live') return await vLive();
    if ((m = /^live-([a-f0-9]{16})$/.exec(h))) return await vDrawStudio(m[1]);
    if (h === 'customers') return await vCustomers();
    if ((m = /^customer-([a-f0-9]{16})$/.exec(h))) return await vCustomer(m[1]);
    if (h === 'emails') return await vEmails();
    if (h === 'payouts') return await vPayouts();
    if (h === 'iwwins') return await vIwWins();
    if (h === 'insights') return await vInsights();
    if (h === 'dailygame') return await vDailyGame();
    if ((m = /^boost(?:-([a-f0-9]{16}))?$/.exec(h))) return await vBoosts(m[1]);
    if (h === 'analytics') return await vAnalytics();
    if (h === 'topups') return await vTopups();
    if (h === 'choices') return await vChoices();
    if (h === 'ideas') return await vIdeas();
    if (h === 'board') return await vBoard();
    if (h === 'games') return await vGames();
    if (h === 'jackpot') return await vJackpot();
    if (h === 'hold') return await vHold();
    if (h === 'social') return vSocial();
    if (h === 'marketing') return await vMarketing();
    if (h === 'flash') return await vFlash();
    if (h === 'import') return vImport();
    if (h === 'app') return await vApp();
    if ((m = /^app-([a-f0-9]{16})$/.exec(h))) return await vApp(m[1]);
    if (h === 'donations') return await vDonations();
    if (h === 'promos') return await vPromos();
    if (h === 'inbox') return await vInbox();
    if (h === 'chat') return await vChat();
    if (h === 'site-settings') return await vSettings();
    if (h === 'security') return await vSecurity();
    location.hash = 'dashboard';
  } catch (e) { if (e.message !== 'Signed out') $('#main').innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
}

// ================= DASHBOARD =================
function vStaffDash(d) {
  $('#main').innerHTML = `<div class="ph"><h1 class="d">Hi ${esc((ME.name || '').split(' ')[0])} 👋</h1><span class="muted">${new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</span></div>
  <div class="kpis">
    ${can('orders') ? `<a class="kpi" href="#orders" style="text-decoration:none;color:inherit"><small>Payments to check</small><b style="color:var(--orange)">${d.pending.count}</b><span>orders waiting for a bank transfer</span></a>` : ''}
    <div class="kpi"><small>Orders today</small><b>${d.ordersToday}</b></div>
    <div class="kpi"><small>New customers</small><b>${d.users.today}</b><span>${d.users.week} this week · ${d.users.total} total</span></div>
    <div class="kpi"><small>App</small><b>${d.app.installs}</b><span>installs · ${d.app.push} with alerts on</span></div></div>
  <div class="card"><h3>Competitions</h3><table class="t"><thead><tr><th>Competition</th><th>Status</th><th>Sold</th></tr></thead>${d.comps.map(c => `<tr><td><a href="#draw-${c.id}" style="color:var(--text);font-weight:700">${esc(c.title)}</a></td><td><span class="st ${c.status === 'live' ? 'confirmed' : 'pending'}">${esc(c.status)}</span></td><td>${c.unlimited ? c.taken : `${c.taken}/${c.total} · ${Math.floor(c.pct)}%`}</td></tr>`).join('') || '<tr><td colspan="3" class="muted">Nothing live.</td></tr>'}</table></div>
  <div class="card"><h3>Newest customers</h3><table class="t">${d.users.latest.map(u => `<tr><td><a href="#customer-${u.id}" style="color:var(--text);font-weight:700">${esc(u.name)}</a></td><td class="muted">${esc(u.town)}</td><td class="muted">${dt(u.at)}</td></tr>`).join('')}</table></div>`;
}
async function vDashboard() {
  const money = can('money');
  const [d, CL, A] = await Promise.all([api('/api/admin/dashboard'), api('/api/admin/comps').catch(() => []), money ? api('/api/admin/analytics?days=14').catch(() => null) : null]);
  const ready = (Array.isArray(CL) ? CL : []).filter(c => ['soldout', 'ended', 'drawing'].includes(c.status) && (c.confirmed || 0) > 0);
  const diff = d.salesSameTimeLastWeek ? Math.round((d.salesToday - d.salesSameTimeLastWeek) / d.salesSameTimeLastWeek * 100) : null, V = d.visitors || { today: 0, views: 0, yesterday: 0, online: 0 };
  const todos = (() => { const t = d.todo || {}; return [
      t.withdrawals ? `<a class="todo" href="#payouts">💷 <b>${t.withdrawals}</b> withdrawal${t.withdrawals > 1 ? 's' : ''} to pay · ${gbp(t.withdrawValue)}</a>` : '',
      t.iwToPay ? `<a class="todo" href="#iwwins">⚡ <b>${t.iwToPay}</b> instant winner${t.iwToPay > 1 ? 's' : ''} to send / pay out</a>` : '',
      t.ids ? `<a class="todo" href="#payouts">🪪 <b>${t.ids}</b> ID document${t.ids > 1 ? 's' : ''} to check</a>` : '',
      t.cardReported ? `<a class="todo" href="#orders">💳 <b>${t.cardReported}</b> card payment${t.cardReported > 1 ? 's' : ''} to check in DNA</a>` : '',
      d.pending.count ? `<a class="todo" href="#orders">🧾 <b>${d.pending.count}</b> order${d.pending.count > 1 ? 's' : ''} awaiting payment · ${gbp(d.pending.value)}</a>` : ''].filter(Boolean); })();
  $('#main').innerHTML = `
  <div class="ph"><h1 class="d">Dashboard</h1><div class="row"><span class="muted">${new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</span>${money ? '<a class="btn ghost sm" href="#analytics">📈 Analytics</a><button class="btn ghost sm" data-export="summary">⬇️ Monthly summary</button>' : ''}</div></div>
  <div class="todos ${todos.length ? '' : 'clear'}">${todos.length ? todos.join('') : '<span class="todo ok">✅ All clear – nothing needs your attention right now</span>'}<a class="todo soft" href="#app">📱 <b>${d.app?.installs || 0}</b> app installs</a></div>
  <div class="kpis k4">
    <div class="kpi kpi-rev"><small>Revenue today</small><div class="kr-2"><div><b>${gbp(d.revenue.today)}</b><em>Total revenue</em></div><div class="kr-c"><b>${gbp(d.moneyIn ? d.moneyIn.today.card : 0)}</b><em>💳 Cashflows</em></div></div>
      <span>${d.salesSameTimeLastWeek || d.salesToday ? (diff === null ? '' : `<i class="dl ${diff >= 0 ? 'up' : 'dn'}">${diff >= 0 ? '▲' : '▼'} ${Math.abs(diff)}%</i> vs last week · `) : ''}7 days ${gbp0(d.revenue.week)} · 💳 ${gbp0(d.moneyIn ? d.moneyIn.week.card : 0)}${d.moneyIn && d.moneyIn.today.bank ? ` · 🏦 bank today ${gbp(d.moneyIn.today.bank)}` : ''}</span></div>
    <div class="kpi"><small>Orders today</small><b>${d.ordersToday}</b><span><a href="#orders">${d.pending.count} awaiting payment →</a></span></div>
    <div class="kpi"><small>Visitors today</small><b>${V.today.toLocaleString()}</b><span><span class="onl sm"><i></i> ${V.online} on now</span> · ${V.views.toLocaleString()} views</span></div>
    <div class="kpi"><small>New sign-ups</small><b>${d.users.today}</b><span>${d.users.week} this week · ${d.users.total.toLocaleString()} total</span></div>
  </div>
  ${ready.length ? `<div class="drawnow"><div class="dn-h">🎡 <b>Ready to draw</b><small>${ready.length} prize${ready.length > 1 ? 's' : ''} sold out or closed</small><a class="btn gold sm" href="#live" style="margin-left:auto">📺 Live stream mode</a></div>${ready.slice(0, 6).map(c => `<a class="dn" href="#draw-${c.id}"><span class="th" style="${img(c.image)}"></span><span class="dn-t"><b>${esc(c.title)}</b><small>${c.confirmed} confirmed tickets · ${c.status === 'drawing' ? 'draw in progress' : c.status === 'ended' ? 'closed' : 'sold out'}</small></span><span class="btn sm">Draw now →</span></a>`).join('')}${ready.length > 6 ? `<a class="dn-more" href="#draws">See all ${ready.length} →</a>` : ''}</div>` : ''}
  <div class="cards2">
    <div class="card chart"><h3>Today's sales vs last week <span class="muted" style="font-size:13px">${gbp(d.salesToday)} so far</span></h3>
      <div class="lg"><span><i style="background:var(--red)"></i>Today</span><span><i style="background:var(--blue2)"></i>Same day last week</span></div>${chartSvg(d.chart)}</div>
    ${A ? `<div class="card"><h3>Last 14 days <a href="#analytics" class="muted" style="font-size:13px">Full analytics →</a></h3>
      <div class="lg"><span><i style="background:#ff1f3d"></i>Revenue</span><span><i style="background:#5b8cff"></i>Visitors</span></div>${anaChart(A.days, { bars: { key: 'revenue', color: '#ff1f3d' }, lines: [], fmt: v => '£' + Math.round(v / 100).toLocaleString(), h: 210, W: 480, tip: r => `${gbp(r.revenue)} · ${r.orders} orders · ${r.visitors} visitors` })}
      <p class="muted" style="font-size:12px;margin-top:8px">${gbp0(A.totals.revenue)} · ${A.totals.orders} orders · ${A.totals.visitors.toLocaleString()} visitors</p></div>` : `<div class="card"><h3>New sign-ups <a href="#customers" class="muted" style="font-size:13px">All →</a></h3>
      ${d.users.latest.length ? `<table class="t">${d.users.latest.map(u => `<tr><td><a href="#customer-${u.id}" style="color:var(--text);font-weight:700">${esc(u.name)}</a><br><small class="muted">${esc(u.town)}</small></td><td class="muted" style="text-align:right">${ago(u.at)}</td></tr>`).join('')}</table>` : '<p class="muted">No sign-ups yet.</p>'}</div>`}
  </div>
  <div class="card" style="margin-bottom:14px"><h3>Recent orders <a href="#orders" class="muted" style="font-size:13px">All orders →</a></h3>
    <div class="tw"><table class="t"><thead><tr><th>Reference</th><th>Name</th><th>Value</th><th>Paid</th><th></th></tr></thead><tbody>
    ${d.recentOrders.map(o => `<tr><td class="ref">${esc(o.ref)}<br><small class="muted" style="font-family:Inter">${ago(o.at)}</small></td><td>${esc(o.name || '—')}</td><td><b>${o.total ? gbp(o.total) : o.source === 'postal' ? 'Postal' : o.source === 'prize' ? 'Prize' : 'Free'}</b></td><td><span class="st ${o.status}">${ST[o.status]}</span></td>
      <td style="text-align:right;white-space:nowrap">${o.status === 'pending' ? `<button class="btn sm" data-confirm="${o.id}">Confirm</button> ` : ''}${o.userId ? `<a class="btn ghost sm" href="#customer-${o.userId}">View user</a>` : ''}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">No orders yet.</td></tr>'}
    </tbody></table></div></div>
  <div class="cards2 even">
    <div class="card"><h3>Live competitions</h3>${d.comps.length ? `<table class="t">${d.comps.map(c => `<tr><td><div class="mini"><div class="th" style="${img(c.image)}"></div><div><b>${esc(c.title)}</b><br><small class="muted">${c.unlimited ? c.taken + ' entries · open-ended' : c.taken + '/' + c.total + ' · ' + gbp(c.revenue)}</small></div></div></td><td style="text-align:right;white-space:nowrap"><b>${c.pct}%</b></td></tr>`).join('')}</table>` : '<p class="muted">No live competitions.</p>'}</div>
    <div class="card"><h3>New sign-ups <a href="#customers" class="muted" style="font-size:13px">All →</a></h3>
      ${d.users.latest.length ? `<table class="t">${d.users.latest.map(u => `<tr><td><a href="#customer-${u.id}" style="color:var(--text);font-weight:700">${esc(u.name)}</a><br><small class="muted">${esc(u.town)}</small></td><td class="muted" style="text-align:right">${ago(u.at)}</td></tr>`).join('')}</table>` : '<p class="muted">No sign-ups yet.</p>'}
      <details class="more"><summary>Where players are from</summary>${d.towns.length ? `<table class="t"><thead><tr><th>Town</th><th>Registered</th><th>Playing</th><th>Revenue</th></tr></thead>${d.towns.map(t => `<tr><td><b>${esc(t.town)}</b></td><td>${t.users}</td><td>${t.players}</td><td>${gbp(t.revenue)}</td></tr>`).join('')}</table>` : '<p class="muted">No users yet.</p>'}</details></div>
  </div>`;
}
function chartSvg(c) {
  const W = 640, H = 220, P = { l: 52, r: 12, t: 10, b: 26 };
  const max = Math.max(100, ...c.lastWeek, ...c.today.filter(v => v !== null));
  const nice = Math.pow(10, Math.floor(Math.log10(max))) * (max / Math.pow(10, Math.floor(Math.log10(max))) > 5 ? 10 : max / Math.pow(10, Math.floor(Math.log10(max))) > 2 ? 5 : 2);
  const x = i => P.l + i / 23 * (W - P.l - P.r), y = v => H - P.b - v / nice * (H - P.t - P.b);
  const line = (arr, col, w) => { const pts = arr.map((v, i) => v === null ? null : `${x(i).toFixed(1)},${y(v).toFixed(1)}`).filter(Boolean); return pts.length ? `<polyline fill="none" stroke="${col}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" points="${pts.join(' ')}"/>` : ''; };
  const area = arr => { const pts = arr.map((v, i) => v === null ? null : [x(i), y(v)]).filter(Boolean); if (!pts.length) return ''; return `<path d="M${pts[0][0]},${y(0)} ${pts.map(p => 'L' + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ')} L${pts[pts.length - 1][0]},${y(0)}Z" fill="url(#ga)"/>`; };
  const grid = [0, .25, .5, .75, 1].map(f => `<line x1="${P.l}" x2="${W - P.r}" y1="${y(nice * f)}" y2="${y(nice * f)}" stroke="#1e2b57"/><text x="${P.l - 8}" y="${y(nice * f) + 4}" text-anchor="end" fill="#94a0c4" font-size="11">£${Math.round(nice * f / 100).toLocaleString()}</text>`).join('');
  const xl = [0, 6, 12, 18, 23].map(i => `<text x="${x(i)}" y="${H - 6}" text-anchor="middle" fill="#94a0c4" font-size="11">${String(i).padStart(2, '0')}:00</text>`).join('');
  const last = c.today[c.hour];
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Cumulative sales today compared with the same day last week"><defs><linearGradient id="ga" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff1f3d" stop-opacity=".35"/><stop offset="1" stop-color="#ff1f3d" stop-opacity="0"/></linearGradient></defs>
    ${grid}${xl}${line(c.lastWeek, '#5b8cff', 2)}${area(c.today)}${line(c.today, '#ff1f3d', 3)}
    ${last !== null && last !== undefined ? `<circle cx="${x(c.hour)}" cy="${y(last)}" r="5" fill="#ff1f3d" stroke="#fff" stroke-width="2"/>` : ''}</svg>`;
}

// ================= ORDERS =================
async function vOrders() {
  const [all, RI] = await Promise.all([api('/api/admin/orders'), api('/api/admin/orders/remind-info').catch(() => null)]); cache.orders = all;
  const waNum = ph => { let d = String(ph || '').replace(/\D/g, ''); if (d.startsWith('00')) d = d.slice(2); if (d.startsWith('0')) d = '44' + d.slice(1); return d.length >= 10 ? d : ''; };
  const waLink = o => { const n = waNum(o.user?.phone); if (!n) return ''; const due = o.due ?? o.total, B = RI?.bank || {}, first = String(o.user?.name || '').split(' ')[0];
    const msg = `Hi ${first}, it's ${RI?.siteName || 'Sheppey Elite Raffles'} 👋\n\nYour tickets for order ${o.ref} are still reserved but we haven't received your payment yet:\n${o.items.map(i => `• ${i.title} – #${i.tickets.join(', #')}`).join('\n')}\n\nPlease pay ${gbp(due)} by bank transfer:\nName: ${B.accountName || ''}\nSort code: ${B.sortCode || ''}\nAccount: ${B.accountNumber || ''}\nReference: ${o.ref}${B.changedAt ? '\n⚠️ Please note our bank details have recently changed – use these ones.' : ''}${B.note ? '\nℹ️ ' + B.note : ''}\n\n${o.expiresAt ? `They're held until ${new Date(o.expiresAt).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}. ` : ''}Already paid? Thank you – ignore this and we'll confirm shortly. Good luck! 🍀`;
    return `https://wa.me/${n}?text=${encodeURIComponent(msg)}`; };
  // how each order is (or will be) paid
  const payOf = o => { const by = String(o.confirmedBy || '');
    if (o.source === 'free') return { k: 'other', i: '🎟️', l: 'Free entry' };
    if (o.source === 'prize') return { k: 'other', i: '🎫', l: 'Prize tickets' };
    if (o.source !== 'online') return { k: 'other', i: '📮', l: 'Postal entry' };
    if (o.card?.verified || /^(DNA Payments|Cashflows)$/.test(by) || o.cardOnly || o.cardIntent || o.card?.reported) return { k: 'card', i: '💳', l: 'Card / Apple Pay', sub: by === 'Cashflows' || o.viaCashflows ? 'Cashflows' : by === 'DNA Payments' ? 'DNA' : '' };
    if (by === 'credit') return { k: 'other', i: '🎟️', l: 'Account balance' };
    return { k: 'bank', i: '🏦', l: 'Bank transfer' }; };
  const FILTERS = [['pending-bank', 'Pending – Bank Transfer'], ['pending-card', 'Pending – Card'], ['confirmed-bank', 'Confirmed – Bank Transfer'], ['confirmed-card', 'Confirmed – Cashflows / Card'], ['confirmed-other', 'Confirmed – Other'], ['expired', 'Expired'], ['cancelled', 'Cancelled'], ['all', 'All']];
  const match = (o, f) => f === 'all' || (f.includes('-') ? (o.status === f.split('-')[0] && payOf(o).k === f.split('-')[1]) : o.status === f);
  const counts = f => all.filter(o => match(o, f)).length;
  const draw = () => {
    const q = ordQ.trim().toLowerCase();
    const list = all.filter(o => match(o, ordFilter) && (!q || [o.ref, o.user?.name, o.user?.email, o.user?.town, o.user?.phone, ...o.items.map(i => i.title)].some(v => String(v || '').toLowerCase().includes(q))));
    $('#otb').innerHTML = list.map(o => { const P = payOf(o), due = o.due ?? o.total, pend = o.source === 'online' && !o.cardOnly && o.status !== 'confirmed' && due > 0,
      bits = [o.discount ? `promo −${gbp(o.discount)}` : '', o.bankDisc ? `bank saving −${gbp(o.bankDisc)}` : '', o.pennyOff ? `unique pennies −${o.pennyOff}p` : '', o.credit ? `credit −${gbp(o.credit)}` : '', o.cash ? `cash −${gbp(o.cash)}` : ''].filter(Boolean);
      return `<tr class="om ${ordOpen.has(o.id) ? 'open' : ''}" data-oid="${o.id}">
      <td class="o-pt" title="${esc(P.l)}"><span class="pi">${P.i}</span><span class="pl"> ${P.l}${P.sub ? ' · ' + P.sub : ''}</span></td>
      <td class="o-u"><b>${esc(o.user?.name || '')}</b></td>
      <td class="o-a ${pend ? 'to-pay' : ''}"><b>${gbp(pend ? due : (o.total || 0))}</b></td>
      <td class="o-s"><span class="st ${o.status}">${o.status === 'confirmed' ? 'Paid' : ST[o.status]}</span></td></tr>
      <tr class="od ${ordOpen.has(o.id) ? 'open' : ''}"><td colspan="4">
        <div class="od-in"><div><b>${esc(o.ref)}</b> · ${dt(o.createdAt)}${o.status === 'pending' && o.expiresAt ? ` · holds until ${dt(o.expiresAt)}` : ''}${o.confirmedBy ? ` · by ${esc(o.confirmedBy)}` : ''}</div>
        <div>${o.userId ? `<a href="#customer-${o.userId}" style="color:var(--text);font-weight:700">${esc(o.user?.name)}</a>` : `<b>${esc(o.user?.name)}</b>`} <small class="muted">${esc(o.user?.town || '')}${o.user?.phone ? ' · ' + esc(o.user.phone) : ''}${o.user?.email ? ' · ' + esc(o.user.email) : ''}</small></div>
        <div>${o.items.map(i => `<div>${esc(i.title)} <span class="muted">×${i.qty}</span></div>`).join('')}</div>
        ${bits.length ? `<small class="muted">${bits.join(' · ')}</small>` : ''}${o.card?.problem ? `<div style="color:var(--red,#ff4d6d);font-weight:700">⚠️ ${esc(o.card.problem)}</div>` : ''}${o.card?.reported && !o.card.verified ? '<div style="color:var(--blue2);font-weight:700">💳 card reported – check payment provider</div>' : ''}
        <div class="od-act">${o.status === 'pending' ? `<button class="btn sm" data-confirm="${o.id}">Confirm order</button> <button class="btn ghost sm" data-cancel="${o.id}">Cancel</button>
        ${o.source === 'online' && !o.cardOnly ? `<div class="chase">${waLink(o) ? `<a class="btn sm wa" href="${waLink(o)}" target="_blank" rel="noopener" data-wa="${o.id}">💬 WhatsApp</a>` : ''}${o.user?.email ? `<button class="btn ghost sm" data-chase="${o.id}">✉️ Email reminder</button>` : ''}</div>${o.reminders?.length ? `<small class="muted">Chased ${o.reminders.length}× · last ${o.reminders[o.reminders.length - 1].via} ${dt(o.reminders[o.reminders.length - 1].at)}</small>` : ''}` : ''}`
        : o.status === 'expired' || o.status === 'cancelled' ? `<button class="btn ghost sm" data-reopen="${o.id}">Reopen</button> <button class="btn sm" data-confirm="${o.id}">Confirm anyway</button>` : ''}${o.viaCashflows && o.status !== 'confirmed' ? ` <button class="btn gold sm" data-cfcheck="${o.id}">🔄 Check card payment</button>` : ''}</div></div></td></tr>`; }).join('') || '<tr><td colspan="4" class="muted">No orders match.</td></tr>';
  };
  $('#main').innerHTML = `<div class="ph"><h1 class="d">Orders</h1><div class="row"><button class="btn ghost" id="stmtBtn">🏦 Match bank statement</button><button class="btn" data-postal>+ Add postal entry</button></div></div>
    <div class="filters">${FILTERS.filter(([f]) => f !== 'confirmed-other' || counts(f) || ordFilter === f).map(([f, l]) => `<button class="chipf ${ordFilter === f ? 'on' : ''}" data-of="${f}">${l}<span class="n">${counts(f)}</span></button>`).join('')}
      <input id="oq" placeholder="Search reference, name, email, phone, town…" value="${esc(ordQ)}" style="max-width:340px;margin-left:auto"></div>
    ${ordFilter === 'pending-bank' ? '<p class="muted" style="margin-top:0">Match the <b>reference</b> on your bank statement to an order below and check the amount, then press <b>Confirm order</b>. Every ticket in that order turns green and the customer gets an email.</p>' : ''}
    <div class="card tw" style="padding:0"><table class="t ord-t"><thead><tr><th>Payment type</th><th>User</th><th>Amount</th><th>Pending / Paid</th></tr></thead><tbody id="otb"></tbody></table></div>`;
  draw();
  $('#oq').oninput = e => { ordQ = e.target.value; draw(); };
  $('#otb').addEventListener('click', e => { if (e.target.closest('a, button')) return; const tr = e.target.closest('tr.om'); if (!tr) return; const open = !tr.classList.contains('open'); tr.classList.toggle('open', open); tr.nextElementSibling.classList.toggle('open', open); open ? ordOpen.add(tr.dataset.oid) : ordOpen.delete(tr.dataset.oid); });
  $('#otb').addEventListener('click', async e => {
    const w = e.target.closest('[data-wa]'); if (w) { api(`/api/admin/orders/${w.dataset.wa}/remind`, { via: 'whatsapp' }).then(r => { const o = all.find(x => x.id === w.dataset.wa); if (o) { o.reminders = r.reminders; draw(); } }).catch(() => { }); return; }
    const c = e.target.closest('[data-chase]'); if (!c) return; c.disabled = true;
    try { const r = await api(`/api/admin/orders/${c.dataset.chase}/remind`, { via: 'email' }); const o = all.find(x => x.id === c.dataset.chase); if (o) o.reminders = r.reminders; toast('✉️ Reminder emailed with bank details & tickets'); draw(); } catch (er) { toast(er.message); c.disabled = false; } });
  const sb = $('#stmtBtn'); if (sb) sb.onclick = stmtDialog;
}
function orderAction(id, act) {
  const o = (cache.orders || []).find(x => x.id === id);
  const go = async () => { await api(`/api/admin/orders/${id}/${act}`, {}); toast(act === 'confirm' ? 'Order confirmed – customer emailed' : act === 'cancel' ? 'Order cancelled – tickets released' : 'Order reopened'); route(); };
  if (!o) return confirmDlg('Confirm order?', 'Only confirm once the payment is in your bank account.', 'Yes, payment received', go);
  const items = o.items.map(i => `<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--line)"><span>${esc(i.title)} ×${i.qty}<br><small class="muted">#${i.tickets.join(', #')}</small></span><b>${gbp(i.amount)}</b></div>`).join('');
  if (act === 'confirm') confirmDlg(`Confirm ${esc(o.ref)}?`, `<p>Only confirm when <b>${gbp(o.total)}</b> with reference <b class="ref">${esc(o.ref)}</b> is in your bank account from <b>${esc(o.user?.name)}</b>.</p>${items}<p class="muted" style="font-size:13px">All entries in this order will turn green and the customer will be emailed.</p>`, 'Yes – payment received', go);
  else if (act === 'cancel') confirmDlg(`Cancel ${esc(o.ref)}?`, `This releases ${o.items.reduce((a, i) => a + i.qty, 0)} reserved tickets back on sale.${items}`, 'Cancel order', go, true);
  else confirmDlg(`Reopen ${esc(o.ref)}?`, 'Reserves the tickets again (new numbers if the old ones were taken).', 'Reopen', go);
}
async function postalDialog() {
  const comps = (await api('/api/admin/comps')).filter(c => c.status === 'live' || c.status === 'ended');
  openDlg(`<button class="x" data-close>×</button><h3 class="d">Add postal entry</h3><p class="muted" style="margin:4px 0 0">Free entry route – added as confirmed tickets.</p>
    <form id="pf"><label>Competition</label><select id="pc" required>${comps.map(c => `<option value="${c.id}">${esc(c.title)} (${c.unlimited ? 'open-ended' : c.available + ' left'}${c.eligibility === 'kent' ? ', Kent only' : ''})</option>`).join('')}</select>
    <div class="formgrid"><div><label>First name</label><input id="pfn" required></div><div><label>Last name</label><input id="pln" required></div>
    <div><label>Town</label><select id="pt" required><option value="">Choose…</option>${TOWNS.map(t => `<option>${esc(t)}</option>`).join('')}</select></div><div><label>Tickets</label><input id="pq" type="number" min="1" value="1"></div>
    <div><label>Email (optional – links to their account)</label><input id="pe" type="email"></div><div><label>Phone (optional)</label><input id="pp"></div>
    <div class="full"><label>Address (optional)</label><input id="pa"></div></div>
    <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn" ${comps.length ? '' : 'disabled'}>Add entry</button></div><div class="err" id="perr"></div></form>`, 'wide');
  $('#pf').onsubmit = async e => { e.preventDefault();
    try { const o = await api('/api/admin/postal', { compId: $('#pc').value, first: $('#pfn').value, last: $('#pln').value, town: $('#pt').value, qty: $('#pq').value, email: $('#pe').value, phone: $('#pp').value, address: $('#pa').value });
      closeDlg(); toast(`Added ticket${o.items[0].tickets.length > 1 ? 's' : ''} #${o.items[0].tickets.join(', #')}`); route(); } catch (er) { $('#perr').textContent = er.message; } };
}

// ================= SHARE IMAGES (link previews on Facebook / WhatsApp) =================
const ogLeft = c => c.unlimited ? null : c.available;
const ogSig = c => { const l = ogLeft(c), b = l == null ? 'u' : l <= 25 ? 'l' + l : 'p' + Math.round((c.pct || 0) / 10); return [c.status, c.title, c.price, c.type, c.image, c.endsAt || '', l === 0 && c.pending > 0 ? 'po' : '', b, 'v2'].join('|'); };
const loadImg = src => new Promise(r => { if (!src) return r(null); const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
// ---- prize picture maker: type "£10 Cash" and we draw a branded image for it ----
async function makePrizeImage(text, style, photo) {
  const S = 1000, cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d');
  try { await document.fonts.load('400 120px "Russo One"'); } catch { }
  const raw = String(text || '').trim() || 'Prize';
  const m = /£\s?([\d,]+(?:\.\d+)?)\s*(k)?/i.exec(raw); let amt = m ? parseFloat(m[1].replace(/,/g, '')) * (m[2] ? 1000 : 1) : 0;
  const st = photo ? 'photo' : style && style !== 'auto' ? style : /credit/i.test(raw) ? 'credit' : /tickets?\b/i.test(raw) ? 'tickets' : (m && !/[a-z]{4,}/i.test(raw.replace(m[0], '').replace(/cash|credit|prize|win|bank|transfer/gi, ''))) || /cash/i.test(raw) ? 'cash' : 'gift';
  const tk = st === 'tickets' ? /^\s*([\d,]+)/.exec(raw) : null, big = tk ? tk[1] : m ? '£' + (amt % 1 ? amt.toFixed(2) : amt.toLocaleString('en-GB')) : raw.replace(/\s*\b(cash|credit)\b\s*/i, ' ').trim();
  const sub = st === 'photo' ? (m ? raw.replace(m[0], '').trim().toUpperCase() : '') : st === 'cash' ? 'CASH' : st === 'credit' ? 'SITE CREDIT' : st === 'tickets' ? (tk ? raw.replace(/^\s*[\d,]+\s*/, '').toUpperCase() || 'TICKETS' : '') : (m ? raw.replace(m[0], '').trim().toUpperCase() : '');
  const rr = (px, py, w, h, r) => { x.beginPath(); x.moveTo(px + r, py); x.arcTo(px + w, py, px + w, py + h, r); x.arcTo(px + w, py + h, px, py + h, r); x.arcTo(px, py + h, px, py, r); x.arcTo(px, py, px + w, py, r); x.closePath(); };
  // backdrop
  let g = x.createLinearGradient(0, 0, S, S); g.addColorStop(0, '#0b1440'); g.addColorStop(.55, '#12082e'); g.addColorStop(1, '#2a0a1a'); x.fillStyle = g; x.fillRect(0, 0, S, S);
  const glow = (gx, gy, r, c0) => { const q = x.createRadialGradient(gx, gy, 0, gx, gy, r); q.addColorStop(0, c0); q.addColorStop(1, 'transparent'); x.fillStyle = q; x.fillRect(0, 0, S, S); };
  glow(200, 150, 520, 'rgba(47,107,255,.45)'); glow(820, 260, 480, 'rgba(255,40,70,.32)'); glow(500, 470, 380, 'rgba(255,196,0,.28)');
  x.save(); x.translate(500, 460); for (let i = 0; i < 18; i++) { x.rotate(Math.PI / 9); const r = x.createLinearGradient(0, 0, 700, 0); r.addColorStop(0, 'rgba(255,230,150,.10)'); r.addColorStop(1, 'transparent'); x.fillStyle = r; x.beginPath(); x.moveTo(0, 0); x.lineTo(700, -34); x.lineTo(700, 34); x.fill(); } x.restore();
  let seed = 7 + Math.round(amt) + raw.length * 13; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 46; i++) { const px = R() * S, py = R() * S * .8, r = 1 + R() * 3.2; x.fillStyle = `rgba(255,${200 + R() * 55 | 0},120,${.25 + R() * .6})`; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); }
  // hero art
  const note = (cx, cy, w, h, rot, c1, c2, label) => {
    x.save(); x.translate(cx, cy); x.rotate(rot); x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 40; x.shadowOffsetY = 18;
    const ng = x.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2); ng.addColorStop(0, c1); ng.addColorStop(1, c2); x.fillStyle = ng; rr(-w / 2, -h / 2, w, h, 16); x.fill(); x.shadowColor = 'transparent';
    x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 4; rr(-w / 2 + 12, -h / 2 + 12, w - 24, h - 24, 10); x.stroke();
    x.strokeStyle = 'rgba(255,255,255,.16)'; x.lineWidth = 2; for (let i = 1; i < 7; i++) { x.beginPath(); x.ellipse(0, 0, w * .09 * i, h * .075 * i, 0, 0, 7); x.stroke(); }
    x.fillStyle = 'rgba(255,255,255,.2)'; x.beginPath(); x.ellipse(0, 0, h * .3, h * .3, 0, 0, 7); x.fill();
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `400 ${h * .34}px "Russo One",Impact`; x.fillText(label, 0, 4);
    x.font = `400 ${h * .14}px "Russo One",Impact`; x.textAlign = 'left'; x.fillText(label, -w / 2 + 28, -h / 2 + 38); x.textAlign = 'right'; x.fillText(label, w / 2 - 28, h / 2 - 36);
    const sh = x.createLinearGradient(-w / 2, 0, w / 2, 0); sh.addColorStop(.3, 'transparent'); sh.addColorStop(.5, 'rgba(255,255,255,.28)'); sh.addColorStop(.7, 'transparent'); x.fillStyle = sh; rr(-w / 2, -h / 2, w, h, 16); x.fill(); x.restore(); };
  const coin = (cx, cy, r) => { x.save(); x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 20; x.shadowOffsetY = 8; const q = x.createLinearGradient(cx - r, cy - r, cx + r, cy + r); q.addColorStop(0, '#fff2b0'); q.addColorStop(.5, '#ffc400'); q.addColorStop(1, '#a86a00'); x.fillStyle = q; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); x.shadowColor = 'transparent'; x.strokeStyle = 'rgba(120,70,0,.6)'; x.lineWidth = 5; x.beginPath(); x.arc(cx, cy, r * .78, 0, 7); x.stroke(); x.fillStyle = '#8a5200'; x.font = `400 ${r * 1.1}px "Russo One",Impact`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('£', cx, cy + 3); x.restore(); };
  const NOTE = a => a >= 50 ? ['#e0314b', '#7a0f26', '£50'] : a >= 20 ? ['#8a4dd0', '#3a1b78', '£20'] : a >= 10 ? ['#ff9a3d', '#b2480a', '£10'] : ['#3ec7b9', '#117a78', '£5'];
  if (st === 'photo') {
    const cx0 = 70, cy0 = 60, cw = 860, ch = 590, iw = photo.naturalWidth || photo.width, ih = photo.naturalHeight || photo.height;
    x.save(); x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 50; x.shadowOffsetY = 20; x.fillStyle = '#0b1230'; rr(cx0, cy0, cw, ch, 36); x.fill(); x.restore();
    x.save(); rr(cx0, cy0, cw, ch, 36); x.clip();
    const cs = Math.max(cw / iw, ch / ih); try { x.filter = 'blur(26px) brightness(.75)'; } catch { } x.drawImage(photo, cx0 + (cw - iw * cs) / 2, cy0 + (ch - ih * cs) / 2, iw * cs, ih * cs); x.filter = 'none';
    x.fillStyle = 'rgba(8,10,40,.38)'; x.fillRect(cx0, cy0, cw, ch);
    const fs = Math.min((cw - 60) / iw, (ch - 60) / ih); x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 40; x.shadowOffsetY = 14; x.drawImage(photo, cx0 + (cw - iw * fs) / 2, cy0 + (ch - ih * fs) / 2, iw * fs, ih * fs); x.shadowColor = 'transparent';
    const sh = x.createLinearGradient(cx0, cy0, cx0 + cw, cy0 + ch); sh.addColorStop(0, 'rgba(255,255,255,.14)'); sh.addColorStop(.35, 'transparent'); x.fillStyle = sh; x.fillRect(cx0, cy0, cw, ch); x.restore();
    const bg2 = x.createLinearGradient(cx0, cy0, cx0 + cw, cy0 + ch); bg2.addColorStop(0, '#2f6bff'); bg2.addColorStop(.45, '#8a3dff'); bg2.addColorStop(.75, '#ff2846'); bg2.addColorStop(1, '#ffc400'); x.lineWidth = 8; x.strokeStyle = bg2; rr(cx0, cy0, cw, ch, 36); x.stroke();
    x.save(); x.translate(cx0 + 40, cy0 + 20); x.rotate(-.08); x.fillStyle = '#ff2846'; rr(0, 0, 170, 62, 14); x.fill(); x.fillStyle = '#fff'; x.font = '400 38px "Russo One",Impact'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('WIN IT!', 85, 33); x.restore();
  } else if (st === 'cash') {
    const [c1, c2, lb] = NOTE(amt || 10), n = amt >= 500 ? 5 : amt >= 100 ? 4 : 3;
    for (let i = 0; i < n; i++) { const t = i - (n - 1) / 2; note(500 + t * 120, 330 + Math.abs(t) * 22, 560, 270, t * .16, c1, c2, lb); }
    coin(220, 520, 62); coin(790, 540, 52); coin(700, 600, 40);
  } else if (st === 'credit') {
    x.save(); x.translate(500, 340); x.rotate(-.08); x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 40; x.shadowOffsetY = 20; const cg = x.createLinearGradient(-300, -190, 300, 190); cg.addColorStop(0, '#2f6bff'); cg.addColorStop(.5, '#8a3dff'); cg.addColorStop(1, '#ff2846'); x.fillStyle = cg; rr(-310, -190, 620, 380, 34); x.fill(); x.shadowColor = 'transparent';
    x.fillStyle = 'rgba(255,255,255,.18)'; rr(-310, -90, 620, 70, 0); x.fill(); x.fillStyle = '#ffd34d'; rr(-250, -150, 90, 68, 12); x.fill(); x.fillStyle = '#fff'; x.font = '400 40px "Russo One",Impact'; x.textAlign = 'left'; x.fillText('SHEPPEY ELITE', -250, 120); x.textAlign = 'right'; x.font = '400 34px "Russo One",Impact'; x.fillText('CREDIT', 270, 150); x.restore(); coin(250, 560, 60); coin(780, 560, 48);
  } else if (st === 'tickets') {
    for (let i = 0; i < 3; i++) { x.save(); x.translate(500 + (i - 1) * 60, 320 + Math.abs(i - 1) * 20); x.rotate((i - 1) * .2); x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 30; x.shadowOffsetY = 14; const tg = x.createLinearGradient(-280, 0, 280, 0); tg.addColorStop(0, '#2f6bff'); tg.addColorStop(1, '#ff2846'); x.fillStyle = tg; rr(-280, -110, 560, 220, 24); x.fill(); x.shadowColor = 'transparent'; x.strokeStyle = 'rgba(255,255,255,.6)'; x.setLineDash([12, 12]); x.lineWidth = 4; x.beginPath(); x.moveTo(160, -90); x.lineTo(160, 90); x.stroke(); x.setLineDash([]); x.fillStyle = '#fff'; x.font = '400 64px "Russo One",Impact'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('ENTRY', -50, 4); x.fillStyle = '#ffd34d'; x.font = '400 54px "Russo One",Impact'; x.fillText('🎟️', 220, 4); x.restore(); }
  } else {
    x.save(); x.shadowColor = 'rgba(255,196,0,.7)'; x.shadowBlur = 80; x.font = '300px serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('🏆', 500, 340); x.restore(); coin(240, 520, 56); coin(780, 540, 50);
  }
  // headline text
  const fit = (t, max, size) => { x.font = `400 ${size}px "Russo One",Impact`; while (x.measureText(t).width > max && size > 40) { size -= 4; x.font = `400 ${size}px "Russo One",Impact`; } return size; };
  x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  const size = fit(big, 860, st === 'photo' ? 150 : 230), tg2 = x.createLinearGradient(0, (st === 'photo' ? 820 : 800) - size * .85, 0, st === 'photo' ? 820 : 800); tg2.addColorStop(0, '#fff7c9'); tg2.addColorStop(.45, '#ffc400'); tg2.addColorStop(1, '#b36b00');
  x.save(); x.font = `400 ${size}px "Russo One",Impact`; x.shadowColor = 'rgba(255,170,0,.55)'; x.shadowBlur = 40; x.lineWidth = 10; x.strokeStyle = 'rgba(60,20,0,.85)'; x.lineJoin = 'round'; x.strokeText(big, 500, st === 'photo' ? 820 : 800); x.fillStyle = tg2; x.fillText(big, 500, st === 'photo' ? 820 : 800); x.restore();
  if (sub) { x.font = '400 70px "Russo One",Impact'; x.letterSpacing = '14px'; x.fillStyle = '#fff'; x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 16; const ss = fit(sub, 860, 70); x.font = `400 ${ss}px "Russo One",Impact`; x.fillText(sub, 500, (st === 'photo' ? 820 : 800) + ss + 14); x.shadowBlur = 0; x.letterSpacing = '0px'; }
  // brand frame + footer
  const fg = x.createLinearGradient(0, 0, S, S); fg.addColorStop(0, '#2f6bff'); fg.addColorStop(.45, '#8a3dff'); fg.addColorStop(.75, '#ff2846'); fg.addColorStop(1, '#ffc400'); x.lineWidth = 12; x.strokeStyle = fg; rr(14, 14, S - 28, S - 28, 36); x.stroke();
  x.font = '400 26px "Russo One",Impact'; x.letterSpacing = '6px'; x.fillStyle = 'rgba(255,255,255,.55)'; x.fillText('SHEPPEY ELITE RAFFLES', 500, 968); x.letterSpacing = '0px';
  return cv;
}
function prizeImageDlg() {
  const seed = ($('#fTitle').value || '').trim();
  openDlg(`<h3 class="d">✨ Create a prize picture</h3><p class="muted" style="margin:0 0 10px">Type the prize and we'll draw a branded picture for it – e.g. <b>£10 Cash</b>, <b>£50 Credit</b>, <b>10 Tickets</b>.</p>
  <label>Prize</label><input id="piTxt" value="${esc(seed)}" placeholder="£10 Cash" maxlength="60">
  <label style="margin-top:8px">Style</label><select id="piSt">${[['auto', 'Automatic'], ['cash', '💷 Cash notes'], ['credit', '💳 Site credit card'], ['tickets', '🎟️ Tickets'], ['gift', '🏆 Trophy / other']].map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select>
  <label style="margin-top:8px">Your own photo <small class="muted">(optional – we'll frame it)</small></label><input type="file" id="piPhoto" accept="image/jpeg,image/png,image/webp">
  <div style="margin:12px 0;text-align:center"><canvas id="piCv" style="width:100%;max-width:360px;border-radius:18px;background:#0b1230"></canvas></div>
  <div style="display:flex;gap:8px"><button class="btn ghost" id="piX" style="flex:1">Cancel</button><button class="btn" id="piUse" style="flex:2">✅ Use this picture</button></div>`);
  let busy = 0, again = false, photo = null;
  const draw = async () => { if (busy) { again = true; return; } busy = 1; try { const cv = await makePrizeImage($('#piTxt').value, $('#piSt').value, photo), o = $('#piCv'); o.width = o.height = 720; o.getContext('2d').drawImage(cv, 0, 0, 720, 720); } catch (e) { toast(e.message); } busy = 0; if (again) { again = false; draw(); } };
  $('#piPhoto').onchange = e => { const f = e.target.files[0]; if (!f) { photo = null; return draw(); } const im = new Image(); im.onload = () => { photo = im; draw(); }; im.onerror = () => toast('Could not read that image', 1); im.src = URL.createObjectURL(f); };
  $('#piTxt').oninput = draw; $('#piSt').onchange = draw; $('#piX').onclick = () => dlg().close(); draw();
  $('#piUse').onclick = async () => { $('#piUse').disabled = true; try { const cv = await makePrizeImage($('#piTxt').value, $('#piSt').value, photo), r = await api('/api/admin/upload', { dataUrl: cv.toDataURL('image/jpeg', .9) }); $('#fImgUrl').value = r.url; $('#imgPrev').style.backgroundImage = `url('${r.url}')`; $('#imgPrev').textContent = ''; dlg().close(); toast('Picture added – save the competition to keep it'); } catch (e) { toast(e.message); $('#piUse').disabled = false; } };
}
async function drawOg(c) {
  const W = 1200, H = 630, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d');
  try { await document.fonts.load('400 60px "Russo One"'); } catch { }
  const [pic, logo] = await Promise.all([loadImg(c.image ? (/^(https?:|data:|\/)/.test(c.image) ? c.image : c.image) : ''), loadImg('logo.jpg')]);
  // background
  const bg = x.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#0b1440'); bg.addColorStop(1, '#05081a'); x.fillStyle = bg; x.fillRect(0, 0, W, H);
  const glow = (gx, gy, r, col) => { const g = x.createRadialGradient(gx, gy, 0, gx, gy, r); g.addColorStop(0, col); g.addColorStop(1, 'transparent'); x.fillStyle = g; x.fillRect(0, 0, W, H); };
  glow(1100, 60, 520, 'rgba(224,16,42,.45)'); glow(700, 650, 520, 'rgba(31,91,255,.45)');
  x.save(); x.globalAlpha = .07; x.strokeStyle = '#fff'; x.lineWidth = 2; for (let i = -H; i < W; i += 46) { x.beginPath(); x.moveTo(i, H); x.lineTo(i + H, 0); x.stroke(); } x.restore();
  // prize picture
  const P = 34, S = H - P * 2; x.save(); x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 40; x.beginPath(); x.roundRect(P, P, S, S, 30); x.fillStyle = '#0a1028'; x.fill(); x.restore();
  x.save(); x.beginPath(); x.roundRect(P, P, S, S, 30); x.clip(); if (pic) { const r = Math.max(S / pic.naturalWidth, S / pic.naturalHeight), iw = pic.naturalWidth * r, ih = pic.naturalHeight * r; x.drawImage(pic, P + (S - iw) / 2, P + (S - ih) / 2, iw, ih); } else if (logo) x.drawImage(logo, P + 60, P + 60, S - 120, S - 120); x.restore();
  const gb = x.createLinearGradient(P, P, P + S, P + S); gb.addColorStop(0, '#fff4c2'); gb.addColorStop(.5, '#ffd84d'); gb.addColorStop(1, '#b8860b'); x.strokeStyle = gb; x.lineWidth = 7; x.beginPath(); x.roundRect(P, P, S, S, 30); x.stroke();
  // status stamp on the picture
  const left = ogLeft(c), st = c.status === 'drawn' ? ['WINNER', 'DRAWN', '#ffd84d'] : ['soldout', 'ended', 'drawing'].includes(c.status) ? ['SOLD', 'OUT', '#ff2d4a'] : c.status === 'live' && left === 0 && c.pending > 0 ? ['PAYMENTS', 'OUTSTANDING', '#ff9f1a'] : null;
  if (st) { x.save(); x.translate(P + S / 2, P + S / 2); x.rotate(-.21); x.fillStyle = 'rgba(5,8,22,.88)'; x.strokeStyle = st[2]; x.lineWidth = 10; const sw = 470, sh = 190; x.beginPath(); x.roundRect(-sw / 2, -sh / 2, sw, sh, 24); x.fill(); x.stroke();
    x.fillStyle = st[2]; x.textAlign = 'center'; x.textBaseline = 'middle'; const fs = st[1].length > 6 ? 54 : 78; x.font = `400 ${fs}px "Russo One", Impact, sans-serif`; x.fillText(st[0], 0, -fs * .52); x.fillText(st[1], 0, fs * .55); x.restore(); }
  // right panel
  const L = P + S + 44, R = W - 40, RW = R - L; x.textBaseline = 'alphabetic'; x.textAlign = 'left';
  if (logo) { x.save(); x.beginPath(); x.arc(R - 52, 86, 52, 0, 7); x.clip(); x.drawImage(logo, R - 104, 34, 104, 104); x.restore(); x.strokeStyle = '#ffd84d'; x.lineWidth = 4; x.beginPath(); x.arc(R - 52, 86, 52, 0, 7); x.stroke(); }
  x.fillStyle = '#ffd84d'; x.font = '800 30px Inter, Arial, sans-serif'; const winTxt = c.type === 'free' ? 'FREE TO WIN' : 'WIN'; x.fillText(winTxt, L, 92);
  { const dom = (SITE_URL || location.origin).replace(/^https?:\/\//, '').replace(/\/$/, '').toUpperCase(); x.font = '700 18px Inter, Arial, sans-serif'; x.fillStyle = 'rgba(255,255,255,.65)'; x.fillText(dom, L, 122); }
  // title – wrap & fit
  const words = String(c.title).toUpperCase().split(/\s+/); let fs = 64, lines;
  const wrap = (w, max) => { const out = []; let cur = ''; for (const t of w) { const n = cur ? cur + ' ' + t : t; if (x.measureText(n).width > max && cur) { out.push(cur); cur = t; } else cur = n; } if (cur) out.push(cur); return out; };
  const hasProg = !c.unlimited && c.totalTickets && !st, maxTH = H - 24 - (150 + 34 + 104 + 88 + (hasProg ? 66 : 0));
  do { x.font = `400 ${fs}px "Russo One", Impact, sans-serif`; lines = wrap(words, RW); fs -= 2; } while ((lines.length > 3 || lines.length * (fs + 2) * 1.02 > maxTH || lines.some(l => x.measureText(l).width > RW)) && fs > 28);
  fs += 3; x.font = `400 ${fs}px "Russo One", Impact, sans-serif`; let y = 150 + fs * .82;
  const tg = x.createLinearGradient(0, 150, 0, 150 + fs * lines.length); tg.addColorStop(0, '#ffffff'); tg.addColorStop(1, '#c9d4ff');
  x.save(); x.shadowColor = 'rgba(31,91,255,.6)'; x.shadowBlur = 18; x.fillStyle = tg; lines.forEach((l, i) => x.fillText(l, L, y + i * fs * 1.02)); x.restore();
  y += (lines.length - 1) * fs * 1.02 + 34;
  // price pill
  const priceTxt = c.type === 'free' ? 'FREE ENTRY' : '£' + (c.price / 100).toFixed(2); x.font = '400 54px "Russo One", Impact, sans-serif'; const pw = x.measureText(priceTxt).width + 56;
  const pg = x.createLinearGradient(0, y, 0, y + 78); pg.addColorStop(0, '#ffe680'); pg.addColorStop(1, '#d69a00'); x.save(); x.shadowColor = 'rgba(255,196,0,.55)'; x.shadowBlur = 26; x.fillStyle = pg; x.beginPath(); x.roundRect(L, y, pw, 78, 39); x.fill(); x.restore();
  x.fillStyle = '#1a1000'; x.fillText(priceTxt, L + 28, y + 59);
  if (c.type !== 'free') { x.fillStyle = '#dfe5ff'; x.font = '800 22px Inter, Arial, sans-serif'; x.fillText('PER TICKET', L + pw + 16, y + 34); x.fillStyle = '#9fb0e8'; x.font = '700 18px Inter, Arial, sans-serif'; x.fillText(c.totalTickets && !c.unlimited ? `only ${Number(c.totalTickets).toLocaleString('en-GB')} tickets` : 'drawn live', L + pw + 16, y + 60); }
  y += 104;
  // countdown / urgency box
  const ends = c.endsAt ? new Date(c.endsAt) : null, soldish = !!st;
  const cd = soldish ? (c.status === 'drawn' ? '🏆 WINNER DRAWN LIVE' : '🔴 DRAWN LIVE ON FACEBOOK SOON') : ends ? '⏳ ENDS ' + ends.toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Europe/London' }).toUpperCase() + ' · ' + ends.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Europe/London' }).toUpperCase().replace(':00', '') : '🔥 DRAWN THE MOMENT IT SELLS OUT';
  x.fillStyle = 'rgba(255,255,255,.07)'; x.strokeStyle = 'rgba(255,255,255,.22)'; x.lineWidth = 2; x.beginPath(); x.roundRect(L, y, RW, 66, 16); x.fill(); x.stroke();
  x.fillStyle = '#fff'; x.font = '900 27px Inter, Arial, sans-serif'; let cdt = cd; while (x.measureText(cdt).width > RW - 36 && x.font) { x.font = x.font.replace(/(\d+)px/, (m, n) => (n - 1) + 'px'); } x.fillText(cdt, L + 18, y + 43); y += 88;
  // progress / tickets left
  if (!c.unlimited && c.totalTickets && !soldish) { const pct = Math.min(100, c.pct || 0); x.fillStyle = 'rgba(255,255,255,.12)'; x.beginPath(); x.roundRect(L, y, RW, 22, 11); x.fill();
    const bg2 = x.createLinearGradient(L, 0, L + RW, 0); bg2.addColorStop(0, '#1f5bff'); bg2.addColorStop(1, '#ff1f3d'); x.fillStyle = bg2; x.beginPath(); x.roundRect(L, y, Math.max(22, RW * pct / 100), 22, 11); x.fill();
    x.font = '900 24px Inter, Arial, sans-serif'; x.fillStyle = left <= 25 ? '#ff6a80' : '#fff'; x.fillText(left <= 25 ? `🔥 ONLY ${left} LEFT!` : `${Math.round(pct)}% SOLD`, L, y + 56); x.textAlign = 'right'; x.fillStyle = '#9fb0e8'; x.font = '700 20px Inter, Arial, sans-serif'; x.fillText(`${Number(left).toLocaleString('en-GB')} of ${Number(c.totalTickets).toLocaleString('en-GB')} left`, R, y + 56); x.textAlign = 'left'; }
  // footer bar
  const fb = x.createLinearGradient(0, 0, W, 0); fb.addColorStop(0, '#1f5bff'); fb.addColorStop(.5, '#ffffff'); fb.addColorStop(1, '#e0102a'); x.fillStyle = fb; x.fillRect(0, H - 8, W, 8); x.fillRect(0, 0, W, 6);
  return cv;
}
let SITE_URL = '', ogBusy = false;
window.serDrawOg = drawOg; // lets the owner preview a share image from the console
setInterval(async () => { try { if (typeof can === 'function' && can('write') && !ogBusy) refreshOg(await api('/api/admin/comps')); } catch { } }, 10 * 60e3);
async function refreshOg(list, force) {
  if (ogBusy) return; ogBusy = true;
  try { if (!SITE_URL) { try { SITE_URL = (await api('/api/admin/settings')).siteUrl || ''; } catch { } }
    for (const c of list.filter(c => ['live', 'soldout', 'ended', 'drawing', 'drawn', 'scheduled'].includes(c.status) && (force || c.ogSig !== ogSig(c)))) {
      try { const cv = await drawOg(c), url = (await api('/api/admin/upload', { dataUrl: cv.toDataURL('image/jpeg', .9) })).url; await api(`/api/admin/comps/${c.id}/og`, { url, sig: ogSig(c) }); c.ogImage = url; c.ogSig = ogSig(c); } catch (e) { console.warn('share image', c.title, e.message); }
    } } finally { ogBusy = false; }
}
async function shareDlg(id) {
  const c = (cache.comps || []).find(x => x.id === id); if (!c) return; if (!SITE_URL) { try { SITE_URL = (await api('/api/admin/settings')).siteUrl || ''; } catch { } }
  const link = `${(SITE_URL || location.origin).replace(/\/+$/, '')}/c/${c.id}`;
  openDlg(`<button class="x" data-close>×</button><h3 class="d">🔗 Share link</h3><p class="muted" style="margin:4px 0 10px">Post this link on Facebook or WhatsApp – the preview shows this picture with the prize, price, closing time and tickets left.</p>
    <div id="ogPrev" style="border-radius:12px;overflow:hidden;background:#000;aspect-ratio:1200/630;display:grid;place-items:center;color:#888">Making preview…</div>
    <div class="row" style="margin-top:12px;gap:8px"><input readonly value="${esc(link)}" id="ogLink" style="flex:1"><button class="btn" id="ogCopy">Copy link</button></div>
    <div class="row" style="margin-top:8px;gap:8px;flex-wrap:wrap"><a class="btn ghost sm" id="ogDl" download="${esc(c.title.replace(/[^a-z0-9]+/gi, '-'))}-share.jpg">⬇ Download picture</a><a class="btn ghost sm" href="https://developers.facebook.com/tools/debug/?q=${encodeURIComponent(link)}" target="_blank" rel="noopener">↻ Refresh Facebook’s preview</a></div>`, 'wide');
  const cv = await drawOg(c); cv.style.width = '100%'; cv.style.display = 'block'; $('#ogPrev').replaceChildren(cv); $('#ogDl').href = cv.toDataURL('image/jpeg', .92);
  $('#ogCopy').onclick = () => { navigator.clipboard?.writeText(link); toast('Link copied – paste it into your post'); };
  if (c.ogSig !== ogSig(c)) refreshOg([c], true);
}

// ================= FULL SCREEN (draws, reveals, streaming) =================
function fsSupported() { return !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen); }
function fsIsOn(el) { return document.fullscreenElement === el || document.webkitFullscreenElement === el || el.classList.contains('fs-fake'); }
function fsFit(el) { const inner = el.querySelector('.fs-inner'); if (!inner) return; inner.style.zoom = 1;
  if (!fsIsOn(el)) return; requestAnimationFrame(() => { const w = inner.scrollWidth, h = inner.scrollHeight; const z = Math.max(.5, Math.min(3, (innerWidth * .97) / w, (innerHeight * .95) / h)); inner.style.zoom = z.toFixed(3); }); }
async function fsToggle(el) {
  if (fsIsOn(el)) { if (el.classList.contains('fs-fake')) { el.classList.remove('fs-fake'); document.body.classList.remove('fs-lock'); fsFit(el); } else (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
  try { await (el.requestFullscreen || el.webkitRequestFullscreen).call(el); } catch { el.classList.add('fs-fake'); document.body.classList.add('fs-lock'); }
  setTimeout(() => fsFit(el), 120);
}
document.addEventListener('fullscreenchange', () => $$('.fs-host').forEach(fsFit)); document.addEventListener('webkitfullscreenchange', () => $$('.fs-host').forEach(fsFit));
window.addEventListener('resize', () => $$('.fs-host').forEach(el => fsIsOn(el) && fsFit(el)));
document.addEventListener('keydown', e => { if (e.key === 'Escape') $$('.fs-fake').forEach(el => fsToggle(el)); });
function fsButton(el, label) { el.classList.add('fs-host'); const b = document.createElement('button'); b.type = 'button'; b.className = 'fs-btn'; b.title = 'Full screen (Esc to exit)'; b.innerHTML = `<span>⛶</span> ${label || 'Full screen'}`; b.onclick = () => fsToggle(el); el.prepend(b); return b; }

// ================= LUCKY REFUNDS REVEAL =================
async function luckyBoard(c, pool, refunds) {
  const nums = [...new Set([...(pool.tickets || []).map(t => Array.isArray(t) ? t[0] : t), ...(c.winners || []).map(w => w.ticket), ...refunds.map(r => r.ticket)])].filter(n => Number.isFinite(+n)).map(Number).sort((a, b) => a - b);
  const all = !c.unlimited && c.totalTickets && c.totalTickets <= 1500 ? Array.from({ length: c.totalTickets }, (_, i) => i + 1) : nums, big = all.length > 400;
  const ov = document.createElement('div'); ov.className = 'lr-ov'; ov.innerHTML = `<div class="lr-wrap"><div class="lr-head"><span>🍀</span><div><small>FREE TICKETS TO BE FOUND</small><b>${esc(c.title)}</b></div><em><b id="lrCount">0</b> / ${refunds.length}</em><button class="lr-x" aria-label="Close">×</button></div>
    <div class="lr-main"><div class="lr-board ${big ? 'big' : ''}">${all.map(n => `<span data-n="${n}">${n}</span>`).join('')}</div><div class="lr-list"><small>MONEY BACK 💷</small><div id="lrList"></div></div></div><div class="lr-pop" id="lrPop"></div></div>`;
  document.body.appendChild(ov); const close = () => { if (document.fullscreenElement === ov) document.exitFullscreen(); ov.remove(); }; ov.querySelector('.lr-x').onclick = close;
  { const b = document.createElement('button'); b.className = 'fs-btn lr-fs'; b.innerHTML = '<span>⛶</span> Full screen'; b.onclick = () => document.fullscreenElement === ov ? document.exitFullscreen() : (ov.requestFullscreen || ov.webkitRequestFullscreen || (() => { })).call(ov); ov.querySelector('.lr-head').insertBefore(b, ov.querySelector('.lr-x')); }
  const cells = [...ov.querySelectorAll('.lr-board span')], cellOf = n => ov.querySelector(`.lr-board [data-n="${n}"]`), wait = ms => new Promise(r => setTimeout(r, ms));
  const fast = refunds.length > 25;
  for (let i = 0; i < refunds.length; i++) { if (!ov.isConnected) return; const r = refunds[i], target = cellOf(r.ticket);
    const hops = fast ? 6 : 14; for (let k = 0; k < hops; k++) { const x = k === hops - 1 && target ? target : cells[Math.floor(Math.random() * cells.length)]; x.classList.add('scan'); await wait(fast ? 35 : 45 + k * 6); x.classList.remove('scan'); }
    if (target) { target.classList.add('hit'); target.scrollIntoView({ block: 'nearest' }); }
    const pop = ov.querySelector('#lrPop'); pop.innerHTML = `<div class="lr-card2"><span>🍀</span><b>#${r.ticket}</b><i>${esc(r.name)}</i><small>${esc(r.town || '')}</small><em>+${gbp(r.amount)} back</em></div>`; pop.classList.remove('show'); void pop.offsetWidth; pop.classList.add('show');
    ov.querySelector('#lrList').insertAdjacentHTML('afterbegin', `<div><b>#${r.ticket}</b><span>${esc(r.name)}<small>${esc(r.town || '')}</small></span><em>${gbp(r.amount)}</em></div>`); ov.querySelector('#lrCount').textContent = i + 1;
    await wait(fast ? 700 : 1500); }
  const pop = ov.querySelector('#lrPop'); pop.innerHTML = `<div class="lr-card2 done"><span>🎉</span><b>${refunds.length} FREE TICKETS FOUND</b><em>${gbp(refunds.reduce((a, r) => a + r.amount, 0))} back to players</em></div>`; pop.classList.remove('show'); void pop.offsetWidth; pop.classList.add('show');
}

// ================= IMPORT CUSTOMERS (old site CSV) =================
function parseCSV(text) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) { const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += ch; }
    else if (ch === '"') q = true; else if (ch === ',') { row.push(f); f = ''; } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; } else f += ch; }
  if (f || row.length) { row.push(f); rows.push(row); } return rows.filter(r => r.some(x => x.trim()));
}
function csvToCustomers(text) {
  const R = parseCSV(text.replace(/^﻿/, '')); if (!R.length) return [];
  const H = R[0].map(x => x.trim().toLowerCase()), col = (...names) => { for (const n of names) { const i = H.indexOf(n); if (i >= 0) return i; } return -1; };
  const C = { email: col('email', 'e-mail'), phone: col('phone', 'mobile', 'phone_number'), first: col('first_name', 'first name', 'firstname', 'first'), last: col('last_name', 'last name', 'lastname', 'surname', 'last'), street: col('street', 'address', 'address1', 'line1'), town: col('town', 'city'), county: col('county', 'region'), postcode: col('postcode', 'post code', 'zip'), joined: col('joined_at', 'joined', 'created_at'), wallet: col('wallet', 'credit', 'balance'), cash: col('cash_wallet', 'cash') };
  if (C.email < 0) throw new Error('That file has no “email” column.');
  return R.slice(1).map(r => Object.fromEntries(Object.entries(C).map(([k, i]) => [k, i >= 0 ? (r[i] || '').trim() : ''])));
}
function vImport() {
  let rows = [];
  $('#main').innerHTML = `<div class="ph"><h1 class="d">📥 Import customers</h1></div><p class="muted" style="margin-top:-6px">Bring customers across from your old site. Kent customers are always added (county, ME/CT postcode or a Kent town) – tick the box to add people from outside Kent too. <b>No duplicates:</b> anyone already registered (same email, same mobile, or same name and postcode) is skipped, and so is a repeat inside your file.</p>
  <div class="mk-grid"><div class="card"><h3>1. Choose your export file(s)</h3><input type="file" id="imF" accept=".csv,text/csv" multiple>
    <label style="margin-top:12px">Old site name (used in the welcome email)</label><input id="imSrc" value="Kent Competitions" maxlength="60">
    <label class="switch" style="margin-top:10px"><input type="checkbox" id="imCr" checked> 💷 Carry over wallet balances as site credit</label>
    <label class="switch"><input type="checkbox" id="imNk" checked> 🌍 Also add customers from outside Kent</label>
    <label class="switch"><input type="checkbox" id="imEm" checked> ✉️ Send everyone the welcome email with a link to set their password</label>
    <label class="switch"><input type="checkbox" id="imMk" checked> 📣 Add them to marketing emails (they can unsubscribe from any email)</label>
    <div class="row" style="gap:8px;margin-top:14px"><button class="btn ghost" id="imPrev" disabled>👀 Check first</button><button class="btn" id="imGo" disabled>📥 Import</button></div><div class="err" id="imE"></div></div>
    <div class="card" id="imOut"><h3>Preview</h3><p class="muted">Choose a file to see who will be imported.</p></div></div>
  <div class="mk-grid" style="margin-top:14px"><div class="card"><h3>✉️ Welcome email</h3><label>Headline</label><input id="imH" maxlength="100" value="Welcome to Sheppey Elite Raffles! 🎉">
    <label>Message <small class="muted">“Hi [first name],” is added for you · blank line = new paragraph · **bold** · [old site] = the old site name</small></label><textarea id="imI" rows="7"></textarea>
    <p class="muted" style="font-size:13px">Your logo, the Home | My Account | Competitions links, the “what’s new” box (including charity donations), the Set my password button and the unsubscribe link are added automatically.</p></div>
    <div class="card mk-prev"><h3>Email preview</h3><iframe id="imFrame" title="Welcome email preview" sandbox="allow-same-origin"></iframe></div></div>
  <div class="card" style="margin-top:14px"><h3>How it works for customers</h3><p class="muted" style="margin:0">Imported customers can’t log in until they set a password from the welcome email (the link lasts 30 days). If they try to log in or register instead, we automatically email them a fresh link. When they set their password they confirm they’re 18+, agree to your terms and choose whether they want offers by email – nobody is signed up to marketing automatically.</p></div>`;
  let pt; const prev = () => { clearTimeout(pt); pt = setTimeout(async () => { try { const r = await api('/api/admin/import-email-preview', { source: $('#imSrc').value, heading: $('#imH').value, intro: $('#imI').value }); $('#imFrame').srcdoc = r.html; if (!$('#imI').value) $('#imI').value = r.defaultIntro; } catch (er) { $('#imE').textContent = er.message; } }, 300); };
  ['#imH', '#imI', '#imSrc'].forEach(k => $(k).addEventListener('input', prev)); prev();
  $('#imF').onchange = async e => { $('#imE').textContent = ''; rows = []; try { for (const f of e.target.files) rows.push(...csvToCustomers(await f.text())); } catch (er) { $('#imE').textContent = er.message; } $('#imPrev').disabled = $('#imGo').disabled = !rows.length; if (rows.length) run(true); };
  const run = async dry => { const body = { rows, source: $('#imSrc').value, credit: $('#imCr').checked, sendEmail: $('#imEm').checked, allowNonKent: $('#imNk').checked, dryRun: dry, heading: $('#imH').value, intro: $('#imI').value, marketing: $('#imMk').checked };
    try { const r = await api('/api/admin/import-users', body);
      $('#imOut').innerHTML = `<h3>${dry ? 'Preview' : '✅ Imported'}</h3><div class="imp-stats"><div><b>${r.added}</b><small>${dry ? 'will be added' : 'added'}</small></div><div><b>${r.outsideKent || 0}</b><small>outside Kent – ${$('#imNk').checked ? (dry ? 'will be added' : 'added') : 'skipped'}</small></div>${r.notKent ? `<div><b>${r.notKent}</b><small>not Kent – skipped</small></div>` : ''}<div><b>${r.existing + r.existingPhone + (r.dupPerson || 0)}</b><small>already registered – skipped</small></div><div><b>${r.invalid + r.dupPhone}</b><small>duplicates / bad emails – skipped</small></div></div>
        ${r.credit ? `<p>💷 <b>${gbp(r.credit)}</b> of old balances ${dry ? 'will be' : 'was'} carried over as credit.</p>` : ''}${!dry && r.emailed ? `<p>✉️ Welcome emails are sending to <b>${r.emailed}</b> customers – progress shows in Email marketing → Sent emails.</p>` : ''}
        ${dry && r.sample.length ? `<div class="tw" style="max-height:340px;overflow:auto"><table class="t"><thead><tr><th>Name</th><th>Town</th><th>Postcode</th><th>Balance</th></tr></thead>${r.sample.map(x => `<tr><td><b>${esc(x.name)}</b><br><small class="muted">${esc(x.email)}</small></td><td>${esc(x.town)}</td><td>${esc(x.postcode)}</td><td>${x.balance ? `<b style="color:${x.balance >= 2000 ? 'var(--red,#ff4d5e)' : 'inherit'}">${gbp(x.balance)}</b>` : '–'}</td></tr>`).join('')}</table></div><small class="muted">Showing the first ${r.sample.length}.</small>` : ''}`;
      if (!dry) { $('#imGo').disabled = true; $('#imF').value = ''; } } catch (er) { $('#imE').textContent = er.message; } };
  $('#imPrev').onclick = () => run(true);
  $('#imGo').onclick = () => confirmDlg('Import these customers?', `<p>${$('#imNk').checked ? 'Customers' : 'Kent customers'} from your file are added${$('#imCr').checked ? ', old balances carried over as credit' : ''}${$('#imEm').checked ? ' and everyone is emailed a welcome with a link to set their password' : ''}. Run “Check first” if you haven’t.</p>`, 'Import', () => run(false));
}

// ================= HAPPY HOUR FLASH SALES =================
async function vFlash() {
  const [L, comps] = await Promise.all([api('/api/admin/flash'), api('/api/admin/comps')]); const live = comps.filter(c => c.status === 'live' && c.type === 'paid' && !c.auto);
  const st = f => f.cancelled ? '<span class="st expired">Ended early</span>' : f.live ? '<span class="st confirmed">🔴 LIVE NOW</span>' : f.done ? '<span class="st expired">Finished</span>' : '<span class="st pending">Scheduled</span>';
  $('#main').innerHTML = `<div class="ph"><h1 class="d">⚡ Happy Hour sales</h1></div><p class="muted" style="margin-top:-6px">Short, time-limited deals with a countdown banner across the site. Customers who’ve opted in get an email and everyone with the app gets a push the moment it starts.</p>
  <div class="mk-grid"><form class="card" id="flf"><h3>New sale</h3>
    <label>Name on the banner</label><input id="flT" maxlength="40" value="Happy Hour">
    <label>Deal</label><div class="row" style="gap:8px;flex-wrap:wrap">${[['p30', '30% off'], ['p20', '20% off'], ['p50', '50% off'], ['b11', '2 for 1'], ['b21', 'Buy 2 get 1 free'], ['b52', 'Buy 5 get 2 free']].map(([k, l], i) => `<label class="chipf ${i === 0 ? 'on' : ''}"><input type="radio" name="flD" value="${k}" ${i === 0 ? 'checked' : ''} hidden>${l}</label>`).join('')}</div>
    <label>Which competitions <small class="muted">(none ticked = every paid competition)</small></label>
    <div class="mk-comps">${live.map(c => `<label class="mk-c"><input type="checkbox" value="${c.id}"><span class="th" style="${img(c.image)}"></span><b>${esc(c.title)}</b><small>${gbp(c.price)}</small></label>`).join('') || '<p class="muted">No live paid competitions.</p>'}</div>
    <div class="formgrid"><div><label>Starts</label><select id="flS"><option value="now">Right now</option><option value="at">At a set time…</option></select><input id="flSA" type="datetime-local" hidden style="margin-top:6px"></div>
      <div><label>Lasts</label><select id="flLen"><option value="30">30 minutes</option><option value="60" selected>1 hour</option><option value="120">2 hours</option><option value="180">3 hours</option><option value="1440">24 hours</option></select></div></div>
    <label class="switch" style="margin-top:10px"><input type="checkbox" id="flN" checked> 📣 Tell customers when it starts (push + email to opted-in)</label>
    <button class="btn" style="margin-top:14px">⚡ Launch sale</button><div class="err" id="flE"></div></form>
    <div class="card"><h3>Sales</h3>${L.length ? `<div class="tw"><table class="t"><thead><tr><th>Sale</th><th>When</th><th>Status</th><th></th></tr></thead>${L.map(f => `<tr><td><b>${esc(f.title)}</b> · <span class="badge2 b-drawing">${esc(f.label)}</span><br><small class="muted">${f.compIds.length ? f.compIds.map(id => esc((comps.find(c => c.id === id) || {}).title || '?')).join(', ') : 'Every competition'} · ${f.orders} order${f.orders === 1 ? '' : 's'}</small></td><td class="muted">${dt(f.startAt)}<br>→ ${dt(f.endAt)}</td><td>${st(f)}</td><td>${!f.cancelled && !f.done ? `<button class="btn red sm" data-flx="${f.id}">${f.live ? 'End now' : 'Cancel'}</button>` : ''}</td></tr>`).join('')}</table></div>` : '<p class="muted">No sales yet – launch your first one.</p>'}</div></div>`;
  $$('[name="flD"]').forEach(r => r.onchange = () => $$('[name="flD"]').forEach(x => x.closest('label').classList.toggle('on', x.checked)));
  $$('.mk-c input').forEach(i => i.onchange = () => i.closest('.mk-c').classList.toggle('on', i.checked));
  $('#flS').onchange = () => $('#flSA').hidden = $('#flS').value !== 'at';
  $$('[data-flx]').forEach(b => b.onclick = () => confirmDlg('End this sale?', 'Prices go back to normal straight away.', 'End sale', async () => { await api(`/api/admin/flash/${b.dataset.flx}/cancel`, {}); toast('Sale ended'); vFlash(); }, true));
  $('#flf').onsubmit = e => { e.preventDefault(); const d = $$('[name="flD"]').find(r => r.checked).value, start = $('#flS').value === 'at' && $('#flSA').value ? new Date($('#flSA').value) : new Date();
    if ($('#flS').value === 'at' && !$('#flSA').value) return $('#flE').textContent = 'Choose a start time.';
    const body = { title: $('#flT').value, kind: d[0] === 'p' ? 'percent' : 'bogo', value: d[0] === 'p' ? +d.slice(1) : 0, buy: d[0] === 'b' ? +d[1] : 1, free: d[0] === 'b' ? +d[2] : 1, compIds: $$('.mk-c input').filter(i => i.checked).map(i => i.value), startAt: start.toISOString(), endAt: new Date(start.getTime() + +$('#flLen').value * 60e3).toISOString(), notify: $('#flN').checked };
    confirmDlg('Launch this sale?', `<p><b>${esc(body.title)}</b> – ${esc($$('[name="flD"]').find(r => r.checked).closest('label').textContent)} on ${body.compIds.length ? body.compIds.length + ' competition' + (body.compIds.length > 1 ? 's' : '') : '<b>every competition</b>'}, ${$('#flS').value === 'now' ? 'starting now' : 'starting ' + start.toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })} for ${$('#flLen').selectedOptions[0].textContent}.${body.notify ? ' Customers are told when it starts.' : ''}</p>`, 'Launch', async () => { try { await api('/api/admin/flash', body); toast('⚡ Sale launched'); vFlash(); } catch (er) { $('#flE').textContent = er.message; } }); };
}

// ================= EMAIL MARKETING =================
// ---------- ✨ email writer: headline, preview, paragraphs and button from a title + the competitions attached ----------
// No AI service needed – it mixes several phrasings with the real facts of each competition (price, end time, instant wins, % sold).
const mkWrite = (() => {
  const STOP = new Set('the and for with our your you are new now all win wins prize prizes comp comps competition competitions this that from just get got out has have its live cash last chance ending ends soon tonight today ticket tickets draw draws launch landed instant big huge free week weekend final'.split(' '));
  const words = t => String(t || '').toLowerCase().replace(/,(?=\d)/g, '').replace(/[^a-z0-9£ ]/g, ' ').split(/\s+/).filter(w => w.length > 2 && !STOP.has(w));
  const pickN = (A, seed) => A[((seed % A.length) + A.length) % A.length];
  const money = p => '£' + (p / 100).toLocaleString('en-GB', { minimumFractionDigits: p % 100 ? 2 : 0, maximumFractionDigits: 2 });
  const price = p => p < 100 ? `${p}p` : money(p);
  const when = iso => { const d = new Date(iso), now = new Date(), days = Math.round((new Date(d.toDateString()) - new Date(now.toDateString())) / 864e5), tm = d.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit' }).replace(':00', '').replace(' ', '');
    return days <= 0 ? `tonight at ${tm}` : days === 1 ? `tomorrow at ${tm}` : days < 7 ? `${d.toLocaleDateString('en-GB', { weekday: 'long' })} at ${tm}` : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }); };
  const styleOf = t => { t = String(t).toLowerCase(); return /last chance|ending|ends|final|hours left|closing|tonight/.test(t) ? 'ending' : /instant|coin|drop|reveal|gift/.test(t) ? 'instant' : /winner|won|congrat|thank/.test(t) ? 'winners' : /launch|new|live|just landed|dropped|now open/.test(t) ? 'launch' : 'friendly'; };
  // competitions that belong with this title: shared words first, otherwise the best fit for the style
  function attach(title, style, comps) { const W = words(title); const live = comps.filter(c => c.status === 'live' || c.status === 'scheduled');
    const scored = live.map(c => ({ c, n: words(c.title + ' ' + c.prizes + ' ' + c.category).filter(w => W.includes(w)).length })).filter(x => x.n).sort((a, b) => b.n - a.n).map(x => x.c);
    if (scored.length) return scored.slice(0, 6);
    const end = c => c.endsAt ? Date.parse(c.endsAt) : 9e15;
    if (style === 'ending') return live.filter(c => c.endsAt).sort((a, b) => end(a) - end(b)).slice(0, 3);
    if (style === 'instant') { const iw = live.filter(c => c.iwN); if (iw.length) return iw.sort((a, b) => b.iwValue - a.iwValue).slice(0, 3); }
    if (style === 'launch') return live.slice().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 3);
    return live.slice().sort((a, b) => (b.featured - a.featured) || end(a) - end(b)).slice(0, 3); }
  function write(title, style, C, seed, site) { title = String(title || '').trim() || 'New prizes are live'; if (style === 'auto') style = styleOf(title);
    const brand = site || 'Sheppey Elite Raffles', paid = C.filter(c => c.type !== 'free'), cheapest = paid.length ? Math.min(...paid.map(c => c.price)) : 0, free = C.some(c => c.type === 'free');
    const iwN = C.reduce((a, c) => a + c.iwN, 0), iwV = C.reduce((a, c) => a + c.iwValue, 0), soon = C.filter(c => c.endsAt && Date.parse(c.endsAt) > Date.now()).sort((a, b) => Date.parse(a.endsAt) - Date.parse(b.endsAt))[0];
    const hot = C.filter(c => c.pct >= 50).sort((a, b) => b.pct - a.pct)[0], main = C[0], hasAlt = C.some(c => c.cashAlt);
    const em = { launch: ['🚀', '🔥', '✨', '🎉'], ending: ['⏰', '🚨', '⏳', '🔥'], instant: ['⚡', '🎁', '🪙', '💥'], winners: ['🏆', '🎉', '🥳', '👑'], friendly: ['👋', '🎟️', '💛', '🌟'] }[style];
    const e1 = pickN(em, seed), e2 = pickN(em, seed + 1), lt = title.toLowerCase(), has = k => lt.includes(k), topic = C.length === 1 ? C[0].title : title;
    const opener = (k, txt) => has(k) ? `${e1} ${title}` : txt;
    const from = cheapest ? ` – tickets from ${price(cheapest)}` : free ? ' – free to enter' : '';
    const subject = pickN({
      launch: [`${e1} ${title}${from}`, opener('landed', `${e1} Just landed: ${title}`), opener('live', `${e1} It’s live! ${title}`)],
      ending: [opener('last chance', `${e1} Last chance: ${title}`) + (soon && !has('end') ? ' – ends ' + when(soon.endsAt) : ''), opener('closing', `${e1} ${title} – closing soon`), opener('miss', `${e1} Don’t miss out: ${title}`)],
      instant: [`${e1} ${title}${iwN ? ` – ${iwN.toLocaleString('en-GB')} instant wins` : ''}`, `${e1} Win instantly: ${title}`, `${e1} ${title} – could your ticket be a winner?`],
      winners: [`${e1} ${title}`, `${e1} ${title} – could you be next?`, `${e1} More winners, more prizes: ${title}`],
      friendly: [`${e1} ${title}`, `${e1} ${title}${from}`, `${e1} Something new from ${brand}: ${title}`] }[style], seed);
    const preview = pickN([
      soon ? `Ends ${when(soon.endsAt)} – don’t leave it too late` : cheapest ? `Tickets from just ${price(cheapest)}` : 'Grab your tickets before they’re gone',
      iwN ? `${iwN.toLocaleString('en-GB')} instant wins worth ${money(iwV)} to be found` : hot ? `${hot.title} is already ${Math.round(hot.pct)}% sold` : 'Local competitions, real winners',
      cheapest ? `From ${price(cheapest)} a ticket – good luck!` : `Your next win could be one click away`], seed + 2);
    const heading = pickN({
      launch: [`${title} ${e2}`, `It’s here – ${title}!`, `${title} is LIVE`],
      ending: [`Time’s nearly up! ${e2}`, `${topic} ends soon`, `Last call for ${topic}`],
      instant: [`${title} ${e2}`, `Will your ticket be a winner?`, `Instant wins are waiting!`],
      winners: [`${title} ${e2}`, `Congratulations to our winners!`, `Could you be our next winner?`],
      friendly: [`${title} ${e2}`, `${title}`, `Here’s what’s new this week`] }[style], seed);
    const P = [];
    P.push(pickN({
      launch: [`We’ve just launched **${title}** and we think you’re going to love it.`, `Big news – **${title}** is now live on ${brand}!`, `It’s finally here: **${title}**. Tickets are on sale right now.`],
      ending: [`Just a quick one – **${topic}** is closing soon, so if you’ve been meaning to enter, now’s the time.`, `The clock is ticking on **${topic}** and tickets are going fast.`, `This is your last chance to get into **${topic}**.`],
      instant: [`**${title}** is packed with instant wins – play your tickets and you’ll find out straight away if you’ve won.`, `With **${title}** you don’t have to wait for a draw – every ticket is revealed instantly.`, `Fancy finding out if you’ve won in seconds? **${title}** is full of instant prizes.`],
      winners: [`Another fantastic week for our players – **${title}**!`, `We love handing out prizes, and **${title}** proves it.`, `Huge congratulations to everyone who won with us recently.`],
      friendly: [`We hope you’re well! We’ve got something we think you’ll like: **${title}**.`, `Thanks for being part of the ${brand} community – here’s the latest: **${title}**.`, `Here’s a quick look at **${title}** and what you could win.`] }[style], seed));
    const facts = [];
    if (main && main.prizes) facts.push(`Up for grabs: **${main.prizes}**${main.cashAlt ? ` (or ${money(main.cashAlt)} cash if you’d prefer)` : ''}.`);
    if (iwN) facts.push(`There ${iwN === 1 ? 'is' : 'are'} **${iwN.toLocaleString('en-GB')} instant win${iwN === 1 ? '' : 's'}** worth **${money(iwV)}** hidden in the tickets – every one is a 🎁 you could open straight away.`);
    if (cheapest) facts.push(`Tickets start from just **${price(cheapest)}**${C.length > 1 ? ` across ${C.length} competitions` : ''}.`);
    if (free) facts.push(`There’s even a **free** competition to enter – no catch.`);
    if (hot) facts.push(`${hot.title} is already **${Math.round(hot.pct)}% sold**, so don’t wait too long.`);
    if (soon) facts.push(`${C.length > 1 ? soon.title : 'It'} ends **${when(soon.endsAt)}**.`);
    if (hasAlt && !(main && main.cashAlt)) facts.push(`Prefer cash? Many of our prizes come with a **cash alternative**.`);
    if (facts.length) P.push(facts.slice(0, 3).join(' '));
    if (facts.length > 3) P.push(facts.slice(3).join(' '));
    P.push(pickN([`Every draw is done live and provably fair, and winners are paid quickly – that’s the ${brand} promise.`, `All our draws are live and provably fair, and we’re a proud local business supporting our community.`, `Winners are announced live and paid fast. Good luck – we’d love the next winner to be you!`], seed + 3));
    P.push(pickN(['Good luck! 🍀', 'Best of luck – see you in the draw!', 'Fingers crossed for you! 🤞'], seed + 4));
    const btnText = pickN({ launch: ['ENTER NOW', 'SEE THE PRIZES', 'GET MY TICKETS'], ending: ['ENTER BEFORE IT CLOSES', 'GET MY TICKETS NOW', 'DON’T MISS OUT'], instant: ['PLAY FOR INSTANT WINS', 'TRY MY LUCK', 'ENTER NOW'], winners: ['SEE ALL COMPETITIONS', 'ENTER NOW', 'BE OUR NEXT WINNER'], friendly: ['SEE ALL COMPETITIONS', 'ENTER NOW', 'TAKE A LOOK'] }[style], seed);
    return { subject, preview, heading, body: P.join('\n\n'), btnText, style }; }
  return { attach, write, styleOf };
})();

async function vMarketing() {
  const D = await api('/api/admin/marketing'); let pick = new Set();
  $('#main').innerHTML = `<div class="ph"><h1 class="d">📣 Email marketing</h1></div>
  <div class="cards2 even mk-top"><div class="card"><small class="muted">Opted in to emails</small><div style="font:800 34px Inter;color:var(--green,#22d36b)">${D.audience}</div><small class="muted">of ${D.total} customers · only people who ticked “send me offers” get these</small></div>
    <div class="card"><small class="muted">Sending from</small><div style="font-weight:800;margin:6px 0">${esc(D.from || 'Not set – add in Settings')}</div><small class="muted">${D.siteUrl ? 'Images & links use ' + esc(D.siteUrl) : '⚠️ Set your Site address in Settings so images and links work'}</small></div></div>
  ${D.importedOff ? `<div class="card" style="margin-top:14px;border-color:rgba(34,211,107,.45)"><b>📥 ${D.importedOff} imported customers aren’t on your email list yet.</b><p class="muted" style="margin:4px 0 10px">They were told in their welcome email that they’d get your news and offers. Add them now – anyone who unsubscribes (or unticks the box when they move over) is removed automatically and never re-added.</p><button class="btn" id="mkImp">Add ${D.importedOff} imported customers to the list</button></div>` : ''}
  <div class="mk-grid"><form class="card" id="mkf"><h3>Write your email</h3>
    <div class="mk-tabs"><button type="button" data-mt="auto" class="on">✨ Write it for me</button><button type="button" data-mt="own">✍️ Write it myself</button></div>
    <div class="mk-ai" id="mkAi"><label>What’s the email about? <small class="muted">(a title – e.g. “Christmas Mega Instant Wins”, “Last chance – £1,000 cash”)</small></label><input id="aiT" maxlength="120" placeholder="Christmas Mega Instant Wins are live">
      <div class="formgrid"><div><label>Style</label><select id="aiS"><option value="auto">✨ Pick from the title</option><option value="launch">🚀 New launch</option><option value="ending">⏰ Last chance / ending soon</option><option value="instant">⚡ Instant wins</option><option value="winners">🏆 Winners & thank you</option><option value="friendly">👋 Friendly update</option></select></div>
        <div style="align-self:end"><label class="switch"><input type="checkbox" id="aiC" checked> Attach the matching competitions</label></div></div>
      <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:6px"><button type="button" class="btn" id="aiGo">✨ Write it</button><button type="button" class="btn ghost" id="aiAgain" disabled>🔀 Another version</button></div>
      <small class="muted" id="aiNote" style="display:block;margin-top:6px">Fills in the subject, preview, headline, paragraphs and button below using your competitions’ real details – then tweak anything you like.</small></div>
    <label>Subject line</label><input id="mS" maxlength="150" placeholder="🔥 3 new prizes just dropped – £1,000 cash up for grabs!">
    <label>Preview text <small class="muted">(the grey line after the subject in inboxes)</small></label><input id="mP" maxlength="150" placeholder="Tickets from 99p – they won’t last long">
    <label>Headline</label><input id="mH" maxlength="150" placeholder="New prizes are live!">
    <label>Message <small class="muted">“Hi [first name],” is added for you · blank line = new paragraph · **bold**</small></label><textarea id="mB" rows="7" placeholder="We've just launched three brand new competitions..."></textarea>
    <label>Show competitions <small class="muted">(up to 6 – each gets its picture and an Enter button)</small></label>
    <div class="mk-comps">${D.comps.map(c => `<label class="mk-c"><input type="checkbox" value="${c.id}"><span class="th" style="${img(c.image)}"></span><b>${esc(c.title)}</b><small>${c.type === 'free' ? 'FREE' : gbp(c.price)}</small></label>`).join('') || '<p class="muted">No live competitions.</p>'}</div>
    <div class="formgrid"><div><label>Button text <small class="muted">(optional)</small></label><input id="mBt" maxlength="40" placeholder="SEE ALL COMPETITIONS"></div><div><label>Button link</label><input id="mBu" placeholder="${esc(D.siteUrl || 'https://')}"></div></div>
    <h3 style="margin-top:18px">👥 Who gets it</h3>
    <div class="formgrid"><div><label>Bought from category</label><select id="aCat"><option value="">Any (or never bought)</option>${D.categories.map(c => `<option>${esc(c)}</option>`).join('')}</select></div>
      <div><label>Activity</label><select id="aAct"><option value="all">Everyone</option><option value="active30">Bought in the last 30 days</option><option value="lapsed30">Not bought for 30+ days (win them back)</option><option value="never">Registered but never bought</option></select></div>
      <div><label>Area</label><select id="aArea"><option value="">Anywhere</option><option value="kent">Kent only</option></select></div>
      <div style="align-self:end">${D.clubOn ? `<label class="switch"><input type="checkbox" id="aMem"> 👑 ${esc(D.clubName)} members only</label>` : ''}</div></div>
    <div class="mk-aud" id="mAud">Counting…</div>
    <h3 style="margin-top:18px">⏰ When</h3>
    <div class="formgrid"><div><label class="switch"><input type="radio" name="mWhen" value="now" checked> Send now</label><label class="switch"><input type="radio" name="mWhen" value="later"> Schedule for later</label></div><div><label>Send at (UK time)</label><input id="mAt" type="datetime-local" disabled></div></div>
    <div class="row" style="margin-top:14px;gap:8px;flex-wrap:wrap"><button type="button" class="btn ghost" id="mTest">✉️ Send test to me</button><button class="btn" id="mSend">📣 Send</button></div><div class="err" id="mErr"></div></form>
    <div class="card mk-prev"><h3>Live preview</h3><iframe id="mFrame" title="Email preview" sandbox="allow-same-origin"></iframe></div></div>
  <div class="card" style="margin-top:14px"><h3>Sent emails</h3>${D.campaigns.length ? `<div class="tw"><table class="t"><thead><tr><th>Email</th><th>When</th><th>Audience</th><th>Progress</th></tr></thead>${D.campaigns.map(c => `<tr><td>${c.kind === 'draw' ? '<span class="badge2 b-drawing">auto · draw alert</span><br>' : ''}<b>${esc(c.subject)}</b><br><small class="muted">${esc(c.by)}</small></td><td class="muted">${c.status === 'scheduled' ? '⏰ ' + dt(c.sendAt) : dt(c.at)}</td><td class="muted">${c.kind === 'draw' ? 'entrants' : esc(c.audience || 'everyone opted in')}</td><td>${c.status === 'scheduled' ? `<span class="st pending">Scheduled · ~${c.total}</span> <button class="btn ghost sm" data-mcancel="${c.id}">Cancel</button>` : c.status === 'sending' ? `<span class="st pending">Sending ${c.sent}/${c.total}</span>` : c.status === 'sent' ? `<span class="st confirmed">Sent to ${c.sent}</span>${c.failed ? ` <small class="muted">${c.failed} failed</small>` : ''}` : `<span class="st expired">${esc(c.status)}</span>`}</td></tr>`).join('')}</table></div>` : '<p class="muted">Nothing sent yet.</p>'}</div>
  <div class="card" id="mkUn" style="margin-top:14px"><div class="row" style="justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px"><h3 style="margin:0">🚫 Unsubscribed <span class="muted">(${D.unsubscribed.length})</span></h3>
    <div class="row" style="gap:8px;flex-wrap:wrap">${can('write') ? '<button type="button" class="btn ghost sm" id="unSync">🔄 Sync bounces &amp; spam reports</button>' : ''}<button type="button" class="btn ghost sm" id="unCsv" ${D.unsubscribed.length ? '' : 'disabled'}>⬇️ Download CSV</button></div></div>
    <p class="muted" style="margin:6px 0 10px">People who won’t get marketing emails: they used the unsubscribe link, turned emails off in their account, their email bounced, or they reported your email as spam. ${D.suppSync && D.suppSync.wanted ? '⏳ Syncing with Resend…' : D.suppSync && D.suppSync.at ? (D.suppSync.error ? `⚠️ Last Resend sync ${dt(D.suppSync.at)}: ${esc(D.suppSync.error)}` : `Last synced with Resend ${dt(D.suppSync.at)} · ${D.suppSync.total} blocked in Resend, ${D.suppSync.matched} matched to customers.`) : 'Bounces and spam reports sync from Resend every 6 hours.'}</p>
    <div class="row un-f" style="gap:6px;flex-wrap:wrap;margin-bottom:10px">${[['all', 'All'], ['link', '✉️ Unsubscribe link'], ['account', '⚙️ Turned off in account'], ['bounce', '↩️ Bounced'], ['complaint', '⚠️ Spam report'], ['manual', '⛔ Blocked in Resend']].map(([k, l]) => { const n = k === 'all' ? D.unsubscribed.length : D.unsubscribed.filter(x => x.why === k).length; return n || k === 'all' ? `<button type="button" class="btn ghost sm${k === 'all' ? ' on' : ''}" data-unf="${k}">${l} <small>${n}</small></button>` : ''; }).join('')}</div>
    <div id="unList"></div></div>`;
  const aud = () => ({ category: $('#aCat').value, activity: $('#aAct').value, area: $('#aArea').value, members: !!($('#aMem') && $('#aMem').checked) });
  const later = () => $$('[name="mWhen"]').find(r => r.checked).value === 'later';
  const body = () => ({ subject: $('#mS').value, preview: $('#mP').value, heading: $('#mH').value, body: $('#mB').value, compIds: [...pick], btnText: $('#mBt').value, btnUrl: $('#mBu').value, audience: aud(), sendAt: later() && $('#mAt').value ? new Date($('#mAt').value).toISOString() : '' });
  let audN = D.audience;
  const sendLbl = () => { $('#mSend').textContent = later() ? `⏰ Schedule for ${audN} people` : `📣 Send to ${audN} people`; };
  const count = async () => { try { const r = await api('/api/admin/marketing/count', { audience: aud() }); audN = r.n; $('#mAud').innerHTML = `<b>${r.n}</b> ${r.n === 1 ? 'person' : 'people'} · <span class="muted">${esc(r.label)}</span>`; } catch (e) { $('#mAud').textContent = e.message; } sendLbl(); };
  ['#aCat', '#aAct', '#aArea'].forEach(k => $(k).onchange = count); if ($('#aMem')) $('#aMem').onchange = count;
  $$('[name="mWhen"]').forEach(r => r.onchange = () => { $('#mAt').disabled = !later(); sendLbl(); });
  $$('[data-mcancel]').forEach(bt => bt.onclick = async () => { try { await api(`/api/admin/marketing/${bt.dataset.mcancel}/cancel`, {}); toast('Scheduled email cancelled'); vMarketing(); } catch (e) { toast(e.message); } });
  count();
  let pt; const prev = () => { clearTimeout(pt); pt = setTimeout(async () => { const b = body(); if (!b.subject) b.subject = 'Preview'; if (!b.body && !b.compIds.length) b.body = 'Your message will appear here…'; try { const r = await api('/api/admin/marketing/preview', b); $('#mFrame').srcdoc = r.html; $('#mErr').textContent = ''; } catch (e) { $('#mErr').textContent = e.message; } }, 350); };
  $('#mkf').addEventListener('input', e => { if (e.target.closest('#mkAi')) return; prev(); });
  // ✨ write it for me
  $$('[data-mt]').forEach(b => b.onclick = () => { $$('[data-mt]').forEach(x => x.classList.toggle('on', x === b)); $('#mkAi').hidden = b.dataset.mt !== 'auto'; });
  let aiSeed = Math.floor(Math.random() * 1000);
  const setComps = ids => { pick = new Set(ids.slice(0, 6)); $$('.mk-c input').forEach(i => { i.checked = pick.has(i.value); i.closest('.mk-c').classList.toggle('on', i.checked); }); };
  const aiRun = again => { const title = $('#aiT').value.trim(); if (!title) { $('#aiT').focus(); return toast('Type a title first'); } if (again) aiSeed++;
    const st = $('#aiS').value === 'auto' ? mkWrite.styleOf(title) : $('#aiS').value;
    if ($('#aiC').checked && !again) setComps(mkWrite.attach(title, st, D.comps).map(c => c.id));
    const C = D.comps.filter(c => pick.has(c.id)), r = mkWrite.write(title, st, C, aiSeed, D.siteName);
    $('#mS').value = r.subject; $('#mP').value = r.preview; $('#mH').value = r.heading; $('#mB').value = r.body; $('#mBt').value = r.btnText; if (!$('#mBu').value && D.siteUrl) $('#mBu').value = D.siteUrl;
    $('#aiAgain').disabled = false; $('#aiNote').innerHTML = `✅ Written in the <b>${({ launch: 'new launch', ending: 'last chance', instant: 'instant wins', winners: 'winners', friendly: 'friendly' })[st]}</b> style${C.length ? ` with ${C.length} competition${C.length > 1 ? 's' : ''} attached (change them below)` : ' – no matching competitions found, tick some below'}. Edit anything, or try another version.`; prev(); };
  $('#aiGo').onclick = () => aiRun(false); $('#aiAgain').onclick = () => aiRun(true); $('#aiT').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); aiRun(false); } };
  $$('.mk-c input').forEach(i => i.onchange = () => { if (i.checked && pick.size >= 6) { i.checked = false; return toast('Up to 6 competitions'); } i.checked ? pick.add(i.value) : pick.delete(i.value); i.closest('.mk-c').classList.toggle('on', i.checked); prev(); });
  $('#mTest').onclick = async () => { try { const r = await api('/api/admin/marketing/test', body()); toast(`Test sent to ${r.to}`); } catch (e) { $('#mErr').textContent = e.message; } };
  $('#mkf').onsubmit = e => { e.preventDefault(); const b = body();
    if (later() && !b.sendAt) return $('#mErr').textContent = 'Choose when to send it.';
    confirmDlg(later() ? `Schedule for ${new Date(b.sendAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}?` : `Send to ${audN} people?`, `<p>“<b>${esc(b.subject)}</b>” goes to <b>${esc($('#mAud').textContent)}</b>.${later() ? ' The list is worked out when it sends, so new sign-ups are included and anyone who unsubscribes is left out. You can cancel it until then.' : ' This can’t be undone – send yourself a test first if you haven’t.'}</p>`, later() ? 'Schedule it' : `Yes – send to ${audN}`, async () => { try { const r = await api('/api/admin/marketing/send', b); toast(r.scheduled ? `⏰ Scheduled – ${r.total} people right now` : `📣 Sending to ${r.total} people…`); vMarketing(); } catch (er) { $('#mErr').textContent = er.message; } }); };
  if ($('#mkImp')) $('#mkImp').onclick = () => confirmDlg('Add imported customers to marketing?', `<p><b>${D.importedOff}</b> imported customers will receive your marketing emails. Each email has an unsubscribe link, and anyone who opts out is removed for good.</p>`, 'Add them', async () => { try { const r = await api('/api/admin/import/marketing', {}); toast(`📣 ${r.count} customers added to your email list`); vMarketing(); } catch (e) { toast(e.message); } });
  const UNW = { link: '✉️ Unsubscribe link', account: '⚙️ Turned off in account', bounce: '↩️ Email bounced', complaint: '⚠️ Reported as spam', manual: '⛔ Blocked in Resend' };
  const unRender = f => { const L = D.unsubscribed.filter(x => f === 'all' || x.why === f);
    $('#unList').innerHTML = L.length ? `<div class="tw"><table class="t"><thead><tr><th>Name</th><th>Email</th><th>Town</th><th>When</th><th>Why</th></tr></thead>${L.map(x => `<tr><td><a href="#customer-${x.id}" style="color:var(--text);font-weight:700">${esc(x.name)}</a></td><td>${esc(x.email)}</td><td>${esc(x.town)}</td><td>${x.at ? dt(x.at) : '–'}</td><td><span class="st ${x.why === 'complaint' || x.why === 'bounce' ? 'expired' : 'pending'}">${UNW[x.why] || esc(x.why)}</span></td></tr>`).join('')}</table></div>` : '<p class="muted">Nobody has unsubscribed yet.</p>'; };
  unRender('all');
  $$('[data-unf]').forEach(bt => bt.onclick = () => { $$('[data-unf]').forEach(x => x.classList.toggle('on', x === bt)); unRender(bt.dataset.unf); });
  $('#unCsv').onclick = () => { const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`; const csv = 'Name,Email,Town,When,Why\n' + D.unsubscribed.map(x => [x.name, x.email, x.town, x.at || '', (UNW[x.why] || x.why).replace(/^\S+ /, '')].map(q).join(',')).join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'unsubscribed.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
  if ($('#unSync')) $('#unSync').onclick = async () => { try { await api('/api/admin/marketing/sync', {}); toast('Syncing with Resend – this takes a few seconds'); setTimeout(() => location.hash === '#marketing' && vMarketing(), 25000); vMarketing(); } catch (e) { toast(e.message); } };
  prev(); sendLbl(); if (D.campaigns.some(c => c.status === 'sending')) setTimeout(() => location.hash === '#marketing' && vMarketing(), 8000);
}

// ================= COMPETITIONS =================
async function vComps() {
  const list = await api('/api/admin/comps'); cache.comps = list;
  setTimeout(() => { $$('[data-ogshare]').forEach(bt => bt.onclick = () => shareDlg(bt.dataset.ogshare)); $$('[data-fbpost]').forEach(bt => bt.onclick = () => fbOpen(fbFromComp(list.find(c => c.id === bt.dataset.fbpost)))); if (can('write')) refreshOg(list); }, 0);
  setTimeout(() => $$('[data-rment]').forEach(bt => bt.onclick = async () => {
    let L = []; try { L = await api(`/api/admin/comps/${bt.dataset.rment}/holders`); } catch (e) { return toast(e.message); }
    const mine = (ME.email || '').toLowerCase(); L.sort((a, z) => (z.email.toLowerCase() === mine) - (a.email.toLowerCase() === mine));
    openDlg(`<h3>Remove entries</h3><p class="muted">Pick the account to clear from this competition. Its tickets are freed and any instant wins it got go back in the pool. Refund any money separately.</p>${L.length ? L.map((r, k) => `<div class="row" style="gap:8px;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--line)"><div><b>${esc(r.name)}</b>${r.email.toLowerCase() === mine ? ' (you)' : ''}<br><small class="muted">${esc(r.email)} · ${r.tickets} ticket(s)</small></div><button class="btn danger sm" data-rmk="${k}">Remove</button></div>`).join('') : '<p>No customer accounts have entries in this competition.</p>'}<div style="margin-top:12px"><button class="btn ghost" id="rmNo">Close</button></div>`);
    $('#rmNo').onclick = () => dlg().close();
    $$('[data-rmk]').forEach(b2 => b2.onclick = async () => { const r = L[+b2.dataset.rmk]; try { const x = await api(`/api/admin/comps/${bt.dataset.rment}/remove-entries`, { email: r.email }); dlg().close(); toast(`Removed ${x.tickets} ticket(s) for ${r.name}`); } catch (e) { toast(e.message); } });
  }), 0);
  setTimeout(() => $$('[data-adact]').forEach(bt => bt.onclick = () => { const act = bt.dataset.adact; const go = async () => { try { await api(`/api/admin/comps/${bt.dataset.id}/autodraw`, { action: act }); toast(act === 'now' ? 'Auto draw triggered – it starts within seconds' : act === 'pause' ? 'Auto draw paused' : 'Auto draw resumed'); vComps(); } catch (e) { toast(e.message); } }; if (act === 'now') confirmDlg('Draw now?', '<p>The winner is drawn immediately and the reveal starts. This can’t be undone.</p>', 'Draw now', go); else go(); }), 0);
  setTimeout(() => $$('[data-mementer]').forEach(bt => bt.onclick = () => confirmDlg('Enter all club members?', '<p>Every active member gets a free ticket in this competition (anyone who already has one is skipped). They’re emailed their ticket number.</p>', 'Enter members', async () => { try { const r = await api(`/api/admin/comps/${bt.dataset.mementer}/members-enter`, { qty: 1 }); toast(`👑 ${r.entered} members entered`); route(); } catch (e) { toast(e.message); } })), 0);
  const order = { live: 0, soldout: 1, ended: 1, drawing: 2, hidden: 3, closed: 4, drawn: 5 };
  list.sort((a, b) => order[a.status] - order[b.status]);
  $('#main').innerHTML = `<div class="ph"><h1 class="d">Competitions</h1><a class="btn" href="#comp-edit-new">+ Create competition</a></div>
  ${list.length ? `<div class="complist">${list.map(c => `<div class="ccx"><div class="top"><div class="th" style="${img(c.image)}"></div><div style="min-width:0;flex:1">
    <b>${esc(c.title)}</b><div style="margin:4px 0"><span class="badge2 b-${c.status}">${c.status}</span> ${c.type === 'free' ? '<span class="badge2 b-free">free</span>' : ''} ${c.featured ? '<span class="badge2 b-drawing">featured</span>' : ''} ${c.eligibility === 'kent' ? '<span class="badge2 b-closed">Kent only</span>' : ''} ${c.appOnly ? '<span class="badge2 b-drawing">📱 app only</span>' : ''} ${c.gameMode && c.gameMode !== 'standard' ? `<span class="badge2 b-free">${{ duck: '🦆 duck race', race: '🏁 race', banker: '💼 banker', hilo: '🃏 higher or lower' }[c.gameMode]}</span>` : ''}</div>
    <small class="muted">${esc(c.category)} · ${c.type === 'free' ? (c.maxPerPerson ? c.maxPerPerson + ' free each' : 'free, no limit') : gbp(c.price)} · ${c.ticketMode === 'pick' ? 'pick numbers' : 'random numbers'} · ${c.endsAt ? 'ends ' + dt(c.endsAt) : 'until sold out'}</small>
    <div class="prog" style="margin-top:8px"><i style="width:${c.pct}%"></i></div><small class="muted">${c.unlimited ? `${c.confirmed} entries · open-ended` : `${c.confirmed} confirmed · ${c.pending} pending · ${c.available} left of ${c.totalTickets}`}</small></div></div>
    <div class="act">${c.autoDraw && ['soldout', 'ended', 'drawing'].includes(c.status) ? `<div class="autoline" style="flex:1 1 100%;margin-bottom:6px">🤖 <b>${c.autoDraw.paused ? 'Auto draw paused' : c.autoDraw.at ? 'Auto draw ' + (Date.parse(c.autoDraw.at) > Date.now() ? 'at ' + dt(c.autoDraw.at) : 'running') : 'Auto draw on'}</b>${c.autoDraw.note ? ` <small class="muted">· ${esc(c.autoDraw.note)}</small>` : ''} ${c.autoDraw.paused ? `<button class="btn ghost sm" data-adact="resume" data-id="${c.id}">▶ Resume</button>` : `<button class="btn sm" data-adact="now" data-id="${c.id}">⚡ Draw now</button> <button class="btn ghost sm" data-adact="pause" data-id="${c.id}">⏸ Pause</button>`}</div>` : c.autoDraw ? `<div class="autoline" style="flex:1 1 100%;margin-bottom:6px">🤖 <small class="muted">Auto draw ${c.autoDraw.min} min after it closes</small></div>` : ''}<a class="btn ghost sm" href="#comp-edit-${c.id}">Edit</a><button class="btn ghost sm" data-fbpost="${c.id}">📣 Facebook post</button><a class="btn ghost sm" href="#comp-dup-${c.id}" title="Copy this competition – instant wins are re-randomised">⧉ Duplicate</a>${['soldout', 'ended', 'drawing'].includes(c.status) ? `<a class="btn sm" href="#draw-${c.id}">🎡 Draw</a>` : c.status === 'drawn' ? `<a class="btn ghost sm" href="#draw-${c.id}">Winners</a>` : ''}<a class="btn ghost sm" href="./#comp-${c.id}" target="_blank" rel="noopener">View ↗</a><button class="btn ghost sm" data-ogshare="${c.id}">🔗 Share link</button><button class="btn ghost sm" data-rment="${c.id}" title="Remove a customer's (e.g. your own test) entries">🧹 Remove entries</button>${c.membersOnly && c.status === 'live' ? `<button class="btn ghost sm" data-mementer="${c.id}">👑 Enter all members</button>` : ''}</div></div>`).join('')}</div>`
    : '<div class="empty">No competitions yet. <a href="#comp-edit-new">Create your first one</a>.</div>'}`;
}
// stats bar shown at the top of every competition's admin pages
async function compStats(id) {
  const box = $('#cStats'); if (!box) return;
  let d; try { d = await api(`/api/admin/comps/${id}/stats`); } catch { box.remove(); return; }
  const sold = d.confirmed + d.pending, t = d.top[0];
  box.innerHTML = `<div class="cstats">
    ${'revenue' in d ? `<div class="cs"><small>Revenue</small><b class="g">${gbp(d.revenue)}</b><span>${d.pendingRevenue ? `+ ${gbp(d.pendingRevenue)} waiting for payment` : 'all confirmed'}${d.discount ? ` · ${gbp(d.discount)} promo discounts` : ''}</span></div>` : ''}
    <button class="cs-dl" data-export="entries" data-id="${id}" title="Download every entry as a spreadsheet (CSV)">⬇️ Entries CSV</button>
    <div class="cs"><small>Tickets sold</small><b>${sold.toLocaleString()}${d.total ? `<i> / ${d.total.toLocaleString()}</i>` : ''}</b><span>${d.confirmed.toLocaleString()} confirmed · ${d.pending.toLocaleString()} pending${d.bonus ? ` · ${d.bonus} free bundle tickets` : ''}</span>${d.total ? `<div class="cs-bar"><i style="width:${Math.min(100, d.confirmed / d.total * 100)}%"></i><i class="p" style="width:${Math.min(100, d.pending / d.total * 100)}%"></i></div>` : ''}</div>
    <div class="cs"><small>Who has the most</small>${t ? `<b class="cs-name">${t.userId ? `<a href="#customer-${t.userId}">${esc(t.name)}</a>` : esc(t.name)}</b><span>${t.tickets} ticket${t.tickets === 1 ? "" : "s"}${d.total ? ` · ${Math.round(t.tickets / d.total * 1000) / 10}% of all` : ''} · 📍 ${esc(t.town || '—')}</span>` : '<b>–</b><span>No entries yet</span>'}
      ${d.top.length > 1 ? `<details><summary>Top ${d.top.length} · ${d.players} players · avg ${d.avg}</summary><ol>${d.top.map(x => `<li>${x.userId ? `<a href="#customer-${x.userId}">${esc(x.name)}</a>` : esc(x.name)} <em>${x.tickets}</em></li>`).join('')}</ol></details>` : ''}</div>
  </div>`;
}
// one instant-win prize row in the competition form
function iwRow(x, i, list, c) { return `<div><span class="iw-icon"><input data-iwi="${i}" placeholder="🎁" value="${esc(/^(\/uploads|data:)/.test(x.icon || '') ? '' : x.icon || '')}" data-img="${esc(/^(\/uploads|data:)/.test(x.icon || '') ? x.icon : '')}" title="Icon – an emoji, or tap 📷 to upload a photo of the prize (shown on the prize list, tap-to-enlarge, and when it’s won)" style="${/^(\/uploads|data:)/.test(x.icon || '') ? `background-image:url('${esc(x.icon)}')` : ''}"><label class="iw-up" title="Upload a prize photo">📷<input type="file" accept="image/png,image/jpeg,image/webp" data-iwup="${i}" hidden></label></span><input data-iwp="${i}" placeholder="Prize, e.g. £10 Cash" value="${esc(x.prize || '')}"><input data-iwc="${i}" type="number" min="0" step="0.01" placeholder="Amount £" value="${x.cash ? x.cash / 100 : ''}" ${x.alt ? 'hidden' : ''}><input data-iwa="${i}" ${x.alt ? '' : 'hidden'} type="number" min="0" step="0.01" placeholder="Cash alternative £" value="${x.alt ? x.alt / 100 : ''}" title="Cash the winner can take instead of the prize – leave Amount £ empty and put what the prize is worth in Value £"><select data-iwk="${i}" title="Paid into"><option value="cash" ${!x.credit ? 'selected' : ''}>💷 Cash</option><option value="credit" ${x.credit ? 'selected' : ''}>🎟️ Credit</option><option value="choice" ${x.choose ? 'selected' : ''}>🔀 Winner chooses cash or tickets</option><option value="alt" ${x.alt ? 'selected' : ''}>🎁 Prize we send – or a cash alternative</option></select><span class="iw-ch" ${x.choose ? '' : 'hidden'}><input data-iwq="${i}" type="number" min="1" max="1000" placeholder="Tickets" value="${x.choose ? x.choose.qty : ''}" title="How many tickets they can take instead of the cash (Amount £)"><select data-iwt="${i}" title="Which competition the tickets are in"><option value="">Tickets in…</option>${list.filter(z => z.type === 'paid' && !z.auto && ['live', 'scheduled'].includes(z.status) && z.id !== c.id).map(z => `<option value="${z.id}" ${x.choose && x.choose.compId === z.id ? 'selected' : ''}>${esc(z.title)}</option>`).join('')}</select></span><input data-iwv="${i}" type="number" min="0" step="0.01" placeholder="Value £ (non-cash)" value="${x.value ? x.value / 100 : ''}"><input data-iwn="${i}" type="number" min="0" placeholder="How many" value="${x.count || ''}"></div>`; }
async function vCompEdit(id, dupOf) {
  const [list, settings] = await Promise.all([api('/api/admin/comps'), api('/api/admin/settings')]);
  const src = dupOf && list.find(x => x.id === dupOf); if (dupOf && !src) throw new Error('Competition not found.');
  const c = src ? { ...src, id: undefined, title: src.title + ' (copy)', status: 'live', winners: [], confirmed: 0, pending: 0, sold: 0, endsAt: '', goLiveAt: '', winnerPhoto: '', winnerQuote: '', videoUrl: '', instant: (src.instant || []).map(x => ({ ...x })) } : id === 'new' ? { type: 'paid', quickAdd: [1, 5, 10, 25, 50], prizes: [], category: settings.categories[0], status: 'live' } : list.find(x => x.id === id);
  if (!c) throw new Error('Competition not found.');
  const stdOpt = (v, l, soon) => `<option value="std:${v}" ${soon ? 'disabled' : ''} ${(!c.gameMode || c.gameMode === 'standard') && (c.drawMethod || (c.type === 'free' ? 'wheel' : 'number')) === v ? 'selected' : ''}>${l}</option>`;
  const drawn = (c.winners || []).length;
  const local = s => { if (!s) return ''; const d = new Date(s); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
  let prizes = c.prizes.length ? c.prizes.slice() : [''];
  let CH = { charities: [], used: [] }; try { CH = await api('/api/admin/charity'); } catch { }
  const bund = (c.bundles || []).concat([{}, {}, {}]).slice(0, 3);
  $('#main').innerHTML = `<div class="ph"><h1 class="d">${src ? 'Duplicate competition' : id === 'new' ? 'Create competition' : 'Edit competition'}</h1><a class="btn ghost" href="#comps">← Back</a></div>
  ${id === 'new' ? '' : '<div id="cStats" style="max-width:980px"></div>'}
  <form class="card" id="cf" style="max-width:980px"><div class="formgrid">
    <div class="full"><label>Competition name</label><input id="fTitle" value="${esc(c.title)}" required maxlength="120" placeholder="e.g. TAG Heuer Aquaracer"></div>
    <div><label>Picture</label><div class="imgdrop"><div class="th" id="imgPrev" style="${img(c.image)}">${c.image ? '' : 'No image'}</div><div><input type="file" id="fImg" accept="image/jpeg,image/png,image/webp"><div class="hint">Square images look best (at least 800×800). JPG, PNG or WebP, max 5 MB.</div><button type="button" class="btn sm" id="piBtn" style="margin-top:8px">✨ Create picture from text</button></div></div><input type="hidden" id="fImgUrl" value="${esc(c.image || '')}"></div>
    <div><label>Description</label><textarea id="fDesc" rows="9" maxlength="5000">${esc(c.description)}</textarea><div style="display:flex;gap:8px;align-items:center;margin-top:6px;flex-wrap:wrap"><button type="button" class="btn sm" id="descGen">✨ Write the description for me</button><select id="descTone" style="max-width:190px"><option value="hype">Exciting</option><option value="short">Short &amp; simple</option></select></div><div class="hint">Built from everything you've filled in below – prizes, price, instant wins, offers, draw type and charity. Fill those in first, then tap it, and edit the text however you like.</div></div>
    <div class="full win-n"><label>🏆 How many winners?</label><div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><button type="button" class="btn ghost sm" id="wnMinus">−</button><input id="fWinN" type="number" min="1" max="50" style="width:90px;text-align:center;font-weight:800"><button type="button" class="btn ghost sm" id="wnPlus">+</button>
      <input id="fWinSame" placeholder="Same prize for each new winner, e.g. £100 Cash" style="flex:1;min-width:200px"></div><div class="hint">Set the number and the prize list below updates – one line per winner. You can still type a different prize on any line.</div></div>
    <div class="full"><label>Prizes – in the order they're drawn (lowest first, top prize last)</label><div id="prizes"></div>
      <button type="button" class="btn ghost sm" id="addPrize">+ Add another prize</button><div class="hint">One line = one winner. Leave a single line (or empty) for a one-winner competition.${drawn ? ` <b style="color:var(--orange)">${drawn} already drawn – those can't be changed.</b>` : ''}</div></div>
    <div class="full fsec"><h4>🎟️ Tickets &amp; price</h4></div>
    <div><label>Entry type</label><select id="fType" ${c.confirmed + c.pending ? 'disabled' : ''}><option value="paid" ${c.type !== 'free' ? 'selected' : ''}>Paid – customers pay by bank transfer</option><option value="free" ${c.type === 'free' ? 'selected' : ''}>Free – entries confirmed instantly</option></select></div>
    <div><label>Category</label><input id="fCat" list="catlist" value="${esc(c.category)}" required><datalist id="catlist">${settings.categories.map(x => `<option value="${esc(x)}">`).join('')}</datalist></div>
    <div class="paid"><label>Entry cost (£)</label><input id="fPrice" type="number" step="0.01" min="0.01" value="${c.price ? (c.price / 100).toFixed(2) : ''}"></div>
    <div><label>Cash alternative (optional)</label><input id="fCash" value="${esc(c.cashAlt)}" placeholder="e.g. £1,500"></div>
    <div class="paid full" style="margin-top:4px;padding:12px;border-radius:12px;border:1px solid rgba(255,196,0,.45);background:rgba(255,196,0,.07)"><label class="switch"><input type="checkbox" id="fGold" ${c.golden && c.golden.on ? 'checked' : ''}> ✨ Golden tickets – players can pay a bit more per ticket to win a bigger main prize</label>
      <div class="formgrid" id="goldRow" style="margin-top:10px;${c.golden && c.golden.on ? '' : 'display:none'}">
        <div><label>Golden ticket price (£)</label><input id="fGoldP" type="number" step="0.01" min="0.01" value="${c.golden && c.golden.price ? (c.golden.price / 100).toFixed(2) : ''}" placeholder="e.g. 0.12"><div class="hint" id="goldPct"></div></div>
        <div><label>Golden prize (if a golden ticket wins)</label><input id="fGoldPrize" maxlength="80" value="${esc(c.golden ? c.golden.prize || '' : '')}" placeholder="e.g. £50 Cash"></div>
        <div class="full hint">Only the main prize (the last one drawn) is upgraded. Instant wins stay the same. Golden tickets use random numbers. Cash prizes are paid at the golden amount automatically.</div></div></div>
    <div class="free full"><label class="switch" style="margin-top:4px"><input type="checkbox" id="fUnl" ${c.unlimited ? 'checked' : ''}> No ticket limit – open to everyone, drawn on the end date</label></div>
    <div class="lim"><label>Total tickets</label><input id="fTotal" type="number" min="1" max="1000000" value="${c.totalTickets || ''}"></div>
    <div><label><span class="paid">Max tickets per person (0 = no limit)</span><span class="free">Free tickets per person (0 = no limit)</span></label><input id="fMax" type="number" min="0" value="${c.maxPerPerson ?? 0}"></div>
    <div class="paid"><label>🍀 Free tickets to be found <small class="muted">(lucky tickets that win their money back, revealed live · 0 = off)</small></label><div class="row" style="gap:8px"><input id="fRef" type="number" min="0" max="500" value="${c.refundCount || 0}" style="flex:1"><select id="fRefPay" style="flex:1"><option value="credit" ${c.refundPay !== 'cash' ? 'selected' : ''}>Paid as site credit</option><option value="cash" ${c.refundPay === 'cash' ? 'selected' : ''}>Paid as cash (withdrawable)</option></select></div></div>
    <div class="lim"><label>Ticket numbers</label><select id="fMode"><option value="random" ${c.ticketMode !== 'pick' ? 'selected' : ''}>Randomly allocated</option><option value="pick" ${c.ticketMode === 'pick' ? 'selected' : ''}>Customers pick their numbers</option></select><div class="hint">With "pick", customers choose from a number grid (or use Lucky dip).</div></div>
    <div class="full fsec"><h4>👥 Who can enter</h4></div>
    <div><label>Who can enter</label><select id="fElig"><option value="all" ${c.eligibility !== 'kent' ? 'selected' : ''}>Everyone (UK)</option><option value="kent" ${c.eligibility === 'kent' ? 'selected' : ''}>Kent residents only</option></select><div class="hint">Checked against the town on the customer's account.</div></div>
    <div style="display:flex;flex-direction:column;justify-content:end;gap:6px"><label class="switch"><input type="checkbox" id="fApp" ${c.appOnly ? 'checked' : ''}> 📱 App exclusive – must enter in the app</label><label class="switch"><input type="checkbox" id="fShowTot" ${c.hideTotal ? '' : 'checked'}> 🎟️ Show total tickets (e.g. 120 / 400)</label><label class="switch"><input type="checkbox" id="fShowLeft" ${c.hideLeft ? '' : 'checked'}> 🔢 Show tickets left (e.g. “280 left”)</label><label class="switch"><input type="checkbox" id="fFeat" ${c.featured ? 'checked' : ''}> ⭐ Feature in the homepage hero</label><label class="switch"><input type="checkbox" id="fMem" ${c.membersOnly ? 'checked' : ''}> 👑 Elite Club members only <small class="muted">(hidden while the club is switched off)</small></label></div>
    <div class="full fsec"><h4>🎁 Offers</h4></div>
    <div class="paid full"><label>🎁 Bundle offers – buy X get Y free (optional)</label><div class="bund-row">${bund.map((x, i) => `<span>Buy <input data-bb="${i}" type="number" min="1" value="${x.buy || ''}" placeholder="5"> get <input data-bf="${i}" type="number" min="1" value="${x.free || ''}" placeholder="1"> free</span>`).join('')}</div><div class="hint">Free tickets come off the total and count towards the per-person limit. Customers get the best offer they qualify for, repeated – e.g. buy 5 get 1 free: 10 tickets = 2 free.</div></div>
    <div class="full fsec"><h4>⚡ Instant wins</h4></div>
    <div class="full iwsec"><label class="switch iwswitch"><input type="checkbox" id="fIwOn" ${(c.instant || []).length ? 'checked' : ''}> <span><b>Turn on instant wins</b><small>Hidden winning tickets – cash &amp; credit prizes are paid in automatically, other prizes you send yourself.</small></span></label>
    <div id="iwBody" class="${(c.instant || []).length ? '' : 'hidden'}"><div class="hint" id="iwWarn" style="color:var(--red2,#ff6a85)">Instant wins need a set number of tickets – untick “Unlimited entries” above.</div><label>Prizes – one row per prize, e.g. <b>£10 Cash</b> × 1, <b>10p Credit</b> × 100, or <b>£100 B Clean Voucher</b> with an £80 cash alternative (choose “🎁 Prize we send – or a cash alternative”, put £100 in Value £)</label><div class="iw-rows">${(c.instant || []).concat([{}, {}, {}]).slice(0, Math.max(3, (c.instant || []).length + 1)).map((x, i) => iwRow(x, i, list, c)).join('')}</div><div class="row" style="gap:8px;margin:4px 0 10px;flex-wrap:wrap"><button type="button" class="btn ghost sm" id="iwAddRow">➕ Add a row</button><button type="button" class="btn ghost sm" id="iwBulk">📋 Bulk add from a list</button><button type="button" class="btn ghost sm" id="iwPct">💷 Set cash alternatives to % of value</button></div>
      <div class="iw-game"><div><label>🎮 How players reveal them</label><select id="fIwGame">${[['none', 'No game – shown straight away'], ['plinko', '🔴 Plinko – drop one or drop all (great for 1p prizes)'], ['wheel', '🎡 Spin the Wheel'], ['scratch', '🃏 Scratchcards – 21 to a screen'], ['slots', '🎰 Slots – uses your prize icons'], ['pinata', '🪅 Smash the Piñata'], ['penalty', '⚽ Penalty Shoot-out'], ['bingo', '🎱 Bingo – complete a line to win'], ['boxes', '🎁 Mystery Boxes – pick a box'], ['balloons', '🎈 Balloon Pop – pop a balloon'], ['cards', '🃏 Match 3 Cards – flip and match'], ['dice', '🎲 Dice Roll – roll a double'], ['coin', '🪙 Coin Flip – call it right'], ['battle', '⚓ Battleships – sink the boat'], ['dropper', '🪙 Coin Dropper – pinball coin pusher'], ['claw', '🧸 Claw Grabber – steer the claw and grab a prize']].map(([v, l]) => `<option value="${v}" ${(c.iwGame || (id === 'new' ? 'scratch' : 'none')) === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <div><label>🧸 Claw machine is filled with</label><select id="fIwClaw">${[['mix', 'A mix of teddies, gift boxes & prize capsules'], ['bears', 'Teddy bears'], ['boxes', 'Gift boxes'], ['capsules', 'Prize capsules (your prize photos inside)']].map(([v, l]) => `<option value="${v}" ${(c.iwClaw || 'mix') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <div><label>Style</label><select id="fIwTheme">${[['auto', 'Current season (Game Centre)'], ['standard', 'Standard'], ['christmas', 'Christmas'], ['halloween', 'Halloween'], ['birthday', 'Birthday']].map(([v, l]) => `<option value="${v}" ${(c.iwTheme || 'auto') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>
      <div class="hint">Winning numbers are picked from unsold tickets when you save and shown on the prize page. With a game, players reveal their tickets by playing and each win is paid the moment it's revealed (or after 24 hours if they don't play); without one it's paid as soon as their payment is confirmed. Needs a fixed ticket total; tickets are always given out at random.${(c.iwTickets || []).length ? ` <b>${c.iwTickets.filter(x => x.won).length} of ${c.iwTickets.length} won so far.</b>` : ''}</div></div></div>
    <div class="full fsec"><h4>📅 Dates &amp; visibility</h4></div>
    <div><label>End date (optional)</label><input id="fEnd" type="datetime-local" value="${local(c.endsAt)}"><div class="hint">Leave empty to run until sold out.</div></div>
    <div><label>Visibility</label><select id="fStatus"><option value="live" ${['live', 'soldout', 'ended'].includes(c.status) ? 'selected' : ''}>Live</option><option value="hidden" ${c.status === 'hidden' ? 'selected' : ''}>Hidden (draft)</option><option value="closed" ${c.status === 'closed' ? 'selected' : ''}>Closed</option><option value="scheduled" ${c.status === 'scheduled' ? 'selected' : ''}>Scheduled launch</option></select></div>
    <div class="sched ${c.status === 'scheduled' ? '' : 'hidden'}" id="schedBox"><label>Goes live at</label><input id="fGoLive" type="datetime-local" value="${c.goLiveAt ? (d => { d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); })(new Date(c.goLiveAt)) : ''}"><label class="switch" style="margin-top:6px"><input type="checkbox" id="fLaunchPush" ${c.launchPush !== false ? 'checked' : ''}> Send an app notification to everyone when it goes live</label><div class="hint">It shows as “Coming soon” with a countdown until then. People who save it get an alert at launch.</div></div>
    <div class="full fsec"><h4>❤️ Charity</h4></div>
    <div><label>Charity donation (£, optional)</label><input id="fCharAmt" type="number" min="0" step="1" value="${c.charityAmount ? Math.round(c.charityAmount / 100) : ''}" placeholder="e.g. 1000"></div>
    <div><label>Charity name</label><input id="fCharName" list="charList" value="${esc(c.charityName || '')}" placeholder="e.g. Demelza House"><datalist id="charList">${[...new Set([...(CH.charities || []).map(x => x.name), ...(CH.used || [])])].map(n => `<option value="${esc(n)}">`).join('')}</datalist><div class="hint">Shown on the competition page: "£1,000 donated to … when sold out".</div></div>
    <div class="full gamebox"><h4>🎲 How the winner is drawn</h4><div class="formgrid">
      <div class="full"><div class="drawmode3">
        ${[['live', '📺', 'Live draw', 'Drawn live on the stream'], ['game', '🎮', 'Live stream game', 'A game decides it live'], ['auto', '🤖', 'Auto draw', 'Draws itself on sell-out or end']].map(([v, ic, n, d]) => `<label class="dm ${(c.autoDraw ? 'auto' : (c.gameMode && c.gameMode !== 'standard') || ['lms', 'marble', 'rocket', 'tower'].includes(c.drawMethod) ? 'game' : 'live') === v ? 'on' : ''}"><input type="radio" name="fDm" id="fDm_${v}" value="${v}" ${(c.autoDraw ? 'auto' : (c.gameMode && c.gameMode !== 'standard') || ['lms', 'marble', 'rocket', 'tower'].includes(c.drawMethod) ? 'game' : 'live') === v ? 'checked' : ''}><span class="dm-ic">${ic}</span><b>${n}</b><small>${d}</small></label>`).join('')}
      </div>
      <div class="dmpanel" id="dpLive"><label>Draw style</label><select id="fDrawLive">${[['number', '🔢 Google number + name reel'], ['wheel', '🎡 Wheel spin'], ['reel', '🎰 Name reveal (slot reel)'], ['plinko', '🪂 Sheppey Drop (Plinko – a ball for each digit)'], ['scratch', '🍀 Scratch card reveal']].map(([v, l, soon]) => stdOpt(v, l, soon)).join('')}</select><div class="hint">Every winner is picked by the provable random draw – this is just how it's revealed on the stream. You can still switch the reveal for each prize in the draw studio.</div></div>
      <div class="dmpanel" id="dpGame"><label>Which game?</label><select id="fDrawGame">${[['lms', '☠️ Last Man Standing'], ['marble', '🔮 Marble Run (up to 1,000 tickets)'], ['rocket', '🚀 Rocket Launch (up to 150 tickets)'], ['tower', '🧱 Tower Drop (up to 120 tickets)'], ['bingo', '🎱 Live Bingo – prizes: one line, two lines, full house (up to 2,000 tickets)'], ...[['royale', '🌪️ Sheppey Battle Royale'], ['swale', '🌊 Swale Crossing'], ['chairs', '🪑 Musical Chairs'], ['balloon', '🎈 Hot Air Balloon Race'], ['penny', '🪙 Penny Falls'], ['spot', '🔦 Spotlight Elimination']].map(([v, l]) => [v, l + ' – coming soon', 1])].map(([v, l, soon]) => stdOpt(v, l, soon)).join('')}${[['duck', '🦆 Duck Race – each entry is a numbered duck'], ['race', '🏁 Race Around Sheppey – each entry is a car'], ['banker', '💼 Elite Banker – deal or no deal'], ['hilo', '🃏 Higher or Lower – prize ladder']].map(([v, l]) => `<option value="game:${v}" ${c.gameMode === v ? 'selected' : ''}>${l}</option>`).join('')}</select><div class="hint">The game is played live once the competition has sold out.</div></div>
      <input type="hidden" id="fGame" value="${esc(c.gameMode || 'standard')}"><input type="hidden" id="fDM" value="${esc(c.drawMethod || (c.type === 'free' ? 'wheel' : 'number'))}">
      <div class="full autoopts ${c.autoDraw ? '' : 'hidden'}" id="autoOpts">
      <label>🎬 Draw result style</label><div class="hint" style="margin:0 0 8px">Tick one or more. If you tick several, one is picked at random each draw. Customers watch it on the stream and from “See result” on the Winners page.</div>
      <div class="dm-styles">
        <label class="chk"><input type="checkbox" class="fAS" value="slots" ${(c.autoDrawStyles || ['plinko']).includes('slots') ? 'checked' : ''}><span class="dm-ic">🔢</span><b>Number slots</b><i class="tick">✓</i></label>
        <label class="chk"><input type="checkbox" class="fAS" value="plinko" ${(c.autoDrawStyles || ['plinko']).includes('plinko') ? 'checked' : ''}><span class="dm-ic">🎯</span><b>Plinko drop</b><i class="tick">✓</i></label>
        <label class="chk"><input type="checkbox" class="fAS" value="lms" ${(c.autoDrawStyles || ['plinko']).includes('lms') ? 'checked' : ''}><span class="dm-ic">☠️</span><b>Last Man Standing</b><i class="tick">✓</i></label>
      </div>
      <label style="margin-top:10px">Start the draw this many minutes after it closes</label><input id="fAutoMin" type="number" min="0" max="1440" value="${c.autoDrawMin ?? 15}" style="max-width:140px">
    </div></div>
      <div class="g-hilo"><label>Number of players</label><input id="fHP" type="number" min="1" max="10" value="${c.hiloPlayers || 1}"><div class="hint">Picked at random from the entrants (one go per person).</div></div>
      <div class="g-hilo"><label>Top of the ladder (£)</label><input id="fHM" type="number" min="1" step="1" value="${c.hiloMax ? Math.round(c.hiloMax / 100) : ''}" placeholder="e.g. 100"><div class="hint" id="hlEx">10 rungs scaling up to this. Safe levels at rungs 1, 4 and 7.</div></div>
      <div class="g-race"><label>Number of races</label><input id="fRaces" type="number" min="1" max="20" value="${c.races || 1}"><div class="hint">One race (and one winner) per prize. Each race has up to 25 – e.g. 50 tickets, 2 races = 25 in each.</div></div>
      <div class="g-race"><label>Laps of the island (default)</label><select id="fLaps">${[1, 2, 3, 4, 5].map(n => `<option ${n === (c.raceLaps || (c.gameMode === 'race' ? 2 : 1)) ? 'selected' : ''}>${n}</option>`).join('')}</select><div class="hint">You can change this when you start each race.</div></div>
      <div class="g-banker"><label>Number of players</label><input id="fBP" type="number" min="1" max="10" value="${c.bankerPlayers || 1}"><div class="hint">Drawn at random from the entrants (one per person).</div></div>
      <div class="g-banker"><label>Top box value (£)</label><input id="fBM" type="number" min="1" step="1" value="${c.bankerMax ? Math.round(c.bankerMax / 100) : ''}" placeholder="e.g. 50"><div class="hint">12 boxes from 1% up to this. The Banker's offer is based on the average of the boxes left.</div></div>
      <div class="g-pay"><label>Pay the prize automatically into…</label><select id="fPay">${(() => { const pv = c.prizePay || (c.cashPrize ? 'cash' : 'none'); return [['none', 'Nothing – I’ll arrange the prize myself'], ['cash', '💷 Their cash balance (can withdraw)'], ['credit', '🎟️ Their credit balance (to spend on entries)'], ['tickets', '🎫 Free tickets into another competition']].map(([v, l]) => `<option value="${v}" ${pv === v ? 'selected' : ''}>${l}</option>`).join(''); })()}</select><div class="g-tix row" style="margin-top:8px;gap:8px;flex-wrap:wrap"><select id="fTixComp" style="flex:2;min-width:180px"><option value="">Which competition?</option>${list.filter(x => x.id !== c.id && x.type === 'paid' && !x.auto && ['live', 'scheduled'].includes(x.status)).map(x => `<option value="${x.id}" ${c.prizeTicketsComp === x.id ? 'selected' : ''}>${esc(x.title)}${x.status === 'scheduled' ? ' (coming soon)' : ''}</option>`).join('')}</select><input id="fTixQty" type="number" min="1" max="1000" step="1" placeholder="How many tickets" value="${c.prizeTicketsQty || ''}" style="flex:1;min-width:120px"></div><div class="hint" id="payHint">The amount is taken from each prize line, e.g. <b>£25 Credit</b>. It's paid the moment the reveal or race animation finishes.</div></div>
      <div class="g-cash"><label>Prize value for the winners totaliser (£)</label><input id="fWorth" type="number" min="0" step="1" value="${c.prizeWorth ? Math.round(c.prizeWorth / 100) : ''}" placeholder="worked out from the prize name if blank"></div>
    </div><div class="hint" id="gEx"></div></div>
    ${drawn ? `<div class="full"><label>Winner photo – replaces the prize picture in Recent winners</label><div class="imgdrop"><div class="th" id="wpPrev" style="${img(c.winnerPhoto)}">${c.winnerPhoto ? '' : 'No photo'}</div><div><input type="file" id="fWp" accept="image/jpeg,image/png,image/webp"><div class="hint">A photo of the winner with their prize.</div>${c.winnerPhoto ? '<button type="button" class="btn ghost sm" id="wpRm" style="margin-top:6px">Remove photo</button>' : ''}</div></div></div>` : ''}
    ${drawn ? `<div class="full"><label>Winner's quote (optional)</label><textarea id="fWq" rows="2" maxlength="300" placeholder="e.g. Can't believe it – thank you so much!">${esc(c.winnerQuote || '')}</textarea></div>
      <div class="full"><label>Link to the live draw video (Facebook, YouTube…)</label><input id="fWv" value="${esc(c.videoUrl || '')}" placeholder="https://www.facebook.com/…"><button type="button" class="btn ghost sm" id="wsSave" style="margin-top:6px">Save winner story</button></div>` : ''}
    <div class="full fsec"><h4>📊 Review – tickets, revenue &amp; profit/loss</h4></div>
    <div class="paid"><label>What the main prizes cost us (£)</label><input id="fCostPrize" type="number" min="0" step="0.01" value="${c.prizeCost ? (c.prizeCost / 100).toFixed(2) : ''}" placeholder="blank = use the prize amounts"></div>
    <div><label>Other costs (£)</label><input id="fCostOther" type="number" min="0" step="0.01" value="${c.otherCost ? (c.otherCost / 100).toFixed(2) : ''}" placeholder="postage, ads, fees…"></div>
    <div class="full plbox" id="plBox"></div>
  </div>
  <div class="card lchk" id="lchk"></div>
  <div style="display:flex;gap:8px;justify-content:space-between;margin-top:20px;flex-wrap:wrap"><div>${id !== 'new' && !(c.confirmed + c.pending) ? '<button type="button" class="btn red" id="delC">Delete</button>' : ''}</div><div style="display:flex;gap:8px"><a class="btn ghost" href="#comps">Cancel</a><button class="btn">${id === 'new' ? 'Create competition' : 'Save changes'}</button></div></div>
  <div class="err" id="cerr"></div></form>`;
  const syncType = () => { const f = $('#fType').value === 'free'; const u = f && $('#fUnl').checked; $('#iwWarn').classList.toggle('hidden', !u); $$('.paid').forEach(e => e.classList.toggle('hidden', f)); $$('.free').forEach(e => e.classList.toggle('hidden', !f)); $$('.lim').forEach(e => e.classList.toggle('hidden', u)); };
  let appTouched = id !== 'new'; $('#fApp').addEventListener('change', () => { appTouched = true; });
  $('#fType').onchange = () => { syncType(); if (!appTouched) $('#fApp').checked = $('#fType').value === 'free'; }; $('#fUnl').onchange = syncType; syncType();
  const applyDraw = sel => { const [k, v] = sel.value.split(':'); $('#fGame').value = k === 'game' ? v : 'standard'; if (k === 'std') $('#fDM').value = v; syncGame(); };
  const dmMode = () => $('input[name=fDm]:checked').value;
  const showMode = () => { const m = dmMode(); $('#dpLive').classList.toggle('hidden', m !== 'live'); $('#dpGame').classList.toggle('hidden', m !== 'game'); $('#autoOpts').classList.toggle('hidden', m !== 'auto'); $$('.dm').forEach(d => d.classList.toggle('on', d.contains($('input[name=fDm]:checked')))); if (m === 'game') applyDraw($('#fDrawGame')); else if (m === 'live') applyDraw($('#fDrawLive')); else { $('#fGame').value = 'standard'; syncGame(); } };
  $('#fDrawLive').onchange = () => applyDraw($('#fDrawLive')); $('#fDrawGame').onchange = () => applyDraw($('#fDrawGame'));
  const syncGame = () => { const g = $('#fGame').value; { const gm = g === 'banker' || g === 'hilo', fp = $('#fPay'); fp.querySelector('[value=none]').disabled = gm; if (gm && fp.value === 'none') fp.value = 'cash';
      fp.querySelector('[value=tickets]').disabled = gm; if (gm && fp.value === 'tickets') fp.value = 'cash'; $$('.g-tix').forEach(e => e.classList.toggle('hidden', fp.value !== 'tickets'));
      $('#payHint').innerHTML = gm ? 'Whatever they win in the game is paid in as soon as their game ends.' : fp.value === 'tickets' ? 'Each winner gets this many free tickets in the competition you choose – entered automatically, in their name, the moment the race or reveal finishes. Write the prize line as e.g. <b>10 tickets – £500 Cash</b>.' : fp.value === 'none' ? 'Use this for physical prizes, or pay cash/credit by hand from the customer’s page.' : `The amount is taken from each prize line, e.g. <b>£25 ${fp.value === 'credit' ? 'Credit' : 'Cash'}</b> – paid the moment the reveal or race animation finishes.`; } $$('.g-banker').forEach(e => e.classList.toggle('hidden', g !== 'banker')); $$('.g-cash').forEach(e => e.classList.toggle('hidden', g === 'banker')); $$('.g-race').forEach(e => e.classList.toggle('hidden', g !== 'duck' && g !== 'race')); $$('.g-std').forEach(e => e.classList.toggle('hidden', g !== 'standard')); $$('.g-hilo').forEach(e => e.classList.toggle('hidden', g !== 'hilo')); if (g === 'hilo') $$('.g-cash').forEach(e => e.classList.add('hidden'));
    const hm = +$('#fHM').value || 100; $('#hlEx').textContent = `Ladder: ${[0.02, 0.04, 0.07, 0.1, 0.15, 0.22, 0.32, 0.45, 0.65, 1].map(f => '£' + (Math.round(hm * f * 2) / 2)).join(' · ')} (safe at rungs 1, 4, 7)`;
    const rc = +$('#fRaces').value || 1;
    const tk = +$('#fTotal').value || 0, pr = parseFloat($('#fPrice').value || 0), mx = +$('#fBM').value || 0, pl = +$('#fBP').value || 1;
    $('#gEx').innerHTML = g === 'banker' ? `${tk || 100} tickets × £${(pr || 1).toFixed(2)} = <b>£${((tk || 100) * (pr || 1)).toFixed(2)}</b> in · ${pl} player${pl > 1 ? 's' : ''}, 22 boxes up to £${mx || 50} – <b>max £${pl * (mx || 50)}</b> out, typically around <b>£${Math.round(pl * (mx || 50) * 0.33)}</b>.` : (g === 'duck' || g === 'race') ? `${rc} race${rc > 1 ? 's' : ''} · ${Math.ceil((tk || 25 * rc) / rc)} ${g === 'duck' ? 'ducks' : 'cars'} per race (max 25)${tk > 25 * rc ? ` – <b style="color:var(--red2)">too many tickets: max ${25 * rc}</b>` : ''}. Tickets 1–${Math.ceil((tk || 25) / rc)} are race 1${rc > 1 ? ', the next lot race 2, and so on' : ''}.` : ''; };
  ['fGame', 'fBP', 'fBM', 'fTotal', 'fPrice', 'fRaces', 'fHM'].forEach(k => $('#' + k).addEventListener('input', syncGame)); $('#fPay').addEventListener('change', syncGame); syncGame();
  const wp = $('#fWp'); if (wp) wp.onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const dataUrl = await shrink(f); const r = await api('/api/admin/upload', { dataUrl }); await api(`/api/admin/comps/${id}/winner-photo`, { photo: r.url }); $('#wpPrev').style.backgroundImage = `url('${r.url}')`; $('#wpPrev').textContent = ''; toast('Winner photo saved'); } catch (er) { $('#cerr').textContent = er.message; } };
  const wss = $('#wsSave'); if (wss) wss.onclick = async () => { try { await api(`/api/admin/comps/${id}/winner-photo`, { quote: $('#fWq').value, video: $('#fWv').value }); toast('Winner story saved'); } catch (er) { $('#cerr').textContent = er.message; } };
  const wpr = $('#wpRm'); if (wpr) wpr.onclick = async () => { await api(`/api/admin/comps/${id}/winner-photo`, { photo: '' }); toast('Photo removed'); vCompEdit(id); };
  const ordinal = n => n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');
  const drawPrizes = () => {
    $('#prizes').innerHTML = prizes.map((p, i) => `<div class="prow"><span class="ord">${prizes.length === 1 ? 'Prize' : i === prizes.length - 1 ? 'Drawn last' : 'Drawn ' + ordinal(i + 1)}</span><input data-pi="${i}" value="${esc(p)}" placeholder="${i === prizes.length - 1 ? 'e.g. £1,000 (top prize)' : 'e.g. £100'}" ${i < drawn ? 'disabled' : ''}>
      <button type="button" class="btn ghost sm" data-pu="${i}" ${i <= drawn ? 'disabled' : ''}>↑</button><button type="button" class="btn ghost sm" data-pd="${i}" ${i < drawn || i === prizes.length - 1 ? 'disabled' : ''}>↓</button><button type="button" class="btn ghost sm" data-px="${i}" ${i < drawn || prizes.length === 1 ? 'disabled' : ''}>✕</button></div>`).join('');
  };
  drawPrizes();
  const syncN = () => { $('#fWinN').value = prizes.length; };
  const setN = n => { n = Math.max(Math.max(1, drawn), Math.min(50, n | 0)); const fill = $('#fWinSame').value.trim() || prizes[prizes.length - 1] || '';
    while (prizes.length < n) prizes.splice(prizes.length - 1 < drawn ? prizes.length : prizes.length - 1, 0, fill);
    while (prizes.length > n) prizes.splice(Math.max(drawn, prizes.length - 2), 1); if (fill) prizes.forEach((p, i) => { if (!p.trim() && i >= drawn) prizes[i] = fill; }); drawPrizes(); };
  $('#fWinN').onchange = e => setN(+e.target.value); $('#wnPlus').onclick = () => setN(prizes.length + 1); $('#wnMinus').onclick = () => setN(prizes.length - 1);
  new MutationObserver(syncN).observe($('#prizes'), { childList: true }); syncN();
  $('#prizes').oninput = e => { if (e.target.dataset.pi) prizes[+e.target.dataset.pi] = e.target.value; };
  $('#prizes').onclick = e => { const b = e.target.closest('button'); if (!b) return; const i = +(b.dataset.pu ?? b.dataset.pd ?? b.dataset.px);
    if (b.dataset.pu) [prizes[i - 1], prizes[i]] = [prizes[i], prizes[i - 1]]; if (b.dataset.pd) [prizes[i + 1], prizes[i]] = [prizes[i], prizes[i + 1]]; if (b.dataset.px) prizes.splice(i, 1); drawPrizes(); };
  $('#addPrize').onclick = () => { prizes.push(''); drawPrizes(); $$('#prizes input').pop().focus(); };
  const bindIw = () => {
  $$('[data-iwup]').forEach(inp => inp.onchange = async e => { const f = e.target.files[0]; if (!f) return; const ic = $(`[data-iwi="${inp.dataset.iwup}"]`);
    try { const dataUrl = await shrink(f, 800); const r = await api('/api/admin/upload', { dataUrl }); ic.dataset.img = r.url; ic.value = ''; ic.style.backgroundImage = `url('${r.url}')`; toast('Prize photo uploaded'); } catch (er) { toast(er.message); } });
  $$('[data-iwi]').forEach(ic => ic.addEventListener('input', () => { ic.dataset.img = ''; ic.style.backgroundImage = ''; }));
  };
  bindIw();
  // instant-win rows: read them back, redraw, add one, or bulk add from a pasted list
  const readIw = () => $$('[data-iwp]').map(el => { const i = el.dataset.iwp, ic = $(`[data-iwi="${i}"]`), k = $(`[data-iwk="${i}"]`).value, pn = q => Math.round((parseFloat($(q).value) || 0) * 100);
    return { icon: ic.dataset.img || ic.value.trim(), credit: k === 'credit', choose: k === 'choice' ? { compId: $(`[data-iwt="${i}"]`).value, qty: +$(`[data-iwq="${i}"]`).value || 0 } : null, alt: k === 'alt' ? pn(`[data-iwa="${i}"]`) : 0, prize: el.value.trim(), cash: k === 'alt' ? 0 : pn(`[data-iwc="${i}"]`), value: pn(`[data-iwv="${i}"]`), count: +$(`[data-iwn="${i}"]`).value || 0 }; });
  const drawIw = rows => { $('.iw-rows').innerHTML = rows.concat([{}]).map((x, i) => iwRow(x, i, list, c)).join(''); bindIw(); try { renderPL(); } catch { } };
  $('#iwAddRow').onclick = () => drawIw(readIw().filter(x => x.prize || x.count));
  $('#iwPct').onclick = () => { const v = prompt('Cash alternative as a % of each prize’s value (e.g. 80 = winner can take £80 cash instead of a £100 voucher):', '80'); if (v === null) return; const pct = Math.max(0, Math.min(100, parseFloat(v) || 0)) / 100;
    const rows = readIw().filter(x => x.prize || x.count); let n = 0; rows.forEach(x => { if (x.value > 0 && !x.cash && !x.credit && !x.choose) { x.alt = Math.round(x.value * pct); n++; } }); drawIw(rows);
    toast(n ? `Cash alternatives set to ${Math.round(pct * 100)}% on ${n} prize${n > 1 ? 's' : ''} – press Save to keep them` : 'No voucher/item prizes with a Value £ to update'); };
  $('#iwBulk').onclick = () => {
    openDlg(`<h3>📋 Bulk add instant wins</h3><p class="muted" style="margin-top:-4px">Paste your list – one prize per line: <b>prize, value, how many</b>. You can paste straight from a spreadsheet (columns: prize · value · how many).</p>
      <textarea id="bkTxt" rows="9" style="width:100%;font-family:inherit" placeholder="£100 B Clean Voucher, 100, 2\n£50 Argos Voucher, 50, 3\nAirPods Pro, 229, 1\n£10 Cash, 10, 5\n50p Credit, 0.50, 40"></textarea>
      <div class="row" style="gap:10px;align-items:center;margin:8px 0"><label>Cash alternative <input id="bkPct" type="number" min="0" max="100" value="80" style="max-width:70px"> % of value</label></div>
      <div class="hint">Vouchers and items get a cash alternative at that % of their value (winner chooses). Lines like “£10 Cash” are paid in as cash, and “50p Credit” as site credit.</div>
      <div id="bkPrev" style="margin:10px 0;max-height:240px;overflow:auto"></div>
      <div class="row" style="gap:8px;justify-content:flex-end"><button class="btn ghost" id="bkNo" type="button">Cancel</button><button class="btn" id="bkGo" type="button" disabled>Add prizes</button></div>`);
    const money = t => { const q = /([\d,]*\.?\d+)\s*(p\b)?/i.exec(String(t || '').replace(/£/g, '')); if (!q) return 0; const v = parseFloat(q[1].replace(/,/g, '')) || 0; return Math.round(q[2] ? v : v * 100); };
    const parse = () => { const pct = Math.max(0, Math.min(100, +($('#bkPct').value || 80))) / 100;
      return $('#bkTxt').value.split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => {
        let prize, val = '', n = '', m;
        if (l.includes('\t')) [prize, val = '', n = ''] = l.split('\t').map(x => x.trim());
        else if ((m = /^(\d+)\s*[x×]\s+(.+)$/i.exec(l))) { n = m[1]; prize = m[2]; }
        else if ((m = /^(.*?)\s*[,|;]\s*(£?\s*[\d,]*\.?\d+p?)\s*(?:[,|;]\s*[x×]?\s*(\d+))?\s*$/i.exec(l))) { prize = m[1]; val = m[2]; n = m[3] || ''; }
        else prize = l;
        prize = String(prize || '').replace(/^["']|["']$/g, '').trim(); if (!prize) return null;
        const value = money(val) || money((/£\s?[\d,.]+|\d+p\b/i.exec(prize) || [''])[0]), count = Math.max(1, parseInt(n, 10) || 1);
        if (/\bcash\b/i.test(prize) && !/voucher|gift|card/i.test(prize)) return { prize, cash: value, credit: false, alt: 0, value: 0, count, icon: '💷' };
        if (/\bcredit\b/i.test(prize)) return { prize, cash: value, credit: true, alt: 0, value: 0, count, icon: '🎟️' };
        return { prize, cash: 0, credit: false, alt: Math.round(value * pct), value, count, icon: '🎁' };
      }).filter(Boolean); };
    const g = v => '£' + (v / 100).toFixed(2).replace(/\.00$/, '');
    const prev = () => { const L = parse(); $('#bkGo').disabled = !L.length; $('#bkGo').textContent = L.length ? `Add ${L.length} prize${L.length > 1 ? 's' : ''} (${L.reduce((a, x) => a + x.count, 0)} winning tickets)` : 'Add prizes';
      $('#bkPrev').innerHTML = L.length ? `<table class="t"><tr><th>Prize</th><th>How many</th><th>Paid as</th></tr>${L.map(x => `<tr><td>${esc(x.prize)}</td><td>${x.count}</td><td>${x.alt || x.value ? (x.value ? `worth ${g(x.value)} · ` : '') + (x.alt ? `or ${g(x.alt)} cash` : 'prize only') : x.credit ? `${g(x.cash)} credit` : x.cash ? `${g(x.cash)} cash` : '<span style="color:var(--orange)">no value found</span>'}</td></tr>`).join('')}</table>` : ''; };
    $('#bkTxt').oninput = prev; $('#bkPct').oninput = prev; $('#bkNo').onclick = closeDlg;
    $('#bkGo').onclick = () => { const add = parse(), cur = readIw().filter(x => x.prize || x.count); if (cur.length + add.length > 100) return toast('That’s more than 100 prize rows – split the list up.'); drawIw(cur.concat(add)); closeDlg(); toast(`Added ${add.length} prize${add.length > 1 ? 's' : ''}`); };
  };
  // description writer: builds the competition text from the form
  $('#descGen').onclick = () => {
    const v = k => ($('#' + k) ? $('#' + k).value : ''), free = v('fType') === 'free', short = v('descTone') === 'short', title = v('fTitle').trim() || 'this prize';
    const price = parseFloat(v('fPrice')) || 0, tk = $('#fUnl') && $('#fUnl').checked ? 0 : +v('fTotal') || 0, max = +v('fMax') || 0, gp = n => '£' + (n % 1 ? n.toFixed(2) : n.toLocaleString('en-GB'));
    const pr = prizes.map(x => x.trim()).filter(Boolean), uniq = [...new Set(pr)], mode = $('input[name=fDm]:checked').value;
    const gameName = $('#fDrawGame') ? $('#fDrawGame').selectedOptions[0].textContent.replace(/ [–-] .*$/, '').trim() : '', liveName = $('#fDrawLive') ? $('#fDrawLive').selectedOptions[0].textContent.replace(/^\S+\s/, '').trim() : '';
    const iw = !$('#fIwOn').checked ? [] : $$('[data-iwp]').map(el => ({ p: el.value.trim(), n: +$(`[data-iwn="${el.dataset.iwp}"]`).value || 0, cash: parseFloat($(`[data-iwc="${el.dataset.iwp}"]`).value) || 0, cr: $(`[data-iwk="${el.dataset.iwp}"]`).value === 'credit' })).filter(x => x.p && x.n);
    const iwTotal = iw.reduce((a, x) => a + x.n, 0), bund = $$('[data-bb]').map(e => ({ b: +e.value, f: +$(`[data-bf="${e.dataset.bb}"]`).value })).filter(x => x.b && x.f), cn = v('fCharName').trim(), ca = parseFloat(v('fCharAmt')) || 0, end = v('fEnd');
    const L = [];
    L.push(pr.length > 1 ? `🏆 ${pr.length} winners – up to ${uniq.length > 1 ? uniq.slice(-1)[0] : uniq[0]} up for grabs in ${title}!` : `🏆 Win ${pr[0] || title}!`);
    L.push(free ? '🎟️ It’s completely FREE to enter – no purchase needed.' : `🎟️ Tickets are just ${gp(price)} each${tk ? ` and there are only ${tk.toLocaleString('en-GB')} available` : ''}${max ? ` (max ${max} per person)` : ''}.`);
    if (free && max) L.push(`Limit of ${max} ${max === 1 ? 'entry' : 'entries'} per person.`);
    if (pr.length > 1 && !short) L.push('Prizes:\n' + pr.map((x, i) => `• ${x}`).join('\n'));
    if (iwTotal) L.push(`⚡ Instant wins! ${iwTotal.toLocaleString('en-GB')} winning tickets are hidden in the draw${short ? '' : ' – ' + iw.map(x => `${x.n} × ${x.p}`).join(', ')}. ${iw.some(x => x.cash) ? 'Cash and credit wins are paid in automatically the moment you win.' : ''}`.trim());
    if (bund.length && !short) L.push('🎁 Offers: ' + bund.map(x => `buy ${x.b} get ${x.f} free`).join(', ') + '.');
    if (mode === 'auto') L.push('🤖 The winner is drawn automatically as soon as the competition ' + (end ? 'sells out or ends' : 'sells out') + ' – and you can watch the reveal from the Winners page.');
    else if (mode === 'game') L.push(`🎮 The winner is decided live on our stream in ${gameName || 'a live game'}.`);
    else L.push(`📺 Drawn live on our stream${liveName ? ' with the ' + liveName.toLowerCase() : ''}. Every winner is picked by a provably random draw.`);
    if (ca && cn) L.push(`❤️ ${gp(ca)} will be donated to ${cn} when it sells out.`);
    if (end && !short) L.push('⏰ Closes ' + new Date(end).toLocaleString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) + (tk ? ' or when sold out – whichever comes first' : '') + '.');
    if (v('fElig') === 'kent' && !short) L.push('📍 Open to Kent residents only.');
    L.push('Good luck! 🍀');
    const txt = L.join('\n\n'); if ($('#fDesc').value.trim() && !confirm('Replace the current description?')) return;
    $('#fDesc').value = txt; toast('Description written – edit it however you like');
  };
  // review: live tickets / revenue / profit & loss
  const renderPL = () => {
    const free = $('#fType').value === 'free', price = free ? 0 : Math.round((parseFloat($('#fPrice').value) || 0) * 100), tk = $('#fUnl') && $('#fUnl').checked ? 0 : +$('#fTotal').value || 0, m = v => (v < 0 ? '-' : '') + '£' + (Math.abs(v) / 100).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const rev = tk * price, pn = t => { const q = /£\s?([\d,]+(?:\.\d+)?)\s*(k)?/i.exec(t || ''); return q ? Math.round(parseFloat(q[1].replace(/,/g, '')) * (q[2] ? 1000 : 1) * 100) : 0; };
    const typed = parseFloat($('#fCostPrize').value), est = prizes.reduce((a, t) => a + (/ticket/i.test(t) ? 0 : pn(t)), 0), prizeCost = isNaN(typed) ? est : Math.round(typed * 100);
    const iwOn = $('#fIwOn').checked, iw = !iwOn ? 0 : $$('[data-iwp]').reduce((a, el) => { const i = el.dataset.iwp, n = +$(`[data-iwn="${i}"]`).value || 0; if (!el.value.trim() || !n) return a; const cash = Math.round((parseFloat($(`[data-iwc="${i}"]`).value) || 0) * 100), val = Math.round((parseFloat($(`[data-iwv="${i}"]`).value) || 0) * 100); return a + n * (cash || val); }, 0);
    const iwN = !iwOn ? 0 : $$('[data-iwp]').reduce((a, el) => a + (el.value.trim() ? +$(`[data-iwn="${el.dataset.iwp}"]`).value || 0 : 0), 0);
    const ch = Math.round((parseFloat($('#fCharAmt').value) || 0) * 100), oth = Math.round((parseFloat($('#fCostOther').value) || 0) * 100), cost = prizeCost + iw + ch + oth, profit = rev - cost;
    const row = (l, v, cls, sub) => `<tr class="${cls || ''}"><td>${l}${sub ? `<small>${sub}</small>` : ''}</td><td>${v}</td></tr>`, sold = c.confirmed || 0;
    $('#plBox').innerHTML = `<table>
      ${row('Tickets', tk ? tk.toLocaleString('en-GB') : free ? 'Unlimited / free' : 'unlimited')}
      ${row('Ticket price', free ? 'Free' : m(price))}
      ${row('Revenue when sold out', m(rev), 'pl-top', (c.bundles && c.bundles.length) || ($$('[data-bb]').some(e => +e.value)) ? 'before bundle offers &amp; promo codes, which lower this' : '')}
      ${row('Main prizes', '-' + m(prizeCost), '', isNaN(typed) ? 'estimated from the prize amounts – enter the real cost above for physical prizes' : '')}
      ${row('Instant wins' + (iwN ? ` (${iwN} prizes)` : ''), '-' + m(iw))}
      ${row('Charity donation', '-' + m(ch))}
      ${row('Other costs', '-' + m(oth))}
      ${row('Total costs', '-' + m(cost), 'pl-top')}
      ${row(profit >= 0 ? '✅ Profit when sold out' : '🔻 Loss when sold out', m(profit), 'pl-total ' + (profit >= 0 ? 'pl-up' : 'pl-down'), rev ? 'margin ' + Math.round(profit / rev * 100) + '%' + (price ? ` · break-even at ${Math.min(tk || Infinity, Math.ceil(cost / price)).toLocaleString('en-GB')} tickets` : '') : '')}
      ${id !== 'new' && price ? row('Sold so far', `${sold.toLocaleString('en-GB')} tickets · ${m(sold * price)}`, 'pl-so') : ''}
    </table><div class="hint">Payment-processor fees aren't included. Add them under Other costs if you want them counted.</div>`;
  };
  $('#cf').addEventListener('input', renderPL); $('#cf').addEventListener('change', renderPL); $('#prizes').addEventListener('click', () => setTimeout(renderPL, 0)); renderPL();
  // collapsible form sections: tap a heading to open / close it
  { const grid = $('#cf .formgrid'), secs = []; let cur = null;
    [...grid.children].forEach(el => { if (el.classList.contains('fsec')) { cur = { head: el, items: [] }; secs.push(cur); } else if (el.classList.contains('gamebox')) { cur = null; secs.push({ head: el.querySelector('h4'), items: [el.querySelector('.formgrid')], box: el }); } else if (cur) cur.items.push(el); });
    const setOpen = (S, on) => { S.items.forEach(e => e.classList.toggle('fcol', !on)); S.head.classList.toggle('fopen', on); (S.box || S.head).classList.toggle('fhead', true); };
    secs.forEach((S, i) => { S.head.classList.add('ftap'); S.head.onclick = () => setOpen(S, !S.head.classList.contains('fopen')); setOpen(S, i === 0); });
    const all = on => secs.forEach(S => setOpen(S, on));
    const bar = document.createElement('div'); bar.className = 'full fbar'; bar.innerHTML = '<button type="button" class="btn sm ghost" id="fOpenAll">⇕ Open all sections</button>';
    const first = secs[0] && (secs[0].head.closest('.gamebox') || secs[0].head); if (first) grid.insertBefore(bar, first);
    let allOpen = false; $('#fOpenAll').onclick = () => { allOpen = !allOpen; all(allOpen); $('#fOpenAll').textContent = allOpen ? '⇕ Close all sections' : '⇕ Open all sections'; };
    $('#cf').addEventListener('invalid', () => { if (!allOpen) { allOpen = true; all(true); $('#fOpenAll').textContent = '⇕ Close all sections'; } }, true); }
  $('#piBtn').onclick = prizeImageDlg;
  $('#fIwOn').onchange = () => $('#iwBody').classList.toggle('hidden', !$('#fIwOn').checked);
  $('#fImg').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { const dataUrl = await shrink(f); const r = await api('/api/admin/upload', { dataUrl }); $('#fImgUrl').value = r.url; $('#imgPrev').style.backgroundImage = `url('${r.url}')`; $('#imgPrev').textContent = ''; }
    catch (er) { $('#cerr').textContent = er.message; }
  };
  { const gp = () => { const n = parseFloat($('#fPrice').value || '0'), g = parseFloat($('#fGoldP').value || '0'); $('#goldPct').textContent = n > 0 && g > 0 ? (g > n ? `${Math.round((g / n - 1) * 100)}% more than a normal ticket` : 'Must be more than the normal ticket price') : ''; };
    $('#fGold').onchange = () => { $('#goldRow').style.display = $('#fGold').checked ? '' : 'none'; }; $('#fGoldP').oninput = gp; $('#fPrice').addEventListener('input', gp); gp(); }
  $('#cf').onsubmit = async e => {
    e.preventDefault(); $('#cerr').textContent = '';
    try {
      const body = { id: id === 'new' ? undefined : id, title: $('#fTitle').value, category: $('#fCat').value, type: $('#fType').value, price: Math.round(parseFloat($('#fPrice').value || '0') * 100),
        cashAlt: $('#fCash').value, totalTickets: +$('#fTotal').value, maxPerPerson: +$('#fMax').value, refundCount: +$('#fRef').value, refundPay: $('#fRefPay').value, endsAt: $('#fEnd').value ? new Date($('#fEnd').value).toISOString() : null, autoDraw: dmMode() === 'auto', autoDrawMin: +$('#fAutoMin').value, autoDrawStyles: $$('.fAS').filter(x => x.checked).map(x => x.value),
        status: $('#fStatus').value, goLiveAt: $('#fGoLive') && $('#fGoLive').value ? new Date($('#fGoLive').value).toISOString() : '', launchPush: $('#fLaunchPush') ? $('#fLaunchPush').checked : false, featured: $('#fFeat').checked, charityName: $('#fCharName').value, ticketMode: $('#fMode').value, eligibility: $('#fElig').value, unlimited: $('#fType').value === 'free' && $('#fUnl').checked, charityAmount: Math.round(parseFloat($('#fCharAmt').value || '0') * 100), image: $('#fImgUrl').value, description: $('#fDesc').value,
        iwGame: $('#fIwOn').checked && $('#fIwGame') ? $('#fIwGame').value : 'none', iwTheme: $('#fIwTheme') ? $('#fIwTheme').value : 'auto', iwClaw: $('#fIwClaw') ? $('#fIwClaw').value : 'mix',
        instant: !$('#fIwOn').checked ? [] : $$('[data-iwp]').map(el => { const i = el.dataset.iwp, ic = $(`[data-iwi="${i}"]`); return { icon: ic.dataset.img || ic.value.trim(), credit: $(`[data-iwk="${i}"]`).value === 'credit', choose: $(`[data-iwk="${i}"]`).value === 'choice' ? { compId: $(`[data-iwt="${i}"]`).value, qty: +$(`[data-iwq="${i}"]`).value || 0 } : null, alt: $(`[data-iwk="${i}"]`).value === 'alt' ? Math.round((parseFloat($(`[data-iwa="${i}"]`).value) || 0) * 100) : 0, prize: el.value.trim(), cash: $(`[data-iwk="${i}"]`).value === 'alt' ? 0 : Math.round((parseFloat($(`[data-iwc="${i}"]`).value) || 0) * 100), value: Math.round((parseFloat($(`[data-iwv="${i}"]`).value) || 0) * 100), count: +$(`[data-iwn="${i}"]`).value || 0 }; }).filter(x => x.prize && x.count),
        goldenOn: $('#fType').value === 'paid' && $('#fGold').checked, goldenPrice: Math.round(parseFloat($('#fGoldP').value || '0') * 100), goldenPrize: $('#fGoldPrize').value,
        bundles: [0, 1, 2].map(i => ({ buy: +$(`[data-bb="${i}"]`).value, free: +$(`[data-bf="${i}"]`).value })).filter(x => x.buy && x.free),
        gameMode: $('#fGame').value, appOnly: $('#fApp').checked, hideTotal: !$('#fShowTot').checked, hideLeft: !$('#fShowLeft').checked, membersOnly: $('#fMem').checked, bankerPlayers: +$('#fBP').value, bankerMax: Math.round((parseFloat($('#fBM').value) || 0) * 100), prizePay: $('#fPay').value, prizeTicketsComp: $('#fTixComp').value, prizeTicketsQty: +$('#fTixQty').value || 0, races: +$('#fRaces').value, raceLaps: +$('#fLaps').value, drawMethod: $('#fDM').value, hiloPlayers: +$('#fHP').value, hiloMax: Math.round((parseFloat($('#fHM').value) || 0) * 100), prizeWorth: Math.round((parseFloat($('#fWorth').value) || 0) * 100), prizeCost: Math.round((parseFloat($('#fCostPrize').value) || 0) * 100), otherCost: Math.round((parseFloat($('#fCostOther').value) || 0) * 100), prizes: prizes.map(x => x.trim()).filter(Boolean).join('\n') };
      if (body.prizes.split('\n').length === 1 && body.prizes === body.title) body.prizes = '';
      await api('/api/admin/comps', body); toast(id === 'new' ? 'Competition created' : 'Saved'); location.hash = 'comps';
    } catch (er) { $('#cerr').textContent = er.message; }
  };
  const del = $('#delC'); if (del) del.onclick = () => confirmDlg('Delete competition?', 'This can\'t be undone.', 'Delete', async () => { await api('/api/admin/comps/' + id, null, 'DELETE'); location.hash = 'comps'; }, true);
  // ✅ launch checklist – updates as the form is filled in
  const lchk = () => { const v = k => ($('#' + k) ? $('#' + k).value.trim() : ''), on = k => $('#' + k) && $('#' + k).checked, free = v('fType') === 'free', st = v('fStatus'), end = v('fEnd'), iw = on('fIwOn'), price = parseFloat(v('fPrice')) || 0, tot = +v('fTotal') || 0;
    const rows = $$('[data-iwp]').filter(el => el.value.trim()), iwCount = rows.reduce((a, el) => a + (+($(`[data-iwn="${el.dataset.iwp}"]`) || {}).value || 0), 0);
    const L = [[!!v('fTitle'), 'Competition name', 'Add a clear name, e.g. "£1,000 Cash"'],
      [!!v('fImgUrl'), 'Prize picture', 'Add a picture – comps with a photo sell far better'],
      [v('fDesc').length >= 40, 'Description', 'Write a few lines about the prize (✨ can write it for you)'],
      [free || price > 0, 'Ticket price', 'Set the entry cost'],
      [tot > 0 || on('fUnl'), 'Total tickets', 'Set how many tickets there are'],
      [!end || Date.parse(end) > Date.now() + 3600e3, 'End date', end ? 'The end date is in the past or less than an hour away' : ''],
      [!iw || (rows.length && iwCount <= tot), 'Instant wins', iw ? (!rows.length ? 'Instant wins are on but none are added' : `More instant wins (${iwCount}) than tickets (${tot})`) : ''],
      [!iw || !rows.some(el => !$(`[data-iwi="${el.dataset.iwp}"]`) || !(($(`[data-iwi="${el.dataset.iwp}"]`).dataset.img) || $(`[data-iwi="${el.dataset.iwp}"]`).value.trim())), 'Instant win icons', 'Some instant wins have no icon'],
      [st !== 'hidden', 'Visible', 'Visibility is set to Hidden – customers won’t see it'],
      [st !== 'scheduled' || !!v('fGoLive'), 'Go-live time', 'Coming soon is set but there is no go-live time']];
    const bad = L.filter(x => !x[0] && x[2]); const el = $('#lchk'); if (!el) return;
    el.innerHTML = `<h4>${bad.length ? `🚦 Launch checklist – ${bad.length} thing${bad.length > 1 ? 's' : ''} to check` : '✅ Launch checklist – ready to go'}</h4><div class="lchk-g">${L.filter(x => x[0] || x[2]).map(([ok, t, why]) => `<div class="${ok ? 'ok' : 'no'}">${ok ? '✅' : '⚠️'} <b>${t}</b>${ok ? '' : `<small>${esc(why)}</small>`}</div>`).join('')}</div>`; };
  $('#cf').addEventListener('input', lchk); $('#cf').addEventListener('change', lchk); $('#cf').addEventListener('click', () => setTimeout(lchk, 50)); lchk();
  const fsb = $('#fStatus'); if (fsb) fsb.addEventListener('change', () => $('#schedBox').classList.toggle('hidden', fsb.value !== 'scheduled'));
  $$('[name=fDm]').forEach(r => r.addEventListener('change', showMode));
  { const m = dmMode(); $('#dpLive').classList.toggle('hidden', m !== 'live'); $('#dpGame').classList.toggle('hidden', m !== 'game'); $('#autoOpts').classList.toggle('hidden', m !== 'auto'); }
  if (id !== 'new') compStats(id);
}
function shrink(file, max = 1400) {
  return new Promise((res, rej) => { const im = new Image(); im.onload = () => { const k = Math.min(1, max / Math.max(im.width, im.height)); const cv = document.createElement('canvas'); cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k); (g => { g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); })(cv.getContext('2d')); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); URL.revokeObjectURL(im.src); res(cv.toDataURL('image/jpeg', .86)); }; im.onerror = () => rej(new Error('Could not read that image.')); im.src = URL.createObjectURL(file); });
}

// ================= DRAWS =================
async function vDraws() {
  const list = await api('/api/admin/comps');
  const ready = list.filter(c => ['soldout', 'ended', 'drawing'].includes(c.status)), live = list.filter(c => c.status === 'live' && c.confirmed > 0), done = list.filter(c => c.status === 'drawn');
  const row = (c, label, cls) => `<tr><td><div class="mini"><div class="th" style="${img(c.image)}"></div><div><b>${esc(c.title)}</b><br><small class="muted">${c.confirmed} confirmed tickets · ${(c.prizes.length || 1)} prize${c.prizes.length > 1 ? 's' : ''} · ${c.gameMode && c.gameMode !== 'standard' ? { duck: '🦆 duck race', race: '🏁 Race Around Sheppey', banker: '💼 Elite Banker', hilo: '🃏 Higher or Lower' }[c.gameMode] : c.type === 'free' ? '🎡 wheel' : '🔢 Google number'}</small></div></div></td><td><span class="badge2 b-${c.status}">${c.status}</span></td><td style="text-align:right;white-space:nowrap"><a class="btn ghost sm" href="#app-${c.id}" title="Send a notification">📣 Notify</a> <a class="btn ${cls} sm" href="#draw-${c.id}">${label}</a></td></tr>`;
  $('#main').innerHTML = `<div class="ph"><h1 class="d">Draws</h1><a class="btn gold" href="#live">📺 Live stream mode</a></div>
    <div class="card" style="margin-bottom:14px"><h3>Ready to draw</h3>${ready.length ? `<table class="t dt">${ready.map(c => row(c, '🎡 Open draw studio', '')).join('')}</table>` : '<p class="muted">Nothing is sold out yet. Competitions appear here once every ticket is confirmed (or their end date passes).</p>'}</div>
    <div class="card" style="margin-bottom:14px"><h3>Still selling</h3>${live.length ? `<table class="t dt">${live.map(c => row(c, 'Draw early…', 'ghost')).join('')}</table>` : '<p class="muted">—</p>'}</div>
    <div class="card"><h3>Completed</h3>${done.length ? `<table class="t dt">${done.map(c => `<tr><td><b>${esc(c.title)}</b></td><td>${c.winners.map(w => `${esc(w.prize)}: #${w.ticket} ${esc(w.name)}${w.ticketsGiven ? ` <small class="muted">🎫 ${w.ticketsGiven.qty} tickets in ${esc(w.ticketsGiven.title)} (${esc(w.ticketsGiven.ref)})</small>` : ''}${w.ticketsProblem ? ` <small style="color:#ff4d6d;font-weight:700">⚠️ ${esc(w.ticketsProblem)}</small>` : ''}`).join('<br>')}</td><td style="text-align:right"><a class="btn ghost sm" href="#draw-${c.id}">Open</a></td></tr>`).join('')}</table>` : '<p class="muted">—</p>'}</div>`;
}
let liveBig = false;
let drawMethod = null, activeReel = null, stageBeat = null, liveClock = null, liveSideT = null, liveCam = (() => { try { return localStorage.getItem('ser_livecam') !== '0'; } catch { return true; } })();
// ================= LIVE STREAM MODE (one screen: queue on the left, draws on the right, room for your camera) =================
const today0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
function liveShell(title) {
  document.body.classList.add('live-mode');
  const host = $('#main'), keep = document.createElement('div'); keep.className = 'lv-keep'; while (host.firstChild) keep.appendChild(host.firstChild);
  host.innerHTML = `<div class="lv" id="lv"><div class="neon-bg" aria-hidden="true"><i class="nb-glow b"></i><i class="nb-glow r"></i><i class="nb-beam a"></i><i class="nb-beam b2"></i><i class="nb-beam c"></i><div class="nb-grid"></div><div class="nb-dots"><i style="--x:0%;--d:8s;--l:-0s;--c:#3f78ff"></i><i style="--x:37%;--d:15s;--l:-3s;--c:#ff1f3d"></i><i style="--x:74%;--d:12s;--l:-6s;--c:#3f78ff"></i><i style="--x:11%;--d:9s;--l:-9s;--c:#ff1f3d"></i><i style="--x:48%;--d:16s;--l:-1s;--c:#3f78ff"></i><i style="--x:85%;--d:13s;--l:-4s;--c:#ff1f3d"></i><i style="--x:22%;--d:10s;--l:-7s;--c:#3f78ff"></i><i style="--x:59%;--d:17s;--l:-10s;--c:#ff1f3d"></i><i style="--x:96%;--d:14s;--l:-2s;--c:#3f78ff"></i><i style="--x:33%;--d:11s;--l:-5s;--c:#ff1f3d"></i><i style="--x:70%;--d:8s;--l:-8s;--c:#3f78ff"></i><i style="--x:7%;--d:15s;--l:-0s;--c:#ff1f3d"></i><i style="--x:44%;--d:12s;--l:-3s;--c:#3f78ff"></i><i style="--x:81%;--d:9s;--l:-6s;--c:#ff1f3d"></i><i style="--x:18%;--d:16s;--l:-9s;--c:#3f78ff"></i><i style="--x:55%;--d:13s;--l:-1s;--c:#ff1f3d"></i><i style="--x:92%;--d:10s;--l:-4s;--c:#3f78ff"></i><i style="--x:29%;--d:17s;--l:-7s;--c:#ff1f3d"></i></div></div><header class="lv-head"><img src="logo-sm.jpg" alt=""><div class="lv-brand"><b>SHEPPEY <i>ELITE</i> RAFFLES</b><span>${esc(title)}</span></div>
    <button class="lv-live off" id="lvLiveBtn" title="Go live / notify people"><span class="rec"></span><em>OFF AIR</em></button><button class="lv-gob" id="lvGoT">📣 Go live &amp; notify</button><div class="lv-clock" id="lvClock"></div>
    <div class="lv-ctl"><button class="lv-b" id="lvCam" title="Show/hide the camera space">📷</button><button class="lv-b" id="lvFs" title="Full screen">⛶</button><button class="lv-b" id="lvChatT" title="Show/hide live chat">💬</button><a class="lv-b" href="#draws" title="Leave live mode">✕</a></div></header>
    <aside class="lv-side" id="lvSide"><div class="lv-load">Loading draws…</div></aside>
    <section class="lv-stage ${liveCam ? 'cam' : ''}" id="lvStage"><div class="lv-bigbar"><button class="lv-bigbtn" id="lvBig">⛶ Full screen</button><button class="lv-finbtn" id="lvFin">✓ Finish game</button></div><div class="lv-fit" id="lvFit"></div><div class="lv-camslot"><span>📷 YOUR CAMERA</span></div></section>
    <aside class="lv-chat" id="lvChat"><div class="lv-sh">💬 LIVE CHAT <b id="lvChatN">0</b><button class="lv-reset" id="lvReset" title="Clear the live chat">↺ Reset</button></div><div class="lv-pin hidden" id="lvPin"></div><div class="lv-msgs" id="lvMsgs"><div class="lv-load">Waiting for messages…</div></div>
      <form class="lv-say lv-pinf" id="lvPinF"><input id="lvPinIn" maxlength="300" placeholder="📌 Pin your own message…" autocomplete="off"><button class="lv-send" title="Pin it">📌</button></form><form class="lv-say" id="lvSay"><input id="lvSayIn" maxlength="300" placeholder="Reply as host…" autocomplete="off"><button class="lv-send" title="Send">➤</button></form></aside>
    <footer class="lv-foot"><span>Enter at <b>${esc((SITE_URL || location.origin).replace(/^https?:\/\//, '').replace(/\/$/, ''))}</b></span><span>Every prize drawn live · secure random draw · supporting our local community</span></footer></div>`;
  host.appendChild(keep);
  $('#lv').insertAdjacentHTML('beforeend', `<div class="lv-go hidden" id="lvGo"><div class="lv-gocard"><button class="lv-gox" id="lvGoX" aria-label="Close">✕</button>
    <h2 class="d">📣 Go live &amp; notify</h2><div class="lv-gost" id="lvGoSt">Checking…</div>
    <label>Which draw are you starting with?</label><select id="lvGoComp"><option value="">Live draws (no specific one)</option></select>
    <div class="lv-gorow"><button class="btn red lg" id="lvGoOn">🔴 GO LIVE NOW</button><button class="btn ghost lg" id="lvGoOff">⏹ End live</button></div>
    <label class="lv-gochk"><input type="checkbox" id="lvGoPush" checked> Send a “We’re live!” notification to everyone’s phone when I go live</label>
    <hr><h3>⏰ Announce a live time</h3><p class="muted">Tell people in advance. They get a notification now and an automatic reminder when you start.</p>
    <div class="lv-gogrid"><div><label>Live at</label><input id="lvGoAt" type="datetime-local"></div><div><label>Send to</label><select id="lvGoWho"><option value="all">Everyone with notifications on</option><option value="entrants">Only entrants of the draw above</option></select></div></div>
    <label>Link people tap to watch (e.g. your Facebook Live link)</label><input id="lvGoLink" type="url" placeholder="https://www.facebook.com/…  (leave blank to open the Live chat)"><label>Title</label><input id="lvGoT1" maxlength="60" value="🔴 We're LIVE!"><label>Message</label><input id="lvGoB1" maxlength="160" value="Our live draw is starting – tap to watch and join the chat!">
    <label class="lv-gochk"><input type="checkbox" id="lvGoRem" checked> Also send a reminder automatically when the time arrives</label>
    <div class="lv-gorow"><button class="btn lg" id="lvGoSend">📣 Send phone notification too</button></div><div class="lv-gomsg" id="lvGoMsg"></div><small class="muted" id="lvGoSubs"></small></div></div>`);
  const goSt = (on, comp) => { const b = $('#lvLiveBtn'); if (!b) return; b.classList.toggle('off', !on); b.querySelector('em').textContent = on ? 'LIVE' : 'OFF AIR'; const s = $('#lvGoSt'); if (s) { s.className = 'lv-gost ' + (on ? 'on' : ''); s.textContent = on ? '🔴 You are LIVE – chat and the live banner are on for everyone.' : '⚪ You are not live yet. Nobody is notified until you press Go live.'; } };
  lvSetState = goSt;
  const goComps = async () => { const L = await api('/api/admin/comps').catch(() => []); const sel = $('#lvGoComp'); if (!sel) return; const cur = sel.value; sel.innerHTML = '<option value="">Live draws (no specific one)</option>' + L.filter(c => ['soldout', 'ended', 'drawing'].includes(c.status)).map(c => `<option value="${c.id}">${esc(c.title)}</option>`).join(''); sel.value = cur; };
  const goOpen = async () => { $('#lvGo').classList.remove('hidden'); goComps(); try { const [d, ap] = await Promise.all([api('/api/admin/chat?room=live'), api('/api/admin/app')]); goSt(!!d.live.on); if (d.nextLive && !$('#lvGoLink').dataset.f) { $('#lvGoLink').dataset.f = 1; $('#lvGoLink').value = /^https?:/.test(d.nextLive.link || '') ? d.nextLive.link : ''; } $('#lvGoSubs').textContent = `${ap.pushSubs} device${ap.pushSubs === 1 ? '' : 's'} can receive notifications.`; } catch { } if (!$('#lvGoAt').value) { const t = new Date(Date.now() + 3600e3); t.setMinutes(t.getMinutes() < 30 ? 30 : 60, 0, 0); t.setMinutes(t.getMinutes() - t.getTimezoneOffset()); $('#lvGoAt').value = t.toISOString().slice(0, 16); } };
  $('#lvGoT').onclick = goOpen; $('#lvLiveBtn').onclick = goOpen; $('#lvGoX').onclick = () => $('#lvGo').classList.add('hidden');
  $('#lvGoOn').onclick = async () => { const m = $('#lvGoMsg'); try { await api('/api/admin/live', { on: true, compId: $('#lvGoComp').value || null, notify: $('#lvGoPush').checked }); goSt(true); m.className = 'lv-gomsg ok'; m.textContent = '✅ You are live' + ($('#lvGoPush').checked ? ' – everyone has been notified.' : '.'); } catch (e) { m.className = 'lv-gomsg bad'; m.textContent = e.message; } };
  $('#lvGoOff').onclick = async () => { const m = $('#lvGoMsg'); try { await api('/api/admin/live', { on: false }); goSt(false); m.className = 'lv-gomsg ok'; m.textContent = 'Live ended.'; } catch (e) { m.className = 'lv-gomsg bad'; m.textContent = e.message; } };
  $('#lvGoSend').onclick = async () => { const m = $('#lvGoMsg'), at = $('#lvGoAt').value; if (!at) { m.className = 'lv-gomsg bad'; m.textContent = 'Pick the live time.'; return; } const who = $('#lvGoWho').value, compId = $('#lvGoComp').value; if (who === 'entrants' && !compId) { m.className = 'lv-gomsg bad'; m.textContent = 'Choose a draw above to notify its entrants.'; return; }
    try { const r = await api('/api/admin/push', { title: $('#lvGoT1').value, body: $('#lvGoB1').value, url: '/', audience: who, compId: compId || undefined, liveAt: new Date(at).toISOString(), liveTitle: $('#lvGoT1').value.replace(/^[^A-Za-z0-9]+/, ''), remind: $('#lvGoRem').checked }); m.className = 'lv-gomsg ok'; m.textContent = `✅ Sent to ${r.sent} device${r.sent === 1 ? '' : 's'}.`; if ($('#lvGoLink').value.trim()) await api('/api/admin/nextlive', { at: new Date(at).toISOString(), title: $('#lvGoT1').value.replace(/^[^A-Za-z0-9]+/, '') || 'Live draw', link: $('#lvGoLink').value.trim(), compId: compId || null }).catch(() => { }); } catch (e) { m.className = 'lv-gomsg bad'; m.textContent = e.message; } };
  api('/api/admin/chat?room=live').then(d => goSt(!!d.live.on)).catch(() => { });
  const clk = () => { const e = $('#lvClock'); if (!e) return clearInterval(liveClock); e.textContent = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); }; clk(); clearInterval(liveClock); liveClock = setInterval(clk, 10000);
  $('#lvCam').onclick = () => { liveCam = !liveCam; try { localStorage.setItem('ser_livecam', liveCam ? '1' : '0'); } catch { } $('#lvStage').classList.toggle('cam', liveCam); $('#lv').classList.toggle('cam', liveCam); liveFit(); };
  $('#lvFs').onclick = () => { const el = document.documentElement; document.fullscreenElement ? document.exitFullscreen() : (el.requestFullscreen || el.webkitRequestFullscreen || (() => { })).call(el); };
  let camHome; const lvEl = $('#lv'), camEl = lvEl.querySelector('.lv-camslot'), camHome0 = () => { (liveChatOn ? $('#lvChat') : $('#lvStage')).insertBefore(camEl, liveChatOn ? $('#lvChat').firstChild : null); lvEl.classList.toggle('cam', liveCam); };
  const chatShown = () => liveChatOn && (!liveBig || lvEl.classList.contains('bigchat'));
  camHome = () => { (chatShown() ? $('#lvChat') : $('#lvStage')).insertBefore(camEl, chatShown() ? $('#lvChat').firstChild : null); lvEl.classList.toggle('cam', liveCam); };
  const bigApply = () => { lvEl.classList.toggle('big', liveBig); lvEl.classList.toggle('bigchat', liveBig && drawMethod === 'banker' && /^#live-/.test(location.hash)); camHome(); setTimeout(liveFit, 30); };
  $('#lvBig').onclick = () => { liveBig = true; bigApply(); };
  $('#lvFin').onclick = () => { liveBig = false; bigApply(); if (location.hash !== '#live') location.hash = '#live'; };
  lvKeys = e => { if (!LIVE() || /INPUT|TEXTAREA/.test(document.activeElement?.tagName || '')) return; if (e.key === 'Escape' && liveBig) { liveBig = false; bigApply(); } };
  lvEl.classList.toggle('nochat', !liveChatOn); bigApply();
  $('#lvChatT').onclick = () => { liveChatOn = !liveChatOn; try { localStorage.setItem('ser_livechat', liveChatOn ? '1' : '0'); } catch { } lvEl.classList.toggle('nochat', !liveChatOn); camHome(); liveFit(); };
  $('#lvSay').onsubmit = async e => { e.preventDefault(); const i = $('#lvSayIn'), t = i.value.trim(); if (!t) return; i.value = ''; try { await api('/api/admin/chat', { room: 'live', text: t }); liveChat(); } catch (er) { i.value = t; toast(er.message); } };
  $('#lvReset').onclick = () => confirmDlg('Reset the live chat?', '<p>This clears <b>every message</b> from the live chat so it is empty for the next stream. It can’t be undone.</p>', 'Yes, reset chat', async () => { await api('/api/admin/chat/reset', { room: 'live' }); liveChatLast = ''; await liveChat(); }, true);
  $('#lvPinF').onsubmit = async e => { e.preventDefault(); const i = $('#lvPinIn'), t = i.value.trim(); if (!t) return; i.value = ''; try { await api('/api/admin/chat/pin', { text: t }); liveChatLast = ''; liveChat(); } catch (er) { i.value = t; toast(er.message); } };
  $('#lvPin').onclick = async e => { if (!e.target.closest('[data-unpin]')) return; await api('/api/admin/chat/pin', { clear: true }).catch(() => { }); liveChatLast = ''; liveChat(); };
  $('#lvMsgs').addEventListener('click', async e => { const b = e.target.closest('[data-pinm]'); if (!b) return; try { await api('/api/admin/chat/pin', { msgId: b.dataset.pinm }); liveChatLast = ''; liveChat(); } catch (er) { toast(er.message); } });
  $('#lvMsgs').onclick = async e => { const b = e.target.closest('[data-del]'); if (!b) return; await api('/api/admin/chat/' + b.dataset.del, null, 'DELETE').catch(() => { }); liveChat(); };
  liveChat(); clearInterval(liveChatT); liveChatT = setInterval(() => { if (!LIVE() || !$('#lvMsgs')) return clearInterval(liveChatT); liveChat(); }, 3000);
  liveSide(); clearInterval(liveSideT); liveSideT = setInterval(() => { if (!LIVE() || !$('#lvSide')) return clearInterval(liveSideT); liveSide(); }, 5000); return $('#lvFit');
}
document.addEventListener('click', e => { if (e.target.closest('#lvNotify')) $('#lvGoT') && $('#lvGoT').click(); });
let lvSetState = null, lvKeys = null; window.addEventListener('keydown', e => lvKeys && lvKeys(e));
let liveChatOn = (() => { try { return localStorage.getItem('ser_livechat') !== '0'; } catch { return true; } })(), liveChatT = null, liveChatLast = '';
async function liveChat() {
  const box = $('#lvMsgs'); if (!box) return; const d = await api('/api/admin/chat?room=live').catch(() => null); if (!d || !$('#lvMsgs')) return; try { d.live && lvSetState && lvSetState(!!d.live.on); } catch { }
  const ms = d.messages.slice(-60), key = ms.map(m => m.id).join() + '|' + (d.pin ? d.pin.id : ''); if (key === liveChatLast) return; liveChatLast = key;
  const pb = $('#lvPin'); if (pb) { pb.classList.toggle('hidden', !d.pin); pb.innerHTML = d.pin ? `<span>📌</span><div><small>PINNED – everyone can see this</small><b>${esc(d.pin.text)}</b></div><button data-unpin title="Unpin">✕ Unpin</button>` : ''; }
  const atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 60; $('#lvChatN').textContent = d.messages.length;
  box.innerHTML = ms.length ? ms.map(m => `<div class="lv-m ${m.staff ? 'host' : ''}"><div class="lv-mh"><b>${esc(m.staff ? '⭐ ' + m.name : m.name)}</b>${m.town ? `<i>${esc(m.town)}</i>` : ''}<button data-pinm="${m.id}" title="Pin this message">📌</button><button data-del="${m.id}" title="Delete">✕</button></div><p>${esc(m.text)}</p></div>`).join('') : '<div class="lv-load">No messages yet – players can chat from the Live page on the site.</div>';
  if (atEnd || ms.length < 8) box.scrollTop = box.scrollHeight;
}
function liveFit() {
  const st = $('#lvStage'), box = $('#lvFit'); if (!st || !box) return; const inner = box.firstElementChild; if (!inner) return;
  inner.style.zoom = 1; const cs = st.getBoundingClientRect(), camH = st.classList.contains('cam') && !$('#lv').classList.contains('big') && st.querySelector('.lv-camslot') ? st.querySelector('.lv-camslot').getBoundingClientRect().height + 14 : 0;
  const w = inner.scrollWidth || 1, h = inner.scrollHeight || 1, z = Math.max(.35, Math.min(2.2, (cs.width - 24) / w, (cs.height - 20 - camH) / h));
  inner.style.zoom = z.toFixed(3); box.style.flex = 'none'; box.style.height = (cs.height - camH) + 'px';
}
let lvRO = null;
function liveWatch() { const inner = $('#lvFit')?.firstElementChild; if (!inner) return; if (lvRO) lvRO.disconnect(); let t; lvRO = new ResizeObserver(() => { clearTimeout(t); t = setTimeout(liveFit, 60); }); lvRO.observe(inner); liveFit(); }
window.addEventListener('resize', () => LIVE() && liveFit());
async function liveSide(curId) {
  const L = await api('/api/admin/comps').catch(() => []); const side = $('#lvSide'); if (!side) return;
  const cur = curId || (/^#live-([a-f0-9]{16})/.exec(location.hash) || [])[1];
  const pend = L.filter(c => ['soldout', 'ended', 'drawing'].includes(c.status) || c.id === cur && c.status !== 'drawn');
  const done = L.filter(c => c.status === 'drawn' && (c.winners || []).some(w => Date.parse(w.at) >= today0()));
  side.innerHTML = `<button class="lv-notify" id="lvNotify">📣 NOTIFY EVERYONE / GO LIVE</button><div class="lv-sh">🎟️ DRAWS TO DO <b>${pend.length}</b></div>${pend.map((c, i) => `<a class="lv-item ${c.id === cur ? 'on' : ''}" href="#live-${c.id}"><span class="th" style="${img(c.image)}"></span><span class="tx"><b>${esc(c.title)}</b><small>${c.confirmed} tickets · ${(c.prizes || []).length || 1} prize${(c.prizes || []).length > 1 ? 's' : ''}${(c.winners || []).length ? ` · ${(c.winners || []).length} drawn` : ''}</small></span>${c.id === cur ? '<em>NOW</em>' : `<em class="n">${i + 1}</em>`}</a>`).join('') || '<div class="lv-none">Nothing waiting – all done! 🎉</div>'}
    ${done.length ? `<div class="lv-sh done">✅ DRAWN TODAY <b>${done.length}</b></div>${done.map(c => `<div class="lv-item d"><span class="th" style="${img(c.image)}"></span><span class="tx"><b>${esc(c.title)}</b>${c.winners.filter(w => Date.parse(w.at) >= today0()).map(w => `<small class="w">🏆 ${esc(w.name)} · #${w.ticket}</small>`).join('')}</span></div>`).join('')}` : ''}`;
  return { pend, done, L };
}
function liveLayout(c) {
  const card = $('.fs-card'); if (!card) return; const fit = liveShell(c.title); fit.appendChild(card); card.classList.add('lv-card'); liveWatch();
  // free tickets to be found – reveal them straight from live mode
  const lrBtn = $('#lrGo') || $('#lrShow'), bar = $('.lv-bigbar'); if (lrBtn && bar) { const b = document.createElement('button'); b.className = 'lv-bigbtn lv-lrbtn'; b.textContent = $('#lrGo') ? '🍀 Free tickets' : '🍀 Replay free tickets'; b.onclick = () => lrBtn.click(); bar.prepend(b); }
}
async function vLive() {
  if (!SITE_URL) { try { SITE_URL = (await api('/api/admin/settings')).siteUrl || ''; } catch { } }
  $('#main').innerHTML = ''; const fit = liveShell('Live draws'); const d = await liveSide(); if (!d) return;
  if (d.pend.length) { fit.innerHTML = `<div class="lv-pick"><div class="lv-pk-ico">🎡</div><h2>Ready to go live</h2><p>${d.pend.length} draw${d.pend.length > 1 ? 's' : ''} waiting. Pick one on the left – or start with the first.</p><a class="btn lg gold" href="#live-${d.pend[0].id}">▶ Start: ${esc(d.pend[0].title)}</a></div>`; liveWatch(); return; }
  // every draw done → the big finish
  const W = d.done.flatMap(c => c.winners.filter(w => Date.parse(w.at) >= today0()).map(w => ({ ...w, comp: c.title, image: c.image })));
  fit.innerHTML = `<div class="lv-end"><div class="lv-end-t"><span>🎉</span><h1>ALL DRAWS COMPLETE</h1><p>${W.length ? `Congratulations to tonight’s ${W.length === 1 ? 'winner' : W.length + ' winners'}!` : 'Thanks for watching!'}</p></div>
    <div class="lv-wins ${W.length > 6 ? 'many' : ''}">${W.map((w, i) => `<div class="lv-win" style="animation-delay:${.4 + i * .35}s"><span class="th" style="${img(w.image)}"></span><div><small>${esc(w.prize || w.comp)}</small><b>${esc(w.name)}</b><i>${esc(w.town || '')} · ticket #${w.ticket}</i></div></div>`).join('')}</div>
    <div class="lv-end-f">Winners are contacted today · next draws announced in the group · good luck everyone! 🍀</div></div>`;
  liveWatch(); try { SERGames.Sound.unlock && SERGames.Sound.unlock(); SERGames.Sound.fanfare && SERGames.Sound.fanfare(); } catch { }
  const host = $('#lvStage'); if (host && SERGames.confetti) { SERGames.confetti(host, 260); setTimeout(() => $('#lvStage') && SERGames.confetti(host, 200), 1500); }
}
const LIVE = () => location.hash.startsWith('#live');
const onStudio = id => location.hash === '#draw-' + id || location.hash === '#live-' + id;
window.addEventListener('hashchange', () => { if (!LIVE()) { document.body.classList.remove('live-mode'); clearInterval(liveClock); } if (!location.hash.startsWith('#draw-') && !location.hash.startsWith('#live-') && stageBeat) { clearInterval(stageBeat); stageBeat = null; api('/api/admin/stage', { compId: null }).catch(() => {}); } });
async function vDrawStudio(id, keepMethod) {
  if (activeReel) { activeReel.stop(); activeReel = null; }
  const list = await api('/api/admin/comps'); const c = list.find(x => x.id === id); if (!c) throw new Error('Not found');
  drawMethod = c.gameMode === 'duck' || c.gameMode === 'race' ? 'game' : c.gameMode === 'banker' ? 'banker' : c.gameMode === 'hilo' ? 'hilo' : (keepMethod || c.drawMethod || (c.type === 'free' ? 'wheel' : 'number'));
  const pool = await api(`/api/admin/comps/${id}/entrants`);
  const prizes = c.prizes.length ? c.prizes : [c.title];
  const winners = c.winners || [];
  const nextI = winners.length, finished = nextI >= prizes.length, early = c.status === 'live';
  const queue = `<div class="card" style="margin-bottom:14px"><h3>Prizes – drawn in this order</h3><div class="prq">${prizes.map((p, i) => { const w = winners[i]; return `<div class="${w ? 'won' : i === nextI ? 'next' : ''}"><span>${i + 1}. ${esc(p)}</span>${w ? `<span>#${w.ticket} · ${esc(w.name)} <small>(${esc(w.town)})</small></span>` : `<small>${i === nextI ? 'next' : 'waiting'}</small>`}</div>`; }).join('')}</div></div>
    ${winners.length ? `<button class="btn ghost sm" id="undoBtn" style="margin-bottom:14px">Void last result…</button>` : ''}
    ${pool.tickets.length ? `<div class="card"><h3 style="display:block">Entrants & chances<small class="muted" style="display:block;font:600 12px Inter;margin-top:4px">1 ticket = 1 equal chance · secure random number generator</small></h3><div class="tw"><table class="t"><thead><tr><th>Entrant</th><th>Town</th><th>Tickets</th><th>Chance</th></tr></thead><tbody>${(() => { const cnt = {}; pool.tickets.forEach(([, g]) => cnt[g] = (cnt[g] || 0) + 1); return Object.entries(cnt).sort((x, y) => y[1] - x[1]).map(([g, n]) => `<tr><td><b>${esc(pool.groups[g].name)}</b></td><td class="muted">${esc(pool.groups[g].town)}</td><td>${n}</td><td style="min-width:120px"><div class="prog"><i style="width:${(n / pool.tickets.length * 100).toFixed(1)}%"></i></div><small>${(n / pool.tickets.length * 100).toFixed(1)}%</small></td></tr>`).join(''); })()}</tbody></table></div></div>` : ''}`;
  const lmsLive = c.game && c.game.kind === 'lms';
  if (drawMethod === 'lms' || (lmsLive && !keepMethod)) drawMethod = 'lms';
  const std = !c.gameMode || c.gameMode === 'standard';
  const METHODS = [['number', '🔢', 'Google number'], ['wheel', '🎡', 'Wheel spin'], ['reel', '🎰', 'Name reveal'], ['plinko', '🪂', 'Sheppey Drop'], ['scratch', '🍀', 'Scratch card'], ['lms', '☠️', 'Last Man Standing'], ['race', '🏁', 'Race (≤25)'], ['duck', '🦆', 'Duck race (≤25)'], ['marble', '🔮', 'Marble Run'], ['rocket', '🚀', 'Rocket Launch'], ['tower', '🧱', 'Tower Drop'], ['bingo', '🎱', 'Live Bingo']];
  const SOON = [['royale', '🌪️', 'Battle Royale'], ['swale', '🌊', 'Swale Crossing'], ['chairs', '🪑', 'Musical Chairs'], ['balloon', '🎈', 'Balloon Race'], ['penny', '🪙', 'Penny Falls'], ['spot', '🔦', 'Spotlight']];
  const picker = std && (!finished || drawMethod === 'lms') ? `<div class="mpick">${METHODS.map(([k, i, l]) => { const off = ((k === 'race' || k === 'duck') && pool.tickets.length > 25) || (k === 'marble' && pool.tickets.length > 1000) || (k === 'rocket' && pool.tickets.length > 150) || (k === 'tower' && pool.tickets.length > 120) || (k === 'bingo' && (pool.tickets.length > 2000 || prizes.length > 3 || winners.length > 0)); return `<button class="${drawMethod === k ? 'on' : ''}" data-pick-method="${k}" ${off ? `disabled title="Only when ${({ marble: '1,000', rocket: '150', tower: '120', bingo: '2,000' })[k] || '25'} or fewer tickets are left in the draw"` : ''}><span>${i}</span>${l}</button>`; }).join('')}${SOON.map(([k, i, l]) => `<button disabled class="soon" title="Coming soon"><span>${i}</span>${l}<em>SOON</em></button>`).join('')}</div>` : '';
  const MT = (METHODS.find(x => x[0] === drawMethod) || [])[1] ? METHODS.find(x => x[0] === drawMethod) : null;
  const tabs = std ? (LIVE() ? (finished ? '' : `<div class="method-tag">${MT ? MT[1] + ' ' + MT[2] : '🎰 Draw'} <small>drawn live</small></div>`) : picker) : finished ? '' : drawMethod === 'game' ? `<div class="method-tag">${c.gameMode === 'duck' ? '🦆 Duck Race' : '🏁 Race Around Sheppey'} <small>winner picked by secure random draw</small></div>` : drawMethod === 'banker' ? '<div class="method-tag">💼 Elite Banker <small>players picked at random</small></div>' : `<div class="method-tag">${drawMethod === 'wheel' ? '🎡 Wheel spin draw <small>free competition</small>' : '🔢 Google number draw <small>paid competition</small>'}</div>`;
  let stage;
  if (drawMethod === 'banker' || drawMethod === 'hilo') stage = `<div id="bkHost"></div>`;
  else if (drawMethod === 'lms') stage = `<div id="lmsHost"></div><div class="reveal" id="reveal"></div>`;
  else if (finished) stage = `<div class="good"><b>🎉 Every prize has been drawn.</b> Winners have been emailed and shown on the site.</div>`;
  else if (['reel', 'plinko', 'scratch'].includes(drawMethod)) stage = `<div id="fxHost" class="fx-host"></div><div class="reveal" id="reveal"></div><div style="text-align:center"><button class="btn lg gold" id="fxBtn" ${pool.tickets.length ? '' : 'disabled'}>${{ reel: '🎰 Reveal the winner', plinko: '🪂 Drop the balls', scratch: '🍀 Scratch the card' }[drawMethod]}</button></div>`;
  else if (drawMethod === 'rocket' || drawMethod === 'tower') stage = `<div id="raceHost"></div><div class="reveal" id="reveal"></div><div class="race-start"><div><b>${drawMethod === 'rocket' ? '🚀 Rocket Launch' : '🧱 Tower Drop'}</b><small>${pool.tickets.length.toLocaleString()} ${drawMethod === 'rocket' ? 'rockets' : 'blocks'} for ${esc(prizes[nextI])}</small></div><input type="hidden" id="rLaps" value="1"><button class="btn lg gold" id="raceBtn">Start ${drawMethod === 'rocket' ? 'the launch' : 'the Tower Drop'} live</button></div>`;
  else if (drawMethod === 'bingo') stage = `<div id="raceHost"></div><div class="reveal" id="reveal"></div><div class="race-start"><div><b>🎱 Live Bingo</b><small>${pool.tickets.length.toLocaleString()} cards · ${prizes.length > 2 ? 'prizes in order: one line, two lines, full house' : prizes.length === 2 ? 'prizes in order: one line, full house' : 'full house'}</small>${prizes.map((x, i) => `<small>${esc(prizes.length === 1 ? 'Full house' : ['One line', 'Two lines', 'Full house'][prizes.length === 2 ? (i ? 2 : 0) : i])}: <b>${esc(x)}</b></small>`).join('')}</div><label>A ball every <select id="bgSpeed">${[3, 4, 5, 6, 8, 10].map(n => `<option ${n === 5 ? 'selected' : ''} value="${n}">${n} sec</option>`).join('')}</select></label><button class="btn lg gold" id="bgBtn" ${pool.tickets.length >= prizes.length && pool.tickets.length <= 2000 ? '' : 'disabled'}>🎱 Start the bingo live</button></div>`;
  else if (drawMethod === 'marble') stage = `<div id="raceHost"></div><div class="reveal" id="reveal"></div><div class="race-start"><div><b>🔮 Marble Run</b><small>${pool.tickets.length.toLocaleString()} marbles race for ${esc(prizes[nextI])}</small></div><input type="hidden" id="rLaps" value="1"><button class="btn lg gold" id="raceBtn">Start the Marble Run live</button></div>`;
  else if (drawMethod === 'race' || drawMethod === 'duck') stage = `<div id="raceHost"></div><div class="reveal" id="reveal"></div><div class="race-start"><div><b>${drawMethod === 'duck' ? '🦆 Duck race' : '🏁 Race Around Sheppey'}</b><small>${pool.tickets.length} tickets race for ${esc(prizes[nextI])}</small></div><label>Laps <select id="rLaps">${[1, 2, 3, 4, 5].map(n => `<option ${n === (drawMethod === 'race' ? 2 : 1) ? 'selected' : ''}>${n}</option>`).join('')}</select></label><button class="btn lg gold" id="raceBtn">Start race live</button></div>`;
  else if (finished) stage = `<div class="good"><b>🎉 Every prize has been drawn.</b> Winners have been emailed and shown on the site.</div>${drawMethod === 'game' && winners.length ? '<div id="raceHost" style="margin-top:12px"></div>' : ''}`;
  else if (drawMethod === 'game') { const per = Math.ceil(c.totalTickets / (c.races || 1)), lo = nextI * per + 1, hi = Math.min(c.totalTickets, (nextI + 1) * per), inR = pool.tickets.filter(t => t[0] >= lo && t[0] <= hi).length;
    stage = `<div id="raceHost"></div><div class="reveal" id="reveal"></div><div class="race-start"><div><b>${(c.races || 1) > 1 ? `Race ${nextI + 1} of ${c.races}` : 'The race'}</b><small>${c.gameMode === 'duck' ? 'Ducks' : 'Cars'} ${lo}–${hi} · ${inR} confirmed · for ${esc(prizes[nextI])}</small></div>
      <label>Laps <select id="rLaps">${[1, 2, 3, 4, 5].map(n => `<option ${n === (c.raceLaps || 1) ? 'selected' : ''}>${n}</option>`).join('')}</select></label><button class="btn lg gold" id="raceBtn" ${inR ? '' : 'disabled'}>🏁 Start race live</button></div>`; }
  else if (!drawMethod) stage = `<p class="muted" style="margin-top:0">How do you want to draw <b style="color:var(--text)">${esc(prizes[nextI])}</b>?</p>
      <div class="method">
        <button class="choice" data-method="wheel"><span class="ci">🎡</span><b>Wheel spin draw</b><small>Every entrant's name on the wheel. The system picks a random confirmed ticket and the wheel lands on it.</small></button>
        <button class="choice" data-method="number"><span class="ci">🔢</span><b>Google number draw</b><small>Generate a number from 1 to ${c.totalTickets} on Google, type it in, and the names roll to reveal the winner.</small></button>
      </div>`;
  else if (drawMethod === 'wheel') stage = `<div id="wheelHost"></div><div class="reveal" id="reveal"></div>
      <div style="text-align:center"><button class="btn lg" id="spinBtn" ${pool.tickets.length ? '' : 'disabled'}>Spin for ${esc(prizes[nextI])}</button></div>`;
  else stage = `<div id="reelHost"></div><div class="reveal" id="reveal"></div>
      <div class="numbox"><label for="gNum">Number from Google (1–${c.totalTickets})</label><div style="display:flex;gap:8px"><input id="gNum" type="number" inputmode="numeric" min="1" max="${c.totalTickets}" placeholder="e.g. 42"><button class="btn blue" id="numBtn">Reveal</button></div></div>`;
  const isGame = drawMethod === 'game' || drawMethod === 'banker' || drawMethod === 'hilo';
  api('/api/admin/stage', { compId: id }).catch(() => {});
  clearInterval(stageBeat); stageBeat = setInterval(() => { if (!onStudio(id)) { clearInterval(stageBeat); return api('/api/admin/stage', { compId: null }).catch(() => {}); } api('/api/admin/stage', { compId: id }).catch(() => {}); }, 15000);
  $('#main').innerHTML = `<div class="ph"><h1 class="d">Draw studio</h1><div class="row"><a class="btn gold sm" href="#live-${id}">📺 Live stream mode</a><a class="btn ghost sm" href="./#stream" target="_blank" rel="noopener">Viewer screen ↗</a><button class="btn ghost sm" data-copy="${location.href.replace(/admin(\.html)?(#.*)?$/, '').replace(/[^/]*$/, '')}#stream">Copy stream link</button><a class="btn ghost" href="#draws">← Draws</a></div></div><div id="cStats"></div>
  <div class="card remote-tip"><b>📺 One stream screen for everything</b> Keep the stream screen open on your laptop (full screen, or an OBS <i>Browser source</i> at 1920×1080). It automatically shows whichever draw you open here – wheel spins, Google number reveals, races and Elite Banker – so run the whole night from this page on your iPad or phone.</div>
  <div class="card live-bar"><div><b>Live draw chat</b> <span class="muted" id="liveState"></span></div><div id="liveBtn"></div></div>
  <div class="studio"><div class="card fs-card" style="text-align:center"><div class="fs-inner">
      <h2 class="d chrome" style="margin:0">${esc(c.title)}</h2>
      <div class="muted" style="margin-bottom:12px">${pool.tickets.length} tickets in the draw · ${pool.groups.length} entrants${finished ? '' : ' · drawing <b style="color:var(--text)">' + esc(prizes[nextI]) + '</b>'}</div>
      ${early && !finished ? `<div class="warn" style="margin-bottom:12px;text-align:left">${c.unlimited ? 'This open-ended draw hasn\'t reached its end date yet.' : `Not sold out yet (${c.pct}% sold).`} Only draw early if your terms allow it – drawing closes the competition to new entries.</div>` : ''}
      ${tabs}${stage}<div class="err" id="drawErr"></div></div></div>
    <div class="card"><h3>🔴 Live draw comments <small class="muted" style="font:600 12px Inter">updates every few seconds</small></h3><div class="acms" id="studioChat" style="max-height:340px"></div>
      <form id="scf" style="display:flex;gap:8px;margin-top:10px"><input id="scIn" maxlength="300" placeholder="Reply as host…"><button class="btn sm">Post</button></form></div>
    <div>${queue}${c.refundCount || c.refunds?.length ? `<div class="card lr-card" style="margin-top:14px"><h3>🍀 Lucky refunds</h3>${c.refunds?.length ? `<p class="muted" style="margin-top:0">${c.refunds.length} tickets won their money back.</p><button class="btn ghost sm" id="lrShow">▶ Replay the reveal</button>` : `<p class="muted" style="margin-top:0"><b style="color:var(--text)">${c.refundCount}</b> random paid tickets win their ticket price back as ${c.refundPay === 'cash' ? '<b>cash</b>' : '<b>credit</b>'}. Do this after the main draw – it’s great live.</p><div class="row" style="gap:8px;align-items:center"><input id="lrN" type="number" min="1" max="500" value="${c.refundCount}" style="width:90px"><button class="btn gold" id="lrGo">🍀 Draw lucky refunds</button></div>`}</div>` : ''}</div></div>`;
  compStats(id);
  fsButton($('.fs-card'));
  if (LIVE()) liveLayout(c);
  const lrShow = refunds => luckyBoard(c, pool, refunds);
  if ($('#lrShow')) $('#lrShow').onclick = () => lrShow(c.refunds);
  if ($('#lrGo')) $('#lrGo').onclick = () => confirmDlg('Reveal the free tickets?', `<p><b>${+$('#lrN').value}</b> random paid tickets win their money back as ${c.refundPay === 'cash' ? 'cash (withdrawable)' : 'site credit'}. Each winner is emailed. This can only be done once.</p>`, 'Draw them', async () => { try { const r = await api(`/api/admin/comps/${id}/refunds`, { count: +$('#lrN').value, force: early }); c.refunds = r.refunds; lrShow(r.refunds); } catch (e) { toast(e.message); } });
  const pollStudio = async () => {
    const d = await api('/api/admin/chat?room=live').catch(() => null); if (!d || !$('#studioChat')) return;
    $('#liveState').textContent = d.live.on ? '· 🔴 you are live' : '· not live';
    $('#liveBtn').innerHTML = d.live.on ? '<button class="btn ghost sm" data-golive="0">End live draw</button>' : `<button class="btn red sm" data-golive="1" data-comp="${id}">🔴 Go live</button>`;
    const b = $('#studioChat'), bot = b.scrollHeight - b.scrollTop - b.clientHeight < 60; b.innerHTML = chatList(d, true); if (bot) b.scrollTop = b.scrollHeight;
  };
  pollStudio(); clearInterval(chatPoll); chatPoll = setInterval(() => { if (!location.hash.startsWith('#draw-') && !location.hash.startsWith('#live-')) return clearInterval(chatPoll); pollStudio(); }, 3000);
  $('#scf').onsubmit = async e => { e.preventDefault(); if (!$('#scIn').value.trim()) return; await api('/api/admin/chat', { room: 'live', text: $('#scIn').value }); $('#scIn').value = ''; pollStudio(); };
  const reveal = (w) => { const q = $$('.prq div')[w.prizeIndex]; if (q) { q.className = 'won'; q.innerHTML = `<span>${w.prizeIndex + 1}. ${esc(w.prize)}</span><span>#${w.ticket} · ${esc(w.name)} <small>(${esc(w.town)})</small></span>`; } $('#reveal').innerHTML = `<div class="tw">${esc(w.prize)}</div><div class="nm chrome pop">${esc(w.name)}</div><div class="tn">Ticket #${w.ticket}</div><div class="muted">${esc(w.town)}</div>`; };
  const after = r => setTimeout(() => { $('#reveal').insertAdjacentHTML('beforeend', `<button class="btn ${r.remaining ? '' : 'ghost'}" style="margin-top:12px" id="nextBtn">${r.remaining ? 'Next prize →' : 'Done'}</button>`); $('#nextBtn').onclick = () => r.remaining ? vDrawStudio(id) : (location.hash = LIVE() ? 'live' : 'draws'); }, 500);
  if (drawMethod === 'game' && finished && winners.length && $('#raceHost')) { const w = winners[winners.length - 1]; if (w.race) SERGames.runRace($('#raceHost'), w.race, w.ticket, { live: true, offset: 0 }); }
  if (drawMethod === 'game' && !finished) {
    $('#raceBtn').onclick = async () => {
      $('#raceBtn').disabled = true; $('#drawErr').textContent = '';
      try { const r = await api(`/api/admin/comps/${id}/draw`, { method: 'game', force: early, laps: +$('#rLaps').value }); $('.race-start').classList.add('hidden');
        await SERGames.runRace($('#raceHost'), r.winner.race, r.winner.ticket, { live: true, offset: r.serverNow - Date.now() }); if (!$('#reveal')) return; reveal(r.winner); toast(`${r.winner.prize}: ${r.winner.name}`); after(r); }
      catch (e) { if (!$('#drawErr')) return; $('#drawErr').textContent = e.message; $('#raceBtn').disabled = false; }
    };
  }
  $$('[data-pick-method]').forEach(b => b.onclick = () => vDrawStudio(id, b.dataset.pickMethod));
  const waitStart = async r => { const sw = r.winner.show; if (sw) await new Promise(z => setTimeout(z, Math.max(0, Date.parse(sw.startAt) - r.serverNow))); return sw; };
  if (['reel', 'plinko', 'scratch'].includes(drawMethod) && !finished) {
    if (drawMethod === 'reel') activeReel = DrawFX.NameReel($('#fxHost'), pool.tickets, pool.groups);
    else $('#fxHost').innerHTML = `<div class="sd-idle small"><span>${drawMethod === 'plinko' ? '🪂' : '🍀'}</span><b>${drawMethod === 'plinko' ? 'Sheppey Drop' : 'Scratch card'}</b><small>${pool.tickets.length} tickets in the draw</small></div>`;
    $('#fxBtn').onclick = async () => {
      $('#fxBtn').disabled = true; $('#drawErr').textContent = ''; $$('[data-pick-method]').forEach(b => b.disabled = true);
      try { const r = await api(`/api/admin/comps/${id}/draw`, { method: drawMethod, force: early }); $('#fxBtn').classList.add('hidden');
        const sw = await waitStart(r), w = r.winner;
        if (drawMethod === 'reel') { await activeReel.spinTo(w.ticket, sw.dur); activeReel = null; }
        else if (drawMethod === 'plinko') await SERGames.plinkoDigits($('#fxHost'), sw.number, sw.digits, sw.dur, sw.seed);
        else await SERGames.scratchReveal($('#fxHost'), w, sw.dur);
        reveal(w); toast(`${w.prize}: ${w.name}`); after(r); }
      catch (e) { $('#drawErr').textContent = e.message; $('#fxBtn').disabled = false; $$('[data-pick-method]').forEach(b => b.disabled = false); }
    };
  }
  if ((drawMethod === 'race' || drawMethod === 'duck' || drawMethod === 'marble' || drawMethod === 'rocket' || drawMethod === 'tower') && !finished) {
    $('#raceBtn').onclick = async () => {
      $('#raceBtn').disabled = true; $('#drawErr').textContent = '';
      try { const r = await api(`/api/admin/comps/${id}/draw`, { method: drawMethod, force: early, laps: +$('#rLaps').value }); $('.race-start').classList.add('hidden');
        await SERGames.runRace($('#raceHost'), r.winner.race, r.winner.ticket, { live: true, offset: r.serverNow - Date.now() }); if (!$('#reveal')) return; reveal(r.winner); after(r); }
      catch (e) { if ($('#drawErr')) { $('#drawErr').textContent = e.message; $('#raceBtn').disabled = false; } }
    };
  }
  if (drawMethod === 'bingo' && !finished) {
    $('#bgBtn').onclick = async () => {
      $('#bgBtn').disabled = true; $('#drawErr').textContent = ''; $$('[data-pick-method]').forEach(b => b.disabled = true);
      try { const r = await api(`/api/admin/comps/${id}/draw`, { method: 'bingo', force: early, speed: +$('#bgSpeed').value }); $('.race-start').classList.add('hidden');
        const bs = SERGames.BingoShow($('#raceHost'), r.bingo, { offset: r.serverNow - Date.now(), prizes }); await bs.done; if (!$('#reveal')) return; toast('Bingo finished – every prize drawn'); after(r); }
      catch (e) { if ($('#drawErr')) { $('#drawErr').textContent = e.message; $('#bgBtn').disabled = false; $$('[data-pick-method]').forEach(b => b.disabled = false); } }
    };
  }
  if (drawMethod === 'lms') {
    const show = SERGames.LmsShow($('#lmsHost'), { admin: true, onAction: async (act, body) => { $('#drawErr').textContent = ''; const st = await api(`/api/admin/comps/${id}/lms/${act}`, act === 'start' ? { force: early } : (body || {}));
      if (st.phase === 'won') { const reload = () => { if (!$('#lmsHost')) return; if (show.busy) return setTimeout(reload, 1000); setTimeout(() => $('#lmsHost') && vDrawStudio(id, 'lms'), 2500); }; setTimeout(reload, 3000); } return st; } });
    api(`/api/admin/comps/${id}/lms`).then(st => show.update(st && st.phase ? st : null)).catch(() => show.update(null));
    if (finished && !lmsLive) show.update(null);
  }
  if (drawMethod === 'hilo') {
    const show = SERGames.HiloShow($('#bkHost'), { admin: true, onAction: async (act, body) => { $('#drawErr').textContent = ''; return api(`/api/admin/comps/${id}/hilo/${act}`, act === 'start' ? { force: early } : body); } });
    api(`/api/admin/comps/${id}/hilo`).then(st => show.update(st && st.phase ? st : null)).catch(() => show.update(null));
  }
  if (drawMethod === 'banker') {
    const show = SERGames.BankerShow($('#bkHost'), { admin: true, onAction: async (act, body) => { $('#drawErr').textContent = ''; return api(`/api/admin/comps/${id}/banker/${act}`, act === 'start' ? { force: early } : body); } });
    api(`/api/admin/comps/${id}/banker`).then(st => show.update(st && st.phase ? st : null)).catch(() => show.update(null));
  }
  if (drawMethod === 'wheel' && !finished) {
    const wheel = DrawFX.Wheel($('#wheelHost')); requestAnimationFrame(() => wheel.set(pool.tickets, pool.groups));
    $('#spinBtn').onclick = async () => {
      $('#spinBtn').disabled = true; $('#drawErr').textContent = ''; $$('[data-method],[data-pick-method]').forEach(b => b.disabled = true);
      try { const r = await api(`/api/admin/comps/${id}/draw`, { method: 'wheel', force: early }); $('#spinBtn').classList.add('hidden'); $('#reveal').innerHTML = '<div class="muted">Spinning…</div>';
        const sw = r.winner.show; if (sw) await new Promise(z => setTimeout(z, Math.max(0, Date.parse(sw.startAt) - r.serverNow)));
        await wheel.spinTo(r.winner.ticket, sw ? sw.dur : 8000); reveal(r.winner); toast(`${r.winner.prize}: ${r.winner.name}`); after(r); }
      catch (e) { $('#drawErr').textContent = e.message; $('#spinBtn').disabled = false; $$('[data-method],[data-pick-method]').forEach(b => b.disabled = false); }
    };
  }
  if (drawMethod === 'number' && !finished) {
    activeReel = DrawFX.NameReel($('#reelHost'), pool.tickets, pool.groups);
    const go = async () => {
      const n = parseInt($('#gNum').value, 10); $('#drawErr').textContent = '';
      if (!(n >= 1)) return ($('#drawErr').textContent = 'Enter the number Google gave you.');
      $('#numBtn').disabled = true; $$('[data-method],[data-pick-method]').forEach(b => b.disabled = true);
      try { const r = await api(`/api/admin/comps/${id}/draw`, { method: 'number', number: n, force: early }); $('.numbox').classList.add('hidden');
        const sn = r.winner.show; if (sn) await new Promise(z => setTimeout(z, Math.max(0, Date.parse(sn.startAt) - r.serverNow)));
        await activeReel.spinTo(r.winner.ticket, sn ? sn.dur : 6500); activeReel = null; reveal(r.winner); toast(`${r.winner.prize}: ${r.winner.name}`); after(r); }
      catch (e) { $('#drawErr').textContent = e.message; $('#numBtn').disabled = false; $$('[data-method],[data-pick-method]').forEach(b => b.disabled = false); }
    };
    $('#numBtn').onclick = go; $('#gNum').onkeydown = e => { if (e.key === 'Enter') go(); };
  }
  const ub = $('#undoBtn'); if (ub) ub.onclick = () => {
    const w = winners[winners.length - 1];
    openDlg(`<h3 class="d">Void last result?</h3><p>${esc(w.prize)}: ticket #${w.ticket} – ${esc(w.name)}. Only do this if a mistake was made (e.g. wrong number typed). This is recorded in the activity log.</p><label>Reason</label><input id="vr" required><div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px"><button class="btn ghost" data-close>Cancel</button><button class="btn red" id="vok">Void result</button></div><div class="err" id="verr"></div>`);
    $('#vok').onclick = async () => { if (!$('#vr').value.trim()) return ($('#verr').textContent = 'Give a reason.'); try { await api(`/api/admin/comps/${id}/draw/undo`, { reason: $('#vr').value }); closeDlg(); vDrawStudio(id); } catch (e) { $('#verr').textContent = e.message; } };
  };
}
window.addEventListener('hashchange', () => { if (activeReel) { activeReel.stop(); activeReel = null; } });

// ================= CUSTOMERS =================
let custTab = 'all';
async function vCustomers() {
  const list = await api('/api/admin/users'), blkList = (await api('/api/admin/blocklist')).list, blkCount = blkList.length;
  const imp = list.filter(u => u.imported), moved = imp.filter(u => u.imported.claimedAt), fresh = list.filter(u => !u.imported);
  const TABS = { all: ['All', list.length], new: ['🆕 Signed up here', fresh.length], moved: ['✅ Moved over', moved.length], waiting: ['⏳ Not moved yet', imp.length - moved.length] };
  const inTab = u => custTab === 'new' ? !u.imported : custTab === 'moved' ? !!u.imported?.claimedAt : custTab === 'waiting' ? !!(u.imported && !u.imported.claimedAt) : true;
  const tag = u => u.blocked ? '<span class="badge2 b-closed" title="This customer is blocked">⛔ blocked</span>' : u.imported ? (u.imported.claimedAt ? `<span class="badge2 b-live" title="Set their password ${dt(u.imported.claimedAt)}">✅ moved over</span>` : `<span class="badge2 b-closed" title="Imported from ${esc(u.imported.from)} – hasn’t set a password yet">⏳ not moved yet</span>`) : `<span class="badge2 b-drawing">🆕 new</span>`;
  const draw = () => {
    const q = custQ.trim().toLowerCase();
    const base = custTab === 'moved' ? list.slice().sort((a, b) => String(b.imported?.claimedAt).localeCompare(String(a.imported?.claimedAt))) : list;
    const l = base.filter(inTab).filter(u => !q || [u.first + ' ' + u.last, u.email, u.phone, u.address.town, u.address.postcode].some(v => String(v).toLowerCase().includes(q)));
    $('#ctb').innerHTML = l.map(u => `<tr><td><a href="#customer-${u.id}" style="color:var(--text);font-weight:800">${esc(u.first)} ${esc(u.last)}</a> ${tagChips(u.tags)} ${tag(u)} ${u.imported?.claimedAt ? `<small class="muted">${dt(u.imported.claimedAt)}</small> ` : ''}${u.strikeBan ? '<span class="badge2 b-closed" title="Paused for unpaid orders">⛔ paused</span> ' : u.strikes ? `<span class="badge2" style="background:rgba(255,160,0,.18);color:#ffb84d" title="Unpaid-order strikes">⚠️ ${u.strikes}</span> ` : ''}${u.excluded ? '<span class="badge2 b-closed">self-excluded</span>' : ''}${u.idStatus === 'verified' ? '<span class="badge2 b-free">ID ✓</span>' : u.idStatus === 'pending' ? '<span class="badge2 b-soldout">ID to check</span>' : ''}${u.app ? ' 📱' : ''}${u.push ? '🔔' : ''}${u.balance ? ` <small class="muted">cash ${gbp(u.balance)}</small>` : ''}${u.credit ? ` <small class="muted">credit ${gbp(u.credit)}</small>` : ''}<br><small class="muted">${esc(u.email)}</small></td><td>${esc(u.phone)}</td><td><b>${esc(u.address.town)}</b><br><small class="muted">${esc(u.address.postcode)}</small></td>
      <td><span class="st confirmed">${u.confirmedTickets}</span></td><td>${u.pendingTickets ? `<span class="st pending">${u.pendingTickets}</span><br><small class="muted">${gbp(u.owed)} due</small>` : '<span class="muted">0</span>'}</td><td><b>${gbp(u.spent)}</b></td><td class="muted">${dt(u.createdAt)}</td><td style="white-space:nowrap"><a class="btn sm" href="#customer-${u.id}">View</a> <button class="btn ${u.blocked ? '' : 'ghost'} sm" data-qblock="${u.id}" ${u.blocked ? 'data-off="1"' : ''} title="${u.blocked ? 'Unblock' : 'Block instantly'}">${u.blocked ? 'Unblock' : '⛔ Block'}</button></td></tr>`).join('') || '<tr><td colspan="8" class="muted">No customers match.</td></tr>';
    $$('[data-qblock]').forEach(x => x.onclick = async () => { if (!x.dataset.off) { const u = list.find(y => y.id === x.dataset.qblock); return blockDlg(x.dataset.qblock, `${u.first} ${u.last}`, vCustomers); } if (!confirm('Unblock this customer?')) return; try { await api(`/api/admin/users/${x.dataset.qblock}/block`, { blocked: false }); toast('Customer unblocked'); vCustomers(); } catch (er) { toast(er.message); } });
    $('#ccount').textContent = l.length;
  };
  $('#main').innerHTML = `<div class="ph"><h1 class="d">Customers <span class="muted" style="font:600 16px Inter">(<span id="ccount"></span>)</span></h1><input id="cq" placeholder="Search name, email, phone, town, postcode" value="${esc(custQ)}" style="max-width:340px"></div>
    ${imp.length ? `<div class="card imp-prog"><div><b>${moved.length}</b> of <b>${imp.length}</b> imported customers have moved over <small class="muted">(${Math.round(moved.length / imp.length * 100)}%)</small></div><div class="bar"><i style="width:${moved.length / imp.length * 100}%"></i></div></div>` : ''}
    <details class="card" style="margin:0 0 10px"${blkCount ? ' open' : ''}><summary style="cursor:pointer;font-weight:800">⛔ Block scammers instantly <span class="muted" style="font-weight:600">(paste emails or mobile numbers)</span></summary>
      <p class="muted" style="font-size:13px">One per line. Anyone matching is blocked straight away – signed out, can’t log in or enter, no marketing emails. Details not registered yet go on a block list so they can never sign up or be imported.</p>
      <textarea id="blkT" rows="4" placeholder="scammer@example.com, 07700 900123"></textarea><div class="row" style="gap:8px;margin-top:8px"><input id="blkR" placeholder="Reason (only you see this)" value="Suspected scam" maxlength="200" style="flex:1"><button class="btn" id="blkGo">⛔ Block</button></div>
      ${blkList.length ? `<div class="muted" style="margin-top:10px;font-size:12px">Block list (${blkList.length}): ${blkList.slice(0, 40).map(x => `<span class="badge2 b-closed" style="margin:2px">${esc(x.value)} <a href="#" data-blkrm="${esc(x.value)}" style="color:inherit">✕</a></span>`).join('')}</div>` : ''}</details>
    <div class="row cust-tabs" style="gap:6px;flex-wrap:wrap;margin:0 0 10px">${Object.entries(TABS).map(([k, [l, n]]) => `<button class="btn sm ${custTab === k ? '' : 'ghost'}" data-ctab="${k}">${l} <b>${n}</b></button>`).join('')}</div>
    <div class="card tw" style="padding:0"><table class="t"><thead><tr><th>Customer</th><th>Phone</th><th>Town</th><th>Confirmed</th><th>Pending</th><th>Spent</th><th>Joined</th><th></th></tr></thead><tbody id="ctb"></tbody></table></div>`;
  draw(); $('#cq').oninput = e => { custQ = e.target.value; draw(); };
  $('#blkGo').onclick = async () => { if (!$('#blkT').value.trim()) return toast('Paste an email or mobile number first'); try { const r = await api('/api/admin/blocklist', { text: $('#blkT').value, reason: $('#blkR').value }); toast(`Blocked ${r.blocked} customer${r.blocked === 1 ? '' : 's'}${r.already ? `, ${r.already} already blocked` : ''}${r.listed ? ` · ${r.listed} on the block list` : ''}${r.ignored ? ` · ${r.ignored} not recognised` : ''}`); vCustomers(); } catch (er) { toast(er.message); } };
  $$('[data-blkrm]').forEach(x => x.onclick = async e => { e.preventDefault(); await api('/api/admin/blocklist/remove', { value: x.dataset.blkrm }); toast('Removed from block list'); vCustomers(); });
  $$('[data-ctab]').forEach(b => b.onclick = () => { custTab = b.dataset.ctab; vCustomers(); });
}
async function vCustomer(id) {
  const d = await api('/api/admin/users/' + id); const u = d.user, a = u.address;
  setTimeout(() => { const f = $('#crf'); if (f) f.onsubmit = async e => { e.preventDefault(); try { await api(`/api/admin/users/${id}/credit`, { amount: Math.round(parseFloat($('#crA').value) * 100), note: $('#crN').value, wallet: $('#crW').value }); toast('Balance updated'); vCustomer(id); } catch (er) { toast(er.message, true); } }; });
  cache.orders = d.orders.map(o => ({ ...o, user: { name: u.first + ' ' + u.last } }));
  setTimeout(() => { $$('[data-cflag]').forEach(b => b.onclick = () => b.classList.toggle('on')); const sv = $('#cfSave'); if (sv) sv.onclick = async () => { try { await api(`/api/admin/users/${id}/flags`, { tags: $$('[data-cflag].on').map(b => b.dataset.cflag), note: $('#cfNote').value }); toast('Flags saved'); vCustomer(id); } catch (e) { toast(e.message, true); } }; }, 0);
  setTimeout(() => $$('[data-umem]').forEach(bt => bt.onclick = async () => { try { await api(`/api/admin/users/${id}/member`, bt.dataset.umem === 'off' ? { off: true } : { months: +bt.dataset.umem }); toast(bt.dataset.umem === 'off' ? 'Membership ended' : '👑 Membership added'); vCustomer(id); } catch (e) { toast(e.message); } }), 0);
  const cnt = st => d.orders.filter(o => o.status === st).reduce((x, o) => x + o.items.reduce((y, i) => y + i.qty, 0), 0);
  $('#main').innerHTML = `<div class="ph"><h1 class="d">${esc(u.first)} ${esc(u.last)}</h1><div class="row"><button class="btn sm" data-ureset="${u.id}">${u.imported && !u.imported.claimedAt ? '✉️ Re-send welcome link' : '🔑 Send password reset'}</button>${u.verified ? '' : `<button class="btn ghost sm" data-uverify="${u.id}">Mark email confirmed</button>`}<a class="btn ghost sm" href="#customers">← Customers</a></div></div>
  <div class="card cflags"><h3>🏷️ Flags ${tagChips(u.flags?.tags)}</h3><div class="cf-chips">${['VIP', 'Loyal', 'Top spender', 'Check ID', 'Asked for refund', 'Watch', 'Local partner', 'Staff'].map(t => `<button type="button" class="btn ghost sm ${(u.flags?.tags || []).includes(t) ? 'on' : ''}" data-cflag="${t}">${t}</button>`).join('')}</div>
    <label>Note (only staff see this)</label><textarea id="cfNote" rows="2" maxlength="500" placeholder="e.g. Prefers vouchers posted · collected prize 12 Dec">${esc(u.flags?.note || '')}</textarea><button class="btn sm" id="cfSave" type="button">Save flags</button>${u.flags?.at ? ` <small class="muted">Last updated ${dt(u.flags.at)} by ${esc(u.flags.by || '')}</small>` : ''}</div>
  <div class="cards2"><div class="card"><h3>Contact & address</h3><table class="t">
    <tr><td class="muted">Email</td><td><a href="mailto:${esc(u.email)}">${esc(u.email)}</a> ${u.verified ? '<span class="st confirmed">confirmed</span>' : '<span class="st pending">not confirmed</span>'}</td></tr><tr><td class="muted">Phone</td><td><a href="tel:${esc(u.phone.replace(/\s/g, ''))}">${esc(u.phone)}</a></td></tr>
    <tr><td class="muted">Address</td><td>${esc(a.line1)}${a.line2 ? '<br>' + esc(a.line2) : ''}<br><b>${esc(a.town)}</b><br>${esc(a.postcode)} <button class="btn ghost sm" data-copy="${esc([u.first + ' ' + u.last, a.line1, a.line2, a.town, a.postcode].filter(Boolean).join('\n'))}">Copy</button></td></tr>
    <tr><td class="muted">Joined</td><td>${dt(u.createdAt)}</td></tr>${u.imported ? `<tr><td class="muted">Moved from ${esc(u.imported.from)}</td><td>${u.imported.claimedAt ? `<span class="st confirmed">✅ moved over</span> ${dt(u.imported.claimedAt)}` : '<span class="st pending">⏳ hasn’t set a password yet</span>'}</td></tr>` : ''}<tr><td class="muted">Last login</td><td>${dt(u.lastLogin)}</td></tr><tr><td class="muted">Marketing emails</td><td>${u.marketing ? 'Yes' : 'No'}</td></tr><tr><td class="muted">👑 Elite Club</td><td>${u.member ? `<span class="st confirmed">Member</span> until ${dt(u.member.until)} ` : '<span class="muted">Not a member</span> '}<button class="btn ghost sm" data-umem="1">+1 month</button> <button class="btn ghost sm" data-umem="12">+12 months</button>${u.member ? ' <button class="btn ghost sm" data-umem="off">End</button>' : ''}</td></tr><tr><td class="muted">Agreed to terms</td><td>${u.consentAt ? dt(u.consentAt) : '—'}</td></tr></table></div>
    <div class="card"><h3>Summary</h3><div class="kpis" style="grid-template-columns:1fr 1fr;margin:0"><div class="kpi"><small>Confirmed</small><b style="color:var(--green)">${cnt('confirmed')}</b></div><div class="kpi"><small>Pending</small><b style="color:var(--orange)">${cnt('pending')}</b></div><div class="kpi"><small>Spent</small><b>${gbp(d.orders.filter(o => o.status === 'confirmed').reduce((x, o) => x + o.total, 0))}</b></div><div class="kpi"><small>Wins</small><b>${d.wins.length}</b></div></div>
    <div class="card" style="margin-top:10px;${u.blocked ? 'border-color:rgba(255,77,94,.6)' : ''}">${u.blocked ? `<b style="color:#ff6b81">⛔ Blocked</b> <span class="muted" style="font-size:12px">${dt(u.blocked.at)}${u.blocked.by ? ' by ' + esc(u.blocked.by) : ''}${u.blocked.reason ? ' – ' + esc(u.blocked.reason) : ''}</span><div class="muted" style="font-size:12px;margin:4px 0 8px">They can’t log in or enter, and don’t get marketing emails. Their past entries stay on the draw.</div><button class="btn sm" data-ublock="${u.id}" data-off="1">Unblock customer</button>` : `<b>⛔ Block this customer</b><div class="muted" style="font-size:12px;margin:4px 0 8px">Stops them logging in or entering, signs them out and stops marketing emails. You can unblock at any time.</div><button class="btn ghost sm" data-ublock="${u.id}" data-name="${esc(u.first + ' ' + u.last)}">⛔ Block…</button>`}</div>
    ${(u.strikes || []).length || u.strikeBan ? `<div class="card" style="margin-top:10px;border-color:rgba(255,160,0,.5)"><b>⚠️ Unpaid-order strikes: ${(u.strikes || []).length}</b>${u.strikeBan ? ` · <span style="color:#ff6b81">⛔ paused until ${dt(u.strikeBan)}</span>` : ''}${u.strikeBans ? ` · paused ${u.strikeBans}× before` : ''}
      <div class="muted" style="font-size:12px;margin:4px 0 8px">${(u.strikes || []).map(x => `${esc(x.ref)} (${dt(x.at)})`).join(' · ') || 'No current strikes'}</div>
      <button class="btn ghost sm" data-ustrikes="${u.id}">Clear strikes</button>${u.strikeBan ? ` <button class="btn sm" data-ustrikes="${u.id}" data-unban="1">Clear &amp; lift pause</button>` : ''}</div>` : ''}
    ${d.wins.map(w => `<div class="good" style="margin-top:10px">🏆 <b>${esc(w.prize)}</b> – ${esc(w.title)} · #${w.ticket}</div>`).join('')}</div></div>
  <div class="cards2">
    <div class="card" data-fin><h3>💷 Balances &amp; payouts</h3><div class="kpis" style="grid-template-columns:1fr 1fr;margin:0 0 10px"><div class="kpi"><small>Cash (withdrawable)</small><b style="color:var(--green)">${gbp(u.balance || 0)}</b></div><div class="kpi"><small>Credit (spend only)</small><b style="color:#ffc400">${gbp(u.credit || 0)}</b></div></div>
      <table class="t"><tr><td class="muted">Bank details</td><td>${u.payout ? `${esc(u.payout.name)} · ${esc(u.payout.sortMask)} · ****${esc(u.payout.last4)} <button class="btn ghost sm" data-reveal="${u.id}">Show full</button>` : '—'}</td></tr>
      <tr><td class="muted">Withdrawals</td><td>${(u.withdrawals || []).map(w => `${gbp(w.amount)} <span class="st ${w.status === 'paid' ? 'confirmed' : w.status === 'pending' ? 'pending' : 'expired'}">${w.status}</span> <small class="muted">${dt(w.at)}</small>`).join('<br>') || '—'}</td></tr></table>
      <form id="crf" class="row" style="margin-top:10px;gap:6px"><input id="crA" type="number" step="0.01" placeholder="± £" style="max-width:100px"><select id="crW" style="max-width:110px"><option value="credit">Credit</option><option value="cash">Cash</option></select><input id="crN" placeholder="Reason" style="flex:1;min-width:120px"><button class="btn ghost sm">Adjust</button></form>
      ${(u.ledger || []).length ? `<details style="margin-top:8px"><summary class="muted">Ledger</summary><table class="t">${u.ledger.map(l => `<tr><td class="muted">${dt(l.at)}</td><td>${l.wallet === 'credit' ? '<span class="st pending">credit</span> ' : '<span class="st confirmed">cash</span> '}${esc(l.note || l.type)}</td><td style="text-align:right"><b>${l.amount > 0 ? '+' : ''}${gbp(l.amount)}</b></td></tr>`).join('')}</table></details>` : ''}</div>
    <div class="card"><h3>🪪 Identity · 🛡️ Safe play</h3><table class="t">
      <tr><td class="muted">ID status</td><td><span class="st ${u.idStatus === 'verified' ? 'confirmed' : u.idStatus === 'pending' ? 'pending' : u.idStatus === 'rejected' ? 'expired' : ''}">${u.idStatus}</span>${u.idNote ? ` <small class="muted">${esc(u.idNote)}</small>` : ''}</td></tr>
      <tr data-fin><td class="muted">Documents</td><td>${(u.idDocs || []).map(dd => `<button class="btn ghost sm" data-iddoc="${u.id}" data-i="${dd.i}">View ${esc(dd.kind)} · ${dt(dd.at)}</button>`).join(' ') || '—'}</td></tr>
      <tr data-fin><td class="muted">Self-exclusion</td><td>${u.safe?.excludedUntil && Date.parse(u.safe.excludedUntil) > Date.now() ? `<b style="color:var(--red2)">until ${dt(u.safe.excludedUntil)}</b>` : 'None'}</td></tr>
      <tr data-fin><td class="muted">Spend limits</td><td>${['day', 'week', 'month'].map(k => u.safe?.limits?.[k] ? `${gbp0(u.safe.limits[k])}/${k}` : '').filter(Boolean).join(' · ') || 'None'}</td></tr>
      <tr><td class="muted">Referrals</td><td>${u.referredBy ? `Invited by <a href="#customer-${u.referredBy.id}" style="color:var(--text)">${esc(u.referredBy.name)}</a><br>` : ''}Code <b>${esc(u.refCode || '')}</b> · invited ${(u.invited || []).length}${(u.invited || []).length ? ': ' + u.invited.map(x => esc(x.name) + (x.enteredAt ? ' ✓' : '')).join(', ') : ''}</td></tr>
      <tr><td class="muted">App</td><td>${u.app ? '📱 Installed' : 'Not installed'} · ${u.push ? '🔔 Notifications on' : 'Notifications off'}</td></tr></table>
      ${u.idStatus === 'pending' || u.idStatus === 'rejected' || (u.idDocs || []).length ? `<div class="row" data-fin style="margin-top:10px"><button class="btn sm" data-idok="${u.id}">✅ Verify ID</button><button class="btn ghost sm" data-idno="${u.id}">Reject…</button></div>` : ''}</div>
  </div>
  <div class="card"><h3>Orders & tickets</h3>${d.orders.length ? d.orders.map(o => `<div class="order ${o.status}"><div class="top"><div><b class="ref">${esc(o.ref)}</b> <span class="muted">· ${dt(o.createdAt)} · ${o.total ? (o.total != null ? gbp(o.total) : '') : o.source}</span></div><div style="display:flex;gap:8px;align-items:center"><span class="st ${o.status}">${ST[o.status]}</span>${o.status === 'pending' ? `<button class="btn sm" data-confirm="${o.id}">Confirm order</button>` : ''}</div></div>
    ${o.items.map(i => `<div class="line"><b>${esc(i.title)}</b> <span class="muted">×${i.qty}</span><div class="tix ${o.status}">${i.tickets.map(t => `<span>#${t}</span>`).join('')}</div></div>`).join('')}</div>`).join('') : '<p class="muted">No orders yet.</p>'}</div>`;
  if (!can('money')) { $$('[data-fin]').forEach(x => x.remove()); $$('#main .cards2').forEach(x => { if (x.children.length === 1) x.style.gridTemplateColumns = '1fr'; }); }
}

// ================= LEADERBOARD & REFERRALS =================
const BR = [['spend', '💷 Points per £1 spent'], ['comp', '🎟️ Per different competition entered'], ['early', '⚡ Entering in a comp’s first 24h'], ['signup', '🤝 Per friend who registers'], ['friendSpend', '💪 Bonus when that friend spends…'], ['friendMin', '…this much (£)'], ['daily', '📅 Per day they log in'], ['streak', '🔥 Per 7-day login streak'], ['notify', '🔔 Turning on notifications (once)'], ['idv', '🪪 Verifying ID (once)'], ['win', '🏆 Per prize won']];
async function vBoard() {
  const [d, users, LV] = await Promise.all([api('/api/admin/board'), api('/api/admin/users'), can('money') ? api('/api/admin/levels') : null]);
  if (!d.rewards) d.rewards = [];
  const B = d.current, live = B && B.status === 'live', toLocal = iso => { const x = new Date(iso); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 16); };
  const R = B ? B.rules : { spend: 10, comp: 4, early: 5, signup: 25, friendSpend: 25, friendMin: 500, daily: 2, streak: 20, notify: 15, idv: 10, win: 0, boostX: 1 };
  const pendR = d.rewards.filter(x => x.status === 'pending');
  const PN = { spend: 'Spend', comps: 'Comps', early: 'Early', invites: 'Invites', friendSpend: 'Friends spent', daily: 'Logins', streak: 'Streaks', notify: 'Alerts', idv: 'ID', wins: 'Wins', bonus: 'Bonus' };
  $('#main').innerHTML = `<div class="ph"><h1 class="d">Leaderboard</h1><a class="btn ghost sm" href="./#leaderboard" target="_blank" rel="noopener">↗ View on site</a></div>
  <div class="cards2">
    <div class="card"><h3>${live ? '✏️ Current leaderboard' : '➕ Start a leaderboard'}</h3>
      <form id="bf"><label>Name</label><input id="bT" value="${esc(B && live ? B.title : 'December Leaderboard')}" maxlength="80">
      <label>Prize (free)</label><input id="bP" value="${esc(B && live ? B.prize : '£50 Cash')}" maxlength="80">
      <div class="formgrid"><div><label>Starts</label><input id="bS" type="datetime-local" value="${toLocal(B && live ? B.startAt : new Date().toISOString())}"></div><div><label>Ends</label><input id="bE" type="datetime-local" value="${toLocal(B && live ? B.endAt : new Date(Date.now() + 14 * 864e5).toISOString())}"></div></div>
      <label>Who can take part</label><select id="bEl"><option value="all">Everyone</option><option value="kent" ${B && live && B.eligibility === 'kent' ? 'selected' : ''}>Kent residents only</option></select>
      <label style="margin-top:12px">Points – earned automatically on the site (0 = off)</label>
      <div class="formgrid">${BR.map(([k, l]) => `<div><label class="muted">${l}</label><input data-rule="${k}" type="number" min="0" step="${k === 'friendMin' ? '0.5' : '1'}" value="${k === 'friendMin' ? (R[k] || 0) / 100 : R[k] || 0}"></div>`).join('')}</div>
      <label style="margin-top:12px">⚡ Double points window (optional)</label>
      <div class="formgrid"><div><label class="muted">Multiplier on spend & comps</label><select id="bX">${[1, 2, 3].map(x => `<option value="${x}" ${(R.boostX || 1) === x ? 'selected' : ''}>${x === 1 ? 'Off' : x + '× points'}</option>`).join('')}</select></div><div></div>
        <div><label class="muted">From</label><input id="bXf" type="datetime-local" value="${B && B.boostFrom ? toLocal(B.boostFrom) : ''}"></div><div><label class="muted">To</label><input id="bXt" type="datetime-local" value="${B && B.boostTo ? toLocal(B.boostTo) : ''}"></div></div>
      <button class="btn block" style="margin-top:12px">${live ? 'Save changes' : 'Start leaderboard'}</button><div class="err" id="bErr"></div></form>
      <p class="hint">Points only count from <b>confirmed</b> entries inside the dates (expired or cancelled orders never count). Customers who've taken a break are left off the board. Changing the points recalculates everyone straight away.</p></div>
    <div class="card"><h3>⭐ Bonus points</h3>
      ${B ? `<form id="pf2"><label>Customer</label><input id="pQ" list="pUsers" placeholder="Start typing a name…"><datalist id="pUsers">${users.map(u => `<option value="${esc(u.first + ' ' + u.last + ' – ' + u.address.town)}" data-id="${u.id}"></option>`).join('')}</datalist>
      <div class="formgrid"><div><label>Points (+/−)</label><input id="pN" type="number" value="10"></div><div><label>Reason</label><input id="pW" placeholder="e.g. Won the live quiz" maxlength="140"></div></div>
      <button class="btn block" style="margin-top:10px">Add points</button><div class="err" id="pErr2"></div></form>
      ${d.bonus.length ? `<table class="t" style="margin-top:10px">${d.bonus.slice(0, 8).map(x => `<tr><td>${esc(x.user ? x.user.name : '')}<br><small class="muted">${esc(x.note || '')}</small></td><td style="text-align:right"><b>${x.pts > 0 ? '+' : ''}${x.pts}</b></td></tr>`).join('')}</table>` : ''}` : '<p class="muted">Start a leaderboard first.</p>'}
      ${B && B.status !== 'awarded' && can('money') ? `<button class="btn gold block" id="bAward" style="margin-top:16px">🏆 ${live ? 'End now & award the prize' : 'Award the prize to No. 1'}</button>` : B && B.winner ? `<div class="good" style="margin-top:14px">🏆 Won by <b>${esc(B.winner.name)}</b> (${B.winner.points} pts)</div>` : ''}</div>
  </div>
  <div class="card" style="margin-bottom:14px"><h3>🏅 Standings</h3>${d.rows.length ? `<div class="tw"><table class="t"><thead><tr><th>#</th><th>Customer</th><th>Breakdown</th><th style="text-align:right">Points</th></tr></thead>${d.rows.slice(0, 30).map((r, i) => `<tr><td>${i + 1}</td><td><a href="#customer-${r.userId}" style="color:var(--text);font-weight:700">${esc(r.name)}</a><br><small class="muted">${esc(r.town)}</small></td><td class="muted" style="font-size:12px">${Object.entries(r.parts).filter(([k]) => k !== 'total').map(([k, v]) => `${PN[k] || k} ${v}`).join(' · ')}</td><td style="text-align:right"><b>${r.points}</b></td></tr>`).join('')}</table></div>` : '<p class="muted">No points yet.</p>'}</div>
  ${LV ? `<div class="card" style="margin-bottom:14px"><h3>🥇 Monthly levels & cashback</h3>
    <form id="lvf"><label class="switch"><input type="checkbox" id="lvOn" ${LV.on ? 'checked' : ''}> Levels on – customers earn cashback on what they spend each calendar month</label>
    <div class="lvgrid">${[0, 1, 2, 3].map(i => { const t = LV.tiers[i] || {}; return `<div><input data-lv-n="${i}" placeholder="${i === 3 ? 'Extra level (optional)' : 'Name'}" value="${esc(t.name || '')}"><label class="muted">Spend from (£)</label><input data-lv-m="${i}" type="number" min="0" step="1" value="${t.min ? t.min / 100 : ''}"><label class="muted">Cashback %</label><input data-lv-p="${i}" type="number" min="0" max="20" step="0.5" value="${t.pct || ''}"></div>`; }).join('')}</div>
    <button class="btn" style="margin-top:10px">Save levels</button></form>
    <div class="kpis" style="margin-top:14px">${LV.counts.map(c => `<div class="kpi"><small>${esc(c.name)} in ${esc(LV.month)}</small><b>${c.n}</b></div>`).join('')}<div class="kpi"><small>Credit held by customers</small><b style="color:#ffc400">${gbp(LV.creditOut)}</b><span>spend-only, can't be withdrawn</span></div><div class="kpi"><small>Cashback building up</small><b style="color:var(--green)">${gbp(LV.owed)}</b><span>paid automatically after the month ends</span></div></div>
    ${LV.near && LV.near.length ? `<div class="lv-near"><div class="lv-nh"><h4>🔥 Close to the next level <small class="muted">${LV.near.length} customer${LV.near.length > 1 ? 's' : ''} · ${LV.daysLeft} day${LV.daysLeft > 1 ? 's' : ''} left in ${esc(LV.month)}</small></h4><button class="btn sm" type="button" data-lvnudge-all>📣 Nudge all</button></div>
      ${LV.near.map(r => `<div class="lv-r"><div class="lv-i"><a href="#customer-${r.id}"><b>${esc(r.name)}</b></a> <small class="muted">${esc(r.town || '')}</small><div class="lv-bar"><i style="width:${Math.min(100, Math.round(r.spent / r.next.min * 100))}%"></i></div><small><b>${gbp(r.spent)}</b> spent · <b style="color:#ffc400">${gbp(r.next.need)} to ${esc(r.next.name)} (${r.next.pct}%)</b>${r.level ? ` · now ${esc(r.level)} ${r.pct}%` : ''}</small></div>
        <div class="lv-a">${r.phone ? `<a class="btn ghost sm" target="_blank" rel="noopener" href="https://wa.me/${String(r.phone).replace(/\D/g, '').replace(/^0/, '44')}?text=${encodeURIComponent(`Hi ${r.name.split(' ')[0]}, you're only ${gbp(r.next.need)} away from ${r.next.name} this month – that's ${r.next.pct}% cashback on everything you've spent! 🥇`)}">💬</a>` : ''}<button class="btn ghost sm" type="button" data-lvnudge="${r.id}" ${r.nudged ? 'disabled' : ''}>${r.nudged ? 'Nudged ✓' : '📣 Nudge'}</button></div></div>`).join('')}
      <p class="hint" style="margin-bottom:0">Customers at least 60% of the way to their next level (or within £10). Nudge sends an app notification and email: "Just £x more and you'll get y% cashback". Each customer can be nudged once a month.</p></div>` : ''}
    ${LV.rows.length ? `<details><summary class="muted">This month's spenders (${LV.rows.length})</summary><table class="t">${LV.rows.slice(0, 40).map(r => `<tr><td><a href="#customer-${r.id}" style="color:var(--text);font-weight:700">${esc(r.name)}</a> <small class="muted">${esc(r.town)}</small></td><td>${gbp(r.spent)}</td><td>${r.level ? esc(r.level) : '<span class="muted">–</span>'}</td><td style="text-align:right">${r.cashback ? gbp(r.cashback) : ''}</td></tr>`).join('')}</table></details>` : ''}
    ${LV.paid.length ? `<details><summary class="muted">Cashback paid</summary><table class="t">${LV.paid.slice(0, 50).map(x => `<tr><td>${esc(x.user ? x.user.name : '')}</td><td>${esc(x.monthName)}</td><td>${esc(x.level)} ${x.pct}%</td><td style="text-align:right">${gbp(x.amount)}</td></tr>`).join('')}</table></details>` : ''}
    <p class="hint">Only confirmed paid entries count (free and Elite Player entries don't), using the date the order was placed. Cashback goes to the customer's <b>credit balance</b> (spend-only) a few hours into the new month (after late bank transfers have had time to be confirmed), and they get a notification.</p></div>` : ''}
  <div class="cards2">
    ${can('money') ? `<div class="card"><h3>💷 Refer-a-friend reward</h3>
      <form id="rwf"><div class="formgrid"><div><label>Credit for the inviter (£, 0 = off)</label><input id="rwA" type="number" min="0" step="0.5" value="${d.refReward / 100}"></div><div><label>Credit for the friend who joined (£, 0 = off)</label><input id="rwF" type="number" min="0" step="0.5" value="${(d.refFriendReward || 0) / 100}"></div><div><label>When their friend has spent (£)</label><input id="rwM" type="number" min="0" step="0.5" value="${d.refRewardMin / 100}"></div></div>
      <button class="btn block" style="margin-top:10px">Save reward</button></form>
      <p class="hint">Both are added to credit balances (spend-only) once you approve it – set the friend's to £5 as well for a two-sided offer ("you both get £5"). Each friend only ever pays out once, and only friends who join after you switch this on count. We flag possible self-referrals (same address, postcode or surname) – check those before paying.</p>
      <h3 style="margin-top:14px">To approve <span class="muted" style="font-size:13px">${pendR.length}</span></h3>
      ${pendR.length ? `<table class="t">${pendR.map(x => `<tr><td><b>${esc(x.referrer ? x.referrer.name : '')}</b> invited <b>${esc(x.friend ? x.friend.name : '')}</b><br><small class="muted">${esc(x.friend ? x.friend.town : '')} · spent ${gbp(x.spent)} · ${dt(x.at)}</small>${x.flags.length ? `<br><span class="st pending">⚠️ ${esc(x.flags.join(', '))}</span>` : ''}</td><td style="text-align:right;white-space:nowrap"><button class="btn sm" data-rw-pay="${x.id}">Pay ${x.amount > 0 ? gbp(x.amount) : ''}${x.amount > 0 && x.friendAmount > 0 ? ' + ' : ''}${x.friendAmount > 0 ? gbp(x.friendAmount) + ' to friend' : ''}</button> <button class="btn ghost sm" data-rw-no="${x.id}">Reject</button></td></tr>`).join('')}</table>` : '<p class="muted">Nothing waiting.</p>'}
      ${d.rewards.filter(x => x.status !== 'pending').length ? `<details style="margin-top:8px"><summary class="muted">History</summary><table class="t">${d.rewards.filter(x => x.status !== 'pending').map(x => `<tr><td>${esc(x.referrer ? x.referrer.name : '')} ← ${esc(x.friend ? x.friend.name : '')}</td><td>${gbp(x.amount)}${x.friendAmount ? ' + ' + gbp(x.friendAmount) : ''}</td><td><span class="st ${x.status === 'paid' ? 'confirmed' : 'expired'}">${x.status}</span></td></tr>`).join('')}</table></details>` : ''}</div>
` : ''}
    <div class="card"><h3>🤝 Top referrers</h3>${d.referrers.length ? `<table class="t"><thead><tr><th>Customer</th><th>Invited</th><th>Entered</th><th>Friends</th></tr></thead>${d.referrers.map(r => `<tr><td><a href="#customer-${r.id}" style="color:var(--text);font-weight:700">${esc(r.name)}</a><br><small class="muted">${esc(r.town)}</small></td><td>${r.invited.length}</td><td>${r.invited.filter(x => x.enteredAt).length}</td><td class="muted" style="font-size:12px">${r.invited.slice(0, 6).map(x => esc(x.name)).join(', ')}${r.invited.length > 6 ? '…' : ''}</td></tr>`).join('')}</table>` : '<p class="muted">Nobody has invited friends yet. Every customer has a personal link in My account → Refer a friend.</p>'}</div>
  </div>`;
  $('#bf').onsubmit = async e => { e.preventDefault(); $('#bErr').textContent = ''; const rules = {}; $$('[data-rule]').forEach(i => rules[i.dataset.rule] = i.dataset.rule === 'friendMin' ? Math.round((parseFloat(i.value) || 0) * 100) : +i.value || 0); rules.boostX = +$('#bX').value;
    try { await api('/api/admin/board', { id: live ? B.id : undefined, title: $('#bT').value, prize: $('#bP').value, startAt: new Date($('#bS').value).toISOString(), endAt: new Date($('#bE').value).toISOString(), eligibility: $('#bEl').value, rules, boostFrom: $('#bXf').value ? new Date($('#bXf').value).toISOString() : '', boostTo: $('#bXt').value ? new Date($('#bXt').value).toISOString() : '' }); toast('Leaderboard saved'); vBoard(); } catch (er) { $('#bErr').textContent = er.message; } };
  const pf = $('#pf2'); if (pf) pf.onsubmit = async e => { e.preventDefault(); $('#pErr2').textContent = ''; const opt = [...$$('#pUsers option')].find(o => o.value === $('#pQ').value); if (!opt) return ($('#pErr2').textContent = 'Choose a customer from the list.');
      try { await api('/api/admin/board/points', { userId: opt.dataset.id, pts: +$('#pN').value, note: $('#pW').value }); toast('Points added'); vBoard(); } catch (er) { $('#pErr2').textContent = er.message; } };
  if ($('#rwf')) $('#rwf').onsubmit = async e => { e.preventDefault(); await api('/api/admin/settings', { refReward: Math.round((parseFloat($('#rwA').value) || 0) * 100), refFriendReward: Math.round((parseFloat($('#rwF').value) || 0) * 100), refRewardMin: Math.round((parseFloat($('#rwM').value) || 0) * 100) }); toast('Referral reward saved'); vBoard(); };
  const lvNudge = async ids => { try { const r = await api('/api/admin/levels/nudge', { ids }); toast(r.sent ? `Nudged ${r.sent} customer${r.sent > 1 ? 's' : ''}` : 'Already nudged this month'); vBoard(); } catch (er) { toast(er.message, true); } };
  $$('[data-lvnudge]').forEach(b => b.onclick = () => lvNudge([b.dataset.lvnudge])); const na = $('[data-lvnudge-all]'); if (na) na.onclick = () => confirmDlg('Nudge everyone close to a level', `<p>Send an app notification and email to ${LV.near.filter(r => !r.nudged).length} customers telling them how much more they need for their next level?</p>`, 'Send', () => lvNudge(LV.near.filter(r => !r.nudged).map(r => r.id)));
  if ($('#lvf')) $('#lvf').onsubmit = async e => { e.preventDefault(); const levels = [0, 1, 2, 3].map(i => ({ name: $(`[data-lv-n="${i}"]`).value.trim(), min: Math.round((parseFloat($(`[data-lv-m="${i}"]`).value) || 0) * 100), pct: parseFloat($(`[data-lv-p="${i}"]`).value) || 0 })).filter(x => x.name && x.min && x.pct);
    await api('/api/admin/settings', { levelsOn: $('#lvOn').checked, levels }); toast('Levels saved'); vBoard(); };
  const aw = $('#bAward'); if (aw) aw.onclick = () => confirmDlg('Award the prize?', `This ends the leaderboard and awards <b>${esc(B.prize)}</b> to whoever is No. 1 (${d.rows[0] ? esc(d.rows[0].name) + ' with ' + d.rows[0].points + ' pts' : 'nobody yet'}). They're emailed and notified.`, 'Award', async () => { await api('/api/admin/board/award', {}); toast('Prize awarded 🏆'); vBoard(); });
  $$('[data-rw-pay],[data-rw-no]').forEach(b => b.onclick = async () => { await api(`/api/admin/refrewards/${b.dataset.rwPay || b.dataset.rwNo}/${b.dataset.rwPay ? 'pay' : 'reject'}`, {}); toast(b.dataset.rwPay ? 'Reward paid 💷' : 'Rejected'); vBoard(); });
}

// ================= PAYOUTS & ID =================
async function vIdeas() {
  const L = await api('/api/admin/ideas');
  const row = x => `<div class="row" style="gap:10px;justify-content:space-between;align-items:flex-start;padding:10px 0;border-bottom:1px solid var(--line)"><div style="min-width:0"><b>${esc(x.title)}</b> <span class="badge2 ${x.status === 'hidden' ? 'b-closed' : x.status === 'running' ? 'b-live' : 'b-free'}">${x.status}</span>${x.desc ? `<br><small>${esc(x.desc)}</small>` : ''}<br><small class="muted">${esc(x.name)} · ${esc(x.email)} · ${new Date(x.at).toLocaleDateString('en-GB')} · <b>${x.votes} votes</b></small></div>
    <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end">${x.status !== 'running' ? `<button class="btn sm" data-ist="running" data-id="${x.id}">🎉 We’re doing it</button>` : `<button class="btn sm ghost" data-ist="live" data-id="${x.id}">Back to poll</button>`}${x.status !== 'done' ? `<button class="btn sm ghost" data-ist="done" data-id="${x.id}">Done</button>` : ''}${x.status !== 'hidden' ? `<button class="btn sm ghost" data-ist="hidden" data-id="${x.id}">Hide</button>` : `<button class="btn sm ghost" data-ist="live" data-id="${x.id}">Show</button>`}<button class="btn sm red" data-idel="${x.id}">Delete</button></div></div>`;
  $('#main').innerHTML = `<div class="ph"><h1 class="d">Prize ideas</h1></div><div class="card"><h3>💡 Player ideas <span class="muted" style="font-size:13px">${L.length}</span></h3><p class="muted" style="margin-top:0">Players suggest prizes at <b>/#ideas</b> and vote. Most votes first. Hide anything inappropriate.</p>${L.length ? L.map(row).join('') : '<p class="muted">No ideas yet.</p>'}</div>`;
  $$('[data-ist]').forEach(b => b.onclick = async () => { await api('/api/admin/ideas/' + b.dataset.id, { status: b.dataset.ist }); vIdeas(); });
  $$('[data-idel]').forEach(b => b.onclick = async () => { if (!confirm('Delete this idea?')) return; await api('/api/admin/ideas/' + b.dataset.idel, { delete: true }); vIdeas(); });
}
async function vChoices() {
  const L = await api('/api/admin/choices'), pend = L.filter(x => x.state === 'pending');
  const row = x => `<div class="row" style="gap:10px;justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--line)"><div><b>${esc(x.name)}</b> <small class="muted">${esc(x.email)}</small><br>${esc(x.prize)} · ${esc(x.comp)} #${x.ticket}<br><small class="muted">${new Date(x.at).toLocaleString('en-GB')}</small></div><div style="text-align:right">${x.state === 'pending' ? '<span class="pill warn">⏳ Not chosen yet</span>' : x.state === 'cash' ? `<span class="pill ok">💷 Took ${x.alt ? gbp(x.cash) + ' cash alternative' : 'cash'}</span>` : x.state === 'prize' ? '<span class="pill warn">🎁 Chose the prize – send it</span>' : '<span class="pill ok">🎟️ Took tickets</span>'}</div></div>`;
  $('#main').innerHTML = `<div class="ph"><h1 class="d">Prize choices</h1></div><div class="card"><h3>⏳ Waiting for the winner to choose <span class="muted" style="font-size:13px">${pend.length}</span></h3>${pend.length ? pend.map(row).join('') : '<p class="muted">Nobody is waiting – every winner has chosen.</p>'}</div><div class="card" style="margin-top:14px"><h3>Chosen</h3>${L.filter(x => x.state !== 'pending').map(row).join('') || '<p class="muted">Nothing yet.</p>'}</div>`;
}
// ================= INSTANT WINNERS =================
async function vTopups() {
  const D = await api('/api/admin/topups'), pnc = v => Math.round((parseFloat(String(v).replace(/[£,\s]/g, '')) || 0) * 100);
  const packsTxt = (D.packs || []).map(k => `${k.amount / 100}=${k.bonus / 100}`).join(', '), pend = D.list.filter(t => t.status === 'pending');
  $('#main').innerHTML = `<div class="ph"><h1 class="d">➕ Top-ups (add funds)</h1><div class="muted">${D.totals.count} confirmed · ${gbp(D.totals.received)} received · ${gbp(D.totals.bonus)} in bonuses</div></div>
  <div class="card"><h3>Settings</h3><div class="row" style="gap:14px;flex-wrap:wrap;align-items:flex-end">
    <label class="switch"><input type="checkbox" id="tuOn" ${D.on ? 'checked' : ''}> Let customers add funds</label>
    <label>Packs <small class="muted">£ amount = £ bonus, comma separated</small><input id="tuPacks" value="${esc(packsTxt)}" placeholder="10=1, 25=3.75, 50=10" style="min-width:260px"></label>
    <label>Min £<input id="tuMin" value="${D.min / 100}" style="max-width:80px"></label><label>Max £<input id="tuMax" value="${D.max / 100}" style="max-width:90px"></label>
    <button class="btn sm" id="tuSave">Save</button></div>
    <p class="muted" style="margin:10px 0 0;font-size:12.5px">Customers pay by bank transfer using the reference shown. When you see the money, press <b>Confirm</b> and the amount plus bonus is added to their <b>credit</b> (spendable on entries, not withdrawable). Custom amounts earn the bonus rate of the largest pack they reach.</p></div>
  <div class="card"><h3>Waiting for payment ${pend.length ? `<span class="badge">${pend.length}</span>` : ''}</h3>
    ${pend.length ? `<div class="tw"><table class="t"><thead><tr><th>Requested</th><th>Customer</th><th>Reference</th><th>Amount</th><th>Bonus</th><th></th></tr></thead><tbody>${pend.map(t => `<tr><td>${dt(t.at)}<br><small class="muted">${ago(t.at)}</small></td><td><a href="#customer-${t.userId}" style="color:var(--text);font-weight:800">${esc(t.name)}</a><br><small class="muted">${esc(t.email)}</small></td><td><code>${esc(t.ref)}</code></td><td><b>${gbp(t.amount)}</b></td><td>${t.bonus ? gbp(t.bonus) : '—'}</td><td style="white-space:nowrap"><button class="btn sm" data-tuc="${t.id}">✅ Confirm paid</button> <button class="btn sm ghost" data-tur="${t.id}">Reject</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Nothing waiting.</p>'}</div>
  <div class="card"><h3>History</h3>${D.list.filter(t => t.status !== 'pending').length ? `<div class="tw"><table class="t"><thead><tr><th>Date</th><th>Customer</th><th>Ref</th><th>Amount</th><th>Bonus</th><th>Status</th></tr></thead><tbody>${D.list.filter(t => t.status !== 'pending').map(t => `<tr><td>${dt(t.closedAt || t.at)}</td><td>${esc(t.name)}</td><td><code>${esc(t.ref)}</code></td><td>${gbp(t.amount)}</td><td>${t.bonus ? gbp(t.bonus) : '—'}</td><td>${t.status === 'confirmed' ? '✅ Added' : t.status === 'rejected' ? '❌ Rejected' : '🚫 Cancelled'}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">No top-ups yet.</p>'}</div>`;
  $('#tuSave').onclick = () => { const packs = $('#tuPacks').value.split(',').map(x => x.trim()).filter(Boolean).map(x => { const [a, b] = x.split('='); return { amount: pnc(a), bonus: pnc(b) }; });
    api('/api/admin/topups/settings', { on: $('#tuOn').checked, packs, min: pnc($('#tuMin').value), max: pnc($('#tuMax').value) }).then(() => { toast('Saved'); vTopups(); }).catch(e => toast(e.message, true)); };
  $$('[data-tuc]').forEach(b => b.onclick = () => { if (!confirm('Only confirm once the money is in your bank. Add the funds now?')) return; api('/api/admin/topups/' + b.dataset.tuc + '/confirm', {}).then(() => { toast('Funds added ✅'); vTopups(); }).catch(e => toast(e.message, true)); });
  $$('[data-tur]').forEach(b => b.onclick = () => api('/api/admin/topups/' + b.dataset.tur + '/reject', {}).then(() => { toast('Rejected'); vTopups(); }).catch(e => toast(e.message, true)));
}
async function vBoosts(only) {
  const L = await api('/api/admin/boosts'), pnc = v => Math.round((parseFloat(String(v).replace(/[£,\s]/g, '')) || 0) * 100);
  const show = only ? L.filter(c => c.compId === only) : L, nOn = L.reduce((a, c) => a + c.prizes.filter(P => P.boost).length, 0);
  const worth = P => P.cash || P.value || 0;
  $('#main').innerHTML = `<div class="ph"><h1 class="d">🔥 Boost instant wins</h1><div class="muted">${nOn} boost${nOn === 1 ? '' : 's'} running${only ? ' · <a href="#boost">show all competitions</a>' : ''}</div></div>
  <div class="card"><p class="muted" style="margin:0">Pick a prize and give it a bigger value, e.g. <b>£10 Cash</b> → <b>£100 Cash</b>. Customers see the old prize crossed out and the new one glowing, with a countdown if you set a time (e.g. £30 for 1 hour). The winning ticket numbers don't change, so the draw stays fair, and anyone who wins gets the boosted prize while it's on. Prizes already won keep what they won.</p></div>
  ${show.length ? show.map(c => `<div class="card bst-c"><h3>${esc(c.title)} <small class="muted">· ${esc(c.status)}</small> <a href="#comp-edit-${c.compId}" class="muted" style="font-size:13px">Edit competition →</a></h3>
    <div class="bst-tabs" data-c="${c.compId}"><button class="${(c.tickets || []).length && !c.prizes.some(P => P.boost) ? '' : 'on'}" data-bt="all">🔥 All instant wins <small>(${c.prizes.length} prize${c.prizes.length === 1 ? '' : 's'})</small></button><button class="${(c.tickets || []).length && !c.prizes.some(P => P.boost) ? 'on' : ''}" data-bt="num">🎯 Pick a number${(c.tickets || []).length ? ` <small>(${c.tickets.length} boosted)</small>` : ''}</button></div>
    <div class="bst-pane" data-p="num" ${(c.tickets || []).length && !c.prizes.some(P => P.boost) ? '' : 'hidden'}><div class="bst-tk" data-c="${c.compId}"><b>🎯 Pick an instant win ticket to boost</b>
      <div class="bst-pick"><div class="bst-pf"><input data-tq inputmode="numeric" placeholder="Search a number…"><select data-tf><option value="">All prizes</option>${c.prizes.map(P => `<option value="${P.i}">${esc(P.prize)}</option>`).join('')}<option value="b">🔥 Boosted only</option><option value="a">Still available</option></select><span class="muted" data-tcount></span></div>
        <div class="bst-chips" data-chips>${(c.iw || []).map(([t, i, won, bo]) => `<button type="button" class="bst-chip ${won ? 'won' : ''} ${bo ? 'bo' : ''}" data-tk="${t}" data-pi="${i}" data-won="${won}" data-bo="${bo}" title="${esc(c.prizes[i] ? c.prizes[i].prize : '')}${won ? ' – already won' : ''}">${bo ? '🔥' : ''}#${t}<small>${esc(c.prizes[i] ? c.prizes[i].prize : '')}</small></button>`).join('') || '<span class="muted">This competition has no instant win tickets.</span>'}</div></div>
      <div class="muted" data-tsel style="margin:6px 0 2px;font-size:12.5px">Tap a ticket above, or type its number.</div>
      <div class="bst-form" style="margin-top:8px"><label>Ticket #<input data-tn inputmode="numeric" placeholder="pick above" style="max-width:100px"></label>
        <label>New prize<input data-tp placeholder="e.g. £500 Cash"></label>
        <label>Cash £<input data-tc inputmode="decimal" placeholder="500"></label>
        <label>For how long<select data-tm><option value="0">Until I end it</option><option value="15">15 minutes</option><option value="30">30 minutes</option><option value="60" selected>1 hour</option><option value="120">2 hours</option><option value="360">6 hours</option><option value="1440">24 hours</option></select></label>
        <label class="bst-n"><span><input type="checkbox" data-tn2 checked> 🔔 Notify app users</span></label>
        <button class="btn sm" data-tgo>🔥 Boost ticket</button></div>
      <div class="muted" style="font-size:12px;margin-top:6px">Only instant win (prize) tickets can be boosted, e.g. ticket 8282 from £1 → £500. ${(c.tickets || []).length ? '' : 'None running.'}</div>
      ${(c.tickets || []).map(T => `<div class="bst-row on" style="padding:8px 0"><div class="bst-top"><div>🎟️ <b>#${T.ticket}</b> <s class="bst-was">${esc(T.was)}</s> → <b class="bst-now">${esc(T.prize)}</b> ${T.until ? `<span class="bst-cd">⏱ ends ${dt(T.until)}</span>` : ''}${T.won ? ' <span class="muted">· won</span>' : ''}</div><button class="btn sm ghost" data-tend="${T.ticket}">End boost</button></div></div>`).join('')}</div>
    </div>
    <div class="bst-pane" data-p="all" ${(c.tickets || []).length && !c.prizes.some(P => P.boost) ? 'hidden' : ''}>${c.prizes.map(P => { const left = P.count - P.won; return `<div class="bst-row ${P.boost ? 'on' : ''}" data-c="${c.compId}" data-i="${P.i}">
      <div class="bst-top"><div class="bst-name">${P.icon ? esc(P.icon) + ' ' : ''}${P.boost ? `<s class="bst-was">${esc(P.prize)}</s> <b class="bst-now">${esc(P.boost.prize)}</b> <em class="bst-tag">🔥 BOOSTED</em>${P.boost.until ? ` <span class="bst-cd">⏱ ends ${dt(P.boost.until)}</span>` : ' <span class="bst-cd">no end time</span>'}` : `<b>${esc(P.prize)}</b>`}<small class="muted"> · ${left}/${P.count} left${worth(P) ? ' · ' + gbp(worth(P)) : ''}</small></div>
        <div>${P.boost ? '<button class="btn sm ghost" data-bend>End boost</button> ' : ''}<button class="btn sm" data-bopen>${P.boost ? 'Change' : '🔥 Boost'}</button></div></div>
      <div class="bst-form" hidden><label>New prize name<input data-bp placeholder="e.g. £100 Cash" value="${esc(P.boost ? P.boost.prize : '')}"></label>
        <label>Cash amount £<input data-bc inputmode="decimal" placeholder="${P.cash ? 'e.g. 100' : 'optional'}" value="${P.boost && P.boost.cash ? P.boost.cash / 100 : ''}"></label>
        <label>Worth £ <small class="muted">(non-cash)</small><input data-bv inputmode="decimal" placeholder="optional" value="${P.boost && P.boost.value ? P.boost.value / 100 : ''}"></label>
        <label>For how long<select data-bm><option value="0">Until I end it</option><option value="15">15 minutes</option><option value="30">30 minutes</option><option value="60" selected>1 hour</option><option value="120">2 hours</option><option value="360">6 hours</option><option value="1440">24 hours</option><option value="10080">7 days</option></select></label>
        <label class="bst-n"><span><input type="checkbox" data-bn checked> 🔔 Notify app users</span></label>
        <label>Emoji<input data-bi maxlength="4" placeholder="${esc(P.icon || '💰')}" value="${esc(P.boost ? P.boost.icon : '')}" style="max-width:80px"></label>
        <button class="btn sm" data-bgo>Start boost</button></div></div>`; }).join('')}</div></div>`).join('') : '<div class="card muted">No competitions with instant wins yet.</div>'}`;
  $$('.bst-tabs').forEach(t => t.querySelectorAll('[data-bt]').forEach(b => b.onclick = () => { const card = t.closest('.bst-c'); t.querySelectorAll('[data-bt]').forEach(x => x.classList.toggle('on', x === b)); card.querySelectorAll('.bst-pane').forEach(pn => pn.hidden = pn.dataset.p !== b.dataset.bt); }));
  $$('.bst-tk').forEach(r => {
    const chips = [...r.querySelectorAll('.bst-chip')], q = r.querySelector('[data-tq]'), f = r.querySelector('[data-tf]'), cnt = r.querySelector('[data-tcount]'), sel = r.querySelector('[data-tsel]'), tn = r.querySelector('[data-tn]');
    const filt = () => { let n = 0; chips.forEach(b => { const ok = (!q.value || b.dataset.tk.includes(q.value.replace(/\D/g, ''))) && (!f.value || (f.value === 'b' ? b.dataset.bo === '1' : f.value === 'a' ? b.dataset.won === '0' : b.dataset.pi === f.value)); b.hidden = !ok; if (ok) n++; }); cnt.textContent = n + ' ticket' + (n === 1 ? '' : 's'); };
    q.oninput = filt; f.onchange = filt; filt();
    chips.forEach(b => b.onclick = () => { chips.forEach(x => x.classList.remove('sel')); b.classList.add('sel'); tn.value = b.dataset.tk;
      sel.innerHTML = b.dataset.won === '1' ? `⚠️ #${b.dataset.tk} has already been won – it can't be boosted.` : `Selected <b>#${b.dataset.tk}</b> · currently <b>${esc(b.querySelector('small').textContent)}</b>${b.dataset.bo === '1' ? ' · <span class="bst-cd">🔥 already boosted – a new boost replaces it</span>' : ''}`; });
    tn.oninput = () => { const b = chips.find(x => x.dataset.tk === tn.value); if (b) b.click(); };
    const post = (b, msg) => api('/api/admin/comps/' + r.dataset.c + '/boost-ticket', b).then(j => { toast(msg + (j.sent ? ` · sent to ${j.sent} device${j.sent > 1 ? 's' : ''}` : '')); vBoosts(only); }).catch(e => toast(e.message, true));
    r.querySelector('[data-tgo]').onclick = () => post({ ticket: +r.querySelector('[data-tn]').value, prize: r.querySelector('[data-tp]').value, cash: pnc(r.querySelector('[data-tc]').value), minutes: +r.querySelector('[data-tm]').value, notify: r.querySelector('[data-tn2]').checked }, '🔥 Ticket boosted');
    r.querySelectorAll('[data-tend]').forEach(b => b.onclick = () => post({ ticket: +b.dataset.tend, on: false }, 'Boost ended'));
  });
  $$('.bst-row[data-i]').forEach(r => {
    const post = (b, msg) => api('/api/admin/comps/' + r.dataset.c + '/boost', { i: +r.dataset.i, ...b }).then(j => { toast(msg + (j.sent ? ` · sent to ${j.sent} device${j.sent > 1 ? 's' : ''}` : '')); vBoosts(only); }).catch(e => toast(e.message, true));
    r.querySelector('[data-bopen]').onclick = () => { const f = r.querySelector('.bst-form'); f.hidden = !f.hidden; };
    const e = r.querySelector('[data-bend]'); if (e) e.onclick = () => post({ on: false }, 'Boost ended');
    r.querySelector('[data-bgo]').onclick = () => { const c = pnc(r.querySelector('[data-bc]').value), v = pnc(r.querySelector('[data-bv]').value);
      post({ prize: r.querySelector('[data-bp]').value, cash: c, value: v, icon: r.querySelector('[data-bi]').value.trim(), minutes: +r.querySelector('[data-bm]').value, notify: r.querySelector('[data-bn]').checked }, '🔥 Boost is live'); };
  });
}
// ⚡ instant wins: always in the loop – new wins since you last opened Instant winners, plus how many are still waiting
const iwSeen = () => { try { return Date.parse(localStorage.getItem('iwSeen') || 0) || 0; } catch { return 0; } };
const iwNewN = D => (D?.iwFeed || []).filter(x => Date.parse(x.at) > iwSeen()).length;
function iwTodo(d) { const F = d.iwFeed || [], nw = iwNewN(d), pend = F.filter(x => x.st === 'pending').length, ch = F.filter(x => x.st === 'choosing').length;
  // shows only for new wins since you last opened Instant winners, or wins still not revealed / still choosing – otherwise it goes away
  if (!nw && !pend && !ch) return '';
  const bits = [nw ? `<b>${nw}</b> new instant win${nw > 1 ? 's' : ''}` : '', pend ? `<b>${pend}</b> not revealed yet` : '', ch ? `<b>${ch}</b> still choosing` : ''].filter(Boolean);
  return `<a class="todo ${nw ? 'iw-new' : ''}" href="#iwwins">⚡ ${bits.join(' · ')} – tap to see</a>`; }
// ⚡ alert bar across the top of the dashboard while there are new / unrevealed / undecided instant wins
function iwAlertHTML(D) { if (!D) return ''; const F = D.iwFeed || [], nw = iwNewN(D), pend = F.filter(x => x.st === 'pending').length, ch = F.filter(x => x.st === 'choosing').length; if (!nw && !pend && !ch) return '';
  const bits = [nw ? `<b>${nw} new instant win${nw > 1 ? 's' : ''}!</b>` : '', pend ? `${pend} not revealed yet` : '', ch ? `${ch} still choosing` : ''].filter(Boolean);
  return `<a class="iw-alert ${nw ? 'hot' : ''}" href="#iwwins"><span class="iwa-ic">⚡</span><span class="iwa-t">${bits.join(' · ')}</span><span class="iwa-go">View ›</span></a>`; }
// check for new instant wins every 30 seconds – chime + toast when one lands
let iwLastNew = -1;
setInterval(async () => { try { if (!document.querySelector('#iwAlert') || document.hidden || !['', '#', '#dashboard'].includes(location.hash)) return; // dashboard only const D = cache.dash = await api('/api/admin/dashboard'), n = iwNewN(D);
  if (iwLastNew >= 0 && n > iwLastNew) { toast(`⚡ ${n - iwLastNew} new instant win${n - iwLastNew > 1 ? 's' : ''}!`); try { const A = new (window.AudioContext || window.webkitAudioContext)(), o = A.createOscillator(), g = A.createGain(); o.connect(g); g.connect(A.destination); o.frequency.setValueAtTime(880, A.currentTime); o.frequency.setValueAtTime(1320, A.currentTime + 0.12); g.gain.setValueAtTime(0.08, A.currentTime); g.gain.exponentialRampToValueAtTime(0.001, A.currentTime + 0.45); o.start(); o.stop(A.currentTime + 0.5); } catch { } }
  iwLastNew = n; $('#iwAlert').innerHTML = iwAlertHTML(D); } catch { } }, 30e3);
// 🛡️ fairness check, prize fund tracker, voucher stock and top players
const tagChips = T => (T || []).length ? `<span class="ctag-row">${T.map(t => `<span class="ctag ${/check|refund|watch|block|warn/i.test(t) ? 'warn' : /vip|loyal|top/i.test(t) ? 'vip' : ''}">${esc(t)}</span>`).join('')}</span>` : '';
// ---------- 🎁 daily free game settings + results ----------
const DGN = [['vault', '🔐 The Vault'], ['wheel', '🎡 Grand Wheel'], ['duck', '🦆 Hook-a-Duck'], ['scratch', '🪙 Golden Scratch'], ['penny', '🎰 Penny Falls'], ['chest', '🏴‍☠️ Treasure Chests'], ['lights', '💡 Stop the Lights']];
async function vDailyGame() {
  const [s, d, cs] = await Promise.all([api('/api/admin/settings'), api('/api/admin/daily-game'), api('/api/admin/comps')]);
  const live = cs.filter(c => c.status === 'live'), P = (s.dgPrizes || []).slice(), money = p => p < 100 ? p + 'p' : gbp(p);
  const row = (x, i) => `<div class="dgp" data-dgr="${i}"><select data-dk>${[['credit', '💷 Credit'], ['ticket', '🎟️ Free ticket'], ['none', '✖ Try again tomorrow']].map(([v, l]) => `<option value="${v}" ${x.k === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <span class="dgp-v">${x.k === 'credit' ? `<input data-da type="number" min="0.01" step="0.01" value="${((x.amount || 10) / 100).toFixed(2)}" placeholder="£">` : x.k === 'ticket' ? `<span class="dgp-t"><input data-dq type="number" min="1" max="1000" value="${x.qty || 1}" title="How many tickets"><span>×</span><select data-dc>${live.map(c => `<option value="${c.id}" data-price="${c.price || 0}" ${x.compId === c.id ? 'selected' : ''}>${esc(c.title)} (${c.price < 100 ? c.price + 'p' : gbp(c.price)})</option>`).join('') || '<option value="">No live competitions</option>'}</select><em class="dgp-val"></em></span>` : '<em class="muted">nothing</em>'}</span>
    <input data-dw type="number" min="0" step="1" value="${x.w}" title="Chance weight"><b class="dgp-pc"></b><button type="button" class="btn ghost sm" data-ddel="${i}">✕</button></div>`;
  const today = d.days.find(x => x.day === d.today) || { paid: 0, tickets: 0, plays: 0, wins: 0, shares: 0 };
  $('#main').innerHTML = `<div class="ph"><h1 class="d">🎁 Daily free game</h1><a class="btn ghost" href="/#daily" target="_blank">View as customer ↗</a></div>
  <p class="muted" style="margin-top:-6px">One free go a day for registered customers. The prize is picked at random on the server before the animation starts, and never goes over your daily £ pot.</p>
  <div class="kpis" style="margin-bottom:14px"><div class="kpi"><small>Plays today</small><b>${today.plays}</b></div><div class="kpi"><small>Paid out today (credit + tickets)</small><b>${gbp(today.paid)}</b><em>of ${gbp(s.dgMax || 0)}</em></div><div class="kpi"><small>Free tickets today</small><b>${today.tickets}</b></div><div class="kpi"><small>Shares today</small><b>${today.shares}</b></div></div>
  <form class="card" id="dgf" style="max-width:860px"><div class="formgrid">
    <div class="full"><label class="switch"><input type="checkbox" id="dgOn" ${s.dgOn ? 'checked' : ''}> Daily free game is ON (shows on the homepage)</label></div>
    <div class="full"><label>Game</label><select id="dgGame">${[['schedule', '📅 Weekly schedule – a different game each day'], ...DGN.map(([v, l]) => [v, l + ' every day']), ['alternate', '🔁 Vault / Wheel alternating']].map(([v, l]) => `<option value="${v}" ${(s.dgGame || 'vault') === v ? 'selected' : ''}>${l}</option>`).join('')}</select><div class="hint">Today: <b>${(DGN.find(x => x[0] === d.game) || ['', d.game])[1]}</b></div>
      <div class="dgw ${s.dgGame === 'schedule' ? '' : 'hidden'}" id="dgWeek">${[1, 2, 3, 4, 5, 6, 0].map(k => `<label><span>${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][k]}</span><select data-dgday="${k}">${DGN.map(([v, l]) => `<option value="${v}" ${d.week[k] === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`).join('')}</div></div>
    <div><label>Most paid out per day (£) – credit + tickets</label><input id="dgMax" type="number" min="0" step="0.5" value="${(s.dgMax ?? 500) / 100}"><div class="hint">Free tickets count at their ticket price (e.g. 100 tickets at 1p = £1). Once the pot is used up, wins turn into “try again tomorrow”.</div></div>
    <div><label>To win, players must have spent at least (£)</label><input id="dgMin" type="number" min="0" step="0.5" value="${(s.dgMinSpend ?? 500) / 100}"><div class="hint">Real money (card/bank) on paid competitions. 0 = anyone can win. Shown in the game rules under the game.</div></div>
    <div><label>…in the last (days)</label><input id="dgDays" type="number" min="1" max="90" value="${s.dgSpendDays ?? 7}"></div>
    <div><label class="switch" style="margin-top:24px"><input type="checkbox" id="dgShare" ${s.dgShare !== false ? 'checked' : ''}> 📣 Share to the group = chance to win cash or credit</label><div class="hint">Everyone who plays can share. Each evening you pick one sharer at random below and choose the prize.</div></div>
    <div><label>Facebook group link (for sharing)</label><input id="dgGrp" value="${esc(s.dgGroupUrl || 'https://www.facebook.com/share/g/1E6pDqYm2k/')}"></div>
    <div class="full"><label>🧪 Test players (customer account emails, comma separated)</label><input id="dgTest" value="${esc(s.dgTesters || '')}" placeholder="you@example.com"><div class="hint">These accounts can play as many times as they like – even when the game is off – and see the wins, but no credit or tickets are given and nothing counts towards the pot. Log in on the site with that account, then test: ${DGN.map(([v, l]) => `<a href="/#daily-${v}" target="_blank">${l} ↗</a>`).join(' · ')}. Remove the email when you’re done.</div></div>
    <div class="full"><label>Prizes &amp; chances <small class="muted">(chance numbers are weights – they don’t need to add up to 100)</small></label><div id="dgRows"></div><button type="button" class="btn ghost sm" id="dgAdd" style="margin-top:8px">+ Add prize</button>
      <div class="hint" id="dgEst" style="margin-top:8px"></div></div>
  </div><div style="display:flex;justify-content:flex-end;margin-top:14px"><button class="btn">Save</button></div></form>
  <div class="card" style="margin-top:14px;max-width:860px"><h3>📣 Share draw</h3><p class="muted" style="margin-top:-4px;font-size:13px">Pick one person at random from everyone who shared that day, and choose what they win. Cash goes to their withdrawable cash balance, credit to their spend-only credit. They get an app notification and email.</p>
    ${(() => { const L = d.days.filter(x => x.shares && !x.drawn && !x.doubled); return L.length ? L.map(x => `<div class="sdraw" data-sday="${x.day}"><b>${x.day === d.today ? 'Today' : x.day}</b><span class="muted">${x.shares} sharer${x.shares > 1 ? 's' : ''}</span><select data-sk><option value="credit">Credit</option><option value="cash">Cash</option></select><input data-sa type="number" min="0.01" step="0.01" placeholder="£ amount"><button class="btn sm" type="button" data-sgo>🎲 Pick a winner</button></div>`).join('') : '<p class="muted">Nobody waiting – shares will appear here.</p>'; })()}</div>
  <div class="card" style="margin-top:14px;max-width:860px"><h3>📅 Last 14 days</h3>${d.days.length ? `<div class="tw"><table class="t"><thead><tr><th>Day</th><th>Plays</th><th>Winners</th><th>Paid out</th><th>Tickets</th><th>Shares</th><th>Share draw</th></tr></thead><tbody>${d.days.map(x => `<tr><td>${x.day === d.today ? '<b>Today</b>' : x.day}</td><td>${x.plays}</td><td>${x.wins}</td><td>${gbp(x.paid)}</td><td>${x.tickets}</td><td>${x.shares}</td><td>${x.drawn ? `${esc(x.drawn.name)} <small class="muted">${gbp(x.drawn.amount)} ${x.drawn.kind}</small>` : x.doubled ? `${esc(x.doubled.name)} <small class="muted">${esc(x.doubled.what)}</small>` : x.shares ? '<small class="muted">not drawn</small>' : '–'}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">No plays yet.</p>'}</div>`;
  $$('[data-sgo]').forEach(bt => bt.onclick = () => { const r = bt.closest('[data-sday]'), day = r.dataset.sday, kind = r.querySelector('[data-sk]').value, amount = Math.round((parseFloat(r.querySelector('[data-sa]').value) || 0) * 100);
    if (!amount) return toast('Enter the prize amount', true);
    confirmDlg('Pick the share draw winner', `<p>Pick one random sharer from <b>${day}</b> to win <b>${gbp(amount)} ${kind}</b>? This can’t be undone.</p>`, '🎲 Pick winner', async () => { try { const w = await api('/api/admin/daily-game/draw', { day, kind, amount }); toast(`🎉 ${w.name}${w.town ? ', ' + w.town : ''} won ${gbp(amount)} ${kind} (from ${w.of} sharers)`); vDailyGame(); } catch (e) { toast(e.message, true); } }); });
  $('#dgGame').onchange = () => $('#dgWeek').classList.toggle('hidden', $('#dgGame').value !== 'schedule');
  const read = () => $$('[data-dgr]').map(r => { const k = r.querySelector('[data-dk]').value; return { k, amount: k === 'credit' ? Math.round((parseFloat((r.querySelector('[data-da]') || {}).value) || 0) * 100) : undefined, compId: k === 'ticket' ? (r.querySelector('[data-dc]') || {}).value : undefined, qty: k === 'ticket' ? Math.max(1, +(r.querySelector('[data-dq]') || {}).value || 1) : undefined, w: +r.querySelector('[data-dw]').value || 0 }; });
  const draw = L => { $('#dgRows').innerHTML = L.map(row).join(''); calc(); };
  const calc = () => { const L = read(), tot = L.reduce((a, x) => a + x.w, 0) || 1; $$('[data-dgr]').forEach((r, i) => r.querySelector('.dgp-pc').textContent = Math.round(L[i].w / tot * 1000) / 10 + '%');
    const tv = (x, r) => { const o = r && r.querySelector('[data-dc]'); const pr = o && o.selectedOptions[0] ? +o.selectedOptions[0].dataset.price || 0 : 0; return (x.qty || 1) * pr; };
    $$('[data-dgr]').forEach((r, i) => { const v = r.querySelector('.dgp-val'); if (v) v.textContent = '= ' + money(tv(L[i], r)); });
    const rows = $$('[data-dgr]'), avg = L.reduce((a, x, i) => a + (x.k === 'credit' ? x.amount : x.k === 'ticket' ? tv(x, rows[i]) : 0) * x.w / tot, 0), mx = Math.round((parseFloat($('#dgMax').value) || 0) * 100);
    const big = L.map((x, i) => x.k === 'credit' ? x.amount : x.k === 'ticket' ? tv(x, rows[i]) : 0).some(v => v > mx);
    $('#dgEst').innerHTML = `${big ? '<b style="color:#ffb347">⚠️ A prize is worth more than the whole daily pot, so it can never be won – lower it or raise the pot.</b><br>' : ''}Average paid out per play ≈ <b>${money(Math.round(avg))}</b> · the £${(mx / 100).toFixed(2)} pot lasts about <b>${avg ? Math.floor(mx / avg) : '∞'}</b> plays a day before everyone else gets “try again”.`; };
  draw(P.length ? P : [{ k: 'credit', amount: 10, w: 50 }, { k: 'none', w: 50 }]);
  $('#dgRows').addEventListener('change', e => { if (e.target.matches('[data-dk]')) { const L = read(); draw(L); } else calc(); }); $('#dgRows').addEventListener('input', calc); $('#dgMax').addEventListener('input', calc);
  $('#dgRows').addEventListener('click', e => { const b = e.target.closest('[data-ddel]'); if (!b) return; const L = read(); L.splice(+b.dataset.ddel, 1); draw(L); });
  $('#dgAdd').onclick = () => { const L = read(); L.push({ k: 'credit', amount: 20, w: 10 }); draw(L); };
  $('#dgf').onsubmit = async e => { e.preventDefault(); const L = read().filter(x => x.w > 0);
    if (L.some(x => x.k === 'ticket' && !x.compId)) return toast('Pick a competition for each free ticket prize', true);
    try { await api('/api/admin/settings', { dgOn: $('#dgOn').checked, dgGame: $('#dgGame').value, dgWeek: Object.fromEntries($$('[data-dgday]').map(x => [x.dataset.dgday, x.value])), dgMax: Math.round((parseFloat($('#dgMax').value) || 0) * 100), dgShare: $('#dgShare').checked, dgTesters: $('#dgTest').value, dgGroupUrl: $('#dgGrp').value, dgMinSpend: Math.round((parseFloat($('#dgMin').value) || 0) * 100), dgSpendDays: +$('#dgDays').value, dgPrizes: L }); toast('Saved'); vDailyGame(); } catch (er) { toast(er.message, true); } };
}
async function vInsights() {
  const d = await api('/api/admin/insights'), pct = x => Math.round(x * 10) / 10, odds = p => p >= 0.5 ? 'very normal' : p >= 0.1 ? 'normal' : p >= 0.02 ? 'a bit lucky' : p >= 0.005 ? 'unusual' : 'very unusual – check it';
  const compCard = c => { const ahead = c.won - c.expected, warn = c.sold > 0 && c.chance < 0.02, fundUsed = c.fund ? (c.paid + c.owed) / c.fund * 100 : 0;
    return `<div class="card ins-c ${warn ? 'warn' : ''}"><div class="ins-h"><b>${esc(c.title)}</b><span class="st ${c.status === 'live' ? 'confirmed' : 'pending'}">${c.status}</span></div>
      <div class="ins-g"><div><small>Sold</small><b>${c.sold.toLocaleString('en-GB')}</b><em>${pct(c.pct)}% of ${c.totalTickets.toLocaleString('en-GB')}</em></div>
        <div><small>Instant wins</small><b>${c.won} <i>won</i></b><em>expected about ${c.expected}</em></div>
        <div class="${warn ? 'bad' : 'ok'}"><small>Fairness</small><b>${!c.sold ? '⏳ no sales yet' : (warn ? '⚠️ ' : '✅ ') + odds(c.chance)}</b><em>${!c.sold ? 'check once tickets sell' : c.won > c.expected ? `${Math.round(c.chance * 1000) / 10}% chance of ${c.won}+ wins this early` : 'at or below what’s expected'}</em></div></div>
      <div class="ins-fund"><div class="ins-bar"><i class="p" style="width:${c.taken ? Math.min(100, c.paid / Math.max(c.taken, c.fund) * 100) : 0}%"></i></div>
        <div class="ins-g"><div><small>Taken</small><b>${gbp(c.taken)}</b></div><div><small>Paid out</small><b>${gbp(c.paid)}</b></div><div><small>Owed / to choose</small><b>${gbp(c.owed)}</b></div><div><small>Prize fund left</small><b>${gbp(c.left)}</b><em>of ${gbp(c.fund)}</em></div></div>
        <p class="muted" style="font-size:12.5px;margin:6px 0 0">${c.taken >= c.paid + c.owed ? `✅ On track – takings cover what’s been won so far (${Math.round(fundUsed)}% of the prize fund gone at ${Math.round(c.pct)}% sold).` : `⚠️ Wins so far (${gbp(c.paid + c.owed)}) are more than takings (${gbp(c.taken)}). Normal early on with big prizes – it evens out as it sells.`}</p></div>
      ${c.flagged.length ? `<div class="ins-flag"><b>🚩 Players winning far more than their tickets suggest</b>${c.flagged.map(f => `<div>${f.userId ? `<a href="#customer-${f.userId}">${esc(f.name)}</a>` : esc(f.name)} – <b>${f.wins} wins</b> from ${f.tickets} ticket${f.tickets > 1 ? 's' : ''} (expected ${f.expected}) · ${(f.chance * 100).toFixed(2)}% chance · won ${gbp(f.value)}</div>`).join('')}<small class="muted">Usually still luck – check their orders were paid and their account looks genuine before paying out.</small></div>` : ''}</div>`; };
  $('#main').innerHTML = `<div class="ph"><h1 class="d">🛡️ Fairness & prize fund</h1></div>
    <p class="muted" style="margin-top:-6px">Wins are random, so short streaks happen. This shows whether what’s been won so far is normal for how many tickets have sold, and flags anyone winning far more than their ticket count suggests.</p>
    ${d.comps.length ? d.comps.map(compCard).join('') : '<div class="card"><p class="muted">No instant-win competitions yet.</p></div>'}
    <div class="card" style="margin-top:14px"><h3>🎁 Voucher & prize stock</h3><p class="muted" style="font-size:13px;margin-top:-4px">Vouchers and items in your instant-win competitions, by partner.</p>
      ${d.vouchers.length ? `<div class="tw"><table class="t"><thead><tr><th>Partner</th><th>Donated</th><th>Won</th><th>Took cash</th><th>To send</th><th>Sent</th><th>Left</th></tr></thead><tbody>${d.vouchers.map((v, i) => `<tr ${i >= 10 ? 'class="vmore" hidden' : ''}><td><b>${esc(v.partner)}</b> <small class="muted">${gbp(v.value)}</small></td><td>${v.donated}</td><td>${v.won}</td><td>${v.tookCash}</td><td>${v.toSend ? `<b style="color:var(--orange)">${v.toSend}</b>` : 0}</td><td>${v.sent}</td><td><b>${v.donated - v.won}</b></td></tr>`).join('')}</tbody></table></div>${d.vouchers.length > 10 ? `<button class="btn ghost sm" type="button" onclick="document.querySelectorAll('.vmore').forEach(r=>r.hidden=false);this.remove()" style="margin-top:8px">Show all ${d.vouchers.length} partners</button>` : ''}` : '<p class="muted">No voucher prizes yet.</p>'}</div>
    <div class="card" style="margin-top:14px"><h3>👑 Top players – ${esc(d.month)}</h3><p class="muted" style="font-size:13px;margin-top:-4px">Your biggest spenders this month – worth a thank-you (free ticket or bonus credit).</p>
      ${d.top.length ? `<div class="ins-top">${d.top.map((x, i) => `<div class="ins-tp"><span class="rk">${i + 1}</span><div><a href="#customer-${x.userId}"><b>${esc(x.name)}</b></a> ${tagChips(x.tags)}<small>${esc(x.town)} · ${x.orders} order${x.orders > 1 ? 's' : ''} · ${x.tickets.toLocaleString('en-GB')} tickets</small></div><b>${gbp(x.spent)}</b>${x.phone ? `<a class="btn ghost sm" href="https://wa.me/${x.phone.replace(/\D/g, '').replace(/^0/, '44')}" target="_blank" rel="noopener">WhatsApp</a>` : ''}</div>`).join('')}</div>` : '<p class="muted">No orders this month yet.</p>'}</div>`;
}
async function vIwWins() {
  try { localStorage.setItem('iwSeen', new Date().toISOString()); } catch { } iwLastNew = 0; const al = $('#iwAlert'); if (al) al.innerHTML = '';
  const L = await api('/api/admin/instant-winners');
  const ST = { topay: ['💷 To pay out', 'topay'], paid: ['✅ Paid out', 'paid'], auto: ['⚡ Paid automatically', 'auto'], waiting: ['⏳ Not revealed yet', 'wait'], choose: ['🤔 Choosing prize', 'wait'] };
  let f = L.some(x => x.state === 'topay') ? 'topay' : 'all', q = '', cf = '';
  const comps = [...new Map(L.map(x => [x.compId, x.comp]))];
  const val = x => x.cash || x.value || 0;
  // orange = the winner hasn't chosen / played yet · green = chosen or paid, saying what · red = you need to send it
  const badge = x => {
    if (x.state === 'waiting') return { c: 'or', t: '⏳ Not revealed yet', how: 'Winner hasn’t played this ticket yet (revealed and emailed automatically after 1 hour)' };
    if (x.state === 'choose') return { c: 'or', t: '🟠 Not chosen yet', how: x.alt ? `Deciding: the prize or ${gbp(x.alt)} cash` : 'Deciding: cash or free tickets' };
    if (x.choice === 'prize') return x.state === 'paid' ? { c: 'gr done', t: '✅ Chose the PRIZE · sent', how: `Sent ${x.paid ? dt(x.paid.at) + (x.paid.note ? ' · ' + x.paid.note : '') : ''}` } : { c: 'gr act', t: '✅ Chose the PRIZE', how: '👉 Send it to them, then tap Mark sent' };
    if (x.choice === 'cash') return { c: 'gr', t: `✅ Chose ${gbp(x.altCash || x.cash)} CASH`, how: 'Paid into their cash balance – nothing to do' };
    if (x.choice === 'tickets') return { c: 'gr', t: '✅ Chose FREE TICKETS', how: 'Added to their entries – nothing to do' };
    if (x.state === 'auto') return { c: 'gr', t: `✅ ${x.credit ? 'Credit' : 'Cash'} paid automatically`, how: x.credit ? 'Added to their site credit – nothing to do' : 'Added to their cash balance – nothing to do' };
    if (x.state === 'paid') return { c: 'gr done', t: '✅ Paid / sent', how: x.paid ? `${dt(x.paid.at)} · ${x.paid.by}${x.paid.note ? ' · ' + x.paid.note : ''}` : '' };
    return { c: 'rd', t: '🚚 To send / pay', how: x.how }; };
  const draw = () => {
    const n = k => L.filter(x => x.state === k).length, topay = L.filter(x => x.state === 'topay');
    const rows = L.filter(x => (f === 'all' || x.state === f) && (!cf || x.compId === cf) && (!q || (x.name + ' ' + x.email + ' ' + x.prize + ' ' + x.ticket + ' ' + x.comp).toLowerCase().includes(q)));
    $('#main').innerHTML = `<div class="ph"><h1 class="d">⚡ Instant winners</h1><div class="muted">${L.length} instant win${L.length === 1 ? '' : 's'} so far · ${gbp(L.reduce((a, x) => a + val(x), 0))} in prizes</div></div>
    ${topay.length ? `<div class="iw-alert"><b>💷 ${topay.length} instant winner${topay.length > 1 ? 's' : ''} to pay out</b><span>${gbp(topay.reduce((a, x) => a + val(x), 0))} · these prizes are not added to their balance automatically – send them, then press <b>Mark paid</b></span><button class="btn sm" data-f="topay">Show them</button></div>` : '<div class="iw-alert ok"><b>✅ Nobody is waiting for a payout</b><span>Cash and credit wins are added to the winner’s balance automatically.</span></div>'}
    <div class="kpis"><div class="kpi"><small>To pay out</small><b style="color:${topay.length ? 'var(--orange)' : 'var(--green)'}">${topay.length}</b><span>${gbp(topay.reduce((a, x) => a + val(x), 0))}</span></div><div class="kpi"><small>Paid out by you</small><b>${n('paid')}</b></div><div class="kpi"><small>Paid automatically</small><b>${n('auto')}</b><span>cash / credit / tickets</span></div><div class="kpi"><small>Waiting on the winner</small><b>${n('waiting') + n('choose')}</b><span>not played / choosing</span></div></div>
    <div class="card"><div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:12px">${[['all', 'All'], ['topay', '🚚 To send'], ['choose', '🟠 Not chosen yet'], ['waiting', '⏳ Not revealed'], ['auto', '✅ Automatic'], ['paid', '✅ Sent / paid']].map(([k, l]) => `<button class="btn sm ${f === k ? '' : 'ghost'}" data-f="${k}">${l}${k !== 'all' ? ` (${n(k)})` : ''}</button>`).join('')}
      <select id="iwC" style="max-width:220px"><option value="">All competitions</option>${comps.map(([id, t]) => `<option value="${id}" ${cf === id ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select><input id="iwQ" placeholder="Search name, email, prize…" value="${esc(q)}" style="max-width:240px"></div>
      ${rows.length ? `<div class="iwc-list">${rows.map(x => { const b = badge(x); return `<div class="iwc ${b.c}">
        <div class="iwc-top"><span class="iwc-b">${b.t}</span><small>${ago(x.at)}</small></div>
        <div class="iwc-p"><span class="iwc-ic">${x.icon && !/^(\/|data:)/.test(x.icon) ? esc(x.icon) : '🎁'}</span><div><b>${esc(x.prize)}</b><small>${x.cash ? gbp(x.cash) + (x.credit ? ' credit' : ' cash') : x.value ? 'worth ' + gbp(x.value) : ''}${x.alt ? ` · cash option ${gbp(x.alt)}` : ''}</small></div></div>
        <div class="iwc-w"><span>${x.userId ? `<a href="#customer-${x.userId}">${esc(x.name)}</a>` : `<b>${esc(x.name)}</b> <small>(no account)</small>`} ${tagChips(x.tags)}</span><small>${esc([x.town, x.email, x.phone].filter(Boolean).join(' · '))}</small><small>${esc(x.comp)} · ticket #${x.ticket}</small>${x.withdrawPending ? `<a href="#payouts" class="iw-wd">💷 ${gbp(x.withdrawPending)} withdrawal waiting</a>` : ''}${x.phone ? `<span class="iwc-ct"><a class="btn ghost sm" href="https://wa.me/${String(x.phone).replace(/\D/g, '').replace(/^0/, '44')}?text=${encodeURIComponent(`Hi ${String(x.name).split(' ')[0]}, congratulations on winning ${x.prize} with Sheppey Elite Raffles! 🎉`)}" target="_blank" rel="noopener">💬 WhatsApp</a><a class="btn ghost sm" href="tel:${String(x.phone).replace(/\s/g, '')}">📞 Call</a>${x.email ? `<a class="btn ghost sm" href="mailto:${esc(x.email)}">✉️ Email</a>` : ''}</span>` : ''}</div>
        <div class="iwc-a"><span>${esc(b.how)}</span><button class="btn ghost sm" data-fbwin="${x.compId}|${x.ticket}" title="Make a winner post for Facebook">📣</button>${x.state === 'topay' ? `<button class="btn sm" data-pay="${x.compId}|${x.ticket}">${x.choice === 'prize' || !x.cash ? '✔ Mark sent' : '✔ Mark paid'}</button>` : x.state === 'paid' ? `<button class="btn ghost sm" data-unpay="${x.compId}|${x.ticket}">Undo</button>` : ''}</div></div>`; }).join('')}</div>` : '<p class="muted">Nothing here.</p>'}
      <p class="hint">Cash and credit prizes are added to the winner’s balance the moment they’re revealed (they withdraw it under <a href="#payouts">Payouts</a>). Anything else – a physical prize, a voucher, or cash for a winner without an account – shows here as <b>🚚 To send</b> until you mark it sent. <b>🟠 Orange</b> = the winner hasn’t chosen yet · <b>✅ Green</b> = chosen (and what they chose) or paid.</p></div>`;
    $$('[data-f]').forEach(b => b.onclick = () => { f = b.dataset.f; draw(); });
    $('#iwC').onchange = e => { cf = e.target.value; draw(); };
    $('#iwQ').oninput = e => { q = e.target.value.toLowerCase(); const pos = e.target.selectionStart; draw(); const i = $('#iwQ'); i.focus(); i.setSelectionRange(pos, pos); };
    $$('[data-pay]').forEach(b => b.onclick = () => { const [cid, t] = b.dataset.pay.split('|'), x = L.find(z => z.compId === cid && z.ticket === +t);
      confirmDlg(x.choice === 'prize' || !x.cash ? 'Mark as sent' : 'Mark as paid', `<p><b>${esc(x.name)}</b> – ${esc(x.prize)} (${esc(x.comp)} #${x.ticket})</p><label>How did it go out?</label><div class="iwn-chips">${['📮 Posted', '🤝 Collected', '📧 Emailed code', '🏪 Handed over in store', '🏦 Bank transfer'].map(t => `<button type="button" class="btn ghost sm" data-iwnote="${t}">${t}</button>`).join('')}</div><label>Note (tracking number, voucher code, who collected…)</label><input id="iwN" placeholder="">`, x.choice === 'prize' || !x.cash ? 'Mark sent' : 'Mark paid', async () => { const note = $('#iwN').value; await api(`/api/admin/instantpay/${cid}/${t}`, { paid: true, note }); toast('Marked as paid'); x.state = 'paid'; x.paid = { at: new Date().toISOString(), by: 'you', note }; draw(); }); });
    $$('[data-fbwin]').forEach(b => b.onclick = () => { const [cid, t] = b.dataset.fbwin.split('|'); fbOpen(fbFromWin(L.find(z => z.compId === cid && z.ticket === +t))); });
    if (!window._iwNoteOn) window._iwNoteOn = 1, document.addEventListener('click', e => { const c = e.target.closest('[data-iwnote]'); if (!c) return; const i = $('#iwN'); if (!i) return; const t = c.dataset.iwnote; i.value = i.value.startsWith(t) ? i.value : t + (i.value ? ' – ' + i.value : ''); i.focus(); });
    $$('[data-unpay]').forEach(b => b.onclick = async () => { const [cid, t] = b.dataset.unpay.split('|'), x = L.find(z => z.compId === cid && z.ticket === +t); await api(`/api/admin/instantpay/${cid}/${t}`, { paid: false }); x.state = 'topay'; x.paid = null; draw(); });
  };
  draw();
}
async function vPayouts() {
  const [ws, users] = await Promise.all([api('/api/admin/withdrawals'), api('/api/admin/users')]);
  const pend = ws.filter(w => w.status === 'pending'), done = ws.filter(w => w.status !== 'pending').slice(0, 50), ids = users.filter(u => u.idStatus === 'pending');
  $('#main').innerHTML = `<div class="ph"><h1 class="d">Payouts &amp; ID</h1></div>
  <div class="card" style="margin-bottom:14px"><h3>💷 Withdrawals to pay <span class="muted" style="font-size:13px">${pend.length ? gbp(pend.reduce((a, w) => a + w.amount, 0)) + ' total' : ''}</span></h3>
    ${pend.length ? `<div class="tw"><table class="t"><thead><tr><th>Customer</th><th>Amount</th><th>Pay to</th><th>ID</th><th></th></tr></thead><tbody>${pend.map(w => `<tr><td><a href="#customer-${w.userId}" style="color:var(--text);font-weight:800">${esc(w.name)}</a><br><small class="muted">${dt(w.at)}</small></td><td><b>${gbp(w.amount)}</b></td><td>${esc(w.payoutName)} · ****${esc(w.payoutLast4)} <button class="btn ghost sm" data-reveal="${w.userId}">Bank details</button></td><td><span class="st ${w.idStatus === 'verified' ? 'confirmed' : 'pending'}">${w.idStatus}</span></td>
      <td style="text-align:right;white-space:nowrap"><button class="btn sm" data-wpaid="${w.id}" data-amt="${gbp(w.amount)}">Mark paid</button> <button class="btn ghost sm" data-wrej="${w.id}">Return</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">No withdrawals waiting. 🎉</p>'}
    <p class="hint">Pay by bank transfer from your account, then press <b>Mark paid</b>. Bank details are encrypted – viewing them is logged.</p></div>
  <div class="card" style="margin-bottom:14px"><h3>🪪 ID documents to check</h3>${ids.length ? `<table class="t">${ids.map(u => `<tr><td><a href="#customer-${u.id}" style="color:var(--text);font-weight:800">${esc(u.first)} ${esc(u.last)}</a><br><small class="muted">${esc(u.address.town)} · joined ${dt(u.createdAt)}</small></td><td style="text-align:right"><a class="btn sm" href="#customer-${u.id}">Review</a></td></tr>`).join('')}</table>` : '<p class="muted">Nothing to check.</p>'}</div>
  <div class="card"><h3>History</h3>${done.length ? `<table class="t">${done.map(w => `<tr><td>${esc(w.name)}</td><td>${gbp(w.amount)}</td><td><span class="st ${w.status === 'paid' ? 'confirmed' : 'expired'}">${w.status}</span>${w.note ? ` <small class="muted">${esc(w.note)}</small>` : ''}</td><td class="muted">${dt(w.paidAt || w.at)}</td></tr>`).join('')}</table>` : '<p class="muted">—</p>'}</div>`;
}
// ================= APP & NOTIFICATIONS =================
async function vApp(preComp) {
  const [a, comps] = await Promise.all([api('/api/admin/app'), api('/api/admin/comps')]);
  const pc = preComp ? comps.find(c => c.id === preComp) : null;
  const fb = a.facebookUrl, grp = a.facebookGroupName || 'Facebook group';
  $('#main').innerHTML = `<div class="ph"><h1 class="d">App &amp; notifications</h1></div>
  <div class="kpis"><div class="kpi"><small>App downloads</small><b>${a.installs}</b><span>${a.installedUsers} logged-in customers</span></div><div class="kpi"><small>Notifications on</small><b style="color:var(--green)">${a.pushSubs}</b><span>devices · ${a.pushUsers.length} customers</span></div></div>
  <div class="cards2">
    <div class="card"><h3>📣 Send a notification</h3>${a.canPush ? '' : '<div class="warn" style="margin-bottom:10px">Push sending works on your live server (it isn’t available in the demo).</div>'}
      <div class="row" style="gap:6px;margin-bottom:10px"><button type="button" class="btn ghost sm" data-tpl="full">🎉 Draw full – going live</button><button type="button" class="btn ghost sm" data-tpl="live">🔴 Going live at…</button><button type="button" class="btn ghost sm" data-tpl="free">🎁 New free draw</button></div>
      <form id="pf"><label>Send to</label><select id="pA"><option value="all">Everyone with notifications on</option>${comps.filter(c => c.status !== 'hidden').map(c => `<option value="${c.id}" ${pc && pc.id === c.id ? 'selected' : ''}>Only people who entered: ${esc(c.title)}</option>`).join('')}</select>
      <div id="pLive" class="live-box hidden"><b>🔴 Going live</b><div class="formgrid" style="margin-top:6px"><div><label>Live at</label><input id="pAt" type="datetime-local"></div><div><label>Link (your Facebook live or group)</label><input id="pLink" placeholder="https://www.facebook.com/…" value="${esc(fb || '')}"></div></div>
        <label class="switch" style="margin-top:8px"><input type="checkbox" id="pRem" checked> Send a reminder automatically when it starts</label><div class="hint">The time also shows as a countdown on the homepage.</div></div>
      <label>Title</label><input id="pT" maxlength="60" placeholder="🔴 We're live!"><label>Message</label><textarea id="pB" rows="3" maxlength="160" placeholder="Drawing the £1,000 cash now – join the live chat"></textarea>
      <label id="pUl">Opens</label><select id="pU">${fb ? `<option value="${esc(fb)}">The ${esc(grp)} (Facebook)</option>` : ''}<option value="/">Home page</option><option value="/#competitions">Competitions</option><option value="/#games">Live games</option><option value="/#winners">Winners</option>${pc ? `<option value="/#comp-${pc.id}" selected>${esc(pc.title)}</option>` : ''}</select>
      <button class="btn block" style="margin-top:12px">Send to ${a.pushSubs} device${a.pushSubs === 1 ? '' : 's'}</button><div class="err" id="pErr"></div></form>
      <p class="hint">Customers are also notified automatically when you go live, when their order is confirmed, when they win and when a withdrawal is paid.</p></div>
    <div class="card"><h3>🔔 Customers with notifications on</h3>${a.pushUsers.length ? `<table class="t">${a.pushUsers.map(u => `<tr><td><a href="#customer-${u.id}" style="color:var(--text);font-weight:700">${esc(u.name)}</a></td><td class="muted">${esc(u.town)}</td></tr>`).join('')}</table>` : '<p class="muted">Nobody yet.</p>'}</div>
  </div>
  <div class="card"><h3>📱 Recent downloads</h3>${a.recentInstalls.length ? `<table class="t">${a.recentInstalls.map(i => `<tr><td>${i.user ? `<a href="#customer-${i.user.id}" style="color:var(--text);font-weight:700">${esc(i.user.name)}</a>` : '<span class="muted">Not logged in</span>'}</td><td>${esc(i.platform || '')}</td><td class="muted">${dt(i.at)}</td></tr>`).join('')}</table>` : '<p class="muted">No downloads yet.</p>'}</div>`;
  const pad = n => String(n).padStart(2, '0'), localISO = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const atTxt = () => { const v = $('#pAt').value; if (!v) return ''; const d = new Date(v), today = new Date().toDateString() === d.toDateString(); return (today ? 'tonight at ' : d.toLocaleDateString('en-GB', { weekday: 'long' }) + ' at ') + d.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit' }).replace(':00', '').replace(' ', ''); };
  let mode = '';
  const fill = () => { const t = comps.find(c => c.id === $('#pA').value), nm = t ? t.title : 'the draw';
    if (mode === 'full') { $('#pT').value = `🎉 ${nm.slice(0, 40)} is FULL!`.slice(0, 60); $('#pB').value = `We're drawing it LIVE ${atTxt()} in the ${grp} – tap to join us and watch who wins! 🍀`.replace('  ', ' ').slice(0, 160); }
    if (mode === 'live') { $('#pT').value = `🔴 LIVE ${atTxt()}`.slice(0, 60); $('#pB').value = `${t ? nm + ' – ' : ''}we're drawing live ${atTxt()} in the ${grp}. Tap to join!`.slice(0, 160); } };
  const tpl = k => { const t = comps.find(c => c.id === $('#pA').value), nm = t ? t.title : 'the draw'; mode = k;
    $('#pLive').classList.toggle('hidden', k !== 'full' && k !== 'live'); $('#pU').closest('label') ; $('#pU').classList.toggle('hidden', k === 'full' || k === 'live'); $('#pUl').classList.toggle('hidden', k === 'full' || k === 'live');
    if ((k === 'full' || k === 'live') && !$('#pAt').value) { const d = new Date(Date.now() + 3600e3); d.setMinutes(d.getMinutes() < 30 ? 30 : 60, 0, 0); $('#pAt').value = localISO(d); }
    if (k === 'full' || k === 'live') fill();
    if (k === 'free') { $('#pT').value = '🎁 New FREE draw – app only'; $('#pB').value = `${t ? nm + ' – ' : ''}grab your free entries in the app before they\'re gone!`.slice(0, 160); $('#pU').value = t ? '/#comp-' + t.id : '/#free'; if (t && !$$('#pU option').some(o => o.value === '/#comp-' + t.id)) { $('#pU').insertAdjacentHTML('beforeend', `<option value="/#comp-${t.id}">${esc(t.title)}</option>`); $('#pU').value = '/#comp-' + t.id; } } };
  $$('[data-tpl]').forEach(b => b.onclick = () => tpl(b.dataset.tpl));
  $('#pAt').addEventListener('change', fill); $('#pA').addEventListener('change', () => mode && fill());
  if (pc) tpl(['soldout', 'ended'].includes(pc.status) ? 'full' : pc.type === 'free' ? 'free' : 'live');
  $('#pf').onsubmit = async e => { e.preventDefault(); $('#pErr').textContent = ''; try { const r = await api('/api/admin/push', { title: $('#pT').value, body: $('#pB').value, url: mode === 'full' || mode === 'live' ? ($('#pLink').value.trim() || '/') : $('#pU').value, audience: $('#pA').value === 'all' ? 'all' : 'entrants', compId: $('#pA').value,
        ...(mode === 'full' || mode === 'live' ? { liveAt: $('#pAt').value ? new Date($('#pAt').value).toISOString() : null, remind: $('#pRem').checked, liveTitle: (comps.find(c => c.id === $('#pA').value) || {}).title } : {}) }); toast(`Sent to ${r.sent} device${r.sent === 1 ? '' : 's'}`); } catch (er) { $('#pErr').textContent = er.message; } };
}

// ================= DONATIONS =================
async function vDonations() {
  const list = (await api('/api/admin/comps')).filter(c => c.charityName && c.charityAmount);
  const done = list.filter(c => c.charityPaid), due = list.filter(c => !c.charityPaid);
  const sum = l => l.reduce((x, c) => x + c.charityAmount, 0);
  const row = c => `<tr><td><div class="mini"><div class="th" style="${img(c.image)}"></div><div><b>${esc(c.title)}</b><br><small class="muted">${c.status}${c.unlimited ? '' : ' · ' + c.pct + '% sold'}</small></div></div></td>
    <td><b>${gbp(c.charityAmount)}</b><br><small class="muted">${esc(c.charityName)}</small></td>
    <td>${c.charityPaid ? '<span class="st confirmed">Donated</span>' : ['soldout', 'ended', 'drawing', 'drawn'].includes(c.status) ? '<span class="st pending">Due now</span>' : '<span class="badge2 b-hidden">Pledged</span>'}</td>
    <td style="text-align:right"><button class="btn ${c.charityPaid ? 'ghost' : ''} sm" data-don="${c.id}">${c.charityPaid ? 'Edit' : 'Record donation'}</button></td></tr>`;
  const CH = await api('/api/admin/charity');
  $('#main').innerHTML = `<div class="ph"><h1 class="d">Charity</h1><a class="btn ghost" href="./#charity" target="_blank" rel="noopener">View charity page ↗</a></div>
    <div class="kpis" style="grid-template-columns:repeat(3,1fr)"><div class="kpi"><small>Donated</small><b style="color:var(--green)">${gbp(sum(done))}</b><span>${done.length} donation${done.length === 1 ? '' : 's'}</span></div>
      <div class="kpi"><small>Due now</small><b style="color:var(--orange)">${gbp(sum(due.filter(c => ['soldout', 'ended', 'drawing', 'drawn'].includes(c.status))))}</b><span>sold out, not yet recorded</span></div>
      <div class="kpi"><small>Pledged</small><b>${gbp(sum(due))}</b><span>on unfinished competitions</span></div></div>
    <p class="muted">Add a charity and amount when you create a competition. Once you've paid it, press <b>Record donation</b> and add a photo – a screenshot of the payment or a picture of you handing it over. It then shows on the public Charity page and adds to the totaliser.</p>
    <div class="card tw" style="padding:0">${list.length ? `<table class="t"><thead><tr><th>Competition</th><th>Donation</th><th>Status</th><th></th></tr></thead><tbody>${[...due, ...done].map(row).join('')}</tbody></table>` : '<p class="muted" style="padding:20px;margin:0">No competitions have a charity donation yet – add one in Competitions → Edit.</p>'}</div>`;
  cache.donComps = list;
  const ST = { new: ['New', 'pending'], shortlisted: ['Shortlisted', 'b-hidden'], added: ['On our list', 'confirmed'], declined: ['Declined', 'expired'] };
  $('#main').insertAdjacentHTML('beforeend', `<div class="cards2" style="margin-top:14px">
    <div class="card"><h3>💡 Suggestions from customers <span class="muted" style="font-size:13px">${(CH.groups || []).reduce((a, g) => a + g.count, 0)}</span></h3>
      ${CH.groups.length ? CH.groups.map(g => `<div class="sg"><div class="sg-top"><b>${esc(g.charity)}</b><span class="st ${ST[g.status][1]}">${ST[g.status][0]}</span><em>${g.count} vote${g.count > 1 ? 's' : ''}</em></div>
        <small class="muted">📍 ${esc(g.towns.slice(0, 5).join(', '))}${g.towns.length > 5 ? '…' : ''}</small>
        <details><summary>Who suggested it</summary>${g.list.map(x => `<div class="sg-one"><b>${esc(x.name)}</b> <small class="muted">${esc(x.town)} · ${dt(x.at)}</small>${x.reason ? `<p>${esc(x.reason)}</p>` : ''}</div>`).join('')}</details>
        <div class="row" style="margin-top:6px">${g.status !== 'added' ? `<button class="btn sm" data-sg="${esc(g.key)}" data-st="added" data-name="${esc(g.charity)}" data-town="${esc(g.towns[0] || '')}">➕ Add to our charities</button>` : ''}${g.status === 'new' ? `<button class="btn ghost sm" data-sg="${esc(g.key)}" data-st="shortlisted">Shortlist</button>` : ''}${g.status !== 'declined' && g.status !== 'added' ? `<button class="btn ghost sm" data-sg="${esc(g.key)}" data-st="declined">Decline</button>` : ''}${g.status === 'declined' ? `<button class="btn ghost sm" data-sg="${esc(g.key)}" data-st="new">Undo</button>` : ''}</div></div>`).join('') : '<p class="muted">No suggestions yet – customers can suggest charities on the Charity page.</p>'}</div>
    <div class="card"><h3>❤️ Our charities</h3><p class="muted" style="margin-top:-4px">These show on the Charity page and appear as options when you add a charity to a prize.</p>
      ${(CH.charities || []).length ? `<table class="t">${CH.charities.map(x => `<tr><td><b>${esc(x.name)}</b>${x.town ? `<br><small class="muted">📍 ${esc(x.town)}</small>` : ''}</td><td style="text-align:right"><button class="btn ghost sm" data-chrm="${esc(x.name)}">Remove</button></td></tr>`).join('')}</table>` : '<p class="muted">None yet.</p>'}
      <form id="chf" class="row" style="margin-top:10px;flex-wrap:wrap"><input id="chN" placeholder="Charity name" style="flex:2;min-width:160px"><input id="chT" placeholder="Town (optional)" style="flex:1;min-width:110px"><button class="btn sm">Add</button></form></div></div>`);
  $$('[data-sg]').forEach(b => b.onclick = async () => { await api('/api/admin/charity/status', { key: b.dataset.sg, status: b.dataset.st, name: b.dataset.name, town: b.dataset.town }); toast(b.dataset.st === 'added' ? 'Added to your charities ❤️' : 'Updated'); vDonations(); });
  $$('[data-chrm]').forEach(b => b.onclick = async () => { await api('/api/admin/charities', { name: b.dataset.chrm, remove: true }); toast('Removed'); vDonations(); });
  $('#chf').onsubmit = async e => { e.preventDefault(); try { await api('/api/admin/charities', { name: $('#chN').value, town: $('#chT').value }); toast('Added ❤️'); vDonations(); } catch (er) { toast(er.message, true); } };
}
// ---- CSV exports ----
async function exportCsv(kind, id) {
  try { const r = await api(`/api/admin/export/${kind}${id ? '?id=' + id : ''}`); const blob = new Blob(['﻿' + r.csv], { type: 'text/csv;charset=utf-8' }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = r.filename; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); toast('Download started ⬇️'); }
  catch (e) { toast(e.message, true); }
}
document.addEventListener('click', e => { const b = e.target.closest('[data-export]'); if (b) exportCsv(b.dataset.export, b.dataset.id); });
// ---- bank statement matching: upload the CSV your bank gives you, we find the order references ----
function parseCsv(t) { const rows = []; let row = [], cur = '', q = false; for (let i = 0; i < t.length; i++) { const ch = t[i];
  if (q) { if (ch === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; } else if (ch === '"') q = true; else if (ch === ',' || ch === ';' || ch === '\t') { row.push(cur); cur = ''; } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && t[i + 1] === '\n') i++; row.push(cur); if (row.some(x => x.trim())) rows.push(row); row = []; cur = ''; } else cur += ch; }
  row.push(cur); if (row.some(x => x.trim())) rows.push(row); return rows; }
function stmtRows(text) {
  const rows = parseCsv(text); if (rows.length < 2) return [];
  const hi = rows.findIndex(r => r.some(c => /date/i.test(c)) && r.some(c => /amount|paid in|credit|money in|value|in \(/i.test(c))); const H = (rows[hi >= 0 ? hi : 0]).map(x => x.trim().toLowerCase());
  const col = re => H.findIndex(x => re.test(x)), dI = col(/date/), inI = col(/paid in|money in|credit amount|^credit|^in\b|in \(£\)/), amI = col(/^amount|value|amount \(/), outI = col(/paid out|money out|debit/);
  const tI = H.map((x, i) => /desc|ref|detail|narrative|memo|payee|name|counter|transaction|particular/.test(x) ? i : -1).filter(i => i >= 0 && i !== dI);
  const num = v => { const n = parseFloat(String(v || '').replace(/[£,\s]/g, '')); return Number.isFinite(n) ? n : 0; };
  return rows.slice((hi >= 0 ? hi : 0) + 1).map(r => { let amt = inI >= 0 ? num(r[inI]) : amI >= 0 ? num(r[amI]) : 0; if (inI < 0 && outI >= 0 && num(r[outI]) > 0) amt = -num(r[outI]);
    return { date: dI >= 0 ? r[dI] : '', text: (tI.length ? tI.map(i => r[i]) : r).join(' ').replace(/\s+/g, ' ').trim(), amount: Math.round(amt * 100) }; }).filter(x => x.amount);
}
function stmtDialog() {
  openDlg(`<h3>🏦 Match a bank statement</h3><p class="muted" style="margin-top:-4px">Download your recent transactions from online banking as a <b>CSV file</b> and choose it here. We find each order reference (e.g. SE7KQ2MD) and amount, and you confirm the matches in one go.</p>
    <input type="file" id="stF" accept=".csv,text/csv,text/plain"><div id="stOut" style="margin-top:10px"></div><div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn ghost sm" data-close>Close</button></div>`);
  $('#stF').onchange = async e => { const f = e.target.files[0]; if (!f) return; const rows = stmtRows(await f.text());
    if (!rows.length) return ($('#stOut').innerHTML = '<div class="err">Couldn’t read any transactions – check it’s the CSV export from your bank.</div>');
    const d = await api('/api/admin/statement', { rows }), R = d.rows.filter(r => r.kind !== 'skip');
    const L = { exact: ['✅ Matches', 'confirmed'], amount: ['🔎 Amount only', 'pending'], over: ['⬆️ Paid more', 'pending'], under: ['⬇️ Paid less', 'expired'], done: ['Already confirmed', 'b-hidden'], none: ['No match', 'expired'] };
    $('#stOut').innerHTML = `<p><b>${R.length}</b> money-in transactions · <b>${R.filter(r => r.kind === 'exact' && !r.seen).length}</b> exact matches ready</p>
      <div class="tw" style="max-height:50vh;overflow:auto"><table class="t"><thead><tr><th></th><th>Bank line</th><th>£</th><th>Order</th><th>Result</th></tr></thead>${R.map((r, i) => `<tr><td>${r.orderId && ['exact', 'amount', 'over'].includes(r.kind) && !r.seen && r.status !== 'confirmed' ? `<input type="checkbox" data-st="${i}" ${r.kind === 'exact' ? 'checked' : ''}>` : ''}</td>
        <td><small>${esc(r.date)}</small><br>${esc(r.text.slice(0, 70))}</td><td>${(r.amount / 100).toFixed(2)}</td><td>${r.ref ? `<b>${esc(r.ref)}</b><br><small>${esc(r.name)} · due ${gbp(r.due)}${r.status !== 'pending' ? ' · ' + esc(r.status) : ''}</small>` : r.candidates ? `<small>${r.candidates} pending orders for this amount</small>` : ''}</td>
        <td><span class="st ${L[r.kind][1]}">${r.seen ? 'Used before' : L[r.kind][0]}</span></td></tr>`).join('')}</table></div>
      <button class="btn block" id="stGo" style="margin-top:10px">Confirm ticked orders</button><p class="hint">“Amount only” means no reference was found but exactly one pending order is for that amount – check the name first. Lines you’ve already used are remembered so nothing is confirmed twice.</p>`;
    $('#stGo').onclick = async () => { const items = $$('[data-st]:checked').map(x => { const r = R[+x.dataset.st]; return { orderId: r.orderId, key: r.key }; }); if (!items.length) return toast('Tick at least one', true);
      const r = await api('/api/admin/statement/confirm', { items }); toast(`Confirmed ${r.done.length} order${r.done.length === 1 ? '' : 's'} ✅`); closeDlg(); vOrders(); }; };
}
async function vInbox() {
  const d = await api('/api/admin/inbox'), ST = { open: ['Open', 'pending'], replied: ['Replied', 'b-hidden'], closed: ['Closed', 'confirmed'] };
  const filt = sessionStorage.getItem('inboxF') || 'open';
  const list = d.list.filter(x => filt === 'all' || (filt === 'complaint' ? x.kind === 'complaint' : x.status === filt));
  const late = x => x.kind === 'complaint' && x.status === 'open' && Date.now() - Date.parse(x.at) > 2 * 864e5;
  $('#main').innerHTML = `<div class="ph"><h1 class="d">Messages & complaints</h1></div>
  <div class="row" style="margin-bottom:12px;flex-wrap:wrap">${[['open', 'Open'], ['replied', 'Replied'], ['closed', 'Closed'], ['complaint', '⚠️ Complaints'], ['all', 'All']].map(([k, l]) => `<button class="btn ${filt === k ? '' : 'ghost'} sm" data-if="${k}">${l} <span class="muted">${d.list.filter(x => k === 'all' || (k === 'complaint' ? x.kind === 'complaint' : x.status === k)).length}</span></button>`).join('')}</div>
  ${list.length ? list.map(x => `<div class="card ib ${x.kind}" style="margin-bottom:10px">
    <div class="ib-top"><b>${x.kind === 'complaint' ? '⚠️ Complaint' : '✉️ Message'} ${esc(x.ref)}</b><span class="st ${ST[x.status][1]}">${ST[x.status][0]}</span>${late(x) ? '<span class="st expired">over 2 days – reply now</span>' : ''}<small class="muted" style="margin-left:auto">${dt(x.at)}</small></div>
    <div class="ib-who"><b>${esc(x.name)}</b> · <a href="mailto:${esc(x.email)}">${esc(x.email)}</a>${x.phone ? ' · ' + esc(x.phone) : ''}${x.user ? ` · <a href="#customer-${x.userId}">customer page</a>` : ''}${x.orderRef ? ` · order <b>${esc(x.orderRef)}</b>` : ''}</div>
    ${x.subject ? `<div class="muted" style="font-size:13px;margin-top:4px">${esc(x.subject)}</div>` : ''}
    <p class="ib-msg">${esc(x.message)}</p>
    ${x.replies.map(r => `<div class="ib-rep"><small>${esc(r.by)} · ${dt(r.at)}</small><p>${esc(r.text)}</p></div>`).join('')}
    <form class="ib-form" data-ib="${x.id}"><textarea rows="3" placeholder="Write a reply – it's emailed to ${esc(x.name)}"></textarea><div class="row" style="margin-top:6px;flex-wrap:wrap"><button class="btn sm">Send reply</button>${x.status !== 'closed' ? `<button type="button" class="btn ghost sm" data-ibst="${x.id}" data-v="closed">Mark resolved</button>` : `<button type="button" class="btn ghost sm" data-ibst="${x.id}" data-v="open">Reopen</button>`}</div></form></div>`).join('') : '<div class="empty">Nothing here.</div>'}
  <p class="hint">Customers send these from the Contact and Complaints pages and get a reference by email. Complaints promise a reply within 2 working days and a final answer within 14 days.</p>`;
  $$('[data-if]').forEach(b => b.onclick = () => { sessionStorage.setItem('inboxF', b.dataset.if); vInbox(); });
  $$('[data-ib]').forEach(f => f.onsubmit = async e => { e.preventDefault(); const t = f.querySelector('textarea').value.trim(); if (!t) return; await api('/api/admin/inbox/' + f.dataset.ib, { reply: t }); toast('Reply sent ✉️'); vInbox(); });
  $$('[data-ibst]').forEach(b => b.onclick = async () => { await api('/api/admin/inbox/' + b.dataset.ibst, { status: b.dataset.v }); toast('Updated'); vInbox(); });
}
async function vPromos() {
  const [d, st] = await Promise.all([api('/api/admin/promos'), api('/api/admin/settings').catch(() => ({}))]), toLocal = iso => { if (!iso) return ''; const x = new Date(iso); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 16); };
  const desc = x => `${x.type === 'percent' ? x.value + '% off' + (x.cap ? ` (max ${gbp(x.cap)})` : '') : gbp(x.value) + ' off'}${x.minSpend ? ` · min spend ${gbp(x.minSpend)}` : ''}${x.compIds.length ? ` · ${x.compIds.length} competition${x.compIds.length > 1 ? 's' : ''} only` : ''}${x.newOnly ? ' · first-time players' : ''}`;
  const live = x => x.active && (!x.endsAt || Date.parse(x.endsAt) > Date.now()) && (!x.maxUses || x.uses < x.maxUses);
  $('#main').innerHTML = `<div class="ph"><h1 class="d">Promo codes</h1></div>
  <div class="cards2"><div class="card"><h3>➕ New code</h3><form id="prf">
    <div class="formgrid"><div><label>Code</label><input id="prC" maxlength="20" required placeholder="e.g. XMAS10" style="text-transform:uppercase"></div>
      <div><label>Discount</label><div class="row"><input id="prV" type="number" min="1" step="1" required placeholder="10" style="flex:1"><select id="prT" style="max-width:120px"><option value="percent">% off</option><option value="amount">£ off</option></select></div></div>
      <div><label>Max discount (£, % codes only)</label><input id="prCap" type="number" min="0" step="0.5" placeholder="no cap"></div>
      <div><label>Minimum spend (£)</label><input id="prMin" type="number" min="0" step="0.5" placeholder="none"></div>
      <div><label>Total uses allowed</label><input id="prMax" type="number" min="0" placeholder="unlimited"></div>
      <div><label>Uses per customer</label><input id="prPer" type="number" min="0" value="1"></div>
      <div><label>Starts</label><input id="prS" type="datetime-local"></div><div><label>Ends</label><input id="prE" type="datetime-local"></div>
      <div class="full"><label>Only these competitions (leave empty for all)</label><select id="prComps" multiple size="5">${d.comps.map(c => `<option value="${c.id}">${esc(c.title)}</option>`).join('')}</select></div>
      <div class="full"><label class="switch"><input type="checkbox" id="prNew"> First-time players only (no paid entry before)</label></div>
      <div class="full"><label>Note (just for you)</label><input id="prNote" maxlength="120" placeholder="e.g. Facebook giveaway"></div></div>
    <button class="btn block" style="margin-top:12px">Create code</button><div class="err" id="prErr"></div></form>
    <p class="hint">Codes work on paid entries only and are checked again at checkout. Free bundle tickets still apply on top. Discounts come off the order total before credit is used.</p></div>
  <div class="card"><h3>🏷️ Your codes</h3>${d.promos.length ? `<div class="tw"><table class="t"><thead><tr><th>Code</th><th>Used</th><th>Discount given</th><th></th></tr></thead>${d.promos.map(x => `<tr class="${live(x) ? '' : 'off'}"><td><b class="code">${esc(x.code)}</b>${live(x) ? '' : ' <span class="st expired">' + (!x.active ? 'off' : x.endsAt && Date.parse(x.endsAt) <= Date.now() ? 'expired' : 'used up') + '</span>'}<br><small class="muted">${esc(desc(x))}${x.endsAt ? ' · ends ' + dt(x.endsAt) : ''}${x.note ? ' · ' + esc(x.note) : ''}</small></td>
      <td>${x.uses}${x.maxUses ? ' / ' + x.maxUses : ''}</td><td>${gbp(x.given)}<br><small class="muted">on ${gbp(x.sales)} of sales</small></td>
      <td style="text-align:right"><button class="btn ghost sm" data-copy="${esc(x.code)}">Copy</button> <button class="btn ${x.active ? 'red' : ''} sm" data-prt="${x.id}" data-v="${x.active ? 0 : 1}">${x.active ? 'Switch off' : 'Switch on'}</button></td></tr>`).join('')}</table></div>` : '<p class="muted">No codes yet.</p>'}</div></div>
  <div class="card" style="margin-top:16px"><h3>🎅 Santa pop-up</h3>
    <p class="hint" style="margin-top:0">Santa bursts onto the screen with a casino-style reveal – “Ho ho ho, you’re back!” – and hands over a promo code. <b>First visit: no Santa. Second visit: Santa and the code. After that: never again.</b> It’s <b>one per person, per account</b>: once an account has had Santa he won’t appear for it again on any device, and his code can only be used once per account. He only appears between the dates below (leave blank for any time) and while the code is on, live and not used up. Tip: create a code like <b>HOHOHO</b> with “First-time players only” ticked.</p>
    <div class="formgrid"><div class="full"><label class="switch"><input type="checkbox" id="snOn" ${st.santaOn ? 'checked' : ''}> Santa is ON</label></div>
      <div><label>Code Santa gives out</label><select id="snCode"><option value="">– choose a code –</option>${d.promos.filter(live).map(x => `<option value="${esc(x.code)}" ${x.code === st.santaCode ? 'selected' : ''}>${esc(x.code)} – ${esc(desc(x))}</option>`).join('')}</select></div>
      <div><label>Pops up after</label><select id="snDelay">${[[8, '8 seconds'], [15, '15 seconds'], [25, '25 seconds'], [45, '45 seconds'], [90, '1½ minutes']].map(([v, l]) => `<option value="${v}" ${(st.santaDelay || 25) === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <div><label>Show from</label><input id="snFrom" type="datetime-local" value="${toLocal(st.santaFrom)}"></div>
      <div><label>Show until</label><input id="snTo" type="datetime-local" value="${toLocal(st.santaTo)}"></div>
      <div class="full"><label>What Santa says (optional)</label><input id="snMsg" maxlength="120" value="${esc(st.santaMsg || '')}" placeholder="Fancy a go? Try any competition with my code for a cheeky reindeer saving 🦌"></div></div>
    <button class="btn" id="snSave" style="margin-top:12px">Save Santa</button>
    <p class="hint">Preview it on the site any time by adding <b>?santa=1</b> to the address.</p></div>`;
  $('#snSave').onclick = async () => { if ($('#snOn').checked && !$('#snCode').value) return toast('Choose which code Santa gives out', true);
    try { await api('/api/admin/settings', { santaOn: $('#snOn').checked, santaCode: $('#snCode').value, santaDelay: +$('#snDelay').value, santaMsg: $('#snMsg').value, santaFrom: $('#snFrom').value ? new Date($('#snFrom').value).toISOString() : '', santaTo: $('#snTo').value ? new Date($('#snTo').value).toISOString() : '' }); toast('Santa saved 🎅'); } catch (er) { toast(er.message, true); } };
  $('#prf').onsubmit = async e => { e.preventDefault(); $('#prErr').textContent = ''; const pence = v => Math.round((parseFloat(v) || 0) * 100), T = $('#prT').value;
    try { await api('/api/admin/promos', { code: $('#prC').value, type: T, value: T === 'percent' ? +$('#prV').value : pence($('#prV').value), cap: pence($('#prCap').value), minSpend: pence($('#prMin').value), maxUses: +$('#prMax').value || 0, perUser: +$('#prPer').value || 0,
      startsAt: $('#prS').value ? new Date($('#prS').value).toISOString() : '', endsAt: $('#prE').value ? new Date($('#prE').value).toISOString() : '', compIds: [...$('#prComps').selectedOptions].map(o => o.value), newOnly: $('#prNew').checked, note: $('#prNote').value });
      toast('Promo code created 🏷️'); vPromos(); } catch (er) { $('#prErr').textContent = er.message; } };
  $$('[data-prt]').forEach(b => b.onclick = async () => { await api('/api/admin/promos/' + b.dataset.prt, { active: b.dataset.v === '1' }); toast('Updated'); vPromos(); });
}
function donationDialog(id) {
  const c = cache.donComps.find(x => x.id === id);
  const dl = c.charityPaidAt ? new Date(c.charityPaidAt).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10);
  openDlg(`<button class="x" data-close>×</button><h3 class="d">${gbp(c.charityAmount)} to ${esc(c.charityName)}</h3><p class="muted" style="margin:4px 0 0">${esc(c.title)}</p>
    <form id="df"><label>Photo (payment screenshot or handing it over)</label>
    <div class="imgdrop"><div class="th" id="dPrev" style="${img(c.charityPhoto)}">${c.charityPhoto ? '' : 'No photo'}</div><div><input type="file" id="dImg" accept="image/jpeg,image/png,image/webp"><div class="hint">JPG, PNG or WebP. Blank out bank details on screenshots.</div></div></div>
    <input type="hidden" id="dUrl" value="${esc(c.charityPhoto || '')}">
    <div class="formgrid"><div><label>Date donated</label><input type="date" id="dDate" value="${dl}"></div><div style="display:flex;align-items:end"><label class="switch"><input type="checkbox" id="dPaid" checked> Donation has been made</label></div>
    <div class="full"><label>Short note (optional)</label><input id="dNote" maxlength="300" value="${esc(c.charityNote || '')}" placeholder="e.g. Handed over to the team at Demelza House, Sittingbourne"></div></div>
    <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn">Save</button></div><div class="err" id="dErr"></div></form>`, 'wide');
  $('#dImg').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const r = await api('/api/admin/upload', { dataUrl: await shrink(f) }); $('#dUrl').value = r.url; $('#dPrev').style.backgroundImage = `url('${r.url}')`; $('#dPrev').textContent = ''; } catch (er) { $('#dErr').textContent = er.message; } };
  $('#df').onsubmit = async e => { e.preventDefault();
    try { await api(`/api/admin/comps/${id}/donation`, { paid: $('#dPaid').checked, photo: $('#dUrl').value, note: $('#dNote').value, paidAt: $('#dDate').value }); closeDlg(); toast('Donation saved'); vDonations(); }
    catch (er) { $('#dErr').textContent = er.message; } };
}

// ================= CHAT =================
let chatRoomA = 'community', chatPoll = null;
function chatList(d, compact) {
  return d.messages.length ? d.messages.map(m => `<div class="acm ${m.staff ? 'staff' : ''}"><div><b>${esc(m.name)}</b> <small class="muted">${esc(m.town || '')} · ${new Date(m.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</small>${d.mutes.includes(m.userId) ? ' <span class="badge2 b-closed">muted</span>' : ''}<div>${esc(m.text)}</div></div>
    ${compact ? '' : `<div class="acm-act"><button class="btn ghost sm" data-delmsg="${m.id}">Delete</button>${m.userId ? `<button class="btn ghost sm" data-mute="${m.userId}" data-on="${d.mutes.includes(m.userId) ? 0 : 1}">${d.mutes.includes(m.userId) ? 'Unmute' : 'Mute'}</button>` : ''}</div>`}</div>`).join('') : '<p class="muted">No messages yet.</p>';
}
async function vChat() {
  const d = await api(`/api/admin/chat?room=${chatRoomA}`);
  $('#main').innerHTML = `<div class="ph"><h1 class="d">Chat</h1><div class="row">${d.live.on ? '<span class="st cancelled">🔴 Live now</span> <button class="btn ghost sm" data-golive="0">End live draw</button>' : ''}</div></div>
    <div class="filters"><button class="chipf ${chatRoomA === 'community' ? 'on' : ''}" data-croom="community">Community</button><button class="chipf ${chatRoomA === 'live' ? 'on' : ''}" data-croom="live">🔴 Live draw</button></div>
    <div class="card"><div class="acms" id="acms">${chatList(d)}</div>
    <form id="acf" style="display:flex;gap:8px;margin-top:12px"><input id="acIn" maxlength="300" placeholder="Post as ${esc('Sheppey Elite Raffles')}…"><button class="btn sm">Post</button></form></div>`;
  const box = $('#acms'); box.scrollTop = box.scrollHeight;
  $('#acf').onsubmit = async e => { e.preventDefault(); if (!$('#acIn').value.trim()) return; await api('/api/admin/chat', { room: chatRoomA, text: $('#acIn').value }); vChat(); };
  clearInterval(chatPoll); chatPoll = setInterval(async () => { if (location.hash !== '#chat' || document.activeElement?.id === 'acIn') return; const n = await api(`/api/admin/chat?room=${chatRoomA}`).catch(() => null); if (n && $('#acms')) { const b = $('#acms'), bot = b.scrollHeight - b.scrollTop - b.clientHeight < 60; b.innerHTML = chatList(n); if (bot) b.scrollTop = b.scrollHeight; } }, 4000);
}

// ================= EMAILS =================
async function vEmails() {
  const list = await api('/api/admin/emails'); cache.emails = list;
  $('#main').innerHTML = `<div class="ph"><h1 class="d">Emails</h1></div>
  <p class="muted" style="margin-top:0">Every automatic email: welcome on sign-up, order pending (with bank details and reference), entries confirmed, and winner. ${list.some(e => /not set up/.test(e.status)) ? '<b style="color:var(--orange)">Email sending isn\'t set up yet – see the README (RESEND_API_KEY + "Send emails from" in Settings).</b>' : ''}</p>
  <div class="card tw" style="padding:0"><table class="t"><thead><tr><th>Sent</th><th>To</th><th>Subject</th><th>Type</th><th>Status</th><th></th></tr></thead><tbody>
  ${list.map((e, i) => `<tr><td class="muted">${dt(e.at)}</td><td>${esc(e.to)}</td><td>${esc(e.subject)}</td><td><span class="badge2 b-hidden">${esc(e.kind)}</span></td><td>${/^sent|demo/.test(e.status) ? `<span class="st confirmed">${esc(e.status)}</span>` : /queued/.test(e.status) ? `<span class="st pending">${esc(e.status)}</span>` : `<span class="st cancelled">${esc(e.status)}</span>`}</td><td><button class="btn ghost sm" data-mail="${i}">View</button></td></tr>`).join('') || '<tr><td colspan="6" class="muted">No emails yet.</td></tr>'}
  </tbody></table></div>`;
}

// ================= SETTINGS =================
// ---------- GAME CENTRE: seasonal styles for the instant-win games ----------
async function vGames() {
  const site = await api('/api/site'); const T = JSON.parse(JSON.stringify(site.gameThemes || {})), keys = Object.keys(T);
  let live = site.gameSeason || 'standard', ed = live, game = 'plinko', inst = null;
  const SAMPLE = [{ i: 0, prize: '£25 Cash', icon: '💷', cash: 2500, count: 20 }, { i: 1, prize: '50p Credit', icon: '🎟️', cash: 50, credit: true, count: 40 }, { i: 2, prize: '£25 Screwfix Voucher', icon: '🎁', value: 2500, alt: 2000, count: 3 }, { i: 3, prize: '£50 Just Eat Voucher', icon: '🎁', value: 5000, alt: 4000, count: 2 }];
  const field = (k, l, ph) => `<div><label>${l}</label><input data-gk="${k}" value="${esc(T[ed][k] || '')}" placeholder="${esc(ph || '')}"></div>`;
  const render = () => {
    const t = T[ed];
    $('#main').innerHTML = `<div class="ph"><h1 class="d">🎮 Game Centre</h1><div class="row"><button class="btn" id="gcSave">Save styles</button></div></div>
    <p class="muted" style="margin-top:-6px">Choose which season is live on the site, and style each one. Competitions use the live season unless you pick a style on their edit page.</p>
    <div class="gc-seasons">${keys.map(k => `<button type="button" class="gc-s ${k === live ? 'live' : ''} ${k === ed ? 'ed' : ''}" data-gcs="${k}"><b>${esc(T[k].name)}</b><small>${k === live ? '● Live now' : 'Tap to edit'}</small><span class="sw"><i style="background:${T[k].c1}"></i><i style="background:${T[k].c2}"></i><i style="background:${T[k].accent}"></i><i style="background:${T[k].bg};border:1px solid #333"></i></span></button>`).join('')}</div>
    <div class="gc-grid"><div class="card"><h3>${esc(t.name)} style ${ed === live ? '<span class="st confirmed">Live</span>' : `<button type="button" class="btn sm" id="gcLive">Make this the live season</button>`}</h3>
      <div class="gc-cols">${[['c1', 'Colour 1'], ['c2', 'Colour 2'], ['accent', 'Highlight'], ['bg', 'Background'], ['win', 'Win colour'], ['kit', 'Kit (penalty)'], ['keeper', 'Keeper']].map(([k, l]) => `<div><label>${l}</label><input type="color" data-gk="${k}" value="${esc(t[k] || '#000000')}"></div>`).join('')}</div>
      <div class="formgrid" style="margin-top:10px">${field('title', 'Game title', 'INSTANT WINS')}${field('lose', 'Losing message', 'Not this time')}${field('particles', 'Celebration emojis (comma separated)', '🎉,✨,💷')}${field('fill', 'Slot reel filler icons (comma separated)', '🍒,🍋,🔔')}${field('pinata', 'Piñata', '🪅')}<div><label>Decoration</label><select data-gk="deco">${[['classic', '✨ Casino gold'], ['xmas', '🎄 Christmas – tree Plinko, snow, presents'], ['spooky', '🎃 Halloween – moon, bats, cobwebs'], ['party', '🎈 Party – confetti, bunting']].map(([v, l]) => `<option value="${v}" ${(t.deco || 'classic') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>
      <div class="hint">Each instant prize's own icon (set on the competition) is the winning symbol in Slots and shows on the wheel, Plinko bins and scratchcards.</div></div>
      <div class="card"><h3>Preview</h3><div class="gc-prev-tabs">${IGames.KINDS.map(k => `<button type="button" data-gcg="${k}" class="${k === game ? 'on' : ''}">${IGames.NAMES[k]}</button>`).join('')}</div>
        <p class="muted" style="font-size:12.5px;margin:-4px 0 8px">Shown at phone size with the same buttons your customers get – nothing here is real or paid out.</p>
        <div class="gc-phone"><div id="gcHost"></div><div class="play-bar"><button type="button" class="btn ring" id="gcOne"></button><button type="button" class="btn" id="gcAll"></button><button type="button" class="btn ghost" id="gcRev"></button></div><div id="gcReveal"></div><div id="gcReview"></div></div>
        <div class="gc-sim"><label>Test with <input id="gcN" type="number" min="1" max="20000" value="1000"> tickets</label><label>Win chance <input id="gcP" type="number" min="0" max="100" step="0.5" value="2">%</label><button type="button" class="btn ghost sm" id="gcWin">▶ Preview a win</button><button type="button" class="btn ghost sm" id="gcLose">▶ Preview a loss</button></div></div></div></div>`;
    const prev = () => { try { inst && inst.destroy(); } catch { } inst = IGames.create(game, $('#gcHost'), { theme: T[ed], prizes: SAMPLE, logo: 'logo-sm.jpg' }); if (inst.mode === 'scratch') inst.deal(IGames.sample(SAMPLE, 9)); try { $('#gcReveal').innerHTML = ''; bar(); } catch { } };
    prev();
    $('#gcHost').addEventListener('igaction', () => one());
    $$('[data-gk]').forEach(i => i.addEventListener(i.tagName === 'SELECT' ? 'change' : 'input', () => { T[ed][i.dataset.gk] = i.value; clearTimeout(i._t); i._t = setTimeout(prev, 250); }));
    $$('[data-gcs]').forEach(b => b.onclick = () => { ed = b.dataset.gcs; render(); });
    $$('[data-gcg]').forEach(b => b.onclick = () => { game = b.dataset.gcg; $$('[data-gcg]').forEach(x => x.classList.toggle('on', x === b)); prev(); });
    let busy = false, auto = false, tkNo = 0;
    // the same "Your review" + "Your prizes" section customers see under the game, filled from the preview plays
    const sim = { plays: 0, sw: [], mine: [] };
    const simAdd = (R, quiet) => { sim.plays += R.length; let paid = 0; const fresh = []; for (const r of R) if (r.win) { const P = r.win, w = { compId: 'preview', ticket: r.ticket, prize: P.prize, icon: P.icon, value: P.value || 0, paid: P.cash || 0, credit: !!P.credit, choice: P.alt ? { state: 'pending', alt: true, cash: P.alt } : null }; paid += P.cash || 0; sim.sw.push({ ticket: r.ticket, cash: P.cash || 0 }); sim.mine.push(w); if (w.choice) fresh.push(w); } review();
      // the same choice pop-up customers get after playing
      if (fresh.length && !quiet) { const pend = sim.mine.filter(w => w.choice && w.choice.state === 'pending'), set = st => { pend.forEach(w => { w.choice.state = st; }); toast('Preview only – nothing was paid'); review(); };
        IGames.claimPrompt({ pend, paid, onCash: () => set('cash'), onPrize: () => set('prize'), onThink: () => toast('Customers go to My account → Wins to choose later') }); } };
    const review = () => { const el = $('#gcReview'); if (!el) return; const mine = sim.mine.slice().sort((a, b) => (!!(b.choice && b.choice.state === 'pending') - !!(a.choice && a.choice.state === 'pending')) || a.ticket - b.ticket), pend = mine.filter(w => w.choice && w.choice.state === 'pending');
      el.innerHTML = IGames.reviewHTML({ plays: sim.plays, sw: sim.sw, mine }) + (sim.plays ? '<div style="text-align:center;margin-top:8px"><button type="button" class="btn ghost sm" id="gcRevReset">↺ Reset preview results</button></div>' : '');
      el.querySelectorAll('[data-claimrow]').forEach(b => b.onclick = () => { const w = pend.find(x => x.ticket === +b.dataset.claimrow), row = b.closest('.pr-row'); if (!w || row.nextElementSibling?.classList.contains('pr-claim')) return; row.insertAdjacentHTML('afterend', `<div class="pr-claim">${IGames.claimBtns(w)}</div>`); });
      el.querySelectorAll('[data-claimall]').forEach(b => b.onclick = () => { const cash = b.dataset.claimall === 'cash', amt = pend.reduce((a, w) => a + (w.choice.cash || 0), 0); if (!confirm(cash ? `Take ${gbp(amt)} cash instead of all ${pend.length} prizes? It goes straight into your cash balance.` : `Take all ${pend.length} prizes? We'll be in touch to arrange them.`)) return; pend.forEach(w => { w.choice.state = cash ? 'cash' : 'prize'; }); toast('Preview only – nothing was paid'); review(); });
      el.onclick = e => { const t = e.target.closest('[data-choose]'); if (!t) return; const w = sim.mine.find(x => x.ticket === +t.dataset.tk); if (w && w.choice) { w.choice.state = t.dataset.choose; toast('Preview only – nothing was paid'); review(); } };
      const rs = $('#gcRevReset'); if (rs) rs.onclick = () => { sim.plays = 0; sim.sw = []; sim.mine = []; review(); }; };
    const N = () => Math.max(1, Math.min(20000, +$('#gcN').value || 1)), simR = n => { const pc = Math.max(0, Math.min(100, +$('#gcP').value || 0)) / 100; return Array.from({ length: n }, (_, k) => ({ ticket: ++tkNo, win: Math.random() < pc ? SAMPLE[k % SAMPLE.length] : null })); };
    const bar = () => { const b = inst.mode === 'batch', n = N().toLocaleString('en-GB'); $('#gcOne').textContent = b ? inst.labels.one : inst.mode === 'scratch' ? '🎟️ New card' : '▶ Play 1';
      $('#gcAll').textContent = auto ? '⏹ Stop auto play' : b ? `${inst.labels.all} (${n})` : inst.mode === 'scratch' ? '✨ Reveal card' : `🔁 Auto play (${n})`; $('#gcRev').textContent = `⚡ Reveal all (${n})`;
      $('#gcOne').disabled = busy; $('#gcAll').disabled = busy && !auto; $('#gcRev').disabled = busy; };
    const go = async fn => { if (busy) return; busy = true; bar(); try { await fn(); } catch { } busy = false; bar(); };
    const one = win => go(async () => { $('#gcReveal').innerHTML = ''; if (inst.mode === 'scratch') { inst.deal(IGames.sample(SAMPLE, 9)); return inst.scratchAll(); } const R = [{ ticket: ++tkNo, win: win === undefined ? (simR(1)[0].win) : win ? SAMPLE[(tkNo % 2) + 2] : null }]; await inst.play(R); simAdd(R); });
    $('#gcOne').onclick = () => one();
    $('#gcAll').onclick = () => { if (auto) { auto = false; return bar(); }
      if (inst.mode === 'scratch') return go(async () => { inst.deal(IGames.sample(SAMPLE, 9)); await inst.scratchAll(); });
      if (inst.mode === 'batch') return go(async () => { $('#gcReveal').innerHTML = ''; const R = simR(N()); await inst.play(R); simAdd(R); });
      go(async () => { auto = true; bar(); const R = simR(N()); for (const r of R) { if (!auto) break; await inst.play([r], true); simAdd([r], true); await new Promise(z => setTimeout(z, 250)); } auto = false; }); };
    $('#gcRev').onclick = () => go(async () => { const R = simR(N()); IGames.revealAll($('#gcReveal'), R, T[ed]); await new Promise(z => setTimeout(z, 2700)); simAdd(R); });
    $('#gcN').oninput = bar; bar(); review();
    $('#gcWin').onclick = () => one(true); $('#gcLose').onclick = () => one(false);
    if ($('#gcLive')) $('#gcLive').onclick = () => { live = ed; render(); toast(`${T[ed].name} will go live when you save`); };
    $('#gcSave').onclick = async () => { try { await api('/api/admin/settings', { gameSeason: live, gameThemes: T }); toast('Game styles saved'); } catch (e) { toast(e.message); } };
  };
  render();
}
// DNA Payments keys: paste them in when you're ready – card payments stay off until they're saved, tested and switched on
async function dnaPanel() {
  const box = $('#dnaCard'); if (!box) return;
  let d; try { d = await api('/api/admin/dna'); } catch (e) { box.innerHTML = `<h3>💳 Card payments (DNA Payments)</h3><p class="muted">${esc(e.message)}</p>`; return; }
  const cb = location.origin + '/api/pay/dna/callback';
  const pill = d.live ? `<span class="st confirmed">Card payments ON · ${d.test ? 'TEST' : 'LIVE'}</span>` : '<span class="st pending">Bank transfer only</span>';
  box.innerHTML = `<h3>💳 Card payments (DNA Payments) ${pill}</h3>
    ${d.fromEnv ? '<p class="muted" style="font-size:13px">Your DNA keys are set on the server (environment variables), so they can’t be edited here.</p>' : `
    <div class="formgrid">
      <div><label>Client ID</label><input id="dnaCid" value="${esc(d.clientId)}" autocomplete="off" placeholder="from DNA"></div>
      <div><label>Terminal ID</label><input id="dnaTid" value="${esc(d.terminalId)}" autocomplete="off" placeholder="from DNA"></div>
      <div><label>Client secret ${d.secretSet ? `<span class="muted">(saved ${esc(d.secretHint)})</span>` : ''}</label><input id="dnaSec" type="password" autocomplete="new-password" placeholder="${d.secretSet ? 'Leave blank to keep the saved secret' : 'Paste your client secret'}"></div>
      <div><label>Account</label><select id="dnaMode"><option value="test" ${d.test ? 'selected' : ''}>🧪 Test account (no real money)</option><option value="live" ${!d.test ? 'selected' : ''}>✅ Live account</option></select></div></div>
    <div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><button type="button" class="btn sm" id="dnaSave">Save keys</button><button type="button" class="btn ghost sm" id="dnaTest">Test connection</button>${d.secretSet || d.clientId ? '<button type="button" class="btn ghost sm" id="dnaDel">Remove keys</button>' : ''}
      <span class="muted" style="font-size:12px;align-self:center">${d.testedAt ? (d.testOk ? `✅ Connected ${new Date(d.testedAt).toLocaleString('en-GB')}` : `❌ Last test failed ${new Date(d.testedAt).toLocaleString('en-GB')}`) : 'Not tested yet'}</span></div>`}
    <div class="hint" style="margin-top:10px">Give DNA this <b>payment result (callback) address</b>: <code>${esc(cb)}</code> <button type="button" class="btn ghost sm" data-copy="${esc(cb)}">Copy</button><br>Every result is checked against DNA's signature and the order before anything is confirmed. Instant-win prizes stay frozen until card payments are on.</div>
    <label class="switch" style="margin-top:12px"><input type="checkbox" id="dnaOn" ${d.cardPayments && d.live ? 'checked' : ''} ${!(d.fromEnv || d.secretSet) ? 'disabled' : ''}> Offer card payments at checkout${!(d.fromEnv || d.secretSet) ? ' <span class="muted">(add your keys first)</span>' : ''}</label>`;
  const val = () => ({ clientId: $('#dnaCid').value.trim(), terminalId: $('#dnaTid').value.trim(), test: $('#dnaMode').value !== 'live', ...($('#dnaSec').value.trim() ? { secret: $('#dnaSec').value.trim() } : {}) });
  if ($('#dnaSave')) $('#dnaSave').onclick = async () => { const v = val(); if (!v.clientId || !v.terminalId || (!v.secret && !d.secretSet)) return toast('Fill in the Client ID, Terminal ID and secret');
    if (!v.test && !confirm('Save LIVE keys? Real cards will be charged once card payments are switched on.')) return; try { await api('/api/admin/dna', v); toast('DNA keys saved securely'); dnaPanel(); } catch (e) { toast(e.message); } };
  if ($('#dnaTest')) $('#dnaTest').onclick = async () => { $('#dnaTest').disabled = true; try { await api('/api/admin/dna/test', {}); toast('✅ DNA accepted your keys'); } catch (e) { toast(e.message); } dnaPanel(); };
  if ($('#dnaDel')) $('#dnaDel').onclick = async () => { if (!confirm('Remove the DNA keys? Card payments will switch off and the site goes back to bank transfer only.')) return; await api('/api/admin/dna', { clear: true }); toast('Keys removed – bank transfer only'); dnaPanel(); };
  $('#dnaOn').onchange = async e => { const on = e.target.checked;
    if (on && !confirm(`Switch card payments ON${d.test ? ' (TEST account)' : ' (LIVE – real cards)'}?\n\nInstant-win prizes unfreeze, and orders containing them must be paid by card.`)) { e.target.checked = false; return; }
    try { const r = await api('/api/admin/dna', { cardPayments: on }); toast(on ? (r.live ? '💳 Card payments are ON' : 'Saved – but keys are missing') : 'Card payments OFF – bank transfer only'); } catch (er) { toast(er.message); } dnaPanel(); };
}
// Cashflows account details: saved encrypted for when the Cashflows connection is finished (payments through it are not switched on yet)
async function cfPanel() {
  const box = $('#cfCard'); if (!box) return;
  let d; try { d = await api('/api/admin/cashflows'); } catch (e) { box.innerHTML = `<h3>💳 Cashflows account</h3><p class="muted">${esc(e.message)}</p>`; return; }
  box.innerHTML = `<h3>💳 Cashflows ${d.live && d.provider === 'cashflows' ? `<span class="st confirmed">Card payments ON · ${d.test ? 'TEST' : 'LIVE'}</span>` : d.secretSet ? '<span class="st pending">Details saved</span>' : '<span class="st pending">Not added</span>'}</h3>
    <p class="muted" style="font-size:13px;margin-top:0">Paste your Cashflows details here – they're stored encrypted. Card payments stay with DNA until you choose Cashflows above and switch it on.</p>
    <div class="formgrid">
      <div class="full"><label>Which provider takes card payments?</label><select id="cfProv"><option value="dna" ${d.provider !== 'cashflows' ? 'selected' : ''}>DNA Payments (current)</option><option value="cashflows" ${d.provider === 'cashflows' ? 'selected' : ''}>Cashflows</option></select><div class="hint">Switching provider only changes who processes new card payments. Orders already paid are not affected.</div></div>
      <div><label>Configuration ID</label><input id="cfCid" value="${esc(d.configId)}" autocomplete="off" placeholder="from Cashflows Portal → Configuration → API Data"></div>
      <div><label>API key ${d.secretSet ? `<span class="muted">(saved ${esc(d.secretHint)})</span>` : ''}</label><input id="cfSec" type="password" autocomplete="new-password" placeholder="${d.secretSet ? 'Leave blank to keep the saved one' : 'paste it here'}"></div>
      <div><label>Account</label><select id="cfMode"><option value="test" ${d.test ? 'selected' : ''}>🧪 Integration (test) – gateway-int.cashflows.com</option><option value="live" ${!d.test ? 'selected' : ''}>🔴 Production – gateway.cashflows.com</option></select></div>
      <div class="full"><label>Notes (optional)</label><input id="cfNotes" value="${esc(d.notes)}" maxlength="500" placeholder="optional"></div></div>
    <div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><button type="button" class="btn sm" id="cfSave">Save details</button><button type="button" class="btn ghost sm" id="cfTest">Test connection</button>${d.secretSet || d.configId ? '<button type="button" class="btn ghost sm" id="cfDel">Remove</button>' : ''}<span class="muted" style="font-size:12px;align-self:center">${d.testedAt ? (d.testOk ? '✅ Connected ' : d.testWhy ? '❌ Last test failed ' : '⚠️ Details changed – test again · last test ') + new Date(d.testedAt).toLocaleString('en-GB') : (d.savedAt ? 'Saved ' + new Date(d.savedAt).toLocaleString('en-GB') + ' · not tested yet' : '')}</span></div>${!d.testOk && d.testedAt && d.testWhy ? `<div class="hint" style="margin-top:8px;color:var(--red,#ff4d6d)">Cashflows said: ${esc(d.testWhy)}</div>` : ''}
    <div class="hint" style="margin-top:10px">In Cashflows Portal → Configuration → API Data set the <b>Notification URL</b> to <code>${esc(location.origin + '/api/pay/cashflows/callback')}</code> <button type="button" class="btn ghost sm" data-copy="${esc(location.origin + '/api/pay/cashflows/callback')}">Copy</button> (return pages are set automatically). Every result is double-checked directly with Cashflows before an order is confirmed. Apple Pay / Google Pay: enable them under Configuration → Payment Methods → Card in Cashflows Portal.</div>
    <label class="switch" style="margin-top:12px"><input type="checkbox" id="cfOn" ${d.cardPayments && d.live && d.provider === 'cashflows' ? 'checked' : ''} ${d.secretSet && d.provider === 'cashflows' ? '' : 'disabled'}> Offer card payments through Cashflows ${d.provider !== 'cashflows' ? '<span class="muted">(choose Cashflows above and Save first)</span>' : ''}</label>`;
  $('#cfSave').onclick = async () => { const v = { provider: $('#cfProv').value, configId: $('#cfCid').value.trim(), notes: $('#cfNotes').value.trim(), test: $('#cfMode').value !== 'live', ...($('#cfSec').value.trim() ? { secret: $('#cfSec').value.trim() } : {}) };
    try { await api('/api/admin/cashflows', v); toast('Cashflows details saved securely'); } catch (e) { toast(e.message); } cfPanel(); };
  $('#cfTest').onclick = async () => { $('#cfTest').disabled = true; try { await api('/api/admin/cashflows/test', {}); toast('✅ Cashflows accepted your details'); } catch (e) { toast(e.message); } cfPanel(); };
  $('#cfOn').onchange = async e => { const on = e.target.checked; if (on && !confirm(`Switch card payments ON through Cashflows${d.test ? ' (TEST account)' : ' (LIVE – real cards)'}?`)) { e.target.checked = false; return; }
    try { await api('/api/admin/cashflows', { cardPayments: on }); toast(on ? '💳 Card payments are ON (Cashflows)' : 'Card payments OFF – bank transfer only'); } catch (er) { toast(er.message); } cfPanel(); dnaPanel(); };
  if ($('#cfDel')) $('#cfDel').onclick = async () => { if (!confirm('Remove the saved Cashflows details?')) return; try { await api('/api/admin/cashflows', { clear: true }); toast('Removed'); } catch (e) { toast(e.message); } cfPanel(); };
}
async function vSettings() {
  const s = await api('/api/admin/settings');
  const f = (k, l, ph, type) => `<div><label>${l}</label><input data-k="${k}" type="${type || 'text'}" value="${esc(s[k])}" placeholder="${esc(ph || '')}"></div>`;
  $('#main').innerHTML = `<div class="ph"><h1 class="d">Settings</h1></div><form id="sf" style="max-width:980px">
  <div class="card" style="margin-bottom:14px"><h3>Bank details shown at checkout</h3><div class="formgrid">${f('accountName', 'Account name')}${f('bankName', 'Bank (optional)')}${f('sortCode', 'Sort code', '00-00-00')}${f('accountNumber', 'Account number', '12345678')}${f('reservationHours', 'Hold unpaid orders for (hours)', '12', 'number')}</div>
    <label class="switch" style="margin-top:10px"><input type="checkbox" id="bkOn" ${s.bankPayments ? 'checked' : ''}> <b>Accept bank transfer payments</b> (off = customers pay by card or balance only)</label>
    <label class="switch" style="margin-top:10px"><input type="checkbox" id="bnOn" ${s.bankNoteOn ? 'checked' : ''}> Show a note under the bank details (checkout, order emails &amp; reminders)</label>
    <input data-k="bankNote" maxlength="300" value="${esc(s.bankNote || 'We’re using these account details for now – they’ll change in the near future, so please always check the details on your latest order before paying.')}">
    <p class="muted" style="font-size:13px;margin-bottom:0">When you change the account details, customers see “⚠️ Our bank details changed” for 3 weeks, and you can email everyone with an unpaid order the new details.</p></div>
  <div class="card" style="margin-bottom:14px"><h3>👑 Weekly Elite Player draw</h3><label class="switch"><input type="checkbox" id="sElite" ${s.eliteWeekly ? 'checked' : ''}> Run a free weekly draw for everyone who makes a paid entry</label><label class="switch" style="margin-top:8px"><input type="checkbox" id="sESkip" ${s.eliteSkipMonthEnd !== false ? 'checked' : ''}> When the monthly draw is on, skip the weekly draw in the week the month ends (so weeks 1–3 are weekly and the last is the monthly)</label>
    <div class="formgrid" style="margin-top:8px"><div class="full"><label>Picture – used on every draw</label><div class="imgdrop"><div class="th" id="sEImgP" style="${img(s.eliteWeeklyImage || 'elite-weekly.jpg')}"></div><div><input type="file" id="sEImgF" accept="image/jpeg,image/png,image/webp"><div class="hint">Square images look best. JPG, PNG or WebP, max 5 MB.</div>${s.eliteWeeklyImage ? '<button type="button" class="btn ghost sm" id="sEImgR" style="margin-top:6px">Use the standard picture</button>' : ''}</div></div><input type="hidden" id="sEImg" value="${esc(s.eliteWeeklyImage || '')}"></div><div><label>Next week's prize (£)</label><input id="sEP" type="number" min="1" step="1" value="${s.eliteWeeklyNext ?? 10}"></div><div><label>Goes up by (£ each week)</label><input id="sES" type="number" min="0" step="1" value="${s.eliteWeeklyStep ?? 1}"></div><div><label>Prize paid into</label><select id="sEPay">${[['credit', '🎟️ Credit balance (to spend on entries)'], ['cash', '💷 Cash balance (can withdraw)'], ['none', 'Nothing – I’ll arrange it myself']].map(([v, l]) => `<option value="${v}" ${(s.eliteWeeklyPay || 'credit') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    <div><label>Minimum spend that week (£, 0 = any paid entry)</label><input id="sEM" type="number" min="0" step="1" value="${(s.eliteWeeklyMin || 0) / 100}"></div>
    <div><label>Draw</label><select id="sED">${[['live', '🎥 Live – I draw it myself'], ['auto', '🤖 Auto draw – runs by itself']].map(([v, l]) => `<option value="${v}" ${(s.eliteWeeklyDraw || 'live') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    <div><label>Reveal</label><select id="sEX">${[['lms', '☠️ Last Man Standing'], ['wheel', '🎡 Wheel'], ['reel', '🎰 Name reveal'], ['plinko', '🪂 Sheppey Drop'], ['scratch', '🍀 Scratch card'], ['number', '🔢 Google number']].map(([v, l]) => `<option value="${v}" ${(s.eliteWeeklyMethod || 'lms') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>
    <p class="muted" style="font-size:13px">A new "Weekly Elite Player" competition is created every Monday. Customers are entered automatically (one entry each) as soon as a paid entry is confirmed. It opens Monday and closes Sunday at 8pm – a live draw appears in Draws ready for you, an auto draw runs by itself 15 minutes after it closes. The prize goes up each week and is shown in the title, e.g. "£10 FREE CREDIT DRAW", then £11, £12…</p></div>
  <div class="card" style="margin-bottom:14px"><h3>👑 Monthly Elite Player draw</h3><label class="switch"><input type="checkbox" id="sEliteM" ${s.eliteMonthly ? 'checked' : ''}> Run a free monthly draw for everyone who makes a paid entry</label>
    <div class="formgrid" style="margin-top:8px"><div class="full"><label>Picture – used on every draw</label><div class="imgdrop"><div class="th" id="sEImgPM" style="${img(s.eliteMonthlyImage || 'elite-monthly.jpg')}"></div><div><input type="file" id="sEImgFM" accept="image/jpeg,image/png,image/webp"><div class="hint">Square images look best. JPG, PNG or WebP, max 5 MB.</div>${s.eliteMonthlyImage ? '<button type="button" class="btn ghost sm" id="sEImgRM" style="margin-top:6px">Use the standard picture</button>' : ''}</div></div><input type="hidden" id="sEImgM" value="${esc(s.eliteMonthlyImage || '')}"></div><div><label>Next month's prize (£)</label><input id="sEPM" type="number" min="1" step="1" value="${s.eliteMonthlyNext ?? 25}"></div><div><label>Goes up by (£ each month)</label><input id="sESM" type="number" min="0" step="1" value="${s.eliteMonthlyStep ?? 10}"></div><div><label>Prize paid into</label><select id="sEPayM">${[['credit', '🎟️ Credit balance (to spend on entries)'], ['cash', '💷 Cash balance (can withdraw)'], ['none', 'Nothing – I’ll arrange it myself']].map(([v, l]) => `<option value="${v}" ${(s.eliteMonthlyPay || 'cash') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    <div><label>Minimum spend that month (£, 0 = any paid entry)</label><input id="sEMM" type="number" min="0" step="1" value="${(s.eliteMonthlyMin || 0) / 100}"></div>
    <div><label>Draw</label><select id="sEDM">${[['live', '🎥 Live – I draw it myself'], ['auto', '🤖 Auto draw – runs by itself']].map(([v, l]) => `<option value="${v}" ${(s.eliteMonthlyDraw || 'live') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    <div><label>Reveal</label><select id="sEXM">${[['lms', '☠️ Last Man Standing'], ['wheel', '🎡 Wheel'], ['reel', '🎰 Name reveal'], ['plinko', '🪂 Sheppey Drop'], ['scratch', '🍀 Scratch card'], ['number', '🔢 Google number']].map(([v, l]) => `<option value="${v}" ${(s.eliteMonthlyMethod || 'lms') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div><div><label>Closes on the last day of the month at (UK time)</label><select id="sEHM">${Array.from({ length: 24 }, (_, h) => h).map(h => `<option value="${h}" ${(s.eliteMonthlyHour ?? 20) === h ? 'selected' : ''}>${h === 0 ? 'Midnight (end of the day)' : (h % 12 || 12) + (h < 12 ? 'am' : 'pm')}</option>`).join('')}</select></div></div>
    <p class="muted" style="font-size:13px">A new monthly draw opens on the 1st of each month, titled with its prize (e.g. "£25 FREE MONTHLY CASH DRAW"), going up each month. Customers are entered automatically (one entry each) as soon as a paid entry is confirmed that month. It closes on the last day at the time above – a live draw appears in Draws ready for you, an auto draw runs by itself 15 minutes after it closes.</p></div>
  <div class="card" style="margin-bottom:14px"><h3>📅 Elite Player draw dates</h3><p class="muted" style="font-size:13px;margin-top:-4px">The next 10 weeks, from what's set above (updates as you change it – save to apply). Auto draws run 15 minutes after closing. Reveal styles other than Sheppey Drop, Last Man Standing and Slots use Sheppey Drop when auto drawn.</p><div id="eliteCal"></div></div>
  <div class="card" style="margin-bottom:14px"><h3>💙 Win-back credit</h3>
    <label class="switch"><input type="checkbox" id="sWbOn" ${s.winbackOn ? 'checked' : ''}> Give free credit to customers who haven’t bought for a while</label>
    <div class="formgrid" style="margin-top:8px"><div><label>After this many days without buying</label><input id="sWbD" type="number" min="7" max="365" value="${s.winbackDays ?? 21}"></div><div><label>Credit (£)</label><input id="sWbC" type="number" min="0" step="0.5" value="${(s.winbackCredit ?? 100) / 100}"></div></div>
    <p class="muted" style="font-size:13px;margin-bottom:0">Only for registered customers who have set up their account on the new site and bought before. Once per quiet spell – they can get it again only after buying and going quiet again. Sent by app notification and email. Spend-only credit.</p></div>
  <div class="card" style="margin-bottom:14px"><h3>🍀 Bad-luck bonus</h3>
    <label class="switch"><input type="checkbox" id="sBlOn" ${s.badLuckOn ? 'checked' : ''}> Give credit to customers who spend a set amount without winning anything</label>
    <div class="formgrid" style="margin-top:8px"><div><label>Spend without a win (£)</label><input id="sBlS" type="number" min="1" step="1" value="${(s.badLuckSpend ?? 2000) / 100}"></div><div><label>Bonus credit (£)</label><input id="sBlC" type="number" min="0" step="0.5" value="${(s.badLuckCredit ?? 100) / 100}"></div></div>
    <p class="muted" style="font-size:13px;margin-bottom:0">Counts real money paid (card or bank, not credit) since their last win – main draw or instant – or their last bonus, and only from when you switch this on. Any win resets it. Registered customers only.</p></div>
  <div class="card" style="margin-bottom:14px"><h3>🎂 Birthdays & reminders</h3>
    <label class="switch"><input type="checkbox" id="sBdOn" ${s.birthdayOn ? 'checked' : ''}> Birthday credit – customers can add their birthday in My details and get free credit on the day</label>
    <div class="formgrid" style="margin-top:8px"><div><label>Birthday credit amount (£)</label><input id="sBday" type="number" min="0" step="0.5" value="${(s.birthdayCredit ?? 100) / 100}"></div><div class="hint" style="align-self:end">Credit is spend-only. A birthday can only be changed once a year, and one added in the last 30 days doesn't pay out.</div></div>
    <label class="switch"><input type="checkbox" id="sRem" ${s.remindersOn !== false ? 'checked' : ''}> Reminders: unpaid order about to expire, basket left behind (after 2 hours), favourites nearly sold out or closing</label></div>
  <div class="card" style="margin-bottom:14px"><h3>⚠️ Unpaid-order strikes</h3>
    <label class="switch"><input type="checkbox" id="sStk" ${s.strikesOn !== false ? 'checked' : ''}> When an order expires unpaid, the customer gets a strike (they're told by app notification and email)</label>
    <div class="formgrid" style="margin-top:8px"><div><label>Strikes before a pause</label><input id="sStkN" type="number" min="1" max="20" value="${s.strikeLimit ?? 5}"></div><div><label>Pause length (days)</label><input id="sStkD" type="number" min="1" max="365" value="${s.strikeBanDays ?? 7}"></div>
    <div><label>Strikes drop off after (days)</label><input id="sStkE" type="number" min="7" max="730" value="${s.strikeExpiryDays ?? 90}"></div><div class="hint" style="align-self:end">Confirming or reopening an expired order removes its strike. Clear strikes or lift a pause on the customer's page.</div></div></div>
  <div class="card" style="margin-bottom:14px"><h3>🛒 Minimum spend</h3>
    <div class="formgrid"><div><label>Minimum basket spend (£, 0 = off)</label><input id="sMinS" type="number" min="0" max="1000" step="0.5" value="${((s.minSpend || 0) / 100).toFixed(2)}"></div><div class="hint" style="align-self:end">Players must spend at least this much per order on paid competitions. If their basket is under it, checkout is held and the basket offers the tickets needed to reach it – extra tickets on what they already have, plus quick-add prizes. Free draws don't count and aren't blocked.</div></div></div>
  <div class="card" style="margin-bottom:14px"><h3>⚡ Quick add</h3>
    <div class="formgrid"><div><label>Start each prize at about (£)</label><input id="sQAT" type="number" min="1" max="100" step="0.5" value="${((s.quickAddTarget ?? 750) / 100).toFixed(2)}"></div><div class="hint" style="align-self:end">Quick add on the homepage cards and the prize page start at roughly this much – e.g. at £7.50 a 1p prize starts at 750 tickets, a 49p prize at 15 and a £9.99 prize at 1. Bundle amounts are used when they're close.</div></div></div>
  <div class="card" style="margin-bottom:14px"><h3>🏦 Bank transfer saving</h3>
    <div class="formgrid"><div><label>% off orders paid by bank transfer (0 = off)</label><input id="sBankD" type="number" min="0" max="20" step="0.05" value="${s.bankDiscount ?? 1.25}"></div><div class="hint" style="align-self:end">Shown at checkout as “we don’t pay card fees on bank transfers, so we pass that saving back to you – this means more prizes and more donated to local charitable causes”. It comes off whatever is left to pay after credit/cash, and makes transfer amounts less round so they’re easier to match on your statement. 1.25% gives the most varied amounts. Card payments don’t get it.</div></div></div>
  <div class="card" style="margin-bottom:14px"><h3>🛡️ Player protection page</h3><label class="switch"><input type="checkbox" id="sUP" ${s.uniquePence ? 'checked' : ''}> Make every bank transfer amount unique (takes 1–9p off an order when another unpaid order has the same total – makes statement matching foolproof)</label>
    <label class="switch"><input type="checkbox" id="sDcms" ${s.dcmsCode ? 'checked' : ''}> We've signed up to the UK Government's Voluntary Code of Good Practice for Prize Draw Operators</label><p class="muted" style="font-size:13px">Only tick this once you've actually signed up with DCMS – it adds a badge to the public Player protection page.</p></div>
  <div class="card" style="margin-bottom:14px" id="cfCard"><h3>💳 Cashflows account</h3><div class="muted">Loading…</div></div>
  <div class="card" style="margin-bottom:14px" id="dnaCard"><h3>💳 Card payments (DNA Payments)</h3><div class="muted">Loading…</div></div>
  <div class="card" style="margin-bottom:14px"><h3>Site</h3><div class="formgrid">${f('siteName', 'Site name')}${f('tagline', 'Tagline')}${f('siteUrl', 'Site address', 'https://…')}${f('contactEmail', 'Contact email', '', 'email')}${f('facebookUrl', 'Facebook group link', 'https://www.facebook.com/groups/…')}${f('facebookGroupName', 'Facebook group name')}${f('metaPixelId', 'Meta Pixel ID', 'e.g. 1234567890123456')}<div class="hint" style="grid-column:1/-1">Meta Pixel: paste the number from Meta Events Manager → Data sources. It only runs for visitors who accept cookies, and tracks page views, competitions viewed, add to basket, orders placed and sign-ups. Leave blank to turn it off.</div>
    <div class="full"><label class="switch"><input type="checkbox" id="sPostal" ${s.postalOn !== false ? 'checked' : ''}> Offer free postal entry</label><div class="hint">When off, every mention of postal entry disappears from the site (prize pages, homepage, FAQs, footer, terms line). ⚠️ A free entry route (or a genuine skill question) is what keeps paid prize competitions outside gambling law – check with your adviser before switching it off. Postal entries you've already received can still be added in Draws → Postal entry.</div></div>
    <div class="full"><label>Free postal entry address</label><input data-k="postalAddress" value="${esc(s.postalAddress)}"></div>
    <div class="full"><label>Categories (one per line)</label><textarea data-k="categories" rows="4">${esc(s.categories.join('\n'))}</textarea></div>
    <div class="full"><label>Short terms (shown in the footer)</label><textarea data-k="terms" rows="3">${esc(s.terms)}</textarea></div></div></div>
  <div class="card" style="margin-bottom:14px"><h3>Terms &amp; privacy pages</h3><p class="muted" style="margin-top:0;font-size:13px">These are a starting template – have them checked before you launch. Start a line with <b>## </b> for a heading and <b>- </b> for a bullet point. Customers agree to both when they register.</p>
    <label>Terms &amp; conditions</label><textarea data-k="termsFull" rows="12">${esc(s.termsFull || '')}</textarea>
    <label>Privacy policy</label><textarea data-k="privacyPolicy" rows="12">${esc(s.privacyPolicy || '')}</textarea>
    <div class="row" style="margin-top:10px"><a class="btn ghost sm" href="./#terms" target="_blank" rel="noopener">View terms ↗</a><a class="btn ghost sm" href="./#privacy" target="_blank" rel="noopener">View privacy ↗</a></div></div>
  <div class="card" style="margin-bottom:14px"><h3>Emails</h3><div class="formgrid">${f('emailFrom', 'Send emails from', 'Sheppey Elite Raffles <hello@yourdomain.co.uk>')}<div class="hint" style="align-self:end">Needs a verified domain on Resend and the RESEND_API_KEY on your server (see README).</div></div></div>
  <div class="card" style="margin-bottom:14px"><h3>🔔 Order emails to us</h3><p class="muted" style="margin-top:0;font-size:13px">Get an email at your own address whenever orders come in – with the customer, phone, amount, reference and ticket numbers. Separate several addresses with commas.</p>
    <label>Send order alerts to</label><input data-k="notifyEmail" type="text" value="${esc(s.notifyEmail || '')}" placeholder="orders@sheppeycomps.co.uk">
    <div class="ntf-grid"><label class="switch"><input type="checkbox" id="nNew" ${s.notifyNew !== false ? 'checked' : ''}> 🛒 New orders (awaiting bank transfer)</label>
    <label class="switch"><input type="checkbox" id="nPaid" ${s.notifyPaid !== false ? 'checked' : ''}> ✅ Paid automatically (card / credit)</label>
    <label class="switch"><input type="checkbox" id="nFree" ${s.notifyFree ? 'checked' : ''}> 🎟️ Free entries</label>
    <label class="switch"><input type="checkbox" id="nMan" ${s.notifyManual ? 'checked' : ''}> ✔️ Orders confirmed by staff</label>
    <label class="switch"><input type="checkbox" id="nClaim" ${s.notifyClaims !== false ? 'checked' : ''}> 👋 Imported customers moving over (setting their password)</label>
    <label class="switch"><input type="checkbox" id="nDaily" ${s.dailySummary !== false ? 'checked' : ''}> 📊 Daily summary at 9am (yesterday’s takings, wins and to-dos)</label></div>
    <label style="margin-top:10px">🚨 Email me when someone instantly wins a prize worth £… or more <small class="muted">(0 = off)</small></label><input id="nBig" type="number" min="0" step="1" value="${(s.bigWinMin ?? 10000) / 100}" style="max-width:140px"></div>
  <div class="card" style="margin-bottom:14px"><h3>📬 Automatic customer emails</h3>
    <div class="ntf-grid"><label class="switch"><input type="checkbox" id="nDraw" ${s.drawAlerts !== false ? 'checked' : ''}> 🔥 “Sold out – you’re in the draw” + live draw time emails to entrants</label>
    <label class="switch"><input type="checkbox" id="nBask" ${s.basketEmails !== false ? 'checked' : ''}> 🛒 Basket reminders (opted-in customers, max 1 a day)</label></div>
    <p class="muted" style="font-size:13px;margin-bottom:0">Draw times come from <b>App &amp; alerts → Next live draw</b> – pick the competition and time and entrants are emailed straight away, then again an hour before.</p></div>
  <div class="card" style="margin-bottom:14px"><h3>💰 Sales boosters</h3>
    <label class="switch"><input type="checkbox" id="oOn" ${s.offerOn !== false ? 'checked' : ''}> ⚡ One-tap offer after checkout – add more tickets to the same order at a discount</label>
    <div class="formgrid"><div><label>Extra tickets</label><input id="oQty" type="number" min="1" max="20" value="${s.offerQty || 3}"></div><div><label>Discount %</label><input id="oPct" type="number" min="5" max="80" value="${s.offerPct || 30}"></div><div><label>Offer lasts (minutes)</label><input id="oMin" type="number" min="2" max="60" value="${s.offerMins || 10}"></div></div>
    <label class="switch" style="margin-top:10px"><input type="checkbox" id="uOn" ${s.urgentAlerts !== false ? 'checked' : ''}> 🔥 “Only X left” alert to everyone who has entered before (push + email to opted-in)</label>
    <div class="formgrid"><div><label>Send when this % is sold</label><input id="uPct" type="number" min="50" max="99" value="${s.urgentPct || 90}"></div><div class="hint" style="align-self:end">Once per competition.</div></div></div>
  <div class="card" style="margin-bottom:14px"><h3>👑 Elite Club (members)</h3><p class="muted" style="margin-top:0;font-size:13px">Members-only draws. While this is off, members-only competitions are hidden from the site. Add members from their customer page.</p>
    <label class="switch"><input type="checkbox" id="cOn" ${s.clubOn ? 'checked' : ''}> Club switched on</label>
    <div class="formgrid"><div><label>Club name</label><input data-k="clubName" value="${esc(s.clubName || 'Elite Club')}"></div><div><label>Monthly price (£, shown to customers)</label><input id="cPr" type="number" step="0.01" min="0" value="${((s.clubPrice || 0) / 100).toFixed(2)}"></div>
    <div class="full"><label>Perks (one line)</label><input data-k="clubPerks" value="${esc(s.clubPerks || '')}" placeholder="Free entry into a members-only draw every week"></div></div></div>
  <button class="btn">Save settings</button><span class="err" id="serr" style="margin-left:12px"></span></form>`;
  dnaPanel(); cfPanel();
  // group the cards into tabs – every field stays in the one form, so Save still saves the lot
  { const TABS = [['pay', '💷 Payments', /bank details|bank transfer|card payments|cashflows|unpaid-order/i], ['players', '🙋 Players', /birthday|win-back|bad-luck|player protection|quick add|elite club/i], ['draws', '🎡 Draws', /elite player|draw/i], ['site', '🌐 Site & emails', /site|terms|emails/i]];
    const cards = $$('#sf > .card'); cards.forEach(c => { const t = (c.querySelector('h3')?.textContent || ''); c.dataset.stab = (TABS.find(x => x[2].test(t)) || TABS[3])[0]; });
    const bar = document.createElement('div'); bar.className = 'stabs'; bar.innerHTML = TABS.map(([k, l]) => `<button type="button" data-stab-go="${k}">${l}</button>`).join(''); $('#sf').prepend(bar);
    const show = k => { try { sessionStorage.setItem('ser_stab', k); } catch { } bar.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.stabGo === k)); cards.forEach(c => c.classList.toggle('hidden', c.dataset.stab !== k)); };
    bar.onclick = e => { const b = e.target.closest('[data-stab-go]'); if (b) show(b.dataset.stabGo); };
    let k0 = 'pay'; try { k0 = sessionStorage.getItem('ser_stab') || 'pay'; } catch { } show(k0); }
  // ---- Elite draw pictures ----
  ['', 'M'].forEach(x => { const f = $('#sEImgF' + x), r = $('#sEImgR' + x), dflt = x ? 'elite-monthly.jpg' : 'elite-weekly.jpg';
    if (f) f.onchange = async e => { const file = e.target.files[0]; if (!file) return; try { const u = (await api('/api/admin/upload', { dataUrl: await shrink(file) })).url; $('#sEImg' + x).value = u; $('#sEImgP' + x).style.backgroundImage = `url('${u}')`; toast('Picture ready – press Save to use it'); } catch (er) { toast(er.message); } };
    if (r) r.onclick = () => { $('#sEImg' + x).value = ''; $('#sEImgP' + x).style.backgroundImage = `url('${dflt}')`; toast('Standard picture – press Save to use it'); }; });
  // ---- Elite Player draw dates (same rules as the server) ----
  const eliteCal = () => { const el = $('#eliteCal'); if (!el) return; const DAY = 864e5, W = $('#sElite').checked, M = $('#sEliteM').checked, skip = $('#sESkip').checked, hr = +$('#sEHM').value;
    const wkStart = t => { const d = new Date(t); d.setUTCHours(0, 0, 0, 0); return d.getTime() - ((d.getUTCDay() + 6) % 7) * DAY; }, mEnd = t => { const d = new Date(t); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1); };
    const fmt = t => new Date(t).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Europe/London' }).replace(':00', '');
    const tag = (sfx, amt) => `${$('#sED' + sfx).value === 'auto' ? '🤖 Auto draw' : '🎥 Live draw'} · <b>£${amt}</b> · ${{ credit: 'paid as credit', cash: 'paid as cash', none: 'you arrange' }[$('#sEPay' + sfx).value]}`;
    const ukAt = (y, mo, d, h) => { const g = Date.UTC(y, mo, d, h), hh = +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', hourCycle: 'h23' }).format(new Date(g)); return g - (((hh - new Date(g).getUTCHours()) + 24) % 24) * 36e5; };
    const wLast = s.eliteWeekLast || {}, mLast = s.eliteMonthLast || {}; let wAmt = +$('#sEP').value || 10, mAmt = +$('#sEPM').value || 25; const wStep = +$('#sES').value || 0, mStep = +$('#sESM').value || 0;
    const rows = [], ws0 = wkStart(Date.now());
    for (let i = 0; i < 10; i++) { const ws = ws0 + i * 7 * DAY, sun = new Date(ws + 6 * DAY), close = ukAt(sun.getUTCFullYear(), sun.getUTCMonth(), sun.getUTCDate(), 20);
      if (!W || close < Date.now()) continue;
      if (M && skip && mEnd(ws) <= ws + 7 * DAY) { rows.push({ t: close, h: `<td>${fmt(close)}</td><td class="muted">Weekly – skipped (month-end week)</td><td></td>` }); continue; }
      let a; if (wLast.key === new Date(ws).toISOString()) a = wLast.amt; else { a = wAmt; wAmt += wStep; }
      rows.push({ t: close, h: `<td>${fmt(close)}</td><td>👑 <b>Weekly</b> · opens Mon ${new Date(ws).toLocaleString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })}</td><td>${tag('', a)}</td>` }); }
    if (M) { let m = Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1); const until = ws0 + 70 * DAY;
      while (m < until) { const last = new Date(mEnd(m) - DAY), g = Date.UTC(last.getUTCFullYear(), last.getUTCMonth(), last.getUTCDate(), hr), hh = +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', hourCycle: 'h23' }).format(new Date(g)), close = hr === 0 ? mEnd(m) - 60000 : g - (((hh - new Date(g).getUTCHours()) + 24) % 24) * 36e5;
        if (close > Date.now()) { let a; if (mLast.key === new Date(m).toISOString()) a = mLast.amt; else { a = mAmt; mAmt += mStep; }
          rows.push({ t: close, h: `<td>${fmt(close)}</td><td>🏆 <b>Monthly</b> · ${new Date(m).toLocaleString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</td><td>${tag('M', a)}</td>` }); } m = mEnd(m); } }
    rows.sort((a, z) => a.t - z.t);
    el.innerHTML = rows.length ? `<table class="t"><tr><th>Closes</th><th>Draw</th><th>How</th></tr>${rows.map(r => `<tr>${r.h}</tr>`).join('')}</table>` : '<p class="muted">Both draws are switched off.</p>'; };
  ['#sElite', '#sEliteM', '#sESkip', '#sEHM', '#sED', '#sEDM', '#sEP', '#sEPM', '#sES', '#sESM', '#sEPay', '#sEPayM'].forEach(q => { const i = $(q); if (i) { i.addEventListener('change', eliteCal); i.addEventListener('input', eliteCal); } }); eliteCal();
  $('#sf').onsubmit = async e => { e.preventDefault(); const b = {}; $$('[data-k]').forEach(i => b[i.dataset.k] = i.value); if ($('#nDaily')) b.dailySummary = $('#nDaily').checked; if ($('#nBig')) b.bigWinMin = Math.round((parseFloat($('#nBig').value) || 0) * 100); b.dcmsCode = $('#sDcms').checked; b.postalOn = $('#sPostal').checked; b.uniquePence = $('#sUP').checked; b.bankDiscount = parseFloat($('#sBankD').value) || 0; b.strikesOn = $('#sStk').checked; b.strikeLimit = +$('#sStkN').value; b.strikeBanDays = +$('#sStkD').value; b.strikeExpiryDays = +$('#sStkE').value; b.minSpend = Math.round((parseFloat($('#sMinS').value) || 0) * 100); b.quickAddTarget = Math.round((parseFloat($('#sQAT').value) || 7.5) * 100); b.birthdayOn = $('#sBdOn').checked; b.winbackOn = $('#sWbOn').checked; b.winbackDays = +$('#sWbD').value; b.winbackCredit = Math.round((parseFloat($('#sWbC').value) || 0) * 100); b.badLuckOn = $('#sBlOn').checked; b.badLuckSpend = Math.round((parseFloat($('#sBlS').value) || 0) * 100); b.badLuckCredit = Math.round((parseFloat($('#sBlC').value) || 0) * 100); b.remindersOn = $('#sRem').checked; b.birthdayCredit = Math.round((parseFloat($('#sBday').value) || 0) * 100);
    b.offerOn = $('#oOn').checked; b.offerQty = +$('#oQty').value; b.offerPct = +$('#oPct').value; b.offerMins = +$('#oMin').value; b.urgentAlerts = $('#uOn').checked; b.urgentPct = +$('#uPct').value;
    b.drawAlerts = $('#nDraw').checked; b.basketEmails = $('#nBask').checked; b.clubOn = $('#cOn').checked; b.clubPrice = Math.round((parseFloat($('#cPr').value) || 0) * 100);
    b.notifyClaims = $('#nClaim').checked; b.notifyNew = $('#nNew').checked; b.notifyPaid = $('#nPaid').checked; b.notifyFree = $('#nFree').checked; b.notifyManual = $('#nMan').checked;
    b.eliteWeekly = $('#sElite').checked; b.eliteWeeklyNext = +$('#sEP').value; b.eliteWeeklyStep = +$('#sES').value; b.eliteWeeklyMin = Math.round((parseFloat($('#sEM').value) || 0) * 100); b.eliteWeeklyMethod = $('#sEX').value;
    b.eliteMonthly = $('#sEliteM').checked; b.eliteMonthlyNext = +$('#sEPM').value; b.eliteMonthlyStep = +$('#sESM').value; b.eliteMonthlyMin = Math.round((parseFloat($('#sEMM').value) || 0) * 100); b.eliteMonthlyMethod = $('#sEXM').value;
    b.eliteWeeklyImage = $('#sEImg').value; b.eliteMonthlyImage = $('#sEImgM').value; b.eliteWeeklyPay = $('#sEPay').value; b.eliteMonthlyPay = $('#sEPayM').value; b.eliteWeeklyDraw = $('#sED').value; b.eliteMonthlyDraw = $('#sEDM').value; b.eliteMonthlyHour = +$('#sEHM').value; b.eliteSkipMonthEnd = $('#sESkip').checked;
    b.bankNoteOn = $('#bnOn').checked; b.bankPayments = $('#bkOn').checked;
    const save = async extra => { try { await api('/api/admin/settings', { ...b, ...extra }); toast(extra && extra.resendPending ? 'Saved – customers with unpaid orders emailed the new details' : 'Settings saved'); $('#serr').textContent = ''; Object.assign(s, b); } catch (er) { $('#serr').textContent = er.message; } };
    const changed = ['accountName', 'sortCode', 'accountNumber'].some(k => (b[k] || '') !== (s[k] || '')) && (s.accountName || s.sortCode || s.accountNumber);
    if (!changed) return save();
    openDlg(`<h3 class="d">⚠️ Change bank details?</h3><p>Please check these very carefully – customers will pay into this account:</p><table class="t"><tr><td class="muted">Account name</td><td><b>${esc(b.accountName)}</b></td></tr><tr><td class="muted">Sort code</td><td><b>${esc(b.sortCode)}</b></td></tr><tr><td class="muted">Account number</td><td><b>${esc(b.accountNumber)}</b></td></tr></table>
      <p class="muted" style="font-size:13px">Customers will see “Our bank details changed” for 3 weeks.</p><div class="row" style="gap:8px;flex-wrap:wrap;justify-content:flex-end"><button class="btn ghost" data-close>Go back</button><button class="btn ghost" id="bkOnly">Save only</button><button class="btn" id="bkSend">Save &amp; email unpaid orders</button></div>`);
    $('#bkOnly').onclick = () => { closeDlg(); save(); }; $('#bkSend').onclick = () => { closeDlg(); save({ resendPending: true }); }; };
}

// ================= SECURITY =================
async function vSecurity() {
  const [me, log, ST] = await Promise.all([api('/api/admin/me'), can('audit') ? api('/api/admin/audit') : null, can('staff') ? api('/api/admin/staff') : null]);
  $('#main').innerHTML = `<div class="ph"><h1 class="d">Security & activity</h1></div>
  <div class="cards2 even">
    <div class="card"><h3>Two-factor sign-in ${me.twoFactor ? '<span class="st confirmed">On</span>' : '<span class="st pending">Off</span>'}</h3>
      <p class="muted" style="margin-top:0">Requires a 6-digit code from Google Authenticator, Microsoft Authenticator or similar every time you sign in. Strongly recommended.</p>
      <div id="tfa">${me.twoFactor ? '<label>Current code to turn off</label><input id="tfc" inputmode="numeric" maxlength="6"><button class="btn red sm" id="tfOff" style="margin-top:10px">Turn off 2FA</button>' : '<button class="btn" id="tfSet">Set up 2FA</button>'}</div><div class="err" id="tfErr"></div></div>
    <div class="card"><h3>Password & sessions</h3><form id="pwf"><label>Current password</label><input type="password" id="pc" autocomplete="current-password" required><label>New password (12+ characters, letters and numbers)</label><input type="password" id="pn" autocomplete="new-password" minlength="12" required>
      <button class="btn sm" style="margin-top:12px">Change password</button><div class="err" id="pwErr"></div></form>
      <p class="muted" style="font-size:13px">You're signed in on ${me.sessions} device${me.sessions === 1 ? '' : 's'}. Sessions end after 2 hours idle.</p><button class="btn ghost sm" id="allOut">Sign out everywhere</button></div>
  </div>
  ${ST ? `<div class="card"><h3>👥 Staff accounts</h3>
    <div class="tw"><table class="t"><thead><tr><th>Person</th><th>Access</th><th>2FA</th><th>Last sign in</th><th></th></tr></thead>
    ${ST.staff.map(a => `<tr class="${a.disabled ? 'off' : ''}"><td><b>${esc(a.name)}</b>${a.me ? ' <span class="muted">(you)</span>' : ''}<br><small class="muted">${esc(a.email)}</small>${a.mustChange ? '<br><span class="st pending">hasn’t signed in yet</span>' : ''}${a.disabled ? '<br><span class="st expired">switched off</span>' : ''}</td>
      <td><select data-st-role="${a.id}" ${a.me ? 'disabled' : ''}>${ST.roles.map(r => `<option value="${r}" ${a.role === r ? 'selected' : ''}>${ROLE_INFO[r][0]}</option>`).join('')}</select>
        ${a.role === 'employee' || a.role === 'viewer' ? `<label class="switch" style="margin-top:6px;font-size:12px"><input type="checkbox" data-st-pay="${a.id}" ${a.canPay ? 'checked' : ''}> ${a.role === 'viewer' ? 'Can see' : 'Can check & confirm'} payments</label>` : ''}</td>
      <td>${a.twoFactor ? '🔐' : '<span class="muted">off</span>'}</td><td class="muted">${a.lastLogin ? dt(a.lastLogin) : 'never'}</td>
      <td style="text-align:right;white-space:nowrap">${a.me ? '' : `<button class="btn ghost sm" data-st-reset="${a.id}">New password</button> <button class="btn ${a.disabled ? '' : 'red'} sm" data-st-off="${a.id}" data-v="${a.disabled ? 0 : 1}">${a.disabled ? 'Switch on' : 'Switch off'}</button>`}</td></tr>`).join('')}</table></div>
    <h3 style="margin-top:16px">➕ Add a staff member</h3>
    <form id="stf"><div class="formgrid"><div><label>Name</label><input id="stN" maxlength="60" placeholder="e.g. Sam"></div><div><label>Email</label><input id="stE" type="email" required placeholder="sam@example.com"></div></div>
      <label>Access</label><div class="role-pick">${ST.roles.map(r => `<label><input type="radio" name="stR" value="${r}" ${r === 'employee' ? 'checked' : ''}><b>${ROLE_INFO[r][0]}</b><small>${ROLE_INFO[r][1]}</small></label>`).join('')}</div>
      <label class="switch" style="margin-top:8px"><input type="checkbox" id="stP"> Employee/viewer can also check and confirm bank-transfer payments (sees order amounts only – not revenue, balances, payouts or bank details)</label>
      <button class="btn" style="margin-top:12px">Create account</button><div class="err" id="stErr"></div></form>
    <p class="hint">They get a temporary password to sign in at <b>${esc(location.origin + location.pathname)}</b> and must choose their own straight away. Everything staff do is in the activity log, and anything they try that their access doesn't allow is blocked and logged. Ask everyone to turn on 2FA.</p></div>` : ''}
  ${log ? `<div class="card"><h3>Activity log</h3><div class="tw"><table class="t"><thead><tr><th>When</th><th>Who</th><th>Action</th><th>Details</th><th>IP</th></tr></thead><tbody>
  ${log.map(l => `<tr><td class="muted" style="white-space:nowrap">${dt(l.at)}</td><td>${esc(l.who)}</td><td><b style="color:${/fail|lock|void/.test(l.action) ? 'var(--red2)' : 'var(--text)'}">${esc(l.action)}</b></td><td>${esc(l.detail)}</td><td class="muted">${esc(l.ip)}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">Nothing yet.</td></tr>'}</tbody></table></div></div>` : ''}`;
  const showPw = (email, pw) => openDlg(`<h3>Temporary password</h3><p>Give this to <b>${esc(email)}</b> (in person or by text – not in a group chat). They have to choose their own password as soon as they sign in.</p><div class="secret" style="font-size:22px;text-align:center">${esc(pw)}</div><p class="muted" style="font-size:13px">Sign-in page: ${esc(location.origin + location.pathname)}</p><div class="row" style="justify-content:flex-end"><button class="btn ghost sm" data-copy="${esc(pw)}">Copy</button><button class="btn sm" data-close>Done</button></div>`);
  const stf = $('#stf'); if (stf) stf.onsubmit = async e => { e.preventDefault(); $('#stErr').textContent = ''; try { const r = await api('/api/admin/staff', { name: $('#stN').value, email: $('#stE').value, role: (stf.querySelector('[name=stR]:checked') || {}).value, canPay: $('#stP').checked }); await vSecurity(); showPw(r.staff.email, r.tempPassword); } catch (er) { $('#stErr').textContent = er.message; } };
  const upd = async (id, body) => { try { await api('/api/admin/staff/' + id, body); toast('Staff access updated'); } catch (er) { toast(er.message, true); } vSecurity(); };
  $$('[data-st-role]').forEach(x => x.onchange = () => upd(x.dataset.stRole, { role: x.value }));
  $$('[data-st-pay]').forEach(x => x.onchange = () => upd(x.dataset.stPay, { canPay: x.checked }));
  $$('[data-st-off]').forEach(x => x.onclick = () => x.dataset.v === '1' ? confirmDlg('Switch off this account?', 'They’re signed out straight away and can’t sign in until you switch it back on.', 'Switch off', () => upd(x.dataset.stOff, { disabled: true })) : upd(x.dataset.stOff, { disabled: false }));
  $$('[data-st-reset]').forEach(x => x.onclick = () => confirmDlg('Give them a new password?', 'Signs them out everywhere, turns off their 2FA and creates a new temporary password.', 'Create', async () => { const r = await api(`/api/admin/staff/${x.dataset.stReset}/reset`, {}); const a = ST.staff.find(y => y.id === x.dataset.stReset); showPw(a.email, r.tempPassword); }));
  const set = $('#tfSet'); if (set) set.onclick = async () => {
    try { const r = await api('/api/admin/2fa/setup', {});
      $('#tfa').innerHTML = `<p>1. In your authenticator app, add an account and enter this key:</p><div class="secret">${esc(r.secret.replace(/(.{4})/g, '$1 ').trim())}</div><p style="margin-bottom:0">2. Enter the 6-digit code it shows:</p><input id="tfc" inputmode="numeric" maxlength="6" style="margin-top:8px"><button class="btn sm" id="tfOn" style="margin-top:10px">Turn on 2FA</button>`;
      $('#tfOn').onclick = async () => { try { await api('/api/admin/2fa/enable', { code: $('#tfc').value }); ME.twoFactor = true; toast('Two-factor sign-in is on'); route(); } catch (e) { $('#tfErr').textContent = e.message; } };
    } catch (e) { $('#tfErr').textContent = e.message; } };
  const off = $('#tfOff'); if (off) off.onclick = async () => { try { await api('/api/admin/2fa/disable', { code: $('#tfc').value }); ME.twoFactor = false; toast('2FA turned off'); route(); } catch (e) { $('#tfErr').textContent = e.message; } };
  $('#pwf').onsubmit = async e => { e.preventDefault(); try { await api('/api/admin/password', { current: $('#pc').value, next: $('#pn').value }); e.target.reset(); toast('Password changed – other devices signed out'); } catch (er) { $('#pwErr').textContent = er.message; } };
  $('#allOut').onclick = () => confirmDlg('Sign out everywhere?', 'Ends every admin session, including this one.', 'Sign out all', async () => { await api('/api/admin/logout-all', {}); ME = null; renderLogin(); });
}


// ================= ANALYTICS =================
let anaDays = 30;
const dayS = d => new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const dayL = d => new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const niceMax = v => { if (!(v > 0)) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))), f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; };
const pctD = (cur, prev) => prev > 0 ? Math.round((cur - prev) / prev * 100) : null;
const deltaChip = (cur, prev) => { const d = pctD(cur, prev); if (d === null) return cur > 0 ? '<i class="dl up">new</i>' : ''; return `<i class="dl ${d >= 0 ? 'up' : 'dn'}">${d >= 0 ? '▲' : '▼'} ${Math.abs(d)}%</i>`; };
// one SVG chart: bars and/or lines over the days, with a hover tooltip on every day
function anaChart(rows, { bars, lines = [], fmt = v => v, h = 230, tip, noX, W = 720 }) {
  const H = h, P = { l: 54, r: 10, t: 12, b: 26 }, n = rows.length, iw = W - P.l - P.r, ih = H - P.t - P.b;
  const all = [...(bars ? rows.map(r => r[bars.key]) : []), ...lines.flatMap(l => rows.map(r => r[l.key]))], max = niceMax(Math.max(...all, 1));
  const x = i => P.l + (n === 1 ? iw / 2 : i / (n - 1) * iw), bw = Math.max(2, iw / n * 0.7), y = v => P.t + ih - v / max * ih;
  const grid = [0, .25, .5, .75, 1].map(f => `<line x1="${P.l}" x2="${W - P.r}" y1="${y(max * f).toFixed(1)}" y2="${y(max * f).toFixed(1)}" stroke="#1e2b57"/><text x="${P.l - 8}" y="${(y(max * f) + 4).toFixed(1)}" text-anchor="end" fill="#94a0c4" font-size="11">${fmt(max * f)}</text>`).join('');
  const step = Math.max(1, Math.ceil(n / (W < 600 ? 5 : 7))), xl = noX ? '' : rows.map((r, i) => (i % step === 0 && (n - 1 - i >= step * 0.6 || i === n - 1)) || i === n - 1 ? `<text x="${x(i).toFixed(1)}" y="${H - 7}" text-anchor="${i === n - 1 && n > 8 ? 'end' : 'middle'}" fill="#94a0c4" font-size="11">${dayS(r.d)}</text>` : '').join('');
  const barSvg = bars ? rows.map((r, i) => { const v = r[bars.key], hh = Math.max(v > 0 ? 1.5 : 0, v / max * ih); return `<rect x="${(x(i) - bw / 2).toFixed(1)}" y="${(P.t + ih - hh).toFixed(1)}" width="${bw.toFixed(1)}" height="${hh.toFixed(1)}" rx="${bw > 5 ? 2 : 0}" fill="${bars.color}"/>`; }).join('') : '';
  const lineSvg = lines.map(l => { const pts = rows.map((r, i) => `${x(i).toFixed(1)},${y(r[l.key]).toFixed(1)}`); return `${l.area ? `<path d="M${x(0).toFixed(1)},${y(0)} L${pts.join(' L')} L${x(n - 1).toFixed(1)},${y(0)}Z" fill="${l.color}" opacity=".13"/>` : ''}<polyline fill="none" stroke="${l.color}" stroke-width="${l.w || 2.4}" ${l.dash ? 'stroke-dasharray="5 4"' : ''} stroke-linejoin="round" stroke-linecap="round" points="${pts.join(' ')}"/>`; }).join('');
  const hot = rows.map((r, i) => `<rect class="hov" x="${(x(i) - iw / n / 2).toFixed(1)}" y="${P.t}" width="${(iw / n).toFixed(1)}" height="${ih}" fill="#fff" opacity="0"><title>${esc(dayL(r.d))}\n${esc(tip(r))}</title></rect>`).join('');
  return `<svg class="anac" viewBox="0 0 ${W} ${H}" role="img">${grid}${xl}${barSvg}${lineSvg}${hot}</svg>`;
}
const hbars = (items, fmt) => { const max = Math.max(1, ...items.map(i => i.v)); return items.length ? `<div class="hb">${items.map(i => `<div class="hbr"><span class="hbl" title="${esc(i.l)}">${i.img ? `<s class="th" style="${img(i.img)}"></s>` : ''}${esc(i.l)}</span><span class="hbt"><i style="width:${Math.max(2, i.v / max * 100)}%"></i></span><b>${fmt(i.v)}</b></div>`).join('')}</div>` : '<p class="muted">Nothing yet.</p>'; };
const stack = (parts) => { const tot = parts.reduce((a, p) => a + p.v, 0); return tot ? `<div class="stk">${parts.filter(p => p.v).map(p => `<i style="width:${p.v / tot * 100}%;background:${p.c}" title="${esc(p.l)}"></i>`).join('')}</div><div class="stkl">${parts.filter(p => p.v).map(p => `<span><i style="background:${p.c}"></i>${esc(p.l)} <b>${Math.round(p.v / tot * 100)}%</b></span>`).join('')}</div>` : '<p class="muted">Nothing yet.</p>'; };
async function vAnalytics() {
  const A = await api('/api/admin/analytics?days=' + anaDays), T = A.totals, P = A.prev, rows = A.days;
  const conv = T.visitors ? T.orders / T.visitors * 100 : 0, convP = P.visitors ? P.orders / P.visitors * 100 : 0, aov = T.orders ? T.revenue / T.orders : 0, aovP = P.orders ? P.revenue / P.orders : 0;
  const best = rows.reduce((a, r) => r.revenue > a.revenue ? r : a, rows[0]), hrMax = A.hours.rev.indexOf(Math.max(...A.hours.rev)), vMax = A.hours.views.indexOf(Math.max(...A.hours.views));
  const hr = h => `${String(h).padStart(2, '0')}:00`, trackOn = A.since && A.days.some(r => r.views);
  const ma = rows.map((r, i) => ({ ...r, avg: rows.slice(Math.max(0, i - 6), i + 1).reduce((a, x) => a + x.revenue, 0) / Math.min(7, i + 1) }));
  const hrRows = A.hours.rev.map((v, i) => ({ d: '2000-01-01', i, revenue: v, views: A.hours.views[i] }));
  const PAYL = { card: ['💳 Card / Apple Pay', '#5b8cff'], bank: ['🏦 Bank transfer', '#22d36b'], balance: ['🎟️ Account balance', '#ffc400'], postal: ['📮 Postal', '#b07cff'], other: ['🎫 Free / prize entries', '#94a0c4'] };
  const kpi = (l, v, ch, sub) => `<div class="kpi"><small>${l}</small><b>${v}</b><span>${ch || ''} ${sub || ''}</span></div>`;
  $('#main').innerHTML = `
  <div class="ph"><h1 class="d">Analytics</h1><div class="row"><span class="onl" title="Visitors on the site in the last 5 minutes"><i></i> <b>${A.online}</b> on the site now</span>
    <div class="seg">${[7, 30, 90, 365].map(d => `<button class="${anaDays === d ? 'on' : ''}" data-ana="${d}">${d === 365 ? '1 year' : d + ' days'}</button>`).join('')}</div></div></div>
  <div class="kpis k4">
    ${kpi('Total revenue', gbp(T.revenue), deltaChip(T.revenue, P.revenue), `vs previous ${anaDays}d · includes credit & balance`)}
    ${kpi('💳 Cashflows revenue', gbp(T.cardIn || 0), deltaChip(T.cardIn || 0, P.cardIn || 0), `real £ taken by card${(T.moneyIn || 0) > (T.cardIn || 0) ? ` · + ${gbp(T.moneyIn - T.cardIn)} bank transfer` : ''}`)}
    ${kpi('Paid orders', T.orders.toLocaleString(), deltaChip(T.orders, P.orders), `${T.tickets.toLocaleString()} tickets sold`)}
    ${kpi('Visitors', trackOn ? T.visitors.toLocaleString() : '—', trackOn ? deltaChip(T.visitors, P.visitors) : '', trackOn ? `${T.views.toLocaleString()} page views` : 'tracking starting')}
    ${kpi('Conversion', trackOn && T.visitors ? conv.toFixed(1) + '%' : '—', trackOn ? deltaChip(conv, convP) : '', 'visitors who bought')}
    ${kpi('Average order', gbp(aov), deltaChip(aov, aovP), T.orders ? `${(T.tickets / T.orders).toFixed(1)} tickets each` : '')}
    ${kpi('New sign-ups', T.signups.toLocaleString(), deltaChip(T.signups, P.signups), `${A.users.toLocaleString()} registered in total`)}
    ${kpi('Buyers', A.buyers.total.toLocaleString(), '', `${A.buyers.fresh} new · ${A.buyers.repeat} returning`)}
    ${kpi('Paid out', gbp(A.paidOut), '', 'withdrawals paid')}
  </div>
  <div class="card"><h3>💷 Daily revenue <span class="muted" style="font-size:13px">${gbp(T.revenue)} · best day ${best && best.revenue ? dayL(best.d) + ' (' + gbp(best.revenue) + ')' : '—'}</span></h3>
    <div class="lg"><span><i style="background:#ff1f3d"></i>Revenue</span><span><i style="background:#ffc400"></i>7-day average</span></div>
    ${anaChart(ma, { bars: { key: 'revenue', color: '#ff1f3d' }, lines: [{ key: 'avg', color: '#ffc400', dash: true, w: 2 }], fmt: v => '£' + Math.round(v / 100).toLocaleString(), tip: r => `${gbp(r.revenue)} · ${r.orders} order${r.orders === 1 ? '' : 's'} · ${r.tickets} tickets` })}</div>
  <div class="cards2 even">
    <div class="card"><h3>👀 Visitors <span class="muted" style="font-size:13px">${trackOn ? T.visitors.toLocaleString() + ' people · ' + T.views.toLocaleString() + ' views' : ''}</span></h3>
      ${trackOn ? `<div class="lg"><span><i style="background:#5b8cff"></i>Visitors</span><span><i style="background:#8a93b5"></i>Page views</span></div>${anaChart(rows, { lines: [{ key: 'views', color: '#8a93b5', w: 1.6 }, { key: 'visitors', color: '#5b8cff', area: true }], h: 220, W: 480, tip: r => `${r.visitors} visitors · ${r.views} page views` })}` : '<p class="muted">Visits are counted from now on – this fills in as people use the site. It uses no cookies and stores nothing personal.</p>'}</div>
    <div class="card"><h3>🧾 Orders &amp; sign-ups</h3>
      <div class="lg"><span><i style="background:#22d36b"></i>Paid orders</span><span><i style="background:#b07cff"></i>New sign-ups</span></div>${anaChart(rows, { lines: [{ key: 'orders', color: '#22d36b', area: true }, { key: 'signups', color: '#b07cff' }], h: 220, W: 480, tip: r => `${r.orders} order${r.orders === 1 ? '' : 's'} · ${r.signups} sign-up${r.signups === 1 ? '' : 's'}` })}</div>
  </div>
  <div class="cards2 even">
    <div class="card"><h3>🔻 Funnel</h3>${trackOn ? (() => { const f = [['Visitors', T.visitors], ['Signed up', T.signups], ['Bought', A.buyers.total]]; return `<div class="fun">${f.map(([l, v], i) => `<div class="fnr"><span>${l}</span><div class="fnb"><i style="width:${f[0][1] ? Math.max(3, v / f[0][1] * 100) : 3}%"></i></div><b>${v.toLocaleString()}${i && f[i - 1][1] ? ` <small class="muted">${(v / f[i - 1][1] * 100).toFixed(1)}%</small>` : ''}</b></div>`).join('')}</div>`; })() : '<p class="muted">Needs visitor data first.</p>'}
      <p class="muted" style="font-size:12px;margin-top:10px">Sign-ups and buyers in the period – not all of them visited in the period, so treat this as a guide.</p></div>
    <div class="card"><h3>💡 At a glance</h3><ul class="ins">
      <li>Best day: <b>${best && best.revenue ? dayL(best.d) : '—'}</b>${best && best.revenue ? ' · ' + gbp(best.revenue) : ''}</li>
      <li>Biggest sales hour: <b>${Math.max(...A.hours.rev) ? hr(hrMax) + '–' + hr((hrMax + 1) % 24) : '—'}</b></li>
      <li>Busiest browsing hour: <b>${Math.max(...A.hours.views) ? hr(vMax) + '–' + hr((vMax + 1) % 24) : '—'}</b></li>
      <li>Revenue per visitor: <b>${trackOn && T.visitors ? gbp(T.revenue / T.visitors) : '—'}</b></li>
      <li>Returning buyers: <b>${A.buyers.total ? Math.round(A.buyers.repeat / A.buyers.total * 100) + '%' : '—'}</b> of ${A.buyers.total}</li>
      <li>Sessions started: <b>${trackOn ? A.sessions.toLocaleString() : '—'}</b></li></ul></div>
  </div>
  <div class="cards2 even">
    <div class="card"><h3>⏰ Sales by hour of day</h3>${anaChart(hrRows.map(r => ({ ...r, d: '2000-01-01' })), { bars: { key: 'revenue', color: '#ff7a1f' }, fmt: v => '£' + Math.round(v / 100).toLocaleString(), h: 200, W: 480, noX: true, tip: r => `${hr(r.i)} · ${gbp(r.revenue)}` })}
      <div class="hrl">${[0, 6, 12, 18, 23].map(h => `<span>${hr(h)}</span>`).join('')}</div></div>
    <div class="card"><h3>🏆 Top competitions by revenue</h3>${hbars(A.comps.map(c => ({ l: c.title, v: c.rev, img: c.image })), gbp)}</div>
  </div>
  <div class="cards2 even">
    <div class="card"><h3>📄 Most viewed pages</h3>${trackOn ? hbars(A.pages.map(p => ({ l: p.label, v: p.n })), v => v.toLocaleString()) : '<p class="muted">Fills in as visitors browse.</p>'}</div>
    <div class="card"><h3>🔗 Where visitors come from</h3>${trackOn ? hbars(A.refs.map(r => ({ l: r.r === 'direct' ? 'Direct / bookmarks / apps' : r.r, v: r.n })), v => v.toLocaleString()) : '<p class="muted">Fills in as visitors arrive.</p>'}
      <h3 style="margin-top:18px">📱 Devices</h3>${stack([{ l: 'Phone', v: A.devices.m, c: '#ff1f3d' }, { l: 'Tablet', v: A.devices.t, c: '#ffc400' }, { l: 'Desktop', v: A.devices.d, c: '#5b8cff' }])}</div>
  </div>
  <div class="card"><h3>💳 How people pay</h3>${(() => { const o = Object.entries(A.pay); return o.length ? stack(o.map(([k, v]) => ({ l: `${(PAYL[k] || [k])[0]} · ${gbp(v.rev)}`, v: v.rev, c: (PAYL[k] || [0, '#888'])[1] }))) : '<p class="muted">No paid orders in this period.</p>'; })()}</div>
  ${A.since ? `<p class="muted" style="font-size:12px;text-align:center;margin:6px 0 18px">Visitor tracking started ${dayL(A.since)}. Visitors are counted once a day without cookies or stored IP addresses. Times are UK time.</p>` : ''}`;
  $$('[data-ana]').forEach(b => b.onclick = () => { anaDays = +b.dataset.ana; vAnalytics(); });
}

// ================= EVENTS / BOOT =================
document.addEventListener('click', async e => {
  { const sm = e.target.closest('.nv-g > summary'); if (sm) { const g = sm.parentElement.dataset.ng; setTimeout(() => { sm.parentElement.open ? navOpen.add(g) : navOpen.delete(g); }, 0); return; } }
  const t = e.target.closest('button, a'); if (!t) return;
  if (t.hasAttribute('data-close')) closeDlg();
  if (t.hasAttribute('data-logout')) { try { await api('/api/admin/logout', {}); } catch {} ME = null; renderLogin(); }
  if (t.hasAttribute('data-side')) $('#side').classList.toggle('on');
  if (t.closest && t.closest('#side a[href^="#"]')) $('#side').classList.remove('on');
  if (t.closest('.side') && t.tagName === 'A') $('#side').classList.remove('on');
  if (t.dataset.confirm) { if (!cache.orders || !cache.orders.some(o => o.id === t.dataset.confirm)) cache.orders = await api('/api/admin/orders'); orderAction(t.dataset.confirm, 'confirm'); }
  if (t.dataset.cancel) orderAction(t.dataset.cancel, 'cancel');
  if (t.dataset.reopen) orderAction(t.dataset.reopen, 'reopen');
  if (t.dataset.cfcheck) { t.disabled = true; try { const r = await api(`/api/admin/orders/${t.dataset.cfcheck}/cfcheck`, {}); toast(r.state === 'paid' ? '✅ Payment found – order confirmed' : r.state === 'pending' ? 'Cashflows shows no completed payment yet' : r.state === 'failed' ? 'Cashflows shows the payment failed' : r.state === 'problem' ? '⚠️ ' + (r.order?.card?.problem || 'Problem – check Cashflows') : 'Could not reach Cashflows – try again'); } catch (e) { toast(e.message); } route(); }
  if (t.dataset.of) { ordFilter = t.dataset.of; vOrders(); }
  if (t.hasAttribute('data-postal')) postalDialog();
  if (t.dataset.don) donationDialog(t.dataset.don);
  if (t.dataset.ublock) { if (!t.dataset.off) return blockDlg(t.dataset.ublock, t.dataset.name || 'this customer', route); if (!confirm('Unblock this customer?')) return; await api(`/api/admin/users/${t.dataset.ublock}/block`, { blocked: false }); toast('Customer unblocked'); route(); return; }
  if (t.dataset.ustrikes) { if (!confirm(t.dataset.unban ? 'Clear strikes and let them enter again now?' : 'Clear this customer’s strikes?')) return; await api(`/api/admin/users/${t.dataset.ustrikes}/strikes`, { unban: !!t.dataset.unban }); toast('Strikes cleared'); route(); return; }
  if (t.dataset.uverify) { await api(`/api/admin/users/${t.dataset.uverify}/verify`, {}); toast('Email marked as confirmed'); route(); }
  if (t.dataset.ureset) {
    const id = t.dataset.ureset;
    confirmDlg('Send a password reset?', 'This emails the customer a link to choose a new password. It works for 24 hours, and you\'ll also get the link to send by text if they can\'t find the email.', 'Send reset link', async () => {
      const r = await api(`/api/admin/users/${id}/reset`, {});
      setTimeout(() => openDlg(`<h3 class="d">Reset link sent ✅</h3><p>Emailed to <b>${esc(r.email)}</b>. You can also copy it and text it to <b>${esc(r.phone)}</b>:</p>
        <div class="secret" style="font-size:13px;letter-spacing:0;text-align:left">${esc(r.link)}</div>
        <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px"><button class="btn ghost" data-copy="${esc(r.link)}">Copy link</button><button class="btn" data-close>Done</button></div>`), 50);
    });
  }
  if (t.dataset.croom) { chatRoomA = t.dataset.croom; vChat(); }
  if (t.dataset.delmsg) { await api('/api/admin/chat/' + t.dataset.delmsg, null, 'DELETE'); toast('Message deleted'); location.hash === '#chat' ? vChat() : t.closest('.acm')?.remove(); }
  if (t.dataset.mute) { await api('/api/admin/chat/mute', { userId: t.dataset.mute, on: t.dataset.on === '1' }); toast(t.dataset.on === '1' ? 'Muted' : 'Unmuted'); vChat(); }
  if (t.dataset.golive) { await api('/api/admin/live', { on: t.dataset.golive === '1', compId: t.dataset.comp || null }); toast(t.dataset.golive === '1' ? 'You\'re live – the Live draw chat is lit up' : 'Live draw ended'); route(); }
  if (t.dataset.reveal) { try { const r = await api(`/api/admin/users/${t.dataset.reveal}/payout`); openDlg(`<h3 class="d">Bank details</h3><table class="t"><tr><td class="muted">Name</td><td><b>${esc(r.name)}</b></td></tr><tr><td class="muted">Sort code</td><td><b>${esc(r.sortCode.replace(/(\d\d)(\d\d)(\d\d)/, '$1-$2-$3'))}</b> <button class="btn ghost sm" data-copy="${esc(r.sortCode)}">Copy</button></td></tr><tr><td class="muted">Account</td><td><b>${esc(r.accountNumber)}</b> <button class="btn ghost sm" data-copy="${esc(r.accountNumber)}">Copy</button></td></tr></table><p class="muted" style="font-size:12px">Viewing is recorded in the security log.</p><button class="btn block" data-close>Close</button>`); } catch (er) { toast(er.message, true); } }
  if (t.dataset.iddoc) { try { const r = await api(`/api/admin/users/${t.dataset.iddoc}/iddoc/${t.dataset.i}`); openDlg(`<button class="x" data-close>×</button><h3 class="d">${esc(r.kind)} · ${dt(r.at)}</h3><img src="${r.dataUrl}" alt="" style="width:100%;border-radius:12px;margin-top:8px"><p class="muted" style="font-size:12px">Check the name and date of birth match the account. Viewing is logged.</p>`, 'wide'); } catch (er) { toast(er.message, true); } }
  if (t.dataset.idok) { await api(`/api/admin/users/${t.dataset.idok}/identity`, { status: 'verified' }); toast('ID verified – customer emailed'); route(); }
  if (t.dataset.idno) { const id = t.dataset.idno; openDlg(`<h3 class="d">Reject ID document</h3><label>Reason (sent to the customer)</label><input id="idr" placeholder="e.g. Photo is blurry – name not readable"><div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px"><button class="btn ghost" data-close>Cancel</button><button class="btn red" id="idrOk">Reject</button></div>`); $('#idrOk').onclick = async () => { await api(`/api/admin/users/${id}/identity`, { status: 'rejected', note: $('#idr').value }); closeDlg(); toast('Customer asked to upload again'); route(); }; }
  if (t.dataset.wpaid) confirmDlg('Mark as paid?', `Only do this once you've sent <b>${esc(t.dataset.amt)}</b> from your bank. The customer is emailed.`, 'Mark paid', async () => { await api(`/api/admin/withdrawals/${t.dataset.wpaid}/paid`, {}); toast('Marked paid'); route(); });
  if (t.dataset.wrej) { const id = t.dataset.wrej; openDlg(`<h3 class="d">Return withdrawal</h3><p class="muted">The money goes back into the customer's balance.</p><label>Reason</label><input id="wr"><div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px"><button class="btn ghost" data-close>Cancel</button><button class="btn red" id="wrOk">Return to balance</button></div>`); $('#wrOk').onclick = async () => { await api(`/api/admin/withdrawals/${id}/reject`, { note: $('#wr').value }); closeDlg(); toast('Returned to balance'); route(); }; }
  if (t.dataset.copy) { try { await navigator.clipboard.writeText(t.dataset.copy); toast('Copied'); } catch { toast('Copy not available here', true); } }
  if (t.dataset.mail) { const m = cache.emails[+t.dataset.mail]; openDlg(`<button class="x" data-close>×</button><h3 class="d" style="font-size:18px">${esc(m.subject)}</h3><p class="muted" style="margin:4px 0 10px">To ${esc(m.to)} · ${dt(m.at)}</p><iframe class="mail" sandbox srcdoc="${esc(m.html)}"></iframe>`, 'wide'); }
});
window.addEventListener('hashchange', route);
function renderChangePw() {
  $('#app').innerHTML = `<div class="login"><form class="box" id="cpf"><img src="logo.jpg" alt="">
    <h2 class="d" style="text-align:center;margin:0 0 4px">Choose your password</h2>
    <p class="muted" style="text-align:center;margin:0 0 8px">Welcome ${esc(ME.name || '')}! You signed in with a temporary password – pick your own to carry on.</p>
    <label>Temporary password</label><input id="cp0" type="password" autocomplete="current-password" required>
    <label>New password (12+ characters, letters and numbers)</label><input id="cp1" type="password" autocomplete="new-password" minlength="12" required>
    <button class="btn lg block" style="margin-top:18px">Save & continue</button><div class="err" id="cperr"></div>
    <button type="button" class="btn ghost sm block" data-logout style="margin-top:10px">Sign out</button></form></div>`;
  $('#cpf').onsubmit = async e => { e.preventDefault(); try { await api('/api/admin/password', { current: $('#cp0').value, next: $('#cp1').value }); await boot(); } catch (er) { $('#cperr').textContent = er.message; } };
}
const can = k => !!(ME && ME.perms && ME.perms[k]);
const ROLE_INFO = { owner: ['👑 Owner', 'Everything, including staff accounts'], admin: ['🛡️ Admin', 'Everything except staff accounts'], employee: ['🧑‍💼 Employee', 'Competitions, draws, live, chat, customers & app alerts – no money'], viewer: ['👀 Viewer', 'Can look around but not change anything – no money'] };
async function boot() {
  try { ME = await api('/api/admin/me'); } catch { return renderLogin(); }
  if (ME.mustChange) return renderChangePw();
  if (location.hash !== '#dashboard') history.replaceState(null, '', location.pathname + location.search + '#dashboard');
  route();
}
boot();
setInterval(() => { if (ME && !document.hidden && !dlg().open && /^#(dashboard|orders)?$/.test(location.hash || '#dashboard') && !document.activeElement?.matches('input,textarea,select')) route(); }, 60000);
// ---------- JACKPOT: a % of every confirmed order grows a pot that drops on a random ticket at a random amount ----------
async function vJackpot() {
  const d = await api('/api/admin/jackpot'), S = d.settings, R = d.round;
  const pnd = v => ((Number(v) || 0) / 100).toFixed(2);
  $('#main').innerHTML = `<div class="ph"><h1 class="d">💰 Jackpot</h1>${d.on ? '<span class="st confirmed">Running</span>' : '<span class="st pending">Off</span>'}</div>
  <p class="muted" style="margin-top:-6px">A share of every confirmed order goes into the pot. When each round starts, a secret drop point is picked at random – to the penny – between your minimum and your cap. When the pot reaches it, one confirmed ticket from this round wins the lot, paid straight to their account. Nobody, including you, can see the drop point until it drops.</p>
  <div class="jpa-grid">
    <div class="card"><h3>This round ${R ? '#' + R.n : ''}</h3>${R ? `<div class="jpa-pot">${gbp(R.pot)}</div><div class="jpa-bar"><i style="width:${Math.min(100, R.pot / R.cap * 100).toFixed(1)}%"></i></div>
      <div class="jpa-stats"><div><b>${gbp(R.min)}</b><small>Can drop from</small></div><div><b>${gbp(R.cap)}</b><small>Must drop by</small></div><div><b>${R.entries.toLocaleString()}</b><small>Entries (tickets)</small></div><div><b>${R.orders}</b><small>Orders added</small></div><div><b>${gbp(R.added)}</b><small>Added by orders</small></div><div><b>${gbp(R.seed)}</b><small>Started at</small></div></div>
      <div class="hint">Started ${new Date(R.startedAt).toLocaleString('en-GB')} · fingerprint <code style="word-break:break-all">${esc(R.commit || '…')}</code></div>
      <div class="row" style="margin-top:10px"><input id="jpTop" type="number" min="0.01" step="0.01" placeholder="£" style="max-width:110px"><button class="btn ghost sm" id="jpTopBtn">Top up the pot</button></div><div class="hint">Add your own money to make the pot bigger (e.g. a promotion). If it passes the drop point it drops straight away.</div>`
      : '<p class="muted">Switch the jackpot on to start the first round.</p>'}</div>
    <div class="card"><h3>Settings</h3>
      <label class="switch"><input type="checkbox" id="jpOn" ${d.on ? 'checked' : ''}> Jackpot on</label>
      <div class="formgrid" style="margin-top:10px">
        <div><label>% of every confirmed order</label><input id="jpPct" type="number" min="0" max="20" step="0.05" value="${S.pct}"></div>
        <div><label>Paid as</label><select id="jpPay"><option value="credit" ${S.pay !== 'cash' ? 'selected' : ''}>Site credit</option><option value="cash" ${S.pay === 'cash' ? 'selected' : ''}>Cash balance (withdrawable)</option></select></div>
        <div><label>Each new pot starts at (£)</label><input id="jpSeed" type="number" min="0" step="0.01" value="${pnd(S.seed)}"></div>
        <div><label>Won't drop before (£)</label><input id="jpMin" type="number" min="0" step="0.01" value="${pnd(S.min)}"></div>
        <div><label>Must drop by (£)</label><input id="jpCap" type="number" min="5" step="0.01" value="${pnd(S.cap)}"></div>
      </div>
      <div class="hint">Only money actually paid counts (not credit spent). Every confirmed ticket in a paid competition is an entry – including free postal entries, which keeps the free entry route open. Changes to the starting pot, minimum and cap apply from the next round; the % and payout apply straight away.</div>
      <button class="btn" id="jpSave" style="margin-top:10px">Save jackpot settings</button></div>
  </div>
  <div class="card" style="margin-top:14px"><h3>Drops</h3>${d.history.length ? `<div style="overflow-x:auto"><table class="t"><thead><tr><th>Round</th><th>Dropped</th><th>Amount</th><th>Winner</th><th>Ticket</th><th>Entries</th><th>Paid</th></tr></thead><tbody>
    ${d.history.map(x => `<tr><td>#${x.round}</td><td>${new Date(x.at).toLocaleString('en-GB')}</td><td><b>${gbp(x.amount)}</b></td><td>${esc(x.name)}${x.town ? ' · ' + esc(x.town) : ''}<div class="muted" style="font-size:11px">${esc(x.orderRef)}</div></td><td>#${x.ticket} – ${esc(x.comp)}</td><td>${x.entries.toLocaleString()}</td>
      <td>${x.manual ? (x.manualPaid ? '✅ Paid by hand' : `<span class="st pending">Postal entrant – pay by hand</span> <button class="btn sm ghost" data-jpp="${x.round}">Mark paid</button>`) : `✅ ${x.pay === 'cash' ? 'Cash' : 'Credit'}`}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">No drops yet.</p>'}</div>`;
  const P = id => Math.round((Number($(id).value) || 0) * 100);
  $('#jpSave').onclick = async () => { try { await api('/api/admin/settings', { jackpotOn: $('#jpOn').checked, jackpotPct: Number($('#jpPct').value), jackpotPay: $('#jpPay').value, jackpotSeed: P('#jpSeed'), jackpotMin: P('#jpMin'), jackpotCap: P('#jpCap') }); toast('Jackpot settings saved'); vJackpot(); } catch (e) { toast(e.message); } };
  if ($('#jpTopBtn')) $('#jpTopBtn').onclick = async () => { try { await api('/api/admin/jackpot/topup', { amount: Number($('#jpTop').value) }); toast('Pot topped up'); vJackpot(); } catch (e) { toast(e.message); } };
  $$('[data-jpp]').forEach(b => b.onclick = async () => { try { await api('/api/admin/jackpot/paid', { round: +b.dataset.jpp }); vJackpot(); } catch (e) { toast(e.message); } });
}

// ---------- LAUNCH / MAINTENANCE: close the site behind a holding page with a countdown, register + app download ----------
async function vHold() {
  const [s, d] = await Promise.all([api('/api/admin/settings'), api('/api/admin/hold')]), D = d.defaults;
  const local = iso => { if (!iso) return ''; const t = new Date(iso); return new Date(t - t.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); };
  $('#main').innerHTML = `<div class="ph"><h1 class="d">🚧 Launch / maintenance page</h1>${s.holdOn ? '<span class="st pending">Site closed</span>' : '<span class="st confirmed">Site open</span>'}</div>
  <p class="muted" style="margin-top:-6px">Close the site behind a holding page – for your launch countdown, maintenance, or the switch from bank transfer to cards. Customers can only register (or log in), download the app and ask to be notified. Nothing can be bought. You and your staff can still use admin as normal.</p>
  <div class="card" style="max-width:760px">
    <label class="switch" style="font-size:16px;font-weight:800"><input type="checkbox" id="hOn" ${s.holdOn ? 'checked' : ''}> Show the holding page (close the site)</label>
    <div class="formgrid" style="margin-top:14px">
      <div class="full"><label>Type</label><select id="hMode">${[['launch', '🚀 Launch countdown'], ['maintenance', '🛠️ Under maintenance'], ['upgrade', '✨ Bringing new things (e.g. switching to card payments)']].map(([v, l]) => `<option value="${v}" ${(s.holdMode || 'launch') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <div class="full"><label>Headline</label><input id="hTitle" maxlength="80" value="${esc(s.holdTitle || '')}" placeholder="${esc(D[s.holdMode || 'launch'][0])}"></div>
      <div class="full"><label>Message</label><textarea id="hText" rows="3" maxlength="600" placeholder="${esc(D[s.holdMode || 'launch'][1])}">${esc(s.holdText || '')}</textarea><div class="hint">Leave either blank to use the wording shown in grey.</div></div>
      <div><label>Countdown to (optional)</label><input id="hAt" type="datetime-local" value="${local(s.holdAt)}"></div>
      <div style="align-self:end"><label class="switch"><input type="checkbox" id="hAuto" ${s.holdAuto !== false ? 'checked' : ''}> Open the site automatically when the countdown ends</label></div>
    </div>
    <div class="hint" style="margin-top:10px">🔔 <b>${d.waiting}</b> ${d.waiting === 1 ? 'person is' : 'people are'} waiting to be told when you open. The moment the holding page comes off (by you or the countdown) they all get an app notification and an email.</div>
    <div class="row" style="margin-top:14px;gap:8px;flex-wrap:wrap"><button class="btn" id="hSave">Save</button><button class="btn ghost" id="hPrev">👀 Preview the holding page</button><button class="btn ghost" id="hReal">View the real site while closed</button></div>
  </div>`;
  $('#hMode').onchange = () => { const m = $('#hMode').value; $('#hTitle').placeholder = D[m][0]; $('#hText').placeholder = D[m][1]; };
  const pass = async () => { await api('/api/admin/hold/preview', {}); };
  $('#hPrev').onclick = async () => { await pass(); window.open('/#hold-preview', '_blank'); };
  $('#hReal').onclick = async () => { await pass(); window.open('/#home', '_blank'); };
  $('#hSave').onclick = async () => {
    const on = $('#hOn').checked;
    if (s.holdOn && !on && !confirm(`Open the site now?${d.waiting ? ` ${d.waiting} people will be notified.` : ''}`)) return;
    try { await api('/api/admin/settings', { holdOn: on, holdMode: $('#hMode').value, holdTitle: $('#hTitle').value.trim(), holdText: $('#hText').value.trim(), holdAt: $('#hAt').value ? new Date($('#hAt').value).toISOString() : '', holdAuto: $('#hAuto').checked });
      toast(on ? 'Holding page is on – the site is closed to customers' : 'Saved – the site is open'); vHold(); } catch (e) { toast(e.message); } };
}
// ---------- SOCIAL IMAGES: branded prize graphics for the site and social media ----------
// ---------- 📣 Facebook post maker: fills Social images with a competition or a winner, plus a ready caption ----------
let socialPrefill = null;
const fbMoney = p => '£' + (p / 100).toLocaleString('en-GB', { minimumFractionDigits: p % 100 ? 2 : 0, maximumFractionDigits: 2 });
const fbPrice = p => p < 100 ? `${p}p` : fbMoney(p);
const fbWhen = iso => { const d = new Date(iso); return d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' }) + ' ' + d.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit' }).replace(':00', '').replace(' ', ''); };
function fbFromComp(c) { const I = c.instant || [], n = I.reduce((a, P) => a + (P.count || 0), 0), v = I.reduce((a, P) => a + (P.cash || P.value || 0) * (P.count || 0), 0), main = (c.prizes || [])[0] || c.title, url = (SITE_URL || location.origin) + '/c/' + c.id;
  const big = /^£[\d,]+/.exec(main)?.[0] || (n ? n + ' WINS' : main.slice(0, 14)), sub = big === main ? 'CASH' : main.replace(/^£[\d,]+\s*/, '').slice(0, 24) || 'TO BE WON';
  return { top: c.status === 'scheduled' ? '🚀 COMING SOON' : n ? '⚡ WIN INSTANTLY' : 'WIN', big, sub, bottom: [c.type === 'free' ? 'FREE entry' : `Tickets ${fbPrice(c.price)}`, c.endsAt ? 'Ends ' + fbWhen(c.endsAt) : '', n ? `${n} instant wins` : ''].filter(Boolean).join(' · '), img: c.image || '', soldOut: !c.endsAt,
    caption: `${c.status === 'scheduled' ? '🚀 COMING SOON' : '🔥 NOW LIVE'} – ${c.title}!\n\n🏆 End prize: ${main}${c.cashAlt ? ` (or ${fbMoney(c.cashAlt)} cash)` : ''}\n${n ? `⚡ ${n} instant wins worth ${fbMoney(v)} – find out straight away if you've won!\n` : ''}🎟️ ${c.type === 'free' ? 'FREE to enter' : `Tickets just ${fbPrice(c.price)}`}${c.endsAt ? `\n⏰ Ends ${fbWhen(c.endsAt)}` : ''}\n\n👉 Enter here: ${url}\n\nDrawn live · Provably fair · Proud to be local 💙❤️\n#Sheppey #Kent #Competitions #SheppeyEliteRaffles` }; }
function fbFromWin(x) { const first = String(x.name).split(' ')[0], url = (SITE_URL || location.origin);
  return { top: '⚡ INSTANT WINNER', big: (/^£[\d,]+/.exec(x.prize)?.[0]) || '🏆', sub: `${String(x.name).toUpperCase()}${x.town ? ' · ' + String(x.town).toUpperCase() : ''}`, bottom: x.prize.slice(0, 40), img: '', soldOut: false,
    caption: `🎉 CONGRATULATIONS ${first.toUpperCase()}${x.town ? ' from ' + x.town : ''}! 🎉\n\n${first} just won ${x.prize}${x.choice === 'cash' && x.altCash ? ` – and took ${fbMoney(x.altCash)} cash` : ''} instantly in ${x.comp}! ⚡\n\nThere are still more instant wins to be found – could you be next? 👀\n\n👉 ${url}\n\n#Winner #Sheppey #Kent #SheppeyEliteRaffles` }; }
const fbOpen = pf => { socialPrefill = pf; location.hash = 'social'; };
function vSocial() {
  const P = { c500: ['£500', 'CASH', 'cash'], c1k: ['£1,000', 'CASH', 'cash'], c2k: ['£2,000', 'CASH', 'cash'], duck: ['£25', 'CREDIT', 'duck'] };
  const SZ = { sq: [1080, 1080, 'Square – prize card & Facebook post'], story: [1080, 1920, 'Story – Facebook/Instagram'], wide: [1200, 630, 'Wide – link preview & banner'] };
  $('#main').innerHTML = `<div class="ph"><h1 class="d">🖼️ Social images</h1></div><p class="muted" style="margin-top:-6px">Branded prize graphics in your colours and logo. Download them for prize cards on the site and for Facebook.</p>
  <div class="card" style="max-width:980px"><div class="formgrid">
    <div class="full"><label>Preset</label><div class="row" style="flex-wrap:wrap;gap:6px">${[['c500', '£500 Cash'], ['c1k', '£1,000 Cash'], ['c2k', '£2,000 Cash'], ['duck', '🦆 Duck race credit']].map(([k, l]) => `<button type="button" class="btn ghost sm" data-sp="${k}">${l}</button>`).join('')}</div></div>
    <div class="full" id="sgWin" hidden><label>🏆 Winner graphic – pick a recent winner</label><div class="row" style="flex-wrap:wrap;gap:6px" id="sgWl"></div></div>
    <div><label>Big text</label><input id="sgA" value="£500"></div><div><label>Under it</label><input id="sgB" value="CASH"></div>
    <div><label>Top line</label><input id="sgT" value="WIN"></div><div><label>Bottom line</label><input id="sgC" placeholder="e.g. Tickets 49p · Ends Sunday 9pm"></div>
    <div><label>Picture</label><select id="sgK"><option value="cash">💷 Cash notes</option><option value="duck">🦆 Duck race</option><option value="photo">📷 Your photo</option><option value="none">Logo only</option></select></div>
    <div class="sg-ph" hidden><label>Your photo (e.g. real cash, the prize)</label><input type="file" id="sgF" accept="image/*"></div>
    <div class="sg-ph" hidden><label>Photo style</label><select id="sgM"><option value="bg">Full background</option><option value="mid">Framed in the middle</option></select></div>
    <div><label class="switch"><input type="checkbox" id="sgDw" checked> “Drawn when sold out” sash</label></div><div><label>Size</label><select id="sgS">${Object.entries(SZ).map(([k, v]) => `<option value="${k}">${v[2]} (${v[0]}×${v[1]})</option>`).join('')}</select></div></div>
    <canvas id="sgCv" style="width:100%;max-width:520px;display:block;margin:14px auto;border-radius:14px"></canvas>
    <div class="row" style="justify-content:center;gap:8px"><button class="btn" id="sgDl">⬇ Download image</button><button class="btn ghost" id="sgAll">⬇ All 3 sizes</button></div></div>
  <div class="card" style="max-width:980px;margin-top:16px"><h3>📺 OBS cover strips</h3><p class="muted" style="margin-top:0">Branded strips to hide the browser tabs / address bar (top) and the Windows taskbar (bottom) in OBS. Add each as an <b>Image</b> source above your capture. All 1920 wide.</p>
    ${[['top-strip-1920x120', 'Top – covers tabs & address bar', '1920×120'], ['top-strip-1920x60-thin', 'Top – thin', '1920×60'], ['bottom-strip-1920x80', 'Bottom – covers taskbar', '1920×80'], ['bottom-strip-1920x60-thin', 'Bottom – thin', '1920×60']].map(([f, l, s]) => `<div style="margin:12px 0"><div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:4px"><b>${l} <small class="muted">${s}</small></b><a class="btn sm" href="obs/${f}.png" download="${f}.png">⬇ Download</a></div><img src="obs/${f}.png" alt="${l}" style="width:100%;border-radius:8px;display:block"></div>`).join('')}</div>`;
  const logo = new Image(); logo.src = 'logo.jpg'; logo.onload = () => draw(); const photo = new Image(); photo.onload = () => draw();
  const cover = (c, im, x, y, w, h) => { const r = Math.max(w / im.naturalWidth, h / im.naturalHeight), iw = im.naturalWidth * r, ih = im.naturalHeight * r; c.drawImage(im, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih); };
  const fit = (c, t, max, size, font) => { let f = size; do { c.font = `${font} ${f}px "Russo One", Inter, sans-serif`; f -= 4; } while (c.measureText(t).width > max && f > 20); };
  function note(c, x, y, w, rot) { const h = w * 0.52; c.save(); c.translate(x, y); c.rotate(rot); const g = c.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2); g.addColorStop(0, '#5b2a86'); g.addColorStop(0.5, '#8a4fc0'); g.addColorStop(1, '#4a1f70');
    c.fillStyle = g; c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 24; c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, 10); c.fill(); c.shadowBlur = 0; c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 3; c.strokeRect(-w / 2 + 12, -h / 2 + 12, w - 24, h - 24);
    c.fillStyle = 'rgba(255,255,255,.9)'; c.font = `900 ${w * 0.16}px Inter`; c.textAlign = 'left'; c.fillText('£50', -w / 2 + 24, -h / 2 + w * 0.2); c.beginPath(); c.arc(w * 0.22, 0, h * 0.3, 0, 7); c.fillStyle = 'rgba(255,255,255,.18)'; c.fill(); c.restore(); }
  function render(cv, key) {
    const [W, H] = SZ[key], c = cv.getContext('2d'); cv.width = W; cv.height = H; const u = Math.min(W, H) / 1080;
    const bg = c.createRadialGradient(W / 2, H * 0.4, 50, W / 2, H / 2, Math.max(W, H) * 0.8); bg.addColorStop(0, '#16205a'); bg.addColorStop(1, '#050816'); c.fillStyle = bg; c.fillRect(0, 0, W, H);
    [[0, H, '#1f5bff'], [W, H, '#ff1f3d'], [W / 2, 0, '#1f5bff']].forEach(([x, y, col]) => { const g = c.createRadialGradient(x, y, 0, x, y, Math.max(W, H) * 0.6); g.addColorStop(0, col + '66'); g.addColorStop(1, col + '00'); c.fillStyle = g; c.fillRect(0, 0, W, H); });
    c.save(); c.translate(W / 2, H * 0.47); c.globalAlpha = 0.09; for (let k = 0; k < 24; k++) { c.rotate(Math.PI / 12); c.fillStyle = '#ffd84d'; c.beginPath(); c.moveTo(0, 0); c.lineTo(-40 * u, -Math.max(W, H)); c.lineTo(40 * u, -Math.max(W, H)); c.fill(); } c.restore();
    const kind0 = $('#sgK').value, hasPh = kind0 === 'photo' && photo.naturalWidth, bgPh = hasPh && ($('#sgM').value === 'bg' || key === 'wide');
    if (bgPh) { c.save(); c.globalAlpha = 0.3; cover(c, photo, 0, 0, W, H); c.restore(); const sh = c.createLinearGradient(0, 0, 0, H); sh.addColorStop(0, 'rgba(5,8,22,.6)'); sh.addColorStop(0.5, 'rgba(5,8,22,.5)'); sh.addColorStop(1, 'rgba(5,8,22,.75)'); c.fillStyle = sh; c.fillRect(0, 0, W, H); }
    const g2 = c.createLinearGradient(0, 0, W, 0); g2.addColorStop(0, '#1f5bff'); g2.addColorStop(1, '#ff1f3d'); c.strokeStyle = g2; c.lineWidth = 14 * u; c.beginPath(); c.roundRect(14 * u, 14 * u, W - 28 * u, H - 28 * u, 40 * u); c.stroke();
    // fixed layout per size so nothing ever overlaps: [y, font size] for each line
    const LY = { sq: { lg: [540, 140, 210], top: [318, 54], big: [458, 215], sub: [628, 104], pic: [790, 0.78], pill: [948, 40], dom: [540, 1036, 30] },
      story: { lg: [540, 250, 300], top: [500, 70], big: [680, 260], sub: [880, 130], pic: [1200, 1], pill: [1600, 48], dom: [540, 1840, 36] },
      wide: { lg: [205, 315, 300], top: [120, 44], big: [262, 170], sub: [400, 86], pic: null, pill: [520, 34], dom: [205, 510, 24] } }[key];
    const wide = key === 'wide', cx = wide ? 790 : W / 2, [lx, ly, L] = LY.lg;
    if (logo.complete && logo.naturalWidth) { c.save(); c.shadowColor = '#1f5bff'; c.shadowBlur = 40; c.beginPath(); c.arc(lx, ly, L / 2, 0, 7); c.clip(); c.drawImage(logo, lx - L / 2, ly - L / 2, L, L); c.restore(); }
    c.textAlign = 'center'; c.textBaseline = 'middle'; const maxW = wide ? 700 : W * 0.86, kind = $('#sgK').value;
    const top = $('#sgT').value.trim(); if (top) { fit(c, top.toUpperCase(), maxW, LY.top[1], '400'); c.fillStyle = '#fff'; c.fillText(top.toUpperCase(), cx, LY.top[0]); }
    const A = $('#sgA').value.trim() || '£500', y = LY.big[0]; fit(c, A, maxW, LY.big[1], '400');
    { const hg = c.createRadialGradient(cx, y, 10, cx, y, maxW * 0.62); hg.addColorStop(0, 'rgba(0,0,0,.55)'); hg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = hg; c.save(); c.translate(cx, y); c.scale(1, 0.55); c.translate(-cx, -y); c.beginPath(); c.arc(cx, y, maxW * 0.62, 0, 7); c.fill(); c.restore(); }
    const gold = c.createLinearGradient(0, y - LY.big[1] / 2, 0, y + LY.big[1] / 2); gold.addColorStop(0, '#fffbe0'); gold.addColorStop(0.35, '#ffe45c'); gold.addColorStop(0.5, '#ffc400'); gold.addColorStop(0.62, '#e09a00'); gold.addColorStop(1, '#ffe98a');
    c.lineJoin = 'round'; c.lineWidth = LY.big[1] / 13; c.strokeStyle = '#2b1a00'; c.strokeText(A, cx, y + 8); c.shadowColor = 'rgba(255,200,40,.95)'; c.shadowBlur = 70; c.fillStyle = gold; c.fillText(A, cx, y); c.shadowBlur = 24; c.fillText(A, cx, y); c.shadowBlur = 0; c.lineWidth = LY.big[1] / 60; c.strokeStyle = 'rgba(255,255,255,.55)'; c.strokeText(A, cx, y - 1);
    const B = $('#sgB').value.trim(); if (B) { fit(c, B.toUpperCase(), maxW, LY.sub[1], '400'); c.fillStyle = '#fff'; c.shadowColor = '#ff1f3d'; c.shadowBlur = 30; c.fillText(B.toUpperCase(), cx, LY.sub[0]); c.shadowBlur = 0; }
    if (LY.pic && kind !== 'none') { const [py, k] = LY.pic;
      if (kind === 'photo') { if (hasPh && !bgPh) { const pw = 640 * k, phh = 300 * k, x = W / 2 - pw / 2, y0 = py - phh / 2; c.save(); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 30; c.beginPath(); c.roundRect(x, y0, pw, phh, 26 * k); c.fillStyle = '#000'; c.fill(); c.clip(); c.shadowBlur = 0; cover(c, photo, x, y0, pw, phh); c.restore();
        c.strokeStyle = '#ffd84d'; c.lineWidth = 6 * k; c.beginPath(); c.roundRect(x, y0, pw, phh, 26 * k); c.stroke(); } }
      else if (kind === 'cash') { note(c, W / 2 - 165 * k, py + 10 * k, 330 * k, -0.25); note(c, W / 2 + 165 * k, py + 10 * k, 330 * k, 0.22); note(c, W / 2, py - 10 * k, 350 * k, -0.02); }
      else { c.fillStyle = 'rgba(80,170,255,.3)'; c.beginPath(); c.ellipse(W / 2, py + 85 * k, 300 * k, 34 * k, 0, 0, 7); c.fill(); c.fillStyle = '#fff'; c.font = `${200 * k}px serif`; c.fillText('🦆', W / 2, py); } }
    const C = $('#sgC').value.trim(); if (C) { const [fy, fs] = LY.pill; c.font = `800 ${fs}px Inter`; const w = Math.min(maxW + 40, c.measureText(C).width + 70); c.fillStyle = 'rgba(0,0,0,.6)'; c.beginPath(); c.roundRect(cx - w / 2, fy - fs, w, fs * 2, fs); c.fill(); c.strokeStyle = '#ffd84d'; c.lineWidth = 3; c.stroke(); c.fillStyle = '#ffd84d'; c.fillText(C, cx, fy); }
    if ($('#sgDw').checked) { const sw = key === 'wide' ? 300 : 400, th = key === 'wide' ? 46 : 62; c.save(); c.translate(W, 0); c.rotate(Math.PI / 4); c.translate(0, sw * 0.62);
      const sg = c.createLinearGradient(-sw, 0, sw, 0); sg.addColorStop(0, '#b3001e'); sg.addColorStop(0.5, '#ff1f3d'); sg.addColorStop(1, '#b3001e'); c.fillStyle = sg; c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 18; c.fillRect(-sw, -th / 2, sw * 2, th); c.shadowBlur = 0;
      c.strokeStyle = '#ffd84d'; c.lineWidth = 3; c.strokeRect(-sw, -th / 2 + 5, sw * 2, th - 10); c.fillStyle = '#fff'; c.font = `900 ${th * 0.4}px Inter`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('DRAWN WHEN SOLD OUT', 0, 1); c.restore(); }
    const [dx, dy, ds] = LY.dom; c.fillStyle = 'rgba(255,255,255,.8)'; c.font = `700 ${ds}px Inter`; c.fillText(location.hostname.replace(/^www\./, ''), dx, dy);
  }
  const draw = () => render($('#sgCv'), $('#sgS').value);
  const save = key => { const cv = document.createElement('canvas'); render(cv, key); const a = document.createElement('a'); a.download = `${($('#sgA').value + '-' + $('#sgB').value).replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-${key}.png`; a.href = cv.toDataURL('image/png'); a.click(); };
  api('/api/winners').then(W => { const L = (W.list || []).slice(0, 12); if (!L.length) return; $('#sgWin').hidden = false;
    $('#sgWl').innerHTML = L.map((w, i) => `<button type="button" class="btn ghost sm" data-sw="${i}">${w.photo ? '📸 ' : ''}${esc(w.name)} – ${esc(w.prize)}</button>`).join('');
    $$('[data-sw]').forEach(b => b.onclick = () => { const w = L[+b.dataset.sw]; $('#sgT').value = '🏆 WINNER'; $('#sgA').value = w.prize.length > 14 ? w.prize.slice(0, 14) : w.prize; $('#sgB').value = `${w.name.toUpperCase()}${w.town ? ' · ' + w.town.toUpperCase() : ''}`; $('#sgC').value = `Ticket #${w.ticket} · Congratulations!`; $('#sgDw').checked = false;
      if (w.photo || w.image) { $('#sgK').value = 'photo'; $$('.sg-ph').forEach(e => e.hidden = false); $('#sgM').value = w.photo ? 'mid' : 'bg'; photo.src = w.photo || w.image; } draw(); }); }).catch(() => { });
  $$('[data-sp]').forEach(b => b.onclick = () => { const [A, B, K] = P[b.dataset.sp]; $('#sgA').value = A; $('#sgB').value = B; $('#sgK').value = K; $('#sgT').value = K === 'duck' ? 'WIN IN THE DUCK RACE' : 'WIN'; draw(); });
  $$('#sgA,#sgB,#sgT,#sgC').forEach(i => i.addEventListener('input', draw)); $$('#sgK,#sgS,#sgDw,#sgM').forEach(i => i.addEventListener('change', draw));
  const phUI = () => $$('.sg-ph').forEach(e => e.hidden = $('#sgK').value !== 'photo'); $('#sgK').addEventListener('change', phUI);
  $('#sgF').onchange = e => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { photo.src = r.result; }; r.readAsDataURL(f); };
  $('#sgDl').onclick = () => save($('#sgS').value); $('#sgAll').onclick = () => Object.keys(SZ).forEach((k, i) => setTimeout(() => save(k), i * 400));
  // 📣 post maker: caption box + anything sent here from a competition or a winner
  $('#sgCv').closest('.card').insertAdjacentHTML('afterend', `<div class="card" style="max-width:980px;margin-top:16px" id="sgCapC"><h3>📣 Facebook caption</h3><p class="muted" style="margin-top:0;font-size:13px">Use <b>📣 Facebook post</b> on a competition or a winner to fill this in, or write your own. Download the image above, then paste this as the post text.</p><textarea id="sgCap" rows="9" style="width:100%"></textarea><div class="row" style="gap:8px;margin-top:8px"><button class="btn" id="sgCapCopy" type="button">📋 Copy caption</button><a class="btn ghost" href="https://www.facebook.com/" target="_blank" rel="noopener">Open Facebook</a></div></div>`);
  $('#sgCapCopy').onclick = async () => { try { await navigator.clipboard.writeText($('#sgCap').value); toast('Caption copied – paste it into your post'); } catch { $('#sgCap').select(); document.execCommand('copy'); toast('Caption copied'); } };
  if (socialPrefill) { const f = socialPrefill; socialPrefill = null; $('#sgT').value = f.top; $('#sgA').value = f.big; $('#sgB').value = f.sub; $('#sgC').value = f.bottom; $('#sgDw').checked = !!f.soldOut; $('#sgCap').value = f.caption || '';
    if (f.img) { $('#sgK').value = 'photo'; $$('.sg-ph').forEach(e => e.hidden = false); $('#sgM').value = 'bg'; photo.crossOrigin = 'anonymous'; photo.src = f.img; } else { $('#sgK').value = 'none'; $$('.sg-ph').forEach(e => e.hidden = true); }
    setTimeout(() => $('#sgCv').scrollIntoView({ behavior: 'smooth', block: 'center' }), 200); }
  document.fonts && document.fonts.ready.then(draw); draw();
}
})();

document.addEventListener('change', e => { const k = e.target.closest && e.target.closest('[data-iwk]'); if (!k) return; const ch = k.parentElement.querySelector('.iw-ch'); if (ch) ch.hidden = k.value !== 'choice'; const al = k.parentElement.querySelector('[data-iwa]'); if (al) al.hidden = k.value !== 'alt'; const am = k.parentElement.querySelector('[data-iwc]'); if (am) am.hidden = k.value === 'alt'; });
