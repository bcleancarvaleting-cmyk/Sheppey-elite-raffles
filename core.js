/* Sheppey Elite Raffles – core engine.
 * All business rules live here and run unchanged on the Node server and in the online demo.
 * createApp(helpers) -> { handle(db, req) } ; handle returns { status, body, setUser, setAdmin, dirty }
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SERCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DAY = 864e5, HOUR = 36e5;
  const REF_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  const DEFAULT_SETTINGS = {
    siteName: 'Sheppey Elite Raffles',
    tagline: 'Play • Win • Be Elite',
    siteUrl: '',
    emailFrom: '',
    contactEmail: '',
    bankName: '', accountName: '', sortCode: '', accountNumber: '',
    reservationHours: 12, topupOn: false, topupMin: 500, topupMax: 50000, topupPacks: [{ amount: 1000, bonus: 100 }, { amount: 2500, bonus: 375 }, { amount: 5000, bonus: 1000 }], jackpotOn: false, jackpotPct: 0.75, jackpotSeed: 0, jackpotMin: 1000, jackpotCap: 25000, jackpotPay: 'credit', eliteWeekly: false, eliteWeeklyPrize: '£50 Cash', eliteWeeklyMin: 0, eliteWeeklyMethod: 'lms', eliteMonthly: false, eliteMonthlyPrize: '£100 Cash', eliteMonthlyMin: 0, eliteMonthlyMethod: 'lms', eliteWeeklyPay: 'credit', eliteWeeklyDraw: 'live', eliteMonthlyPay: 'cash', eliteMonthlyDraw: 'live', eliteMonthlyHour: 20, eliteSkipMonthEnd: true, eliteWeeklyNext: 10, eliteWeeklyStep: 1, eliteMonthlyNext: 25, eliteMonthlyStep: 10,
    refReward: 0, refFriendReward: 0, refRewardMin: 500, refRewardFrom: null,
    levelsOn: true, levelsFrom: null, levels: [{ name: 'Bronze', min: 10000, pct: 1 }, { name: 'Silver', min: 20000, pct: 2 }, { name: 'Gold', min: 30000, pct: 3 }],
    cardPayments: false,
    bankPayments: false, // bank-transfer checkout (off = card / balance only)
    postalAddress: '', postalOn: true, holdOn: false, holdMode: 'launch', holdTitle: '', holdText: '', holdAt: '', holdAuto: true,
    facebookUrl: '',
    dcmsCode: true,
    gameSeason: 'standard', gameThemes: null, // instant-win game styles (Game Centre); null = built-in defaults
    bankDiscount: 2, // % off whatever is paid by bank transfer (0 = off)
    strikesOn: true, strikeLimit: 5, strikeBanDays: 7, strikeExpiryDays: 90, // unpaid-order strikes
    minSpend: 0, // minimum paid spend per order in pence (0 = off); the basket upsells tickets to reach it
    quickAddTarget: 750, // quick add starts at about this much per prize (pence)
    birthdayOn: false, birthdayCredit: 100, dgOn: false, dgMinSpend: 500, dgSpendDays: 7, dgGame: 'vault', dgMax: 500, dgMaxTickets: 10, dgShare: true, dgPrizes: [{ k: 'credit', amount: 10, w: 35 }, { k: 'credit', amount: 20, w: 20 }, { k: 'credit', amount: 50, w: 8 }, { k: 'credit', amount: 100, w: 3 }, { k: 'none', w: 34 }], winbackOn: false, winbackDays: 21, winbackCredit: 100, badLuckOn: false, badLuckSpend: 2000, badLuckCredit: 100, remindersOn: true, uniquePence: false,
    facebookGroupName: 'Sheppey Raffle Group',
    categories: ['Cash', 'Watches', 'Tech', 'Sweets & Treats', 'Free'],
    termsFull: "## About these terms\nThese terms apply to every competition run by Sheppey Elite Raffles (\"we\", \"us\") on this website. By entering, you agree to them. Please read them carefully.\n\n## Who can enter\nYou must be 18 or over and live in the UK. Some competitions are open only to residents of Kent; this is checked against the town on your account. Our staff and their households may not enter. We may ask for proof of age, identity and address before awarding a prize.\n\n## How to enter\nYou can enter online by buying tickets, or for free using our postal route (below). Each ticket gets a number. Paid tickets are reserved when you check out and show as Pending until we have received your bank transfer. Once we have matched your payment to your reference, your tickets are Confirmed. Reservations not paid in time are released.\n\n## Free postal entry\nNo purchase is necessary. For a free entry, send an unenclosed postcard with your full name, address, town, phone number, email address and the competition name to the postal address shown on our website. One entry per postcard. Postal entries must arrive before the competition sells out or closes, and are treated in exactly the same way as online entries.\n\n## Limits\nEach competition shows the maximum number of entries per person. Entries over the limit, and entries made using more than one account, are void. One account per person; accounts are linked to a single email address and mobile number.\n\n## The draw\nEach competition is drawn once every ticket has been confirmed, or on its end date if it has one. Only confirmed tickets are included. Draws are made live using our random wheel (free competitions) or a number from Google's random number generator (paid competitions). Where a competition has several prizes, they are drawn in the order shown, with the top prize drawn last. If a draw is made in error (for example, a number is entered incorrectly), we may void that result and draw again; this is recorded.\n\n## Winners and prizes\nWinners are contacted by email and phone, and shown on our website with their first name, surname initial or full name and town. Prizes are as described. Where a cash alternative is shown, the winner may choose it instead. If we cannot contact a winner within 14 days, we may redraw the prize. Prizes are not transferable.\n\n## Public entry lists\nTo keep our draws transparent, every competition shows a public list of ticket numbers with each entrant's name and town. By entering, you agree to this.\n\n## Charity donations\nWhere a competition shows a charity donation, we will make that donation once the competition has sold out (or closed), and publish it on our Charity page.\n\n## Changes and cancellation\nWe may change or cancel a competition if something outside our control prevents it running fairly. If a paid competition is cancelled, we will refund confirmed entries.\n\n## Contact\nQuestions about these terms: please use the contact email shown on our website.",
    privacyPolicy: "## Who we are\nSheppey Elite Raffles (\"we\") runs this website. We are responsible for the personal information you give us.\n\n## What we collect\nWhen you register: your name, email address, mobile number, address, town and postcode, and your password (stored securely in scrambled form \u2013 we cannot see it). When you enter: the competitions, ticket numbers and orders you place. When you use the chat: your messages. We also keep basic technical records such as login times to keep accounts secure.\n\n## Why we use it\n- To run your account and your entries, and match your bank transfer to your order.\n- To contact you about your orders, and if you win.\n- To show the public entry lists (name and town only) and announce winners.\n- To check that entrants are 18+, in the UK, and (where relevant) in Kent, and to stop duplicate accounts.\n- To understand which areas our players come from (we use town, not your full address).\n- To send you news about competitions, only if you ticked the box to receive it.\n\n## Legal basis\nWe use your information to carry out our agreement with you (running the competitions you enter), for our legitimate interests (keeping draws fair and secure), to meet legal obligations, and with your consent for marketing emails.\n\n## What is public\nYour name and town appear next to your ticket numbers on entry lists, and if you win. Chat messages show your first name, surname initial and town. Your email, phone number and address are never shown publicly.\n\n## Who we share it with\nWe do not sell your information. We use trusted providers to host the website and send emails. We may share information if required by law.\n\n## How long we keep it\nWe keep account and entry records for as long as your account is open, and for up to 6 years afterwards for legal and accounting purposes.\n\n## Your rights\nYou can ask to see, correct or delete your information, or object to how we use it. You can turn off marketing emails at any time. To make a request, contact us using the email shown on our website. You can also complain to the Information Commissioner's Office (ico.org.uk).\n\n## Cookies\nWe only use the cookies needed to keep you logged in and remember your basket. We do not use advertising or tracking cookies.",
    terms: 'Entrants must be 18+ and UK residents. Every competition is drawn once all tickets are sold (or at its end date if one is shown). A free postal entry route is available for every competition. Entry lists show entrants’ names and towns.'
  };

  const DRAW_METHODS = ['number', 'wheel', 'reel', 'plinko', 'scratch', 'lms', 'marble', 'rocket', 'tower', 'bingo'];
  function emptyDb() {
    return { settings: JSON.parse(JSON.stringify(DEFAULT_SETTINGS)), comps: [], users: [], orders: [], sessions: [],
      admins: [], adminSessions: [], audit: [], emails: [], seq: 0, chat: [], mutes: [], live: { on: false }, withdrawals: [], pushSubs: [], installs: [], private: {}, boards: [], points: [], refRewards: [], levelPayouts: [], levelMonths: {}, promos: [], charitySugs: [], charities: [], messages: [] };
  }

  // ---------- small utils ----------
  const str = (v, max = 200) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
  const text = (v, max = 5000) => String(v ?? '').replace(/\r/g, '').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '').trim().slice(0, max);
  const int = v => { const n = Number(v); return Number.isFinite(n) ? Math.floor(n) : NaN; };
  const emailOk = e => /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/.test(e) && e.length <= 120;
  const phoneOk = p => /^[+\d][\d\s()-]{8,18}$/.test(p);
  const postcodeOk = p => /^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i.test(p);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const gbp = p => '£' + (p / 100).toFixed(2);
  const fullName = u => `${u.first} ${u.last}`.trim();
  const iso = t => new Date(t).toISOString();

  function createApp(h) {
    const ipHits = new Map(); // login throttling per IP (memory)

    const now = () => h.now();
    const hex = n => Array.from(h.rand(n), b => b.toString(16).padStart(2, '0')).join('');
    const newId = () => hex(8);
    function newRef(db) {
      let r;
      do { r = 'SE' + Array.from(h.rand(6), b => REF_CHARS[b % REF_CHARS.length]).join(''); }
      while (db.orders.some(o => o.ref === r));
      return r;
    }
    const ok = (body, extra) => Object.assign({ status: 200, body }, extra || {});
    const err = (status, error, extra) => ({ status, body: Object.assign({ error }, extra || {}) });

    function throttle(key, limit, windowMs) {
      const t = now(); const e = ipHits.get(key) || { n: 0, t };
      if (t - e.t > windowMs) { e.n = 0; e.t = t; }
      e.n++; ipHits.set(key, e);
      if (ipHits.size > 5000) { for (const [k, v] of ipHits) if (t - v.t > 3600e3) ipHits.delete(k); if (ipHits.size > 5000) { let n = 0; for (const k of ipHits.keys()) { if (n++ > 1000) break; ipHits.delete(k); } } } // never wipe every counter at once
      return e.n > limit;
    }
    const tooMany = (key, limit, windowMs) => { const e = ipHits.get(key); return !!e && now() - e.t <= windowMs && e.n >= limit; };

    // ---------- tickets & stats ----------
    function holdings(db, compId) {
      const map = new Map(); // ticket -> {order, item}
      for (const o of db.orders) {
        if (o.status !== 'pending' && o.status !== 'confirmed') continue;
        for (const it of o.items) if (it.compId === compId) for (const t of it.tickets) map.set(t, o);
      }
      return map;
    }
    const unl = c => c.type === 'free' && !c.totalTickets;
    // ✨ golden tickets
    const goldOn = c => !!(c && c.golden && c.golden.on && c.golden.price > 0 && c.type === 'paid');
    const unitOf = x => x.golden && goldOn(x.c) ? x.c.golden.price : x.c.price;
    const isGoldenTicket = (db, c, t) => db.orders.some(o => o.status === 'confirmed' && o.items.some(i => i.compId === c.id && i.golden && (i.tickets || []).includes(t)));
    function stats(db, c) {
      let confirmed = 0, pending = 0;
      for (const o of db.orders) {
        if (o.status !== 'pending' && o.status !== 'confirmed') continue;
        for (const it of o.items) if (it.compId === c.id) { if (o.status === 'confirmed') confirmed += it.qty; else pending += it.qty; }
      }
      const taken = confirmed + pending;
      if (unl(c)) return { confirmed, pending, taken, available: null, pct: 0 };
      return { confirmed, pending, taken, available: Math.max(0, c.totalTickets - taken), pct: Math.min(100, Math.round(taken / c.totalTickets * 1000) / 10) };
    }
    const maxKey = m => { let x = 0; for (const k of m.keys()) if (k > x) x = k; return x; };
    function allocate(db, c, qty, picks) {
      const held = holdings(db, c.id), out = (picks || []).slice();
      if (unl(c)) { let n = held.size ? maxKey(held) : 0; const res = []; while (res.length < qty) res.push(++n); return res; }
      const taken = new Set(out);
      // big competitions: pick random numbers and skip ones already taken (fast while most tickets are free)
      if (c.totalTickets > 20000 && held.size + qty < c.totalTickets * 0.7) {
        let tries = 0; while (out.length < qty && tries++ < qty * 50 + 1000) { const t = 1 + h.randInt(c.totalTickets); if (!held.has(t) && !taken.has(t)) { taken.add(t); out.push(t); } }
        if (out.length === qty) return out.sort((a, b) => a - b);
      }
      const free = [];
      for (let t = 1; t <= c.totalTickets; t++) if (!held.has(t) && !taken.has(t)) free.push(t);
      while (out.length < qty && free.length) { const j = h.randInt(free.length); out.push(free[j]); free[j] = free[free.length - 1]; free.pop(); }
      return out.length === qty ? out.sort((a, b) => a - b) : null;
    }
    function refreshComp(db, c) {
      if (c.status === 'live') {
        const s = stats(db, c);
        if (!unl(c) && s.confirmed >= c.totalTickets) { c.status = 'soldout'; c.closedAt = c.closedAt || iso(now()); }
        else if (c.endsAt && Date.parse(c.endsAt) <= now()) { c.status = 'ended'; c.closedAt = c.closedAt || c.endsAt; }
      }
    }
    // ---- automatic draw: runs the reveal by itself N minutes after the competition sells out or its countdown ends ----
    const AUTO_STYLES = ['slots', 'plinko', 'lms']; // number slots · plinko drop · animated Last Man Standing
    // auto draw is an opt-in mode chosen per competition in the admin (the other mode is a live draw run by hand)
    const autoOn = c => c.autoDraw === true;
    const autoWhen = c => { if (!autoOn(c) || c.autoDrawPaused || !['soldout', 'ended', 'drawing'].includes(c.status)) return null;
      if (c.autoDrawAt) return Date.parse(c.autoDrawAt);
      const base = Date.parse(c.closedAt || (c.status === 'ended' && c.endsAt) || '') || now(); return base + (c.autoDrawMin ?? 15) * 60e3; };
    let autoBusy = false;
    async function autoDraws(db) {
      if (autoBusy) return false; autoBusy = true; let dirty = false;
      try { for (const c of db.comps) {
        if (!autoOn(c) || c.autoDrawPaused || (c.gameMode && c.gameMode !== 'standard')) continue;
        if (!['soldout', 'ended', 'drawing'].includes(c.status)) continue;
        if (!c.autoDrawAt) { c.autoDrawAt = iso(autoWhen(c)); dirty = true;
          const ids = new Set(db.orders.filter(o => o.userId && o.status === 'confirmed' && o.items.some(i => i.compId === c.id)).map(o => o.userId)), mins = Math.max(0, Math.round((Date.parse(c.autoDrawAt) - now()) / 6e4));
          pushTo(db, x => ids.has(x.userId), { title: mins > 1 ? `⏳ Drawing in ${mins} minutes` : '⏳ Drawing very soon', body: `${c.title} has ${c.status === 'soldout' ? 'sold out' : 'closed'} – the draw starts automatically. Open the app to watch the reveal!`, url: '/#comp-' + c.id }); }
        if (Date.parse(c.autoDrawAt) > now()) continue;
        const prizes = c.prizes.length ? c.prizes : [c.title]; if ((c.winners || []).length >= prizes.length) continue;
        const r = await doDraw(db, c, { method: (a => a[h.randInt(a.length)])((c.autoDrawStyles || []).filter(x => AUTO_STYLES.includes(x)).length ? c.autoDrawStyles.filter(x => AUTO_STYLES.includes(x)) : ['plinko']) }, { id: null, email: 'Auto draw' });
        if (r.status === 200) { c.autoDrawNote = ''; audit(db, null, 'auto draw', `${c.title}: prize ${(c.winners || []).length}/${prizes.length}`, ''); }
        else c.autoDrawNote = (r.body && r.body.error) || 'Waiting';
        dirty = true;
      } } catch (e) { console.error('auto draw', e); } finally { autoBusy = false; }
      return dirty;
    }
    const weekStart = t => { const d = new Date(t); const day = (d.getUTCDay() + 6) % 7; d.setUTCHours(0, 0, 0, 0); return d.getTime() - day * DAY; };
    const emStart = t => { const d = new Date(t); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1); };
    const emEnd = t => { const d = new Date(t); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1); };
    // Elite Player draws: weekly (eliteWeek = Monday) or monthly (eliteMonth = 1st of the month)
    // UK clock time -> timestamp (handles GMT/BST)
    const ukOff = t => { const hh = +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', hourCycle: 'h23' }).format(new Date(t)); return ((hh - new Date(t).getUTCHours()) + 24) % 24; };
    const ukAt = (y, m, d, hr) => { const g = Date.UTC(y, m, d, hr); return g - ukOff(g) * 36e5; };
    // the monthly draw closes on the last day of the month at the chosen UK time (default 8pm) so it can be drawn that night
    const monthClose = (s, ms) => { const d = new Date(ms), last = new Date(emEnd(ms) - DAY).getUTCDate(), hr = Math.max(0, Math.min(23, s.eliteMonthlyHour ?? 20)); return hr === 0 ? emEnd(ms) - 60000 : ukAt(d.getUTCFullYear(), d.getUTCMonth(), last, hr); };
    // weeks that contain the last day of a month are left to the monthly draw (when it's on and the skip is ticked)
    const weekClose = ws => { const d = new Date(ws + 6 * DAY); return ukAt(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 20); }; // Sunday 8pm UK
    const payWord = p => p === 'credit' ? 'Credit' : p === 'cash' ? 'Cash' : '';
    // titles: "£10 FREE CREDIT DRAW" / "£25 FREE MONTHLY CASH DRAW" – the picture says the rest
    const eliteTitle = (monthly, amt, pay) => `£${amt} FREE ${monthly ? 'MONTHLY ' : ''}${pay === 'credit' ? 'CREDIT ' : pay === 'cash' ? 'CASH ' : ''}DRAW`;
    const weekSkipped = (s, ws) => !!(s.eliteMonthly && s.eliteSkipMonthEnd !== false && emEnd(ws) <= ws + 7 * DAY);
    function eliteFields(s, monthly, amt) {
      const P = monthly ? 'eliteMonthly' : 'eliteWeekly', method = s[P + 'Method'] || 'lms',
        pay = ['cash', 'credit', 'none'].includes(s[P + 'Pay']) ? s[P + 'Pay'] : (monthly ? 'cash' : 'credit'), auto = s[P + 'Draw'] === 'auto', min = s[P + 'Min'] || 0,
        prize = `£${amt} ${payWord(pay) || 'Prize'}`.trim();
      return { prizes: [prize], eliteAmt: amt, image: s[P + 'Image'] || (monthly ? 'elite-monthly.jpg' : 'elite-weekly.jpg'), prizePay: pay, cashPrize: pay !== 'none', drawMethod: method,
        autoDraw: auto, autoDrawMin: 15, autoDrawStyles: [AUTO_STYLES.includes(method) ? method : 'plinko'],
        description: monthly ? `Our big monthly thank-you to everyone who plays. Make any paid entry this month${min ? ` totalling ${gbp(min)} or more` : ''} and you're automatically entered – no need to do anything. Closes on the last day of the month and ${auto ? 'is drawn automatically straight after' : 'is drawn live that night'}.`
          : `Our thank-you to everyone who plays. Make any paid entry this week (Monday to Sunday)${min ? ` totalling ${gbp(min)} or more` : ''} and you're automatically entered – no need to do anything. ${auto ? 'Drawn automatically after Sunday night.' : 'Drawn live after Sunday night.'}` };
    }
    function eliteQualifiers(db, c) {
      const s = db.settings, monthly = !!c.eliteMonth, st = Date.parse(monthly ? c.eliteMonth : c.eliteWeek),
        from = monthly ? monthClose(s, emStart(st - DAY)) : weekClose(st - 7 * DAY), to = Date.parse(c.endsAt) + 60000,
        min = (monthly ? db.settings.eliteMonthlyMin : db.settings.eliteWeeklyMin) || 0, spend = new Map();
      for (const o of db.orders) if (o.userId && o.status === 'confirmed' && paidAmt(o) > 0 && o.source !== 'elite') { const at = Date.parse(o.createdAt); if (at >= from && at < to) spend.set(o.userId, (spend.get(o.userId) || 0) + paidAmt(o)); }
      return [...spend].filter(([, v]) => v >= min).map(([id]) => id);
    }
    function syncElite(db, c) {
      if (!c.auto || c.status !== 'live') return false;
      const have = new Set(db.orders.filter(o => o.source === 'elite' && o.items[0].compId === c.id).map(o => o.userId)); let d = false;
      for (const uid of eliteQualifiers(db, c)) if (!have.has(uid)) {
        const tickets = allocate(db, c, 1); if (!tickets) break;
        db.orders.push({ id: newId(), ref: newRef(db), userId: uid, source: 'elite', status: 'confirmed', total: 0, createdAt: iso(now()), confirmedAt: iso(now()), confirmedBy: 'auto', items: [{ compId: c.id, title: c.title, qty: 1, unit: 0, amount: 0, tickets }] });
        d = true;
      }
      return d;
    }
    function ensureElite(db) {
      const s = db.settings; let added = false;
      if (s.eliteMonthly) { const ms = emStart(now()), key = iso(ms);
        if (!db.comps.some(c => c.auto && c.eliteMonth === key) && monthClose(s, ms) > now()) {
          const label = new Date(ms).toLocaleString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
          const amt = Math.max(1, s.eliteMonthlyNext ?? 25), f = eliteFields(s, true, amt);
          db.comps.push({ id: newId(), auto: true, eliteMonth: key, title: eliteTitle(true, amt, f.prizePay, label), category: 'Free', type: 'free', price: 0, totalTickets: 0, unlimited: true, maxPerPerson: 1,
            status: 'live', createdAt: iso(now()), endsAt: iso(monthClose(s, ms)), winners: [], gameMode: 'standard', eligibility: 'all', quickAdd: [1], featured: false, ...f });
          s.eliteMonthLast = { key, amt }; s.eliteMonthlyNext = amt + (s.eliteMonthlyStep ?? 10);
          added = true; } }
      if (!s.eliteWeekly) return added;
      const ws = weekStart(now()), key = iso(ws);
      if (weekSkipped(s, ws) || db.comps.some(c => c.auto && c.eliteWeek === key)) return added;
      const d = new Date(ws);
      if (weekClose(ws) <= now()) return added; // switched on after Sunday 8pm – the next one opens Monday
      const amt = Math.max(1, s.eliteWeeklyNext ?? 10), f = eliteFields(s, false, amt);
      db.comps.push({ id: newId(), auto: true, eliteWeek: key, title: eliteTitle(false, amt, f.prizePay, `${d.getUTCDate()} ${d.toLocaleString('en-GB', { month: 'short', timeZone: 'UTC' })}`), category: 'Free', type: 'free', price: 0, totalTickets: 0, unlimited: true, maxPerPerson: 1,
        status: 'live', createdAt: iso(now()), endsAt: iso(weekClose(ws)), winners: [], gameMode: 'standard', eligibility: 'all', quickAdd: [1], featured: false, ...f });
      s.eliteWeekLast = { key, amt }; s.eliteWeeklyNext = amt + (s.eliteWeeklyStep ?? 1);
      return true;
    }
    // after the settings change: bring Elite draws that haven't been drawn yet into line (prize, payout, live/auto, monthly close time)
    function applyElite(db) {
      const s = db.settings;
      for (const c of db.comps) { if (!c.auto || (c.winners || []).length || !['live', 'ended', 'soldout'].includes(c.status)) continue;
        const m = !!c.eliteMonth, amt = c.eliteAmt ?? (parseFloat(String((c.prizes || [])[0] || '').replace(/[^\d.]/g, '')) || (m ? 25 : 10)), f = eliteFields(s, m, amt);
        const when = m ? new Date(Date.parse(c.eliteMonth)).toLocaleString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }) : (d => `${d.getUTCDate()} ${d.toLocaleString('en-GB', { month: 'short', timeZone: 'UTC' })}`)(new Date(Date.parse(c.eliteWeek)));
        Object.assign(c, f, { title: eliteTitle(m, amt, f.prizePay, when) }); delete c.autoDrawAt;
        if (c.status === 'live') { const t = m ? monthClose(s, Date.parse(c.eliteMonth)) : weekClose(Date.parse(c.eliteWeek)); if (t > now()) c.endsAt = iso(t); } }
    }
    function eliteStatus(db, u, kind = 'week') {
      const k = kind === 'month' ? 'eliteMonth' : 'eliteWeek';
      const c = db.comps.filter(x => x.auto && x.status === 'live' && x[k]).sort((a, z) => z[k].localeCompare(a[k]))[0]; if (!c) return null;
      return { compId: c.id, title: c.title, prize: c.prizes[0], endsAt: c.endsAt, period: kind, qualified: eliteQualifiers(db, c).includes(u.id) };
    }
    // ---------- bundles & promo codes ----------
    // ----- Happy Hour flash sales -----
    const flashOn = (db, f, t = now()) => !f.cancelled && Date.parse(f.startAt) <= t && Date.parse(f.endAt) > t;
    const flashFits = (f, c) => c && c.type === 'paid' && !c.auto && !c.membersOnly && (!f.compIds?.length || f.compIds.includes(c.id));
    const activeFlash = (db, c) => (db.flash || []).find(f => flashOn(db, f) && flashFits(f, c)) || null;
    const flashLabel = f => f.kind === 'bogo' ? (f.buy === 1 && f.free === 1 ? '2 FOR 1' : `BUY ${f.buy} GET ${f.free} FREE`) : `${f.value}% OFF`;
    const flashPublic = f => f ? { id: f.id, title: f.title, kind: f.kind, value: f.value, buy: f.buy, free: f.free, startAt: f.startAt, endAt: f.endAt, label: flashLabel(f), compIds: f.compIds || [] } : null;
    // free tickets from the biggest bundle reached (e.g. 1000 + 500 free: buying 1000 or more – even 5000 – gets 500 free, never multiplied)
    function bundleBonus(c, qty) { let best = 0; for (const x of c.bundles || []) if (qty >= x.buy) best = Math.max(best, x.free); return best; }
    const promoUses = (db, code, uid) => db.orders.filter(o => o.promo === code && (o.status === 'pending' || o.status === 'confirmed') && (!uid || o.userId === uid)).length;
    // ---- Santa pop-up: shows a live promo code on the site (only while that code can actually be used) ----
    const santaPublic = (db, s) => { if (!s.santaOn || !s.santaCode) return null; const P = (db.promos || []).find(x => x.code === s.santaCode);
      if (s.santaFrom && Date.parse(s.santaFrom) > now()) return null; if (s.santaTo && Date.parse(s.santaTo) <= now()) return null;
      if (!P || !P.active || (P.startsAt && Date.parse(P.startsAt) > now()) || (P.endsAt && Date.parse(P.endsAt) <= now()) || (P.maxUses && promoUses(db, P.code) >= P.maxUses)) return null;
      return { code: P.code, msg: s.santaMsg || '', delay: s.santaDelay || 25, off: P.type === 'percent' ? P.value + '% OFF' : gbp(P.value) + ' OFF', min: P.minSpend || 0, newOnly: !!P.newOnly }; };
    // returns { discount, promo } or { error }
    function applyPromo(db, u, raw, lines) {
      const code = String(raw || '').trim().toUpperCase(); if (!code) return { discount: 0 };
      const P = (db.promos || []).find(x => x.code === code);
      const bad = msg => ({ error: msg, discount: 0 });
      if (!P || !P.active) return bad('That promo code isn’t valid.');
      if (P.startsAt && Date.parse(P.startsAt) > now()) return bad('That promo code isn’t live yet.');
      if (P.endsAt && Date.parse(P.endsAt) <= now()) return bad('That promo code has expired.');
      if (P.maxUses && promoUses(db, code) >= P.maxUses) return bad('That promo code has been fully used.');
      const perU = code === (db.settings.santaCode || '') ? 1 : P.perUser; // Santa's code: once per account, always
      if (u && perU && promoUses(db, code, u.id) >= perU) return bad(perU === 1 ? 'You’ve already used that code.' : `You’ve used that code ${perU} times already.`);
      if (u && P.newOnly && db.orders.some(o => o.userId === u.id && o.status === 'confirmed' && o.total > 0)) return bad('That code is for first-time players only.');
      const el = lines.filter(l => (!P.compIds?.length || P.compIds.includes(l.c.id)) && !l.flash);
      const base = el.reduce((a, l) => a + l.gross, 0);
      if (!base && lines.some(l => l.flash)) return bad('Promo codes can’t be used on Happy Hour prices.');
      if (!base) return bad(P.compIds?.length ? 'That code doesn’t apply to anything in your basket.' : 'Add a paid entry to use that code.');
      if (P.minSpend && base < P.minSpend) return bad(`Spend ${gbp(P.minSpend)} or more to use that code.`);
      let disc = P.type === 'percent' ? Math.floor(base * Math.min(100, P.value) / 100) : Math.min(base, P.value);
      if (P.type === 'percent' && P.cap) disc = Math.min(disc, P.cap);
      // spread the discount over the eligible lines
      let left = disc; el.forEach((l, i) => { const share = i === el.length - 1 ? left : Math.floor(disc * l.gross / base); l.disc = (l.disc || 0) + share; left -= share; });
      return { discount: disc, promo: { code, label: P.type === 'percent' ? `${P.value}% off${P.cap ? ` (up to ${gbp(P.cap)})` : ''}` : `${gbp(P.value)} off` } };
    }
    function priceLines(db, u, paid, promoCode) {
      const lines = paid.map(x => { const F = activeFlash(db, x.c), gross = unitOf(x) * x.qty; return { ...x, gross, disc: F && F.kind === 'percent' ? Math.floor(gross * F.value / 100) : 0, flash: F ? F.id : null }; });
      const pr = applyPromo(db, u, promoCode, lines);
      const subtotal = lines.reduce((a, l) => a + l.gross, 0), fd = lines.reduce((a, l) => a + (l.flash ? l.disc : 0), 0);
      return { lines, subtotal, discount: (pr.discount || 0) + fd, flashDisc: fd, total: subtotal - (pr.discount || 0) - fd, promo: pr.promo || null, promoError: pr.error || null };
    }
    // money we actually received and approved (credit spent is not new money)
    const paidAmt = o => Math.max(0, (o.total || 0) - (o.credit || 0));
    // bank transfer saving: no card fees on bank transfers, so a % comes off whatever is left to pay by transfer
    const bankOff = (s, due) => { const pct = Math.max(0, Math.min(20, Number(s.bankDiscount) || 0)); return pct && due > 0 ? Math.round(due * pct / 100) : 0; };
    function applyBankDisc(s, o) {
      const off = bankOff(s, o.due); if (!off) return; o.bankDisc = off; o.due -= off; o.total -= off;
      const base = o.items.reduce((a, i) => a + i.amount, 0) || 1; let left = off;
      o.items.forEach((it, k) => { const d = k === o.items.length - 1 ? left : Math.min(left, Math.round(off * it.amount / base)); it.amount -= d; it.bankOff = d; left -= d; });
    }
    // ---- unpaid-order strikes: an order left unpaid until it expires = 1 strike; reach the limit = a break from entering ----
    const liveStrikes = (s, u) => (u.strikes || []).filter(x => now() - Date.parse(x.at) < (Number(s.strikeExpiryDays) || 90) * DAY);
    const pauseLbl = s => { const d = Number(s.strikeBanDays) || 7; return d % 7 === 0 ? `${d / 7}-week` : `${d}-day`; };
    const strikeBan = u => u.strikeBanUntil && Date.parse(u.strikeBanUntil) > now() ? u.strikeBanUntil : null;
    function addStrike(db, u, o) {
      const s = db.settings; if (!s.strikesOn || !u) return;
      u.strikes = liveStrikes(s, u).filter(x => x.ref !== o.ref); u.strikes.push({ at: iso(now()), ref: o.ref });
      const lim = Math.max(1, Number(s.strikeLimit) || 5), n = u.strikes.length;
      if (n >= lim) {
        u.strikeBanUntil = iso(now() + (Number(s.strikeBanDays) || 7) * DAY); u.strikeBans = (u.strikeBans || 0) + 1; u.strikes = [];
        const until = new Date(u.strikeBanUntil).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'Europe/London' });
        db.audit.unshift({ at: iso(now()), adminId: null, who: 'system', ip: '', action: 'strike ban', detail: `${u.first} ${u.last} – ${lim} unpaid orders, can't enter until ${until}` });
        pushTo(db, x => x.userId === u.id, { title: '⛔ Entries paused', body: `${lim} orders weren't paid in time, so you can't enter until ${until}.`, url: '/#account-tickets' });
        queueEmail(db, u.email, 'Your entries are paused', 'strike', wrapEmail(db, 'Your entries are paused', `<p>Hi ${esc(u.first)}, order <b>${esc(o.ref)}</b> wasn't paid before its reservation ran out. That's ${lim} unpaid orders, so you can't place new orders until <b>${until}</b>.</p><p>Unpaid orders hold tickets other players could have bought – thanks for understanding.</p>`));
      } else {
        pushTo(db, x => x.userId === u.id, { title: `⚠️ Strike ${n} of ${lim}`, body: `Order ${o.ref} wasn't paid in time. ${lim} strikes = a ${pauseLbl(s)} break from entering.`, url: '/#account-tickets' });
        queueEmail(db, u.email, `Order ${o.ref} expired – strike ${n} of ${lim}`, 'strike', wrapEmail(db, `Strike ${n} of ${lim}`, `<p>Hi ${esc(u.first)}, order <b>${esc(o.ref)}</b> wasn't paid before its reservation ran out, so the tickets went back on sale and you've got a strike.</p><p>Strikes clear after ${Number(s.strikeExpiryDays) || 90} days. If you get ${lim}, you won't be able to enter for ${(Number(s.strikeBanDays) || 7)} days. If you did pay, just reply with your payment details and we'll sort it.</p>`));
      }
    }
    const clearStrike = (db, o) => { const u = o.userId && db.users.find(x => x.id === o.userId); if (u && u.strikes) u.strikes = u.strikes.filter(x => x.ref !== o.ref); };
    function undoBankDisc(o) { if (!o.bankDisc) return; o.due += o.bankDisc; o.total += o.bankDisc; o.items.forEach(it => { it.amount += it.bankOff || 0; delete it.bankOff; }); delete o.bankDisc; }
    function housekeeping(db) {
      let dirty = false; const t = now();
      if (ensureElite(db)) dirty = true;
      if (!db.refRewards) db.refRewards = [];
      if (queueRefRewards(db)) dirty = true;
      if (payLevels(db)) dirty = true;
      if (settleInstant(db)) dirty = true;
      if (dailySummary(db)) dirty = true;
      if (jackpotSweep(db)) dirty = true;
      if (db.settings.holdOn && db.settings.holdAuto && db.settings.holdAt && Date.parse(db.settings.holdAt) <= now() && openSite(db, 'countdown')) dirty = true;
      if (settleWins(db)) dirty = true; // pay live-game / reveal wins once their animation has finished
      if (nudges(db)) dirty = true;
      try { if (loyalty(db)) dirty = true; } catch (e) { console.error('loyalty', e.message); }
      try { if (dgNightly(db)) dirty = true; } catch (e) { console.error('daily game', e.message); }
      for (const c of db.comps) if (c.status === 'scheduled' && c.goLiveAt && Date.parse(c.goLiveAt) <= now()) { c.status = 'live'; c.createdAt = iso(now()); dirty = true; refreshComp(db, c);
        for (const u of db.users) if ((u.favs || []).includes(c.id)) pushTo(db, x => x.userId === u.id, { title: '❤️ It’s live!', body: `${c.title} has just launched – get your tickets.`, url: '/#comp-' + c.id });
        if (c.launchPush) pushTo(db, () => true, { title: '🚀 New competition live!', body: `${c.title} – ${c.type === 'free' ? 'FREE to enter' : gbp(c.price) + ' a ticket'}. Get in early!`, url: '/#comp-' + c.id }); }
      for (const c of db.comps) if (c.auto && syncElite(db, c)) dirty = true;
      for (const o of db.orders) if (o.status === 'pending' && Date.parse(o.expiresAt) < t) { if (o.cardOnly || o.cardIntent) { if (cfJobsOf(o).length && h.cfRetrieve) continue; failOrder(db, o, 'card-timeout'); dirty = true; continue; } o.status = 'expired'; releaseCredit(db, o, 'expired'); dirty = true; if (o.userId && o.source === 'online' && !o.cardOnly && (o.due ?? o.total) > 0) addStrike(db, db.users.find(x => x.id === o.userId), o); }
      for (const c of db.comps) { const before = c.status; refreshComp(db, c); if (c.status !== before) dirty = true; }
      if (db.pushQueue && db.pushQueue.length) {
        const due = db.pushQueue.filter(q => Date.parse(q.at) <= t);
        if (due.length) { db.pushQueue = db.pushQueue.filter(q => Date.parse(q.at) > t); dirty = true;
          for (const q of due) { let who = () => true; if (q.audience === 'entrants' && q.compId) { const ids = new Set(db.orders.filter(o => o.userId && o.status === 'confirmed' && o.items.some(i => i.compId === q.compId)).map(o => o.userId)); who = sub => ids.has(sub.userId); } pushTo(db, who, q.payload); } }
      }
      if (waitlistAlerts(db)) dirty = true;
      if (drawAlerts(db)) dirty = true;
      if (urgentAlerts(db)) dirty = true;
      if (flashStart(db)) dirty = true;
      if (runScheduledCampaigns(db)) dirty = true;
      if (db.nextLive && Date.parse(db.nextLive.at) < t - 3 * 3600e3) { db.nextLive = null; dirty = true; }
      const sl = db.sessions.length; db.sessions = db.sessions.filter(s => s.exp > t); if (db.sessions.length !== sl) dirty = true;
      const al = db.adminSessions.length; db.adminSessions = db.adminSessions.filter(s => s.exp > t && s.idle > t); if (db.adminSessions.length !== al) dirty = true;
      return dirty;
    }
    const userHeld = (db, userId, compId) => db.orders.filter(o => o.userId === userId && (o.status === 'pending' || o.status === 'confirmed'))
      .reduce((a, o) => a + o.items.filter(i => i.compId === compId).reduce((x, i) => x + i.qty, 0), 0);

    // ---------- public shapes ----------
    function publicComp(db, c) {
      const s = stats(db, c);
      return { id: c.id, title: c.title, description: c.description, image: c.image, category: c.category, type: c.type,
        price: c.price, cashAlt: c.cashAlt, totalTickets: c.totalTickets, maxPerPerson: c.maxPerPerson, quickAdd: c.quickAdd, golden: goldOn(c) ? { price: c.golden.price, prize: c.golden.prize } : null,
        endsAt: c.endsAt, autoDrawMin: c.autoDrawMin ?? 15, autoDrawStyles: c.autoDrawStyles || ['plinko'], autoDraw: autoOn(c) && !(c.gameMode && c.gameMode !== 'standard') ? { min: c.autoDrawMin ?? 15, paused: !!c.autoDrawPaused, note: c.autoDrawNote || '', at: ['soldout', 'ended', 'drawing'].includes(c.status) && !c.autoDrawPaused ? (c.autoDrawAt || (autoWhen(c) ? iso(autoWhen(c)) : null)) : null } : null, goLiveAt: c.status === 'scheduled' ? c.goLiveAt : null, featured: !!c.featured, status: c.status, prizes: c.prizes, createdAt: c.createdAt,
        bundles: (c.type === 'paid' && !c.auto && c.bundles) || [], iwGame: iwGameOf(c), iwTheme: c.iwTheme || 'auto', iwClaw: c.iwClaw || 'mix', iwFrozen: c.type !== 'free' && hasIW(c) && !cardLive(db.settings), instant: (c.instant || []).map((B, i) => { const P = effP(B); return { prize: P.prize, icon: P.icon || '', credit: !!P.credit, ...boostInfo(B), count: P.count, cash: P.cash || 0, value: P.value || 0, alt: altOf(P), choose: B.choose || null, won: (c.iwTickets || []).filter(x => x.i === i && wonShown(x)).length }; }), tboost: (c.iwTickets || []).filter(x => !x.won && tOn(x)).slice(0, 40).map(x => ({ t: x.ticket, prize: x.boost.prize, was: c.instant[x.i].prize, until: x.boost.until || undefined })), seedHash: c.seedHash || null, proofs: (c.proofs || []).filter(x => !x.void).length,
        charityName: c.charityName || '', charityAmount: c.charityAmount || 0, prizeCost: c.prizeCost || 0, otherCost: c.otherCost || 0, charityPaid: !!c.charityPaid, ticketMode: (c.instant || []).length ? 'random' : c.ticketMode || 'random', unlimited: unl(c), eligibility: c.eligibility || 'all',
        appOnly: !!c.appOnly, membersOnly: !!c.membersOnly, hideTotal: !!c.hideTotal, hideLeft: !!c.hideLeft, refundCount: c.refundCount || 0, refundPay: c.refundPay === 'cash' ? 'cash' : 'credit', refunds: (c.refunds || []).map(r => ({ ticket: r.ticket, name: r.name, town: r.town, amount: r.amount })), flash: flashPublic(activeFlash(db, c)), gameMode: c.gameMode || 'standard', drawMethod: c.drawMethod || (c.type === 'free' ? 'wheel' : 'number'), hiloPlayers: c.hiloPlayers || 1, hiloMax: c.hiloMax || 0,
        auto: !!c.auto, eliteWeek: c.eliteWeek || null, eliteMonth: c.eliteMonth || null, cashPrize: !!c.cashPrize, prizePay: payOf(c), prizeTicketsComp: c.prizeTicketsComp || '', prizeTicketsQty: c.prizeTicketsQty || 0, prizeTickets: payOf(c) === 'tickets' ? (() => { const tc = db.comps.find(x => x.id === c.prizeTicketsComp); return tc ? { compId: tc.id, title: tc.title, qty: c.prizeTicketsQty } : null; })() : null, prizeWorth: c.prizeWorth || 0,
        bankerPlayers: c.bankerPlayers || 1, bankerMax: c.bankerMax || 0, winnerPhoto: c.winnerPhoto || '',
        sold: s.taken, confirmed: s.confirmed, pending: s.pending, available: s.available, pct: s.pct,
        races: c.races || 1, raceLaps: c.raceLaps || 1,
        winners: shownWinners(c).map(w => ({ prize: w.prize, ticket: w.ticket, name: w.name, town: w.town, at: w.at, amount: w.amount || 0, method: w.method, dealt: !!w.dealt })), drawnAt: c.drawnAt || null, game: !!c.game,
        ...(shownWinners(c).length < (c.winners || []).length ? { status: 'drawing' } : {}) };
    }
    const shownWinners = c => (c.winners || []).filter(w => !w.revealAt || Date.parse(w.revealAt) <= now());
    function settleWins(db) {
      let d = false;
      for (const c of db.comps) for (const w of c.winners || []) if (w.notifyPending && Date.parse(w.revealAt) <= now()) { w.notifyPending = false; finishWin(db, c, w); d = true; }
      return d;
    }
    function entrantOf(db, o) {
      if (o.userId) { const u = db.users.find(x => x.id === o.userId); if (u) return { name: fullName(u), town: u.address.town }; }
      return { name: o.postal ? `${o.postal.first} ${o.postal.last}` : 'Entrant', town: o.postal?.town || '' };
    }
    function ensureRef(db, u) {
      if (u.refCode) return u.refCode;
      const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let code;
      do { code = (u.first || 'X').replace(/[^a-z]/gi, '').slice(0, 4).toUpperCase() + Array.from({ length: 4 }, () => abc[h.randInt(abc.length)]).join(''); } while (db.users.some(x => x.refCode === code));
      u.refCode = code; return code;
    }
    function invitedBy(db, u) {
      return db.users.filter(x => x.referredBy === u.id).map(x => { const fo = db.orders.filter(o => o.userId === x.id && o.status === 'confirmed').sort((a, z) => a.createdAt.localeCompare(z.createdAt))[0];
        return { id: x.id, name: `${x.first} ${x.last || ''}`.trim(), town: x.address?.town || '', joinedAt: x.createdAt, enteredAt: fo ? fo.confirmedAt || fo.createdAt : null, paid: db.orders.some(o => o.userId === x.id && o.status === 'confirmed' && o.total > 0) }; });
    }
    function activeBoard(db) {
      const bs = (db.boards || []).slice().sort((a, z) => z.createdAt.localeCompare(a.createdAt)); const b0 = bs[0]; if (!b0) return null;
      if (b0.status === 'live' && Date.parse(b0.endAt) <= now()) b0.status = 'ended';
      return b0;
    }
    function boardPublic(bd) { return { id: bd.id, title: bd.title, prize: bd.prize, startAt: bd.startAt, endAt: bd.endAt, eligibility: bd.eligibility, rules: boardRules(bd), boostFrom: bd.boostFrom || null, boostTo: bd.boostTo || null, status: bd.status, winner: bd.winner || null }; }
    const userBrief = (db, id) => { const u = db.users.find(x => x.id === id); return u ? { id: u.id, name: `${u.first} ${u.last}`, town: u.address.town } : null; };
    // Points are earned on the site – nothing to claim. Every rule is set per leaderboard by the admin.
    const BOARD_RULES = { spend: 10, comp: 4, signup: 25, friendSpend: 25, friendMin: 500, daily: 2, streak: 20, early: 5, notify: 15, idv: 10, win: 0, boostX: 1 };
    const dayKey = t => new Date(t).toISOString().slice(0, 10);
    function boardRules(bd) { return { ...BOARD_RULES, ...(bd.rules || {}) }; }
    function boardRows(db, bd) {
      const from = Date.parse(bd.startAt), to = Date.parse(bd.endAt), R = boardRules(bd), inW = t => t >= from && t < to;
      const bF = Date.parse(bd.boostFrom || 0) || 0, bT = Date.parse(bd.boostTo || 0) || 0, boost = t => (R.boostX > 1 && bF && t >= bF && t < bT) ? R.boostX : 1;
      const acc = new Map(), first = new Map();
      const add = (uid, k, pts, at) => { if (!pts) return; let a = acc.get(uid); if (!a) acc.set(uid, a = { total: 0 }); a[k] = (a[k] || 0) + pts; a.total += pts; if (!first.has(uid) || at < first.get(uid)) first.set(uid, at); };
      const conf = db.orders.filter(o => o.userId && o.status === 'confirmed');
      const compsSeen = new Map();
      for (const o of conf) { const t = Date.parse(o.confirmedAt || o.createdAt); if (!inW(t) || o.source === 'elite') continue;
        if (paidAmt(o) > 0) add(o.userId, 'spend', Math.floor(paidAmt(o) * R.spend / 100) * boost(t), t);
        for (const it of o.items) { const key = o.userId + ':' + it.compId; if (compsSeen.has(key)) continue; compsSeen.set(key, 1);
          add(o.userId, 'comps', R.comp * boost(t), t);
          const c = db.comps.find(x => x.id === it.compId); if (R.early && c && t - Date.parse(c.createdAt) < 864e5) add(o.userId, 'early', R.early, t); } }
      for (const u of db.users) {
        if (u.referredBy) { const j = Date.parse(u.createdAt); if (inW(j)) add(u.referredBy, 'invites', R.signup, j);
          if (R.friendSpend) { let sum = 0, hit = 0; for (const o of conf.filter(o => o.userId === u.id).sort((a, z) => Date.parse(a.confirmedAt || a.createdAt) - Date.parse(z.confirmedAt || z.createdAt))) { sum += paidAmt(o); if (sum >= R.friendMin) { hit = Date.parse(o.confirmedAt || o.createdAt); break; } }
            if (hit && inW(hit)) add(u.referredBy, 'friendSpend', R.friendSpend, hit); } }
        const days = (u.days || []).filter(d => inW(Date.parse(d + 'T12:00:00Z')) || d === dayKey(from)).sort();
        if (days.length && R.daily) add(u.id, 'daily', days.length * R.daily, Date.parse(days[0]));
        if (R.streak && days.length >= 7) { let run = 1, st = 0; for (let i = 1; i < days.length; i++) { if (Date.parse(days[i]) - Date.parse(days[i - 1]) === 864e5) { run++; if (run % 7 === 0) st++; } else run = 1; } if (st) add(u.id, 'streak', st * R.streak, Date.parse(days[days.length - 1])); }
        if (R.notify && db.pushSubs.some(x => x.userId === u.id)) add(u.id, 'notify', R.notify, from);
        if (R.idv && u.idStatus === 'verified') add(u.id, 'idv', R.idv, Date.parse(u.idCheckedAt || 0) || from);
      }
      if (R.win) for (const c of db.comps) for (const w of shownWinners(c)) if (w.userId && inW(Date.parse(w.at))) add(w.userId, 'wins', R.win, Date.parse(w.at));
      for (const x of db.points) if (x.boardId === bd.id && x.status === 'approved') add(x.userId, 'bonus', x.pts, Date.parse(x.at));
      return [...acc].map(([uid, a]) => { const u = db.users.find(x => x.id === uid); if (!u) return null;
        if (bd.eligibility === 'kent' && !(h.kent && h.kent.has(u.address.town))) return null;
        if (u.safe?.excludedUntil && Date.parse(u.safe.excludedUntil) > now()) return null; // taking a break = off the board
        return { userId: uid, name: `${u.first} ${(u.last || '')[0] || ''}.`, town: u.address.town, points: a.total, parts: a, first: first.get(uid) }; })
        .filter(r => r && r.points > 0).sort((a, z) => z.points - a.points || a.first - z.first);
    }
    // ---------- Monthly levels: spend in a calendar month → Bronze/Silver/Gold → % cashback paid early next month ----------
    const monthKey = t => new Date(t).toISOString().slice(0, 7);
    const monthStart = key => Date.UTC(+key.slice(0, 4), +key.slice(5, 7) - 1, 1);
    const nextMonth = key => monthKey(Date.UTC(+key.slice(0, 4), +key.slice(5, 7), 1));
    const monthName = key => new Date(monthStart(key)).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    const tiers = s => (s.levels || []).filter(x => x.min > 0 && x.pct > 0).sort((a, z) => a.min - z.min);
    function monthSpend(db, uid, key) { const a = monthStart(key), z = monthStart(nextMonth(key));
      return db.orders.filter(o => o.userId === uid && o.status === 'confirmed' && o.total > 0 && o.source !== 'elite' && Date.parse(o.createdAt) >= a && Date.parse(o.createdAt) < z).reduce((x, o) => x + paidAmt(o), 0); }
    function levelOf(s, spent) { let L = null; for (const t of tiers(s)) if (spent >= t.min) L = t; return L; }
    function levelStatus(db, u) {
      const s = db.settings; if (!s.levelsOn || !tiers(s).length) return null;
      const key = monthKey(now()), spent = monthSpend(db, u.id, key), L = levelOf(s, spent), T = tiers(s), nx = T.find(t => t.min > spent) || null;
      const pend = db.orders.filter(o => o.userId === u.id && o.status === 'pending' && o.total > 0 && monthKey(Date.parse(o.createdAt)) === key).reduce((x, o) => x + (o.due ?? o.total), 0);
      const prev = monthKey(monthStart(key) - 1), lp = (db.levelPayouts || []).find(x => x.userId === u.id && x.month === prev);
      return { month: monthName(key), resetAt: new Date(monthStart(nextMonth(key))).toISOString(), spent, pending: pend, level: L ? L.name : null, pct: L ? L.pct : 0, cashback: L ? Math.floor(spent * L.pct / 100) : 0,
        next: nx ? { name: nx.name, pct: nx.pct, need: nx.min - spent, min: nx.min } : null, tiers: T,
        last: lp ? { month: monthName(prev), level: lp.level, amount: lp.amount } : null, history: (db.levelPayouts || []).filter(x => x.userId === u.id).slice(-6).reverse().map(x => ({ month: monthName(x.month), level: x.level, amount: x.amount, spent: x.spent })) };
    }
    function payLevels(db) {
      const s = db.settings; if (!s.levelsOn || !tiers(s).length) return false;
      if (!db.levelMonths) db.levelMonths = {}; if (!db.levelPayouts) db.levelPayouts = [];
      if (!s.levelsFrom) { s.levelsFrom = iso(now()); return true; }
      const prev = monthKey(monthStart(monthKey(now())) - 1);
      if (db.levelMonths[prev]) return false;
      if (Date.parse(s.levelsFrom) >= monthStart(nextMonth(prev))) { db.levelMonths[prev] = 'before-start'; return true; }
      // wait for late bank transfers on orders made at the end of the month to be confirmed
      if (now() < monthStart(nextMonth(prev)) + (s.reservationHours || 12) * HOUR + HOUR) return false;
      db.levelMonths[prev] = iso(now());
      for (const u of db.users) { const spent = monthSpend(db, u.id, prev), L = levelOf(s, spent); if (!L) continue;
        const amount = Math.floor(spent * L.pct / 100); if (amount <= 0) continue;
        addCredit(u, amount, 'cashback', `${L.name} cashback – ${monthName(prev)} (${L.pct}% of ${gbp(spent)})`);
        db.levelPayouts.push({ id: newId(), month: prev, userId: u.id, level: L.name, pct: L.pct, spent, amount, at: iso(now()) });
        pushTo(db, sub => sub.userId === u.id, { title: `${L.name} cashback paid 💷`, body: `${gbp(amount)} credit added for ${monthName(prev)} – use it on your next entries. New month, new level – go again!`, url: '/#account-level' }); }
      return true;
    }
    // Referral cash reward: friend joins with your link and spends £X → you get £Y (admin approves first).
    function queueRefRewards(db) {
      const s = db.settings; if (!(s.refReward > 0 || s.refFriendReward > 0)) return false; let d = false;
      if (!s.refRewardFrom) { s.refRewardFrom = iso(now()); return true; } // only friends who join from now on
      const from = Date.parse(s.refRewardFrom || 0) || 0;
      for (const u of db.users) { if (!u.referredBy || u.refRewardQueued || Date.parse(u.createdAt) < from) continue;
        const spent = db.orders.filter(o => o.userId === u.id && o.status === 'confirmed').reduce((a, o) => a + paidAmt(o), 0);
        if (spent < (s.refRewardMin || 0) || spent <= 0) continue;
        const r = db.users.find(x => x.id === u.referredBy); if (!r) continue;
        const flags = []; const pc = x => String(x.address?.postcode || '').replace(/\s/g, '').toUpperCase();
        if (pc(r) && pc(r) === pc(u)) flags.push('Same postcode');
        if ((r.address?.line1 || '').toLowerCase().trim() === (u.address?.line1 || '').toLowerCase().trim()) flags.push('Same address');
        if ((r.last || '').toLowerCase() === (u.last || '').toLowerCase()) flags.push('Same surname');
        u.refRewardQueued = true; db.refRewards.push({ id: newId(), referrerId: r.id, friendId: u.id, amount: s.refReward || 0, friendAmount: s.refFriendReward || 0, spent, status: 'pending', at: iso(now()), flags }); d = true;
        pushTo(db, sub => sub.userId === r.id, { title: 'Your friend entered! 🎉', body: `${u.first} has spent ${gbp(s.refRewardMin)}+ – ${s.refReward > 0 ? `your ${gbp(s.refReward)} reward` : 'their reward'} is being checked`, url: '/#account-refer' }); }
      return d;
    }
    function publicUser(u) {
      return { id: u.id, first: u.first, last: u.last, email: u.email, phone: u.phone, address: u.address, createdAt: u.createdAt, verified: u.verified !== false, member: u.member && Date.parse(u.member.until) > now() ? { until: u.member.until } : null };
    }
    const parsePence = t => { const m = /£\s?([\d,]+(?:\.\d{1,2})?)/.exec(String(t || '')); return m ? Math.round(parseFloat(m[1].replace(/,/g, '')) * 100) : 0; };
    const ensureWallet = u => { if (typeof u.balance !== 'number') u.balance = 0; if (typeof u.credit !== 'number') u.credit = 0; if (!Array.isArray(u.ledger)) u.ledger = []; return u; };
    // Credit balance: spend-only (cashback, rewards, goodwill). Used automatically at checkout, never withdrawable.
    function addCredit(u, amount, type, note) { ensureWallet(u); u.credit = Math.max(0, u.credit + amount); u.ledger.unshift({ at: iso(now()), amount, type, note: str(note, 160), balance: u.credit, wallet: 'credit' }); if (u.ledger.length > 300) u.ledger.length = 300; }
    function releaseCredit(db, o, why) { const u = db.users.find(x => x.id === o.userId); if (!u) return;
      if (o.credit > 0 && !o.creditBack) { addCredit(u, o.credit, 'refund', `Order ${o.ref} ${why} – credit returned`); o.creditBack = true; }
      if (o.cash > 0 && !o.cashBack) { credit(u, o.cash, 'refund', `Order ${o.ref} ${why} – cash returned`); o.cashBack = true; } }
    const credit_ = (...a) => credit(...a);
    function credit(u, amount, type, note) { ensureWallet(u); u.balance += amount; u.ledger.unshift({ at: iso(now()), amount, type, note: str(note, 160), balance: u.balance }); if (u.ledger.length > 300) u.ledger.length = 300; }
    function safeOf(u) { if (!u.safe) u.safe = { excludedUntil: null, limits: { day: 0, week: 0, month: 0 }, pending: null }; return u.safe; }
    function applyPendingLimits(u) { const sf = safeOf(u); if (sf.pending && Date.parse(sf.pending.at) <= now()) { sf.limits = sf.pending.limits; sf.pending = null; } return sf; }
    function spentSince(db, u, ms) { const t = now() - ms; return db.orders.filter(o => o.userId === u.id && (o.status === 'pending' || o.status === 'confirmed') && Date.parse(o.createdAt) >= t).reduce((a, o) => a + o.total, 0); }
    // Totaliser value: only what the admin entered (paid amount or the prize-value box) – never amounts scraped from a title that is really tickets into another draw
    const isTixPrize = (c, w) => !!c.prizeTicketsComp || /ticket|entr(y|ies)|free entr/i.test(String(w.prize || '') + ' ' + (c.prizes.length <= 1 ? c.title : ''));
    const winValue = (c, w) => w.amount || (c.prizes.length <= 1 && c.prizeWorth) || (isTixPrize(c, w) ? 0 : (parsePence(w.prize) || (c.prizes.length <= 1 ? parsePence(c.cashAlt) : 0)));
    function pushTo(db, filter, payload) {
      if (!h.sendPush) return 0; let n = 0;
      for (const sub of db.pushSubs) if (filter(sub)) { n++; h.sendPush(sub, payload).then(okk => { if (okk === 'gone') db.pushSubs = db.pushSubs.filter(x => x !== sub); }).catch(() => {}); }
      return n;
    }
    const isListed = (db, email, phone) => { const ph = normPhone(phone); return (db.blockList || []).some(x => x.kind === 'email' ? x.value === String(email || '').toLowerCase() : ph && x.value === ph); };
    const blockUser = (db, u, admin, reason) => { u.blocked = { at: iso(now()), by: admin.email, reason: str(reason, 200) }; db.sessions = db.sessions.filter(x => x.userId !== u.id); db.pushSubs = (db.pushSubs || []).filter(x => x.userId !== u.id); };
    const normPhone = p => { let d = String(p || '').replace(/\D/g, ''); if (d.startsWith('44')) d = '0' + d.slice(2); return d; };
    async function makeToken(u, kind, ms) { const t = hex(24); u[kind + 'Hash'] = await h.sha(t); u[kind + 'Exp'] = now() + ms; return t; }
    async function findByToken(db, kind, token) {
      if (!token || typeof token !== 'string' || token.length > 100) return null;
      const hs = await h.sha(token);
      return db.users.find(u => u[kind + 'Hash'] === hs && u[kind + 'Exp'] > now()) || null;
    }
    const linkFor = (req, db, hash) => { const base = (db.settings.siteUrl || req.origin || '').replace(/\/+$/, ''); return base + (/\.html$/.test(base) ? '#' : '/#') + hash; };
    const btn = (href, label) => `<p style="margin:22px 0"><a href="${esc(href)}" style="display:inline-block;background:linear-gradient(90deg,#1f5bff,#e0102a);color:#fff;text-decoration:none;font-weight:bold;padding:14px 22px;border-radius:10px">${esc(label)}</a></p><p style="color:#8f9ac0;font-size:12px;word-break:break-all">Or copy this link: ${esc(href)}</p>`;
    function emailVerify(db, u, link) {
      queueEmail(db, u.email, 'Confirm your email address', 'verify', wrapEmail(db, `Confirm your email, ${u.first}`, `<p>Please confirm this is your email address so you can start entering competitions.</p>${btn(link, 'Confirm my email')}<p style="color:#8f9ac0;font-size:13px">This link works for 3 days. If you didn't create an account, you can ignore this email.</p>`), `Confirm your email: ${link}`);
    }
    function emailReset(db, u, link) {
      queueEmail(db, u.email, 'Reset your password', 'reset', wrapEmail(db, 'Reset your password', `<p>Hi ${esc(u.first)}, we received a request to reset your password.</p>${btn(link, 'Choose a new password')}<p style="color:#8f9ac0;font-size:13px">This link works for 1 hour and can only be used once. If you didn't ask for this, you can ignore this email – your password won't change.</p>`), `Reset your password: ${link}`);
    }
    // Ticket numbers stay hidden until an order is paid – except picked-number competitions (which never have instant wins)
    const pickedComp = (db, id) => { const c = db.comps.find(x => x.id === id); return !!c && c.ticketMode === 'pick' && !unl(c) && !hasIW(c); };
    const showTix = (db, o, i) => !db || o.status === 'confirmed' || pickedComp(db, i.compId);
    const bankOn = s => s.bankPayments === true;
    function orderView(o, db) {
      return { id: o.id, ref: o.ref, source: o.source, status: o.status, total: o.total, credit: o.credit || 0, cash: o.cash || 0, due: o.due ?? o.total, card: o.card ? { reported: o.card.reported, verified: !!o.card.verified, at: o.card.at, problem: o.card.problem || '' } : null, createdAt: o.createdAt, confirmedAt: o.confirmedAt || null, expiresAt: o.expiresAt || null,
        discount: o.discount || 0, cardOnly: !!o.cardOnly, cardIntent: !!o.cardIntent, viaCashflows: !!o.cf, bankDisc: o.bankDisc || 0, pennyOff: o.pennyOff || 0, promo: o.promo || null, items: o.items.map(i => { const sh = showTix(db, o, i); return { compId: i.compId, title: i.title, qty: i.qty, bonus: i.bonus || 0, unit: i.unit, amount: i.amount, tickets: sh ? i.tickets : [], hiddenTickets: !sh, golden: !!i.golden }; }) };
    }
    const bankChangedRecently = s => s.bankChangedAt && now() - Date.parse(s.bankChangedAt) < 21 * DAY;
    const bankOf = s => ({ bankName: s.bankName, accountName: s.accountName, sortCode: s.sortCode, accountNumber: s.accountNumber, note: s.bankNoteOn ? (s.bankNote || '') : '', changedAt: bankChangedRecently(s) ? s.bankChangedAt : null });

    // ---------- emails ----------
    const absUrl = (db, u) => { if (!u) return ''; if (/^https?:\/\//.test(u)) return u; const b = (db.settings.siteUrl || '').replace(/\/+$/, ''); return b && u.startsWith('/') ? b + u : b && !/^data:/.test(u) ? b + '/' + u.replace(/^\.?\//, '') : ''; };
    const emailImg = (db, u) => /\.svg($|\?)/i.test(u || '') ? '' : absUrl(db, u);
    function wrapEmail(db, title, bodyHtml, opt = {}) {
      const s = db.settings, logo = absUrl(db, '/logo.jpg'), site = (s.siteUrl || '').replace(/\/+$/, '');
      return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><title>${esc(title)}</title></head><body style="margin:0;padding:0;background:#050918;font-family:'Segoe UI',Roboto,Arial,Helvetica,sans-serif;color:#e9edf8">
${opt.pre ? `<div style="display:none;max-height:0;overflow:hidden">${esc(opt.pre)}</div>` : ''}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#050918;padding:20px 0"><tr><td align="center" style="padding:0 10px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#0b1230;border:1px solid #26336a;border-radius:18px;overflow:hidden">
<tr><td style="height:5px;background:#1f5bff;background:linear-gradient(90deg,#1f5bff,#ffffff,#e0102a);font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td align="center" style="padding:22px 24px 14px;background:#0a1028;background:radial-gradient(120% 100% at 50% 0%,#1b2a6b 0%,#0a1028 70%)">
${logo ? `<a href="${esc(site || '#')}"><img src="${esc(logo)}" width="96" height="96" alt="${esc(s.siteName)}" style="display:block;width:96px;height:96px;border-radius:50%;border:3px solid #ffd84d"></a>` : ''}
<div style="margin-top:10px;font-size:13px;font-weight:800;letter-spacing:3px;color:#ffd84d;text-transform:uppercase">${esc(s.siteName)}</div>
${site ? `<div style="margin-top:12px;font-size:13px;font-weight:700"><a href="${esc(site)}/" style="color:#ffffff;text-decoration:none">Home</a><span style="color:#4a5894;padding:0 10px">|</span><a href="${esc(site)}/#account" style="color:#ffffff;text-decoration:none">My Account</a><span style="color:#4a5894;padding:0 10px">|</span><a href="${esc(site)}/#competitions" style="color:#ffffff;text-decoration:none">Competitions</a></div>` : ''}</td></tr>
<tr><td style="padding:8px 26px 26px"><h1 style="margin:6px 0 16px;color:#ffffff;font-size:24px;line-height:1.25;text-align:center">${esc(title)}</h1>
<div style="font-size:15px;line-height:1.6;color:#dfe5f7">${bodyHtml}</div></td></tr>
<tr><td style="padding:18px 26px;background:#070c22;border-top:1px solid #26336a;color:#8f9ac0;font-size:12px;line-height:1.6;text-align:center">
${site ? `<a href="${esc(site)}" style="color:#ffd84d;font-weight:700;text-decoration:none">${esc(site.replace(/^https?:\/\//, ''))}</a><br>` : ''}
Prizes are drawn live once competitions sell out. ${s.facebookUrl ? `Join our <a style="color:#7fa2ff" href="${esc(s.facebookUrl)}">${esc(s.facebookGroupName || 'Facebook group')}</a>. ` : ''}${s.contactEmail ? 'Questions? <a style="color:#7fa2ff" href="mailto:' + esc(s.contactEmail) + '">' + esc(s.contactEmail) + '</a>' : ''}
${opt.unsub ? `<br><br><a href="${opt.unsub}" style="color:#8f9ac0">Unsubscribe from offers and news</a>` : ''}</td></tr>
</table></td></tr></table></body></html>`;
    }
    const emailBtn = (href, label, bg = '#e0102a') => `<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:18px auto"><tr><td style="border-radius:12px;background:${bg}"><a href="${esc(href)}" style="display:inline-block;padding:14px 28px;font-size:16px;font-weight:800;color:#ffffff;text-decoration:none;letter-spacing:.5px">${label}</a></td></tr></table>`;
    function statusBanner(state) {
      const S = { pending: ['#ff9f1a', '#1a1000', '⏳ PENDING – AWAITING PAYMENT'], confirmed: ['#16a34a', '#ffffff', '✅ CONFIRMED – GOOD LUCK!'] }[state];
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 16px"><tr><td align="center" style="background:${S[0]};color:${S[1]};border-radius:12px;padding:12px;font-size:15px;font-weight:900;letter-spacing:1px">${S[2]}</td></tr></table>`;
    }
    function ticketsBlock(db, items, state) {
      const [bg, fg] = state === 'pending' ? ['#ff9f1a', '#1a1000'] : ['#16a34a', '#ffffff'];
      return items.map(i => { const c = db.comps.find(x => x.id === i.compId), im = c && emailImg(db, c.image);
        const hide = state === 'pending' && !pickedComp(db, i.compId);
        const chips = hide ? `<div style="color:#ffd9a8;font-size:13px;font-weight:700">🔒 Your ticket numbers are revealed as soon as your payment is confirmed.</div>` : i.tickets.map(t => `<span style="display:inline-block;margin:0 6px 6px 0;padding:7px 11px;border-radius:9px;background:${bg};color:${fg};font-weight:900;font-size:15px;font-family:'Courier New',monospace;letter-spacing:.5px">#${t}</span>`).join('');
        return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 14px;background:#0f1a44;border:1px solid #2a3a7a;border-radius:14px;overflow:hidden">
${im ? `<tr><td><img src="${esc(im)}" width="600" alt="${esc(i.title)}" style="display:block;width:100%;height:auto;max-height:320px;object-fit:cover"></td></tr>` : ''}
<tr><td style="padding:14px 16px 6px"><div style="font-size:17px;font-weight:800;color:#ffffff">${esc(i.title)}</div>
<div style="font-size:13px;color:#a9b4d8;margin:2px 0 10px">${i.qty} ticket${i.qty === 1 ? '' : 's'}${i.bonus ? ` (incl. ${i.bonus} free)` : ''} · ${i.unit ? gbp(i.unit) + ' each' : 'FREE'}</div>
<div style="font-size:11px;font-weight:800;letter-spacing:2px;color:${bg};margin-bottom:6px">YOUR TICKET NUMBER${i.tickets.length === 1 ? '' : 'S'}</div>${chips}</td></tr></table>`; }).join('');
    }
    function itemsTable(items, colour) {
      return `<table width="100%" cellpadding="8" cellspacing="0" style="border-collapse:collapse;margin:12px 0;font-size:14px">${items.map(i => `<tr style="border-bottom:1px solid #23305e"><td style="color:#fff"><b>${esc(i.title)}${i.golden ? " · ✨ Golden tickets" : ""}</b><br>${i.tickets.map(t => `<span style="display:inline-block;margin:4px 4px 0 0;padding:4px 8px;border-radius:7px;background:${colour};color:${colour === '#22d36b' ? '#fff' : '#1a1000'};font-weight:800">#${t}</span>`).join('')}</td><td align="right" style="color:#fff;white-space:nowrap">${i.qty} × ${i.unit ? gbp(i.unit) : 'FREE'}</td></tr>`).join('')}</table>`;
    }
    function bankHtml(db, ref, total) {
      const s = db.settings;
      const row = (k, v) => `<tr><td style="color:#8f9ac0;padding:6px 0">${k}</td><td align="right" style="color:#fff;font-weight:bold;padding:6px 0">${esc(v || '—')}</td></tr>`;
      const notes = (bankChangedRecently(s) ? `<tr><td colspan="2" style="padding:0 0 10px"><div style="background:#3a1a00;border:1px solid #ff9f1a;border-radius:10px;padding:10px 12px;color:#ffd9a8;font-size:13px">⚠️ <b>Our bank details changed on ${new Date(s.bankChangedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}.</b> Please don’t use any old saved payee – use the details below.</div></td></tr>` : '') + (s.bankNoteOn && s.bankNote ? `<tr><td colspan="2" style="padding:10px 0 0"><div style="background:#0f1a44;border:1px solid #2a3a7a;border-radius:10px;padding:10px 12px;color:#dfe5f7;font-size:13px">ℹ️ ${esc(s.bankNote)}</div></td></tr>` : '');
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#060b1d;border:2px solid #ff9f1a;border-radius:14px;padding:12px 16px;margin:14px 0"><tr><td colspan="2" style="color:#ff9f1a;font-size:12px;font-weight:900;letter-spacing:2px;padding-bottom:6px">🏦 PAY BY BANK TRANSFER</td></tr>${bankChangedRecently(s) ? notes.split('</tr>')[0] + '</tr>' : ''}${row('Amount', gbp(total))}${row('Account name', s.accountName)}${row('Sort code', s.sortCode)}${row('Account number', s.accountNumber)}${s.bankName ? row('Bank', s.bankName) : ''}${row('Reference', ref)}${s.bankNoteOn && s.bankNote ? notes.split('</tr>').slice(bankChangedRecently(s) ? 1 : 0).join('</tr>') : ''}</table>`;
    }
    function queueEmail(db, to, subject, kind, html, textBody) {
      if (!to) return;
      db.emails.unshift({ id: newId(), to, subject, kind, html, text: textBody, at: iso(now()), status: 'queued' });
      if (db.emails.length > 1000) db.emails.length = 1000;
    }
    function emailWelcome(db, u) {
      const s = db.settings;
      queueEmail(db, u.email, `Welcome to ${s.siteName}!`, 'welcome', wrapEmail(db, `Welcome, ${u.first}!`, `
        <p>Your account is ready. Here's how it works:</p>
        <ol style="line-height:1.7;padding-left:18px">
          <li>Pick a competition and add tickets to your basket.</li>
          <li>Check out – you'll get our bank details and your <b>own unique payment reference</b>.</li>
          <li>Pay by bank transfer using that exact reference. Your entries show as <b style="color:#ff9f1a">Pending (orange)</b>.</li>
          <li>Once we've matched your payment, your entries turn <b style="color:#22d36b">Confirmed (green)</b> and we'll email you.</li>
          <li>Every prize is drawn live once the competition sells out.</li>
        </ol>
        <p>Free competitions are added to your account straight away – no payment needed.</p>`),
        `Welcome ${u.first}! Pick a competition, check out, pay by bank transfer using your unique reference. Entries show pending until we confirm payment. Prizes are drawn once competitions sell out.`);
    }
    // ----- bulk personal emails (sent in batches by the server, like campaigns) -----
    function entrantTickets(db, c) { const m = new Map(); for (const o of db.orders) if (o.userId && o.status === 'confirmed') for (const i of o.items) if (i.compId === c.id) { const a = m.get(o.userId) || []; a.push(...i.tickets); m.set(o.userId, a); } return m; }
    function bulkJob(db, kind, subject, html, list, by) {
      if (!list.length) return null; db.campaigns = db.campaigns || [];
      const c = { id: newId(), kind, subject, at: iso(now()), by: by || 'system', html, queue: list, total: list.length, sent: 0, failed: 0, status: 'sending' };
      db.campaigns.unshift(c); if (db.campaigns.length > 50) db.campaigns.length = 50; return c;
    }
    const chipRow = (ts, bg = '#16a34a', fg = '#fff') => ts.slice(0, 200).map(t => `<span style="display:inline-block;margin:0 6px 6px 0;padding:7px 11px;border-radius:9px;background:${bg};color:${fg};font-weight:900;font-size:15px;font-family:'Courier New',monospace">#${t}</span>`).join('') + (ts.length > 200 ? `<span style="color:#a9b4d8">+${ts.length - 200} more</span>` : '');
    function compHero(db, c) { const im = emailImg(db, c.image); return im ? `<img src="${esc(im)}" width="600" alt="${esc(c.title)}" style="display:block;width:100%;height:auto;border-radius:14px;margin:0 0 14px">` : ''; }
    function drawEmail(db, c, kind) {
      const s = db.settings, L = db.nextLive && db.nextLive.compId === c.id && Date.parse(db.nextLive.at) > now() - 3600e3 ? db.nextLive : null;
      const when = L ? new Date(L.at).toLocaleString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' }) : '';
      const watch = (L && /^https?:/.test(L.link) ? L.link : '') || s.facebookUrl || (s.siteUrl ? s.siteUrl.replace(/\/+$/, '') + '/#live' : '');
      const T = { sold: [`🔥 SOLD OUT – ${c.title}`, 'SOLD OUT! The draw is coming 🎉', `Every ticket for <b>${esc(c.title)}</b> has gone – thank you! You’re in the draw.`],
        time: [`📅 Live draw ${when} – ${c.title}`, 'Your live draw is booked 📅', `The live draw for <b>${esc(c.title)}</b> is on <b>${esc(when)}</b>.`],
        soon: [`🔴 Going live soon – ${c.title}`, 'We’re going live soon 🔴', `The live draw for <b>${esc(c.title)}</b> starts at <b>${esc(when)}</b> – get ready!`] }[kind];
      const html = wrapEmail(db, T[1], `<p>Hi {{FIRST}},</p><p>${T[2]}</p>${compHero(db, c)}
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 14px;background:#0f1a44;border:1px solid #2a3a7a;border-radius:14px"><tr><td style="padding:14px 16px"><div style="font-size:11px;font-weight:800;letter-spacing:2px;color:#22d36b;margin-bottom:8px">YOUR TICKETS IN THIS DRAW</div>{{TICKETS}}</td></tr></table>
        ${when ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 6px"><tr><td align="center" style="background:#1f5bff;border-radius:12px;padding:14px;color:#fff;font-size:17px;font-weight:900">🔴 LIVE DRAW · ${esc(when)}</td></tr></table>` : `<p style="text-align:center;color:#ffd84d;font-weight:700">We’ll announce the draw time very soon – keep an eye on your inbox and our Facebook group.</p>`}
        ${watch ? emailBtn(watch, /facebook/i.test(watch) ? '▶ WATCH ON FACEBOOK' : '▶ WATCH LIVE', '#1f5bff') : ''}<p style="text-align:center;color:#8f9ac0;font-size:13px">Good luck! 🍀</p>`, { pre: T[0] });
      return [T[0], html];
    }
    function sendDrawAlert(db, c, kind) {
      const m = entrantTickets(db, c); if (!m.size) return 0; const [subject, html] = drawEmail(db, c, kind);
      const list = [...m].map(([uid, ts]) => { const u = db.users.find(x => x.id === uid); return u && { e: u.email, f: u.first, t: chipRow(ts.sort((a, b) => a - b)) }; }).filter(Boolean);
      bulkJob(db, 'draw', subject, html, list);
      pushTo(db, x => m.has(x.userId), { title: kind === 'sold' ? '🔥 SOLD OUT – you’re in the draw!' : kind === 'time' ? '📅 Live draw booked' : '🔴 Going live soon!', body: subject.replace(/^\S+\s/, '').slice(0, 150), url: '/#comp-' + c.id });
      return list.length;
    }
    function drawAlerts(db) {
      if (db.settings.drawAlerts === false) return false; let d = false; const t = now();
      for (const c of db.comps) {
        if (!c.soldAlert && (['drawing', 'drawn'].includes(c.status) || c.winners?.length)) { c.soldAlert = 'skip'; d = true; continue; }
        if (!c.soldAlert && ['soldout', 'ended'].includes(c.status)) { c.soldAlert = iso(t); d = true; sendDrawAlert(db, c, 'sold'); }
      }
      const L = db.nextLive, c = L && L.compId && db.comps.find(x => x.id === L.compId);
      if (c && !['drawn'].includes(c.status)) { const at = Date.parse(L.at);
        if (c.drawTimeAlert !== L.at && at > t + 70 * 60e3) { c.drawTimeAlert = L.at; d = true; sendDrawAlert(db, c, 'time'); }
        if (c.drawSoonAlert !== L.at && at > t && at - t <= 60 * 60e3) { c.drawSoonAlert = L.at; c.drawTimeAlert = c.drawTimeAlert || L.at; d = true; sendDrawAlert(db, c, 'soon'); } }
      return d;
    }
    // tickets released from unpaid orders → tell everyone waiting, straight away
    function waitlistAlerts(db) {
      let d = false;
      for (const c of db.comps) { if (!c.waitlist?.length) continue; if (c.status !== 'live') { c.waitlist = []; d = true; continue; }
        const st = stats(db, c), left = unl(c) ? 1 : st.available; if (left <= 0) continue;
        const ids = new Set(c.waitlist); c.waitlist = []; d = true; const site = (db.settings.siteUrl || '').replace(/\/+$/, '');
        pushTo(db, x => ids.has(x.userId), { title: `🔔 ${unl(c) ? 'Tickets' : left + ' ticket' + (left === 1 ? '' : 's')} back for ${c.title}!`, body: 'Unpaid tickets were just released – be quick before they’re gone again.', url: '/#comp-' + c.id });
        for (const uid of ids) { const u = db.users.find(x => x.id === uid); if (!u) continue;
          queueEmail(db, u.email, `🔔 ${left} ticket${left === 1 ? '' : 's'} back – ${c.title}`, 'waitlist', wrapEmail(db, 'Tickets are back! 🔔', `<p>Hi ${esc(u.first)}, you asked us to tell you – some unpaid tickets for <b>${esc(c.title)}</b> have just been released.</p>${compHero(db, c)}<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="background:#e0102a;border-radius:12px;padding:14px;color:#fff;font-size:20px;font-weight:900">🎟️ ${left} TICKET${left === 1 ? '' : 'S'} AVAILABLE NOW</td></tr></table><p style="text-align:center">Other people were waiting too, so they won’t last long.</p>${site ? emailBtn(site + '/c/' + c.id, 'GET MY TICKETS →') : ''}`, { pre: 'Be quick – they won’t last long' })); }
      }
      return d;
    }
    function flashStart(db) {
      let d = false; const s = db.settings, site = (s.siteUrl || '').replace(/\/+$/, '');
      for (const f of db.flash || []) { if (f.announced || !flashOn(db, f)) continue; f.announced = iso(now()); d = true; if (!f.notify) continue;
        const comps2 = db.comps.filter(c => c.status === 'live' && flashFits(f, c)); if (!comps2.length) continue;
        const ends = new Date(f.endAt).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Europe/London' });
        const ok3 = u => !(u.safe?.excludedUntil && Date.parse(u.safe.excludedUntil) > now());
        pushTo(db, x => { const u = db.users.find(y => y.id === x.userId); return !u || ok3(u); }, { title: `⚡ ${f.title}: ${flashLabel(f)}!`, body: `${f.compIds?.length ? comps2.map(c => c.title).slice(0, 2).join(', ') : 'Every competition'} – until ${ends} only. Be quick!`, url: f.compIds?.length === 1 ? '/#comp-' + f.compIds[0] : '/#competitions' });
        if (!site) continue;
        const list = db.users.filter(u => u.marketing && ok3(u)).map(u => { if (!u.unsubTok) u.unsubTok = hex(12); return { e: u.email, f: u.first, u: `${site}/#unsub-${u.id}-${u.unsubTok}` }; });
        const cards = comps2.slice(0, 4).map(c => `${compHero(db, c)}<div style="text-align:center;margin:-4px 0 14px"><div style="font-size:17px;font-weight:800;color:#fff">${esc(c.title)}</div><div style="color:#ffd84d;font-weight:900;font-size:18px">${f.kind === 'percent' ? `<s style="color:#8f9ac0;font-weight:600">${gbp(c.price)}</s> ${gbp(Math.round(c.price * (100 - f.value) / 100))}` : gbp(c.price) + ' · ' + flashLabel(f)}</div>${emailBtn(site + '/c/' + c.id, 'ENTER NOW →')}</div>`).join('');
        bulkJob(db, 'flash', `⚡ ${flashLabel(f)} – ${f.title} until ${ends}!`, wrapEmail(db, `⚡ ${f.title}`, `<p>Hi {{FIRST}},</p><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 16px"><tr><td align="center" style="background:#e0102a;border-radius:14px;padding:18px;color:#fff"><div style="font-size:34px;font-weight:900;letter-spacing:1px">${flashLabel(f)}</div><div style="font-size:15px;font-weight:700;margin-top:4px">${f.compIds?.length ? 'on the prizes below' : 'on EVERY competition'} · ends ${ends} tonight</div></td></tr></table>${cards}`, { pre: `${flashLabel(f)} until ${ends} – be quick!`, unsub: '{{UNSUB}}' }), list);
      }
      return d;
    }
    // ----- "only X left" to everyone who has entered before -----
    function urgentAlerts(db) {
      const s = db.settings; if (s.urgentAlerts === false) return false; const pct = Math.max(50, Math.min(99, int(s.urgentPct) || 90)); let d = false;
      for (const c of db.comps) { if (c.status !== 'live' || unl(c) || c.type !== 'paid' || c.auto || c.membersOnly || c.urgentAlert) continue;
        const st = stats(db, c), left = st.available; if (!c.totalTickets || st.taken / c.totalTickets * 100 < pct || left <= 0) continue;
        c.urgentAlert = iso(now()); d = true;
        const past = new Set(db.orders.filter(o => o.userId && o.status === 'confirmed' && o.source !== 'prize').map(o => o.userId));
        const ok2 = u => past.has(u.id) && !(u.safe?.excludedUntil && Date.parse(u.safe.excludedUntil) > now()) && !(c.eligibility === 'kent' && !(h.kent && h.kent.has(u.address?.town)));
        const who = db.users.filter(ok2), ids = new Set(who.map(u => u.id));
        pushTo(db, x => ids.has(x.userId), { title: `🔥 Only ${left} left!`, body: `${c.title} is ${Math.floor(st.taken / c.totalTickets * 100)}% sold – last chance before it’s drawn!`, url: '/#comp-' + c.id });
        const site = (s.siteUrl || '').replace(/\/+$/, ''); if (!site) continue;
        const list = who.filter(u => u.marketing).map(u => { if (!u.unsubTok) u.unsubTok = hex(12); return { e: u.email, f: u.first, u: `${site}/#unsub-${u.id}-${u.unsubTok}` }; });
        bulkJob(db, 'urgent', `🔥 Only ${left} tickets left – ${c.title}`, wrapEmail(db, `Only ${left} tickets left! 🔥`, `<p>Hi {{FIRST}},</p><p><b>${esc(c.title)}</b> is almost sold out – once the last tickets go, it’s drawn live.</p>${compHero(db, c)}
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="background:#e0102a;border-radius:12px;padding:14px;color:#fff;font-size:20px;font-weight:900">🔥 ONLY ${left} LEFT · ${c.type === 'free' ? 'FREE' : gbp(c.price) + ' A TICKET'}</td></tr></table>${emailBtn(`${site}/c/${c.id}`, 'GET MY TICKETS →')}`, { pre: `${Math.floor(st.taken / c.totalTickets * 100)}% sold – last chance`, unsub: '{{UNSUB}}' }), list);
      }
      return d;
    }
    // ----- marketing audiences + scheduling -----
    const memberActive = (db, u) => !!(u && u.member && Date.parse(u.member.until) > now());
    function audienceOf(db, a = {}) {
      const t = now(), kentSet = h.kent || new Set(), cat = String(a.category || ''), act = String(a.activity || 'all');
      const lastBuy = new Map(), cats = new Map();
      for (const o of db.orders) if (o.userId && o.status === 'confirmed' && o.source !== 'free' && o.source !== 'prize') { const at = Date.parse(o.createdAt); if (at > (lastBuy.get(o.userId) || 0)) lastBuy.set(o.userId, at);
        if (cat) for (const i of o.items) { const c = db.comps.find(x => x.id === i.compId); if (c && c.category === cat) cats.set(o.userId, true); } }
      return db.users.filter(u => mkOk(u) && !u.blocked
        && (!cat || cats.has(u.id))
        && (a.area !== 'kent' || kentSet.has(u.address?.town))
        && (act === 'all' || (act === 'active30' && t - (lastBuy.get(u.id) || 0) < 30 * DAY) || (act === 'lapsed30' && lastBuy.has(u.id) && t - lastBuy.get(u.id) >= 30 * DAY) || (act === 'never' && !lastBuy.has(u.id)))
        && (!a.members || memberActive(db, u)));
    }
    function audienceLabel(a = {}) { return [a.category ? `bought ${a.category}` : '', a.area === 'kent' ? 'Kent' : '', { active30: 'bought in last 30 days', lapsed30: 'not bought in 30+ days', never: 'never bought' }[a.activity] || '', a.members ? 'club members' : ''].filter(Boolean).join(' · ') || 'everyone opted in'; }
    function runScheduledCampaigns(db) {
      let d = false; const site = (db.settings.siteUrl || '').replace(/\/+$/, '');
      for (const c of db.campaigns || []) if (c.status === 'scheduled' && Date.parse(c.sendAt) <= now()) {
        const list = audienceOf(db, c.audience).map(u => { if (!u.unsubTok) u.unsubTok = hex(12); return { e: u.email, f: u.first, u: `${site}/#unsub-${u.id}-${u.unsubTok}` }; });
        c.queue = list; c.total = list.length; c.status = list.length ? 'sending' : 'sent'; c.at = iso(now()); d = true;
      }
      return d;
    }
    // ----- importing customers from an old site -----
    const PC_TOWN = { ME1: 'Rochester', ME2: 'Strood', ME3: 'Hoo', ME4: 'Chatham', ME5: 'Chatham', ME6: 'Snodland', ME7: 'Gillingham', ME8: 'Rainham (Kent)', ME9: 'Sittingbourne', ME10: 'Sittingbourne', ME11: 'Queenborough', ME12: 'Sheerness', ME13: 'Faversham', ME14: 'Maidstone', ME15: 'Maidstone', ME16: 'Maidstone', ME17: 'Maidstone', ME18: 'Maidstone', ME19: 'West Malling', ME20: 'Aylesford', CT1: 'Canterbury', CT2: 'Canterbury', CT3: 'Canterbury', CT4: 'Canterbury', CT5: 'Whitstable', CT6: 'Herne Bay', CT7: 'Birchington', CT8: 'Westgate-on-Sea', CT9: 'Margate', CT10: 'Broadstairs', CT11: 'Ramsgate', CT12: 'Ramsgate', CT13: 'Sandwich', CT14: 'Deal', CT15: 'Dover', CT16: 'Dover', CT17: 'Dover', CT18: 'Folkestone', CT19: 'Folkestone', CT20: 'Folkestone', CT21: 'Hythe' };
    const TOWN_ALIAS = { 'minster': 'Minster-on-Sea', 'minster on sea': 'Minster-on-Sea', 'minster-on-sea': 'Minster-on-Sea', 'leysdown': 'Leysdown-on-Sea', 'leysdown on sea': 'Leysdown-on-Sea', 'rainham': 'Rainham (Kent)', 'halfway': 'Halfway Houses', 'isle of sheppey': 'Sheerness', 'sheppey': 'Sheerness' };
    function importTown(town, pc) {
      const kent = h.kent || new Set(), all = h.towns || new Set(), byLow = new Map([...all].map(t => [t.toLowerCase(), t]));
      const clean = String(town || '').split(',')[0].replace(/\s+/g, ' ').trim().toLowerCase();
      const hit = TOWN_ALIAS[clean] || byLow.get(clean); if (hit && !/^(kent|swale|medway)$/i.test(hit)) return hit;
      const d = (String(pc || '').toUpperCase().replace(/\s+/g, '').match(/^([A-Z]{1,2}\d{1,2})\d[A-Z]{2}$/) || [])[1], g = d && PC_TOWN[d];
      return g && (all.has(g) || kent.has(g)) ? g : g || (hit || String(town || '').split(',')[0].trim());
    }
    const fmtPc = pc => { const c = String(pc || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return /^[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2}$/.test(c) ? c.slice(0, -3) + ' ' + c.slice(-3) : String(pc || '').trim().toUpperCase(); };
    const isKentRow = r => /kent/i.test(r.county || '') || /^(ME|CT)\d/i.test(String(r.postcode || '').replace(/\s+/g, '')) || (h.kent && h.kent.has(importTown(r.town, r.postcode)));
    async function claimEmail(db, req, u, tok) {
      const link = linkFor(req, db, 'claim-' + tok), src = u.imported?.from || 'our old site';
      queueEmail(db, u.email, `Welcome to Sheppey Elite Raffles, ${u.first} 👋`, 'claim', wrapEmail(db, 'Welcome to Sheppey Elite Raffles! 🎉', claimBody(db, u, src).replace('{{FIRST}}', esc(u.first)) + emailBtn(link, 'SET MY PASSWORD →') + `<p style="color:#8f9ac0;font-size:13px;text-align:center">This link works for 30 days. Don’t want an account with us? Just reply and we’ll delete your details.</p>`, { pre: `${src} is now Sheppey Elite Raffles – set your password to get started` }));
    }
    const IMPORT_INTRO = src => `You were a member of ${src} – we’ve rebranded to a more localised offering, built for the Isle of Sheppey and Kent. Welcome to Sheppey Elite Raffles!\n\nWe’ve moved your account across for you, so there’s nothing to fill in – just choose a password and you’re ready to go.`;
    // "How to enter" – a vertical step-by-step guide for emails
    function howToEnter(db) {
      const s = db.settings, pct = Math.max(0, Math.min(20, Number(s.bankDiscount) || 0)), card = !!s.cardPayments;
      const steps = [['🎟️', 'Pick a competition', 'Browse the live prizes and choose how many tickets you want.'], ['🛒', 'Check out', 'Your tickets are reserved straight away and your ticket numbers are shown.'],
        ['🏦', card ? 'Pay by card or bank transfer' : 'Pay by bank transfer', `${card ? '' : 'We’re bank transfer only at the moment while card payments are set up – '}${pct ? `paying by bank makes your tickets <b>${pct}% cheaper than the advertised price</b>` : 'paying by bank keeps your tickets cheaper than the advertised price'}. Just use your order reference.`],
        ['✅', 'Tickets confirmed', 'As soon as your payment lands we confirm your entries by email.'], ['🔴', 'Watch the live draw', 'Every prize is drawn live on Facebook – good luck!']];
      return `<div style="margin:18px 0 6px;font-size:12px;font-weight:900;letter-spacing:3px;color:#ffd84d;text-align:center">HOW TO ENTER</div>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 6px">${steps.map(([ic, t, d], i) => `<tr><td width="56" valign="top" align="center" style="padding:0"><div style="width:42px;height:42px;line-height:42px;border-radius:50%;background:${i === 2 ? '#ff9f1a' : '#1f5bff'};color:#fff;font-size:20px;text-align:center;border:2px solid ${i === 2 ? '#ffd84d' : '#7fa2ff'}">${ic}</div>${i < steps.length - 1 ? '<div style="width:3px;height:34px;margin:0 auto;background:linear-gradient(#1f5bff,#e0102a);background-color:#2a3a7a"></div>' : ''}</td>
          <td valign="top" style="padding:4px 0 14px 10px"><div style="font-size:15px;font-weight:800;color:#fff">${i + 1}. ${t}</div><div style="font-size:13px;color:#b9c3e6;line-height:1.5">${d}</div></td></tr>`).join('')}</table>`;
    }
    function claimBody(db, u, src, intro) {
      const txt = String(intro || db.settings.importIntro || IMPORT_INTRO(src)).replace(/\[old site\]/gi, src);
      return `<p>Hi {{FIRST}},</p>${txt.split(/\n{2,}/).map(x => `<p>${esc(x).replace(/\n/g, '<br>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(new RegExp(esc(src).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), '<b>$&</b>')}</p>`).join('')}${(u ? u.credit : 0) >= 100 ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 14px"><tr><td align="center" style="background:#16a34a;border-radius:12px;padding:14px;color:#fff;font-size:18px;font-weight:900">💷 Your ${gbp(u.credit)} balance has come with you</td></tr></table>` : ''}
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 6px;background:#0f1a44;border:1px solid #2a3a7a;border-radius:14px"><tr><td style="padding:14px 18px;color:#dfe5f7;font-size:14px;line-height:1.8">🏝️ Local prizes for Sheppey &amp; Kent<br>🔴 Every draw streamed live on Facebook<br>🎮 Live games, instant wins &amp; a growing jackpot<br>💙 A donation from every competition goes to local charities<br>🔒 Your details are safe and never shared</td></tr></table>` + howToEnter(db);
    }
    function notifyAdmin(db, kind, o, u) {
      const s = db.settings, to = String(s.notifyEmail || '').trim(); if (!to) return;
      const on = { new: s.notifyNew !== false, paid: s.notifyPaid !== false, free: !!s.notifyFree, manual: !!s.notifyManual }[kind]; if (!on) return;
      const due = o.due ?? o.total, name = u ? fullName(u) : (entrantOf(db, o).name || 'Postal entry'), phone = u ? u.phone : o.postal?.phone, town = u ? u.address?.town : o.postal?.town;
      const head = { new: `🛒 New order ${o.ref} – ${gbp(due)} awaiting payment`, paid: `✅ Paid: ${o.ref} – ${gbp(o.total)}${o.card && o.card.verified ? ' (card / Apple Pay)' : o.confirmedBy ? ' (' + o.confirmedBy + ')' : ''}`, free: `🎟️ Free entry ${o.ref}`, manual: `✔️ Confirmed ${o.ref} by ${o.confirmedBy}` }[kind];
      const wa = waNumber(phone), row = (k, v) => v ? `<tr><td style="color:#8f9ac0;padding:5px 0">${k}</td><td align="right" style="color:#fff;font-weight:700;padding:5px 0">${v}</td></tr>` : '';
      queueEmail(db, to, head, 'admin-' + kind, wrapEmail(db, head, `${statusBanner(o.status === 'confirmed' ? 'confirmed' : 'pending')}
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#060b1d;border:1px solid #26336a;border-radius:12px;padding:10px 14px;margin-bottom:14px">${row('Customer', esc(name))}${row('Email', u ? `<a style="color:#7fa2ff" href="mailto:${esc(u.email)}">${esc(u.email)}</a>` : '')}${row('Phone', phone ? `${esc(phone)}${wa ? ` · <a style="color:#25d366" href="https://wa.me/${wa}">WhatsApp</a>` : ''}` : '')}${row('Paid by', o.source === 'free' ? '' : (o.card && o.card.verified) || /^(DNA Payments|Cashflows)$/.test(String(o.confirmedBy || '')) ? '💳 Card / Apple Pay' : o.status === 'confirmed' ? (o.confirmedBy === 'credit' ? '🎟️ Account balance' : '🏦 Bank transfer') : o.cardIntent ? '💳 Card (not yet paid)' : '🏦 Bank transfer (awaiting)')}${row('Town', esc(town || ''))}${row(o.status === 'confirmed' ? 'Paid' : 'To pay', `<span style="color:${o.status === 'confirmed' ? '#22d36b' : '#ff9f1a'}">${gbp(o.status === 'confirmed' ? o.total : due)}</span>`)}${row('Reference', `<span style="font-family:'Courier New',monospace">${esc(o.ref)}</span>`)}${o.expiresAt && o.status === 'pending' ? row('Held until', new Date(o.expiresAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/London' })) : ''}${row('Method', o.cardOnly ? 'Card' : o.source === 'online' ? 'Bank transfer' : o.source)}</table>
        ${ticketsBlock(db, o.items, o.status === 'confirmed' ? 'confirmed' : 'pending')}`, { pre: `${name} · ${o.items.map(i => i.title + ' ×' + i.qty).join(', ')}` }),
        `${head}
${name} ${phone || ''} ${town || ''}
` + o.items.map(i => `${i.title} ×${i.qty}: #${i.tickets.join(', #')}`).join('\n'));
    }
    const mkOk = u => !!u.marketing && !(u.safe?.excludedUntil && Date.parse(u.safe.excludedUntil) > now());
    const waNumber = ph => { let d = String(ph || '').replace(/\D/g, ''); if (!d) return ''; if (d.startsWith('00')) d = d.slice(2); if (d.startsWith('0')) d = '44' + d.slice(1); return d.length >= 10 ? d : ''; };
    // ----- one-tap add-on straight after checkout -----
    function makeOffer(db, o, u) {
      const s = db.settings; if (s.offerOn === false || o.cardOnly || o.status !== 'pending') return null;
      const pct = Math.max(5, Math.min(80, int(s.offerPct) || 30)), qty = Math.max(1, Math.min(20, int(s.offerQty) || 3)), mins = Math.max(2, Math.min(60, int(s.offerMins) || 10));
      const it = o.items.find(i => { const c = db.comps.find(x => x.id === i.compId); if (i.golden || !c || c.status !== 'live' || c.type !== 'paid' || c.auto || c.membersOnly || hasIW(c)) return false; const st = stats(db, c); return (unl(c) || st.available >= qty) && (!c.maxPerPerson || userHeld(db, u.id, c.id) + qty <= c.maxPerPerson); });
      if (!it) return null; const c = db.comps.find(x => x.id === it.compId), price = Math.max(1, Math.round(c.price * qty * (100 - pct) / 100));
      o.offer = { compId: c.id, qty, price, was: c.price * qty, until: iso(now() + mins * 60e3) };
      return { ...o.offer, title: c.title, image: c.image, pct, orderId: o.id };
    }
    function emailPending(db, u, o, updated) {
      if (o.cardIntent) return; // paying by card – no bank-transfer email
      if (!o.cardOnly && !updated) notifyAdmin(db, 'new', o, u);
      queueEmail(db, u.email, updated === 'bank' ? `⚠️ New bank details for order ${o.ref}` : updated ? `Order ${o.ref} updated – new amount to pay` : `Order ${o.ref} – payment needed`, 'pending', wrapEmail(db, updated === 'bank' ? `Our bank details have changed` : updated ? `Order updated – ${o.ref}` : `Order received – ${o.ref}`, `
        ${statusBanner('pending')}<div style="margin:0 0 14px;padding:10px 14px;border-radius:12px;background:#0d2a1c;border:1px solid #25d366;color:#fff;font-weight:800;text-align:center;font-size:15px">🏦 Payment method: Bank Transfer</div><p>Thanks ${esc(u.first)}! Your tickets are reserved – they turn <b style="color:#22d36b">confirmed</b> as soon as we receive your payment.</p>
        <p><b>Please pay by bank transfer and make sure you use the correct reference</b>, or we can't match your payment:</p>
        ${bankHtml(db, o.ref, o.due ?? o.total)}${o.bankDisc ? `<p style="color:#22d36b">🏦 You've saved ${gbp(o.bankDisc)} by paying by bank transfer – we don't pay card fees on transfers, so we pass that back to you – and it means more prizes and more donated to local charitable causes. Please send the exact amount shown.</p>` : ''}${o.credit || o.cash ? `<p>${[o.credit ? `£${(o.credit / 100).toFixed(2)} credit` : '', o.cash ? `£${(o.cash / 100).toFixed(2)} cash balance` : ''].filter(Boolean).join(' and ')} was used – the amount above is what's left to pay.</p>` : ''}
        ${ticketsBlock(db, o.items, 'pending')}
        <p style="color:#8f9ac0;font-size:13px">Tickets are held until ${new Date(o.expiresAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}. You'll get another email once your entries are confirmed.</p>`, { pre: `Pay ${gbp(o.due ?? o.total)} with reference ${o.ref} to confirm your tickets` }),
        `Order ${o.ref}: pay ${gbp(o.due ?? o.total)} to ${db.settings.accountName} ${db.settings.sortCode} ${db.settings.accountNumber} using reference ${o.ref}.`);
    }
    function shareBlock(db, u, c) {
      const site = (db.settings.siteUrl || '').replace(/\/+$/, ''); if (!site) return ''; const code = ensureRef(db, u), link = `${site}/${c ? 'c/' + c.id : ''}?ref=${code}`;
      const msg = `${c ? `🏆 I've just entered *${c.title}* on ${db.settings.siteName}!\n🎟️ ${c.type === 'free' ? 'It’s FREE to enter' : 'Tickets only ' + gbp(c.price)} – drawn live on Facebook 🔴` : `👋 Have you tried ${db.settings.siteName}?`}\n\n👉 Join with my link: ${link}`;
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0 0;background:#0d2a1c;border:1px solid #25d366;border-radius:14px"><tr><td align="center" style="padding:16px"><div style="font-size:17px;font-weight:800;color:#fff">💬 Tell your mates!</div><div style="color:#b8e8c9;font-size:13px;margin:4px 0 0">Share on WhatsApp – your invite code is built into the link${db.settings.refReward ? ` and you earn ${gbp(db.settings.refReward)} when a friend joins and plays` : ''}.</div>${emailBtn('https://wa.me/?text=' + encodeURIComponent(msg), 'SHARE ON WHATSAPP', '#25d366')}</td></tr></table>`;
    }
    // how an order was paid – shown in emails so card / Apple Pay and bank transfer are clearly different
    function payMethodBanner(o) {
      if (o.source === 'free') return '';
      const box = (bg, bd, txt) => `<div style="margin:0 0 14px;padding:10px 14px;border-radius:12px;background:${bg};border:1px solid ${bd};color:#fff;font-weight:800;text-align:center;font-size:15px">${txt}</div>`;
      const by = String(o.confirmedBy || '');
      if (o.card && o.card.verified || /^(DNA Payments|Cashflows)$/.test(by)) return box('#102a52', '#4f8cff', '💳 Paid by Card / Apple Pay');
      if (by === 'credit' || ((o.due ?? o.total) === 0 && (o.credit || o.cash))) return box('#2a1f52', '#9b7bff', '🎟️ Paid from your account balance');
      return box('#0d2a1c', '#25d366', '🏦 Paid by Bank Transfer');
    }
    function emailConfirmed(db, u, o) {
      notifyAdmin(db, o.source === 'free' ? 'free' : /@/.test(o.confirmedBy || '') ? 'manual' : 'paid', o, u);
      queueEmail(db, u.email, o.source === 'free' ? 'Your free entries are confirmed' : `Entries confirmed – ${o.ref}`, 'confirmed', wrapEmail(db, o.source === 'free' ? 'Free entries confirmed ✅' : 'Entries confirmed ✅', `
        ${statusBanner('confirmed')}${payMethodBanner(o)}<p>Good luck ${esc(u.first)}! ${o.source === 'free' ? 'Your free entries have been added.' : `We've received your payment for order <b>${o.ref}</b>.`} Your entries are now <b style="color:#22d36b">confirmed</b>:</p>
        ${ticketsBlock(db, o.items, 'confirmed')}
        <p style="text-align:center">Draws happen live as soon as each competition sells out – watch on our Facebook group.</p>${shareBlock(db, u, o.items[0] && db.comps.find(x => x.id === o.items[0].compId))}`, { pre: 'Your entries are confirmed – good luck!' }),
        `Entries confirmed for ${o.ref}` + (o.source === 'free' ? '' : (o.card && o.card.verified ? ' (paid by card / Apple Pay)' : ' (paid by bank transfer)')) + ': ' + o.items.map(i => `${i.title} #${i.tickets.join(', #')}`).join('; '));
    }
    function emailWinner(db, email, first, c, w) {
      queueEmail(db, email, `You've won ${w.prize}! 🎉`, 'winner', wrapEmail(db, `Congratulations ${first}! 🏆`, `
        <p>Your ticket <b>#${w.ticket}</b> has been drawn in <b>${esc(c.title)}</b>.</p><p style="font-size:22px;color:#fff"><b>${esc(w.prize)}</b></p><p>${w.ticketsGiven ? `We've entered you into <b>${esc(w.ticketsGiven.title)}</b> with <b>${w.ticketsGiven.qty} free ticket${w.ticketsGiven.qty > 1 ? 's' : ''}</b> – you'll find them in My tickets. Good luck!` : w.credited && w.paidTo === 'credit' ? `We've added <b>${gbp(w.amount)}</b> to your credit balance – use it on any competition.` : w.credited ? `We've added <b>${gbp(w.amount)}</b> to your cash balance – you can withdraw it from your account.` : "We'll be in touch to arrange your prize."}</p>`),
        `You won ${w.prize} in ${c.title} with ticket #${w.ticket}!`);
    }

    // ---------- auth ----------
    async function startUserSession(db, u) {
      const token = hex(32);
      db.sessions.push({ hash: await h.sha(token), userId: u.id, exp: now() + 30 * DAY });
      u.lastLogin = iso(now());
      return token;
    }
    async function currentUser(db, token) {
      if (!token || typeof token !== 'string' || token.length > 200) return null;
      const hs = await h.sha(token);
      const s = db.sessions.find(x => x.hash === hs && x.exp > now());
      const u = s ? db.users.find(x => x.id === s.userId) || null : null;
      return u && u.blocked ? null : u; // a blocked customer is treated as logged out everywhere
    }
    async function currentAdmin(db, token) {
      if (!token || typeof token !== 'string' || token.length > 200) return null;
      const hs = await h.sha(token);
      const s = db.adminSessions.find(x => x.hash === hs && x.exp > now() && x.idle > now());
      if (!s) return null;
      s.idle = now() + 2 * HOUR;
      const a = db.admins.find(x => x.id === s.adminId && !x.disabled);
      return a ? { admin: a, session: s } : null;
    }
    function audit(db, admin, action, detail, ip) {
      db.audit.unshift({ at: iso(now()), adminId: admin?.id || null, who: admin?.email || '—', action, detail: str(detail, 300), ip: ip || '' });
      if (db.audit.length > 3000) db.audit.length = 3000;
    }
    function cleanAddress(a = {}) {
      return { line1: str(a.line1, 120), line2: str(a.line2, 120), town: str(a.town, 80), postcode: str(a.postcode, 10).toUpperCase().replace(/\s+/g, ' ') };
    }
    function validTown(t) { return h.towns.has(t); }

    // ---------- comps ----------
    function compFromBody(db, b, existing) {
      const type = b.type === 'free' ? 'free' : 'paid';
      const quick = String(b.quickAdd ?? '1,5,10,25,50').split(/[\s,]+/).map(int).filter(n => n >= 1 && n <= 1000000);
      const prizes = String(b.prizes ?? '').split('\n').map(x => str(x, 80)).filter(Boolean).slice(0, 50);
      let endsAt = null;
      if (b.endsAt) { const t = Date.parse(b.endsAt); if (!Number.isFinite(t)) return { error: 'End date is not valid.' }; endsAt = iso(t); }
      let goLiveAt = null; if (b.status === 'scheduled') { const t = Date.parse(b.goLiveAt || ''); if (!Number.isFinite(t) || t <= now()) return { error: 'Choose a launch time in the future.' }; goLiveAt = iso(t); if (endsAt && Date.parse(endsAt) <= t) return { error: 'The end date must be after the launch time.' }; }
      const f = { goLiveAt, launchPush: !!b.launchPush,
        title: str(b.title, 120), description: text(b.description, 5000), image: str(b.image, 3_000_000),
        category: str(b.category, 40) || 'Cash', type, price: type === 'free' ? 0 : int(b.price), cashAlt: str(b.cashAlt, 80),
        totalTickets: int(b.totalTickets), maxPerPerson: Math.max(0, int(b.maxPerPerson) || 0),
        quickAdd: [...new Set(quick)].sort((a, c) => a - c).slice(0, 6), endsAt, featured: !!b.featured, prizes,
        bundles: (Array.isArray(b.bundles) ? b.bundles : []).slice(0, 4).map(x => ({ buy: Math.max(1, Math.min(1000, int(x.buy) || 0)), free: Math.max(0, Math.min(1000, int(x.free) || 0)) })).filter(x => x.buy >= 1 && x.free >= 1).sort((a, z) => a.buy - z.buy),
        charityName: str(b.charityName, 80), charityAmount: Math.max(0, int(b.charityAmount) || 0), ticketMode: b.ticketMode === 'pick' ? 'pick' : 'random', eligibility: b.eligibility === 'kent' ? 'kent' : 'all',
        autoDraw: !!b.autoDraw, autoDrawMin: Math.max(0, Math.min(1440, b.autoDrawMin === undefined || b.autoDrawMin === '' ? 15 : int(b.autoDrawMin))), autoDrawStyles: (Array.isArray(b.autoDrawStyles) ? b.autoDrawStyles : []).filter(x => AUTO_STYLES.includes(x)).slice(0, 3).length ? [...new Set(b.autoDrawStyles.filter(x => AUTO_STYLES.includes(x)))].slice(0, 3) : ['plinko'],
        appOnly: !!b.appOnly, membersOnly: !!b.membersOnly, hideTotal: !!b.hideTotal, hideLeft: !!b.hideLeft, refundCount: b.type === 'free' ? 0 : Math.max(0, Math.min(500, int(b.refundCount) || 0)), refundPay: b.refundPay === 'cash' ? 'cash' : 'credit', gameMode: ['duck', 'race', 'banker', 'hilo'].includes(b.gameMode) ? b.gameMode : 'standard',
        drawMethod: DRAW_METHODS.includes(b.drawMethod) ? b.drawMethod : (type === 'free' ? 'wheel' : 'number'),
        hiloPlayers: Math.min(10, Math.max(1, int(b.hiloPlayers) || 1)), hiloMax: Math.max(0, int(b.hiloMax) || 0),
        iwGame: IW_GAMES.includes(b.iwGame) ? b.iwGame : 'none', iwClaw: ['mix', 'bears', 'boxes', 'capsules'].includes(b.iwClaw) ? b.iwClaw : 'mix', iwTheme: ['auto', 'standard', 'christmas', 'halloween', 'birthday'].includes(b.iwTheme) ? b.iwTheme : 'auto',
        prizePay: ['cash', 'credit', 'none', 'tickets'].includes(b.prizePay) ? b.prizePay : (b.cashPrize ? 'cash' : 'none'), cashPrize: false,
        prizeTicketsComp: str(b.prizeTicketsComp, 20), prizeTicketsQty: Math.min(1000, Math.max(0, int(b.prizeTicketsQty) || 0)), prizeWorth: Math.max(0, int(b.prizeWorth) || 0), prizeCost: Math.max(0, int(b.prizeCost) || 0), otherCost: Math.max(0, int(b.otherCost) || 0),
        bankerPlayers: Math.min(10, Math.max(1, int(b.bankerPlayers) || 1)), bankerMax: Math.max(0, int(b.bankerMax) || 0),
        races: Math.min(20, Math.max(1, int(b.races) || 1)), raceLaps: Math.min(5, Math.max(1, int(b.raceLaps) || 1)),
        golden: b.goldenOn && type === 'paid' ? { on: true, price: Math.max(0, int(b.goldenPrice) || 0), prize: str(b.goldenPrize, 80) } : null
      };
      if (!f.title) return { error: 'Give the competition a name.' };
      if (f.charityAmount && !f.charityName) return { error: 'Add the charity name for the donation.' };
      if ((f.gameMode === 'banker' || f.gameMode === 'hilo') && (f.prizePay === 'none' || f.prizePay === 'tickets')) f.prizePay = 'cash'; // game winnings are always paid automatically, in money
      if (f.prizePay === 'tickets') {
        const tc = db.comps.find(x => x.id === f.prizeTicketsComp);
        if (!tc || tc.type !== 'paid' || tc.auto || !['live', 'scheduled'].includes(tc.status) || (existing && tc.id === existing.id)) return { error: 'Choose which live competition the winner gets free tickets in.' };
        if (!(f.prizeTicketsQty >= 1)) return { error: 'Enter how many free tickets the winner gets (1–1,000).' };
      } else { f.prizeTicketsComp = ''; f.prizeTicketsQty = 0; }
      f.cashPrize = f.prizePay === 'cash' || f.prizePay === 'credit';
      if (f.gameMode === 'banker') {
        if (!(f.bankerMax >= 100)) return { error: 'Elite Banker needs a top prize of at least £1.' };
        f.prizes = Array.from({ length: f.bankerPlayers }, (_, i) => `Elite Banker – player ${i + 1}`);
      }
      if (f.gameMode === 'hilo') {
        if (!(f.hiloMax >= 100)) return { error: 'Set the top prize for Higher or Lower (at least £1).' };
        f.prizes = Array.from({ length: f.hiloPlayers }, (_, i) => `Higher or Lower – player ${i + 1}`);
      }
      if (f.drawMethod === 'bingo' && f.prizes.length > 3) return { error: 'Bingo has up to three prizes – one line, two lines and full house (in that order, one per line).' };
      if (f.gameMode === 'duck' || f.gameMode === 'race') {
        const what = f.gameMode === 'duck' ? 'ducks' : 'cars';
        if (type === 'free' && b.unlimited) return { error: 'Races need a set number of tickets (up to 25 per race).' };
        if (f.prizes.length > 1 && f.prizes.length !== f.races) return { error: `You've set ${f.races} race${f.races > 1 ? 's' : ''} – add one prize per race (one line each), or just one line to use the same prize for every race.` };
        if (f.races > 1 && f.prizes.length <= 1) { const base = f.prizes[0] || f.title; f.prizes = Array.from({ length: f.races }, (_, i) => `Race ${i + 1} – ${base}`); }
        if (f.totalTickets > 25 * f.races) return { error: `Each race has up to 25 ${what}. With ${f.races} race${f.races > 1 ? 's' : ''} the most tickets you can have is ${25 * f.races} – or add more races.` };
        if (f.totalTickets < f.races) return { error: 'Each race needs at least one ticket.' };
      }
      if (f.image && !/^(\/uploads\/[a-f0-9]+\.(jpg|png|webp)|data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+|[a-z0-9_-]+\.(jpg|jpeg|png|webp|svg))$/i.test(f.image)) return { error: 'Image is not valid – upload it again.' };
      if (type === 'paid' && !(f.price >= 1)) return { error: 'Entry cost must be at least 1p.' };
      if (f.golden) { // ✨ golden tickets: a pricier ticket that wins a bigger main prize
        if (!(f.golden.price > f.price)) return { error: 'The golden ticket price must be more than the normal ticket price.' };
        if (!f.golden.prize) return { error: 'Add the golden prize – what the main prize becomes if a golden ticket wins (e.g. £50 Cash).' };
        if (f.ticketMode === 'pick') return { error: 'Golden tickets work with randomly allocated numbers – switch ticket numbers to random.' };
        if (f.gameMode === 'banker' || f.gameMode === 'hilo') return { error: 'Golden tickets aren’t available on Elite Banker or Higher or Lower.' };
      }
      if (type === 'free' && b.unlimited) {
        f.totalTickets = 0; f.ticketMode = 'random';
        if (!f.endsAt) return { error: 'Open-ended free draws need an end date – that\u2019s when they\u2019re drawn.' };
      } else if (!(f.totalTickets >= 1 && f.totalTickets <= 1000000)) return { error: 'Total tickets must be between 1 and 1,000,000.' };
      if (f.ticketMode === 'pick' && f.totalTickets > 100000) return { error: 'Pick-your-numbers works up to 100,000 tickets – use random numbers for bigger competitions.' };
      if (!f.quickAdd.length) f.quickAdd = [1, 5, 10, 25, 50].filter(n => !f.totalTickets || n <= f.totalTickets);
      if (existing) {
        const held = holdings(db, existing.id); const maxHeld = held.size ? maxKey(held) : 0;
        if (f.totalTickets && f.totalTickets < maxHeld) return { error: `Total tickets can't go below ${maxHeld} – that ticket number is already taken.` };
        if (existing.winners?.length && f.prizes.length < existing.winners.length) return { error: "You can't remove prizes that have already been drawn." };
      }
      return { f };
    }

    // ---------- site visits (anonymous: no cookies, no stored IPs) ----------
    // A visitor is a salted one-way hash of connection + browser + day, so the same person counts once a day and can't be traced.
    const dayFmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' });
    const hourFmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', hour12: false });
    const ukDay = t => dayFmt.format(new Date(t)), ukHour = t => (+hourFmt.format(new Date(t))) % 24;
    const recentVisit = new Map(); let hitSaved = 0;
    const fnv = str => { let a = 0x811c9dc5, b = 0x1b873593; for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); a = Math.imul(a ^ c, 16777619) >>> 0; b = Math.imul(b + c, 2246822519) >>> 0; b ^= b >>> 13; } return a.toString(36) + b.toString(36); };
    const BOT = /bot|crawl|spider|slurp|facebookexternalhit|preview|headless|lighthouse|monitor|uptime|curl|wget|python|node-fetch|go-http|java\//i;
    function statsHit(db, req, b) {
      const ua = String(req.ua || ''); if (!ua || BOT.test(ua)) return ok({ ok: true });
      if (throttle('hit:' + req.ip, 240, HOUR)) return ok({ ok: true });
      const st = db.stats = db.stats || { days: {}, seen: {}, salt: '' }; if (!st.salt) st.salt = Math.random().toString(36).slice(2) + Date.now().toString(36);
      const t = now(), day = ukDay(t), D = st.days[day] = st.days[day] || { v: 0, u: 0, s: 0, pg: {}, rf: {}, dv: { m: 0, t: 0, d: 0 }, hr: new Array(24).fill(0) };
      const vid = fnv(`${req.ip}|${ua}|${day}|${st.salt}`), seen = st.seen[day] = st.seen[day] || {};
      D.v++; D.hr[ukHour(t)]++;
      if (!seen[vid] && Object.keys(seen).length < 60000) { seen[vid] = 1; D.u++; const w = Number(b.w) || 0; D.dv[w && w < 600 ? 'm' : w && w < 1000 ? 't' : 'd']++; }
      let pg = String(b.p || 'home').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 50) || 'home'; if (!(pg in D.pg) && Object.keys(D.pg).length >= 150) pg = 'other'; D.pg[pg] = (D.pg[pg] || 0) + 1;
      if (b.n) { D.s++; const rf = String(b.r || '').toLowerCase().replace(/^www\./, ''); const k = /^[a-z0-9.-]{3,60}$/.test(rf) ? rf : 'direct'; D.rf[k] = (D.rf[k] || 0) + 1; }
      recentVisit.set(vid, t); if (recentVisit.size > 3000) for (const [k, v] of recentVisit) if (t - v > 3e5) recentVisit.delete(k);
      const keep = new Set([day, ukDay(t - DAY)]); for (const k of Object.keys(st.seen)) if (!keep.has(k)) delete st.seen[k];
      const old = Object.keys(st.days).sort(); while (old.length > 400) delete st.days[old.shift()];
      const due = t - hitSaved > 60000; if (due) hitSaved = t; return ok({ ok: true }, due ? { dirty: true } : undefined);
    }
    const onlineNow = () => { const t = now(); let n = 0; for (const v of recentVisit.values()) if (t - v < 3e5) n++; return n; };
    const payKind = o => { const by = String(o.confirmedBy || ''); if (o.source === 'free' || o.source === 'prize') return 'other'; if (o.source !== 'online') return 'postal';
      if (o.card?.verified || /^(DNA Payments|Cashflows)$/.test(by) || o.cardOnly || o.cardIntent || o.card?.reported) return 'card'; if (by === 'credit') return 'balance'; return 'bank'; };
    // real money in (not credit or balance): what was paid by card (Cashflows) or bank transfer for orders, plus paid top-ups
    const orderIn = o => { const k = payKind(o); return k === 'card' || k === 'bank' ? { k, v: Math.max(0, o.due ?? (o.total - (o.credit || 0) - (o.cash || 0))) } : null; };
    const topupIn = t => t.status === 'confirmed' ? { k: t.method === 'card' || /cashflows|dna/i.test(String(t.by || '')) ? 'card' : 'bank', v: t.amount || 0 } : null;
    function moneyIn(db, since) { const out = { all: 0, card: 0, bank: 0 }, add = x => { if (!x || !x.v) return; out.all += x.v; out[x.k] += x.v; };
      for (const o of db.orders) if (o.status === 'confirmed' && Date.parse(o.confirmedAt || o.createdAt) >= since) add(orderIn(o));
      for (const t of db.topups || []) if (Date.parse(t.closedAt || t.at) >= since) add(topupIn(t)); return out; }
    // ---------- admin helpers: big win alert, daily summary, insights ----------
    function bigWinAlert(db, c, w, P, o) { const s = db.settings, to = String(s.notifyEmail || '').trim(), min = s.bigWinMin ?? 10000; if (!to || !min) return;
      const v = (P.cash || 0) || (P.value || 0); if (v < min) return; const u = o.userId && db.users.find(x => x.id === o.userId), n = (o.items || []).reduce((a, i) => a + (i.qty || 0) + (i.bonus || 0), 0);
      queueEmail(db, to, `🚨 Big instant win: ${P.prize} – ${c.title}`, 'admin', wrapEmail(db, '🚨 Big instant win', `<p><b>${esc(w.won.name)}</b>${w.won.town ? ' from ' + esc(w.won.town) : ''} just won <b>${esc(P.prize)}</b> (${gbp(v)}) in <b>${esc(c.title)}</b> with ticket <b>#${w.ticket}</b>.</p><p>Order ${esc(o.ref)} · ${n} ticket${n === 1 ? '' : 's'} · paid ${gbp(o.due ?? o.total)}${o.card && o.card.verified ? ' by card' : ''}${u ? ` · customer since ${String(u.createdAt || '').slice(0, 10)}` : ''}</p><p>Check it in Admin → Instant winners before paying out.</p>`)); }
    function dailySummary(db) { const s = db.settings, to = String(s.notifyEmail || '').trim(); if (!to || s.dailySummary === false) return false;
      const t = now(), today = ukDay(t); if (ukHour(t) < 9 || db.dailySent === today) return false; db.dailySent = today;
      const y0 = t - DAY, inY = iso => { const x = Date.parse(iso); return x && ukDay(x) === ukDay(y0); }, conf = db.orders.filter(o => o.status === 'confirmed' && inY(o.confirmedAt || o.createdAt));
      const total = conf.reduce((a, o) => a + (o.total || 0), 0), card = conf.reduce((a, o) => a + (payKind(o) === 'card' ? Math.max(0, o.due ?? 0) : 0), 0) + (db.topups || []).filter(x => x.status === 'confirmed' && x.method === 'card' && inY(x.closedAt || x.at)).reduce((a, x) => a + (x.amount || 0), 0);
      const tix = conf.reduce((a, o) => a + o.items.reduce((b, i) => b + i.qty + (i.bonus || 0), 0), 0), signups = db.users.filter(u => inY(u.createdAt)).length;
      let iwN = 0, iwV = 0, toSend = 0, choosing = 0, pend = 0; for (const c of db.comps) for (const x of c.iwTickets || []) { if (!x.won) continue; const P = wonP(c, x); if (inY(x.won.at)) { iwN++; iwV += P.cash || P.value || 0; } if (x.won.pending) pend++; else if (x.won.choice === 'pending') choosing++; else if (!x.won.paidOut && (x.won.choice === 'prize' || (!P.cash && !P.choose) || (P.cash && !x.won.userId))) toSend++; }
      const wd = db.withdrawals.filter(w => w.status === 'pending'), row = (k, v) => `<tr><td style="padding:6px 10px;color:#9aa3c7">${k}</td><td style="padding:6px 10px;text-align:right"><b>${v}</b></td></tr>`;
      queueEmail(db, to, `📊 Yesterday: ${gbp(total)} · ${conf.length} orders · ${iwN} instant wins`, 'admin', wrapEmail(db, '📊 Your daily summary', `<p>Here’s how yesterday went (${ukDay(y0)}):</p><table style="width:100%;border-collapse:collapse">${row('Total revenue', gbp(total))}${row('💳 Cashflows (real £)', gbp(card))}${row('Orders', conf.length)}${row('Tickets', tix.toLocaleString('en-GB'))}${row('New sign-ups', signups)}${row('⚡ Instant wins', `${iwN} (${gbp(iwV)})`)}</table>
        <p style="margin-top:14px"><b>To do now</b></p><table style="width:100%;border-collapse:collapse">${row('🚚 Prizes to send', toSend)}${row('🟠 Winners still choosing', choosing)}${row('⏳ Not revealed yet', pend)}${row('💷 Withdrawals to pay', `${wd.length}${wd.length ? ' (' + gbp(wd.reduce((a, w) => a + w.amount, 0)) + ')' : ''}`)}</table>`)); return true; }
    // chance of seeing k or more wins when lam are expected (Poisson)
    function pAtLeast(k, lam) { if (k <= 0) return 1; let p = Math.exp(-lam), c = p; for (let i = 1; i < k; i++) { p *= lam / i; c += p; } return Math.max(0, 1 - c); }
    function insights(db) { const t = now(), m0 = new Date(t); m0.setUTCDate(1); m0.setUTCHours(0, 0, 0, 0); const monthStart = m0.getTime();
      const comps = db.comps.filter(c => (c.iwTickets || []).length && ['live', 'soldout', 'ended', 'drawing', 'drawn', 'scheduled'].includes(c.status)).map(c => {
        const L = c.iwTickets, won = L.filter(x => x.won), rate = L.length / (c.totalTickets || 1); const byU = new Map(); let sold = 0, taken = 0;
        for (const o of db.orders) { if (o.status !== 'confirmed') continue; for (const it of o.items) { if (it.compId !== c.id) continue; const n = it.tickets.length; sold += n; taken += it.amount || 0; const k = o.userId || 'p:' + o.ref; const e = byU.get(k) || { userId: o.userId || null, name: entrantOf(db, o).name, tickets: 0, wins: 0, value: 0 }; e.tickets += n; byU.set(k, e); } }
        let paid = 0, owed = 0, fund = 0; for (const x of L) { const P = wonP(c, x), v = P.cash || P.value || 0; fund += v; if (!x.won) continue; const k = x.won.userId || 'p:' + x.won.orderRef; const e = byU.get(k); if (e) { e.wins++; e.value += v; }
          if (x.won.choice === 'cash' && x.won.altCash) paid += x.won.altCash; else if (x.won.paidOut) paid += v; else if (P.cash && x.won.userId && !P.choose && !x.won.pending) paid += P.cash; else owed += x.won.choice === 'pending' && altOf(P) ? altOf(P) : v; }
        const expected = sold * rate, flagged = [...byU.values()].filter(e => e.wins >= 2).map(e => ({ ...e, expected: +(e.tickets * rate).toFixed(2), chance: pAtLeast(e.wins, e.tickets * rate) })).filter(e => e.chance < 0.01).sort((a, z) => a.chance - z.chance);
        return { id: c.id, title: c.title, status: c.status, totalTickets: c.totalTickets, sold, taken, pct: c.totalTickets ? sold / c.totalTickets * 100 : 0, iwTotal: L.length, won: won.length, expected: +expected.toFixed(2), chance: pAtLeast(won.length, expected), fund, paid, owed, left: fund - paid - owed, flagged }; });
      // vouchers / items by partner (e.g. "£25 Screwfix Voucher" → Screwfix)
      const partner = n => String(n).replace(/^£\s?[\d,.]+\s*/i, '').replace(/\b(voucher|gift card|bar tab|tab)\b/ig, '').replace(/\s{2,}/g, ' ').trim() || n, V = new Map();
      for (const c of db.comps) { if (!['live', 'soldout', 'ended', 'drawing', 'drawn', 'scheduled'].includes(c.status)) continue; for (const x of c.iwTickets || []) { const P = wonP(c, x); if (P.cash || P.choose) continue; const k = partner(P.prize); const e = V.get(k) || { partner: k, donated: 0, value: 0, won: 0, tookCash: 0, sent: 0, toSend: 0 }; e.donated++; e.value += P.value || 0;
        if (x.won) { e.won++; if (x.won.choice === 'cash') e.tookCash++; else if (x.won.paidOut) e.sent++; else if (!x.won.pending && x.won.choice !== 'pending') e.toSend++; } V.set(k, e); } }
      // top players this month
      const T = new Map(); for (const o of db.orders) { if (o.status !== 'confirmed' || !o.userId || Date.parse(o.confirmedAt || o.createdAt) < monthStart) continue; const e = T.get(o.userId) || { spent: 0, orders: 0, tickets: 0 }; e.spent += o.total || 0; e.orders++; e.tickets += o.items.reduce((a, i) => a + i.qty + (i.bonus || 0), 0); T.set(o.userId, e); }
      const top = [...T].sort((a, z) => z[1].spent - a[1].spent).slice(0, 20).map(([id, e]) => { const u = db.users.find(x => x.id === id) || {}; return { userId: id, name: fullName(u), town: u.address?.town || '', email: u.email, phone: u.phone || '', tags: u.flags?.tags || [], ...e }; });
      return { comps, vouchers: [...V.values()].sort((a, z) => z.donated - a.donated), top, month: new Date(monthStart).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) }; }
    function analytics(db, nDays) {
      nDays = Math.max(1, Math.min(365, int(nDays) || 30)); const t = now(), st = db.stats || { days: {} };
      const all = []; for (let i = nDays * 2 + 1; i >= 0; i--) { const k = ukDay(t - i * DAY); if (all[all.length - 1] !== k) all.push(k); }
      const keys = all.slice(-nDays), prevKeys = all.slice(-nDays * 2, -nDays), idx = new Map(), pidx = new Set(prevKeys);
      const mk = d => ({ d, views: 0, visitors: 0, revenue: 0, orders: 0, tickets: 0, signups: 0, cardIn: 0, moneyIn: 0 }); const rows = keys.map(mk); rows.forEach((r, i) => idx.set(r.d, i));
      const P = { views: 0, visitors: 0, revenue: 0, orders: 0, tickets: 0, signups: 0, cardIn: 0, moneyIn: 0 };
      const pages = {}, refs = {}, dev = { m: 0, t: 0, d: 0 }, hrRev = new Array(24).fill(0), hrViews = new Array(24).fill(0), compRev = new Map(), pay = {}, buyers = new Set(), firstOrder = new Map();
      let sessions = 0;
      for (const k of all) { const D = st.days[k]; if (!D) continue;
        if (idx.has(k)) { const r = rows[idx.get(k)]; r.views = D.v; r.visitors = D.u; sessions += D.s || 0; for (const [a, n] of Object.entries(D.pg)) pages[a] = (pages[a] || 0) + n; for (const [a, n] of Object.entries(D.rf)) refs[a] = (refs[a] || 0) + n; for (const a of ['m', 't', 'd']) dev[a] += D.dv[a] || 0; D.hr.forEach((n, h) => { hrViews[h] += n; }); }
        else if (pidx.has(k)) { P.views += D.v; P.visitors += D.u; } }
      const conf = db.orders.filter(o => o.status === 'confirmed'); const when = o => Date.parse(o.confirmedAt || o.createdAt);
      for (const o of conf) { const key = o.userId || (o.email || o.ref); if (!firstOrder.has(key) || when(o) < firstOrder.get(key)) firstOrder.set(key, when(o)); }
      for (const o of conf) { const k = ukDay(when(o)), q = o.items.reduce((a, i) => a + (i.qty || 0), 0);
        if (idx.has(k)) { const r = rows[idx.get(k)]; if (o.total > 0) { r.revenue += o.total; r.orders++; r.tickets += q; hrRev[ukHour(when(o))] += o.total; buyers.add(o.userId || o.email || o.ref); const pk = payKind(o); (pay[pk] = pay[pk] || { n: 0, rev: 0 }); pay[pk].n++; pay[pk].rev += o.total;
            for (const i of o.items) { const e = compRev.get(i.compId) || { rev: 0, tickets: 0 }; e.rev += i.amount || 0; e.tickets += i.qty || 0; compRev.set(i.compId, e); } } }
        else if (pidx.has(k) && o.total > 0) { P.revenue += o.total; P.orders++; P.tickets += q; } }
      for (const u of db.users) { const k = ukDay(Date.parse(u.createdAt)); if (idx.has(k)) rows[idx.get(k)].signups++; else if (pidx.has(k)) P.signups++; }
      const inAt = (ms, x) => { if (!x || !x.v) return; const k = ukDay(ms), r = idx.has(k) ? rows[idx.get(k)] : pidx.has(k) ? P : null; if (!r) return; r.moneyIn += x.v; if (x.k === 'card') r.cardIn += x.v; };
      for (const o of conf) inAt(when(o), orderIn(o)); for (const tp of db.topups || []) inAt(Date.parse(tp.closedAt || tp.at), topupIn(tp));
      const T = rows.reduce((a, r) => { for (const k of ['views', 'visitors', 'revenue', 'orders', 'tickets', 'signups', 'cardIn', 'moneyIn']) a[k] += r[k]; return a; }, { views: 0, visitors: 0, revenue: 0, orders: 0, tickets: 0, signups: 0, cardIn: 0, moneyIn: 0 });
      let newBuyers = 0; for (const b of buyers) if (idx.has(ukDay(firstOrder.get(b) || 0))) newBuyers++;
      const label = pg => { const m = /([a-f0-9]{16})/.exec(pg); const c = m && db.comps.find(x => x.id === m[1]); if (c) return c.title; const n = { home: 'Home', competitions: 'All competitions', results: 'Winners', how: 'How it works', free: 'Free entry', postal: 'Postal entry', account: 'My account', 'instant-wins': 'Instant wins', cart: 'Basket', checkout: 'Checkout', club: 'Elite Club', faq: 'FAQ', charity: 'Charity', contact: 'Contact', stream: 'Live stream', login: 'Log in', register: 'Sign up' }; return n[pg] || pg.replace(/-/g, ' ').replace(/^./, c => c.toUpperCase()); };
      const wdPaid = db.withdrawals.filter(w => w.status === 'paid' && idx.has(ukDay(Date.parse(w.paidAt || w.at)))).reduce((a, w) => a + w.amount, 0);
      return { days: rows, totals: T, prev: P, sessions, online: onlineNow(), since: Object.keys(st.days).sort()[0] || null,
        pages: Object.entries(pages).sort((a, z) => z[1] - a[1]).slice(0, 12).map(([p, n]) => ({ p, label: label(p), n })),
        refs: Object.entries(refs).sort((a, z) => z[1] - a[1]).slice(0, 8).map(([r, n]) => ({ r, n })), devices: dev,
        hours: { rev: hrRev, views: hrViews }, pay,
        comps: [...compRev].map(([id, e]) => { const c = db.comps.find(x => x.id === id); return { id, title: c ? c.title : 'Deleted competition', image: c ? c.image : '', rev: e.rev, tickets: e.tickets }; }).sort((a, z) => z.rev - a.rev).slice(0, 8),
        buyers: { total: buyers.size, fresh: newBuyers, repeat: buyers.size - newBuyers }, paidOut: wdPaid,
        users: db.users.length };
    }

    // ---------- analytics ----------
    function dashboard(db) {
      const t = now(), d0 = new Date(t); d0.setHours(0, 0, 0, 0); const today = d0.getTime();
      const conf = db.orders.filter(o => o.status === 'confirmed');
      const sum = l => l.reduce((a, o) => a + o.total, 0);
      const confirmedAt = o => Date.parse(o.confirmedAt || o.createdAt);
      const live = db.orders.filter(o => o.status !== 'cancelled' && o.status !== 'expired' && o.total > 0);
      const series = start => { const arr = new Array(24).fill(0); for (const o of live) { const c = Date.parse(o.createdAt); if (c >= start && c < start + DAY) arr[new Date(c).getHours()] += o.total; } let acc = 0; return arr.map(v => (acc += v)); };
      const nowHour = new Date(t).getHours();
      const todaySeries = series(today).map((v, i) => i <= nowHour ? v : null);
      const lastWeekSeries = series(today - 7 * DAY);
      const sameTimeLastWeek = lastWeekSeries[nowHour];
      const perComp = db.comps.map(c => {
        let rev = 0, tickets = 0;
        for (const o of conf) for (const i of o.items) if (i.compId === c.id) { rev += i.amount; tickets += i.qty; }
        const s = stats(db, c);
        return { id: c.id, title: c.title, image: c.image, status: c.status, type: c.type, revenue: rev, confirmedTickets: tickets, pct: s.pct, taken: s.taken, total: c.totalTickets, unlimited: unl(c) };
      });
      const top = perComp.filter(x => x.type === 'paid').sort((a, b) => b.revenue - a.revenue)[0] || null;
      const towns = new Map();
      for (const u of db.users) { const k = u.address.town || 'Unknown'; const e = towns.get(k) || { town: k, users: 0, revenue: 0, players: new Set() }; e.users++; towns.set(k, e); }
      for (const o of conf) { if (!o.userId) continue; const u = db.users.find(x => x.id === o.userId); if (!u) continue; const e = towns.get(u.address.town); if (e) { e.revenue += o.total; e.players.add(u.id); } }
      const userName = id => { const u = db.users.find(x => x.id === id); return u ? fullName(u) : null; };
      return {
        revenue: { total: sum(conf), today: sum(conf.filter(o => confirmedAt(o) >= today)), week: sum(conf.filter(o => confirmedAt(o) >= t - 7 * DAY)), month: sum(conf.filter(o => confirmedAt(o) >= t - 30 * DAY)) },
        moneyIn: { today: moneyIn(db, today), week: moneyIn(db, t - 7 * DAY), month: moneyIn(db, t - 30 * DAY), total: moneyIn(db, 0) },
        pending: { count: db.orders.filter(o => o.status === 'pending').length, value: sum(db.orders.filter(o => o.status === 'pending')) },
        // every instant win in the last 7 days (any state) so the dashboard can flag new ones since the admin last looked
        iwFeed: (() => { const since = now() - 7 * DAY, L = []; for (const c of db.comps) for (const x of c.iwTickets || []) if (x.won && Date.parse(x.won.at) >= since) L.push({ at: x.won.at, st: x.won.pending ? 'pending' : x.won.choice === 'pending' ? 'choosing' : 'done' }); return L.sort((a, z) => z.at.localeCompare(a.at)).slice(0, 500); })(),
        todo: { iwToPay: db.comps.reduce((a, c) => a + (c.iwTickets || []).filter(x => x.won && !x.won.pending && !x.won.paidOut && x.won.choice !== 'pending' && !(x.won.choice === 'cash' || x.won.choice === 'tickets') && (!wonP(c, x).cash || !x.won.userId || wonP(c, x).choose)).length, 0), withdrawals: db.withdrawals.filter(w => w.status === 'pending').length, withdrawValue: db.withdrawals.filter(w => w.status === 'pending').reduce((a, w) => a + w.amount, 0), ids: db.users.filter(u => u.idStatus === 'pending').length, cardReported: db.orders.filter(o => o.status === 'pending' && o.card?.reported).length },
        app: { installs: db.installs.length, push: db.pushSubs.length }, live: !!(db.live && db.live.on),
        visitors: (() => { const D = (db.stats && db.stats.days[ukDay(t)]) || { u: 0, v: 0 }, Y = (db.stats && db.stats.days[ukDay(t - DAY)]) || { u: 0 }; return { today: D.u, views: D.v, yesterday: Y.u, online: onlineNow() }; })(),
        salesToday: todaySeries[nowHour] || 0, salesSameTimeLastWeek: sameTimeLastWeek,
        ordersToday: db.orders.filter(o => Date.parse(o.createdAt) >= today && o.total > 0).length,
        users: { total: db.users.length, today: db.users.filter(u => Date.parse(u.createdAt) >= today).length, week: db.users.filter(u => Date.parse(u.createdAt) >= t - 7 * DAY).length,
          latest: [...db.users].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6).map(u => ({ id: u.id, name: fullName(u), town: u.address.town, at: u.createdAt })) },
        chart: { today: todaySeries, lastWeek: lastWeekSeries, hour: nowHour },
        topSeller: top,
        comps: perComp.filter(c => ['live', 'soldout', 'ended', 'drawing'].includes(c.status)).sort((a, b) => b.pct - a.pct),
        towns: [...towns.values()].map(e => ({ town: e.town, users: e.users, players: e.players.size, revenue: e.revenue })).sort((a, b) => b.users - a.users).slice(0, 12),
        recentOrders: [...db.orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 10)
          .map(o => ({ id: o.id, ref: o.ref, name: o.userId ? userName(o.userId) : entrantOf(db, o).name, userId: o.userId, total: o.total, status: o.status, source: o.source, at: o.createdAt }))
      };
    }

    // ---- Cashflows: result is always confirmed by a signed lookup with Cashflows itself, never from what the browser or webhook says
    const CF_FAIL = /^(failed|cancel|declin|reject|expire|error|refus)/i;
    async function cfApply0(db, o) {
      const jobs = o ? (o.cfJobs && o.cfJobs.length ? o.cfJobs : o.cf ? [o.cf] : []) : [];
      if (!jobs.length) return { state: 'unknown' };
      if (o.status === 'confirmed' && o.card && o.card.verified) return { state: 'paid' };
      const cfg = await cfConfig(db); if (!cfg) return { state: 'unknown' };
      // every payment attempt is checked – a customer who retried may have paid on an earlier attempt
      let paid = null, paidN = 0, anyPending = false, anyFail = false, unknown = false, last = null;
      for (const j of jobs) {
        let r; try { r = await h.cfRetrieve(cfg, j.jobRef, j.payRef); } catch (e) { console.warn('Cashflows lookup failed:', e.message); unknown = true; continue; }
        j.status = r.status; j.checkedAt = iso(now()); last = r;
        if (/^paid$/i.test(r.status)) { paidN++; if (!paid) paid = r; } else if (CF_FAIL.test(r.status)) anyFail = true; else anyPending = true;
      }
      const r = paid || last; if (!r) return { state: 'unknown' };
      const mark = extra => { o.card = { ...(o.card || {}), at: iso(now()), provider: 'cashflows', status: r.status, ...extra }; };
      if (paid) {
        const due = (o.due ?? o.total) / 100; mark({ reported: true });
        if (Math.abs(Number(r.amount) - due) > 0.001) { o.card.problem = `Cashflows says paid but the amount (${r.amount}) doesn\u2019t match the order (${due.toFixed(2)})`; return { state: 'problem' }; }
        if (o.status === 'cancelled' && /^card-/.test(o.cancelReason || '')) o.status = 'expired';
        // confirmed meanwhile (another check got there first, or staff confirmed it by hand) – the card payment is simply that order's payment
        if (o.status === 'confirmed') { o.card.reported = true; o.card.verified = true; if (!o.confirmedBy || o.confirmedBy === 'Cashflows') o.confirmedBy = 'Cashflows'; if (paidN > 1) o.card.problem = `Paid ${paidN} times through Cashflows – refund the extra payment(s) in the Cashflows portal`; return { state: 'paid' }; }
        if (!['pending', 'expired'].includes(o.status)) { o.card.problem = `Payment arrived but the order is ${o.status} – check in Cashflows and refund or reopen`; return { state: 'problem' }; }
        if (o.status === 'expired') { const e = reallocate(db, o); if (e) { o.card.problem = e; return { state: 'problem' }; } }
        clearStrike(db, o); o.status = 'confirmed'; o.confirmedAt = iso(now()); o.confirmedBy = 'Cashflows'; const cu = db.users.find(x => x.id === o.userId); if (cu) emailConfirmed(db, cu, o); settleInstant(db); jackpotSweep(db);
        o.card.reported = true; o.card.verified = true; if (paidN > 1) o.card.problem = `Paid ${paidN} times through Cashflows – refund the extra payment(s) in the Cashflows portal`; return { state: 'paid' };
      }
      if (anyFail && !anyPending && !unknown) { mark({ reported: false }); if (o.status === 'pending' && o.cardOnly) failOrder(db, o, 'card-declined'); return { state: 'failed' }; }
      return { state: 'pending' };
    }
    // ---- top-ups paid by card: credit exactly once, only after a signed lookup / verified callback
    function tuCredit(db, t, by) {
      if (t.status !== 'pending') return false; const u = db.users.find(x => x.id === t.userId); if (!u) return false;
      addCredit(u, t.amount, 'topup', `Top-up ${t.ref}`); if (t.bonus) addCredit(u, t.bonus, 'bonus', `Top-up bonus (${t.ref})`);
      t.status = 'confirmed'; t.closedAt = iso(now()); t.by = by;
      pushTo(db, x => x.userId === u.id, { title: '💷 Funds added!', body: `${gbp(t.amount + t.bonus)} credit is in your account${t.bonus ? ` (includes ${gbp(t.bonus)} bonus)` : ''}. Go play!`, url: '/#competitions' });
      return true;
    }
    async function cfApplyTopup0(db, t) {
      const jobs = t.cfJobs && t.cfJobs.length ? t.cfJobs : t.cf ? [t.cf] : []; if (!jobs.length) return { state: 'unknown' };
      if (t.status === 'confirmed') return { state: 'paid' };
      const cfg = await cfConfig(db); if (!cfg) return { state: 'unknown' };
      let paid = null, anyPending = false, anyFail = false, unknown = false;
      for (const j of jobs) { let r; try { r = await h.cfRetrieve(cfg, j.jobRef, j.payRef); } catch (e) { unknown = true; continue; } j.status = r.status; j.checkedAt = iso(now()); if (/^paid$/i.test(r.status)) { if (!paid) paid = r; } else if (CF_FAIL.test(r.status)) anyFail = true; else anyPending = true; }
      if (paid) { if (Math.abs(Number(paid.amount) - t.amount / 100) > 0.001) { t.problem = `Cashflows says paid but the amount (${paid.amount}) doesn\u2019t match the top-up`; return { state: 'problem' }; } tuCredit(db, t, 'Cashflows'); return { state: 'paid' }; }
      if (anyFail && !anyPending && !unknown) { if (t.status === 'pending') { t.status = 'cancelled'; t.closedAt = iso(now()); } return { state: 'failed' }; }
      return { state: 'pending' };
    }
    // One Cashflows check per order at a time: the webhook, the customer's "paid" page, staff and the background sweep
    // can all ask at once – they share the same answer instead of racing each other (which used to flag paid orders as problems)
    const CF_RUN = new Map();
    function cfOnce(key, fn) { if (CF_RUN.has(key)) return CF_RUN.get(key); const pr = Promise.resolve().then(fn).finally(() => CF_RUN.delete(key)); CF_RUN.set(key, pr); return pr; }
    const cfApply = (db, o) => cfOnce('o:' + o.id, () => o.status === 'confirmed' && o.card && o.card.verified ? { state: 'paid' } : cfApply0(db, o));
    const cfApplyTopup = (db, t) => cfOnce('t:' + t.id, () => t.status === 'confirmed' ? { state: 'paid' } : cfApplyTopup0(db, t));
    const cfJobsOf = x => x.cfJobs && x.cfJobs.length ? x.cfJobs : x.cf ? [x.cf] : [];
    const CF_GRACE = 5 * 60 * 1000; // card orders with a Cashflows attempt get this long past their hold before being released
    // Background check (every ~30s from the server): confirms card payments even if the webhook was early or missed and the
    // customer closed the page – so nobody has to confirm card orders by hand. Also catches late payments on released orders.
    let cfSweeping = false;
    async function cardSweep(db) {
      if (cfSweeping || !h.cfRetrieve) return false; cfSweeping = true; let dirty = false;
      try {
        const live = !!(await cfConfig(db)), t = now(), lastCheck = x => Math.max(0, ...cfJobsOf(x).map(j => Date.parse(j.checkedAt || j.at) || 0));
        const due = [];
        if (live) for (const o of db.orders) {
          if (!cfJobsOf(o).length) continue;
          const age = t - (Date.parse(o.cf && o.cf.at) || Date.parse(o.createdAt) || 0), since = t - lastCheck(o);
          if (o.status === 'pending' && age > 20e3 && since > 25e3) due.push(o);
          else if (o.status === 'cancelled' && /^card-(timeout|abandoned)$/.test(o.cancelReason || '') && !cfJobsOf(o).every(j => CF_FAIL.test(j.status || '')) && t - (Date.parse(o.cancelledAt) || 0) < 6 * HOUR && since > 120e3) due.push(o);
        }
        for (const o of due.slice(0, 25)) { const before = o.status; try { const r = await cfApply(db, o); dirty = true; if (r.state === 'paid' && before !== 'pending') console.log('Card sweep: late payment confirmed for', o.ref); } catch (e) { console.warn('Card sweep:', o.ref, e.message); } }
        if (live) for (const tu of db.topups || []) {
          if (tu.status !== 'pending' || !cfJobsOf(tu).length) continue;
          const age = t - (Date.parse(tu.at) || 0); if (age < 20e3 || age > 6 * HOUR || t - lastCheck(tu) < 25e3) continue;
          try { await cfApplyTopup(db, tu); dirty = true; } catch (e) { console.warn('Card sweep top-up:', tu.ref, e.message); }
        }
        // card orders past their hold (plus grace) that Cashflows still hasn't paid: release the tickets
        for (const o of db.orders) if (o.status === 'pending' && cfJobsOf(o).length && (o.cardOnly || o.cardIntent) && Date.parse(o.expiresAt) + CF_GRACE < now()) { failOrder(db, o, 'card-timeout'); dirty = true; }
      } finally { cfSweeping = false; }
      return dirty;
    }


    // =================== ROUTER ===================
    // One-at-a-time locks for anything that pauses mid-request (password hashing, the bank, public randomness for draws).
    // Buying tickets never pauses between "is it free?" and "it's yours", so two buyers can't get the same ticket;
    // these locks close the remaining gaps (double-tapped draws, two sign-ups with one email, repeated payment messages).
    const LOCKS = new Map();
    async function locked(key, fn) {
      const prev = LOCKS.get(key) || Promise.resolve(); let release; const mine = new Promise(r => { release = r; }); const tail = prev.then(() => mine); LOCKS.set(key, tail);
      await prev; try { return await fn(); } finally { release(); if (LOCKS.get(key) === tail) LOCKS.delete(key); }
    }
    const lockKey = req => { const { method: M, path: p } = req; if (M === 'GET') return null;
      let m; if ((m = p.match(/^\/api\/admin\/comps\/([a-f0-9]+)\//))) return 'comp:' + m[1];
      if (p.startsWith('/api/admin/')) return 'admin';
      if (p === '/api/auth/register' || p === '/api/auth/reset' || p === '/api/auth/claim') return 'accounts';
      if (p.startsWith('/api/pay/')) return req.userToken ? 'u:' + String(req.userToken).slice(0, 64) : 'pay:' + String((req.body || {}).paymentJobReference || (req.body || {}).invoiceId || '').slice(0, 40);
      return req.userToken ? 'u:' + String(req.userToken).slice(0, 64) : null; };
    async function handle(db, req) {
      const key = lockKey(req); if (key) return locked(key, () => handle1(db, req));
      return handle1(db, req);
    }
    async function handle1(db, req) {
      let dirty = housekeeping(db); if (settleWins(db)) dirty = true;
      const r = await route(db, req);
      r.dirty = dirty || !!r.dirty;
      return r;
    }

    async function route(db, req) {
      const { method: M, path: p } = req;
      const b = req.body || {};
      const s = db.settings;
      let m;
      if (p === '/api/hit' && M === 'POST') return statsHit(db, req, b);
      // closed (launch countdown / maintenance): customers can only see the holding page, register, log in and ask to be told when we open
      if (s.holdOn && /^\/api\//.test(p) && !/^\/api\/admin\b/.test(p) && !holdAllowed(M, p) && !holdPass(db, req.previewToken))
        return err(503, s.holdMode === 'launch' ? 'We’re not open yet – register now and we’ll tell you the moment we launch.' : 'We’re closed for a short while – we’ll let you know the moment we’re back.', { hold: true });

      // ---------------- public ----------------
      if (p === '/api/site' && M === 'GET') {
        const jpd = await jpCommit(db);
        return ok({ siteName: s.siteName, tagline: s.tagline, contactEmail: s.contactEmail, club: s.clubOn ? { name: s.clubName || 'Elite Club', price: s.clubPrice || 0, perks: s.clubPerks || '' } : null, flash: (() => { const t = now(), L = (db.flash || []).filter(f => !f.cancelled && Date.parse(f.endAt) > t && Date.parse(f.startAt) - t < DAY).sort((a, z) => a.startAt.localeCompare(z.startAt)); return L.slice(0, 3).map(flashPublic); })(), postalOn: s.postalOn !== false, postalAddress: s.postalOn !== false ? s.postalAddress : '', terms: s.postalOn !== false ? s.terms : String(s.terms || '').replace(/\s*A free postal entry route is available for every competition\.?/i, ''),
          topup: s.topupOn ? { packs: s.topupPacks, min: s.topupMin, max: s.topupMax } : null,
          dailyGame: s.dgOn ? { game: dgGameOf(s, now()) } : null, facebookUrl: s.facebookUrl, facebookGroupName: s.facebookGroupName, metaPixelId: s.metaPixelId || '', dcmsCode: !!s.dcmsCode, gameSeason: s.gameSeason || 'standard', gameThemes: themesOf(s), quickAddTarget: Number(s.quickAddTarget) || 750, minSpend: Number(s.minSpend) || 0, strikes: s.strikesOn ? { limit: Math.max(1, Number(s.strikeLimit) || 5), pause: pauseLbl(s) } : null, bankDiscount: Math.max(0, Number(s.bankDiscount) || 0), categories: s.categories, reservationHours: s.reservationHours, termsFull: s.postalOn !== false ? s.termsFull : noPostal(s.termsFull), privacyPolicy: s.privacyPolicy, cardPayments: cardLive(s), bankPayments: bankOn(s), hold: holdView(db, req), jackpot: jpPublic(db), live: !!(db.live && db.live.on), boardReferral: (() => { const bd = activeBoard(db); return bd && bd.status === 'live' ? boardRules(bd).signup || 0 : 0; })(), refReward: s.refReward || 0, refRewardMin: s.refRewardMin || 0 , santa: santaPublic(db, s) });
      }
      if (p === '/api/comps' && M === 'GET') {
        return ok(db.comps.filter(c => c.status !== 'hidden' && (!c.membersOnly || db.settings.clubOn)).map(c => publicComp(db, c)));
      }
      if ((m = /^\/api\/comps\/([a-f0-9]{16})$/.exec(p)) && M === 'GET') {
        const c = db.comps.find(x => x.id === m[1] && x.status !== 'hidden' && (!x.membersOnly || db.settings.clubOn));
        if (!c) return err(404, 'Competition not found.');
        const entries = [];
        for (const o of db.orders) {
          if (o.status !== 'pending' && o.status !== 'confirmed') continue;
          const who = entrantOf(db, o);
          if (o.status !== 'confirmed' && !pickedComp(db, c.id)) continue;
          for (const it of o.items) if (it.compId === c.id) for (const t of it.tickets) entries.push({ t, name: who.name, town: who.town, status: o.status, at: o.confirmedAt && o.status === 'confirmed' ? o.confirmedAt : o.createdAt });
        }
        const u = await currentUser(db, req.userToken);
        // recent activity: real orders only, newest first
        const recent = db.orders.filter(o => (o.status === 'pending' || o.status === 'confirmed') && o.items.some(it => it.compId === c.id)).sort((x, z) => String(z.createdAt).localeCompare(String(x.createdAt))).slice(0, 8)
          .map(o => { const who = entrantOf(db, o), it = o.items.find(i => i.compId === c.id); return { name: who.name, town: who.town, qty: it.qty, at: o.createdAt }; });
        const since = now() - DAY, today = db.orders.filter(o => (o.status === 'pending' || o.status === 'confirmed') && Date.parse(o.createdAt) > since && o.items.some(it => it.compId === c.id)).length;
        return ok({ comp: publicComp(db, c), entries, mine: u ? userHeld(db, u.id, c.id) : 0, waiting: !!(u && (c.waitlist || []).includes(u.id)), recent, today, instant: instantPublic(c) });
      }
      if (p === '/api/donations' && M === 'GET') {
        const list = db.comps.filter(c => c.charityName && c.charityAmount && c.status !== 'hidden').map(c => ({
          compId: c.id, title: c.title, image: c.image, status: c.status, charityName: c.charityName, amount: c.charityAmount,
          paid: !!c.charityPaid, paidAt: c.charityPaidAt || null, photo: c.charityPhoto || '', note: c.charityNote || '', pct: stats(db, c).pct, unlimited: unl(c) }))
          .sort((a, b) => (b.paid - a.paid) || String(b.paidAt || '').localeCompare(String(a.paidAt || '')));
        const paid = list.filter(x => x.paid);
        return ok({ total: paid.reduce((a, x) => a + x.amount, 0), pledged: list.filter(x => !x.paid).reduce((a, x) => a + x.amount, 0),
          charities: new Set(paid.map(x => x.charityName)).size, list,
          supported: (db.charities || []).map(c => ({ name: c.name, town: c.town })),
          suggested: (() => { const g = new Map(); for (const x of db.charitySugs || []) { if (x.status === 'declined') continue; const k = x.charity.toLowerCase().replace(/[^a-z0-9]/g, ''); const e = g.get(k) || { name: x.charity, n: 0 }; e.n++; g.set(k, e); } return [...g.values()].sort((a, z) => z.n - a.n).slice(0, 8); })() });
      }
      if (p === '/api/charity/suggest' && M === 'POST') {
        if (throttle('cs:' + req.ip, 5, 60 * 60e3)) return err(429, 'Thanks! You’ve sent a few suggestions already – try again later.');
        const u = await currentUser(db, req.userToken);
        const name = str(b.name, 60), town = str(b.town, 60), charity = str(b.charity, 80), reason = text(b.reason, 400);
        if (!name || !town || charity.length < 3) return err(400, 'Please add your name, your town and the charity.');
        (db.charitySugs = db.charitySugs || []).push({ id: newId(), name, town, charity, reason, userId: u ? u.id : null, at: iso(now()), status: 'new' });
        return ok({ ok: true }, { dirty: true });
      }
      if (p === '/api/activity' && M === 'GET') {
        const out = [];
        for (const o of db.orders.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt))) {
          if (out.length >= 25) break;
          if ((o.status !== 'pending' && o.status !== 'confirmed') || !o.userId) continue;
          const u = db.users.find(x => x.id === o.userId); if (!u) continue;
          const it = o.items[0]; const c = db.comps.find(x => x.id === it.compId); if (!c || c.status === 'hidden') continue;
          out.push({ name: u.first, town: u.address.town, compId: c.id, title: c.title, image: c.image, qty: o.items.reduce((a, i) => a + i.qty, 0), free: o.source === 'free', at: o.createdAt });
        }
        return ok(out);
      }
      if (p === '/api/chat' && M === 'GET') {
        const room = req.query?.get?.('room') === 'live' ? 'live' : 'community';
        const after = req.query?.get?.('after') || '';
        const list = db.chat.filter(m => m.room === room && (!after || m.at > after)).slice(-80)
          .map(m => ({ id: m.id, name: m.name, town: m.town, text: m.text, at: m.at, staff: !!m.staff, mine: false, uid: m.userId }));
        const u = await currentUser(db, req.userToken);
        for (const m of list) { m.mine = !!u && m.uid === u.id; delete m.uid; }
        const lv = db.live || {}; const lc = lv.on && lv.compId ? db.comps.find(c => c.id === lv.compId) : null;
        return ok({ messages: list, live: { on: !!lv.on, title: lc ? lc.title : '', compId: lc ? lc.id : null }, pin: room === 'live' ? (db.livePin || null) : null, ids: db.chat.filter(m => m.room === room).slice(-80).map(m => m.id) });
      }
      if (p === '/api/chat' && M === 'POST') {
        const u = await currentUser(db, req.userToken); if (!u) return err(401, 'Log in to join the chat.');
        if ((db.mutes || []).includes(u.id)) return err(403, 'You\u2019ve been muted in the chat.');
        if (throttle('chat:' + u.id, 1, 3000)) return err(429, 'Slow down – one message every few seconds.');
        const room = b.room === 'live' ? 'live' : 'community';
        const t = str(b.text, 300);
        if (!t) return err(400, 'Type a message first.');
        const m = { id: newId(), room, userId: u.id, name: `${u.first} ${(u.last || '')[0] || ''}.`.trim(), town: u.address.town, text: t, at: iso(now()) };
        db.chat.push(m); if (db.chat.length > 2000) db.chat.splice(0, db.chat.length - 2000);
        return ok({ id: m.id }, { status: 201, dirty: true });
      }
      if ((m = /^\/api\/comps\/([a-f0-9]{16})\/game$/.exec(p)) && M === 'GET') {
        const c = db.comps.find(x => x.id === m[1] && x.status !== 'hidden'); if (!c) return err(404, 'Not found.');
        const u = await currentUser(db, req.userToken);
        return ok(gamePayload(db, c, u));
      }
      if (p === '/api/board' && M === 'GET') {
        const u = await currentUser(db, req.userToken);
        const bd = activeBoard(db); if (!bd) return ok({ board: null });
        const rows = boardRows(db, bd);
        const me2 = u ? rows.findIndex(r => r.userId === u.id) : -1;
        return ok({ board: boardPublic(bd), top: rows.slice(0, 25).map(r => ({ name: r.name, town: r.town, points: r.points, me: !!u && r.userId === u.id })),
          me: u ? { rank: me2 >= 0 ? me2 + 1 : null, points: me2 >= 0 ? rows[me2].points : 0, parts: me2 >= 0 ? rows[me2].parts : {}, gap: me2 > 0 ? rows[me2 - 1].points - rows[me2].points + 1 : null,
            eligible: bd.eligibility !== 'kent' || !!(h.kent && h.kent.has(u.address.town)), excluded: !!(u.safe?.excludedUntil && Date.parse(u.safe.excludedUntil) > now()),
            today: (u.days || []).includes(dayKey(now())), push: db.pushSubs.some(x => x.userId === u.id), idv: u.idStatus === 'verified', refCode: ensureRef(db, u) } : null,
          players: rows.length, serverNow: now(), refReward: s.refReward || 0, refRewardMin: s.refRewardMin || 0 });
      }
      if (p === '/api/ref/visit' && M === 'POST') {
        const r = db.users.find(x => x.refCode === String(b.code || '').toUpperCase().slice(0, 12));
        if (r && !throttle('rv:' + req.ip + r.id, 1, DAY)) { r.refVisits = (r.refVisits || 0) + 1; return ok({ ok: true, name: r.first }, { dirty: true }); }
        return ok({ ok: !!r, name: r ? r.first : null });
      }
      if (p === '/api/stats' && M === 'GET') {
        let value = 0, prizes = 0; for (const c of db.comps) for (const w of shownWinners(c)) { value += winValue(c, w); prizes++; }
        const donated = db.comps.filter(c => c.charityPaid).reduce((a, c) => a + (c.charityAmount || 0), 0);
        const since = now() - DAY; let today = 0;
        for (const o of db.orders) if ((o.status === 'confirmed' || o.status === 'pending') && Date.parse(o.createdAt) > since) today += o.items.reduce((a, i) => a + i.qty, 0);
        const players = new Set(db.orders.filter(o => o.status === 'confirmed' && o.userId).map(o => o.userId)).size;
        const nl = db.nextLive && Date.parse(db.nextLive.at) > now() - 2 * 3600e3 ? db.nextLive : null;
        return ok({ serverNow: now(), value, prizes, donated, today, players, live: db.comps.filter(c => c.status === 'live').length, nextLive: nl, liveNow: !!(db.live && db.live.on), liveEnded: db.liveLast && !(db.live && db.live.on) && now() - Date.parse(db.liveLast.endedAt) < 24 * 3600e3 ? db.liveLast.endedAt : null, board: (() => { const bd = activeBoard(db); return bd && bd.status === 'live' ? { title: bd.title, prize: bd.prize, endAt: bd.endAt, kent: bd.eligibility === 'kent' } : null; })() });
      }
      if (p === '/api/stage' && M === 'GET') {
        const st = db.stage && Date.parse(db.stage.at) > now() - 45000 ? db.stage.compId : null;
        return ok({ serverNow: now(), compId: st && db.comps.some(c => c.id === st) ? st : null });
      }
      // ---- contact & complaints ----
      if (p === '/api/contact' && M === 'POST') {
        if (throttle('ct:' + req.ip, 6, 60 * 60e3)) return err(429, 'You’ve sent a few messages already – please try again later.');
        const u = await currentUser(db, req.userToken), kind = b.kind === 'complaint' ? 'complaint' : 'message';
        const name = str(b.name, 80), email = str(b.email, 120).toLowerCase(), msg = text(b.message, 3000);
        if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || msg.length < 5) return err(400, 'Please add your name, a valid email and your message.');
        db.messages = db.messages || [];
        const ref = (kind === 'complaint' ? 'C' : 'M') + String(db.messages.filter(x => x.kind === kind).length + 1001);
        const x = { id: newId(), ref, kind, name, email, phone: str(b.phone, 30), subject: str(b.subject, 120), orderRef: str(b.orderRef, 20), message: msg, userId: u ? u.id : null, at: iso(now()), status: 'open', replies: [] };
        db.messages.push(x);
        queueEmail(db, email, kind === 'complaint' ? `We’ve received your complaint (${ref})` : `Thanks for your message (${ref})`, 'contact', wrapEmail(db, kind === 'complaint' ? 'Complaint received' : 'Message received',
          kind === 'complaint' ? `<p>Hi ${esc(name)}, thanks for letting us know. Your complaint reference is <b>${ref}</b>.</p><p>We’ll reply within 2 working days and aim to resolve it within 14 days. If you’re not happy with our final answer, you can ask for it to be reviewed by someone else at Sheppey Elite Raffles.</p>` : `<p>Hi ${esc(name)}, thanks for getting in touch – we’ll reply as soon as we can. Your reference is <b>${ref}</b>.</p>`), `Your reference is ${ref}.`);
        return ok({ ok: true, ref }, { dirty: true });
      }
      // ---- results: every finished draw ----
      if (p === '/api/results' && M === 'GET') {
        const list = db.comps.filter(c => c.status !== 'hidden' && shownWinners(c).length).map(c => ({ id: c.id, title: c.title, image: c.image, status: c.status, drawnAt: c.drawnAt || shownWinners(c).slice(-1)[0].at, video: c.videoUrl || null, proofs: (c.proofs || []).filter(x => !x.void).length,
          entries: stats(db, c).confirmed, winners: shownWinners(c).map(w => ({ prize: w.prize, ticket: w.ticket, name: w.name, town: w.town, method: w.method || null })) })).sort((a, z) => String(z.drawnAt).localeCompare(String(a.drawnAt)));
        return ok({ list: list.slice(0, 200) });
      }
      if ((m = /^\/api\/comps\/([a-f0-9]{16})\/proof$/.exec(p)) && M === 'GET') {
        const c = db.comps.find(x => x.id === m[1] && x.status !== 'hidden'); if (!c) return err(404, 'Competition not found.');
        let fresh = false; if (!c.seedHash && c.status === 'live') { await ensureSeed(c); fresh = true; }
        const done = c.status === 'drawn';
        return ok({ id: c.id, title: c.title, status: c.status, prizes: c.prizes.length ? c.prizes : [c.title], seedHash: c.seedHash || null, seedAt: c.seedAt || null, seed: done ? (c.seed || null) : null,
          drand: { chain: DRAND.chain, genesis: DRAND.genesis, period: DRAND.period, url: 'https://api.drand.sh/' + DRAND.chain + '/public/' },
          proofs: (c.proofs || []).map(({ voidBy, ...x }) => x), winners: shownWinners(c).map(w => ({ prize: w.prize, ticket: w.ticket, name: w.name, town: w.town, at: w.at, video: w.video || c.videoUrl || null })) }, fresh ? { dirty: true } : undefined);
      }
      if (p === '/api/me/bingo' && M === 'GET') {
        const u = await currentUser(db, req.userToken); if (!u) return err(401, 'Please log in.');
        const t = now(), out = [];
        for (const { c, mine } of bingoGames(db, u)) {
          const prizes = c.prizes.length ? c.prizes : [c.title], bw = (c.winners || []).find(w => w.bingo);
          if (!bw) { out.push({ compId: c.id, title: c.title, image: c.image || '', mine, started: false, prizes }); continue; }
          const B = bw.bingo, start = Date.parse(B.startAt), over = t > start + bw.show.dur, called = over ? B.order.length : Math.max(0, Math.min(B.order.length, Math.floor((t - start) / B.interval) + 1));
          const stages = B.stages.map((s, i) => ({ ...s, prize: prizes[i] || '' })).filter(s => over || t >= start + s.ball * B.interval + 3500);
          out.push({ compId: c.id, title: c.title, image: c.image || '', mine, started: true, over, seed: B.seed, interval: B.interval, startAt: B.startAt, order: B.order.slice(0, called), stages, prizes });
        }
        return ok({ games: out, serverNow: t });
      }
      if ((m = /^\/api\/comps\/([a-f0-9]{16})\/bingo-replay$/.exec(p)) && M === 'GET') {
        const c = db.comps.find(x => x.id === m[1] && x.status !== 'hidden'), bw = c && (c.winners || []).find(w => w.bingo);
        if (!bw) return err(404, 'There is no bingo game to replay.');
        if (now() < Date.parse(bw.bingo.startAt) + bw.show.dur) return err(403, 'The bingo is still being played – the replay opens when it finishes.');
        return ok({ serverNow: now(), title: c.title, prizes: c.prizes.length ? c.prizes : [c.title], bingo: bw.bingo });
      }
      if ((m = /^\/api\/comps\/([a-f0-9]{16})\/drawview$/.exec(p)) && M === 'GET') {
        const c = db.comps.find(x => x.id === m[1] && x.status !== 'hidden'); if (!c) return err(404, 'Not found.');
        const pool = entrantPool(db, c), groups = pool.groups.map(g => ({ name: g.name, town: g.town })), tickets = pool.tickets.slice();
        const shown = shownWinners(c), hidden = (c.winners || []).filter(w => !shown.includes(w));
        for (const w of hidden) { groups.push({ name: w.name, town: w.town }); tickets.push([w.ticket, groups.length - 1]); }
        const prizes = c.prizes.length ? c.prizes : [c.title];
        const bw = (c.winners || []).find(w => w.bingo), bingo = bw && Date.parse(bw.show.startAt) + bw.show.dur + 20000 > now() ? bw.bingo : null;
        let mine = [];
        if (bingo) { const u = await currentUser(db, req.userToken); if (u) for (const o of db.orders) if (o.userId === u.id && o.status === 'confirmed') for (const it of o.items) if (it.compId === c.id) mine.push(...it.tickets); }
        return ok({ bingo, mine, serverNow: now(), comp: publicComp(db, c), method: c.gameMode && c.gameMode !== 'standard' ? 'game' : (c.drawMethod || (c.type === 'free' ? 'wheel' : 'number')), prizes, lms: lmsPublic(c),
          winners: shown.map(w => ({ prizeIndex: w.prizeIndex, prize: w.prize, ticket: w.ticket, name: w.name, town: w.town, golden: !!w.golden, basePrize: w.basePrize || '' })),
          pending: hidden.filter(w => w.show || w.race).map(w => ({ prizeIndex: w.prizeIndex, prize: w.prize, ticket: w.ticket, name: w.name, town: w.town, golden: !!w.golden, basePrize: w.basePrize || '', method: w.method, show: w.show || { kind: 'race', startAt: w.race.startAt, dur: w.race.dur + 6000 }, race: w.race || null })),
          pool: { tickets, groups, total: unl(c) ? Math.max(1, ...tickets.map(t => t[0])) : c.totalTickets } });
      }
      if (p === '/api/games' && M === 'GET') {
        const u = await currentUser(db, req.userToken);
        const gs = db.comps.filter(c => c.gameMode && c.gameMode !== 'standard' && c.status !== 'hidden');
        const isLive = c => c.gameMode === 'banker' || c.gameMode === 'hilo' ? !!(c.game && c.game.phase !== 'done') : (c.winners || []).some(w => w.race && Date.parse(w.race.endAt) + 20000 > now());
        const results = [];
        for (const c of gs) for (const w of shownWinners(c)) results.push({ how: w.hiloHow || null, compId: c.id, title: c.title, mode: c.gameMode, image: c.winnerPhoto || c.image, prize: w.prize, ticket: w.ticket, name: w.name, town: w.town, at: w.at, amount: w.amount || 0, dealt: !!w.dealt, ownBox: w.ownBox ?? null });
        results.sort((a, z) => z.at.localeCompare(a.at));
        return ok({ serverNow: now(), live: gs.filter(isLive).map(c => ({ ...publicComp(db, c), play: gamePayload(db, c, u) })), results: results.slice(0, 40) });
      }
      if (p === '/api/live/results' && M === 'GET') {
        const L = db.liveLast, on = !!(db.live && db.live.on), since = on ? (db.live.since || db.live.at) : L ? L.since : null;
        if (!since) return ok({ items: [], ended: false, on });
        const items = [];
        for (const cc of db.comps) { if (cc.status === 'hidden') continue; for (const w of shownWinners(cc)) { if (w.at < since) continue;
          const pr = (cc.proofs || []).filter(x => !x.void && x.ticket === w.ticket).pop();
          items.push({ compId: cc.id, title: cc.title, image: cc.image, prize: w.prize, ticket: w.ticket, name: w.name, town: w.town, at: w.at, proof: pr ? { n: pr.n, kind: pr.kind, randomness: pr.randomness || null, round: pr.round || null, count: pr.count, idx: pr.idx != null ? pr.idx : null, fp: pr.fp || null, note: pr.note || null } : null, cert: (cc.proofs || []).length > 0 }); } }
        items.sort((a, z) => a.at.localeCompare(z.at));
        return ok({ items, ended: !on && !!L, endedAt: L ? L.endedAt : null, on });
      }
      // ---------- prize ideas poll ----------
      if (p === '/api/ideas' && M === 'GET') {
        const u = req.userToken ? await currentUser(db, req.userToken) : null, uid = u ? u.id : null;
        const list = (db.ideas || []).filter(i => i.status !== 'hidden').map(i => ({ id: i.id, title: i.title, desc: i.desc, name: i.name, at: i.at, status: i.status, votes: i.votes.length, mine: !!uid && i.votes.includes(uid), own: !!uid && i.userId === uid }))
          .sort((a, z) => (z.status === 'running') - (a.status === 'running') || z.votes - a.votes || z.at.localeCompare(a.at));
        return ok({ list: list.slice(0, 150), loggedIn: !!u });
      }
      if (p === '/api/ideas' && M === 'POST') {
        const u = await currentUser(db, req.userToken); if (!u) return err(401, 'Log in to suggest a prize.');
        if (throttle('idea:' + u.id, 1, 20000)) return err(429, 'Slow down a moment.');
        const title = str(b.title, 80), desc = str(b.desc, 300);
        if (title.length < 3) return err(400, 'Tell us the prize you’d like to see, e.g. “PlayStation 5”.');
        db.ideas = db.ideas || [];
        if (db.ideas.filter(i => i.userId === u.id && now() - Date.parse(i.at) < 864e5).length >= 3) return err(429, 'You can suggest up to 3 prizes a day – come back tomorrow, or vote for other ideas.');
        const key = t => t.toLowerCase().replace(/[^a-z0-9]/g, ''), dup = db.ideas.find(i => i.status !== 'hidden' && key(i.title) === key(title));
        if (dup) return err(409, 'Someone has already suggested that – give it your vote instead!', { id: dup.id });
        const idea = { id: newId(), userId: u.id, name: `${u.first} ${(u.last || '')[0] || ''}.`.trim(), title, desc, at: iso(now()), status: 'live', votes: [u.id] };
        db.ideas.push(idea);
        return ok({ id: idea.id }, { status: 201, dirty: true });
      }
      if ((m = /^\/api\/ideas\/([a-f0-9]{16})\/vote$/.exec(p)) && M === 'POST') {
        const u = await currentUser(db, req.userToken); if (!u) return err(401, 'Log in to vote.');
        const i = (db.ideas || []).find(x => x.id === m[1] && x.status !== 'hidden'); if (!i) return err(404, 'That idea has gone.');
        if (throttle('ivote:' + u.id, 8, 10000)) return err(429, 'Slow down a moment.');
        const k = i.votes.indexOf(u.id); if (k >= 0) i.votes.splice(k, 1); else i.votes.push(u.id);
        return ok({ votes: i.votes.length, mine: k < 0 }, { dirty: true });
      }
      if (p === '/api/winners' && M === 'GET') {
        const list = []; let value = 0;
        for (const c of db.comps) for (const w of shownWinners(c)) { const v = winValue(c, w); value += v; list.push({ compId: c.id, title: c.title, image: c.image, photo: c.winnerPhoto || '', quote: c.winnerQuote || '', video: c.videoUrl || '', proof: (c.proofs || []).length > 0, kind: (w.show && ['slots', 'lms', 'plinko'].includes(w.show.kind) && w.show.kind) || 'plinko', total: c.totalTickets || 0, digits: (w.show && w.show.digits) || String(c.totalTickets || w.ticket).length, seed: (w.show && w.show.seed) || (w.ticket * 7919 + 13), field: (w.show && w.show.field) || null, auto: w.by === 'Auto draw', prize: w.prize, ticket: w.ticket, name: w.name, town: w.town, at: w.at, value: v }); }
        list.sort((a, b) => b.at.localeCompare(a.at));
        const pending = db.comps.filter(c => autoOn(c) && !c.autoDrawPaused && !(c.gameMode && c.gameMode !== 'standard') && ['soldout', 'ended', 'drawing'].includes(c.status) && !(c.winners || []).length).map(c => ({ id: c.id, title: c.title, image: c.image, at: c.autoDrawAt || (autoWhen(c) ? iso(autoWhen(c)) : null) })).filter(x => x.at).sort((a, b) => a.at.localeCompare(b.at));
        return ok({ pending, list: list.slice(0, 60), map: list.slice(0, 3000).map(w => ({ compId: w.compId, name: w.name, town: w.town, prize: w.prize })), totals: (() => { let n = 0, v = 0; for (const c of db.comps) for (const x of c.iwTickets || []) { if (!wonShown(x)) continue; const P = wonP(c, x); n++; v += x.won.choice === 'cash' && x.won.altCash ? x.won.altCash : (P.cash || P.value || 0); } return { prizes: list.length + n, value: value + v, instant: n, instantValue: v }; })(), instant: db.comps.flatMap(c => (c.iwTickets || []).filter(wonShown).map(x => ({ compId: c.id, title: c.title, image: c.image, prize: wonP(c, x).prize, ticket: x.ticket, name: x.won.name, town: x.won.town, icon: wonP(c, x).icon || '', cashAlt: x.won.choice === 'cash' && x.won.altCash ? x.won.altCash : 0, at: x.won.at }))).sort((a, z) => z.at.localeCompare(a.at)).slice(0, 60) });
      }

      // ---------------- customer auth ----------------
      if (p === '/api/auth/register' && M === 'POST') {
        if (throttle('reg:' + req.ip, 10, HOUR)) return err(429, 'Too many sign-ups from this connection. Try again later.');
        const first = str(b.first, 40), last = str(b.last, 40), email = str(b.email, 120).toLowerCase(), phone = str(b.phone, 20);
        const pw = String(b.password || ''); const address = cleanAddress(b.address);
        if (!first || !last) return err(400, 'Please enter your first and last name.');
        if (!emailOk(email)) return err(400, 'Please enter a valid email address.');
        if (!phoneOk(phone)) return err(400, 'Please enter a valid phone number.');
        if (isListed(db, email, phone)) return err(403, 'We’re unable to create an account with these details.');
        if (pw.length < 8 || pw.length > 200) return err(400, 'Password must be at least 8 characters.');
        if (!address.line1) return err(400, 'Please enter your address.');
        if (!validTown(address.town)) return err(400, 'Please choose your town from the list.');
        if (!postcodeOk(address.postcode)) return err(400, 'Please enter a valid UK postcode.');
        if (!b.over18) return err(400, 'You must confirm you are 18 or over and a UK resident.');
        if (!b.consent) return err(400, 'Please agree to the terms and privacy policy.');
        { const ex = db.users.find(u => u.email === email); if (ex && !ex.pass && ex.imported) { if (!throttle('fgu:' + ex.id, 4, HOUR)) { const t = await makeToken(ex, 'reset', 7 * DAY); await claimEmail(db, req, ex, t); } return err(409, `Good news – you already have an account from ${ex.imported.from}! We’ve emailed you a link to set your password.`, { dirty: true }); } }
        if (db.users.some(u => u.email === email)) return err(409, 'An account with this email already exists – please log in, or use "Forgot password".');
        if (db.users.some(u => normPhone(u.phone) === normPhone(phone))) return err(409, 'An account with this mobile number already exists – please log in, or use "Forgot password". Only one account per person.');
        const refBy = b.ref ? db.users.find(x => x.refCode === String(b.ref).toUpperCase().slice(0, 12)) : null;
        const pass = await h.hash(pw);
        if (db.users.some(x => x.email === email || normPhone(x.phone) === normPhone(phone))) return err(409, 'An account with these details already exists – please log in.');
        const u = { id: newId(), referredBy: refBy ? refBy.id : null, first, last, email, phone, address, pass, createdAt: iso(now()), marketing: !!b.marketing, consentAt: iso(now()), verified: true, balance: 0, ledger: [] };
        if (db.settings.holdOn) u.holdNotify = true; db.users.push(u); ensureRef(db, u);
        if (refBy) { refBy.refJoins = (refBy.refJoins || 0) + 1; pushTo(db, sub => sub.userId === refBy.id, { title: 'Your friend joined! 🎉', body: `${first} signed up with your link – thanks for spreading the word`, url: '/#account-refer' }); }
        emailWelcome(db, u);
        const token = await startUserSession(db, u);
        return ok({ user: publicUser(u) }, { status: 201, setUser: token, dirty: true });
      }
      if (p === '/api/auth/verify' && M === 'POST') {
        const u = await findByToken(db, 'verify', b.token);
        if (!u) return err(400, 'This confirmation link has expired or already been used. Log in and press "Resend" to get a new one.');
        u.verified = true; delete u.verifyHash; delete u.verifyExp;
        return ok({ ok: true, first: u.first }, { dirty: true });
      }
      if (p === '/api/auth/resend-verify' && M === 'POST') {
        const u = await currentUser(db, req.userToken); if (!u) return err(401, 'Please log in.');
        if (u.verified !== false) return ok({ ok: true, already: true });
        if (throttle('rv:' + u.id, 3, HOUR)) return err(429, 'We\u2019ve sent a few already – check your spam folder, or try again in an hour.');
        const vt = await makeToken(u, 'verify', 3 * DAY); emailVerify(db, u, linkFor(req, db, 'verify-' + vt));
        return ok({ ok: true, devVerify: h.demo ? 'verify-' + vt : undefined }, { dirty: true });
      }
      if (p === '/api/auth/forgot' && M === 'POST') {
        if (throttle('fg:' + req.ip, 8, HOUR)) return err(429, 'Too many requests. Please try again later.');
        const email = str(b.email, 120).toLowerCase();
        const u = db.users.find(x => x.email === email);
        let dev;
        if (u && !u.blocked && !throttle('fgu:' + u.id, 4, HOUR)) { if (!u.pass && u.imported) { const t = await makeToken(u, 'reset', 7 * DAY); await claimEmail(db, req, u, t); dev = h.demo ? 'claim-' + t : undefined; } else { const t = await makeToken(u, 'reset', HOUR); emailReset(db, u, linkFor(req, db, 'reset-' + t)); dev = h.demo ? 'reset-' + t : undefined; } }
        return ok({ ok: true, devReset: dev }, { dirty: true });
      }
      if (p === '/api/auth/claim' && M === 'POST') {
        const u = await findByToken(db, 'reset', b.token);
        if (!u) return err(400, 'This link has expired or already been used. Use “Forgot password” on the login page and we’ll send a new one.');
        const pw = String(b.password || ''); if (pw.length < 8 || pw.length > 200) return err(400, 'Password must be at least 8 characters.');
        if (!b.over18) return err(400, 'You must confirm you are 18 or over and a UK resident.'); if (!b.consent) return err(400, 'Please agree to the terms and privacy policy.');
        u.pass = await h.hash(pw); delete u.resetHash; delete u.resetExp; u.verified = true; u.consentAt = iso(now()); u.marketing = u.imported ? b.marketing !== false : !!b.marketing; if (u.marketing) u.marketingSource = u.imported ? 'existing customer (soft opt-in), opt-out offered at sign-up' : 'opted in'; if (u.imported) u.imported.claimedAt = iso(now());
        if (u.imported && db.settings.notifyEmail && db.settings.notifyClaims !== false) { const done = db.users.filter(x => x.imported?.claimedAt).length, all = db.users.filter(x => x.imported).length;
          queueEmail(db, db.settings.notifyEmail, `👋 ${fullName(u)} has moved over to the new site (${done}/${all})`, 'admin-claim', wrapEmail(db, `${fullName(u)} has moved over 👋`, `<p><b>${esc(fullName(u))}</b> (${esc(u.email)}${u.address?.town ? ', ' + esc(u.address.town) : ''}) has just set their password and logged in to Sheppey Elite Raffles.</p><p>Marketing emails: <b>${u.marketing ? 'yes' : 'no'}</b></p><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="background:#16a34a;border-radius:12px;padding:14px;color:#fff;font-size:18px;font-weight:900">${done} of ${all} ${esc(u.imported.from)} customers moved over</td></tr></table>`)); }
        const token = await startUserSession(db, u); return ok({ user: publicUser(u) }, { setUser: token, dirty: true });
      }
      if (p === '/api/auth/claim-info' && M === 'POST') { const u = await findByToken(db, 'reset', b.token); if (!u) return err(400, 'This link has expired or already been used. Use “Forgot password” on the login page and we’ll send a new one.'); return ok({ first: u.first, email: u.email, imported: !!u.imported, from: u.imported?.from || '', credit: u.credit || 0 }); }
      if (p === '/api/auth/reset' && M === 'POST') {
        const u = await findByToken(db, 'reset', b.token);
        if (!u) return err(400, 'This reset link has expired or already been used. Please ask for a new one.');
        const pw = String(b.password || ''); if (pw.length < 8 || pw.length > 200) return err(400, 'Password must be at least 8 characters.');
        u.pass = await h.hash(pw); delete u.resetHash; delete u.resetExp;
        u.verified = true; // they proved they own the email
        db.sessions = db.sessions.filter(x => x.userId !== u.id);
        const token = await startUserSession(db, u);
        return ok({ user: publicUser(u) }, { setUser: token, dirty: true });
      }
      if (p === '/api/auth/login' && M === 'POST') {
        if (throttle('ul:' + req.ip, 20, 15 * 60e3)) return err(429, 'Too many attempts. Please wait 15 minutes.');
        const email = str(b.email, 120).toLowerCase();
        const u = db.users.find(x => x.email === email);
        if (u && tooMany('ulf:' + u.id, 8, 15 * 60e3)) return err(429, 'Too many wrong passwords for this account. Wait 15 minutes, or use “Forgot password”.');
        if (u && !u.pass && u.imported) return err(401, `Welcome! Your ${u.imported.from} account has moved here. Tap “Forgot password” and we’ll email you a link to set your password.`, { claim: true });
        const good = u && u.pass ? await h.verify(String(b.password || ''), u.pass) : (await h.hash('x'), false);
        if (!good) { if (u) throttle('ulf:' + u.id, 8, 15 * 60e3); return err(401, 'Wrong email or password.'); }
        if (u.blocked) return err(403, 'This account has been blocked, so you can’t log in. If you think this is a mistake, please contact us.', { blocked: true });
        const token = await startUserSession(db, u);
        return ok({ user: publicUser(u) }, { setUser: token, dirty: true });
      }
      if (p === '/api/auth/logout' && M === 'POST') {
        if (req.userToken) { const hs = await h.sha(req.userToken); db.sessions = db.sessions.filter(x => x.hash !== hs); }
        return ok({ ok: true }, { setUser: '', dirty: true });
      }
      if (p === '/api/me' && M === 'GET') {
        const u = await currentUser(db, req.userToken);
        if (!u) return ok({ user: null });
        const orders = db.orders.filter(o => o.userId === u.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(o => orderView(o, db));
        const wins = [];
        for (const c of db.comps) for (const w of shownWinners(c)) if (w.userId === u.id) wins.push({ compId: c.id, title: c.title, image: c.image, prize: w.prize, ticket: w.ticket, at: w.at });
        for (const c of db.comps) for (const x of c.iwTickets || []) if (wonShown(x) && x.won.userId === u.id) { const P = wonP(c, x), tc = P.choose && db.comps.find(z => z.id === P.choose.compId); wins.push({ compId: c.id, title: c.title, image: c.image, prize: '⚡ ' + P.prize, ticket: x.ticket, at: x.won.at, instant: true, icon: P.icon || '', value: P.value || 0, paid: !P.choose && P.cash > 0 ? P.cash : 0, credit: !!P.credit, send: !P.choose && !(P.cash > 0) && !altOf(P),
          choice: x.won.choice ? { state: x.won.choice, cash: P.choose ? P.cash || 0 : altOf(P), alt: !P.choose && !!altOf(P), qty: P.choose ? P.choose.qty : 0, ticketsIn: tc ? tc.title : '' } : null }); }
        wins.sort((a, z) => String(z.at).localeCompare(String(a.at)));
        const sf = applyPendingLimits(u); ensureWallet(u);
        const dk = dayKey(now()); let seen = false; if (!Array.isArray(u.days)) u.days = []; if (!u.days.includes(dk)) { u.days.push(dk); if (u.days.length > 120) u.days.splice(0, u.days.length - 120); seen = true; }
        ensureRef(db, u); const inv = invitedBy(db, u);
        return ok({ user: publicUser(u), orders, wins, bank: bankOn(s) || db.orders.some(o => o.userId === u.id && o.status === 'pending' && !o.cardOnly && !o.cardIntent) ? bankOf(s) : null, reservationHours: s.reservationHours,
          referral: { code: u.refCode, visits: u.refVisits || 0, invited: inv.map(({ id, ...r }) => r), reward: s.refReward || 0, friendReward: s.refFriendReward || 0, rewardMin: s.refRewardMin || 0, earned: (db.refRewards || []).filter(x => x.referrerId === u.id && x.status === 'paid').reduce((a, x) => a + x.amount, 0), checking: (db.refRewards || []).filter(x => x.referrerId === u.id && x.status === 'pending').length },
          elite: eliteStatus(db, u), eliteMonth: eliteStatus(db, u, 'month'), level: levelStatus(db, u), jackpotWin: u.jackpotWin && !u.jackpotWin.seen ? u.jackpotWin : null, hasBingo: bingoGames(db, u).length > 0, favs: u.favs || [], dgDay: u.dg ? u.dg.day : null, badges: badgesOf(db, u), bday: u.bday || '', bdayOn: !!(s.birthdayOn && s.birthdayCredit > 0), bdayCredit: s.birthdayCredit || 0, strikes: s.strikesOn ? { n: liveStrikes(s, u).length, limit: Math.max(1, Number(s.strikeLimit) || 5), banUntil: strikeBan(u), pause: pauseLbl(s), days: Number(s.strikeExpiryDays) || 90, list: liveStrikes(s, u) } : null,
          myComps: (() => { const ids = new Set(); for (const o of db.orders) if (o.userId === u.id) for (const i of o.items) ids.add(i.compId); const out = {};
            for (const id of ids) { const c = db.comps.find(x => x.id === id); if (!c) continue; const ws = shownWinners(c);
              out[id] = { status: c.status, image: c.image || '', gameMode: c.gameMode || 'standard', drawnAt: ws.length ? ws[ws.length - 1].at : null, winners: ws.length, won: ws.filter(w => w.userId === u.id).map(w => ({ prize: w.prize, ticket: w.ticket })), held: userHeld(db, u.id, id) }; }
            return out; })(),
          santaSeen: !!u.santaSeenAt,
          wallet: { balance: u.balance, credit: u.credit || 0, ledger: u.ledger.slice(0, 50) },
          topups: (db.topups || []).filter(t => t.userId === u.id).slice(0, 10).map(t => ({ id: t.id, ref: t.ref, amount: t.amount, bonus: t.bonus, status: t.status, at: t.at, bank: t.status === 'pending' ? bankOf(s) : undefined })),
          withdrawals: db.withdrawals.filter(w => w.userId === u.id).map(w => ({ id: w.id, amount: w.amount, status: w.status, at: w.at, paidAt: w.paidAt || null, note: w.note || '' })),
          payout: u.payout ? { name: u.payout.name, last4: u.payout.last4, sortMask: u.payout.sortMask, at: u.payout.at } : null,
          identity: { status: u.idStatus || 'none', note: u.idNote || '', docs: (u.idDocs || []).map(d => ({ kind: d.kind, at: d.at })) },
          safe: { excludedUntil: sf.excludedUntil, limits: sf.limits, pending: sf.pending, spent: { day: spentSince(db, u, DAY), week: spentSince(db, u, 7 * DAY), month: spentSince(db, u, 30 * DAY) } },
          app: { installed: db.installs.some(i => i.userId === u.id), push: db.pushSubs.some(x => x.userId === u.id) } }, seen ? { dirty: true } : undefined);
      }
      if (p === '/api/me' && M === 'POST') {
        const u = await currentUser(db, req.userToken); if (!u) return err(401, 'Please log in.');
        const first = str(b.first, 40), last = str(b.last, 40), phone = str(b.phone, 20), address = cleanAddress(b.address);
        if (!first || !last) return err(400, 'Please enter your first and last name.');
        if (!phoneOk(phone)) return err(400, 'Please enter a valid phone number.');
        if (db.users.some(x => x !== u && normPhone(x.phone) === normPhone(phone))) return err(409, 'That mobile number is already used on another account.');
        if (!address.line1 || !(validTown(address.town) || (u.imported && address.town === u.address?.town)) || !postcodeOk(address.postcode)) return err(400, 'Please enter your full address and choose your town from the list.');
        Object.assign(u, { first, last, phone, address });
        if ('bday' in b) { const m2 = /^(\d{1,2})-(\d{1,2})$/.exec(String(b.bday || '')); if (b.bday && !m2) return err(400, 'Choose your birthday day and month.'); if (u.bday && u.bdaySetAt && b.bday !== u.bday && now() - Date.parse(u.bdaySetAt) < 365 * DAY) return err(400, 'Your birthday can only be changed once a year.'); if (b.bday && b.bday !== u.bday) { u.bday = `${+m2[1]}-${+m2[2]}`; u.bdaySetAt = iso(now()); } }
        return ok({ user: publicUser(u) }, { dirty: true });
      }
      // ---- favourites, basket sync ----
      if ((m = /^\/api\/orders\/([a-f0-9]{16})\/addon$/.exec(p)) && M === 'POST') {
        const u = await currentUser(db, req.userToken); if (!u) return err(401, 'Please log in.');
        const o = db.orders.find(x => x.id === m[1] && x.userId === u.id); if (!o || !o.offer) return err(404, 'That offer isn’t available.');
        if (o.offer.taken) return err(400, 'You’ve already added these.'); if (o.status !== 'pending') return err(400, 'This order is no longer waiting for payment.');
        if (Date.parse(o.offer.until) < now()) return err(400, 'Sorry – that offer has expired.');
        const c = db.comps.find(x => x.id === o.offer.compId); if (!c || c.status !== 'live') return err(400, 'That competition has closed.');
        const qty = o.offer.qty, st = stats(db, c); if (!unl(c) && st.available < qty) return err(409, 'Not enough tickets left for this offer.');
        if (c.maxPerPerson && userHeld(db, u.id, c.id) + qty > c.maxPerPerson) return err(400, `You’ve reached the limit for ${c.title}.`);
        const tickets = allocate(db, c, qty); let it = o.items.find(i => i.compId === c.id && !i.golden);
        if (!it) { it = { compId: c.id, title: c.title, qty: 0, paidQty: 0, bonus: 0, unit: c.price, gross: 0, amount: 0, tickets: [] }; o.items.push(it); }
        it.qty += qty; it.paidQty = (it.paidQty || 0) + qty; it.gross = (it.gross || 0) + c.price * qty; it.amount += o.offer.price; it.tickets.push(...tickets);
        o.total += o.offer.price; o.due = (o.due ?? o.total - o.offer.price) + o.offer.price; o.offer.taken = iso(now());
        if (s.uniquePence && db.orders.some(x => x !== o && x.status === 'pending' && (x.due ?? x.total) === o.due)) for (let pp = 1; pp <= 9; pp++) { const v = o.due - pp; if (!db.orders.some(x => x !== o && x.status === 'pending' && (x.due ?? x.total) === v)) { o.due = v; o.total -= pp; o.pennyOff = (o.pennyOff || 0) + pp; it.amount -= pp; break; } }
        refreshComp(db, c); if (o.cardIntent) o.expiresAt = iso(now() + CARD_HOLD); emailPending(db, u, o, true);
        return ok({ pending: { ...orderView(o, db), bank: o.cardIntent ? undefined : bankOf(s) }, added: pickedComp(db, c.id) ? tickets : [] });
      }
      if ((m = /^\/api\/comps\/([a-f0-9]{16})\/waitlist$/.exec(p)) && M === 'POST') {
        const u = await currentUser(db, req.userToken); if (!u) return err(401, 'Please log in so we can tell you.');
        const c = db.comps.find(x => x.id === m[1] && x.status === 'live'); if (!c) return err(404, 'This competition isn’t open.');
        c.waitlist = (c.waitlist || []).filter(x => x !== u.id); if (b.on !== false) { if (c.waitlist.length >= 2000) return err(400, 'The waiting list is full.'); c.waitlist.push(u.id); }
        return ok({ waiting: b.on !== false, count: c.waitlist.length }, { dirty: true });
      }
      if (p === '/api/me/marketing' && M === 'POST') { const u = await currentUser(db, req.userToken); if (!u) return err(401, 'Please log in.'); const was = !!u.marketing; u.marketing = !!b.on; if (u.marketing) { u.consentAt = u.consentAt || iso(now()); delete u.unsubAt; delete u.unsubWhy; } else if (was) { u.unsubAt = iso(now()); u.unsubWhy = 'account'; } return ok({ marketing: u.marketing }, { dirty: true }); }
      if (p === '/api/me/fav' && M === 'POST') {
        const u = await currentUser(db, req.userToken); if (!u) return err(401, 'Please log in to save favourites.');
        const id = str(b.compId, 16); if (!db.comps.some(c => c.id === id)) return err(404, 'Not found.');
        u.favs = (u.favs || []).filter(x => db.comps.some(c => c.id === x && ['live', 'soldout', 'drawing', 'scheduled'].includes(c.status)));
        if (b.on) { if (!u.favs.includes(id)) u.favs.push(id); } else u.favs = u.favs.filter(x => x !== id);
        return ok({ favs: u.favs }, { dirty: true });
      }
      if (p === '/api/me/basket' && M === 'POST') {
        const u = await currentUser(db, req.userToken); if (!u) return ok({ ok: false });
        const items = (Array.isArray(b.items) ? b.items : []).slice(0, 30).map(x => ({ compId: str(x.compId, 16), qty: Math.max(1, Math.min(1000, int(x.qty) || 1)) })).filter(x => db.comps.some(c => c.id === x.compId));
        u.basket = items.length ? { items, at: iso(now()), reminded: false } : null; return ok({ ok: true }, { dirty: true });
      }
      // ---- instant-win games: my plays ----
      if (p === '/api/jackpot' && M === 'GET') {
        const d = await jpCommit(db); const J = db.jackpot || { history: [] };
        return ok({ now: jpPublic(db), history: (J.history || []).slice(0, 30).map(x => ({ round: x.round, amount: x.amount, at: x.at, startedAt: x.startedAt, name: x.name, town: x.town, ticket: x.ticket, compId: x.compId, comp: x.comp, entries: x.entries, pick: x.pick, commit: x.commit, salt: x.salt, dropAt: x.dropAt })) }, d ? { dirty: true } : undefined);
      }
      if (p === '/api/unsubscribe' && M === 'POST') {
        const u = db.users.find(x => x.id === String(b.u || '')); if (!u || !u.unsubTok || String(b.t || '') !== u.unsubTok) return err(400, 'This unsubscribe link isn’t valid.');
        const was = !!u.marketing; u.marketing = false; u.unsubAt = iso(now()); u.unsubWhy = u.suppressed || 'link'; return ok({ ok: true, was, email: u.email.replace(/^(.).*(@.*)$/, '$1•••$2') }, { dirty: true });
      }
      if (p === '/api/hold/notify' && M === 'POST') {
        const u = await currentUser(db, req.userToken); if (!u) return err(401, 'Log in or register so we know who to tell.'); u.holdNotify = true; return ok({ ok: true });
      }
      if (p === '/api/me/santa-seen' && M === 'POST') { const u = await currentUser(db, req.userToken); if (!u) return err(401, 'Please log in.'); if (!u.santaSeenAt) u.santaSeenAt = iso(now()); return ok({ ok: true }, { dirty: true }); }
      if (p === '/api/me/jackpot-seen' && M === 'POST') {
        const u = await currentUser(db, req.userToken); if (!u) return err(401, 'Please log in.'); if (u.jackpotWin) { u.jackpotWin.seen = true; return ok({ ok: true }, { dirty: true }); } return ok({ ok: true });
      }
      if (p === '/api/me/plays' && M === 'GET') {
        const u = await currentUser(db, req.userToken); if (!u) return ok({ comps: [], total: 0 });
        settleInstant(db); const out = [];
        for (const c of db.comps) { if (iwGameOf(c) === 'none' || !(c.iwTickets || []).length) continue;
          const mine = []; for (const o of db.orders) if (o.userId === u.id && o.status === 'confirmed') for (const it of o.items) if (it.compId === c.id) for (const t of it.tickets) mine.push(t);
          if (!mine.length) continue; const played = new Set(c.iwPlayed || []), left = mine.filter(t => !played.has(t)).sort((a, z) => a - z);
          const wins = c.iwTickets.filter(x => x.won && x.won.userId === u.id && played.has(x.ticket)).map(x => ({ ticket: x.ticket, i: x.i, prize: wonP(c, x).prize }));
          out.push({ compId: c.id, title: c.title, image: c.image, game: iwGameOf(c), claw: c.iwClaw || 'mix', theme: themeFor(s, c), prizes: c.instant.map((B, i) => { const P = effP(B); return { i, prize: P.prize, icon: P.icon || '', cash: P.cash || 0, value: P.value || 0, credit: !!P.credit, ...boostInfo(B), count: P.count, left: P.count - c.iwTickets.filter(x => x.i === i && wonShown(x)).length }; }), tickets: left, played: mine.length - left.length, total: mine.length, wins }); }
        out.sort((a, z) => z.tickets.length - a.tickets.length);
        return ok({ comps: out, total: out.reduce((a, c) => a + c.tickets.length, 0) });
      }
      if (p === '/api/me/play' && M === 'POST') {
        const u = await currentUser(db, req.userToken); if (!u) return err(401, 'Please log in.');
        const c = db.comps.find(x => x.id === str(b.compId, 16)); if (!c || iwGameOf(c) === 'none') return err(404, 'Game not found.'); settleInstant(db);
        const mine = new Set(); for (const o of db.orders) if (o.userId === u.id && o.status === 'confirmed') for (const it of o.items) if (it.compId === c.id) it.tickets.forEach(t => mine.add(t));
        c.iwPlayed = c.iwPlayed || []; const played = new Set(c.iwPlayed);
        const want = (b.all ? [...mine] : (Array.isArray(b.tickets) ? b.tickets : []).map(int)).filter(t => mine.has(t) && !played.has(t)).sort((a, z) => a - z).slice(0, 5000);
        const myIw = new Map(); for (const z of c.iwTickets || []) if (z.won && z.won.userId === u.id) myIw.set(z.ticket, z);
        if (!want.length) return err(400, 'No plays left for this competition.');
        const quiet = want.length > 1, got = [];
        const results = want.map(t => { c.iwPlayed.push(t); played.add(t); const x = myIw.get(t);
          if (!x) return { ticket: t, win: null }; if (x.won.pending) { payInstant(db, c, x, false, quiet); got.push(x); } const P = wonP(c, x); return { ticket: t, win: { i: x.i, prize: P.prize, icon: P.icon || '', cash: P.cash || 0, credit: !!P.credit } }; });
        if (quiet) iwSummary(db, c, u, got, false);
        let left = 0; for (const t of mine) if (!played.has(t)) left++;
        return ok({ results, left }, { dirty: true });
      }
      // claim every waiting prize in one competition at once – all as cash, or all as the prize
      if (p === '/api/daily-game' && M === 'GET') { const u = await currentUser(db, req.userToken); return ok(dgState(db, u, req.query?.get?.('game'))); }
      if (p === '/api/daily-game/play' && M === 'POST') { const u = await currentUser(db, req.userToken); if (!u) return err(401, 'Please log in to play.');
        const s = db.settings, test = dgTester(db, u);
        if (test) { let res; try { res = dgPlay(db, u, true); } catch (e) { return err(400, e.message); } const game = DG_GAMES.includes(b.game) ? b.game : null; return ok({ res, state: dgState(db, u, game) }); }
        if (!s.dgOn) return err(400, 'The daily game is closed right now.'); if (!u.pass) return err(400, 'Set up your account on the new site to play.');
        if (u.blocked || (u.safe?.excludedUntil && Date.parse(u.safe.excludedUntil) > now())) return err(403, 'Your account is paused.');
        if (u.dg && u.dg.day === ukDay(now())) return err(400, 'You’ve already played today – come back tomorrow!');
        if (throttle('dg:' + u.id, 3, 60e3)) return err(429, 'Slow down a moment.');
        let res; try { res = dgPlay(db, u); } catch (e) { return err(400, e.message); }
        return ok({ res, state: dgState(db, u) }, { dirty: true }); }
      if (p === '/api/daily-game/share' && M === 'POST') { const u = await currentUser(db, req.userToken); if (!u) return err(401, 'Please log in.');
        if (dgTester(db, u)) return ok({ ok: true, test: true });
        const day = ukDay(now()); if (!u.dg || u.dg.day !== day) return err(400, 'Play today’s game first.'); const D = dgDay(db, day);
        if (!u.dg.shared) { u.dg.shared = true; if (!D.shares.includes(u.id)) D.shares.push(u.id); }
        return ok({ ok: true }, { dirty: true }); }
      if (p === '/api/me/choose-all' && M === 'POST') {
        const u = await currentUser(db, req.userToken); if (!u) return err(401, 'Please log in.');
        const cp = db.comps.find(x => x.id === str(b.compId, 20)); if (!cp) return err(404, 'Competition not found.'); const take = b.take === 'prize' ? 'prize' : 'cash';
        let n = 0, amount = 0; for (const x of cp.iwTickets || []) { if (!x.won || x.won.userId !== u.id || x.won.choice !== 'pending') continue; const P = wonP(cp, x), A = altOf(P);
          if (A) { if (take === 'prize') x.won.choice = 'prize'; else { credit(u, A, 'instant', `⚡ Instant win: ${P.prize} (cash alternative) – ${cp.title} #${x.ticket}`); x.won.choice = 'cash'; x.won.altCash = A; amount += A; } n++; }
          else if (P.choose && take === 'cash' && P.cash > 0) { (P.credit ? addCredit : credit)(u, P.cash, 'instant', `⚡ Instant win: ${P.prize} – ${cp.title} #${x.ticket}`); x.won.choice = 'cash'; amount += P.cash; n++; } }
        if (!n) return err(400, 'There\u2019s nothing left to claim here.');
        audit(db, { email: u.email }, take === 'cash' ? 'player took cash for all' : 'player took all prizes', `${u.email} ${cp.title} · ${n} prize${n > 1 ? 's' : ''}${amount ? ' · ' + gbp(amount) : ''}`, req.ip);
        return ok({ ok: true, n, take, amount }, { dirty: true });
      }
      if (p === '/api/me/choose-prize' && M === 'POST') {
        const u = await currentUser(db, req.userToken); if (!u) return err(401, 'Please log in.');
        const cp = db.comps.find(x => x.id === str(b.compId, 20)); const x = cp && (cp.iwTickets || []).find(z => z.ticket === int(b.ticket) && z.won && z.won.userId === u.id);
        if (!x || x.won.choice !== 'pending') return err(400, 'There\u2019s nothing to choose for that win (it may already have been chosen).');
        const log = (a, d) => audit(db, { email: u.email }, a, d, req.ip); // (was undefined here – choosing used to error after paying out)
        const P = wonP(cp, x), A = altOf(P); if (!P.choose && !A) return err(400, 'That prize has no choice.');
        if (A && b.take === 'prize') { x.won.choice = 'prize'; log('player chose the prize', `${u.email} ${cp.title} #${x.ticket} · ${P.prize}`); return ok({ ok: true, took: 'prize', prize: P.prize }, { dirty: true }); }
        if (A && b.take === 'cash') { credit(u, A, 'instant', `⚡ Instant win: ${P.prize} (cash alternative) – ${cp.title} #${x.ticket}`); x.won.choice = 'cash'; x.won.altCash = A; log('player chose cash alternative', `${u.email} ${cp.title} #${x.ticket}`); return ok({ ok: true, took: 'cash', amount: A }, { dirty: true }); }
        if (A) return err(400, 'Choose the prize or the cash.');
        if (b.take === 'cash') { if (!(P.cash > 0)) return err(400, 'No cash option on this prize.'); (P.credit ? addCredit : credit)(u, P.cash, 'instant', `⚡ Instant win: ${P.prize} – ${cp.title} #${x.ticket}`); x.won.choice = 'cash'; log('player chose cash', `${u.email} ${cp.title} #${x.ticket}`); return ok({ ok: true, took: 'cash', amount: P.cash }, { dirty: true }); }
        if (b.take === 'tickets') {
          const tc = db.comps.find(z => z.id === P.choose.compId), want = P.choose.qty;
          if (!tc || tc.status !== 'live') return err(409, 'Those tickets aren\u2019t available right now – please take the cash, or contact us.');
          const av = stats(db, tc).available, qty = av === null ? want : Math.min(want, av); if (!qty) return err(409, `${tc.title} has sold out – please take the cash instead.`);
          const tickets = allocate(db, tc, qty);
          const o = { id: newId(), ref: newRef(db), userId: u.id, source: 'prize', status: 'confirmed', total: 0, createdAt: iso(now()), confirmedAt: iso(now()), confirmedBy: `Instant win – ${cp.title}`, items: [{ compId: tc.id, title: tc.title, qty, unit: 0, amount: 0, tickets }], prizeOf: { compId: cp.id, title: cp.title, ticket: x.ticket } };
          db.orders.push(o); refreshComp(db, tc); jackpotSweep(db); x.won.choice = 'tickets'; x.won.ticketsRef = o.ref; log('player chose tickets', `${u.email} ${cp.title} #${x.ticket} → ${qty} in ${tc.title}`);
          return ok({ ok: true, took: 'tickets', qty, title: tc.title }, { dirty: true });
        }
        return err(400, 'Choose cash or tickets.');
      }
      if (p === '/api/me/password' && M === 'POST') {
        const u = await currentUser(db, req.userToken); if (!u) return err(401, 'Please log in.');
        if (!(await h.verify(String(b.current || ''), u.pass))) return err(400, 'Your current password is wrong.');
        if (String(b.next || '').length < 8) return err(400, 'New password must be at least 8 characters.');
        u.pass = await h.hash(String(b.next));
        return ok({ ok: true }, { dirty: true });
      }

      // ---------------- wallet / safe play / identity ----------------
      if (p === '/api/me/payout' && M === 'POST') {
        const u = await currentUser(db, req.userToken); if (!u) return err(401, 'Please log in.');
        if (!(await h.verify(String(b.password || ''), u.pass))) return err(400, 'Enter your password to change payout details.');
        const name = str(b.name, 80), sort = String(b.sortCode || '').replace(/\D/g, ''), acc = String(b.accountNumber || '').replace(/\D/g, '');
        if (!name) return err(400, 'Enter the name on the account.');
        if (sort.length !== 6) return err(400, 'Sort code must be 6 digits.');
        if (acc.length !== 8) return err(400, 'Account number must be 8 digits.');
        u.payout = { enc: await h.encrypt(JSON.stringify({ name, sortCode: sort, accountNumber: acc })), name, last4: acc.slice(-4), sortMask: '**-**-' + sort.slice(-2), at: iso(now()) };
        return ok({ ok: true }, { dirty: true });
      }
      if (p === '/api/me/topup' && M === 'POST') {
        const u = await currentUser(db, req.userToken); if (!u) return err(401, 'Please log in.'); ensureWallet(u);
        if (!s.topupOn) return err(400, 'Adding funds is not available right now.');
        if (u.blocked) return err(403, 'Your account cannot add funds.');
        if (u.safe?.excludedUntil && Date.parse(u.safe.excludedUntil) > now()) return err(403, 'You are on a break, so you can\'t add funds until it ends.');
        const amount = int(b.amount), min = Number(s.topupMin) || 500, max = Number(s.topupMax) || 50000;
        if (!(amount >= min)) return err(400, `The minimum top-up is ${gbp(min)}.`);
        if (amount > max) return err(400, `The maximum top-up is ${gbp(max)}.`);
        db.topups = db.topups || [];
        if (db.topups.filter(t => t.userId === u.id && t.status === 'pending').length >= 3) return err(400, 'You already have top-ups waiting for payment – pay or cancel those first.');
        const packs = (s.topupPacks || []).filter(x => x.amount <= amount).sort((a, z) => z.amount - a.amount), pk = packs[0];
        const bonus = pk && pk.bonus ? Math.round(amount * pk.bonus / pk.amount) : 0;
        let ref; do { ref = 'TU' + Array.from(h.rand(6), x => REF_CHARS[x % REF_CHARS.length]).join(''); } while (db.topups.some(t => t.ref === ref) || db.orders.some(o => o.ref === ref));
        const card = b.method === 'card';
        if (card && !cardLive(s)) return err(400, 'Card payments aren\u2019t switched on yet – please pay by bank transfer.');
        if (!card && !bankOn(s)) return err(400, 'Bank transfer is switched off – please top up by card.');
        const t = { id: newId(), ref, userId: u.id, amount, bonus, status: 'pending', at: iso(now()), method: card ? 'card' : 'bank' };
        db.topups.unshift(t);
        if (card) {
          const origin = (s.siteUrl || req.origin || '').replace(/\/+$/, ''), fake = { ref, total: amount, due: amount };
          try {
            if (cardProvider(s) === 'cashflows') { const r = await h.cfStart({ order: fake, user: u, origin, cfg: await cfConfig(db) }); t.cf = { jobRef: r.jobRef, payRef: r.payRef, at: iso(now()) }; t.cfJobs = [t.cf]; return ok({ ok: true, ref, redirect: r.redirect }, { status: 201, dirty: true }); }
            return ok({ ok: true, ref, ...(await h.dnaStart({ order: fake, user: u, origin, cfg: await dnaConfig(db) })) }, { status: 201, dirty: true });
          } catch (e) { console.warn('Top-up card start failed:', e.message); t.status = 'cancelled'; t.closedAt = iso(now()); return err(502, 'Card payment couldn\u2019t start – please try again or pay by bank transfer.'); }
        }
        return ok({ ok: true, topup: { id: t.id, ref, amount, bonus, status: 'pending', at: t.at }, bank: bankOf(s) }, { status: 201, dirty: true });
      }
      if ((m = /^\/api\/me\/topup\/([a-f0-9]{16})\/cancel$/.exec(p)) && M === 'POST') {
        const u = await currentUser(db, req.userToken); if (!u) return err(401, 'Please log in.');
        const t = (db.topups || []).find(x => x.id === m[1] && x.userId === u.id); if (!t) return err(404, 'Top-up not found.');
        if (t.status !== 'pending') return err(400, 'That top-up is already ' + t.status + '.');
        t.status = 'cancelled'; t.closedAt = iso(now()); return ok({ ok: true }, { dirty: true });
      }
      if (p === '/api/me/withdraw' && M === 'POST') {
        const u = await currentUser(db, req.userToken); if (!u) return err(401, 'Please log in.'); ensureWallet(u);
        const amount = int(b.amount);
        if (!(amount >= 100)) return err(400, 'The minimum withdrawal is £1.');
        if (amount > u.balance) return err(400, `You can withdraw up to ${gbp(u.balance)}.`);
        if (u.idStatus !== 'verified') return err(400, 'We need to verify your identity before paying out – upload your ID in My Identity.', { needId: true });
        if (!u.payout) return err(400, 'Add your bank details in My Payouts first.', { needPayout: true });
        if (db.withdrawals.some(w => w.userId === u.id && w.status === 'pending')) return err(400, 'You already have a withdrawal being processed.');
        const w = { id: newId(), userId: u.id, amount, status: 'pending', at: iso(now()), payoutLast4: u.payout.last4 };
        db.withdrawals.unshift(w); credit(u, -amount, 'withdrawal', 'Withdrawal requested');
        return ok({ ok: true }, { dirty: true });
      }
      if (p === '/api/me/id' && M === 'POST') {
        const u = await currentUser(db, req.userToken); if (!u) return err(401, 'Please log in.');
        if (u.idStatus === 'verified') return err(400, 'Your identity is already verified.');
        const kind = ['passport', 'licence', 'id-card', 'address'].includes(b.kind) ? b.kind : 'passport';
        if (!/^data:image\/(jpeg|png|webp);base64,/.test(String(b.dataUrl || ''))) return err(400, 'Upload a photo (JPG, PNG or WebP).');
        u.idDocs = (u.idDocs || []).slice(-5);
        u.idDocs.push({ key: await h.storePrivate(db, String(b.dataUrl)), kind, at: iso(now()) });
        u.idStatus = 'pending'; u.idNote = '';
        return ok({ ok: true }, { dirty: true });
      }
      if (p === '/api/me/safe' && M === 'POST') {
        const u = await currentUser(db, req.userToken); if (!u) return err(401, 'Please log in.');
        const sf = applyPendingLimits(u);
        if (b.exclude) {
          const days = { '1d': 1, '7d': 7, '30d': 30, '6m': 182, '1y': 365, '5y': 1826 }[b.exclude];
          if (!days) return err(400, 'Choose how long to take a break.');
          if (!(await h.verify(String(b.password || ''), u.pass))) return err(400, 'Enter your password to confirm.');
          const until = now() + days * DAY;
          sf.excludedUntil = iso(Math.max(until, Date.parse(sf.excludedUntil || 0) || 0));
          db.sessions = db.sessions.filter(x => x.userId !== u.id);
          return ok({ ok: true, until: sf.excludedUntil }, { setUser: '', dirty: true });
        }
        const next = {}; for (const k of ['day', 'week', 'month']) next[k] = Math.max(0, int(b.limits?.[k]) || 0);
        const looser = ['day', 'week', 'month'].some(k => (sf.limits[k] && (!next[k] || next[k] > sf.limits[k])));
        if (looser) { sf.pending = { limits: next, at: iso(now() + DAY) }; return ok({ ok: true, pending: sf.pending }, { dirty: true }); }
        sf.limits = next; sf.pending = null;
        return ok({ ok: true }, { dirty: true });
      }

      // ---------------- app & notifications ----------------
      if (p === '/api/app/installed' && M === 'POST') {
        const u = await currentUser(db, req.userToken);
        const plat = str(b.platform, 20);
        if (u && !db.installs.some(i => i.userId === u.id)) db.installs.push({ userId: u.id, at: iso(now()), platform: plat });
        else if (!u) { if (throttle('inst:' + req.ip, 3, DAY)) return ok({ ok: true }); db.installs.push({ userId: null, at: iso(now()), platform: plat }); }
        if (db.installs.length > 20000) db.installs.splice(0, 1000);
        return ok({ ok: true }, { dirty: true });
      }
      if (p === '/api/push/key' && M === 'GET') return ok({ key: h.vapidPublic || null });
      if (p === '/api/push/subscribe' && M === 'POST') {
        const u = await currentUser(db, req.userToken);
        const sub = b.subscription; const ep = str(sub?.endpoint, 600);
        if (!/^https:\/\//.test(ep) || !sub.keys?.p256dh || !sub.keys?.auth) return err(400, 'Bad subscription.');
        db.pushSubs = db.pushSubs.filter(x => x.endpoint !== ep);
        db.pushSubs.push({ endpoint: ep, keys: { p256dh: str(sub.keys.p256dh, 200), auth: str(sub.keys.auth, 100) }, userId: u ? u.id : null, at: iso(now()), consent: true });
        if (db.pushSubs.length > 50000) db.pushSubs.splice(0, 1000);
        return ok({ ok: true }, { dirty: true });
      }
      if (p === '/api/push/unsubscribe' && M === 'POST') { const ep = str(b.endpoint, 600); db.pushSubs = db.pushSubs.filter(x => x.endpoint !== ep); return ok({ ok: true }, { dirty: true }); }

      // ---------------- card payments (DNA Payments) ----------------
      if (p === '/api/pay/card' && M === 'POST') {
        const u = await currentUser(db, req.userToken); if (!u) return err(401, 'Please log in.');
        if (!cardLive(s)) return err(400, 'Card payments aren\u2019t switched on yet – please pay by bank transfer.');
        const o = db.orders.find(x => x.id === str(b.orderId, 20) && x.userId === u.id && x.status === 'pending');
        if (!o) return err(404, 'Order not found or already paid.');
        if (o.cardOnly || o.cardIntent) o.expiresAt = iso(Math.max(Date.parse(o.expiresAt) || 0, now() + CARD_HOLD));
        if (o.bankDisc) { undoBankDisc(o); o.cardNoDisc = true; } // the bank-transfer saving doesn't apply to card payments
        if (cardProvider(s) === 'cashflows') {
          // retrying: first make sure an earlier attempt didn't already go through
          const prevCf = o.cf && !(o.cfJobs && o.cfJobs.length) ? o.cf : null;
          if (o.cf || (o.cfJobs && o.cfJobs.length)) { const pr = await cfApply(db, o); if (pr.state === 'paid') return ok({ paid: true, ref: o.ref }, { dirty: true }); }
          try { const r = await h.cfStart({ order: o, user: u, origin: (s.siteUrl || req.origin || '').replace(/\/+$/, ''), cfg: await cfConfig(db) }); o.cf = { jobRef: r.jobRef, payRef: r.payRef, at: iso(now()) }; o.cfJobs = [...(o.cfJobs || (prevCf ? [prevCf] : [])), o.cf].slice(-8); return ok({ redirect: r.redirect }, { dirty: true }); }
          catch (e) { console.warn('Cashflows start failed:', e.message); return err(502, 'Card payment couldn\u2019t start – please try again or pay by bank transfer.'); }
        }
        try { return ok(await h.dnaStart({ order: o, user: u, origin: (s.siteUrl || req.origin || '').replace(/\/+$/, ''), cfg: await dnaConfig(db) }), { dirty: true }); }
        catch (e) { return err(502, 'Card payment couldn\u2019t start – please try again or pay by bank transfer.'); }
      }
      if (p === '/api/pay/failed' && M === 'POST') {
        const u = await currentUser(db, req.userToken); if (!u) return err(401, 'Please log in.');
        const tu = (db.topups || []).find(x => x.ref === str(b.ref, 20) && x.userId === u.id);
        if (tu) { if (tu.status === 'pending' && tu.method === 'card') { const r = tu.cf || tu.cfJobs ? await cfApplyTopup(db, tu) : { state: 'pending' }; if (r.state !== 'paid' && tu.status === 'pending') { tu.status = 'cancelled'; tu.closedAt = iso(now()); } } return ok({ status: tu.status, topup: true, items: [] }, { dirty: true }); }
        const o = db.orders.find(x => x.ref === str(b.ref, 20) && x.userId === u.id); if (!o) return err(404, 'Order not found.');
        if (o.status === 'confirmed') return ok({ status: 'confirmed' });
        const released = o.cardOnly && !(o.card && o.card.verified) ? (failOrder(db, o, 'card-abandoned') || (o.status === 'cancelled' && /^card-/.test(o.cancelReason || ''))) : false;
        return ok({ status: o.status, released, cardOnly: !!o.cardOnly, items: o.items.map(i => ({ compId: i.compId, qty: i.paidQty || i.qty })) }, { dirty: true });
      }
      if (p === '/api/pay/cashflows/callback' && M === 'POST') {
        const jr0 = str(b.paymentJobReference, 40), tu0 = jr0 && (db.topups || []).find(x => (x.cfJobs || (x.cf ? [x.cf] : [])).some(j => j.jobRef === jr0));
        if (tu0) { const jb = (tu0.cfJobs || [tu0.cf]).find(j => j.jobRef === jr0); if (b.paymentReference && jb && !jb.payRef) jb.payRef = str(b.paymentReference, 40); await cfApplyTopup(db, tu0); return ok({ paymentJobReference: jr0, paymentReference: str(b.paymentReference, 40) }, { dirty: true }); }
        const jr = str(b.paymentJobReference, 40), o = jr && db.orders.find(x => (x.cfJobs || (x.cf ? [x.cf] : [])).some(j => j.jobRef === jr));
        if (o) { const jb = (o.cfJobs || [o.cf]).find(j => j.jobRef === jr); if (b.paymentReference && jb && !jb.payRef) jb.payRef = str(b.paymentReference, 40); await cfApply(db, o); }
        return ok({ paymentJobReference: jr, paymentReference: str(b.paymentReference, 40) }, { dirty: true });
      }
      if (p === '/api/pay/check' && M === 'POST') {
        const u = await currentUser(db, req.userToken); if (!u) return err(401, 'Please log in.');
        const tu = (db.topups || []).find(x => x.ref === str(b.ref, 20) && x.userId === u.id);
        if (tu) { const r = tu.cf || tu.cfJobs ? await cfApplyTopup(db, tu) : { state: tu.status === 'confirmed' ? 'paid' : 'pending' }; return ok({ state: r.state, status: tu.status, topup: true, amount: tu.amount, bonus: tu.bonus }, { dirty: true }); }
        const o = db.orders.find(x => x.ref === str(b.ref, 20) && x.userId === u.id); if (!o) return err(404, 'Order not found.');
        const r = await cfApply(db, o); return ok({ state: r.state, status: o.status }, { dirty: true });
      }
      if (p === '/api/pay/dna/callback' && M === 'POST') {
        const o = db.orders.find(x => x.ref === str(b.invoiceId, 20));
        if (!o) { const tu = (db.topups || []).find(x => x.ref === str(b.invoiceId, 20));
          if (tu && tu.status === 'pending' && h.dnaVerify && await h.dnaVerify(b, { ref: tu.ref, total: tu.amount, due: tu.amount }, await dnaConfig(db))) tuCredit(db, tu, 'DNA Payments');
          return ok({ ok: true }, { dirty: true }); }
        if (o.status === 'confirmed' && o.card && o.card.verified) return ok({ ok: true }); // already paid – ignore repeats
        const tid = str(b.id, 80), reused = tid && db.orders.some(x => x !== o && x.card && x.card.id === tid && x.card.verified);
        o.card = { reported: !!(b.success === true || b.success === 'true'), at: iso(now()), id: tid, amount: Number(b.amount) || 0, message: str(b.message, 200), code: b.errorCode ?? null };
        if (reused) { o.card.problem = 'This DNA transaction ID was already used on another order'; return ok({ ok: true }, { dirty: true }); }
        const cfg = await dnaConfig(db), signed = h.dnaSigned ? await h.dnaSigned(b, cfg) : false;
        // declined / failed: release the tickets straight away (only on a genuine, signed result from DNA)
        if (!o.card.reported) { if (signed && o.status === 'pending') { if (o.cardOnly) failOrder(db, o, 'card-declined'); else { const u = o.userId && db.users.find(x => x.id === o.userId); if (u) pushTo(db, x => x.userId === u.id, { title: '❌ Card payment unsuccessful', body: `Your card payment for ${o.ref} didn't go through – you can still pay by bank transfer before your tickets expire.`, url: '/#account-tickets' }); } } return ok({ ok: true }, { dirty: true }); }
        // a success arriving after we released the order (e.g. the customer closed the page) – take it back if the tickets are still free
        if (o.status === 'cancelled' && /^card-/.test(o.cancelReason || '')) o.status = 'expired';
        if (!['pending', 'expired'].includes(o.status)) { o.card.problem = `Payment arrived but the order is ${o.status} – check in DNA and refund or reopen`; return ok({ ok: true }, { dirty: true }); }
        if (o.card.reported && h.dnaVerify && await h.dnaVerify(b, o, cfg)) {
          if (o.status === 'pending' || o.status === 'expired') { if (o.status === 'expired') { const e = reallocate(db, o); if (e) { o.card.problem = e; return ok({ ok: true }, { dirty: true }); } } clearStrike(db, o); o.status = 'confirmed'; o.confirmedAt = iso(now()); o.confirmedBy = 'DNA Payments'; const cu = db.users.find(x => x.id === o.userId); if (cu) emailConfirmed(db, cu, o); settleInstant(db); jackpotSweep(db); }
          o.card.verified = true;
        }
        return ok({ ok: true }, { dirty: true });
      }

      // ---------------- checkout ----------------
      if (p === '/api/checkout' && M === 'POST') {
        const u = await currentUser(db, req.userToken); if (!u) return err(401, 'Please log in or register to check out.');
        const sf = applyPendingLimits(u);
        if (strikeBan(u)) return err(403, `${Math.max(1, Number(s.strikeLimit) || 5)} orders weren’t paid in time, so new entries are paused until ${new Date(u.strikeBanUntil).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'Europe/London' })}.`, { strikeBan: u.strikeBanUntil });
        if (sf.excludedUntil && Date.parse(sf.excludedUntil) > now()) return err(403, `You've taken a break from playing until ${new Date(sf.excludedUntil).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}. You can't enter until then.`, { excluded: true });
        const raw = Array.isArray(b.items) ? b.items.slice(0, 30) : [];
        const merged = new Map(), pickMap = new Map(), goldQ = new Map();
        for (const it of raw) {
          const q = int(it.qty); if (!(q >= 1)) return err(400, 'Basket quantities must be at least 1.');
          const id = String(it.compId); merged.set(id, (merged.get(id) || 0) + q); if (it.golden) goldQ.set(id, (goldQ.get(id) || 0) + q);
          if (Array.isArray(it.tickets) && it.tickets.length) pickMap.set(id, (pickMap.get(id) || []).concat(it.tickets.slice(0, 1000).map(int)));
        }
        if (!merged.size) return err(400, 'Your basket is empty.');
        const paid = [], free = [];
        for (const [compId, qty] of merged) {
          const c = db.comps.find(x => x.id === compId);
          if (!c || c.status !== 'live') return err(400, `${c ? c.title : 'A competition in your basket'} is no longer open.`, { compId });
          if (c.auto) return err(400, `${c.title} is automatic – make a paid entry this ${c.eliteMonth ? 'month' : 'week'} and you're in.`, { compId });
          if (c.membersOnly && !(s.clubOn && memberActive(db, u))) return err(403, `${c.title} is for ${s.clubName || 'Elite Club'} members only.`, { compId, membersOnly: true });
          if (c.appOnly && !req.app) return err(403, `${c.title} is an app-exclusive competition – download our app to enter.`, { compId, appOnly: true });
          if (c.eligibility === 'kent' && !(h.kent && h.kent.has(u.address.town))) return err(403, `${c.title} is only open to people living in Kent. Your account town is ${u.address.town}.`, { compId });
          const have = userHeld(db, u.id, c.id);
          if (c.maxPerPerson && have + qty > c.maxPerPerson) return err(400, `${c.title}: limit is ${c.maxPerPerson} per person${have ? ` – you already have ${have}` : ''}.`, { compId });
          const st = stats(db, c);
          if (st.available !== null && qty > st.available) return err(409, st.available ? `${c.title}: only ${st.available} tickets left.` : `${c.title} has no tickets left.`, { compId });
          let picks = null;
          if (pickMap.has(compId)) {
            if (c.ticketMode !== 'pick' || unl(c) || (c.instant || []).length) return err(400, `${c.title}: ticket numbers are allocated at random.`, { compId });
            picks = pickMap.get(compId);
            if (picks.length > qty || new Set(picks).size !== picks.length || picks.some(t => !(t >= 1 && t <= c.totalTickets))) return err(400, `${c.title}: please check your chosen numbers.`, { compId });
            const held = holdings(db, c.id); const gone = picks.filter(t => held.has(t));
            if (gone.length) return err(409, `${c.title}: ticket${gone.length > 1 ? 's' : ''} #${gone.slice(0, 5).join(', #')} ${gone.length > 1 ? 'have' : 'has'} just been taken – please pick another.`, { compId, taken: gone });
          }
          let bonus = c.type === 'paid' ? bundleBonus(c, qty) : 0;
          { const F = activeFlash(db, c); if (F && F.kind === 'bogo') bonus += Math.floor(qty / F.buy) * F.free; }
          if (bonus) { if (c.maxPerPerson) bonus = Math.min(bonus, c.maxPerPerson - have - qty); if (st.available !== null) bonus = Math.min(bonus, st.available - qty); bonus = Math.max(0, bonus); }
          const gq = Math.min(qty, goldQ.get(compId) || 0);
          if (gq && !goldOn(c)) return err(400, `${c.title} doesn’t have golden tickets any more – please re-add your tickets.`, { compId });
          if (c.type === 'free') free.push({ c, qty, picks, bonus });
          else if (!gq) paid.push({ c, qty, picks, bonus });
          else { // split into a standard line and a ✨ golden line (bonus tickets follow the standard line, or the golden one if it's all golden)
            if (qty - gq) paid.push({ c, qty: qty - gq, picks, bonus });
            paid.push({ c, qty: gq, picks: null, bonus: qty - gq ? 0 : bonus, golden: true });
          }
        }
        const PR = priceLines(db, u, paid, b.promo);
        if (b.promo && PR.promoError) return err(400, PR.promoError, { promo: true });
        if (b.quote) return ok({ lines: PR.lines.map(l => ({ compId: l.c.id, qty: l.qty, bonus: l.bonus, gross: l.gross, disc: l.disc, golden: !!l.golden })), subtotal: PR.subtotal, flashDisc: PR.flashDisc || 0, discount: PR.discount, total: PR.total, promo: PR.promo, credit: Math.min(ensureWallet(u).credit, PR.total), cash: u.balance || 0, bankPct: Math.max(0, Number(s.bankDiscount) || 0) });
        { const grossPaid = paid.reduce((a, x) => a + unitOf(x) * x.qty, 0); if (s.minSpend > 0 && paid.length && grossPaid < s.minSpend) return err(400, `The minimum spend is ${gbp(s.minSpend)} per order – add ${gbp(s.minSpend - grossPaid)} more to check out.`, { minSpend: s.minSpend, short: s.minSpend - grossPaid }); }
        const spend = PR.total;
        if (spend) for (const [k, ms, label] of [['day', DAY, 'daily'], ['week', 7 * DAY, 'weekly'], ['month', 30 * DAY, 'monthly']]) {
          const lim = sf.limits[k]; if (!lim) continue;
          const used = spentSince(db, u, ms);
          if (used + spend > lim) return err(403, `This would take you over your ${label} spend limit of ${gbp(lim)} (you've spent ${gbp(used)}). You can change limits in Safe Play.`, { limit: true });
        }
        const mk = list => list.map(({ c, qty, picks, bonus, disc, golden }) => {
          let tickets = allocate(db, c, qty, picks);
          if (bonus && tickets) { const tmp = { status: 'pending', items: [{ compId: c.id, qty, tickets }] }; db.orders.push(tmp); const extra = allocate(db, c, bonus, null); db.orders.pop(); if (extra) tickets = tickets.concat(extra).sort((a, z) => a - z); else bonus = 0; }
          const unit = unitOf({ c, golden });
          return { compId: c.id, title: c.title, qty: qty + (bonus || 0), paidQty: qty, bonus: bonus || 0, unit, gross: unit * qty, amount: unit * qty - (disc || 0), tickets, ...(golden && goldOn(c) ? { golden: true } : {}) };
        });
        const out = {};
        const iwLines = PR.lines.filter(x => hasIW(x.c) && x.c.type !== 'free');
        if (iwLines.length && !cardLive(s)) return err(400, `${iwLines[0].c.title} has instant wins – these open as soon as card payments go live. Remove it from your basket to check out.`, { compId: iwLines[0].c.id, iwFrozen: true });
        if (paid.length && !bankOn(s) && !cardLive(s)) { const cover = (b.useCredit !== false ? ensureWallet(u).credit || 0 : 0) + (b.useCash !== false ? u.balance || 0 : 0); if (PR.total > cover) return err(400, 'Payments are paused for a moment – please try again shortly.'); }
        if (paid.length) {
          const cardOnly = iwLines.length > 0;
          const o = { id: newId(), ref: newRef(db), userId: u.id, source: 'online', status: 'pending', items: [], total: 0, createdAt: iso(now()),
            expiresAt: iso(now() + (cardOnly || (b.method === 'card' && s.cardPayments) ? CARD_HOLD : (Number(s.reservationHours) || 48) * HOUR)) };
          if (cardOnly) o.cardOnly = true;
          if (!cardOnly && (b.method === 'card' || !bankOn(s)) && cardLive(s)) { o.cardIntent = true; o.expiresAt = iso(now() + CARD_HOLD); } // chose to pay by card: no bank-transfer email
          db.orders.push(o); // push first so allocation sees earlier items of this order
          for (const x of PR.lines) { const [it] = mk([x]); o.items.push(it); }
          o.total = o.items.reduce((a, i) => a + i.amount, 0); o.due = o.total; ensureWallet(u);
          if (PR.discount) { o.subtotal = PR.subtotal; o.discount = PR.discount; o.promo = PR.promo ? PR.promo.code : null; if (PR.flashDisc) o.flashDisc = PR.flashDisc; }
          { const fl = PR.lines.find(l => l.flash) || paid.find(x => { const F = activeFlash(db, x.c); return F && F.kind === 'bogo'; }); if (fl) o.flashId = fl.flash || activeFlash(db, fl.c).id; }
          if (b.useCredit !== false && u.credit > 0) { const use = Math.min(u.credit, o.total); o.credit = use; o.due = o.total - use; addCredit(u, -use, 'spent', `Used on order ${o.ref}`); }
          if (b.useCash !== false && u.balance > 0 && o.due > 0) { const use = Math.min(u.balance, o.due); o.cash = use; o.due -= use; credit(u, -use, 'spent', `Used on order ${o.ref}`); }
          if (!o.cardOnly && !o.cardIntent) applyBankDisc(s, o);
          if (!o.cardOnly && !o.cardIntent && s.uniquePence && o.due > 100 && db.orders.some(x => x !== o && x.status === 'pending' && (x.due ?? x.total) === o.due)) { for (let pp = 1; pp <= 9; pp++) { const v = o.due - pp; if (!db.orders.some(x => x !== o && x.status === 'pending' && (x.due ?? x.total) === v)) { o.due = v; o.total -= pp; o.pennyOff = pp; const li = o.items[o.items.length - 1]; li.amount -= pp; break; } } }
          if (o.due === 0) { o.status = 'confirmed'; o.confirmedAt = iso(now()); o.confirmedBy = 'credit'; delete o.expiresAt; emailConfirmed(db, u, o); jackpotSweep(db); out.paidByCredit = orderView(o); }
          else if (o.cardOnly) out.pending = { ...orderView(o, db), cardOnly: true };
          else if (o.cardIntent) { out.pending = orderView(o, db); const of = makeOffer(db, o, u); if (of) out.offer = of; }
          else { emailPending(db, u, o); out.pending = { ...orderView(o, db), bank: bankOf(s) }; const of = makeOffer(db, o, u); if (of) out.offer = of; }
        }
        if (free.length) {
          const o = { id: newId(), ref: newRef(db), userId: u.id, source: 'free', status: 'confirmed', items: [], total: 0, createdAt: iso(now()), confirmedAt: iso(now()) };
          db.orders.push(o);
          for (const x of free) { const [it] = mk([x]); o.items.push(it); }
          emailConfirmed(db, u, o);
          out.free = orderView(o);
        }
        for (const { c } of [...paid, ...free]) refreshComp(db, c);
        return ok(out, { status: 201, dirty: true });
      }

      // ---------------- admin auth ----------------
      if (p === '/api/admin/login' && M === 'POST') {
        if (throttle('al:' + req.ip, 10, 15 * 60e3)) return err(429, 'Too many attempts from this connection. Wait 15 minutes.');
        const email = str(b.email, 120).toLowerCase();
        const a = db.admins.find(x => x.email === email && !x.disabled);
        if (a && a.lockedUntil && Date.parse(a.lockedUntil) > now()) return err(423, 'This account is locked after too many failed attempts. Try again later.');
        const good = a ? await h.verify(String(b.password || ''), a.pass) : (await h.hash('x'), false);
        if (!good) {
          if (a) { a.failed = (a.failed || 0) + 1; if (a.failed >= 5) { a.lockedUntil = iso(now() + 30 * 60e3); a.failed = 0; audit(db, a, 'account locked', '5 failed logins', req.ip); } }
          audit(db, a || { email }, 'login failed', '', req.ip);
          const r = err(401, 'Wrong email or password.'); r.dirty = true; return r;
        }
        if (a.totp) {
          if (!b.code) return err(401, 'Enter the 6-digit code from your authenticator app.', { need2fa: true });
          if (!(await h.totpVerify(a.totp, String(b.code)))) { audit(db, a, 'login failed', 'bad 2FA code', req.ip); return err(401, 'That code is wrong or expired.', { need2fa: true }); }
        }
        a.failed = 0; a.lockedUntil = null; a.lastLogin = iso(now());
        const token = hex(32);
        db.adminSessions.push({ hash: await h.sha(token), adminId: a.id, created: now(), exp: now() + 12 * HOUR, idle: now() + 2 * HOUR, ip: req.ip, ua: str(req.ua, 160) });
        audit(db, a, 'login', '', req.ip);
        return ok({ admin: { email: a.email, name: a.name, twoFactor: !!a.totp, role: roleOf(a), mustChange: !!a.mustChange } }, { setAdmin: token, dirty: true });
      }

      if (p.startsWith('/api/admin/')) {
        const ctx = await currentAdmin(db, req.adminToken);
        if (!ctx) { const r = err(401, 'Please sign in.'); r.setAdmin = ''; return r; }
        const r = await staffGate(db, req, ctx);
        r.dirty = true; // idle timer refreshed
        return r;
      }
      return err(404, 'Not found');
    }

    // ---------------- staff roles ----------------
    // owner: everything + staff accounts · admin: everything but staff accounts
    // employee: runs comps, draws, live, chat, customers – no money (optional: confirm payments) · viewer: look only, no money
    const ROLES = ['owner', 'admin', 'employee', 'viewer'];
    const roleOf = a => ROLES.includes(a.role) ? a.role : 'owner';
    const seesMoney = a => ['owner', 'admin'].includes(roleOf(a));
    function permsOf(a) { const r = roleOf(a), fin = seesMoney(a);
      return { role: r, money: fin, staff: r === 'owner', audit: fin, settings: fin, payouts: fin, orders: fin || (r === 'employee' && !!a.canPay) || (r === 'viewer' && !!a.canPay), write: r !== 'viewer', canPay: !!a.canPay }; }
    const MONEY_KEYS = new Set(['balance', 'credit', 'ledger', 'payout', 'withdrawals', 'idDocs', 'spent', 'spend', 'revenue', 'cashback', 'owed', 'creditOut', 'rewards', 'refReward', 'refRewardMin', 'amount', 'value', 'total', 'due']);
    const stripMoney = (v, keep) => Array.isArray(v) ? v.map(x => stripMoney(x, keep)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k]) => !MONEY_KEYS.has(k) || (keep && keep.has(k))).map(([k, x]) => [k, stripMoney(x, keep)])) : v;
    async function staffGate(db, req, ctx) {
      const { admin } = ctx, p = req.path, M = req.method, P = permsOf(admin);
      const own = /^\/api\/admin\/(me|logout|logout-all|password|2fa\/(setup|enable|disable))$/.test(p);
      const no = msg => { audit(db, admin, 'blocked', `${M} ${p}`, req.ip); return err(403, msg || 'Your staff account doesn’t have access to this. Ask the owner.'); };
      if (admin.mustChange && !own) return err(403, 'Please choose a new password first.', { mustChange: true });
      if (!own) {
        if (!P.write && M !== 'GET') return no('Your account is view-only.');
        if (/^\/api\/admin\/staff/.test(p) && !P.staff) return no('Only the owner can manage staff accounts.');
        if (/^\/api\/admin\/audit/.test(p) && !P.audit) return no();
        if (/^\/api\/admin\/import/.test(p) && !P.staff) return no('Only the owner can import customers.');
        if (!P.money) {
          if (/^\/api\/admin\/(withdrawals|levels|emails|refrewards|promos|jackpot|marketing|instantpay|analytics|boosts|topups|insights|daily-game)/.test(p)) return no();
          if (p === '/api/admin/settings' && M !== 'GET') return no();
          if (/^\/api\/admin\/users\/[a-f0-9]{16}\/(credit|iddoc|identity|payout)/.test(p)) return no();
          if (/\/donation$/.test(p)) return no();
          if (/\/boost$/.test(p)) return no();
          if (/^\/api\/admin\/(orders|statement)/.test(p) && !P.orders) return no();
          if (p === '/api/admin/export/summary') return no();
          if (/^\/api\/admin\/board\/award/.test(p)) return no('Only the owner or an admin can award the prize.');
        }
      }
      if (!P.money && p === '/api/admin/dashboard' && M === 'GET') return ok(staffDashboard(db));
      const r = await adminRoute(db, req, ctx);
      if (P.money || r.status !== 200) return r;
      if (p === '/api/admin/settings' && M === 'GET') r.body = { categories: r.body.categories, siteName: r.body.siteName };
      else if (/^\/api\/admin\/comps\/[a-f0-9]{16}\/stats$/.test(p)) r.body = { ...stripMoney(r.body), top: r.body.top.map(({ spent, ...x }) => x), total: r.body.total };
      else if (/^\/api\/admin\/users/.test(p) || /^\/api\/admin\/board/.test(p)) r.body = stripMoney(r.body, P.orders && /^\/api\/admin\/users\/[a-f0-9]{16}$/.test(p) ? new Set(['total', 'due', 'credit']) : null);
      if (r.body && r.body.user) { delete r.body.user.safe; }
      return r;
    }
    function staffDashboard(db) {
      const t = now(), d0 = new Date(t); d0.setHours(0, 0, 0, 0); const today = d0.getTime();
      const full = dashboard(db);
      return { staff: true, pending: { count: full.pending.count }, live: full.live, app: full.app, ordersToday: full.ordersToday, users: full.users,
        comps: full.comps.map(({ revenue, ...c }) => c), todo: { chat: 0 } };
    }

    // ---------------- admin routes ----------------
    async function adminRoute(db, req, { admin, session }) {
      const { method: M, path: p } = req; const b = req.body || {}; const s = db.settings; let m;
      const log = (action, detail) => audit(db, admin, action, detail, req.ip);

      if (p === '/api/admin/me' && M === 'GET') return ok({ id: admin.id, perms: permsOf(admin), mustChange: !!admin.mustChange, email: admin.email, name: admin.name, twoFactor: !!admin.totp, supports2fa: !!h.supports2fa, sessions: db.adminSessions.filter(x => x.adminId === admin.id).length });
      if (p === '/api/admin/logout' && M === 'POST') { db.adminSessions = db.adminSessions.filter(x => x !== session); log('logout'); return ok({ ok: true }, { setAdmin: '' }); }
      if (p === '/api/admin/logout-all' && M === 'POST') { db.adminSessions = db.adminSessions.filter(x => x.adminId !== admin.id); log('signed out all sessions'); return ok({ ok: true }, { setAdmin: '' }); }
      if (p === '/api/admin/password' && M === 'POST') {
        if (!(await h.verify(String(b.current || ''), admin.pass))) return err(400, 'Current password is wrong.');
        const nx = String(b.next || '');
        if (nx.length < 12 || !/[A-Za-z]/.test(nx) || !/\d/.test(nx)) return err(400, 'Use at least 12 characters with letters and numbers.');
        if (await h.verify(nx, admin.pass)) return err(400, 'Choose a different password from the current one.');
        admin.pass = await h.hash(nx); admin.mustChange = false;
        db.adminSessions = db.adminSessions.filter(x => x.adminId !== admin.id || x === session);
        log('changed password'); return ok({ ok: true });
      }
      // ---- staff accounts (owner only – enforced in staffGate) ----
      const staffView = a => ({ id: a.id, email: a.email, name: a.name || '', role: roleOf(a), canPay: !!a.canPay, disabled: !!a.disabled, twoFactor: !!a.totp, lastLogin: a.lastLogin || null, createdAt: a.createdAt || null, mustChange: !!a.mustChange, me: a.id === admin.id });
      const tempPass = () => { const A = 'abcdefghjkmnpqrstuvwxyz', D = '23456789'; let x = ''; for (let i = 0; i < 10; i++) x += A[h.randInt(A.length)]; return x.slice(0, 5) + '-' + D[h.randInt(8)] + D[h.randInt(8)] + '-' + x.slice(5) + D[h.randInt(8)]; };
      const owners = () => db.admins.filter(a => roleOf(a) === 'owner' && !a.disabled);
      if (p === '/api/admin/staff' && M === 'GET') return ok({ staff: db.admins.map(staffView), roles: ROLES });
      if (p === '/api/admin/staff' && M === 'POST') {
        const email = str(b.email, 120).toLowerCase(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return err(400, 'Enter a valid email address.');
        if (db.admins.some(a => a.email === email)) return err(409, 'There’s already a staff account with that email.');
        const role = ROLES.includes(b.role) ? b.role : 'employee', pw = tempPass();
        const a = { id: newId(), email, name: str(b.name, 60) || email.split('@')[0], role, canPay: !!b.canPay, pass: await h.hash(pw), totp: null, createdAt: iso(now()), createdBy: admin.email, mustChange: true };
        db.admins.push(a); log('added staff account', `${email} as ${role}${a.canPay ? ' (can confirm payments)' : ''}`);
        return ok({ staff: staffView(a), tempPassword: pw });
      }
      if ((m = /^\/api\/admin\/staff\/([a-f0-9]{16})(\/reset)?$/.exec(p)) && M === 'POST') {
        const a = db.admins.find(x => x.id === m[1]); if (!a) return err(404, 'Staff account not found.');
        if (m[2]) { if (a.id === admin.id) return err(400, 'Use “Change password” for your own account.');
          const pw = tempPass(); a.pass = await h.hash(pw); a.mustChange = true; a.totp = null; a.failed = 0; a.lockedUntil = null; db.adminSessions = db.adminSessions.filter(x => x.adminId !== a.id);
          log('reset staff password', a.email); return ok({ tempPassword: pw }); }
        const role = ROLES.includes(b.role) ? b.role : roleOf(a), disabled = 'disabled' in b ? !!b.disabled : !!a.disabled;
        if (a.id === admin.id && (role !== 'owner' || disabled)) return err(400, 'You can’t remove your own owner access – ask another owner.');
        if (roleOf(a) === 'owner' && (role !== 'owner' || disabled) && owners().length <= 1) return err(400, 'There must always be at least one owner.');
        const was = `${roleOf(a)}${a.canPay ? '+pay' : ''}${a.disabled ? ' (off)' : ''}`;
        a.role = role; a.canPay = 'canPay' in b ? !!b.canPay : !!a.canPay; a.disabled = disabled; if (b.name) a.name = str(b.name, 60);
        if (disabled) db.adminSessions = db.adminSessions.filter(x => x.adminId !== a.id);
        log(disabled ? 'switched off staff account' : 'changed staff access', `${a.email}: ${was} → ${role}${a.canPay ? '+pay' : ''}${disabled ? ' (off)' : ''}`);
        return ok({ staff: staffView(a) });
      }
      if (p === '/api/admin/2fa/setup' && M === 'POST') {
        if (!h.supports2fa) return err(400, 'Two-factor sign-in is available on the live site.');
        admin.totpPending = h.totpSecret();
        return ok({ secret: admin.totpPending, uri: `otpauth://totp/${encodeURIComponent(s.siteName + ':' + admin.email)}?secret=${admin.totpPending}&issuer=${encodeURIComponent(s.siteName)}` });
      }
      if (p === '/api/admin/2fa/enable' && M === 'POST') {
        if (!admin.totpPending || !(await h.totpVerify(admin.totpPending, String(b.code || '')))) return err(400, 'That code is wrong – check the time on your phone and try again.');
        admin.totp = admin.totpPending; delete admin.totpPending; log('enabled 2FA'); return ok({ ok: true });
      }
      if (p === '/api/admin/2fa/disable' && M === 'POST') {
        if (!admin.totp || !(await h.totpVerify(admin.totp, String(b.code || '')))) return err(400, 'Enter a current code to turn off 2FA.');
        admin.totp = null; log('disabled 2FA'); return ok({ ok: true });
      }

      if (p === '/api/admin/dashboard' && M === 'GET') return ok(dashboard(db));
      if (p === '/api/admin/analytics' && M === 'GET') return ok(analytics(db, req.query && req.query.get ? req.query.get('days') : 30));
      if (p === '/api/admin/insights' && M === 'GET') return ok(insights(db));
      if (p === '/api/admin/daily-game/draw' && M === 'POST') { const amount = Math.round(Number(b.amount) || 0); if (!(amount >= 1 && amount <= 100000)) return err(400, 'Enter an amount.'); if (!['cash', 'credit'].includes(b.kind)) return err(400, 'Choose cash or credit.');
        try { const w = dgShareDraw(db, str(b.day, 10), b.kind, amount, admin.email); audit(db, admin, 'dailygame.sharedraw', `${b.day}: ${w.name} won ${gbp(amount)} ${b.kind}`); return ok(w, { dirty: true }); } catch (e) { return err(400, e.message); } }
      if (p === '/api/admin/daily-game' && M === 'GET') { const D = db.dg || {}; return ok({ today: ukDay(now()), week: Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map(d => [d, (db.settings.dgWeek || {})[d] || DG_WEEK[d]])), game: dgGameOf(db.settings, now()), segs: dgSegs(db), days: Object.entries(D).sort((a, z) => z[0].localeCompare(a[0])).slice(0, 14).map(([day, x]) => ({ day, paid: x.paid, tickets: x.tickets, plays: x.plays, wins: x.wins.length, shares: new Set(x.shares).size, doubled: x.doubled || null, drawn: x.drawn || null })) }); }

      // ---- orders ----
      if (p === '/api/admin/orders/remind-info' && M === 'GET') return ok({ siteName: s.siteName, siteUrl: s.siteUrl || '', bank: bankOf(s), hours: s.reservationHours || 12 });
      if ((m = /^\/api\/admin\/orders\/([a-f0-9]{16})\/remind$/.exec(p)) && M === 'POST') {
        const o = db.orders.find(x => x.id === m[1]); if (!o) return err(404, 'Order not found.');
        const via = b.via === 'whatsapp' ? 'whatsapp' : 'email'; o.reminders = o.reminders || [];
        if (via === 'email') { if (o.status !== 'pending') return err(400, 'Only unpaid orders can be chased.'); const u = o.userId && db.users.find(x => x.id === o.userId); if (!u) return err(400, 'No customer email for this order.');
          const due = o.due ?? o.total, left = o.expiresAt ? Math.max(0, Math.round((Date.parse(o.expiresAt) - now()) / 36e5 * 10) / 10) : null;
          queueEmail(db, u.email, `Reminder: your tickets for order ${o.ref} are waiting`, 'remind', wrapEmail(db, 'Your tickets are still reserved ⏳', `${statusBanner('pending')}<p>Hi ${esc(u.first)}, just a friendly reminder – we haven’t received your payment for order <b>${esc(o.ref)}</b> yet.${left !== null ? ` Your tickets are held for about <b>${left} more hour${left === 1 ? '' : 's'}</b>.` : ''}</p><p>Please pay <b>${gbp(due)}</b> using reference <b>${esc(o.ref)}</b>:</p>${bankHtml(db, o.ref, due)}${ticketsBlock(db, o.items, 'pending')}<p style="color:#8f9ac0;font-size:13px">Already paid? Thank you – ignore this email and we’ll confirm your entries as soon as it reaches us.</p>`, { pre: `Pay ${gbp(due)} with reference ${o.ref} to keep your tickets` }));
        }
        o.reminders.push({ at: iso(now()), by: admin.email, via }); log(`chased order by ${via}`, o.ref); return ok({ ok: true, reminders: o.reminders });
      }
      if (p === '/api/admin/marketing' && M === 'GET') {
        const aud = db.users.filter(mkOk).length;
        return ok({ audience: aud, total: db.users.length, importedOff: db.users.filter(u => u.imported && !u.unsubAt && !u.imported.claimedAt && !u.marketing).length, from: s.emailFrom || '', siteName: s.siteName || '', siteUrl: s.siteUrl || '', categories: s.categories || [], clubOn: !!s.clubOn, clubName: s.clubName || 'Elite Club', comps: db.comps.filter(c => ['live', 'scheduled'].includes(c.status)).map(c => { const st = stats(db, c), I = c.instant || []; return { id: c.id, title: c.title, image: c.image, price: c.price, type: c.type, status: c.status, prizes: c.prizes || '', cashAlt: c.cashAlt || 0, endsAt: c.endsAt || null, goLiveAt: c.goLiveAt || null, totalTickets: c.totalTickets || 0, pct: st.pct || 0, featured: !!c.featured, category: c.category || '', iwN: I.reduce((a, P) => a + (P.count || 0), 0), iwValue: I.reduce((a, P) => a + (P.cash || P.value || 0) * (P.count || 0), 0), iwGame: iwGameOf(c), createdAt: c.createdAt || '' }; }),
          campaigns: (db.campaigns || []).slice(0, 30).map(c => ({ id: c.id, kind: c.kind || 'marketing', subject: c.subject, at: c.at, sendAt: c.sendAt || null, audience: c.audience ? audienceLabel(c.audience) : '', by: c.by, total: c.total, sent: c.sent, failed: c.failed, status: c.status })),
          unsubscribed: db.users.filter(u => !u.marketing && (u.unsubAt || u.suppressed)).map(u => ({ id: u.id, name: fullName(u), email: u.email, town: u.address?.town || '', at: u.unsubAt || null, why: u.suppressed || u.unsubWhy || 'link' })).sort((a, z) => String(z.at || '').localeCompare(String(a.at || ''))),
          suppSync: db.suppSync ? { at: db.suppSync.at || null, total: db.suppSync.total || 0, matched: db.suppSync.matched || 0, error: db.suppSync.error || '', wanted: !!db.suppSyncWanted } : (db.suppSyncWanted ? { wanted: true } : null) });
      }
      if (p === '/api/admin/marketing/sync' && M === 'POST') { db.suppSyncWanted = true; log('synced Resend bounces', 'manual sync requested'); return ok({ ok: true }, { dirty: true }); }
      if (p === '/api/admin/marketing/count' && M === 'POST') return ok({ n: audienceOf(db, b.audience || {}).length, label: audienceLabel(b.audience || {}) });
      if ((m = /^\/api\/admin\/marketing\/([a-f0-9]{16})\/cancel$/.exec(p)) && M === 'POST') {
        const c = (db.campaigns || []).find(x => x.id === m[1]); if (!c || c.status !== 'scheduled') return err(400, 'Only scheduled emails can be cancelled.');
        c.status = 'cancelled'; log('cancelled scheduled email', c.subject); return ok({ ok: true });
      }
      if (/^\/api\/admin\/marketing\/(preview|test|send)$/.test(p) && M === 'POST') {
        const subject = str(b.subject, 150).trim(), heading = str(b.heading, 150).trim() || subject, body = text(b.body, 6000).trim(), btnText = str(b.btnText, 40).trim(), btnUrl = str(b.btnUrl, 300).trim();
        const comps = (Array.isArray(b.compIds) ? b.compIds : []).slice(0, 6).map(id => db.comps.find(c => c.id === id)).filter(Boolean);
        if (!subject || (!body && !comps.length)) return err(400, 'Add a subject and a message or at least one competition.');
        if (btnUrl && !/^https:\/\//.test(btnUrl)) return err(400, 'Button link must start with https://');
        const site = (s.siteUrl || '').replace(/\/+$/, '');
        const paras = body.split(/\n{2,}/).map(x => `<p>${esc(x).replace(/\n/g, '<br>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')}</p>`).join('');
        const cards = comps.map(c => { const im = emailImg(db, c.image), link = site ? `${site}/c/${c.id}` : '';
          return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 16px;background:#0f1a44;border:1px solid #2a3a7a;border-radius:14px;overflow:hidden">${im ? `<tr><td><a href="${esc(link || '#')}"><img src="${esc(im)}" width="600" alt="${esc(c.title)}" style="display:block;width:100%;height:auto"></a></td></tr>` : ''}<tr><td style="padding:14px 16px"><div style="font-size:18px;font-weight:800;color:#fff">${esc(c.title)}</div><div style="color:#ffd84d;font-weight:800;margin-top:4px">${c.type === 'free' ? 'FREE to enter' : gbp(c.price) + ' per ticket'}</div>${link ? emailBtn(link, 'ENTER NOW →') : ''}</td></tr></table>`; }).join('');
        const html = unsub => wrapEmail(db, heading, `<p>Hi {{FIRST}},</p>${paras}${cards}${btnText && (btnUrl || site) ? emailBtn(btnUrl || site, esc(btnText)) : ''}`, { pre: str(b.preview, 150) || heading, unsub });
        const m2 = p.split('/').pop();
        if (m2 === 'preview') return ok({ html: html('#').replace(/\{\{FIRST\}\}/g, 'Sam') });
        if (m2 === 'test') { const to = str(b.to, 200).trim() || admin.email; queueEmail(db, to, '[TEST] ' + subject, 'campaign-test', html('#').replace(/\{\{FIRST\}\}/g, 'there')); log('sent test marketing email', subject); return ok({ ok: true, to }); }
        if (!site) return err(400, 'Set your Site address in Settings first (e.g. https://sheppeycomps.co.uk) – it’s needed for images, links and unsubscribe.');
        if (!s.emailFrom) return err(400, 'Set the “From” email in Settings first.');
        db.campaigns = db.campaigns || [];
        const recent = db.campaigns.find(c => c.subject === subject && c.status !== 'cancelled' && now() - Date.parse(c.at) < 10 * 60e3); if (recent) return err(409, 'You sent a campaign with this subject in the last 10 minutes.');
        const A = b.audience && typeof b.audience === 'object' ? { category: str(b.audience.category, 40), area: b.audience.area === 'kent' ? 'kent' : '', activity: ['active30', 'lapsed30', 'never'].includes(b.audience.activity) ? b.audience.activity : 'all', members: !!b.audience.members } : {};
        const aud = audienceOf(db, A);
        if (b.sendAt) { const at = Date.parse(b.sendAt); if (!Number.isFinite(at) || at < now() + 60e3) return err(400, 'Choose a send time in the future.'); if (at > now() + 60 * DAY) return err(400, 'You can schedule up to 60 days ahead.');
          const c = { id: newId(), kind: 'marketing', subject, at: iso(now()), sendAt: iso(at), audience: A, by: admin.email, html: html('{{UNSUB}}'), queue: [], total: aud.length, sent: 0, failed: 0, status: 'scheduled' };
          db.campaigns.unshift(c); if (db.campaigns.length > 50) db.campaigns.length = 50; log('scheduled marketing email', `${subject} for ${b.sendAt} (${audienceLabel(A)})`); return ok({ ok: true, scheduled: c.sendAt, total: aud.length }); }
        const list = aud.map(u => { if (!u.unsubTok) u.unsubTok = hex(12); return { e: u.email, f: u.first, u: `${site}/#unsub-${u.id}-${u.unsubTok}` }; });
        if (!list.length) return err(400, 'Nobody matches that audience yet.');
        const c = { id: newId(), kind: 'marketing', subject, at: iso(now()), audience: A, by: admin.email, html: html('{{UNSUB}}'), queue: list, total: list.length, sent: 0, failed: 0, status: 'sending' };
        db.campaigns.unshift(c); if (db.campaigns.length > 50) db.campaigns.length = 50;
        log('sent marketing email', `${subject} → ${list.length} people (${audienceLabel(A)})`); return ok({ ok: true, total: list.length });
      }
      if (p === '/api/admin/orders' && M === 'GET') {
        const userName = id => { const u = db.users.find(x => x.id === id); return u ? { name: fullName(u), email: u.email, phone: u.phone, town: u.address.town } : null; };
        return ok(db.orders.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(o => ({ ...orderView(o), userId: o.userId, user: o.userId ? userName(o.userId) : { name: entrantOf(db, o).name, town: entrantOf(db, o).town, email: o.postal?.email || '', phone: o.postal?.phone || '' }, confirmedBy: o.confirmedBy || null, reminders: o.reminders || [] })));
      }
      if ((m = /^\/api\/admin\/orders\/([a-f0-9]{16})\/(confirm|cancel|reopen)$/.exec(p)) && M === 'POST') {
        const o = db.orders.find(x => x.id === m[1]); if (!o) return err(404, 'Order not found.');
        const u = o.userId ? db.users.find(x => x.id === o.userId) : null;
        if (m[2] === 'confirm') {
          if (o.status === 'confirmed') return err(400, 'Already confirmed.');
          const e = confirmOrder(db, o, admin.email); if (e) return err(409, e);
          log('confirmed order', `${o.ref} ${gbp(o.total)}`);
        } else if (m[2] === 'cancel') {
          if (o.status === 'confirmed') return err(400, 'Confirmed orders can’t be cancelled here.');
          o.status = 'cancelled'; releaseCredit(db, o, 'cancelled'); log('cancelled order', o.ref); for (const it of o.items) { const cc = db.comps.find(x => x.id === it.compId); if (cc) refreshComp(db, cc); } waitlistAlerts(db);
        } else {
          if (o.status !== 'expired' && o.status !== 'cancelled') return err(400, 'Only expired or cancelled orders can be reopened.');
          const e = reallocate(db, o); if (e) return err(409, e);
          clearStrike(db, o); o.status = 'pending'; o.expiresAt = iso(now() + (Number(s.reservationHours) || 48) * HOUR); if (o.creditBack || o.cashBack) { if (o.creditBack) { o.credit = 0; o.creditBack = false; } if (o.cashBack) { o.cash = 0; o.cashBack = false; } o.due = o.total - (o.credit || 0) - (o.cash || 0); } log('reopened order', o.ref);
        }
        for (const it of o.items) { const c = db.comps.find(x => x.id === it.compId); if (c) refreshComp(db, c); }
        return ok(orderView(o));
      }
      if ((m = /^\/api\/admin\/orders\/([a-f0-9]{16})\/cfcheck$/.exec(p)) && M === 'POST') {
        const o = db.orders.find(x => x.id === m[1]); if (!o) return err(404, 'Order not found.');
        if (!o.cf && !(o.cfJobs && o.cfJobs.length)) return err(400, 'This order has no Cashflows payment on record.');
        const r = await cfApply(db, o); log('re-checked card payment', `${o.ref} → ${r.state}`);
        return ok({ state: r.state, order: orderView(o) }, { dirty: true });
      }
      if (p === '/api/admin/postal' && M === 'POST') {
        const c = db.comps.find(x => x.id === b.compId);
        if (!c || !['live', 'ended'].includes(c.status)) return err(400, 'Choose a competition that is open for entries.');
        const first = str(b.first, 40), last = str(b.last, 40), town = str(b.town, 80), qty = Math.max(1, int(b.qty) || 1);
        if (!first || !last) return err(400, 'Enter the entrant’s first and last name.');
        if (!validTown(town)) return err(400, 'Choose the entrant’s town from the list.');
        if (c.eligibility === 'kent' && !(h.kent && h.kent.has(town))) return err(400, `${c.title} is Kent residents only – ${town} isn’t in Kent.`);
        if (stats(db, c).available !== null && qty > stats(db, c).available) return err(409, 'Not enough tickets left.');
        const email = str(b.email, 120).toLowerCase(); const u = email ? db.users.find(x => x.email === email) : null;
        const tickets = allocate(db, c, qty);
        const o = { id: newId(), ref: newRef(db), userId: u ? u.id : null, source: 'postal', status: 'confirmed', total: 0, createdAt: iso(now()), confirmedAt: iso(now()), confirmedBy: admin.email,
          postal: { first, last, town, email, phone: str(b.phone, 20), address: str(b.address, 200) }, items: [{ compId: c.id, title: c.title, qty, unit: 0, amount: 0, tickets }] };
        db.orders.push(o); refreshComp(db, c);
        if (u) emailConfirmed(db, u, o);
        jackpotSweep(db); log('added postal entry', `${c.title} – ${first} ${last} ×${qty}`);
        return ok(orderView(o));
      }

      // ---- users ----
      if (p === '/api/admin/users' && M === 'GET') {
        return ok(db.users.map(u => {
          const os = db.orders.filter(o => o.userId === u.id);
          const q = st => os.filter(o => o.status === st).reduce((a, o) => a + o.items.reduce((x, i) => x + i.qty, 0), 0);
          return { ...publicUser(u), tags: (u.flags && u.flags.tags) || [], blocked: u.blocked ? { at: u.blocked.at, reason: u.blocked.reason || '' } : null, lastLogin: u.lastLogin || null, imported: u.imported ? { from: u.imported.from, at: u.imported.at, claimedAt: u.imported.claimedAt || null } : null, marketing: !!u.marketing, confirmedTickets: q('confirmed'), pendingTickets: q('pending'), balance: u.balance || 0, credit: u.credit || 0, idStatus: u.idStatus || 'none',
            excluded: !!(u.safe?.excludedUntil && Date.parse(u.safe.excludedUntil) > now()), strikes: liveStrikes(s, u).length, strikeBan: strikeBan(u), app: db.installs.some(i => i.userId === u.id), push: db.pushSubs.some(x => x.userId === u.id),
            spent: os.filter(o => o.status === 'confirmed').reduce((a, o) => a + o.total, 0), owed: os.filter(o => o.status === 'pending').reduce((a, o) => a + o.total, 0), orders: os.length };
        }).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
      }
      if ((m = /^\/api\/admin\/users\/([a-f0-9]{16})\/(reset|verify)$/.exec(p)) && M === 'POST') {
        const u = db.users.find(x => x.id === m[1]); if (!u) return err(404, 'Customer not found.');
        if (m[2] === 'verify') { u.verified = true; delete u.verifyHash; delete u.verifyExp; log('marked email verified', `${u.first} ${u.last}`); return ok({ ok: true }); }
        if (!u.pass && u.imported) { const t = await makeToken(u, 'reset', 7 * DAY), link = linkFor(req, db, 'claim-' + t); await claimEmail(db, req, u, t); log('re-sent welcome link', `${u.first} ${u.last}`); return ok({ link, email: u.email, phone: u.phone }); }
        const t = await makeToken(u, 'reset', 24 * HOUR), link = linkFor(req, db, 'reset-' + t);
        emailReset(db, u, link); log('sent password reset', `${u.first} ${u.last}`);
        return ok({ link, email: u.email, phone: u.phone });
      }
      if ((m = /^\/api\/admin\/users\/([a-f0-9]{16})\/flags$/.exec(p)) && M === 'POST') {
        const u = db.users.find(x => x.id === m[1]); if (!u) return err(404, 'Customer not found.');
        const tags = (Array.isArray(b.tags) ? b.tags : []).map(x => str(x, 30)).filter(Boolean).slice(0, 8); u.flags = { tags, note: str(b.note || '', 500), by: admin.email, at: iso(now()) };
        log('updated customer flags', `${fullName(u)}: ${tags.join(', ') || '(none)'}`); return ok({ flags: u.flags });
      }
      if ((m = /^\/api\/admin\/users\/([a-f0-9]{16})\/member$/.exec(p)) && M === 'POST') {
        const u = db.users.find(x => x.id === m[1]); if (!u) return err(404, 'Customer not found.');
        if (b.off) { u.member = null; log('ended membership', fullName(u)); return ok({ member: null }); }
        const months = Math.max(1, Math.min(24, int(b.months) || 1)), base = memberActive(db, u) ? Date.parse(u.member.until) : now(), d = new Date(base); d.setUTCMonth(d.getUTCMonth() + months);
        u.member = { since: u.member?.since || iso(now()), until: iso(d.getTime()), by: admin.email }; log('added membership', `${fullName(u)} +${months} month${months > 1 ? 's' : ''} → ${u.member.until.slice(0, 10)}`); return ok({ member: u.member });
      }
      if (p === '/api/admin/import-email-preview' && M === 'POST') {
        const src = str(b.source, 60) || 'Kent Competitions';
        return ok({ html: wrapEmail(db, str(b.heading, 100) || 'Welcome to Sheppey Elite Raffles! 🎉', claimBody(db, null, src, text(b.intro, 3000).trim()).replace('{{FIRST}}', 'Sam') + emailBtn('#', 'SET MY PASSWORD →') + `<p style="color:#8f9ac0;font-size:13px;text-align:center">This link works for 30 days. As a ${esc(src)} customer you’ll also get our news and offers by email – you can unsubscribe at any time. Don’t want an account with us? Just reply and we’ll delete your details.</p>`, { unsub: '#' }), defaultIntro: s.importIntro || IMPORT_INTRO(src) });
      }
      if (p === '/api/admin/import/marketing' && M === 'POST') {
        // imported customers who haven't unsubscribed or unticked the box when moving over
        const L = db.users.filter(u => u.imported && !u.unsubAt && !u.imported.claimedAt && !u.marketing);
        if (b.dryRun) return ok({ count: L.length });
        for (const u of L) { u.marketing = true; u.marketingSource = `existing ${u.imported.from} customer (soft opt-in) – told in welcome email, unsubscribe in every email`; }
        log('added imported customers to marketing', `${L.length} customers`); return ok({ count: L.length });
      }
      if (p === '/api/admin/import-users' && M === 'POST') {
        const rows = Array.isArray(b.rows) ? b.rows.slice(0, 20000) : []; if (!rows.length) return err(400, 'No customers in that file.');
        const src = str(b.source, 60) || 'Kent Competitions', dry = !!b.dryRun, out = { added: 0, existing: 0, existingPhone: 0, dupPhone: 0, dupPerson: 0, notKent: 0, outsideKent: 0, invalid: 0, credit: 0, emailed: 0, sample: [] };
        const regPhones = new Set(db.users.map(u => normPhone(u.phone)).filter(Boolean)), filePhones = new Set();
        const pKey = (f, l, pc) => `${String(f || '').trim().toLowerCase()}|${String(l || '').trim().toLowerCase()}|${String(pc || '').replace(/\s+/g, '').toLowerCase()}`, people = new Set(db.users.filter(u => u.address?.postcode).map(u => pKey(u.first, u.last, u.address.postcode)));
        const emails = new Set(db.users.map(u => u.email)), phones = new Set(db.users.map(u => normPhone(u.phone)).filter(Boolean)), seen = new Set(); const made = [];
        for (const r0 of rows) {
          const r = { email: str(r0.email, 120).trim().toLowerCase(), first: str(r0.first, 40).trim(), last: str(r0.last, 40).trim(), phone: str(r0.phone, 20).trim(), street: str(r0.street, 120).trim(), town: str(r0.town, 60), county: str(r0.county, 60), postcode: str(r0.postcode, 12), joined: str(r0.joined, 30), wallet: Math.max(0, Math.round((parseFloat(r0.wallet) || 0) * 100)), cash: Math.max(0, Math.round((parseFloat(r0.cash) || 0) * 100)) };
          if (!emailOk(r.email) || seen.has(r.email) || isListed(db, r.email, r.phone)) { out.invalid++; continue; } seen.add(r.email);
          const inKent = isKentRow(r); if (!inKent && !b.allowNonKent) { out.notKent++; continue; }
          if (emails.has(r.email)) { out.existing++; continue; }
          const ph = normPhone(r.phone);
          if (ph && regPhones.has(ph)) { out.existingPhone++; continue; } // same mobile as someone already registered – same person
          if (ph && filePhones.has(ph)) { out.dupPhone++; continue; }
          if (r.first && r.last && r.postcode) { const pk = pKey(r.first, r.last, r.postcode); if (people.has(pk)) { out.dupPerson++; continue; } people.add(pk); }
          if (ph) filePhones.add(ph); if (!inKent) out.outsideKent++;
          if (!r.first) r.first = r.email.split('@')[0]; const town = importTown(r.town, r.postcode), phone = ph ? r.phone : '';
          const j = /^(\d{2})-(\d{2})-(\d{4})/.exec(r.joined), joined = j ? `${j[3]}-${j[2]}-${j[1]}` : null;
          const bal = (b.credit ? r.wallet + r.cash : 0); out.added++; out.credit += bal;
          if (out.sample.length < 40) out.sample.push({ email: r.email, name: `${r.first} ${r.last}`.trim(), town, postcode: fmtPc(r.postcode), balance: bal });
          if (dry) continue;
          const u = { id: newId(), referredBy: null, first: r.first, last: r.last, email: r.email, phone, address: { line1: r.street, town, postcode: fmtPc(r.postcode) }, pass: null, createdAt: iso(now()), marketing: b.marketing !== false, marketingSource: b.marketing !== false ? `existing ${src} customer (soft opt-in) – told in welcome email, unsubscribe in every email` : undefined, verified: false, balance: 0, ledger: [], imported: { from: src, at: iso(now()), joined, by: admin.email } };
          db.users.push(u); ensureRef(db, u); emails.add(r.email); if (ph) phones.add(ph);
          if (bal > 0) addCredit(u, bal, 'adjust', `Balance carried over from ${src}`);
          made.push(u);
        }
        if (!dry && b.sendEmail && made.length) {
          const site = (s.siteUrl || '').replace(/\/+$/, '');
          const list = []; for (const u of made) { const t = await makeToken(u, 'reset', 30 * DAY); if (!u.unsubTok) u.unsubTok = hex(12); list.push({ e: u.email, f: u.first, l: linkFor(req, db, 'claim-' + t), u: site ? `${site}/#unsub-${u.id}-${u.unsubTok}` : '', t: u.credit >= 100 ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 14px"><tr><td align="center" style="background:#16a34a;border-radius:12px;padding:14px;color:#fff;font-size:18px;font-weight:900">💷 Your ${gbp(u.credit)} balance has come with you</td></tr></table>` : '' }); }
          const intro = text(b.intro, 3000).trim(); if (intro) s.importIntro = intro;
          const html = wrapEmail(db, str(b.heading, 100) || 'Welcome to Sheppey Elite Raffles! 🎉', claimBody(db, null, src, intro) + '{{TICKETS}}' + `<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:18px auto"><tr><td style="border-radius:12px;background:#e0102a"><a href="{{LINK}}" style="display:inline-block;padding:14px 28px;font-size:16px;font-weight:800;color:#ffffff;text-decoration:none;letter-spacing:.5px">SET MY PASSWORD →</a></td></tr></table><p style="color:#8f9ac0;font-size:13px;text-align:center">This link works for 30 days. As a ${esc(src)} customer you’ll also get our news and offers by email – you can unsubscribe at any time. Don’t want an account with us? Just reply and we’ll delete your details.</p>`, { pre: `${src} is now Sheppey Elite Raffles – set your password to get started`, unsub: '{{UNSUB}}' });
          bulkJob(db, 'import', `Welcome to Sheppey Elite Raffles 👋 (formerly ${src})`, html, list, admin.email); out.emailed = list.length;
        }
        if (!dry) log('imported customers', `${out.added} from ${src}${out.credit ? `, ${gbp(out.credit)} credit carried over` : ''}${out.emailed ? `, ${out.emailed} welcome emails` : ''}`);
        return ok(out, { dirty: !dry });
      }
      if (p === '/api/admin/flash' && M === 'GET') return ok((db.flash || []).slice(0, 40).map(f => ({ ...flashPublic(f), notify: !!f.notify, cancelled: !!f.cancelled, by: f.by, live: flashOn(db, f), done: !f.cancelled && Date.parse(f.endAt) <= now(), orders: db.orders.filter(o => o.flashId === f.id && o.status !== 'cancelled').length })));
      if (p === '/api/admin/flash' && M === 'POST') {
        const kind = b.kind === 'bogo' ? 'bogo' : 'percent', value = Math.max(5, Math.min(75, int(b.value) || 0)), buy = Math.max(1, Math.min(20, int(b.buy) || 1)), free = Math.max(1, Math.min(20, int(b.free) || 1));
        const st = b.startAt ? Date.parse(b.startAt) : now(), en = Date.parse(b.endAt); if (!Number.isFinite(st) || !Number.isFinite(en) || en <= st || en <= now()) return err(400, 'Choose an end time after the start time.'); if (en - st > 3 * DAY) return err(400, 'A flash sale can last up to 3 days.');
        if (kind === 'percent' && !int(b.value)) return err(400, 'Enter the % off.');
        const compIds = (Array.isArray(b.compIds) ? b.compIds : []).filter(id => db.comps.some(c => c.id === id && c.type === 'paid'));
        db.flash = db.flash || []; const f = { id: newId(), title: str(b.title, 40) || 'Happy Hour', kind, value: kind === 'percent' ? value : 0, buy, free, compIds, startAt: iso(Math.max(st, now() - 1000)), endAt: iso(en), notify: b.notify !== false, by: admin.email, at: iso(now()) };
        db.flash.unshift(f); if (db.flash.length > 60) db.flash.length = 60; log('created flash sale', `${f.title}: ${flashLabel(f)} ${f.startAt} → ${f.endAt}`); return ok(flashPublic(f));
      }
      if ((m = /^\/api\/admin\/flash\/([a-f0-9]{16})\/cancel$/.exec(p)) && M === 'POST') { const f = (db.flash || []).find(x => x.id === m[1]); if (!f) return err(404, 'Not found.'); f.cancelled = iso(now()); log('ended flash sale', f.title); return ok({ ok: true }); }
      if ((m = /^\/api\/admin\/comps\/([a-f0-9]{16})\/refunds$/.exec(p)) && M === 'POST') {
        const c = db.comps.find(x => x.id === m[1]); if (!c) return err(404, 'Not found.');
        if (c.refunds?.length) return err(400, 'Lucky refunds have already been drawn for this competition.');
        const n = Math.max(1, Math.min(500, int(b.count) || c.refundCount || 0)); if (!c.refundCount && !b.count) return err(400, 'Set how many lucky refunds first.');
        if (!['soldout', 'ended', 'drawing', 'drawn'].includes(c.status) && !(b.force && c.status === 'live')) return err(400, 'Draw lucky refunds once the competition has sold out.', { needsForce: true });
        // every confirmed, paid ticket held by a customer account is in – each ticket is one equal chance
        const pool = []; for (const o of db.orders) if (o.status === 'confirmed' && o.userId && o.source !== 'free' && o.source !== 'postal') for (const it of o.items) if (it.compId === c.id && (it.amount || 0) > 0) { const each = Math.floor(it.amount / Math.max(1, it.qty)); for (const t of it.tickets) pool.push({ t, uid: o.userId, each, ref: o.ref }); }
        if (!pool.length) return err(400, 'There are no paid tickets to refund.');
        const pick = [], left = pool.slice(); while (pick.length < n && left.length) { const j = h.randInt(left.length); pick.push(left[j]); left.splice(j, 1); }
        pick.sort((a, z) => a.t - z.t); c.refunds = []; const byUser = new Map(), asCash = c.refundPay === 'cash';
        for (const x of pick) { const u = db.users.find(y => y.id === x.uid); if (!u) continue; const amt = x.each || c.price;
          if (asCash) credit(u, amt, 'refund', `🍀 Free ticket found – ticket #${x.t} in ${c.title}`); else addCredit(u, amt, 'refund', `🍀 Free ticket found – ticket #${x.t} in ${c.title}`);
          c.refunds.push({ ticket: x.t, userId: u.id, name: `${u.first} ${String(u.last || '').charAt(0)}.`, town: u.address?.town || '', amount: amt, at: iso(now()) });
          const a = byUser.get(u.id) || []; a.push({ t: x.t, amt }); byUser.set(u.id, a); }
        c.refundsAt = iso(now()); c.refundsBy = admin.email;
        for (const [uid, L] of byUser) { const u = db.users.find(y => y.id === uid), tot = L.reduce((a, x) => a + x.amt, 0);
          pushTo(db, x => x.userId === uid, { title: '🍀 Your ticket won its money back!', body: `Ticket${L.length > 1 ? 's' : ''} #${L.map(x => x.t).join(', #')} in ${c.title} – ${gbp(tot)} added to your ${asCash ? 'cash balance' : 'credit'}.`, url: '/#account-withdraw' });
          queueEmail(db, u.email, `🍀 Lucky refund – ${gbp(tot)} back on ${c.title}`, 'refund', wrapEmail(db, 'Your ticket won its money back! 🍀', `<p>Hi ${esc(u.first)}, at the live draw for <b>${esc(c.title)}</b> your ticket${L.length > 1 ? 's were' : ' was'} picked as a <b>lucky refund</b>:</p><p style="text-align:center">${chipRow(L.map(x => x.t), '#ffd84d', '#1a1000')}</p><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="background:#16a34a;border-radius:12px;padding:14px;color:#fff;font-size:20px;font-weight:900">💷 ${gbp(tot)} ADDED TO YOUR ${asCash ? 'CASH BALANCE' : 'CREDIT'}</td></tr></table><p style="text-align:center">${asCash ? 'It’s real cash – withdraw it or spend it on your next entries.' : 'Spend it on your next entries – good luck!'}</p>${(s.siteUrl || '') ? emailBtn(s.siteUrl.replace(/\/+$/, '') + (asCash ? '/#account-withdraw' : '/#competitions'), asCash ? 'VIEW MY BALANCE →' : 'USE MY CREDIT →') : ''}`, { pre: `${gbp(tot)} back as ${asCash ? 'cash' : 'credit'}` })); }
        log('drew lucky refunds', `${c.title}: ${c.refunds.length} tickets, ${gbp(c.refunds.reduce((a, r) => a + r.amount, 0))} paid as ${asCash ? 'cash' : 'credit'}`);
        return ok({ refunds: c.refunds.map(r => ({ ticket: r.ticket, name: r.name, town: r.town, amount: r.amount })), pool: pool.length });
      }
      if ((m = /^\/api\/admin\/comps\/([a-f0-9]{16})\/og$/.exec(p)) && M === 'POST') {
        const c = db.comps.find(x => x.id === m[1]); if (!c) return err(404, 'Not found.'); const url = str(b.url, 200);
        if (!/^\/uploads\/[a-f0-9]+\.(jpg|png|webp)$/.test(url)) return err(400, 'Image not valid.');
        c.ogImage = url; c.ogSig = str(b.sig, 120); c.ogAt = iso(now()); return ok({ ok: true });
      }
      if ((m = /^\/api\/admin\/comps\/([a-f0-9]{16})\/members-enter$/.exec(p)) && M === 'POST') {
        const c = db.comps.find(x => x.id === m[1]); if (!c || c.status !== 'live') return err(400, 'The competition must be live.'); if (!c.membersOnly) return err(400, 'Mark this competition as members-only first.');
        const qty = Math.max(1, Math.min(50, int(b.qty) || 1)); let n = 0;
        for (const u of db.users.filter(x => memberActive(db, x))) { if (userHeld(db, u.id, c.id) >= qty) continue; const st = stats(db, c); if (!unl(c) && st.available < qty) break;
          const tickets = allocate(db, c, qty); const o = { id: newId(), ref: newRef(db), userId: u.id, source: 'free', status: 'confirmed', total: 0, createdAt: iso(now()), confirmedAt: iso(now()), confirmedBy: 'members', items: [{ compId: c.id, title: c.title, qty, unit: 0, amount: 0, tickets }] };
          db.orders.push(o); emailConfirmed(db, u, o); n++; }
        refreshComp(db, c); log('entered members', `${c.title} – ${n} members ×${qty}`); return ok({ entered: n });
      }
      if ((m = /^\/api\/admin\/users\/([a-f0-9]{16})$/.exec(p)) && M === 'GET') {
        const u = db.users.find(x => x.id === m[1]); if (!u) return err(404, 'Customer not found.');
        const wins = []; for (const c of db.comps) for (const w of c.winners || []) if (w.userId === u.id) wins.push({ title: c.title, prize: w.prize, ticket: w.ticket, at: w.at });
        return ok({ user: { ...publicUser(u), flags: u.flags || null, blocked: u.blocked ? { at: u.blocked.at, by: u.blocked.by, reason: u.blocked.reason || '' } : null, lastLogin: u.lastLogin || null, imported: u.imported ? { from: u.imported.from, at: u.imported.at, claimedAt: u.imported.claimedAt || null } : null, marketing: !!u.marketing, consentAt: u.consentAt || null, balance: u.balance || 0, credit: u.credit || 0, ledger: (u.ledger || []).slice(0, 30),
          idStatus: u.idStatus || 'none', idNote: u.idNote || '', idDocs: (u.idDocs || []).map((d, i) => ({ i, kind: d.kind, at: d.at })), payout: u.payout ? { name: u.payout.name, last4: u.payout.last4, sortMask: u.payout.sortMask } : null,
          safe: u.safe || null, strikes: liveStrikes(s, u), strikeBan: strikeBan(u), strikeBans: u.strikeBans || 0, referredBy: u.referredBy ? userBrief(db, u.referredBy) : null, invited: invitedBy(db, u), refCode: ensureRef(db, u), app: db.installs.some(i => i.userId === u.id), push: db.pushSubs.some(x => x.userId === u.id), withdrawals: db.withdrawals.filter(w => w.userId === u.id) }, orders: db.orders.filter(o => o.userId === u.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(o => orderView(o)), wins });
      }

      // ---- comps ----
      if (p === '/api/admin/comps' && M === 'GET') return ok(db.comps.map(c => ({ ...publicComp(db, c), winners: c.winners || [], charityPhoto: c.charityPhoto || '', charityNote: c.charityNote || '', charityPaidAt: c.charityPaidAt || null, ogImage: c.ogImage || '', ogSig: c.ogSig || '' })).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
      if (p === '/api/admin/comps' && M === 'POST') {
        const existing = b.id ? db.comps.find(x => x.id === b.id) : null;
        if (b.id && !existing) return err(404, 'Competition not found.');
        const { f, error } = compFromBody(db, b, existing); if (error) return err(400, error);
        let c;
        if (existing) {
          c = existing;
          if (c.type !== f.type && holdings(db, c.id).size) return err(400, 'You can’t switch free/paid once tickets are taken.');
          Object.assign(c, f);
          if (['live', 'hidden', 'closed', 'scheduled'].includes(b.status) && !['drawing', 'drawn'].includes(c.status)) { if (b.status === 'scheduled' && holdings(db, c.id).size) return err(400, 'This competition already has entries – it can’t be scheduled.'); c.status = b.status; }
          if (c.status === 'ended' && (!c.endsAt || Date.parse(c.endsAt) > now())) c.status = 'live';
          await ensureSeed(c); log('edited competition', c.title);
        } else {
          c = { id: newId(), ...f, status: ['hidden', 'scheduled'].includes(b.status) ? b.status : 'live', winners: [], createdAt: iso(now()) };
          await ensureSeed(c); db.comps.push(c); log('created competition', c.title);
        }
        if (Array.isArray(b.instant)) { const err2 = await setInstant(db, c, b.instant); if (err2) return err(400, err2); }
        if ((c.instant || []).length) c.ticketMode = 'random'; // winning numbers are public, so nobody can pick them
        if (!s.categories.includes(c.category)) s.categories.push(c.category);
        refreshComp(db, c);
        return ok(publicComp(db, c));
      }
      if (p === '/api/admin/ideas' && M === 'GET') {
        const users = new Map(db.users.map(u => [u.id, u]));
        return ok((db.ideas || []).map(i => ({ id: i.id, title: i.title, desc: i.desc, name: i.name, email: (users.get(i.userId) || {}).email || '', at: i.at, status: i.status, votes: i.votes.length })).sort((a, z) => z.votes - a.votes || z.at.localeCompare(a.at)));
      }
      if ((m = /^\/api\/admin\/ideas\/([a-f0-9]{16})$/.exec(p)) && M === 'POST') {
        const i = (db.ideas || []).find(x => x.id === m[1]); if (!i) return err(404, 'Not found.');
        if (b.delete) db.ideas.splice(db.ideas.indexOf(i), 1);
        else if (['live', 'hidden', 'running', 'done'].includes(b.status)) i.status = b.status;
        return ok({ ok: true }, { dirty: true });
      }
      if (p === '/api/admin/boosts' && M === 'GET') {
        return ok(db.comps.filter(c => (c.instant || []).length && !['drawn', 'hidden'].includes(c.status) || (c.instant || []).some(P => bOn(P))).map(c => ({ compId: c.id, title: c.title, image: c.image, status: c.status, game: iwGameOf(c),
          iw: (c.iwTickets || []).map(x => [x.ticket, x.i, x.won ? 1 : 0, tOn(x) ? 1 : 0]),
          tickets: (c.iwTickets || []).filter(x => tOn(x)).map(x => ({ ticket: x.ticket, i: x.i, was: c.instant[x.i].prize, prize: x.boost.prize, cash: x.boost.cash || 0, until: x.boost.until || null, won: !!x.won })),
          prizes: c.instant.map((P, i) => ({ i, prize: P.prize, icon: P.icon || '', cash: P.cash || 0, value: P.value || 0, credit: !!P.credit, count: P.count, won: (c.iwTickets || []).filter(x => x.i === i && x.won).length,
            boost: bOn(P) ? { until: P.boost.until || null, prize: P.boost.prize, cash: P.boost.cash || 0, value: P.boost.value || 0, icon: P.boost.icon || '', at: P.boost.at } : null })) })));
      }
      if ((m = /^\/api\/admin\/comps\/([a-f0-9]{16})\/boost$/.exec(p)) && M === 'POST') {
        const c = db.comps.find(x => x.id === m[1]); if (!c) return err(404, 'Competition not found.');
        const i = int(b.i), P = c.instant && c.instant[i]; if (!P) return err(404, 'Prize not found.');
        if (b.on === false) { if (P.boost) { delete P.boost; log('ended instant win boost', `${c.title} · ${P.prize}`); } return ok({ ok: true }, { dirty: true }); }
        let cash = Math.max(0, Math.min(10000000, int(b.cash) || 0)), value = cash ? 0 : Math.max(0, Math.min(10000000, int(b.value) || 0)), prize = str(b.prize, 80).trim() || (cash ? '£' + (cash % 100 ? (cash / 100).toFixed(2) : cash / 100) + (P.credit ? ' credit' : ' Cash') : '');
        if (!prize) return err(400, 'Type the boosted prize, e.g. £100 Cash.');
        prize = nicePrize(prize, cash, P.credit);
        if (!cash && !value && P.cash) return err(400, 'Add the boosted cash amount.');
        const mins = Math.max(0, Math.min(60 * 24 * 60, int(b.minutes) || 0));
        P.boost = { on: true, until: mins ? iso(now() + mins * 60000) : undefined, prize, cash, value, icon: b.icon ? iwIcon(b.icon) : '', credit: P.credit ? true : undefined, at: iso(now()), by: admin.email };
        log('boosted instant win', `${c.title} · ${P.prize} → ${prize}`);
        let sent = 0; if (b.notify !== false && c.status === 'live') { const dur = mins >= 1440 ? `${Math.round(mins / 1440)} day${mins >= 2880 ? 's' : ''}` : mins >= 60 ? `${+(mins / 60).toFixed(1)} hour${mins > 60 ? 's' : ''}` : `${mins} min`;
          sent = pushTo(db, () => true, { title: '🔥 Instant win BOOSTED!', body: `${c.title}: ${P.prize} is now ${prize}${mins ? ' for ' + dur + ' only' : ''}. Tap to play!`, url: '/#comp-' + c.id }); }
        return ok({ ok: true, sent }, { dirty: true });
      }
      if ((m = /^\/api\/admin\/comps\/([a-f0-9]{16})\/boost-ticket$/.exec(p)) && M === 'POST') {
        const c = db.comps.find(x => x.id === m[1]); if (!c) return err(404, 'Competition not found.');
        const t = int(b.ticket), x = (c.iwTickets || []).find(z => z.ticket === t);
        if (!x) return err(404, `Ticket #${t} isn't an instant win ticket in this competition, so it has no prize to boost.`);
        const base = c.instant[x.i];
        if (b.on === false) { if (x.boost) { delete x.boost; log('ended ticket boost', `${c.title} · #${t}`); } return ok({ ok: true }, { dirty: true }); }
        if (x.won) return err(400, `Ticket #${t} has already been won.`);
        let cash = Math.max(0, Math.min(10000000, int(b.cash) || 0)), value = cash ? 0 : Math.max(0, Math.min(10000000, int(b.value) || 0)), prize = str(b.prize, 80).trim() || (cash ? '£' + (cash % 100 ? (cash / 100).toFixed(2) : cash / 100) + (base.credit ? ' credit' : ' Cash') : '');
        if (!prize) return err(400, 'Type the boosted prize, e.g. £500 Cash.');
        prize = nicePrize(prize, cash, base.credit);
        const mins = Math.max(0, Math.min(60 * 24 * 60, int(b.minutes) || 0));
        x.boost = { on: true, until: mins ? iso(now() + mins * 60000) : undefined, prize, cash, value, icon: b.icon ? iwIcon(b.icon) : '', at: iso(now()), by: admin.email };
        log('boosted ticket', `${c.title} · #${t}: ${base.prize} → ${prize}`);
        let sent = 0; if (b.notify !== false && c.status === 'live') { const dur = mins >= 1440 ? `${Math.round(mins / 1440)} day${mins >= 2880 ? 's' : ''}` : mins >= 60 ? `${+(mins / 60).toFixed(1)} hour${mins > 60 ? 's' : ''}` : `${mins} min`;
          sent = pushTo(db, () => true, { title: `🔥 Ticket #${t} BOOSTED!`, body: `${c.title}: ticket #${t} is now worth ${prize}${mins ? ' for ' + dur + ' only' : ''}. Tap to get your tickets!`, url: '/#comp-' + c.id }); }
        return ok({ ok: true, sent }, { dirty: true });
      }
      if (p === '/api/admin/topups' && M === 'GET') {
        const L = (db.topups || []).map(t => { const u = db.users.find(x => x.id === t.userId); return { id: t.id, ref: t.ref, amount: t.amount, bonus: t.bonus, status: t.status, at: t.at, closedAt: t.closedAt || null, userId: t.userId, name: u ? fullName(u) : 'Deleted', email: u ? u.email : '' }; });
        const conf = L.filter(t => t.status === 'confirmed');
        return ok({ on: !!s.topupOn, packs: s.topupPacks || [], min: s.topupMin, max: s.topupMax, list: L.slice(0, 200), totals: { received: conf.reduce((a, t) => a + t.amount, 0), bonus: conf.reduce((a, t) => a + t.bonus, 0), count: conf.length, pending: L.filter(t => t.status === 'pending').length } });
      }
      if ((m = /^\/api\/admin\/topups\/([a-f0-9]{16})\/(confirm|reject)$/.exec(p)) && M === 'POST') {
        const t = (db.topups || []).find(x => x.id === m[1]); if (!t) return err(404, 'Top-up not found.');
        if (t.status !== 'pending') return err(400, 'That top-up is already ' + t.status + '.');
        const u = db.users.find(x => x.id === t.userId); if (!u) return err(404, 'Customer not found.');
        if (m[2] === 'reject') { t.status = 'rejected'; t.closedAt = iso(now()); log('rejected top-up', `${t.ref} ${gbp(t.amount)}`); return ok({ ok: true }, { dirty: true }); }
        tuCredit(db, t, admin.email); log('confirmed top-up', `${t.ref} ${gbp(t.amount)} + ${gbp(t.bonus)} bonus · ${fullName(u)}`);
        return ok({ ok: true }, { dirty: true });
      }
      if (p === '/api/admin/topups/settings' && M === 'POST') {
        if ('on' in b) s.topupOn = !!b.on;
        if ('min' in b) s.topupMin = Math.max(100, Math.min(1000000, int(b.min) || 500));
        if ('max' in b) s.topupMax = Math.max(s.topupMin || 500, Math.min(10000000, int(b.max) || 50000));
        if (Array.isArray(b.packs)) { const P = b.packs.map(x => ({ amount: Math.round(int(x.amount)), bonus: Math.round(int(x.bonus)) })).filter(x => x.amount >= 100 && x.amount <= 1000000 && x.bonus >= 0 && x.bonus <= x.amount).slice(0, 6).sort((a, z) => a.amount - z.amount); s.topupPacks = P; }
        log('changed top-up settings', `${s.topupOn ? 'on' : 'off'} · ${(s.topupPacks || []).map(x => gbp(x.amount) + '+' + gbp(x.bonus)).join(', ')}`);
        return ok({ ok: true }, { dirty: true });
      }
      if (p === '/api/admin/instant-winners' && M === 'GET') {
        const out = [];
        for (const c of db.comps) for (const x of c.iwTickets || []) { if (!x.won) continue;
          const P = wonP(c, x), u = x.won.userId && db.users.find(z => z.id === x.won.userId), ch = x.won.choice || '', paid = x.won.paidOut || null;
          // does the prize reach the winner by itself (cash / credit on their balance, or free tickets) or do we have to pay it?
          let state, how;
          if (x.won.pending) { state = 'waiting'; how = 'Waiting for the winner to play their ticket (revealed and emailed automatically after 1 hour)'; }
          else if (ch === 'pending') { state = 'choose'; how = altOf(P) ? `Waiting for the winner to choose the prize or ${gbp(altOf(P))} cash` : 'Waiting for the winner to choose cash or tickets'; }
          else if (ch === 'cash' && x.won.altCash) { state = 'auto'; how = `Took the ${gbp(x.won.altCash)} cash alternative – added to their cash balance`; }
          else if (ch === 'prize' && !paid) { state = 'topay'; how = 'Chose the prize – send it to them'; }
          else if (ch === 'tickets') { state = 'auto'; how = 'Chose free tickets – added to their entries'; }
          else if (ch === 'cash' || (P.cash > 0 && u && !P.choose)) { state = 'auto'; how = P.credit ? 'Added to their site credit' : 'Added to their cash balance'; }
          else { state = paid ? 'paid' : 'topay'; how = !u && P.cash > 0 ? 'No account – nothing was credited, pay them directly' : 'Prize to send / pay'; }
          if (paid) state = 'paid';
          const wd = u ? db.withdrawals.filter(w => w.userId === u.id && w.status === 'pending').reduce((a, w) => a + w.amount, 0) : 0;
          out.push({ compId: c.id, comp: c.title, ticket: x.ticket, prize: P.prize, icon: P.icon || '', cash: P.cash || 0, credit: !!P.credit, value: P.value || 0, alt: altOf(P), choice: ch, altCash: x.won.altCash || 0, tags: (u && u.flags && u.flags.tags) || [], at: x.won.at, revealedAt: x.won.revealedAt || null, state, how,
            paid: paid ? { at: paid.at, by: paid.by, note: paid.note || '' } : null, userId: u ? u.id : null, name: u ? fullName(u) : x.won.name, email: u ? u.email : '', phone: u ? u.phone || '' : '', town: x.won.town || '', withdrawPending: wd }); }
        out.sort((a, z) => String(z.at).localeCompare(String(a.at)));
        return ok(out.slice(0, 1000));
      }
      if ((m = /^\/api\/admin\/instantpay\/([a-f0-9]{16})\/(\d{1,9})$/.exec(p)) && M === 'POST') {
        const c = db.comps.find(x => x.id === m[1]), x = c && (c.iwTickets || []).find(z => z.ticket === +m[2]);
        if (!x || !x.won) return err(404, 'Instant win not found.');
        if (b.paid === false) { delete x.won.paidOut; log('unmarked instant prize paid', `${c.title} #${x.ticket}`); }
        else { x.won.paidOut = { at: iso(now()), by: admin.email, note: str(b.note, 200) }; log('marked instant prize paid', `${c.title} #${x.ticket} · ${wonP(c, x).prize}`); }
        return ok({ ok: true });
      }
      if (p === '/api/admin/choices' && M === 'GET') {
        const out = [];
        for (const c of db.comps) for (const x of c.iwTickets || []) { if (!x.won || !x.won.choice || x.won.pending) continue;
          const P = wonP(c, x), u = x.won.userId && db.users.find(z => z.id === x.won.userId);
          out.push({ state: x.won.choice, comp: c.title, compId: c.id, prize: P.prize, ticket: x.ticket, cash: P.choose ? P.cash || 0 : x.won.altCash || altOf(P), alt: !P.choose, qty: P.choose ? P.choose.qty : 0, name: u ? fullName(u) : x.won.name, email: u ? u.email : '', at: x.won.at }); }
        out.sort((a, z) => (a.state === 'pending' ? 0 : 1) - (z.state === 'pending' ? 0 : 1) || String(z.at).localeCompare(String(a.at)));
        return ok(out.slice(0, 200));
      }
      if ((m = /^\/api\/admin\/comps\/([a-f0-9]{16})\/holders$/.exec(p)) && M === 'GET') {
        const out = new Map();
        for (const o of db.orders) {
          const n = o.items.filter(i => i.compId === m[1]).reduce((a, i) => a + (i.tickets || []).length, 0); if (!n || !o.userId) continue;
          const u = db.users.find(x => x.id === o.userId); if (!u) continue;
          const r = out.get(u.id) || { email: u.email, name: fullName(u), tickets: 0, orders: 0 }; r.tickets += n; r.orders++; out.set(u.id, r);
        }
        return ok([...out.values()].sort((a, z) => z.tickets - a.tickets));
      }
      if ((m = /^\/api\/admin\/comps\/([a-f0-9]{16})\/remove-entries$/.exec(p)) && M === 'POST') {
        const c = db.comps.find(x => x.id === m[1]); if (!c) return err(404, 'Not found.');
        const em = str(b.email, 120).toLowerCase(); const u = em && db.users.find(x => String(x.email).toLowerCase() === em); if (!u) return err(404, 'No customer account with that email.');
        let orders = 0, tickets = 0;
        for (const o of db.orders.slice()) {
          if (o.userId !== u.id || !o.items.some(i => i.compId === c.id)) continue;
          for (const it of o.items.filter(i => i.compId === c.id)) {
            const tk = it.tickets || []; tickets += tk.length;
            for (const t of tk) { const w = (c.iwTickets || []).find(x => x.ticket === t && x.won && x.won.userId === u.id); if (w) w.won = null; }
            if (c.iwPlayed) { const tks = new Set(tk); c.iwPlayed = c.iwPlayed.filter(t => !tks.has(t)); };
          }
          o.items = o.items.filter(i => i.compId !== c.id); orders++;
          if (!o.items.length) db.orders = db.orders.filter(x => x !== o);
        }
        if (c.status === 'soldout' && stats(db, c).confirmed < c.totalTickets) c.status = 'live';
        log('removed customer entries', `${u.email} from ${c.title}: ${orders} order(s), ${tickets} ticket(s)`);
        return ok({ orders, tickets });
      }
      if ((m = /^\/api\/admin\/comps\/([a-f0-9]{16})$/.exec(p)) && M === 'DELETE') {
        const c = db.comps.find(x => x.id === m[1]); if (!c) return err(404, 'Not found.');
        if (holdings(db, c.id).size || db.orders.some(o => o.items.some(i => i.compId === c.id))) return err(400, 'This competition has entries – set it to Hidden or Closed instead.');
        db.comps = db.comps.filter(x => x !== c); log('deleted competition', c.title); return ok({ ok: true });
      }
      if ((m = /^\/api\/admin\/comps\/([a-f0-9]{16})\/entrants$/.exec(p)) && M === 'GET') {
        const c = db.comps.find(x => x.id === m[1]); if (!c) return err(404, 'Not found.');
        return ok(entrantPool(db, c));
      }
      if ((m = /^\/api\/admin\/comps\/([a-f0-9]{16})\/autodraw$/.exec(p)) && M === 'POST') {
        const c = db.comps.find(x => x.id === m[1]); if (!c) return err(404, 'Not found.');
        const act = str(b.action, 12);
        if (act === 'now') { if (!['soldout', 'ended', 'drawing'].includes(c.status)) return err(400, 'This competition hasn’t closed yet.'); c.autoDraw = true; c.autoDrawPaused = false; c.autoDrawAt = iso(now()); c.autoDrawNote = ''; log('triggered auto draw now', c.title); }
        else if (act === 'pause') { c.autoDrawPaused = true; log('paused auto draw', c.title); }
        else if (act === 'resume') { c.autoDrawPaused = false; c.autoDrawAt = iso(Math.max(now(), autoWhen({ ...c, autoDrawAt: null }) || now())); log('resumed auto draw', c.title); }
        else return err(400, 'Unknown action.');
        return ok({ ok: true, autoDrawAt: c.autoDrawAt, paused: !!c.autoDrawPaused });
      }
      if ((m = /^\/api\/admin\/comps\/([a-f0-9]{16})\/draw$/.exec(p)) && M === 'POST') {
        const c = db.comps.find(x => x.id === m[1]); if (!c) return err(404, 'Not found.');
        return await doDraw(db, c, b, admin);
      }
      if ((m = /^\/api\/admin\/comps\/([a-f0-9]{16})\/lms\/(start|next)$/.exec(p)) && M === 'POST') {
        const c = db.comps.find(x => x.id === m[1]); if (!c) return err(404, 'Not found.');
        if (m[2] === 'start') { const ub = unpaidBlock(db, c); if (ub) return err(409, ub, { unpaid: true }); }
        if (c.gameMode && c.gameMode !== 'standard') return err(400, 'Last Man Standing is a reveal for normal competitions.');
        const prizes = c.prizes.length ? c.prizes : [c.title]; c.winners = c.winners || [];
        let gm = c.game && c.game.kind === 'lms' ? c.game : null;
        const ev = (type, data) => { gm.seq = (gm.seq || 0) + 1; gm.events.push({ seq: gm.seq, type, at: iso(now()), ...data }); if (gm.events.length > 80) gm.events.splice(0, gm.events.length - 80); };
        if (m[2] === 'start') {
          if (gm && gm.phase === 'running') return err(400, 'A game is already running.');
          if (c.winners.length >= prizes.length) return err(400, 'Every prize has been drawn.');
          if (c.winners.some(w => (w.race && Date.parse(w.race.endAt) > now()) || (w.revealAt && Date.parse(w.revealAt) > now()))) return err(400, 'Wait for the current reveal to finish.');
          if (!['soldout', 'ended', 'drawing'].includes(c.status) && !(b.force && ['live', 'closed'].includes(c.status))) return err(400, 'This competition hasn’t sold out yet.', { needsForce: true });
          const pool = entrantPool(db, c); if (pool.tickets.length < 2) return err(400, 'Last Man Standing needs at least 2 tickets.');
          const { pick: win, rand } = await provablePick(db, c, pool.tickets, pool, `${prizes[c.winners.length]} – Last Man Standing`);
          const others = seededShuffle(pool.tickets.filter(t => t !== win).map(t => t[0]), rand);
          c.game = gm = { kind: 'lms', phase: 'running', prizeIndex: c.winners.length, prize: prizes[c.winners.length], field: pool.tickets.map(([t, gi]) => [t, pool.groups[gi].name, pool.groups[gi].town]).sort((a, z) => a[0] - z[0]),
            order: others.concat([win[0]]), win: { ticket: win[0], gi: win[1] }, out: 0, round: 0, events: gm ? gm.events : [], seq: gm ? gm.seq : 0 };
          gm._group = pool.groups[win[1]]; c.status = 'drawing';
          ev('start', { count: gm.field.length, prize: gm.prize }); log('started Last Man Standing', `${c.title} – ${gm.prize} (${gm.field.length} tickets)`);
          return ok(lmsPublic(c));
        }
        if (!gm || gm.phase !== 'running') return err(400, 'Start a Last Man Standing game first.');
        const rem = gm.field.length - gm.out, want = Math.floor(Number(b.n)), k = want >= 1 && want <= 1000 ? want : rem > 12 ? Math.floor(rem / 2) : 1;
        const cut = gm.order.slice(gm.out, gm.out + Math.min(k, rem - 1)); gm.out += cut.length; gm.round++;
        const left = gm.field.length - gm.out;
        ev('cut', { round: gm.round, tickets: cut, remaining: left });
        if (left === 1) {
          const g = gm._group || entrantPool(db, c).groups[gm.win.gi];
          gm.phase = 'won'; ev('winner', { ticket: gm.win.ticket, name: g.name, town: g.town, prize: gm.prize });
          recordWin(db, c, g, gm.win.ticket, { method: 'lms', revealAt: iso(now() + 2500) }, admin);
          delete gm._group;
          log('Last Man Standing winner', `${c.title} – #${gm.win.ticket} ${g.name}`);
        }
        return ok(lmsPublic(c));
      }
      if ((m = /^\/api\/admin\/comps\/([a-f0-9]{16})\/hilo\/(start|reveal|guess|cash|next)$/.exec(p)) && M === 'POST') {
        const c = db.comps.find(x => x.id === m[1]); if (!c || c.gameMode !== 'hilo') return err(404, 'Not a Higher or Lower competition.');
        if (m[2] === 'start') { const ub = unpaidBlock(db, c); if (ub) return err(409, ub, { unpaid: true }); }
        const act = m[2]; let gm = c.game;
        const ev = (type, data) => { gm.seq = (gm.seq || 0) + 1; gm.events.push({ seq: gm.seq, type, at: iso(now()), ...data }); };
        if (act === 'start') {
          if (gm) return err(400, 'The game has already started.');
          if (!['soldout', 'ended'].includes(c.status) && !(b.force && c.status === 'live')) return err(400, 'This competition hasn’t sold out yet.', { needsForce: true });
          if (!entrantPool(db, c).tickets.length) return err(400, 'No confirmed entries yet.');
          c.game = gm = { kind: 'hilo', phase: 'reveal', current: -1, ladder: hiloLadder(c.hiloMax), safe: [0, 3, 6], players: [], events: [], seq: 0 };
          c.status = 'drawing'; ev('start', { players: c.hiloPlayers }); log('started Higher or Lower', c.title);
          return ok(hiloPublic(c));
        }
        if (!gm) return err(400, 'Start the game first.');
        if (act === 'reveal') {
          if (gm.phase !== 'reveal') return err(400, 'Finish the current player first.');
          const pool = entrantPool(db, c), used = new Set(gm.players.map(x => x.gi));
          const cand = pool.tickets.filter(t => !used.has(t[1])); if (!cand.length) return err(400, 'Everyone who entered has already played.');
          const { pick: [t, gi], rand } = await provablePick(db, c, cand, pool, `${gm.prize || prizes[c.winners.length] || c.title} – Higher or Lower player ${gm.players.length + 1}`), g = pool.groups[gi];
          const deck = seededShuffle(Array.from({ length: 52 }, (_, i) => i), rand);
          gm.players.push({ ticket: t, gi, name: g.name, town: g.town, userId: g.userId, ref: g.ref, email: g.email, deck, pos: 0, rung: 0, cards: [deck[0]], result: null, how: null });
          gm.current = gm.players.length - 1; gm.phase = 'play';
          const reel = shuffle(cand.filter(x => x[0] !== t).slice()).slice(0, 30).map(([tt, gg]) => [tt, pool.groups[gg].name, pool.groups[gg].town]);
          ev('reveal', { player: gm.current, ticket: t, name: g.name, town: g.town, reel, total: pool.total, card: deck[0] });
          if (g.userId) pushTo(db, sub => sub.userId === g.userId, { title: 'You\'re playing Higher or Lower! 🃏', body: `Ticket #${t} was picked in ${c.title} – watch live now`, url: '/#games' });
          return ok(hiloPublic(c));
        }
        const pl = gm.players[gm.current];
        if (act === 'next') {
          if (!pl || pl.result === null) return err(400, 'Finish this player first.');
          if (gm.players.length >= c.hiloPlayers) { gm.phase = 'done'; c.status = 'drawn'; c.drawnAt = iso(now()); ev('done', {}); }
          else { gm.phase = 'reveal'; ev('next', { player: gm.players.length }); }
          return ok(hiloPublic(c));
        }
        if (!pl || pl.result !== null || gm.phase !== 'play') return err(400, 'Reveal the next player first.');
        const top = gm.ladder.length - 1;
        const finish = (amount, how) => {
          pl.result = amount; pl.how = how; gm.phase = 'result';
          ev(how, { player: gm.current, amount, rung: pl.rung });
          recordWin(db, c, { userId: pl.userId, ref: pl.ref, name: pl.name, town: pl.town, email: pl.email }, pl.ticket,
            { method: 'hilo', amount, prize: `Higher or Lower – ${gbp(amount)}`, hiloHow: how, revealAt: iso(now() + 4000) }, admin);
          log('Higher or Lower result', `${c.title}: #${pl.ticket} ${pl.name} ${how} – ${gbp(amount)}`);
        };
        if (act === 'cash') { finish(gm.ladder[pl.rung], 'cash'); return ok(hiloPublic(c)); }
        const guess = b.guess === 'lower' ? 'lower' : 'higher';
        if (pl.pos + 1 >= 52) { finish(gm.ladder[pl.rung], 'cash'); return ok(hiloPublic(c)); }
        const prev = pl.deck[pl.pos], next = pl.deck[pl.pos + 1]; pl.pos++; pl.cards.push(next);
        const rv = x => (x % 13) + 2, a = rv(prev), z = rv(next);
        const outcome = z === a ? 'push' : (z > a) === (guess === 'higher') ? 'right' : 'wrong';
        if (outcome === 'right') pl.rung++;
        ev('guess', { player: gm.current, guess, card: next, outcome, rung: pl.rung });
        if (outcome === 'wrong') { const safe = Math.max(...gm.safe.filter(r => r <= pl.rung)); pl.rung = safe; finish(gm.ladder[safe], 'bust'); }
        else if (pl.rung >= top) finish(gm.ladder[top], 'top');
        return ok(hiloPublic(c));
      }
      if ((m = /^\/api\/admin\/comps\/([a-f0-9]{16})\/(lms|hilo)$/.exec(p)) && M === 'GET') {
        const c = db.comps.find(x => x.id === m[1]); if (!c) return err(404, 'Not found.');
        return ok({ ...(m[2] === 'lms' ? lmsPublic(c) : hiloPublic(c)), serverNow: now() });
      }
      if ((m = /^\/api\/admin\/comps\/([a-f0-9]{16})\/banker\/(start|reveal|pick|open|answer|next)$/.exec(p)) && M === 'POST') {
        const c = db.comps.find(x => x.id === m[1]); if (!c || c.gameMode !== 'banker') return err(404, 'Not an Elite Banker competition.');
        if (m[2] === 'start') { const ub = unpaidBlock(db, c); if (ub) return err(409, ub, { unpaid: true }); }
        const act = m[2]; let gm = c.game;
        const ev = (type, data) => { gm.seq = (gm.seq || 0) + 1; gm.events.push({ seq: gm.seq, type, at: iso(now()), ...data }); };
        if (act === 'start') {
          if (gm) return err(400, 'The game has already started.');
          if (!['soldout', 'ended'].includes(c.status) && !(b.force && c.status === 'live')) return err(400, 'This competition hasn’t sold out yet.', { needsForce: true });
          if (!entrantPool(db, c).tickets.length) return err(400, 'No confirmed entries yet.');
          c.game = gm = { phase: 'reveal', current: -1, values: bankerValues(c.bankerMax), startedAt: iso(now()), players: [], events: [], seq: 0 };
          c.status = 'drawing'; ev('start', { players: c.bankerPlayers }); log('started Elite Banker', c.title);
          return ok(bankerPublic(c));
        }
        if (!gm) return err(400, 'Start the game first.');
        if (act === 'reveal') {
          if (gm.phase !== 'reveal') return err(400, 'Finish the current player first.');
          const pool = entrantPool(db, c), used = new Set(gm.players.map(x => x.gi));
          const cand = pool.tickets.filter(t => !used.has(t[1]));
          if (!cand.length) return err(400, 'Everyone who entered has already played.');
          const { pick: [t, gi], rand } = await provablePick(db, c, cand, pool, `${c.title} – Elite Banker player ${gm.players.length + 1}`), g = pool.groups[gi];
          gm.players.push({ ticket: t, gi, name: g.name, town: g.town, userId: g.userId, ref: g.ref, email: g.email, boxes: seededShuffle(gm.values.slice(), rand), myBox: null, opened: [], offers: [], offer: null, round: 0, roundLeft: BK_ROUNDS[0], result: null, dealt: false });
          gm.current = gm.players.length - 1; gm.phase = 'pick';
          const reel = shuffle(cand.filter(x => x[0] !== t).slice()).slice(0, 30).map(([tt, gg]) => [tt, pool.groups[gg].name, pool.groups[gg].town]);
          ev('reveal', { player: gm.current, ticket: t, name: g.name, town: g.town, reel, total: pool.total });
          if (g.userId) pushTo(db, sub => sub.userId === g.userId, { title: 'You\'re playing Elite Banker! 💼', body: `Ticket #${t} was picked in ${c.title} – watch live now`, url: '/#games' });
          log('Elite Banker player', `${c.title}: #${t} ${g.name}`);
          return ok(bankerPublic(c));
        }
        const pl = gm.players[gm.current];
        if (act === 'next') {
          if (!pl || pl.result === null) return err(400, 'Finish this player first.');
          if (gm.players.length >= c.bankerPlayers) { gm.phase = 'done'; c.status = 'drawn'; c.drawnAt = iso(now()); ev('done', {}); }
          else { gm.phase = 'reveal'; ev('next', { player: gm.players.length }); }
          return ok(bankerPublic(c));
        }
        if (!pl || pl.result !== null) return err(400, 'Reveal the next player first.');
        if (act === 'pick') {
          const n = int(b.box); if (gm.phase !== 'pick') return err(400, 'Box already chosen.'); if (!(n >= 0 && n < 22)) return err(400, 'Choose a box.');
          pl.myBox = n; gm.phase = 'open'; ev('pick', { player: gm.current, box: n });
        } else if (act === 'open') {
          const n = int(b.box);
          if (gm.phase !== 'open') return err(400, gm.phase === 'offer' ? 'Answer the Banker’s offer first.' : 'Pick the player’s box first.');
          if (n === pl.myBox || pl.opened.includes(n) || !(n >= 0 && n < 22)) return err(400, 'Pick an unopened box.');
          pl.opened.push(n); pl.roundLeft--;
          ev('open', { player: gm.current, box: n, value: pl.boxes[n], left: pl.roundLeft });
          if (pl.roundLeft <= 0) {
            const left = [...Array(22).keys()].filter(i => !pl.opened.includes(i)).map(i => pl.boxes[i]);
            const avg = left.reduce((a, v) => a + v, 0) / left.length;
            pl.offer = niceP(avg * BK_FACTOR[Math.min(pl.round, BK_FACTOR.length - 1)]);
            pl.offers.push(pl.offer); gm.phase = 'offer'; ev('offer', { player: gm.current, amount: pl.offer, round: pl.round + 1 });
          }
        } else if (act === 'answer') {
          if (gm.phase !== 'offer') return err(400, 'There’s no offer to answer.');
          if (b.deal) { pl.result = pl.offer; pl.dealt = true; ev('deal', { player: gm.current, amount: pl.offer, own: pl.boxes[pl.myBox] }); }
          else if (pl.opened.length >= 20) {
            const other = [...Array(22).keys()].find(i => i !== pl.myBox && !pl.opened.includes(i));
            pl.result = pl.boxes[pl.myBox]; ev('nodeal', { player: gm.current, amount: pl.offer, final: true });
            ev('final', { player: gm.current, box: pl.myBox, own: pl.boxes[pl.myBox], other, otherValue: pl.boxes[other] });
          } else { ev('nodeal', { player: gm.current, amount: pl.offer }); pl.round++; pl.roundLeft = BK_ROUNDS[pl.round]; pl.offer = null; gm.phase = 'open'; }
          if (pl.result !== null) {
            gm.phase = 'result';
            recordWin(db, c, { userId: pl.userId, ref: pl.ref, name: pl.name, town: pl.town, email: pl.email }, pl.ticket,
              { method: 'banker', amount: pl.result, prize: `Elite Banker – ${gbp(pl.result)}`, dealt: pl.dealt, ownBox: pl.boxes[pl.myBox], revealAt: iso(now() + 7000) }, admin);
            log('Elite Banker result', `${c.title}: #${pl.ticket} ${pl.name} ${pl.dealt ? 'took the deal' : 'went all the way'} – ${gbp(pl.result)}`);
          }
        }
        return ok(bankerPublic(c));
      }
      if ((m = /^\/api\/admin\/comps\/([a-f0-9]{16})\/banker$/.exec(p)) && M === 'GET') {
        const c = db.comps.find(x => x.id === m[1]); if (!c) return err(404, 'Not found.'); return ok({ ...bankerPublic(c), serverNow: now() });
      }
      if ((m = /^\/api\/admin\/comps\/([a-f0-9]{16})\/winner-photo$/.exec(p)) && M === 'POST') {
        const c = db.comps.find(x => x.id === m[1]); if (!c) return err(404, 'Not found.');
        const photo = str(b.photo, 3_000_000);
        if (photo && !/^(\/uploads\/[a-f0-9]+\.(jpg|png|webp)|data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+)$/i.test(photo)) return err(400, 'Photo is not valid.');
        if ('photo' in b) c.winnerPhoto = photo;
        if ('quote' in b) c.winnerQuote = text(b.quote, 300);
        if ('video' in b) { const v = str(b.video, 300); if (v && !/^https:\/\/[^\s"'<>]+$/i.test(v)) return err(400, 'The video link must start with https://'); c.videoUrl = v; }
        log('updated winner story', c.title); return ok({ ok: true });
      }
      if ((m = /^\/api\/admin\/comps\/([a-f0-9]{16})\/draw\/undo$/.exec(p)) && M === 'POST') {
        const c = db.comps.find(x => x.id === m[1]); if (!c || !c.winners?.length) return err(400, 'Nothing to undo.');
        if (c.gameMode === 'banker') return err(400, 'Elite Banker results can\u2019t be voided here.');
        const w = c.winners.pop(); voidProof(c, w.ticket, str(b.reason, 120) || 'Draw undone by the host', admin.email);
        if (w.ticketsGiven) { const po = db.orders.find(x => x.ref === w.ticketsGiven.ref); if (po && po.status === 'confirmed') { po.status = 'cancelled'; po.cancelReason = 'voided win'; const tc = db.comps.find(x => x.id === po.items[0].compId); if (tc) refreshComp(db, tc); } }
        else if (w.credited && w.userId) { const wu = db.users.find(x => x.id === w.userId); if (wu) { if (w.paidTo === 'credit') addCredit(wu, -w.amount, 'void', `Voided win: ${c.title}`); else credit(wu, -w.amount, 'void', `Voided win: ${c.title}`); } }
        c.status = c.winners.length ? 'drawing' : (stats(db, c).confirmed >= c.totalTickets ? 'soldout' : 'ended');
        c.drawnAt = null;
        log('voided draw', `${c.title} – ${w.prize}: #${w.ticket} ${w.name} (reason: ${str(b.reason, 120) || 'none given'})`);
        return ok({ ok: true });
      }

      // ---- settings / misc ----
      if ((m = /^\/api\/admin\/comps\/([a-f0-9]{16})\/donation$/.exec(p)) && M === 'POST') {
        const c = db.comps.find(x => x.id === m[1]); if (!c) return err(404, 'Not found.');
        if (!c.charityName || !c.charityAmount) return err(400, 'Add a charity and amount to this competition first.');
        const photo = str(b.photo, 3_000_000);
        if (photo && !/^(\/uploads\/[a-f0-9]+\.(jpg|png|webp)|data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+|[a-z0-9_-]+\.(jpg|jpeg|png|webp|svg))$/i.test(photo)) return err(400, 'Photo is not valid – upload it again.');
        c.charityPaid = !!b.paid; c.charityPhoto = photo; c.charityNote = text(b.note, 500);
        c.charityPaidAt = c.charityPaid ? (b.paidAt && Number.isFinite(Date.parse(b.paidAt)) ? iso(Date.parse(b.paidAt)) : c.charityPaidAt || iso(now())) : null;
        log(c.charityPaid ? 'recorded donation' : 'unmarked donation', `${gbp(c.charityAmount)} to ${c.charityName} (${c.title})`);
        return ok({ ok: true });
      }
      if (p === '/api/admin/chat' && M === 'GET') {
        const room = req.query?.get?.('room') === 'live' ? 'live' : 'community';
        return ok({ messages: db.chat.filter(m => m.room === room).slice(-150), mutes: db.mutes || [], live: db.live || { on: false }, nextLive: db.nextLive || null, pin: db.livePin || null });
      }
      if (p === '/api/admin/chat' && M === 'POST') {
        const t = str(b.text, 300); if (!t) return err(400, 'Type a message.');
        db.chat.push({ id: newId(), room: b.room === 'live' ? 'live' : 'community', userId: null, staff: true, name: s.siteName, town: '', text: t, at: iso(now()) });
        return ok({ ok: true });
      }
      if ((m = /^\/api\/admin\/chat\/([a-f0-9]{16})$/.exec(p)) && M === 'DELETE') {
        const msg = db.chat.find(x => x.id === m[1]); db.chat = db.chat.filter(x => x.id !== m[1]);
        if (msg) log('deleted chat message', `${msg.name}: ${msg.text.slice(0, 80)}`); return ok({ ok: true });
      }
      if (p === '/api/admin/chat/pin' && M === 'POST') {
        if (b.clear) { db.livePin = null; log('unpinned live chat message', ''); return ok({ ok: true, pin: null }); }
        let text = str(b.text, 300), name = s.siteName;
        if (!text && b.msgId) { const m = db.chat.find(x => x.id === str(b.msgId, 20)); if (!m) return err(404, 'Message not found.'); text = m.text; name = m.staff ? s.siteName : m.name; }
        if (!text) return err(400, 'Type something to pin.');
        db.livePin = { id: newId(), name, text, at: iso(now()) }; log('pinned live chat message', text.slice(0, 80)); return ok({ ok: true, pin: db.livePin });
      }
      if (p === '/api/admin/chat/reset' && M === 'POST') {
        const room = b.room === 'live' ? 'live' : 'community', n = db.chat.filter(x => x.room === room).length; db.chat = db.chat.filter(x => x.room !== room); if (room === 'live') db.livePin = null;
        log('reset ' + room + ' chat', n + ' messages cleared'); return ok({ ok: true, cleared: n });
      }
      if (p === '/api/admin/chat/mute' && M === 'POST') {
        const id = str(b.userId, 20); db.mutes = (db.mutes || []).filter(x => x !== id); if (b.on) db.mutes.push(id);
        const u = db.users.find(x => x.id === id); log(b.on ? 'muted in chat' : 'unmuted in chat', u ? `${u.first} ${u.last}` : id); return ok({ ok: true });
      }
      if (p === '/api/admin/board' && M === 'GET') {
        const bd = db.boards.slice().sort((a, z) => z.createdAt.localeCompare(a.createdAt));
        const cur = bd[0] || null;
        return ok({ boards: bd.map(boardPublic), current: cur ? boardPublic(cur) : null, rows: cur ? boardRows(db, cur).slice(0, 100) : [],
          rewards: (db.refRewards || []).slice().reverse().slice(0, 60).map(x => ({ ...x, referrer: userBrief(db, x.referrerId), friend: userBrief(db, x.friendId) })),
          refReward: s.refReward || 0, refFriendReward: s.refFriendReward || 0, refRewardMin: s.refRewardMin || 0,
          bonus: cur ? db.points.filter(x => x.boardId === cur.id && x.status === 'approved').slice(-20).reverse().map(x => ({ ...x, user: userBrief(db, x.userId) })) : [],
          referrers: db.users.map(u => ({ id: u.id, name: `${u.first} ${u.last}`, town: u.address.town, invited: invitedBy(db, u) })).filter(r => r.invited.length).sort((a, z) => z.invited.length - a.invited.length).slice(0, 30) });
      }
      if (p === '/api/admin/board' && M === 'POST') {
        const title = str(b.title, 80), prize = str(b.prize, 80);
        if (!title || !prize) return err(400, 'Give the leaderboard a name and a prize.');
        const startAt = Date.parse(b.startAt) || now(), endAt = Date.parse(b.endAt);
        if (!(endAt > startAt)) return err(400, 'Set an end date after the start.');
        const rules = {}; for (const k of Object.keys(BOARD_RULES)) { const lim = k === 'friendMin' ? 100000 : k === 'boostX' ? 3 : 1000; rules[k] = Math.max(k === 'boostX' ? 1 : 0, Math.min(lim, int(b.rules?.[k]) || 0)); }
        const bF = Date.parse(b.boostFrom || ''), bT = Date.parse(b.boostTo || '');
        let bd = b.id ? db.boards.find(x => x.id === b.id) : null;
        if (!bd) { bd = { id: newId(), createdAt: iso(now()), status: 'live' }; db.boards.forEach(x => { if (x.status === 'live') x.status = 'ended'; }); db.boards.push(bd); }
        Object.assign(bd, { title, prize, startAt: iso(startAt), endAt: iso(endAt), eligibility: b.eligibility === 'kent' ? 'kent' : 'all', rules, boostFrom: rules.boostX > 1 && bT > bF ? iso(bF) : null, boostTo: rules.boostX > 1 && bT > bF ? iso(bT) : null });
        log('saved leaderboard', title); return ok(boardPublic(bd));
      }
      if (p === '/api/admin/board/points' && M === 'POST') {
        const bd = activeBoard(db); if (!bd) return err(400, 'Create a leaderboard first.');
        const u = db.users.find(x => x.id === str(b.userId, 20)); if (!u) return err(404, 'Choose a customer.');
        const pts = Math.max(-5000, Math.min(5000, int(b.pts) || 0)); if (!pts) return err(400, 'Enter the points to add (or minus to take away).');
        db.points.push({ id: newId(), boardId: bd.id, userId: u.id, kind: 'bonus', pts, at: iso(now()), status: 'approved', by: admin.email, note: str(b.note, 140) });
        log('added leaderboard points', `${u.first} ${u.last} ${pts > 0 ? '+' : ''}${pts}${b.note ? ' – ' + str(b.note, 140) : ''}`); return ok({ ok: true });
      }
      if ((m = /^\/api\/admin\/refrewards\/([a-f0-9]{16})\/(pay|reject)$/.exec(p)) && M === 'POST') {
        const x = (db.refRewards || []).find(y => y.id === m[1]); if (!x || x.status !== 'pending') return err(404, 'Not found.');
        const r = db.users.find(y => y.id === x.referrerId), f = db.users.find(y => y.id === x.friendId);
        if (m[2] === 'pay') { if (!r) return err(404, 'Customer not found.'); x.status = 'paid';
          if (x.amount > 0) { addCredit(r, x.amount, 'referral', `Refer a friend: ${f ? f.first : 'friend'}`); pushTo(db, sub => sub.userId === r.id, { title: `${gbp(x.amount)} credit added 🎉`, body: `Thanks for inviting ${f ? f.first : 'a friend'}!`, url: '/#account-wins' }); }
          if (x.friendAmount > 0 && f) { addCredit(f, x.friendAmount, 'referral', `Welcome credit: you joined with ${r.first}'s link`); pushTo(db, sub => sub.userId === f.id, { title: `${gbp(x.friendAmount)} credit added 🎉`, body: `Your welcome credit for joining with ${r.first}'s link is in your account.`, url: '/#account-wins' }); } }
        else { x.status = 'rejected'; x.note = str(b.note, 140); }
        x.by = admin.email; x.doneAt = iso(now()); log(m[2] === 'pay' ? 'paid referral reward' : 'rejected referral reward', `${r ? r.first + ' ' + r.last : ''} ${gbp(x.amount)} (friend ${f ? f.first + ' ' + f.last : ''})`); return ok({ ok: true });
      }
      // ---- bank statement upload ----
      if (p === '/api/admin/statement' && M === 'POST') return ok({ rows: matchStatement(db, Array.isArray(b.rows) ? b.rows : []) });
      if (p === '/api/admin/statement/confirm' && M === 'POST') {
        db.stmtSeen = db.stmtSeen || []; const done = [], failed = [];
        for (const x of (Array.isArray(b.items) ? b.items : []).slice(0, 500)) { const o = db.orders.find(y => y.id === x.orderId); if (!o || o.status === 'confirmed') { failed.push(x.orderId); continue; }
          const e = confirmOrder(db, o, admin.email + ' (bank statement)'); if (e) { failed.push(o.ref); continue; } done.push(o.ref); if (x.key) db.stmtSeen.push(String(x.key).slice(0, 400)); }
        if (db.stmtSeen.length > 20000) db.stmtSeen.splice(0, db.stmtSeen.length - 20000);
        log('confirmed orders from bank statement', `${done.length} order${done.length === 1 ? '' : 's'}: ${done.slice(0, 30).join(', ')}`);
        return ok({ done, failed });
      }
      // ---- exports (CSV) ----
      if ((m = /^\/api\/admin\/export\/(entries|summary)$/.exec(p)) && M === 'GET') {
        const q = v => { const t = String(v ?? ''); return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; }, rowsToCsv = r => r.map(x => x.map(q).join(',')).join('\n');
        if (m[1] === 'entries') { const id = String(req.query?.get ? req.query.get('id') : ''), c = db.comps.find(x => x.id === id); if (!c) return err(404, 'Competition not found.');
          const out = [['Ticket', 'Name', 'Town', 'Email', 'Phone', 'Order ref', 'Status', 'Paid', 'Ordered', 'Confirmed']];
          for (const o of db.orders) { if (!['confirmed', 'pending'].includes(o.status)) continue; const it = o.items.find(i => i.compId === c.id); if (!it) continue; const u = o.userId && db.users.find(x => x.id === o.userId), who = entrantOf(db, o);
            for (const t of it.tickets) out.push([t, who.name, who.town, u ? u.email : o.postal?.email || '', u ? u.phone : '', o.ref, o.status, (it.amount / 100).toFixed(2), o.createdAt, o.confirmedAt || '']); }
          out.splice(1, out.length, ...out.slice(1).sort((a, z) => a[0] - z[0]));
          log('exported entries', c.title); return ok({ filename: `entries-${c.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.csv`, csv: rowsToCsv(out) }); }
        const months = new Map(), mk2 = t => String(t).slice(0, 7), get = k => { if (!months.has(k)) months.set(k, { orders: 0, tickets: 0, sales: 0, promo: 0, credit: 0, cash: 0, bank: 0, cashback: 0, instant: 0, withdrawals: 0, players: new Set() }); return months.get(k); };
        for (const o of db.orders) if (o.status === 'confirmed') { const e = get(mk2(o.confirmedAt || o.createdAt)); e.orders++; e.tickets += o.items.reduce((a, i) => a + i.qty, 0); e.sales += o.total; e.promo += o.discount || 0; e.credit += o.credit || 0; e.cash += o.cash || 0; e.bank += (o.due ?? o.total); if (o.userId) e.players.add(o.userId); }
        for (const x of db.levelPayouts || []) get(mk2(x.at)).cashback += x.amount;
        for (const u of db.users) for (const l of u.ledger || []) if (l.type === 'instant') get(mk2(l.at)).instant += l.amount;
        for (const w of db.withdrawals || []) if (w.status === 'paid') get(mk2(w.paidAt || w.at)).withdrawals += w.amount;
        const out = [['Month', 'Orders', 'Tickets', 'Players', 'Sales £', 'Promo discounts £', 'Paid with credit £', 'Paid with cash balance £', 'Paid by bank/card £', 'Cashback given £', 'Instant cash wins £', 'Withdrawals paid £']];
        for (const [k, e] of [...months].sort()) out.push([k, e.orders, e.tickets, e.players.size, ...[e.sales, e.promo, e.credit, e.cash, e.bank, e.cashback, e.instant, e.withdrawals].map(v => (v / 100).toFixed(2))]);
        log('exported monthly summary', ''); return ok({ filename: 'monthly-summary.csv', csv: rowsToCsv(out) });
      }
      // ---- inbox: messages & complaints ----
      if (p === '/api/admin/inbox' && M === 'GET') return ok({ list: (db.messages || []).slice().reverse().map(x => ({ ...x, user: x.userId ? userBrief(db, x.userId) : null })) });
      if ((m = /^\/api\/admin\/inbox\/([a-f0-9]{16})$/.exec(p)) && M === 'POST') {
        const x = (db.messages || []).find(y => y.id === m[1]); if (!x) return err(404, 'Not found.');
        if (b.reply) { const t = text(b.reply, 4000); x.replies.push({ at: iso(now()), by: admin.name || admin.email, text: t });
          queueEmail(db, x.email, `Re: ${x.subject || (x.kind === 'complaint' ? 'Your complaint' : 'Your message')} (${x.ref})`, 'contact-reply', wrapEmail(db, x.kind === 'complaint' ? `Your complaint ${x.ref}` : 'Our reply', `<p>Hi ${esc(x.name)},</p><p>${esc(t).replace(/\n/g, '<br>')}</p>`), `Hi ${x.name},\n\n${t}`);
          if (x.status === 'open') x.status = 'replied'; }
        if (['open', 'replied', 'closed'].includes(b.status)) x.status = b.status;
        if ('note' in b) x.note = text(b.note, 1000);
        log(b.reply ? 'replied to ' + x.kind : 'updated ' + x.kind, x.ref); return ok({ ok: true });
      }
      // ---- promo codes ----
      if (p === '/api/admin/promos' && M === 'GET') {
        const used = new Map(); for (const o of db.orders) if (o.promo && (o.status === 'pending' || o.status === 'confirmed')) { const e = used.get(o.promo) || { uses: 0, given: 0, sales: 0 }; e.uses++; e.given += o.discount || 0; e.sales += o.total; used.set(o.promo, e); }
        return ok({ promos: (db.promos || []).slice().reverse().map(x => ({ ...x, ...(used.get(x.code) || { uses: 0, given: 0, sales: 0 }) })), comps: db.comps.filter(c => c.type === 'paid' && !c.auto && ['live', 'hidden', 'closed'].includes(c.status)).map(c => ({ id: c.id, title: c.title })) });
      }
      if ((m = /^\/api\/admin\/promos(?:\/([a-f0-9]{16}))?$/.exec(p)) && M === 'POST') {
        if (!db.promos) db.promos = [];
        let P = m[1] ? db.promos.find(x => x.id === m[1]) : null; if (m[1] && !P) return err(404, 'Not found.');
        if (P && Object.keys(b).length === 1 && 'active' in b) { P.active = !!b.active; log(P.active ? 'switched on promo code' : 'switched off promo code', P.code); return ok({ ok: true }); }
        const code = str(b.code, 20).toUpperCase().replace(/[^A-Z0-9]/g, ''); if (code.length < 3) return err(400, 'Codes need 3–20 letters or numbers.');
        if (db.promos.some(x => x.code === code && x !== P)) return err(409, 'That code already exists.');
        const type = b.type === 'amount' ? 'amount' : 'percent', value = type === 'percent' ? Math.max(1, Math.min(100, int(b.value) || 0)) : Math.max(1, Math.min(100000, int(b.value) || 0));
        const f = { code, type, value, cap: type === 'percent' ? Math.max(0, int(b.cap) || 0) : 0, minSpend: Math.max(0, int(b.minSpend) || 0), maxUses: Math.max(0, int(b.maxUses) || 0), perUser: Math.max(0, int(b.perUser) || 0),
          newOnly: !!b.newOnly, compIds: (Array.isArray(b.compIds) ? b.compIds : []).filter(id => db.comps.some(c => c.id === id)).slice(0, 50),
          startsAt: b.startsAt && Number.isFinite(Date.parse(b.startsAt)) ? iso(Date.parse(b.startsAt)) : null, endsAt: b.endsAt && Number.isFinite(Date.parse(b.endsAt)) ? iso(Date.parse(b.endsAt)) : null, note: str(b.note, 120) };
        if (P) Object.assign(P, f); else db.promos.push(P = { id: newId(), ...f, active: true, createdAt: iso(now()), by: admin.email });
        log(m[1] ? 'edited promo code' : 'created promo code', `${code} – ${type === 'percent' ? value + '%' : gbp(value)} off`); return ok({ ok: true });
      }
      // ---- charity suggestions & charity list ----
      if (p === '/api/admin/charity' && M === 'GET') {
        const g = new Map(); for (const x of db.charitySugs || []) { const k = x.charity.toLowerCase().replace(/[^a-z0-9]/g, ''); const e = g.get(k) || { key: k, charity: x.charity, count: 0, towns: new Set(), list: [], status: 'new' }; e.count++; e.towns.add(x.town); e.list.push(x); if (x.status && x.status !== 'new') e.status = x.status; g.set(k, e); }
        return ok({ groups: [...g.values()].map(e => ({ ...e, towns: [...e.towns], list: e.list.slice().reverse() })).sort((a, z) => z.count - a.count || z.list[0].at.localeCompare(a.list[0].at)),
          charities: db.charities || [], used: [...new Set(db.comps.filter(c => c.charityName).map(c => c.charityName))] });
      }
      if (p === '/api/admin/charity/status' && M === 'POST') {
        const k = str(b.key, 120), st = ['new', 'shortlisted', 'added', 'declined'].includes(b.status) ? b.status : 'new'; let n = 0;
        for (const x of db.charitySugs || []) if (x.charity.toLowerCase().replace(/[^a-z0-9]/g, '') === k) { x.status = st; n++; }
        if (st === 'added') { const name = str(b.name, 80); if (name && !(db.charities || []).some(c => c.name.toLowerCase() === name.toLowerCase())) (db.charities = db.charities || []).push({ id: newId(), name, town: str(b.town, 60), note: str(b.note, 200), addedAt: iso(now()) }); }
        log('charity suggestion ' + st, str(b.name || k, 80)); return ok({ ok: true, n });
      }
      if (p === '/api/admin/charities' && M === 'POST') {
        const name = str(b.name, 80); if (!name) return err(400, 'Add the charity name.'); db.charities = db.charities || [];
        if (b.remove) { db.charities = db.charities.filter(c => c.name !== name); log('removed charity from list', name); return ok({ ok: true }); }
        if (db.charities.some(c => c.name.toLowerCase() === name.toLowerCase())) return err(409, 'Already on your list.');
        db.charities.push({ id: newId(), name, town: str(b.town, 60), note: str(b.note, 200), addedAt: iso(now()) }); log('added charity to list', name); return ok({ ok: true });
      }
      // ---- per-competition stats ----
      if ((m = /^\/api\/admin\/comps\/([a-f0-9]{16})\/stats$/.exec(p)) && M === 'GET') {
        const c = db.comps.find(x => x.id === m[1]); if (!c) return err(404, 'Not found.');
        let revenue = 0, pendingRev = 0, conf = 0, pend = 0, bonus = 0, discount = 0, credit = 0; const per = new Map();
        for (const o of db.orders) { if (o.status !== 'confirmed' && o.status !== 'pending') continue;
          for (const it of o.items) if (it.compId === c.id) {
            if (o.status === 'confirmed') { revenue += it.amount; conf += it.qty; } else { pendingRev += it.amount; pend += it.qty; }
            bonus += it.bonus || 0; if (o.discount && it.gross) discount += it.gross - it.amount;
            if (o.credit && o.total) credit += Math.round(o.credit * it.amount / o.total);
            const k = o.userId || 'postal:' + (o.postal?.name || o.id); const e = per.get(k) || { userId: o.userId || null, name: '', town: '', tickets: 0, confirmed: 0, spent: 0 };
            e.tickets += it.qty; if (o.status === 'confirmed') { e.confirmed += it.qty; e.spent += it.amount; }
            if (!e.name) { const u = o.userId && db.users.find(x => x.id === o.userId); e.name = u ? `${u.first} ${u.last}` : (o.postal?.name || 'Postal entry'); e.town = u ? u.address.town : (o.postal?.town || ''); }
            per.set(k, e); } }
        const top = [...per.values()].sort((a, z) => z.tickets - a.tickets).slice(0, 10);
        return ok({ revenue, pendingRevenue: pendingRev, confirmed: conf, pending: pend, total: unl(c) ? null : c.totalTickets, players: per.size, bonus, discount, creditUsed: credit, top,
          avg: per.size ? Math.round((conf + pend) / per.size * 10) / 10 : 0 });
      }
      if (p === '/api/admin/board/award' && M === 'POST') {
        const bd = activeBoard(db) || db.boards[db.boards.length - 1]; if (!bd) return err(400, 'No leaderboard.');
        const rows = boardRows(db, bd); if (!rows.length) return err(400, 'Nobody has any points yet.');
        const w = rows[0], u = db.users.find(x => x.id === w.userId);
        bd.status = 'awarded'; bd.winner = { userId: w.userId, name: w.name, town: w.town, points: w.points, at: iso(now()) };
        if (u) { queueEmail(db, u.email, `You won the ${bd.title}! 🏆`, 'board', wrapEmail(db, 'You topped the leaderboard! 🏆', `<p>Hi ${esc(u.first)}, you finished top of the <b>${esc(bd.title)}</b> with ${w.points} points and win <b>${esc(bd.prize)}</b>. We'll be in touch to arrange it.</p>`), `You won ${bd.prize}`);
          pushTo(db, sub => sub.userId === u.id, { title: 'You topped the leaderboard! 🏆', body: `${bd.prize} is yours – well done!`, url: '/#leaderboard' }); }
        log('awarded leaderboard', `${bd.title} → ${w.name} (${w.points} pts)`); return ok(boardPublic(bd));
      }
      if (p === '/api/admin/stage' && M === 'POST') {
        const c = b.compId ? db.comps.find(x => x.id === str(b.compId, 20)) : null;
        db.stage = c ? { compId: c.id, at: iso(now()) } : null;
        return ok({ ok: true });
      }
      if (p === '/api/admin/withdrawals' && M === 'GET') {
        return ok(db.withdrawals.map(w => { const u = db.users.find(x => x.id === w.userId); return { ...w, name: u ? `${u.first} ${u.last}` : '—', email: u?.email, idStatus: u?.idStatus || 'none', payoutName: u?.payout?.name || '', payoutLast4: u?.payout?.last4 || '' }; }));
      }
      if ((m = /^\/api\/admin\/withdrawals\/([a-f0-9]{16})\/(paid|reject)$/.exec(p)) && M === 'POST') {
        const w = db.withdrawals.find(x => x.id === m[1]); if (!w || w.status !== 'pending') return err(400, 'Withdrawal not found or already handled.');
        const u = db.users.find(x => x.id === w.userId);
        if (m[2] === 'paid') { w.status = 'paid'; w.paidAt = iso(now()); w.by = admin.email; if (u) { queueEmail(db, u.email, 'Your withdrawal has been paid', 'payout', wrapEmail(db, 'Withdrawal paid 💷', `<p>Hi ${esc(u.first)}, we've sent <b>${gbp(w.amount)}</b> to your bank account ending ${esc(w.payoutLast4 || '')}. It can take up to 2 hours to arrive.</p>`), `We've paid ${gbp(w.amount)} to your account ending ${w.payoutLast4}.`); pushTo(db, x => x.userId === u.id, { title: 'Withdrawal paid 💷', body: `${gbp(w.amount)} is on its way to your bank`, url: '/#account-withdraw' }); } }
        else { w.status = 'rejected'; w.note = str(b.note, 200); if (u) credit(u, w.amount, 'refund', 'Withdrawal returned: ' + (w.note || 'not processed')); }
        log(m[2] === 'paid' ? 'paid withdrawal' : 'rejected withdrawal', `${u ? u.first + ' ' + u.last : ''} ${gbp(w.amount)}`);
        return ok({ ok: true });
      }
      if ((m = /^\/api\/admin\/users\/([a-f0-9]{16})\/payout$/.exec(p)) && M === 'GET') {
        const u = db.users.find(x => x.id === m[1]); if (!u || !u.payout) return err(404, 'No payout details saved.');
        log('viewed bank details', `${u.first} ${u.last}`);
        return ok(JSON.parse(await h.decrypt(u.payout.enc)));
      }
      if ((m = /^\/api\/admin\/users\/([a-f0-9]{16})\/iddoc\/(\d+)$/.exec(p)) && M === 'GET') {
        const u = db.users.find(x => x.id === m[1]); const d = u && (u.idDocs || [])[int(m[2])]; if (!d) return err(404, 'Document not found.');
        log('viewed ID document', `${u.first} ${u.last} (${d.kind})`);
        return ok({ dataUrl: await h.readPrivate(db, d.key), kind: d.kind, at: d.at });
      }
      if ((m = /^\/api\/admin\/users\/([a-f0-9]{16})\/identity$/.exec(p)) && M === 'POST') {
        const u = db.users.find(x => x.id === m[1]); if (!u) return err(404, 'Not found.');
        u.idStatus = b.status === 'verified' ? 'verified' : 'rejected'; u.idNote = str(b.note, 200); u.idCheckedBy = admin.email; u.idCheckedAt = iso(now());
        log(u.idStatus === 'verified' ? 'verified ID' : 'rejected ID', `${u.first} ${u.last}${u.idNote ? ' – ' + u.idNote : ''}`);
        queueEmail(db, u.email, u.idStatus === 'verified' ? 'Your identity is verified' : 'We couldn\u2019t verify your ID', 'identity', wrapEmail(db, u.idStatus === 'verified' ? 'Identity verified ✅' : 'ID not verified', u.idStatus === 'verified' ? '<p>Thanks – your identity is verified. You can now withdraw your winnings.</p>' : `<p>We couldn't verify the document you uploaded${u.idNote ? ': ' + esc(u.idNote) : ''}. Please upload a clear photo in My Identity.</p>`), u.idStatus);
        return ok({ ok: true });
      }
      if (p === '/api/admin/blocklist' && M === 'GET') return ok({ list: (db.blockList || []).slice().reverse().slice(0, 300) });
      if (p === '/api/admin/blocklist/remove' && M === 'POST') { db.blockList = (db.blockList || []).filter(x => x.value !== str(b.value, 120)); log('removed from block list', str(b.value, 120)); return ok({ ok: true }); }
      if (p === '/api/admin/blocklist' && M === 'POST') {
        // paste emails and/or mobile numbers: matching customers are blocked straight away, the rest can never register
        const toks = text(b.text, 20000).split(/[\n,;]+/).flatMap(l => l.includes('@') ? l.split(/\s+/) : [l]).map(x => x.trim()).filter(Boolean).slice(0, 500), reason = str(b.reason, 200);
        if (!toks.length) return err(400, 'Paste at least one email address or mobile number.');
        db.blockList = db.blockList || []; const r = { blocked: 0, already: 0, listed: 0, ignored: 0 };
        for (const t of toks) {
          const em = t.toLowerCase(), isEm = emailOk(em), ph = normPhone(t), isPh = !isEm && ph.length >= 10;
          if (!isEm && !isPh) { r.ignored++; continue; }
          const value = isEm ? em : ph; if (!db.blockList.some(x => x.value === value)) { db.blockList.push({ value, kind: isEm ? 'email' : 'phone', at: iso(now()), by: admin.email, reason }); r.listed++; }
          for (const u of db.users.filter(x => isEm ? x.email === em : normPhone(x.phone) === ph)) { if (u.blocked) r.already++; else { blockUser(db, u, admin, reason); r.blocked++; } }
        }
        log('block list', `${r.blocked} customers blocked, ${r.listed} added to the list${reason ? ' – ' + reason : ''}`); return ok(r);
      }
      if ((m = /^\/api\/admin\/users\/([a-f0-9]{16})\/block$/.exec(p)) && M === 'POST') {
        const u = db.users.find(x => x.id === m[1]); if (!u) return err(404, 'Customer not found.');
        let removed = null;
        if (b.blocked) { blockUser(db, u, admin, b.reason);
          if (b.removeTickets) { // cancel their orders on competitions that haven't been drawn yet, so the tickets go back in the pot
            removed = { orders: 0, tickets: 0, paid: 0 };
            for (const o of db.orders.filter(x => x.userId === u.id && (x.status === 'pending' || x.status === 'confirmed'))) {
              if (!o.items.some(it => { const c = db.comps.find(y => y.id === it.compId); return c && c.status !== 'drawn' && !(c.winners || []).length; })) continue;
              if (o.status === 'confirmed') removed.paid += o.total || 0; removed.orders++; removed.tickets += o.items.reduce((a, i) => a + (i.tickets || []).length, 0);
              o.status = 'cancelled'; o.cancelledAt = iso(now()); o.cancelReason = 'blocked customer';
              for (const it of o.items) { const cc = db.comps.find(x => x.id === it.compId); if (cc) refreshComp(db, cc); }
            } waitlistAlerts(db); }
        }
        else { delete u.blocked; db.blockList = (db.blockList || []).filter(x => !(x.kind === 'email' ? x.value === u.email : x.value === normPhone(u.phone))); }
        log(b.blocked ? (removed ? 'blocked customer and removed tickets' : 'blocked customer') : 'unblocked customer', `${u.first} ${u.last}${b.blocked && u.blocked.reason ? ' – ' + u.blocked.reason : ''}${removed ? ` – ${removed.tickets} tickets in ${removed.orders} orders removed` : ''}`); return ok({ blocked: u.blocked || null, removed });
      }
      if ((m = /^\/api\/admin\/users\/([a-f0-9]{16})\/strikes$/.exec(p)) && M === 'POST') {
        const u = db.users.find(x => x.id === m[1]); if (!u) return err(404, 'Customer not found.');
        u.strikes = []; if (b.unban) delete u.strikeBanUntil; log(b.unban ? 'cleared strikes and lifted pause' : 'cleared strikes', `${u.first} ${u.last}`); return ok({ ok: true });
      }
      if ((m = /^\/api\/admin\/users\/([a-f0-9]{16})\/credit$/.exec(p)) && M === 'POST') {
        const u = db.users.find(x => x.id === m[1]); if (!u) return err(404, 'Not found.');
        const amount = int(b.amount); if (!amount || Math.abs(amount) > 10000000) return err(400, 'Enter an amount.');
        ensureWallet(u); const cr = b.wallet === 'credit';
        if ((cr ? u.credit : u.balance) + amount < 0) return err(400, `That would make the ${cr ? 'credit' : 'cash'} balance negative.`);
        if (cr) addCredit(u, amount, 'adjustment', str(b.note, 120) || 'Added by us'); else credit(u, amount, 'adjustment', str(b.note, 120) || 'Manual adjustment');
        log(cr ? 'adjusted credit' : 'adjusted balance', `${u.first} ${u.last} ${gbp(amount)}`);
        return ok({ balance: u.balance, credit: u.credit });
      }
      if (p === '/api/admin/app' && M === 'GET') {
        const nm = id => { const u = id && db.users.find(x => x.id === id); return u ? { id: u.id, name: `${u.first} ${u.last}`, town: u.address.town } : null; };
        return ok({ facebookUrl: s.facebookUrl || '', facebookGroupName: s.facebookGroupName || '', installs: db.installs.length, installedUsers: new Set(db.installs.filter(i => i.userId).map(i => i.userId)).size, pushSubs: db.pushSubs.length,
          pushUsers: [...new Set(db.pushSubs.filter(x => x.userId).map(x => x.userId))].map(nm).filter(Boolean),
          recentInstalls: db.installs.slice(-30).reverse().map(i => ({ at: i.at, platform: i.platform, user: nm(i.userId) })), canPush: !!h.sendPush && !!h.vapidPublic });
      }
      if (p === '/api/admin/push' && M === 'POST') {
        const title = str(b.title, 60), body2 = str(b.body, 160);
        const okLink = u => /^\/#?[a-z0-9-]*$/i.test(u || '') || (s.facebookUrl && u === s.facebookUrl) || /^https:\/\/(www\.|m\.|web\.)?(facebook\.com|fb\.watch|fb\.me|fb\.com)\/[^\s"<>]{0,300}$/i.test(u || '');
        if (b.url && !okLink(b.url)) return err(400, 'Links must be a page on this site or a Facebook link.');
        const url = b.url || '/';
        if (!title || !body2) return err(400, 'Enter a title and message.');
        let who = () => true, label = 'everyone';
        if (b.audience === 'entrants') {
          const c = db.comps.find(x => x.id === str(b.compId, 20)); if (!c) return err(400, 'Choose the competition.');
          const ids = new Set(db.orders.filter(o => o.userId && o.status === 'confirmed' && o.items.some(i => i.compId === c.id)).map(o => o.userId));
          who = sub => ids.has(sub.userId); label = 'entrants of ' + c.title;
        }
        const n = pushTo(db, who, { title, body: body2, url });
        if (b.liveAt) {
          const at = Date.parse(b.liveAt); if (!Number.isFinite(at)) return err(400, 'Live time is not valid.');
          const c = b.compId && db.comps.find(x => x.id === b.compId);
          db.nextLive = { at: iso(at), title: str(b.liveTitle, 80) || (c ? c.title : 'Live draw'), link: url, compId: c ? c.id : null };
          if (b.remind && at > now() + 60000) {
            db.pushQueue = (db.pushQueue || []).filter(q => q.kind !== 'live-reminder');
            db.pushQueue.push({ kind: 'live-reminder', at: iso(at), audience: b.audience === 'entrants' ? 'entrants' : 'all', compId: c ? c.id : null,
              payload: { title: '🔴 We\'re LIVE now!', body: `${db.nextLive.title} – the live draw is starting now. Tap to watch!`.slice(0, 160), url } });
          }
        }
        log('sent notification', `${title} → ${n} devices (${label})${b.liveAt ? ' · live ' + b.liveAt : ''}`); return ok({ sent: n });
      }
      if (p === '/api/admin/nextlive' && M === 'POST') {
        if (b.clear) { db.nextLive = null; log('removed homepage live countdown', ''); return ok({ ok: true }); }
        const at = Date.parse(b.at); if (!Number.isFinite(at)) return err(400, 'Enter the time of the draw.');
        const lk = String(b.link || '').trim(), link = !lk ? '/' : /^https:\/\/[^\s"'<>]{4,300}$/i.test(lk) ? lk : null; if (!link) return err(400, 'The link must start with https://');
        const c = b.compId ? db.comps.find(x => x.id === b.compId) : null;
        db.nextLive = { at: iso(at), title: str(b.title, 80) || (c ? c.title : 'Live draw'), link, compId: c ? c.id : null };
        log('set homepage live countdown', db.nextLive.title + ' · ' + db.nextLive.at); return ok({ ok: true });
      }
      if (p === '/api/admin/live' && M === 'POST') {
        const c = b.compId ? db.comps.find(x => x.id === b.compId) : null;
        const prevLive = db.live || {};
        db.live = { on: !!b.on, compId: c ? c.id : null, at: iso(now()), since: b.on ? (prevLive.on && prevLive.since ? prevLive.since : iso(now())) : prevLive.since || null };
        if (!b.on && prevLive.on) db.liveLast = { since: prevLive.since || prevLive.at || iso(now() - 6 * 3600e3), endedAt: iso(now()) };
        if (b.on) db.liveLast = null;
        if (b.on) db.chat.push({ id: newId(), room: 'live', userId: null, staff: true, name: s.siteName, town: '', text: `🔴 We're live! Drawing ${c ? c.title : 'now'} – good luck everyone!`, at: iso(now()) });
        if (b.on && b.notify !== false) pushTo(db, () => true, { title: '🔴 We\'re live!', body: c ? `Live draw: ${c.title} – join the chat now` : 'Live draw starting now – join the chat', url: c ? '/#comp-' + c.id : '/' });
        log(b.on ? 'went live' : 'ended live draw', c ? c.title : ''); return ok(db.live);
      }
      if (p === '/api/admin/levels/nudge' && M === 'POST') { const key = monthKey(now()), T = tiers(s); let n = 0;
        for (const id of (Array.isArray(b.ids) ? b.ids : []).slice(0, 100)) { const u = db.users.find(x => x.id === id); if (!u || u.lvNudge === key) continue; const sp = monthSpend(db, u.id, key), nx = T.find(t => t.min > sp); if (!nx) continue;
          const need = gbp(nx.min - sp), days = Math.ceil((monthStart(nextMonth(key)) - now()) / DAY); u.lvNudge = key; n++;
          pushTo(db, x => x.userId === u.id, { title: `So close to ${nx.name}! 🥇`, body: `Just ${need} more this month and you'll get ${nx.pct}% cashback on everything you've spent.`, url: '/#account' });
          if (u.marketing !== false) queueEmail(db, u.email, `You're ${need} away from ${nx.name} 🥇`, 'levels', wrapEmail(db, `Nearly ${nx.name}!`, `<p>Hi ${esc(u.first)}, you've spent <b>${gbp(sp)}</b> with us this month – just <b>${need}</b> more and you'll reach <b>${esc(nx.name)}</b>, with <b>${nx.pct}% cashback</b> on everything you've spent this month.</p><p>${days} day${days > 1 ? 's' : ''} left – good luck!</p>`)); }
        audit(db, admin, 'levels.nudge', `${n} customers`); return ok({ sent: n }, { dirty: true }); }
      if (p === '/api/admin/levels' && M === 'GET') {
        const key = monthKey(now()), T = tiers(s);
        const rows = db.users.map(u => { const sp = monthSpend(db, u.id, key), L = levelOf(s, sp), nx = T.find(t => t.min > sp) || null; return { id: u.id, name: `${u.first} ${u.last}`, town: u.address.town, phone: u.phone || '', spent: sp, level: L ? L.name : null, pct: L ? L.pct : 0, cashback: L ? Math.floor(sp * L.pct / 100) : 0, next: nx ? { name: nx.name, min: nx.min, pct: nx.pct, need: nx.min - sp } : null, nudged: u.lvNudge === key }; }).filter(r => r.spent > 0).sort((a, z) => z.spent - a.spent);
        // close to the next level: at least 60% of the way there (or within £10)
        const near = rows.filter(r => r.next && (r.spent >= r.next.min * 0.6 || r.next.need <= 1000)).sort((a, z) => a.next.need - z.next.need).slice(0, 50);
        return ok({ on: !!s.levelsOn, tiers: T, month: monthName(key), near, daysLeft: Math.ceil((monthStart(nextMonth(key)) - now()) / DAY), rows: rows.slice(0, 100), counts: T.map(t => ({ name: t.name, n: rows.filter(r => r.level === t.name).length })), owed: rows.reduce((a, r) => a + r.cashback, 0), creditOut: db.users.reduce((a, u) => a + (u.credit || 0), 0),
          paid: (db.levelPayouts || []).slice(-100).reverse().map(x => ({ ...x, monthName: monthName(x.month), user: userBrief(db, x.userId) })) });
      }
      if (p === '/api/admin/settings' && M === 'GET') { const { dna, cashflows, ...rest } = s; return ok({ ...rest, cashflowsSaved: !!(cashflows && cashflows.secretEnc), cardProvider: cardProvider(s), dnaConfigured: dnaKeysSet(s), dnaFromEnv: !!h.dnaEnv, cardLive: cardLive(s) }); }
      // ---- DNA Payments keys (owner only). The secret is encrypted at rest and never sent back to the browser.
      if (p === '/api/admin/hold' && M === 'GET') return ok({ waiting: db.users.filter(u => u.holdNotify).length, defaults: HOLD_DEFAULTS });
      if (p === '/api/admin/hold/preview' && M === 'POST') {
        const token = [...h.rand(18)].map(x => x.toString(16).padStart(2, '0')).join(''); db.holdPasses = (db.holdPasses || []).filter(x => Date.parse(x.exp) > now()).slice(-20);
        db.holdPasses.push({ token, exp: iso(now() + 12 * 3600e3) }); return ok({ ok: true }, { setPreview: token });
      }
      if (p === '/api/admin/jackpot' && M === 'GET') {
        await jpCommit(db); const J = db.jackpot || { history: [], round: null }, R = J.round;
        const T = R ? jpTickets(db, R.id) : [];
        return ok({ on: jpOn(s), round: R ? { n: R.n, startedAt: R.startedAt, pot: R.pot, seed: R.seed, cap: R.cap, min: R.min, added: R.added, orders: R.orders, entries: T.length, commit: R.commit } : null,
          history: (J.history || []).slice(0, 50).map(x => ({ ...x, salt: undefined })), settings: { pct: s.jackpotPct, seed: s.jackpotSeed, min: s.jackpotMin, cap: s.jackpotCap, pay: s.jackpotPay } }, { dirty: true });
      }
      if (p === '/api/admin/jackpot/topup' && M === 'POST') {
        const J = db.jackpot; if (!jpOn(s) || !J || !J.round) return err(400, 'Switch the jackpot on first.');
        const amt = Math.round(Number(b.amount) * 100); if (!(amt > 0) || amt > 100000) return err(400, 'Enter an amount between £0.01 and £1,000.');
        J.round.pot += amt; J.round.topups = (J.round.topups || 0) + amt; log('jackpot top-up', gbp(amt)); if (J.round.pot >= J.round.dropAt) jpDrop(db);
        return ok({ ok: true, pot: db.jackpot.round.pot });
      }
      if (p === '/api/admin/jackpot/paid' && M === 'POST') {
        const x = ((db.jackpot || {}).history || []).find(h0 => h0.round === int(b.round)); if (!x) return err(404, 'Round not found.');
        x.manualPaid = iso(now()); log('jackpot paid by hand', `Round ${x.round} – ${x.name} ${gbp(x.amount)}`); return ok({ ok: true });
      }
      if (p === '/api/admin/dna' && M === 'GET') {
        if (roleOf(admin) !== 'owner') return err(403, 'Only an owner can see payment keys.');
        const d = s.dna || {}; return ok({ fromEnv: !!h.dnaEnv, clientId: d.clientId || '', terminalId: d.terminalId || '', secretSet: !!d.secretEnc, secretHint: d.secretHint || '', test: d.test !== false, savedAt: d.savedAt || null, testedAt: d.testedAt || null, testOk: d.testOk ?? null, cardPayments: !!s.cardPayments, live: cardLive(s) });
      }
      if (p === '/api/admin/dna' && M === 'POST') {
        if (roleOf(admin) !== 'owner') return err(403, 'Only an owner can change payment keys.');
        const d = { ...(s.dna || {}) };
        if (b.clear) { delete s.dna; s.cardPayments = false; log('removed DNA Payments keys', 'card payments switched off'); return ok({ ok: true }); }
        if ('clientId' in b) d.clientId = str(b.clientId, 120); if ('terminalId' in b) d.terminalId = str(b.terminalId, 60); if ('test' in b) d.test = b.test !== false;
        if (b.secret) { const sec = String(b.secret).trim().slice(0, 300); d.secretEnc = await h.encrypt(sec); d.secretHint = '••••' + sec.slice(-4); }
        d.savedAt = iso(now()); d.testOk = null; s.dna = d; if ('cardPayments' in b) s.cardPayments = !!b.cardPayments && keysSet(s);
        log('updated DNA Payments keys', `${d.test !== false ? 'TEST' : 'LIVE'} terminal ${d.terminalId || '—'}${'cardPayments' in b ? ' · card payments ' + (s.cardPayments ? 'ON' : 'off') : ''}`);
        return ok({ ok: true, live: cardLive(s) });
      }
      if (p === '/api/admin/dna/test' && M === 'POST') {
        if (roleOf(admin) !== 'owner') return err(403, 'Only an owner can test payment keys.');
        if (!dnaKeysSet(s) || !h.dnaTest) return err(400, 'Add your DNA keys first.');
        let okT = false, why = ''; try { okT = await h.dnaTest(await dnaConfig(db)); } catch (e) { why = String(e.message || e).slice(0, 120); }
        if (s.dna) { s.dna.testedAt = iso(now()); s.dna.testOk = okT; } log('tested DNA Payments connection', okT ? 'OK' : 'failed ' + why);
        return okT ? ok({ ok: true }) : err(400, `DNA didn't accept these keys${why ? ' (' + why + ')' : ''}. Check the Client ID, Secret, Terminal ID and test/live setting.`);
      }
      // ---- Cashflows account details (owner only). Saved encrypted; the secret never goes back to the browser.
      // Taking payments through Cashflows is not switched on yet – this only stores the details until the connection is finished.
      if (p === '/api/admin/cashflows' && M === 'GET') {
        if (roleOf(admin) !== 'owner') return err(403, 'Only an owner can see payment details.');
        const d = s.cashflows || {}; return ok({ provider: cardProvider(s), cardPayments: !!s.cardPayments, live: cardLive(s), testedAt: d.testedAt || null, testOk: d.testOk ?? null, testWhy: d.testWhy || '', configId: d.configId || '', merchantId: d.merchantId || '', secretSet: !!d.secretEnc, secretHint: d.secretHint || '', test: d.test !== false, savedAt: d.savedAt || null, notes: d.notes || '' });
      }
      if (p === '/api/admin/cashflows' && M === 'POST') {
        if (roleOf(admin) !== 'owner') return err(403, 'Only an owner can change payment details.');
        const d = { ...(s.cashflows || {}) }, before = [d.configId, d.test !== false, d.secretEnc].join('|');
        if (b.clear) { delete s.cashflows; log('removed Cashflows details', ''); return ok({ ok: true }); }
        if ('configId' in b) d.configId = str(b.configId, 120); if ('notes' in b) d.notes = str(b.notes, 500); if ('test' in b) d.test = b.test !== false;
        if (b.secret) { const sec = String(b.secret).trim().slice(0, 400); d.secretEnc = await h.encrypt(sec); d.secretHint = '••••' + sec.slice(-4); }
        if ('provider' in b) { s.cardProvider = b.provider === 'cashflows' ? 'cashflows' : 'dna'; if (!keysSet(s)) s.cardPayments = false; }
        d.savedAt = iso(now()); if ([d.configId, d.test !== false, d.secretEnc].join('|') !== before) { d.testOk = null; d.testWhy = ''; } s.cashflows = d;
        if (b.cardPayments && cardProvider(s) === 'cashflows' && !(s.cashflows && s.cashflows.testOk) && !b.provider) return err(400, 'Press Test connection first – card payments can only be switched on once Cashflows has accepted your details.');
        if ('cardPayments' in b) { s.cardPayments = !!b.cardPayments && keysSet(s); log('card payments ' + (s.cardPayments ? 'ON' : 'off'), 'provider ' + cardProvider(s)); }
        log('updated Cashflows details', `${d.test !== false ? 'TEST' : 'LIVE'} config ${d.configId || '—'}${'provider' in b ? ' · card provider ' + cardProvider(s) : ''}`);
        return ok({ ok: true });
      }
      if (p === '/api/admin/cashflows/test' && M === 'POST') {
        if (roleOf(admin) !== 'owner') return err(403, 'Only an owner can test payment details.');
        const cfg = await cfConfig(db); if (!cfg || !h.cfTest) return err(400, 'Add your Cashflows details first.');
        let okT = false, why = ''; try { okT = await h.cfTest(cfg); } catch (e) { why = String(e.message || e).slice(0, 120); }
        if (s.cashflows) { s.cashflows.testedAt = iso(now()); s.cashflows.testOk = okT; s.cashflows.testWhy = okT ? '' : why; } log('tested Cashflows connection', okT ? 'OK' : 'failed ' + why);
        return okT ? ok({ ok: true }) : err(400, `Cashflows didn't accept these details${why ? ' (' + why + ')' : ''}. Check the Configuration ID, API key and test/live setting.`);
      }
      if (p === '/api/admin/settings' && M === 'POST') {
        if ('termsFull' in b) s.termsFull = text(b.termsFull, 30000);
        if ('privacyPolicy' in b) s.privacyPolicy = text(b.privacyPolicy, 30000);
        const bankBefore = [s.accountName, s.sortCode, s.accountNumber].join('|');
        const keys = ['siteName', 'tagline', 'siteUrl', 'emailFrom', 'contactEmail', 'bankName', 'accountName', 'sortCode', 'accountNumber', 'postalAddress', 'facebookUrl', 'facebookGroupName'];
        if ('metaPixelId' in b) { const v = str(b.metaPixelId, 30).replace(/\s/g, ''); if (v && !/^\d{6,20}$/.test(v)) return err(400, 'Meta Pixel ID should be just the number, e.g. 1234567890123456.'); s.metaPixelId = v; }
        for (const k of keys) if (k in b) s[k] = str(b[k], 300);
        if ('bankNote' in b) s.bankNote = str(b.bankNote, 300); if ('bankPayments' in b) s.bankPayments = b.bankPayments === true || b.bankPayments === 'true'; if ('bankNoteOn' in b) s.bankNoteOn = b.bankNoteOn === true || b.bankNoteOn === 'true' || b.bankNoteOn === 'on';
        if (bankBefore.replace(/\|/g, '') && [s.accountName, s.sortCode, s.accountNumber].join('|') !== bankBefore) { s.bankChangedAt = iso(now()); log('changed bank details', `${s.accountName} ${s.sortCode} ••••${String(s.accountNumber || '').slice(-4)}`);
          if (b.resendPending) for (const o of db.orders.filter(x => x.status === 'pending' && !x.cardOnly && x.userId && (x.due ?? x.total) > 0)) { const u = db.users.find(x => x.id === o.userId); if (u) emailPending(db, u, o, 'bank'); } }
        if (s.facebookUrl && !/^https:\/\//.test(s.facebookUrl)) return err(400, 'Facebook link must start with https://');
        if (s.siteUrl && !/^https?:\/\//.test(s.siteUrl)) return err(400, 'Site address must start with https://');
        if ('terms' in b) s.terms = text(b.terms, 8000);
        if ('reservationHours' in b) s.reservationHours = Math.min(336, Math.max(1, int(b.reservationHours) || 12));
        if ('cardPayments' in b) s.cardPayments = (b.cardPayments === true || b.cardPayments === 'true' || b.cardPayments === 'on') && keysSet(s);
        if ('eliteWeekly' in b) s.eliteWeekly = !!b.eliteWeekly;
        if ('eliteMonthly' in b) s.eliteMonthly = !!b.eliteMonthly;
        if ('eliteMonthlyPrize' in b) s.eliteMonthlyPrize = str(b.eliteMonthlyPrize, 60) || '£100 Cash';
        if ('eliteMonthlyMin' in b) s.eliteMonthlyMin = Math.max(0, int(b.eliteMonthlyMin) || 0);
        if ('eliteMonthlyMethod' in b) s.eliteMonthlyMethod = DRAW_METHODS.includes(b.eliteMonthlyMethod) ? b.eliteMonthlyMethod : 'lms';
        if ('offerPct' in b) s.offerPct = Math.max(5, Math.min(80, int(b.offerPct) || 30));
        if ('offerQty' in b) s.offerQty = Math.max(1, Math.min(20, int(b.offerQty) || 3));
        if ('offerMins' in b) s.offerMins = Math.max(2, Math.min(60, int(b.offerMins) || 10));
        if ('urgentPct' in b) s.urgentPct = Math.max(50, Math.min(99, int(b.urgentPct) || 90));
        if ('clubName' in b) s.clubName = str(b.clubName, 40) || 'Elite Club';
        if ('clubPrice' in b) s.clubPrice = Math.max(0, Math.min(100000, int(b.clubPrice) || 0));
        if ('clubPerks' in b) s.clubPerks = text(b.clubPerks, 600);
        if ('bigWinMin' in b) s.bigWinMin = Math.max(0, Math.min(10000000, int(b.bigWinMin) || 0)); if ('dailySummary' in b) s.dailySummary = !!b.dailySummary;
        if ('notifyEmail' in b) { const v = str(b.notifyEmail, 200).trim(); if (v && !v.split(/[,; ]+/).every(x => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x))) return err(400, 'Notification email doesn’t look right.'); s.notifyEmail = v.split(/[,; ]+/).filter(Boolean).join(', '); }
        for (const k of ['notifyNew', 'notifyPaid', 'notifyFree', 'notifyManual', 'drawAlerts', 'basketEmails', 'clubOn', 'offerOn', 'urgentAlerts', 'notifyClaims']) if (k in b) s[k] = b[k] === true || b[k] === 'true' || b[k] === 'on';
        if ('santaOn' in b) s.santaOn = !!b.santaOn; if ('santaCode' in b) s.santaCode = str(b.santaCode, 20).toUpperCase().replace(/[^A-Z0-9]/g, ''); if ('santaMsg' in b) s.santaMsg = str(b.santaMsg, 120); if ('santaDelay' in b) s.santaDelay = Math.max(3, Math.min(600, int(b.santaDelay) || 25)); if ('santaFrom' in b) s.santaFrom = b.santaFrom && Number.isFinite(Date.parse(b.santaFrom)) ? iso(Date.parse(b.santaFrom)) : null; if ('santaTo' in b) s.santaTo = b.santaTo && Number.isFinite(Date.parse(b.santaTo)) ? iso(Date.parse(b.santaTo)) : null;
        if ('eliteWeeklyPrize' in b) s.eliteWeeklyPrize = str(b.eliteWeeklyPrize, 60) || '£50 Cash';
        if ('eliteWeeklyMin' in b) s.eliteWeeklyMin = Math.max(0, int(b.eliteWeeklyMin) || 0);
        if ('refReward' in b || 'refFriendReward' in b) { const was = s.refReward > 0 || s.refFriendReward > 0; if ('refReward' in b) s.refReward = Math.max(0, Math.min(10000, int(b.refReward) || 0)); if ('refFriendReward' in b) s.refFriendReward = Math.max(0, Math.min(10000, int(b.refFriendReward) || 0)); if (!was && (s.refReward > 0 || s.refFriendReward > 0)) s.refRewardFrom = iso(now()); }
        if ('gameSeason' in b && DEFAULT_THEMES[b.gameSeason]) s.gameSeason = b.gameSeason;
        if (b.gameThemes && typeof b.gameThemes === 'object') { const out = {}; const col = v => /^#[0-9a-f]{6}$/i.test(String(v)) ? String(v) : null;
          for (const k of Object.keys(DEFAULT_THEMES)) { const t = b.gameThemes[k]; if (!t || typeof t !== 'object') continue; const o = {};
            for (const f of ['c1', 'c2', 'bg', 'accent', 'win', 'keeper', 'kit']) { const v = col(t[f]); if (v) o[f] = v; }
            for (const f of ['name', 'title', 'lose']) if (t[f] != null) o[f] = str(t[f], 40);
            for (const f of ['particles', 'fill']) if (t[f] != null) o[f] = String(t[f]).split(',').map(iwIcon).filter(Boolean).slice(0, 10).join(',');
            for (const f of ['pinata', 'ball']) if (t[f] != null) o[f] = iwIcon(t[f]);
            if (['classic', 'xmas', 'spooky', 'party'].includes(t.deco)) o.deco = t.deco;
            out[k] = o; }
          s.gameThemes = { ...(s.gameThemes || {}), ...out }; }
        if ('jackpotOn' in b) s.jackpotOn = !!b.jackpotOn; if ('jackpotPct' in b) s.jackpotPct = Math.max(0, Math.min(20, Math.round((Number(b.jackpotPct) || 0) * 100) / 100));
        if ('jackpotSeed' in b) s.jackpotSeed = Math.max(0, Math.min(100000, int(b.jackpotSeed) || 0)); if ('jackpotPay' in b) s.jackpotPay = b.jackpotPay === 'cash' ? 'cash' : 'credit';
        if ('jackpotCap' in b) s.jackpotCap = Math.max(500, Math.min(1000000, int(b.jackpotCap) || 25000)); if ('jackpotMin' in b) s.jackpotMin = Math.max(0, Math.min(s.jackpotCap - 100, int(b.jackpotMin) || 0));
        if (['jackpotOn', 'jackpotPct', 'jackpotSeed', 'jackpotCap', 'jackpotMin', 'jackpotPay'].some(k => k in b)) jackpotSweep(db);
        if ('postalOn' in b) s.postalOn = !!b.postalOn;
        if ('holdMode' in b) s.holdMode = ['launch', 'maintenance', 'upgrade'].includes(b.holdMode) ? b.holdMode : 'launch';
        if ('holdTitle' in b) s.holdTitle = str(b.holdTitle, 80); if ('holdText' in b) s.holdText = text(b.holdText, 600); if ('holdAuto' in b) s.holdAuto = !!b.holdAuto;
        if ('holdAt' in b) { const t0 = Date.parse(b.holdAt); s.holdAt = b.holdAt && !isNaN(t0) ? new Date(t0).toISOString() : ''; }
        if ('holdOn' in b) { if (b.holdOn) s.holdOn = true; else openSite(db, admin.email); }
        if ('dcmsCode' in b) s.dcmsCode = !!b.dcmsCode; if ('strikesOn' in b) s.strikesOn = !!b.strikesOn; if ('strikeLimit' in b) s.strikeLimit = Math.max(1, Math.min(20, int(b.strikeLimit) || 5)); if ('strikeBanDays' in b) s.strikeBanDays = Math.max(1, Math.min(365, int(b.strikeBanDays) || 7)); if ('strikeExpiryDays' in b) s.strikeExpiryDays = Math.max(7, Math.min(730, int(b.strikeExpiryDays) || 90)); if ('minSpend' in b) s.minSpend = Math.max(0, Math.min(100000, int(b.minSpend) || 0));
        if ('quickAddTarget' in b) s.quickAddTarget = Math.max(100, Math.min(10000, int(b.quickAddTarget) || 750)); if ('bankDiscount' in b) s.bankDiscount = Math.max(0, Math.min(20, Math.round((Number(b.bankDiscount) || 0) * 100) / 100)); if ('uniquePence' in b) s.uniquePence = !!b.uniquePence;
        if ('birthdayOn' in b) s.birthdayOn = !!b.birthdayOn; if ('remindersOn' in b) s.remindersOn = !!b.remindersOn;
        if ('birthdayCredit' in b) s.birthdayCredit = Math.max(0, Math.min(2000, int(b.birthdayCredit) || 0));
        if ('dgOn' in b) s.dgOn = !!b.dgOn; if ('dgGame' in b) s.dgGame = [...DG_GAMES, 'alternate', 'schedule'].includes(b.dgGame) ? b.dgGame : 'vault'; if (b.dgWeek && typeof b.dgWeek === 'object') s.dgWeek = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map(d => [d, DG_GAMES.includes(b.dgWeek[d]) ? b.dgWeek[d] : DG_WEEK[d]])); if ('dgShare' in b) s.dgShare = !!b.dgShare;
        if ('dgGroupUrl' in b) s.dgGroupUrl = /^https:\/\/(www\.|m\.)?facebook\.com\//.test(String(b.dgGroupUrl)) ? str(b.dgGroupUrl, 200) : ''; if ('dgTesters' in b) s.dgTesters = str(b.dgTesters, 500); if ('dgMinSpend' in b) s.dgMinSpend = Math.max(0, Math.min(100000, int(b.dgMinSpend) || 0)); if ('dgSpendDays' in b) s.dgSpendDays = Math.max(1, Math.min(90, int(b.dgSpendDays) || 7)); if ('dgMax' in b) s.dgMax = Math.max(0, Math.min(100000, int(b.dgMax) || 0)); if ('dgMaxTickets' in b) s.dgMaxTickets = Math.max(0, Math.min(1000, int(b.dgMaxTickets) || 0));
        if (Array.isArray(b.dgPrizes)) s.dgPrizes = b.dgPrizes.slice(0, 10).map(x => ({ k: ['credit', 'ticket', 'none'].includes(x.k) ? x.k : 'none', amount: x.k === 'credit' ? Math.max(1, Math.min(10000, int(x.amount) || 0)) : undefined, compId: x.k === 'ticket' ? str(x.compId, 20) : undefined, qty: x.k === 'ticket' ? Math.max(1, Math.min(1000, int(x.qty) || 1)) : undefined, w: Math.max(0, Math.min(1000, Number(x.w) || 0)) })).filter(x => x.w > 0);
        if ('winbackOn' in b) { if (b.winbackOn && !s.winbackOn) s.winbackFrom = iso(now()); s.winbackOn = !!b.winbackOn; } if ('winbackDays' in b) s.winbackDays = Math.max(7, Math.min(365, int(b.winbackDays) || 21)); if ('winbackCredit' in b) s.winbackCredit = Math.max(0, Math.min(2000, int(b.winbackCredit) || 0));
        if ('badLuckOn' in b) { if (b.badLuckOn && !s.badLuckOn) s.badLuckFrom = iso(now()); s.badLuckOn = !!b.badLuckOn; } if ('badLuckSpend' in b) s.badLuckSpend = Math.max(100, Math.min(100000, int(b.badLuckSpend) || 2000)); if ('badLuckCredit' in b) s.badLuckCredit = Math.max(0, Math.min(2000, int(b.badLuckCredit) || 0));
        if ('levelsOn' in b) { s.levelsOn = !!b.levelsOn; if (s.levelsOn && !s.levelsFrom) s.levelsFrom = iso(now()); }
        if (Array.isArray(b.levels)) s.levels = b.levels.slice(0, 6).map(x => ({ name: str(x.name, 20) || 'Level', min: Math.max(0, Math.min(10000000, int(x.min) || 0)), pct: Math.max(0, Math.min(20, Number(x.pct) || 0)) })).filter(x => x.min > 0 && x.pct > 0);
        if ('refRewardMin' in b) s.refRewardMin = Math.max(0, Math.min(100000, int(b.refRewardMin) || 0));
        if ('eliteWeeklyMethod' in b) s.eliteWeeklyMethod = DRAW_METHODS.includes(b.eliteWeeklyMethod) ? b.eliteWeeklyMethod : 'lms';
        for (const k of ['eliteWeeklyPay', 'eliteMonthlyPay']) if (k in b) s[k] = ['cash', 'credit', 'none'].includes(b[k]) ? b[k] : 'cash';
        for (const k of ['eliteWeeklyDraw', 'eliteMonthlyDraw']) if (k in b) s[k] = b[k] === 'auto' ? 'auto' : 'live';
        if ('eliteMonthlyHour' in b) s.eliteMonthlyHour = Math.max(0, Math.min(23, int(b.eliteMonthlyHour) || 0));
        if ('eliteSkipMonthEnd' in b) s.eliteSkipMonthEnd = !!b.eliteSkipMonthEnd;
        for (const k of ['eliteWeeklyImage', 'eliteMonthlyImage']) if (k in b) s[k] = /^(\/uploads\/[a-f0-9]+\.(jpg|png|webp)|[a-z0-9_-]+\.(jpg|jpeg|png|webp|svg))$/i.test(String(b[k] || '')) ? String(b[k]) : '';
        for (const k of ['eliteWeeklyNext', 'eliteWeeklyStep', 'eliteMonthlyNext', 'eliteMonthlyStep']) if (k in b) s[k] = Math.max(k.endsWith('Step') ? 0 : 1, Math.min(100000, int(b[k]) || 0));
        if (['eliteWeekly', 'eliteMonthly', 'eliteWeeklyPrize', 'eliteMonthlyPrize', 'eliteWeeklyMin', 'eliteMonthlyMin', 'eliteWeeklyMethod', 'eliteMonthlyMethod', 'eliteWeeklyPay', 'eliteMonthlyPay', 'eliteWeeklyDraw', 'eliteMonthlyDraw', 'eliteMonthlyHour', 'eliteSkipMonthEnd', 'eliteWeeklyNext', 'eliteWeeklyStep', 'eliteMonthlyNext', 'eliteMonthlyStep', 'eliteWeeklyImage', 'eliteMonthlyImage'].some(k => k in b)) { applyElite(db); ensureElite(db); }
        if ('categories' in b) s.categories = String(b.categories).split(/\n|,/).map(x => str(x, 40)).filter(Boolean).slice(0, 30);
        log('updated settings'); return ok(s);
      }
      if (p === '/api/admin/emails' && M === 'GET') return ok(db.emails.slice(0, 200));
      if (p === '/api/admin/audit' && M === 'GET') return ok(db.audit.slice(0, 300));
      return err(404, 'Not found');
    }

    function reallocate(db, o) {
      for (const it of o.items) {
        const c = db.comps.find(x => x.id === it.compId);
        if (!c || ['drawing', 'drawn'].includes(c.status)) return `${it.title} has already been drawn – refund this customer.`;
        const held = holdings(db, c.id);
        if (it.tickets.every(t => !held.has(t))) continue;
        const fresh = allocate(db, c, it.qty);
        if (!fresh) return `Not enough tickets left in ${it.title} – refund this customer.`;
        it.tickets = fresh;
      }
      return null;
    }
    // how a win is paid out automatically: 'cash' (withdrawable), 'credit' (spend-only) or 'none' (arranged by hand)
    const payOf = c => c.prizePay || (c.cashPrize ? 'cash' : 'none');
    const GAME_LABEL = { duck: 'Duck race', race: 'Race Around Sheppey', banker: 'Elite Banker' };
    // draws the next prize of a competition – used by the admin draw button and by the automatic draw
    async function doDraw(db, c, b, admin) {
      const log = (a, d) => audit(db, admin, a, d, '');
        const prizes = c.prizes.length ? c.prizes : [c.title];
        c.winners = c.winners || [];
        if (c.status === 'drawn' || c.winners.length >= prizes.length) return err(400, 'Every prize in this competition has been drawn.');
        if (!['soldout', 'ended', 'drawing'].includes(c.status)) {
          if (!b.force) return err(400, 'This competition hasn’t sold out yet.', { needsForce: true });
          if (c.status !== 'live' && c.status !== 'closed') return err(400, 'This competition can’t be drawn.');
        }
        const gmode = c.gameMode || 'standard';
        if (gmode === 'banker') return err(400, 'Elite Banker competitions are played in the game studio.');
        if (gmode === 'banker') return err(400, 'Elite Banker is played from the game board.');
        if (gmode === 'hilo') return err(400, 'Higher or Lower is played from the game board.');
        if (gmode !== 'standard' && b.method !== 'game') return err(400, 'Use the race start button for this game.');
        if (gmode === 'standard' && !['number', 'wheel', 'reel', 'plinko', 'slots', 'lms', 'scratch', 'race', 'duck', 'marble', 'rocket', 'tower', 'bingo'].includes(b.method)) return err(400, 'Choose how to reveal the winner.');
        if (c.winners.some(w => (w.race && Date.parse(w.race.endAt) > now()) || (w.show && Date.parse(w.revealAt) > now()))) return err(400, 'Wait for the current reveal to finish.');
        if (c.game && c.game.kind === 'lms' && c.game.phase === 'running') return err(400, 'Finish the Last Man Standing game first.');
        { const ub = unpaidBlock(db, c); if (ub) return err(409, ub, { unpaid: true }); }
        const pool = entrantPool(db, c);
        if (!pool.tickets.length) return err(400, 'There are no confirmed tickets left to draw from.');
        if (b.method === 'bingo') return await bingoDraw(db, c, b, admin, pool, prizes);
        let pick, gameRange = null;
        if (b.method === 'number') {
          const n = int(b.number);
          pick = pool.tickets.find(x => x[0] === n);
          if (pick) { c.proofs = c.proofs || []; c.proofs.push({ n: c.proofs.length + 1, label: `${prizes[c.winners.length]} – Google number`, at: iso(now()), kind: 'manual', count: pool.tickets.length, ticket: n, name: pool.groups[pick[1]].name, note: 'Number generated on Google by the host, live on stream' }); }
          if (!pick) return err(400, c.winners.some(w => w.ticket === n) ? `Ticket #${n} has already won a prize – generate another number.` : `Ticket #${n} isn’t a confirmed entry – generate another number (1–${c.totalTickets}).`);
        } else if (b.method === 'race' || b.method === 'duck') {
          if (pool.tickets.length > 25) return err(400, `A race can have up to 25 entrants – this draw has ${pool.tickets.length} tickets. Choose another reveal.`);
          gameRange = pool.tickets; pick = (await provablePick(db, c, gameRange, pool, `${prizes[c.winners.length]} – ${b.method === 'duck' ? 'duck race' : 'race'}`)).pick;
        } else if (b.method === 'rocket' || b.method === 'tower') {
          const cap = b.method === 'rocket' ? 150 : 120;
          if (pool.tickets.length > cap) return err(400, `${b.method === 'rocket' ? 'Rocket Launch' : 'Tower Drop'} takes up to ${cap} tickets – this draw has ${pool.tickets.length.toLocaleString()}. Choose another reveal.`);
          gameRange = pool.tickets; pick = (await provablePick(db, c, gameRange, pool, `${prizes[c.winners.length]} – ${b.method === 'rocket' ? 'Rocket Launch' : 'Tower Drop'}`)).pick;
        } else if (b.method === 'marble') {
          if (pool.tickets.length > 1000) return err(400, `Marble Run takes up to 1,000 tickets – this draw has ${pool.tickets.length.toLocaleString()}. Choose another reveal.`);
          gameRange = pool.tickets; pick = (await provablePick(db, c, gameRange, pool, `${prizes[c.winners.length]} – Marble Run`)).pick;
        } else if (b.method === 'game') {
          const ri = c.winners.length, per = Math.ceil(c.totalTickets / (c.races || 1)), lo = ri * per + 1, hi = Math.min(c.totalTickets, (ri + 1) * per);
          gameRange = pool.tickets.filter(x => x[0] >= lo && x[0] <= hi);
          if (!gameRange.length) return err(400, `There are no confirmed entries in race ${ri + 1} (tickets ${lo}–${hi}).`);
          if (c.winners.some(w => w.race && Date.parse(w.race.endAt) > now())) return err(400, 'Wait for the current race to finish.');
          pick = (await provablePick(db, c, gameRange, pool, `${prizes[c.winners.length]} – race ${ri + 1}`)).pick;
        } else pick = (await provablePick(db, c, pool.tickets, pool, `${prizes[c.winners.length]} – ${({ wheel: 'wheel spin', reel: 'name reveal', plinko: 'Sheppey Drop', slots: 'number slots', lms: 'Last Man Standing', scratch: 'scratch card' })[b.method]}`)).pick;
        const g = pool.groups[pick[1]];
        const extra = { method: b.method };
        if (gameRange) {
          const rmode = b.method === 'game' ? gmode : b.method;
          const laps = Math.min(5, Math.max(1, int(b.laps) || c.raceLaps || 1)), startAt = now() + 4500, dur = raceDur(rmode, laps);
          extra.race = { field: gameRange.map(x => x[0]).sort((a, z) => a - z), names: {}, seed: h.randInt(1e9), mode: rmode, laps, startAt: iso(startAt), dur, endAt: iso(startAt + dur + 2500), index: c.winners.length, of: b.method === 'game' ? (c.races || 1) : prizes.length };
          for (const [t, gi] of gameRange) extra.race.names[t] = { name: pool.groups[gi].name, town: pool.groups[gi].town };
          extra.revealAt = extra.race.endAt;
        }
        if (['wheel', 'number', 'reel', 'plinko', 'slots', 'lms', 'scratch'].includes(b.method)) {
          const startAt = now() + 1500, digits = String(unl(c) ? Math.max(1, ...pool.tickets.map(t => t[0])) : c.totalTickets).length;
          const dur = { wheel: 8000, number: 6500, reel: 7000, plinko: digits * 2600 + 2200, slots: digits * 1700 + 3000, lms: 14000, scratch: 7500 }[b.method];
          extra.show = { kind: b.method, startAt: iso(startAt), dur, number: ['number', 'plinko', 'slots', 'lms'].includes(b.method) ? pick[0] : null, digits, seed: h.randInt(1e9) };
          if (b.method === 'lms') { const short = n => { const w = String(n || '').trim().split(/\s+/); return w.length > 1 ? w[0] + ' ' + w[w.length - 1][0] + '.' : (w[0] || 'Player'); }; const rest = pool.tickets.filter(t => t[0] !== pick[0]).sort(() => h.randInt(1000) - 500).slice(0, 23); const pw = pool.tickets.find(t => t[0] === pick[0]); extra.show.field = [...(pw ? [pw] : []), ...rest].sort((a, b) => a[0] - b[0]).map(t => [t[0], short(pool.groups[t[1]].name)]); }
          extra.revealAt = iso(startAt + dur + 1500);
        }
        const w = recordWin(db, c, g, pick[0], extra, admin);
        log('drew winner', `${c.title} – ${w.prize}: #${w.ticket} ${w.name} (${w.method}${w.method === 'number' ? ' ' + w.ticket : ''})`);
        return ok({ winner: w, remaining: prizes.length - c.winners.length, status: c.status, pool, serverNow: now() });
    }
    function recordWin(db, c, g, ticket, extra, admin) {
      const prizes = c.prizes.length ? c.prizes : [c.title];
      const idx = c.winners.length;
      const w = Object.assign({ prize: prizes[idx], prizeIndex: idx, ticket, userId: g.userId, orderRef: g.ref, name: g.name, town: g.town, at: iso(now()), by: admin.email }, extra);
      // ✨ a golden ticket that wins the main prize (the last one drawn) wins the golden prize instead
      if (goldOn(c) && idx === prizes.length - 1 && isGoldenTicket(db, c, ticket)) { w.golden = true; w.basePrize = w.prize; w.prize = c.golden.prize; }
      if (!w.amount && (payOf(c) === 'cash' || payOf(c) === 'credit')) w.amount = parsePence(w.prize);
      c.winners.push(w);
      c.status = c.winners.length >= prizes.length ? 'drawn' : 'drawing';
      if (c.status === 'drawn') c.drawnAt = iso(now());
      w.email = g.email || '';
      if (w.revealAt && Date.parse(w.revealAt) > now()) w.notifyPending = true; else finishWin(db, c, w);
      return w;
    }
    // a prize of free tickets: a confirmed £0 order in the chosen competition, in the winner's name
    function giveTickets(db, c, w, wu) {
      if (w.ticketsGiven || w.ticketsProblem) return;
      const tc = db.comps.find(x => x.id === c.prizeTicketsComp), want = c.prizeTicketsQty || 0;
      if (!tc || tc.status !== 'live' || !want) { w.ticketsProblem = `${tc ? tc.title + ' isn’t open' : 'The competition no longer exists'} – give the ${want} tickets by hand.`; return; }
      const av = stats(db, tc).available, qty = av === null ? want : Math.min(want, av);
      if (!qty) { w.ticketsProblem = `${tc.title} has sold out – give the winner something else.`; return; }
      const tickets = allocate(db, tc, qty), name = String(w.name || '').split(' ');
      const o = { id: newId(), ref: newRef(db), userId: wu ? wu.id : null, source: 'prize', status: 'confirmed', total: 0, createdAt: iso(now()), confirmedAt: iso(now()), confirmedBy: `Prize – ${c.title}`,
        items: [{ compId: tc.id, title: tc.title, qty, unit: 0, amount: 0, tickets }], prizeOf: { compId: c.id, title: c.title, ticket: w.ticket } };
      if (!wu) o.postal = { first: name[0] || 'Winner', last: name.slice(1).join(' ') || '-', town: w.town || '', email: w.email || '' };
      db.orders.push(o); refreshComp(db, tc);
      w.ticketsGiven = { compId: tc.id, title: tc.title, qty, ref: o.ref, first: tickets[0], last: tickets[tickets.length - 1] }; w.paidTo = 'tickets'; w.credited = true;
      if (qty < want) w.ticketsProblem = `Only ${qty} of ${want} tickets were left in ${tc.title} – make up the difference by hand.`;
      jackpotSweep(db);
    }
    function finishWin(db, c, w) {
      const wu = w.userId ? db.users.find(x => x.id === w.userId) : null;
      if (payOf(c) === 'tickets') giveTickets(db, c, w, wu);
      // paid when the reveal / race animation has finished (finishWin runs then)
      if (wu && payOf(c) !== 'none' && w.amount && !w.credited) { if (payOf(c) === 'credit') { addCredit(wu, w.amount, 'win', `${c.title} – ${w.prize}`); w.paidTo = 'credit'; } else { credit(wu, w.amount, 'win', `${c.title} – ${w.prize}`); w.paidTo = 'cash'; } w.credited = true; }
      if (wu) emailWinner(db, wu.email, wu.first, c, w); else if (w.email) emailWinner(db, w.email, w.name.split(' ')[0], c, w);
      if (wu) pushTo(db, sub => sub.userId === wu.id, { title: 'You\'ve won! 🏆', body: w.ticketsGiven ? `${w.ticketsGiven.qty} free tickets in ${w.ticketsGiven.title} – from ticket #${w.ticket} in ${c.title}` : `${w.prize} in ${c.title} – ticket #${w.ticket}`, url: '/#account-wins' });
    }
    const raceDur = (mode, laps) => mode === 'rocket' ? 36000 : mode === 'tower' ? 38000 : mode === 'marble' ? 34000 : mode === 'race' ? 6000 + laps * 13000 : 2000 + laps * 15000;
    const BK_FRACS = [0.002, 0.005, 0.01, 0.02, 0.03, 0.05, 0.075, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.6, 0.7, 0.75, 0.8, 0.9, 1];
    const BK_ROUNDS = [5, 3, 3, 3, 3, 3], BK_FACTOR = [0.3, 0.45, 0.6, 0.72, 0.84, 0.95];
    const niceP = v => v < 100 ? Math.max(1, Math.round(v / 5) * 5) : v < 1000 ? Math.round(v / 25) * 25 : Math.round(v / 50) * 50;
    function bankerValues(max) {
      const out = [];
      for (const f of BK_FRACS.slice(0, -1)) { let v = niceP(max * f); while (out.includes(v)) v += v < 100 ? 5 : v < 1000 ? 25 : 50; out.push(Math.min(v, max - 1)); }
      out.push(max); return out;
    }
    // ---------- progressive jackpot ----------
    // A % of the money paid on every confirmed order goes into the pot. Each round has a secret drop point between the
    // minimum and the "must drop by" cap, picked at random when the round starts and committed to with a hash.
    // When the pot reaches it, one confirmed ticket bought (or entered free by post) during the round wins.
    // with postal entry switched off, take its section and mentions out of the full terms the site shows
    const noPostal = t => String(t || '').replace(/\n?#+\s*Free postal entry[\s\S]*?(?=\n#+\s|$)/i, '').replace(/,? or for free using our postal route \(below\)/i, '');
    // ---------- holding page: launch countdown / maintenance / switching to cards ----------
    const HOLD_DEFAULTS = { launch: ['WE’RE LAUNCHING SOON', 'Register now so you’re ready to play the second we open – and download the app so you never miss a draw.'],
      maintenance: ['UNDER MAINTENANCE', 'We’re making a few improvements behind the scenes. We’ll be back very shortly – register or download the app and we’ll tell you the moment we’re back.'],
      upgrade: ['BRINGING NEW THINGS', 'We’re switching on card payments and instant wins! Back very soon – register or download the app and we’ll tell you the moment we’re back.'] };
    const holdAllowed = (M, p) => (M === 'GET' && (p === '/api/site' || p === '/api/me' || p === '/api/push/key')) || /^\/api\/auth\//.test(p) || p === '/api/hold/notify' || p === '/api/unsubscribe' || /^\/api\/push\//.test(p);
    const holdPass = (db, tok) => !!(tok && (db.holdPasses || []).some(x => x.token === tok && Date.parse(x.exp) > now()));
    const holdView = (db, req) => { const s = db.settings, pass = holdPass(db, req.previewToken); if (!s.holdOn && !pass) return null; const mode = HOLD_DEFAULTS[s.holdMode] ? s.holdMode : 'launch';
      return { mode, title: s.holdTitle || HOLD_DEFAULTS[mode][0], text: s.holdText || HOLD_DEFAULTS[mode][1], at: s.holdAt || null, auto: !!s.holdAuto, previewing: pass, off: !s.holdOn }; };
    function openSite(db, by) {
      const s = db.settings; if (!s.holdOn) return false; const mode = s.holdMode; s.holdOn = false; let n = 0;
      for (const u of db.users) { if (!u.holdNotify) continue; u.holdNotify = false; n++;
        const t = mode === 'launch' ? '🚀 We’re live!' : '✅ We’re back!', body = mode === 'launch' ? 'Sheppey Elite Raffles is open – the first prizes are waiting for you.' : mode === 'upgrade' ? 'Card payments and instant wins are now live – come and play!' : 'Everything’s back up and running – come and play!';
        pushTo(db, x => x.userId === u.id, { title: t, body, url: '/#home' });
        queueEmail(db, u.email, t, 'open', wrapEmail(db, t, `<p>Hi ${esc(u.first)},</p><p>${body}</p>`)); }
      db.audit.unshift({ at: iso(now()), adminId: null, who: by || 'system', ip: '', action: 'opened the site', detail: `${n} people notified` }); return true;
    }
    const jpOn = s => !!s.jackpotOn && Number(s.jackpotCap) > 0;
    function jpStart(db, carry = 0) {
      const s = db.settings, J = db.jackpot = db.jackpot || { rounds: 0, history: [], round: null };
      const seed = Math.max(0, int(s.jackpotSeed) || 0) + Math.max(0, carry), cap = Math.max(100, int(s.jackpotCap) || 25000), lo = Math.min(cap, Math.max(seed + 1, int(s.jackpotMin) || 0));
      const dropAt = lo + h.randInt(cap - lo + 1), salt = [...h.rand(12)].map(b => b.toString(16).padStart(2, '0')).join('');
      J.rounds++; J.round = { id: 'J' + J.rounds, n: J.rounds, startedAt: iso(now()), pot: seed, seed, cap, min: lo, dropAt, salt, commit: null, orders: 0, added: 0 };
      return J.round;
    }
    const jpTickets = (db, rid) => { const T = []; for (const o of db.orders) { if (o.jp !== rid || o.status !== 'confirmed') continue;
      for (const it of o.items) { const c = db.comps.find(x => x.id === it.compId); if (!c || c.type !== 'paid' || c.auto) continue; for (const t of it.tickets || []) T.push({ o, it, c, t }); } }
      return T.sort((a, z) => String(a.o.confirmedAt).localeCompare(String(z.o.confirmedAt)) || a.o.ref.localeCompare(z.o.ref) || a.t - z.t); };
    function jpDrop(db) {
      const s = db.settings, J = db.jackpot, R = J.round, T = jpTickets(db, R.id); if (!T.length) return false; // nobody to win yet – it drops on the next confirmed order
      const k = h.randInt(T.length), w = T[k], amt = R.dropAt, u = w.o.userId && db.users.find(x => x.id === w.o.userId), who = entrantOf(db, w.o), credit = s.jackpotPay !== 'cash';
      if (u) { const note = `💰 Jackpot round ${R.n} – ticket #${w.t} in ${w.c.title}`; if (credit) addCredit(u, amt, 'jackpot', note); else credit_(u, amt, 'jackpot', note);
        u.jackpotWin = { amount: amt, round: R.n, ticket: w.t, comp: w.c.title, credit, at: iso(now()) };
        pushTo(db, x => x.userId === u.id, { title: '💰 YOU WON THE JACKPOT!', body: `${gbp(amt)} – ticket #${w.t} in ${w.c.title}`, url: '/#jackpot' });
        queueEmail(db, u.email, `💰 You’ve won the ${gbp(amt)} jackpot!`, 'jackpot', wrapEmail(db, '💰 Jackpot winner!', `<p>Hi ${esc(u.first)}, the Sheppey Elite jackpot just dropped – and your ticket <b>#${w.t}</b> in <b>${esc(w.c.title)}</b> won it!</p><p><b>${gbp(amt)}</b> has been added to your ${credit ? 'site credit' : 'cash balance'}.</p>`)); }
      pushTo(db, x => !u || x.userId !== u.id, { title: '💰 The jackpot just dropped!', body: `${who.name}${who.town ? ' from ' + who.town : ''} won ${gbp(amt)}. A new pot is growing now…`, url: '/#jackpot' });
      J.history.unshift({ round: R.n, amount: amt, at: iso(now()), startedAt: R.startedAt, name: who.name, town: who.town || '', userId: u ? u.id : null, ticket: w.t, compId: w.c.id, comp: w.c.title, orderRef: w.o.ref,
        entries: T.length, pick: k + 1, orders: R.orders, commit: R.commit, salt: R.salt, dropAt: R.dropAt, pay: credit ? 'credit' : 'cash', manual: !u });
      if (J.history.length > 100) J.history.length = 100;
      const carry = R.pot - R.dropAt; jpStart(db, carry); return true;
    }
    function jackpotSweep(db) {
      const s = db.settings; let d = false;
      if (!jpOn(s)) { for (const o of db.orders) if (o.status === 'confirmed' && !o.jp) { o.jp = 'off'; d = true; } return d; }
      if (!db.jackpot || !db.jackpot.round) { jpStart(db); for (const o of db.orders) if (o.status === 'confirmed' && !o.jp) o.jp = 'pre'; return true; }
      const R = db.jackpot.round;
      for (const o of db.orders) { if (o.status !== 'confirmed' || o.jp) continue; o.jp = R.id; d = true; const add = Math.floor(paidAmt(o) * Math.max(0, Number(s.jackpotPct) || 0) / 100);
        if (add > 0) { R.pot += add; R.added += add; R.orders++; o.jpAdd = add; } }
      if (db.jackpot.round.pot >= db.jackpot.round.dropAt && jpDrop(db)) d = true;
      return d;
    }
    async function jpCommit(db) { const R = db.jackpot && db.jackpot.round; if (R && !R.commit) { R.commit = await h.sha(`${R.dropAt}:${R.salt}`); return true; } return false; }
    const jpPublic = db => { const s = db.settings, J = db.jackpot; if (!jpOn(s) || !J || !J.round) return null; const R = J.round, L = J.history[0];
      return { pot: R.pot, cap: R.cap, pct: Number(s.jackpotPct) || 0, round: R.n, startedAt: R.startedAt, commit: R.commit, pay: s.jackpotPay === 'cash' ? 'cash' : 'credit',
        last: L ? { amount: L.amount, at: L.at, name: L.name, town: L.town, ticket: L.ticket, comp: L.comp, round: L.round } : null,
        recent: J.history.slice(0, 12).map(x => ({ amount: x.amount, at: x.at, name: x.name, town: x.town })) }; };
    function confirmOrder(db, o, by) {
      if (o.status !== 'pending') { const e = reallocate(db, o); if (e) return e; }
      o.status = 'confirmed'; o.confirmedAt = iso(now()); o.confirmedBy = by; clearStrike(db, o); jackpotSweep(db);
      const u = o.userId ? db.users.find(x => x.id === o.userId) : null;
      if (u) { emailConfirmed(db, u, o); pushTo(db, x => x.userId === u.id, { title: 'Entries confirmed ✅', body: `Payment received for ${o.ref} – good luck!`, url: '/#account-tickets' }); }
      return null;
    }
    // ---------- bank statement matching ----------
    const refIn = t => { const out = new Set(); const T = String(t || '').toUpperCase().replace(/[^A-Z0-9]/g, ' '); for (const m of T.matchAll(/S\s?E\s?([A-Z0-9](?:\s?[A-Z0-9]){5})/g)) out.add('SE' + m[1].replace(/\s/g, '')); return [...out]; };
    function matchStatement(db, rows) {
      db.stmtSeen = db.stmtSeen || [];
      return rows.slice(0, 3000).map(r => {
        const amount = Math.round(Number(r.amount) || 0), text = String(r.text || '').slice(0, 300), date = String(r.date || '').slice(0, 30), key = `${date}|${text}|${amount}`;
        const row = { date, text, amount, key, seen: db.stmtSeen.includes(key) };
        if (amount <= 0) return { ...row, kind: 'skip' };
        const refs = refIn(text), byRef = db.orders.filter(o => refs.includes(o.ref));
        const pick = byRef.find(o => o.status === 'pending' || o.status === 'expired') || byRef[0];
        const view = o => ({ orderId: o.id, ref: o.ref, due: o.due ?? o.total, status: o.status, name: entrantOf(db, o).name, at: o.createdAt });
        if (pick) { const due = pick.due ?? pick.total;
          return { ...row, ...view(pick), kind: pick.status === 'confirmed' ? 'done' : amount === due ? 'exact' : amount > due ? 'over' : 'under' }; }
        const same = db.orders.filter(o => o.status === 'pending' && (o.due ?? o.total) === amount);
        if (same.length === 1) return { ...row, ...view(same[0]), kind: 'amount' };
        return { ...row, kind: 'none', candidates: same.length };
      });
    }
    // ---------- reminders, favourites alerts, birthdays ----------
    // ---------- loyalty: win-back credit for lapsed customers, bad-luck bonus (checked every 10 minutes) ----------
    function loyalty(db) { const s = db.settings, t = now(); if (!s.winbackOn && !s.badLuckOn) return false; if (db.loyaltyAt && t - db.loyaltyAt < 10 * 60e3) return false; db.loyaltyAt = t; let d = false;
      const buys = new Map(), lastBuy = new Map(); for (const o of db.orders) { if (o.status !== 'confirmed' || !o.userId) continue; const at = Date.parse(o.confirmedAt || o.createdAt), m = orderIn(o);
        if (!lastBuy.has(o.userId) || at > lastBuy.get(o.userId)) lastBuy.set(o.userId, at); if (m && m.v > 0) { const L = buys.get(o.userId) || []; L.push([at, m.v]); buys.set(o.userId, L); } }
      const lastWin = new Map(), win = (uid, iso) => { const at = Date.parse(iso); if (uid && at && !(lastWin.get(uid) >= at)) lastWin.set(uid, at); };
      for (const c of db.comps) { for (const w of c.winners || []) win(w.userId, w.at); for (const x of c.iwTickets || []) if (x.won) win(x.won.userId, x.won.at); }
      const hasPush = uid => db.pushSubs.some(x => x.userId === uid);
      for (const u of db.users) { if (!u.pass || u.blocked || (u.safe?.excludedUntil && Date.parse(u.safe.excludedUntil) > t)) continue;
        // win-back: bought before, nothing for X days → credit once per lapse
        const lb = lastBuy.get(u.id), amt = s.winbackCredit || 0;
        if (s.winbackOn && amt > 0 && lb && t - lb >= (s.winbackDays || 21) * DAY && !(u.winbackAt && Date.parse(u.winbackAt) > lb) && Date.parse(s.winbackFrom || 0) <= t) {
          u.winbackAt = iso(t); d = true; addCredit(u, amt, 'winback', 'We’ve missed you – free credit from Sheppey Elite 💙');
          pushTo(db, x => x.userId === u.id, { title: `We’ve missed you ${u.first}! 💙`, body: `We’ve added ${gbp(amt)} free credit to your account – see what’s live now.`, url: '/#competitions' });
          if (!hasPush(u.id) || u.marketing) queueEmail(db, u.email, `🎁 ${gbp(amt)} on us, ${u.first}`, 'winback', wrapEmail(db, 'We’ve missed you! 💙', `<p>Hi ${esc(u.first)}, it’s been a little while – so we’ve added <b>${gbp(amt)} free credit</b> to your account to spend on any competition.</p><p>There are new prizes and instant wins live right now. Good luck!</p>`)); }
        // bad-luck bonus: spent £X of real money since their last win (or last bonus) without winning anything
        const need = s.badLuckSpend || 0, give = s.badLuckCredit || 0; if (!s.badLuckOn || need <= 0 || give <= 0) continue;
        const from = Math.max(Date.parse(s.badLuckFrom || 0) || 0, lastWin.get(u.id) || 0, u.badLuckAt ? Date.parse(u.badLuckAt) : 0), spent = (buys.get(u.id) || []).reduce((a, [at, v]) => a + (at > from ? v : 0), 0);
        if (spent >= need) { u.badLuckAt = iso(t); d = true; addCredit(u, give, 'badluck', 'Bad luck bonus – here’s some credit on us 🍀');
          pushTo(db, x => x.userId === u.id, { title: '🍀 Unlucky – here’s a bonus!', body: `No win yet? We’ve added ${gbp(give)} credit to your account. Good luck next time!`, url: '/#account-withdraw' });
          if (!hasPush(u.id)) queueEmail(db, u.email, `🍀 A bad luck bonus for you, ${u.first}`, 'badluck', wrapEmail(db, 'Unlucky this time 🍀', `<p>Hi ${esc(u.first)}, you haven’t had a win lately, so we’ve added <b>${gbp(give)} credit</b> to your account as a thank-you for playing.</p><p>Fingers crossed for next time!</p>`)); } }
      return d; }
    // ---------- 🎁 daily free game (The Vault / Grand Wheel) – result picked on the server, capped by a daily £ pot ----------
    const dgDayNo = t => Math.floor(Date.parse(ukDay(t) + 'T12:00:00Z') / DAY);
    const DG_GAMES = ['vault', 'wheel', 'duck', 'scratch', 'penny', 'chest', 'lights'], DG_WEEK = { 1: 'vault', 2: 'wheel', 3: 'duck', 4: 'scratch', 5: 'penny', 6: 'chest', 0: 'lights' };
    const dgWeekday = t => new Date(ukDay(t) + 'T12:00:00Z').getUTCDay();
    const dgGameOf = (s, t) => s.dgGame === 'alternate' ? (dgDayNo(t) % 2 ? 'wheel' : 'vault') : s.dgGame === 'schedule' ? ((s.dgWeek || {})[dgWeekday(t)] || DG_WEEK[dgWeekday(t)]) : DG_GAMES.includes(s.dgGame) ? s.dgGame : 'vault';
    const dgLabel = (db, P) => P.k === 'credit' ? (P.amount < 100 ? P.amount + 'p' : gbp(P.amount).replace('.00', '')) : P.k === 'ticket' ? ((P.qty || 1) > 1 ? `${P.qty}\nTICKETS` : 'FREE\nTICKET') : 'TRY\nAGAIN';
    function dgPrizes(db) { return (db.settings.dgPrizes || []).filter(P => P.w > 0 && (P.k !== 'ticket' || db.comps.some(c => c.id === P.compId && c.status === 'live'))); }
    function dgSegs(db) { // wheel segments: each prize gets slots by its chance (2–4), then shuffled in a fixed order so the wheel looks the same all day
      const P = dgPrizes(db); if (!P.length) return []; const tot = P.reduce((a, x) => a + x.w, 0), out = [];
      P.forEach((x, i) => { const n = Math.max(1, Math.min(4, Math.round(x.w / tot * 14))); for (let k = 0; k < n; k++) out.push(i); });
      if (!P.some(x => x.k === 'none')) out.push(-1); while (out.length < 10) out.push(out[out.length % P.length] ?? -1);
      const seed = out.length * 7 + 3; for (let i = out.length - 1; i > 0; i--) { const j = (i * seed + 5) % (i + 1);[out[i], out[j]] = [out[j], out[i]]; }
      for (let i = 1; i < out.length; i++) if (out[i] === out[i - 1]) { const j = out.findIndex((v, k) => k > i && v !== out[i] && v !== out[i - 1]); if (j > 0) [out[i], out[j]] = [out[j], out[i]]; }
      return out.map(i => { const x = i >= 0 ? P[i] : { k: 'none' }; return { i, k: x.k, label: dgLabel(db, x), big: x.k === 'credit' && x.amount === Math.max(...P.filter(y => y.k === 'credit').map(y => y.amount)) }; }); }
    function dgDay(db, day) { db.dg = db.dg || {}; return db.dg[day] = db.dg[day] || { paid: 0, tickets: 0, plays: 0, wins: [], shares: [] }; }
    const dgTicketValue = (db, P) => { const tc = db.comps.find(x => x.id === P.compId); return (P.qty || 1) * (tc ? tc.price || 0 : 0); };
    function dgGiveTicket(db, u, compId, why, want = 1) { const tc = db.comps.find(x => x.id === compId && x.status === 'live'); if (!tc) return null; const av = stats(db, tc).available, qty = av === null ? want : Math.min(want, av); if (!qty) return null;
      const tickets = allocate(db, tc, qty); const o = { id: newId(), ref: newRef(db), userId: u.id, source: 'prize', status: 'confirmed', total: 0, createdAt: iso(now()), confirmedAt: iso(now()), confirmedBy: why, items: [{ compId: tc.id, title: tc.title, qty, unit: 0, amount: 0, tickets }] };
      db.orders.push(o); refreshComp(db, tc); return { title: tc.title, ticket: tickets[0], qty, value: qty * (tc.price || 0) }; }
    const dgTester = (db, u) => !!(u && u.pass && String(db.settings.dgTesters || '').toLowerCase().split(/[\s,;]+/).filter(Boolean).includes(String(u.email).toLowerCase()));
    const dgWinLabel = r => r.k === 'credit' ? (r.amount < 100 ? r.amount + 'p' : gbp(r.amount).replace('.00', '')) + ' credit' : r.k === 'ticket' ? ((r.qty || 1) > 1 ? r.qty + ' free tickets' : '1 free ticket') + (r.title ? ' – ' + r.title : '') : '';
    const dgFeed = db => Object.entries(db.dg || {}).sort((a, z) => z[0].localeCompare(a[0])).slice(0, 3).flatMap(([, D]) => D.feed || []).slice(0, 25);
    // today's prizes: the daily pot is split into a fixed number of each prize (by its chance), so the prizes listed add up
    // exactly to the pot total – each one counts down as it's won and can't be won once it's gone
    const dgKey = P => P.k === 'credit' ? 'c:' + P.amount : 't:' + P.compId + ':' + (P.qty || 1);
    const dgVal = (db, P) => P.k === 'credit' ? P.amount : dgTicketValue(db, P);
    function dgStock(db) {
      const pot = Math.max(0, db.settings.dgMax || 0), seen = new Map();
      for (const P of dgPrizes(db)) { if (P.k === 'none') continue; const k = dgKey(P), v = dgVal(db, P); if (!(v > 0)) continue; const x = seen.get(k); if (x) x.w += P.w; else seen.set(k, { P, k, v, w: P.w, qty: 0 }); }
      const L = [...seen.values()], W = L.reduce((a, x) => a + x.w, 0); if (!L.length || !W) return [];
      let rest = pot; const big = [...L].sort((a, z) => z.v - a.v);
      for (const x of big) if (rest >= x.v) { x.qty = 1; rest -= x.v; } // every prize gets at least one if the pot allows
      const share = rest; for (const x of L) { const n = Math.floor(share * x.w / W / x.v); x.qty += n; rest -= n * x.v; } // the rest by chance
      // what's left over goes on the biggest prizes that still fit
      for (const x of big) while (rest >= x.v) { x.qty++; rest -= x.v; }
      return L.filter(x => x.qty > 0);
    }
    const dgWonOf = (D, x) => (D.wins || []).filter(w => w.res && w.res.k === x.P.k && (x.P.k === 'credit' ? w.res.amount === x.P.amount : w.res.compId === x.P.compId && (w.res.qty || 1) === (x.P.qty || 1))).length;
    function dgBoard(db, D) {
      return dgStock(db).map(x => { const tc = x.P.k === 'ticket' ? db.comps.find(c => c.id === x.P.compId) : null, won = dgWonOf(D, x);
        return { k: x.P.k, label: x.P.k === 'credit' ? (x.P.amount < 100 ? x.P.amount + 'p' : gbp(x.P.amount).replace('.00', '')) + ' credit' : ((x.P.qty || 1) > 1 ? (x.P.qty || 1) + ' free tickets' : 'Free ticket'), comp: tc ? tc.title : '', value: x.v, total: x.qty, won, left: Math.max(0, x.qty - won) }; })
        .sort((a, z) => z.value - a.value);
    }
    function dgPotOf(db, D) { const B = dgBoard(db, D), max = B.reduce((a, x) => a + x.total * x.value, 0); return { max, left: B.reduce((a, x) => a + x.left * x.value, 0), board: B }; }
    const dgCanWin = (db, D, P) => { const x = dgStock(db).find(y => y.k === dgKey(P)); return !!x && dgWonOf(D, x) < x.qty; };
    function dgState(db, u, force) { const s = db.settings, t = now(), day = ukDay(t), tester = dgTester(db, u), game = tester && DG_GAMES.includes(force) ? force : dgGameOf(s, t), D = (db.dg || {})[day] || { paid: 0, tickets: 0, wins: [] }, mine = !tester && u && u.dg && u.dg.day === day ? u.dg : null;
      return { on: !!s.dgOn || tester, tester, feed: dgFeed(db), rule: s.dgMinSpend > 0 ? { spend: s.dgMinSpend, days: s.dgSpendDays || 7 } : null, game, tomorrow: dgGameOf(s, t + DAY), day, segs: dgSegs(db), ...(({ board, ...pot }) => ({ pot, board }))(dgPotOf(db, D)), played: mine, share: !!s.dgShare, groupName: s.facebookGroupName || 'our Facebook group', groupUrl: s.dgGroupUrl || 'https://www.facebook.com/share/g/1E6pDqYm2k/', registered: !!(u && u.pass) }; }
    function dgPlay(db, u, test) { const s = db.settings, t = now(), day = ukDay(t), D = test ? { paid: 0, tickets: 0, plays: 0, wins: [] } : dgDay(db, day), P = dgPrizes(db); if (!P.length) throw new Error('No prizes set up yet.');
      const tot = P.reduce((a, x) => a + x.w, 0); let r = Math.random() * tot, pick = P[P.length - 1]; for (const x of P) { if ((r -= x.w) < 0) { pick = x; break; } }
      let res = { k: 'none' };
      // prizes only for players who've spent the minimum (real money) recently – shown in the game's rules
      const need = s.dgMinSpend || 0, since = t - (s.dgSpendDays || 7) * DAY;
      if (need > 0 && !test) { let spent = 0; for (const o of db.orders) { if (o.userId !== u.id || o.status !== 'confirmed' || Date.parse(o.confirmedAt || o.createdAt) < since) continue; const m = orderIn(o); if (m) spent += m.v; } if (spent < need) pick = { k: 'none' }; }
      if (test) { if (pick.k === 'credit') res = { k: 'credit', amount: pick.amount }; else if (pick.k === 'ticket') { const tc = db.comps.find(c => c.id === pick.compId); res = { k: 'ticket', compId: pick.compId, title: tc ? tc.title : '', ticket: 'TEST', qty: pick.qty || 1 }; } }
      else if (pick.k === 'credit' && pick.amount > 0 && dgCanWin(db, D, pick)) { addCredit(u, pick.amount, 'daily', `🎁 Daily free game – ${gbp(pick.amount)} credit`); D.paid += pick.amount; res = { k: 'credit', amount: pick.amount }; }
      else if (pick.k === 'ticket' && dgCanWin(db, D, pick)) { const g = dgGiveTicket(db, u, pick.compId, 'Daily free game', pick.qty || 1); if (g) { D.tickets += g.qty; D.paid += g.value; res = { k: 'ticket', compId: pick.compId, title: g.title, ticket: g.ticket, qty: g.qty, value: g.value }; } }
      res.label = res.k === 'none' ? 'TRY\nAGAIN' : dgLabel(db, res);
      const segs = dgSegs(db), idx = segs.map((x, i) => [x, i]).filter(([x]) => x.k === res.k && x.label === res.label).map(([, i]) => i);
      res.seg = idx.length ? idx[Math.floor(Math.random() * idx.length)] : segs.findIndex(x => x.k === 'none');
      if (test) { res.test = true; return res; }
      D.plays++; D.feed = D.feed || []; D.feed.unshift({ name: fullName(u), town: u.address?.town || '', prize: res.k === 'none' ? '' : dgWinLabel(res), at: iso(t) }); if (D.feed.length > 40) D.feed.length = 40;
      if (res.k !== 'none') D.wins.push({ userId: u.id, name: fullName(u), res, at: iso(t) });
      u.dg = { day, game: dgGameOf(s, t), res, at: iso(t), shared: false }; return res; }
    // old days are tidied away after 3 weeks; the share draw is now picked by staff each evening (any cash or credit amount)
    function dgNightly(db) { if (!db.dg) return false; let d = false; for (const day of Object.keys(db.dg)) if (Date.parse(day) < now() - 21 * DAY) { delete db.dg[day]; d = true; } return d; }
    function dgShareDraw(db, day, kind, amount, by) { const D = (db.dg || {})[day]; if (!D) throw new Error('No plays that day.'); if (D.drawn) throw new Error('That day has already been drawn.');
      const ids = [...new Set(D.shares || [])].filter(id => db.users.some(u => u.id === id && !u.blocked)); if (!ids.length) throw new Error('Nobody shared that day.');
      const u = db.users.find(x => x.id === ids[h.randInt(ids.length)]), what = `${gbp(amount)} ${kind === 'cash' ? 'cash' : 'credit'}`;
      if (kind === 'cash') credit(u, amount, 'sharedraw', `📣 Daily game share draw – ${gbp(amount)} cash`); else addCredit(u, amount, 'sharedraw', `📣 Daily game share draw – ${gbp(amount)} credit`);
      D.drawn = { userId: u.id, name: fullName(u), town: u.address?.town || '', kind, amount, of: ids.length, at: iso(now()), by };
      pushTo(db, x => x.userId === u.id, { title: '🎉 You won the share draw!', body: `Thanks for sharing the daily game – we’ve added ${what} to your account.`, url: '/#account' });
      queueEmail(db, u.email, `🎉 You won ${what}!`, 'daily', wrapEmail(db, 'You won the share draw! 🎉', `<p>Hi ${esc(u.first)}, thanks for sharing our daily free game – you were picked in tonight’s share draw and we’ve added <b>${esc(what)}</b> to your account.</p><p>Come back tomorrow for another free go!</p>`));
      return D.drawn; }
    function nudges(db) {
      const s = db.settings, t = now(); let d = false; if (s.remindersOn === false) return false;
      const hasPush = uid => db.pushSubs.some(x => x.userId === uid);
      for (const o of db.orders) { // unpaid order about to expire
        if (o.status !== 'pending' || o.remind1 || !o.userId || !o.expiresAt || (o.due ?? o.total) <= 0) continue;
        const left = Date.parse(o.expiresAt) - t; if (left > 2 * HOUR || left < 5 * 60e3) continue;
        o.remind1 = true; d = true; const u = db.users.find(x => x.id === o.userId); if (!u) continue;
        pushTo(db, x => x.userId === u.id, { title: '⏳ Your tickets are still reserved', body: `Pay ${gbp(o.due ?? o.total)} with reference ${o.ref} in the next ${Math.round(left / 6e4)} minutes to keep them.`, url: '/#account-tickets' });
        if (!hasPush(u.id)) queueEmail(db, u.email, `Reminder: pay for order ${o.ref} to keep your tickets`, 'remind', wrapEmail(db, 'Your tickets are still reserved', `<p>Hi ${esc(u.first)}, your order <b>${o.ref}</b> expires in about ${Math.round(left / 6e4)} minutes. Pay <b>${gbp(o.due ?? o.total)}</b> using reference <b>${o.ref}</b> to keep your tickets.</p>${bankHtml(db, o.ref, o.due ?? o.total)}`));
      }
      for (const u of db.users) {
        if (u.safe?.excludedUntil && Date.parse(u.safe.excludedUntil) > t) continue;
        // basket left without checking out (push only, once, after 2 hours)
        if (u.basket && !u.basket.reminded && t - Date.parse(u.basket.at) > 2 * HOUR && t - Date.parse(u.basket.at) < 2 * DAY && (hasPush(u.id) || (u.marketing && db.settings.basketEmails !== false))) {
          u.basket.reminded = true; d = true;
          const ordered = db.orders.some(o => o.userId === u.id && Date.parse(o.createdAt) > Date.parse(u.basket.at));
          const c = db.comps.find(x => x.id === u.basket.items[0].compId && x.status === 'live');
          if (!ordered && c) { const st = stats(db, c); pushTo(db, x => x.userId === u.id, { title: '🛒 Your tickets are waiting', body: `${c.title}${!unl(c) && st.available != null ? ` – only ${st.available} left` : ''}. Finish your entry before it sells out!`, url: '/#comp-' + c.id });
            if (u.marketing && db.settings.basketEmails !== false && (!u.lastBasketMail || t - Date.parse(u.lastBasketMail) > DAY)) { u.lastBasketMail = iso(t); if (!u.unsubTok) u.unsubTok = hex(12); const site = (db.settings.siteUrl || '').replace(/\/+$/, '');
              const rows = u.basket.items.map(it => { const cc = db.comps.find(x => x.id === it.compId && x.status === 'live'); if (!cc) return ''; const s2 = stats(db, cc), im = emailImg(db, cc.image);
                return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 14px;background:#0f1a44;border:1px solid #2a3a7a;border-radius:14px;overflow:hidden">${im ? `<tr><td><img src="${esc(im)}" width="600" alt="" style="display:block;width:100%;height:auto"></td></tr>` : ''}<tr><td style="padding:14px 16px"><div style="font-size:17px;font-weight:800;color:#fff">${esc(cc.title)}</div><div style="color:#a9b4d8;font-size:14px;margin-top:4px">${it.qty} ticket${it.qty === 1 ? '' : 's'} · ${cc.type === 'free' ? 'FREE' : gbp(cc.price) + ' each'}${!unl(cc) && s2.available != null ? ` · <b style="color:#ff6a80">only ${s2.available} left</b>` : ''}</div></td></tr></table>`; }).join('');
              if (rows) queueEmail(db, u.email, '🛒 You left tickets in your basket', 'basket', wrapEmail(db, 'Your tickets are waiting 🛒', `<p>Hi ${esc(u.first)}, you left these in your basket – they’re not reserved until you check out, so grab them before they sell out:</p>${rows}${site ? emailBtn(site + '/#basket', 'FINISH MY ENTRY →') : ''}`, { pre: 'Finish your entry before it sells out', unsub: site ? `${site}/#unsub-${u.id}-${u.unsubTok}` : '' })); } }
        }
        // favourites: nearly sold out / closing within 24h (once each)
        for (const id of u.favs || []) { const c = db.comps.find(x => x.id === id); if (!c || c.status !== 'live') continue; u.favAlert = u.favAlert || {};
          const st = stats(db, c), pct = unl(c) ? 0 : st.pct;
          if (pct >= 90 && !u.favAlert[id + ':90']) { u.favAlert[id + ':90'] = 1; d = true; pushTo(db, x => x.userId === u.id, { title: '❤️ Nearly sold out', body: `${c.title} is ${Math.floor(pct)}% sold – last chance to enter!`, url: '/#comp-' + c.id }); }
          if (c.endsAt && Date.parse(c.endsAt) - t < DAY && Date.parse(c.endsAt) > t && !u.favAlert[id + ':end']) { u.favAlert[id + ':end'] = 1; d = true; pushTo(db, x => x.userId === u.id, { title: '❤️ Closing soon', body: `${c.title} closes ${new Date(c.endsAt).toLocaleString('en-GB', { weekday: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Europe/London' })}.`, url: '/#comp-' + c.id }); }
        }
        // birthday bonus (once a year, credit)
        if (u.bday && s.birthdayOn && s.birthdayCredit > 0) { const today = new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'numeric', timeZone: 'Europe/London' }).split('/').map(Number), yr = new Date(t).getUTCFullYear();
          const [bdD, bdM] = u.bday.split('-').map(Number);
          if (today[0] === bdD && today[1] === bdM && u.bdayYear !== yr && (!u.bdaySetAt || t - Date.parse(u.bdaySetAt) > 30 * DAY)) { u.bdayYear = yr; d = true; addCredit(u, s.birthdayCredit, 'birthday', 'Happy birthday from Sheppey Elite! 🎂');
            pushTo(db, x => x.userId === u.id, { title: `🎂 Happy birthday ${u.first}!`, body: `We’ve added ${gbp(s.birthdayCredit)} credit to your account – have a great day!`, url: '/#account-withdraw' });
            queueEmail(db, u.email, `🎂 Happy birthday, ${u.first}!`, 'birthday', wrapEmail(db, 'Happy birthday! 🎂', `<p>Hi ${esc(u.first)}, happy birthday from everyone at Sheppey Elite! We’ve added <b>${gbp(s.birthdayCredit)} credit</b> to your account to spend on any competition.</p>`)); } }
      }
      return d;
    }
    // badges – worked out from what customers have done (never from how much they spend)
    function badgesOf(db, u) {
      const conf = db.orders.filter(o => o.userId === u.id && o.status === 'confirmed'), comps = new Set(conf.flatMap(o => o.items.map(i => i.compId)));
      const wins = db.comps.reduce((a, c) => a + shownWinners(c).filter(w => w.userId === u.id).length, 0), iw = db.comps.reduce((a, c) => a + (c.iwTickets || []).filter(x => wonShown(x) && x.won.userId === u.id).length, 0);
      const inv = db.users.filter(x => x.referredBy === u.id).length, days = (u.days || []).slice().sort(); let best = days.length ? 1 : 0, run = 1;
      for (let i = 1; i < days.length; i++) { run = Date.parse(days[i]) - Date.parse(days[i - 1]) === DAY ? run + 1 : 1; best = Math.max(best, run); }
      const myOrders = db.orders.filter(o => o.userId === u.id && (o.status === 'confirmed' || o.status === 'pending'));
      const entered = comps.size ? [...comps].map(id => db.comps.find(c => c.id === id)).filter(Boolean) : [];
      const cats = new Set(entered.filter(c => c.type !== 'free').map(c => c.category)), games = new Set(entered.map(c => c.gameMode).filter(g => g && g !== 'standard'));
      const early = conf.some(o => o.items.some(i => { const c = db.comps.find(x => x.id === i.compId); const st = c && (c.goLiveAt || c.createdAt); return st && Date.parse(o.createdAt) - Date.parse(st) < DAY; }));
      const fullHouse = entered.some(c => !unl(c) && ['soldout', 'drawing', 'drawn'].includes(c.status));
      const L1 = [['first', '🎟️', 'First entry', 'Make your first entry', comps.size >= 1], ['five', '🖐️', 'Getting going', 'Enter 5 different competitions', comps.size >= 5],
        ['free', '🎁', 'Freebie', 'Enter a free draw', entered.some(c => c.type === 'free')], ['fav', '❤️', 'Wishlist', 'Save a favourite', (u.favs || []).length >= 1],
        ['app', '📱', 'Insider', 'Turn on notifications', db.pushSubs.some(x => x.userId === u.id)], ['streak3', '📅', 'Hat-trick', 'Log in 3 days in a row', best >= 3],
        ['game', '🦆', 'Game on', 'Enter a live game', games.size >= 1], ['cats3', '🧭', 'Explorer', 'Enter 3 different categories', cats.size >= 3],
        ['friend', '🤝', 'Connector', 'Invite a friend who joins', inv >= 1], ['idv', '🪪', 'Verified', 'Verify your ID', u.idStatus === 'verified'],
        ['early', '🐦', 'Early bird', 'Enter within 24 hours of a launch', early],
        db.settings.birthdayOn ? ['bday', '🎂', 'Party time', 'Add your birthday', !!u.bday] : ['fav3', '💞', 'Collector', 'Save 3 favourites', (u.favs || []).length >= 3]];
      const L2 = [['ten', '🔟', 'Regular', 'Enter 10 different competitions', comps.size >= 10], ['twentyfive', '🎯', 'Committed', 'Enter 25 different competitions', comps.size >= 25],
        ['fifty', '💯', 'Veteran', 'Enter 50 different competitions', comps.size >= 50], ['hundred', '👑', 'Legend', 'Enter 100 different competitions', comps.size >= 100],
        ['win', '🏆', 'Winner', 'Win a prize', wins >= 1], ['win3', '🥇', 'Lucky streak', 'Win 3 prizes', wins >= 3], ['iw', '⚡', 'Lightning', 'Win an instant prize', iw >= 1],
        ['streak7', '🔥', 'On fire', 'Log in 7 days in a row', best >= 7], ['days30', '🗓️', 'Part of the family', 'Visit on 30 different days', days.length >= 30],
        ['five', '👥', 'Ambassador', 'Invite 5 friends who join', inv >= 5], ['allgames', '🎮', 'Games master', 'Enter all 4 live games', games.size >= 4],
        ['full', '🏠', 'Full house', 'Be in a competition that sells out', fullHouse]];
      const got1 = L1.filter(x => x[4]).length, NEED = 8;
      return L1.map(x => [...x, 1]).concat(L2.map(x => [x[0] === 'five' ? 'five2' : x[0], ...x.slice(1), 2])).map(([id, icon, name, how, got, tier]) => ({ id, icon, name, how, got: !!got, tier, locked: tier === 2 && got1 < NEED }));
    }
    // ---------- instant wins ----------
    // Winning ticket numbers are chosen when the prizes are set, sealed (SHA-256 of the list + a secret salt is shown publicly) and revealed once the competition ends.
    async function setInstant(db, c, rows) {
      const list = rows.slice(0, 100).map(r => ({ prize: str(r.prize, 80), cash: Math.max(0, Math.min(10000000, int(r.cash) || 0)), count: Math.max(0, Math.min(500, int(r.count) || 0)), value: Math.max(0, Math.min(10000000, int(r.value) || 0)), icon: iwIcon(r.icon), credit: !!r.credit, choose: r.choose && r.choose.compId && int(r.choose.qty) > 0 ? { compId: str(r.choose.compId, 20), qty: Math.min(1000, int(r.choose.qty)) } : null, alt: Math.max(0, Math.min(10000000, int(r.alt) || 0)) })).filter(r => r.prize && r.count);
      list.forEach(r => { if (r.cash || r.choose) r.alt = 0; }); // a cash alternative is only for prizes we send (vouchers, items)
      const key = L => JSON.stringify(L.map(r => [r.prize, r.cash, r.count]));
      if (key(list) === key(c.instant || [])) { list.forEach((r, i) => { c.instant[i].value = r.cash ? 0 : r.value; c.instant[i].icon = r.icon; c.instant[i].credit = r.credit; c.instant[i].choose = r.choose; c.instant[i].alt = r.alt; }); return null; } // only the shown value changed
      list.forEach(r => { if (r.cash) r.value = 0; });
      if ((c.iwTickets || []).some(x => x.won)) return 'Instant wins have already been won in this competition – they can’t be changed now.';
      if (list.length && (unl(c) || !c.totalTickets)) return 'Instant wins need a fixed number of tickets.';
      const total = list.reduce((a, r) => a + r.count, 0); if (total > c.totalTickets / 2) return 'Too many instant wins for the number of tickets.';
      const taken = new Set(); for (const o of db.orders) if (o.status === 'confirmed' || o.status === 'pending') for (const it of o.items) if (it.compId === c.id) it.tickets.forEach(t => taken.add(t));
      const pool = []; for (let t = 1; t <= c.totalTickets; t++) if (!taken.has(t)) pool.push(t);
      if (pool.length < total) return 'Not enough unsold tickets left for that many instant wins.';
      for (let i = pool.length - 1; i > 0; i--) { const j = h.randInt(i + 1); [pool[i], pool[j]] = [pool[j], pool[i]]; }
      let k = 0; c.iwTickets = []; list.forEach((r, i) => { for (let n = 0; n < r.count; n++) c.iwTickets.push({ ticket: pool[k++], i, won: null }); });
      c.iwTickets.sort((a, z) => a.ticket - z.ticket); c.instant = list;
      c.iwSalt = Array.from({ length: 16 }, () => h.randInt(256).toString(16).padStart(2, '0')).join('');
      c.iwHash = list.length ? await h.sha(c.iwTickets.map(x => `${x.ticket}:${list[x.i].prize}`).join(',') + '|' + c.iwSalt) : null; c.iwAt = iso(now());
      return null;
    }
    // instant wins need card payments: with bank transfer only they're frozen; with cards on, orders containing them are card-only
    const dnaKeysSet = s => !!(h.dnaEnv || (s.dna && s.dna.clientId && s.dna.terminalId && s.dna.secretEnc));
    const cfKeysSet = s => !!(s.cashflows && s.cashflows.configId && s.cashflows.secretEnc);
    const cardProvider = s => s.cardProvider === 'cashflows' ? 'cashflows' : 'dna';
    const keysSet = s => cardProvider(s) === 'cashflows' ? cfKeysSet(s) : dnaKeysSet(s);
    const cardLive = s => !!(s.cardPayments && (cardProvider(s) === 'cashflows' ? h.cfStart && cfKeysSet(s) : h.dnaStart && dnaKeysSet(s)));
    async function cfConfig(db) { const d = db.settings.cashflows; if (!d || !d.secretEnc || !d.configId) return null; try { return { id: d.configId, key: await h.decrypt(d.secretEnc), test: d.test !== false }; } catch { return null; } }
    // keys typed into Admin → Settings → Card payments (secret stored encrypted); env vars on the host win if both are set
    async function dnaConfig(db) { const d = db.settings.dna; if (h.dnaEnv || !d || !d.secretEnc) return null; try { return { id: d.clientId, terminal: d.terminalId, secret: await h.decrypt(d.secretEnc), test: d.test !== false }; } catch { return null; } }
    // payment didn't go through: tickets straight back on sale, any credit/cash returned, customer told
    function failOrder(db, o, reason) {
      if (o.status !== 'pending') return false; o.status = 'cancelled'; o.cancelledAt = iso(now()); o.cancelReason = reason; releaseCredit(db, o, 'payment unsuccessful');
      const u = o.userId && db.users.find(x => x.id === o.userId), n = o.items.reduce((a, i) => a + i.qty, 0);
      if (u) { pushTo(db, x => x.userId === u.id, { title: '❌ Payment unsuccessful', body: `Order ${o.ref} wasn't paid, so your ${n} ticket${n > 1 ? 's have' : ' has'} gone back on sale. You can try again.`, url: '/#account-tickets' });
        queueEmail(db, u.email, `Payment unsuccessful – order ${o.ref}`, 'payfail', wrapEmail(db, 'Payment unsuccessful', `<p>Hi ${esc(u.first)}, your card payment for order <b>${esc(o.ref)}</b> didn't go through, so your ${n} ticket${n > 1 ? 's have' : ' has'} been released back into the competition.${o.credit || o.cash ? ' Any credit or cash balance you used has been returned to your account.' : ''}</p><p>Nothing has been taken. You're welcome to try again – tickets are subject to availability.</p>`)); }
      return true;
    }
    // every ticket in a draw must be paid for: draws and live games wait until no order for this prize is awaiting payment
    function unpaidBlock(db, c) {
      const P = db.orders.filter(o => o.status === 'pending' && o.items.some(i => i.compId === c.id)); if (!P.length) return null;
      const n = P.reduce((a, o) => a + o.items.filter(i => i.compId === c.id).reduce((x, i) => x + i.qty, 0), 0);
      return `${n} ticket${n > 1 ? 's are' : ' is'} still awaiting payment (order${P.length > 1 ? 's' : ''} ${P.slice(0, 5).map(o => o.ref).join(', ')}${P.length > 5 ? '…' : ''}). Only paid tickets can be drawn – confirm or cancel ${P.length > 1 ? 'them' : 'it'} in Orders first.`;
    }
    const hasIW = c => !!(c && (c.iwTickets || []).length);
    // prize we send (voucher, item) where the winner may take a cash alternative instead
    function altOf(P) { return P && !P.choose && !(P.cash > 0) && P.alt > 0 ? P.alt : 0; }
    const CARD_HOLD = 10 * 60 * 1000; // card orders are held for 10 minutes, then the tickets go back on sale
    const IW_GAMES = ['none', 'plinko', 'wheel', 'scratch', 'slots', 'pinata', 'penalty', 'bingo', 'boxes', 'balloons', 'cards', 'dice', 'coin', 'battle', 'dropper', 'claw'];
    const wonShown = x => !!(x.won && !x.won.pending);
    // Boosted instant prize: the sealed prize list (and its public hash) never changes – a boost is an overlay that decides what is shown and paid from now on.
    const bOn = P => !!(P && P.boost && P.boost.on && (!P.boost.until || Date.parse(P.boost.until) > now()));
    const effP = P => bOn(P) ? { ...P, prize: P.boost.prize, cash: P.boost.cash, value: P.boost.value, icon: P.boost.icon || P.icon, credit: P.boost.credit === undefined ? P.credit : !!P.boost.credit } : P;
    const nicePrize = (txt, cash, credit) => { const t = String(txt || '').trim(); const m = /^£?\s*(\d+(?:\.\d{1,2})?)$/.exec(t); if (!m) return t; const v = Number(m[1]); const f = '£' + (v % 1 ? v.toFixed(2) : v); return cash ? f + (credit ? ' credit' : ' Cash') : f; };
    const tOn = x => !!(x && x.boost && x.boost.on && (!x.boost.until || Date.parse(x.boost.until) > now()));
    const effX = (c, x) => { const B = c.instant[x.i]; return tOn(x) ? { ...B, prize: x.boost.prize, cash: x.boost.cash, value: x.boost.value, icon: x.boost.icon || B.icon } : effP(B); };
    const wonP = (c, x) => { const B = c.instant[x.i]; return x.won && x.won.snap ? { ...B, ...x.won.snap } : (x.won && x.won.pending ? effX(c, x) : B); };
    const snapIf = (c, x) => { const B = c.instant[x.i]; if ((bOn(B) || tOn(x)) && x.won) { const E = effX(c, x); x.won.snap = { prize: E.prize, cash: E.cash || 0, value: E.value || 0, icon: E.icon || '', credit: !!E.credit }; } };
    const boostInfo = P => bOn(P) ? { until: P.boost.until || undefined, was: P.prize, wasCash: P.cash || 0, wasValue: P.value || 0, wasIcon: P.icon || '' } : {};
    const iwGameOf = c => IW_GAMES.includes(c.iwGame) ? c.iwGame : 'none';
    const DEFAULT_THEMES = {
      standard: { name: 'Standard', c1: '#1f5bff', c2: '#ff1f3d', bg: '#070c20', accent: '#ffd84d', win: '#22d36b', deco: 'classic', title: 'INSTANT WINS', particles: '🎉,✨,💷,⭐', lose: 'Not this time', pinata: '🪅', ball: '', fill: '🍒,🍋,🔔,⭐,💎,7️⃣', keeper: '#ff1f3d', kit: '#1f5bff' },
      christmas: { name: 'Christmas', c1: '#19a35b', c2: '#e3262f', bg: '#06140f', accent: '#ffd84d', win: '#ffd84d', deco: 'xmas', title: 'CHRISTMAS INSTANT WINS', particles: '❄️,🎄,🎁,⭐', lose: 'Ho ho – not this one', pinata: '🎁', ball: '', fill: '🎄,🎅,⛄,🦌,🔔,🍪', keeper: '#e3262f', kit: '#19a35b' },
      halloween: { name: 'Halloween', c1: '#ff7a00', c2: '#8a2be2', bg: '#0c0612', accent: '#ff9f1a', win: '#9bff4d', deco: 'spooky', title: 'SPOOKY INSTANT WINS', particles: '🎃,🦇,👻,🍬', lose: 'Boo – try again', pinata: '🎃', ball: '', fill: '🎃,👻,🦇,🕸️,🍬,💀', keeper: '#8a2be2', kit: '#ff7a00' },
      birthday: { name: 'Birthday', c1: '#ff4fa3', c2: '#3ddbd9', bg: '#120a1c', accent: '#ffd84d', win: '#ffd84d', deco: 'party', title: 'BIRTHDAY INSTANT WINS', particles: '🎈,🎂,🎉,🎁', lose: 'Not this time', pinata: '🪅', ball: '', fill: '🎈,🎂,🎁,🍰,🎉,🧁', keeper: '#3ddbd9', kit: '#ff4fa3' } };
    const themesOf = s => { const T = {}; for (const k of Object.keys(DEFAULT_THEMES)) T[k] = { ...DEFAULT_THEMES[k], ...((s.gameThemes || {})[k] || {}) }; return T; };
    const themeFor = (s, c) => { const T = themesOf(s), k = c && c.iwTheme && T[c.iwTheme] ? c.iwTheme : (T[s.gameSeason] ? s.gameSeason : 'standard'); return { key: k, ...T[k] }; };
    const iwIcon = v => { v = String(v || '').trim(); return /^(\/uploads\/[a-f0-9]+\.(jpg|png|webp)|data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+|[a-z0-9_-]+\.(png|jpg|jpeg|webp|svg))$/i.test(v) ? v : [...v].slice(0, 4).join(''); };
    // pay out an instant win (straight away for comps without a game, on reveal / after 1 hour for comps with one)
    function payInstant(db, c, x, auto, quiet) {
      const P = effX(c, x), u = x.won.userId && db.users.find(z => z.id === x.won.userId), t = x.ticket;
      snapIf(c, x); x.won.pending = false; x.won.revealedAt = iso(now()); if (auto) x.won.autoRevealed = true;
      if ((P.choose || altOf(P)) && u) x.won.choice = 'pending'; // winner picks cash or tickets / prize or cash alternative in My account
      else if (u && P.cash) { if (P.credit) addCredit(u, P.cash, 'instant', `⚡ Instant win: ${P.prize} – ${c.title} #${t}`); else credit(u, P.cash, 'instant', `⚡ Instant win: ${P.prize} – ${c.title} #${t}`); }
      if (u && !quiet) { pushTo(db, sub => sub.userId === u.id, { title: '⚡ INSTANT WIN!', body: `Ticket #${t} won ${P.prize} in ${c.title}!`, url: '/#account-wins' });
        queueEmail(db, u.email, `⚡ You’ve won ${P.prize} instantly!`, 'instant', wrapEmail(db, '⚡ Instant win!', `<p>Hi ${esc(u.first)}, your ticket <b>#${t}</b> in <b>${esc(c.title)}</b> is an instant winner – you’ve won <b>${esc(P.prize)}</b>!${(P.choose || altOf(P)) && u ? ` Log in to <b>My account → Wins</b> and choose your prize${altOf(P) ? ` – or take ${gbp(altOf(P))} cash instead` : ''}.` : P.cash ? ` We’ve added it to your ${P.credit ? 'credit' : 'cash'} balance.` : ' We’ll be in touch to arrange your prize.'}${auto ? ' (We revealed it for you as it hadn’t been played after 24 hours.)' : ''}</p>`)); }
    }
    // one round-up message for many wins at once (play all / automatic reveal)
    function iwSummary(db, c, u, wins, auto) {
      if (!u || !wins.length) return; const L = new Map(); for (const x of wins) { const P = wonP(c, x); L.set(P.prize, (L.get(P.prize) || 0) + 1); }
      const txt = [...L].map(([p, n]) => `${n} × ${p}`).join(', '), cash = wins.reduce((a, x) => a + (wonP(c, x).choose || wonP(c, x).credit ? 0 : wonP(c, x).cash || 0), 0), cr = wins.reduce((a, x) => a + (!wonP(c, x).choose && wonP(c, x).credit ? wonP(c, x).cash || 0 : 0), 0);
      pushTo(db, sub => sub.userId === u.id, { title: `⚡ ${wins.length} instant win${wins.length > 1 ? 's' : ''}!`, body: `${txt} in ${c.title}`, url: '/#account-wins' });
      queueEmail(db, u.email, `⚡ You’ve won ${wins.length} instant prize${wins.length > 1 ? 's' : ''}!`, 'instant', wrapEmail(db, '⚡ Instant wins!', `<p>Hi ${esc(u.first)}, ${auto ? 'we revealed your unplayed tickets' : 'you played your tickets'} in <b>${esc(c.title)}</b> and won <b>${esc(txt)}</b>.</p>${cash ? `<p>${gbp(cash)} has been added to your cash balance.</p>` : ''}${cr ? `<p>${gbp(cr)} has been added to your credit balance.</p>` : ''}`));
    }
    function settleInstant(db) {
      let d = false;
      for (const o of db.orders) {
        if (o.status !== 'confirmed' || o.iwDone) continue; o.iwDone = true; d = true;
        for (const it of o.items) { const c = db.comps.find(x => x.id === it.compId); if (!c || !(c.iwTickets || []).length) continue;
          const who = entrantOf(db, o), u = o.userId && db.users.find(x => x.id === o.userId);
          const game = iwGameOf(c) !== 'none' && u; let plays = 0;
          for (const t of it.tickets) { if (game) plays++; const w = c.iwTickets.find(x => x.ticket === t && !x.won); if (!w) continue; const P = effX(c, w);
            w.won = { userId: o.userId || null, name: who.name, town: who.town, at: iso(now()), orderRef: o.ref }; try { bigWinAlert(db, c, w, P, o); } catch (e) { console.error("bigWinAlert", e.message); }
            if (game) { w.won.pending = true; w.won.revealBy = iso(now() + HOUR); continue; } // revealed by playing the game (or automatically after 1 hour)
            snapIf(c, w);
            if ((P.choose || altOf(P)) && u) w.won.choice = 'pending';
            else if (u && P.cash) { if (P.credit) addCredit(u, P.cash, 'instant', `⚡ Instant win: ${P.prize} – ${c.title} #${t}`); else credit(u, P.cash, 'instant', `⚡ Instant win: ${P.prize} – ${c.title} #${t}`); }
            if (u) { pushTo(db, sub => sub.userId === u.id, { title: '⚡ INSTANT WIN!', body: `Ticket #${t} won ${P.prize} in ${c.title}!`, url: '/#account-wins' });
              queueEmail(db, u.email, `⚡ You’ve won ${P.prize} instantly!`, 'instant', wrapEmail(db, '⚡ Instant win!', `<p>Hi ${esc(u.first)}, your ticket <b>#${t}</b> in <b>${esc(c.title)}</b> is an instant winner – you’ve won <b>${esc(P.prize)}</b>!</p><p>${P.choose || altOf(P) ? `Log in to My account → Wins and choose your prize${altOf(P) ? ` – or take ${gbp(altOf(P))} cash instead` : ''}.` : P.cash ? 'It’s been added to your cash balance – withdraw it or spend it on more entries.' : 'We’ll be in touch to arrange your prize.'}</p>`)); }
            }
          if (game && plays) pushTo(db, sub => sub.userId === u.id, { title: `🎮 ${plays} instant-win play${plays > 1 ? 's' : ''} ready!`, body: `Your entries in ${c.title} are confirmed – play now to see if you've won.`, url: '/#play-' + c.id });
        } }
      // anything not played within 1 hour is revealed (and paid) automatically, and the winner is emailed – wins from before this change too
      for (const c of db.comps) { const due = (c.iwTickets || []).filter(x => x.won && x.won.pending && Math.min(Date.parse(x.won.revealBy) || Infinity, (Date.parse(x.won.at) || Infinity) + HOUR) <= now()); if (!due.length) continue; c.iwPlayed = c.iwPlayed || []; const byU = new Map();
        const pl = new Set(c.iwPlayed); for (const x of due) { if (!pl.has(x.ticket)) { c.iwPlayed.push(x.ticket); pl.add(x.ticket); } payInstant(db, c, x, true, true); const k = x.won.userId || ''; byU.set(k, (byU.get(k) || []).concat(x)); } d = true;
        for (const [uid, ws] of byU) iwSummary(db, c, db.users.find(z => z.id === uid), ws, true); }
      return d;
    }
    function instantPublic(c) {
      if (!(c.iwTickets || []).length) return null; const reveal = ['drawn', 'ended', 'soldout'].includes(c.status) && (c.status !== 'soldout' || c.iwTickets.every(wonShown));
      return { prizes: c.instant.map((B, i) => { const P = effP(B); return { prize: P.prize, cash: P.cash, value: P.value || 0, alt: altOf(P), icon: P.icon || '', ...boostInfo(B), count: P.count, tickets: c.iwTickets.filter(x => x.i === i).map(x => ({ t: x.ticket, won: wonShown(x) ? { name: x.won.name, town: x.won.town, at: x.won.at } : null, ...(!x.won && tOn(x) ? { bp: x.boost.prize, bwas: B.prize, until: x.boost.until || undefined } : {}) })), won: c.iwTickets.filter(x => x.i === i && wonShown(x)).length }; }),
        wins: c.iwTickets.filter(wonShown).map(x => ({ ticket: x.ticket, prize: wonP(c, x).prize, name: x.won.name, town: x.won.town, at: x.won.at })).sort((a, z) => z.at.localeCompare(a.at)),
        hash: c.iwHash, sealedAt: c.iwAt, revealed: reveal ? { salt: c.iwSalt, list: c.iwTickets.map(x => `${x.ticket}:${c.instant[x.i].prize}`) } : null };
    }
    // ---------- provable draws ----------
    // Every winner/player pick = HMAC-SHA256(key = public random number, msg = fingerprint of the locked entry list + ':' + draw no.) mod entries.
    // The public random number comes from drand (League of Entropy, quicknet) for a round named before it exists;
    // if that can't be reached, a sealed seed whose SHA-256 was published beforehand is used instead and revealed once all prizes are drawn.
    const DRAND = { chain: '52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971', genesis: 1692803367, period: 3 };
    const drandRoundAt = t => Math.floor((t / 1000 - DRAND.genesis) / DRAND.period) + 1;
    const hexMod = (hex, n) => Number(BigInt('0x' + hex) % BigInt(n));
    async function ensureSeed(c) { if (!c.seed) { c.seed = Array.from({ length: 32 }, () => h.randInt(256).toString(16).padStart(2, '0')).join(''); c.seedHash = await h.sha(c.seed); c.seedAt = iso(now()); } }
    // ---------- live bingo (90 ball, UK style) ----------
    // One ticket = one card (3 rows x 9 columns, 15 numbers). The ball order and every card come from one provable random
    // number, so the whole game can be re-played and checked. The same card maker runs in public/games.js.
    function bingoCard(seed, ticket) {
      let a = (seed ^ Math.imul(ticket + 1, 0x9E3779B1)) >>> 0;
      const rnd = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
      const ri = n => Math.floor(rnd() * n);
      for (let tries = 0; tries < 400; tries++) {
        const cnt = Array(9).fill(1); let extra = 6;
        while (extra) { const k = ri(9); if (cnt[k] < 3) { cnt[k]++; extra--; } }
        const rows = [[], [], []], room = [5, 5, 5], cols = [...Array(9).keys()].sort((x, y) => cnt[y] - cnt[x] || rnd() - 0.5); let good = true;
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
    // competitions this customer holds bingo cards in (confirmed tickets only)
    function bingoGames(db, u) {
      const by = new Map();
      for (const o of db.orders) if (o.userId === u.id && o.status === 'confirmed') for (const it of o.items) { const c = db.comps.find(x => x.id === it.compId); if (c && c.drawMethod === 'bingo' && c.status !== 'hidden') { if (!by.has(c.id)) by.set(c.id, { c, mine: [] }); by.get(c.id).mine.push(...it.tickets); } }
      return [...by.values()].map(x => ({ c: x.c, mine: x.mine.sort((a, z) => a - z) })).sort((a, z) => Date.parse(z.c.createdAt || 0) - Date.parse(a.c.createdAt || 0));
    }
    async function bingoDraw(db, c, b, admin, pool, prizes) {
      if (c.winners.length) return err(400, 'Bingo plays every prize in one game, so it has to start before any prize has been drawn.');
      if (prizes.length > 3) return err(400, 'Bingo has up to three prizes: one line, two lines and full house.');
      if (pool.tickets.length < prizes.length) return err(400, 'Bingo needs at least as many tickets as prizes.');
      if (pool.tickets.length > 2000) return err(400, `Bingo takes up to 2,000 tickets – this draw has ${pool.tickets.length.toLocaleString()}. Choose another reveal.`);
      const kinds = prizes.length === 1 ? ['full'] : prizes.length === 2 ? ['one', 'full'] : ['one', 'two', 'full'];
      const { rand } = await provablePick(db, c, pool.tickets, pool, 'Bingo – random seed for the ball order and every card');
      c.proofs[c.proofs.length - 1].note = 'This number seeds the bingo ball order and every card. The ticket shown is just the seed’s pick – the bingo prizes are won on the cards, by the balls called.';
      const seed = parseInt(rand.slice(0, 8), 16) >>> 0;
      const order = seededShuffle(Array.from({ length: 90 }, (_, i) => i + 1), rand);
      const field = pool.tickets.map(x => x[0]).sort((a, z) => a - z), gi = new Map(pool.tickets.map(x => [x[0], x[1]]));
      const st = new Map();
      for (const t of field) { const where = new Map(); bingoCard(seed, t).forEach((row, r) => row.forEach(n => { if (n) where.set(n, r); })); st.set(t, { where, rows: [5, 5, 5], left: 15 }); }
      const won = new Set(), stages = []; let si = 0;
      for (let k = 0; k < 90 && si < kinds.length; k++) {
        for (const s of st.values()) { const r = s.where.get(order[k]); if (r !== undefined) { s.rows[r]--; s.left--; } }
        while (si < kinds.length) {
          const need = kinds[si], hit = s => need === 'full' ? s.left === 0 : s.rows.filter(x => x === 0).length >= (need === 'one' ? 1 : 2);
          const cand = field.filter(t => !won.has(t) && hit(st.get(t)));
          if (!cand.length) break;
          const t = cand.length > 1 ? cand[hexMod(await h.hmac(rand, 'bingo-tie:' + si), cand.length)] : cand[0];
          won.add(t); stages.push({ kind: need, ball: k, ticket: t, tie: cand.length }); si++;
        }
      }
      if (stages.length < kinds.length) return err(500, 'The bingo game could not be completed – choose another reveal.');
      const interval = Math.max(3, Math.min(12, int(b.speed) || 5)) * 1000, startAt = now() + 6000, last = stages[stages.length - 1].ball, dur = (last + 1) * interval + 9000;
      const bingo = { seed, interval, startAt: iso(startAt), order: order.slice(0, last + 1), field, stages: stages.map(s => { const g = pool.groups[gi.get(s.ticket)]; return { kind: s.kind, ball: s.ball, ticket: s.ticket, tie: s.tie, name: g.name, town: g.town }; }) };
      const ws = [];
      for (let i = 0; i < stages.length; i++) {
        const sg = stages[i], g = pool.groups[gi.get(sg.ticket)];
        const extra = { method: 'bingo', stage: sg.kind, revealAt: iso(startAt + sg.ball * interval + 3500), show: { kind: 'bingo', startAt: iso(startAt), dur, number: null, digits: 0, seed } };
        if (i === 0) extra.bingo = bingo;
        const w = recordWin(db, c, g, sg.ticket, extra, admin); ws.push(w);
        audit(db, admin, 'drew winner', `${c.title} – ${w.prize}: #${w.ticket} ${w.name} (bingo ${sg.kind === 'one' ? 'one line' : sg.kind === 'two' ? 'two lines' : 'full house'})`, '');
      }
      return ok({ winner: ws[0], winners: ws, bingo, remaining: 0, status: c.status, pool, serverNow: now() });
    }
    async function provablePick(db, c, list, pool, label) {
      const lines = list.map(([t, gi]) => `${t}|${pool.groups[gi].name}`).sort((a, z) => parseInt(a) - parseInt(z));
      const fp = await h.sha(lines.join('\n')); c.proofs = c.proofs || []; const n = c.proofs.length + 1;
      let src = null;
      if (h.beacon) { const round = drandRoundAt(now()) + 2; try { const r = await h.beacon(round); if (r && r.randomness) src = { kind: 'drand', round, randomness: r.randomness, chain: DRAND.chain }; } catch { } }
      if (!src) { await ensureSeed(c); src = { kind: 'seed', randomness: await h.hmac(c.seed, `draw:${n}`), seedHash: c.seedHash }; }
      const mac = await h.hmac(src.randomness, `${fp}:${n}`), idx = hexMod(mac, lines.length);
      const ticket = parseInt(lines[idx]), pick = list.find(x => x[0] === ticket);
      c.proofs.push({ n, label, at: iso(now()), fp, count: lines.length, lines: lines.length <= 25000 ? lines : null, ...src, mac, idx, ticket, name: pool.groups[pick[1]].name });
      return { pick, rand: mac };
    }
    // deterministic shuffle from a provable random number (for Banker boxes / Higher or Lower decks)
    function seededShuffle(a, hex) { let x = BigInt('0x' + hex.slice(0, 16)) | 1n, y = BigInt('0x' + hex.slice(16, 32)) | 1n; const M = (1n << 64n) - 1n;
      const next = () => { let s1 = x; const s0 = y; x = s0; s1 ^= (s1 << 23n) & M; s1 ^= s1 >> 17n; s1 ^= s0; s1 ^= s0 >> 26n; y = s1; return (x + y) & M; };
      for (let i = a.length - 1; i > 0; i--) { const j = Number(next() % BigInt(i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
    function voidProof(c, ticket, why, by) { const pr = (c.proofs || []).slice().reverse().find(x => x.ticket === ticket && !x.void); if (pr) { pr.void = true; pr.voidWhy = why || 'Draw undone'; pr.voidAt = iso(now()); pr.voidBy = by; } }
    function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = h.randInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
    const HILO_FRACS = [0.02, 0.04, 0.07, 0.1, 0.15, 0.22, 0.32, 0.45, 0.65, 1];
    function hiloLadder(max) { const out = []; for (const f of HILO_FRACS.slice(0, -1)) { let v = niceP(max * f); while (out.includes(v) || (out.length && v <= out[out.length - 1])) v += v < 100 ? 5 : v < 1000 ? 25 : 50; out.push(Math.min(v, max - 1)); } out.push(max); return out; }
    function hiloPublic(c) {
      const gm = c.game; if (!gm || gm.kind !== 'hilo') return null;
      return { kind: 'hilo', phase: gm.phase, current: gm.current, ladder: gm.ladder, safe: gm.safe, totalPlayers: c.hiloPlayers, seq: gm.seq || 0, events: gm.events,
        players: gm.players.map(p => ({ ticket: p.ticket, name: p.name, town: p.town, rung: p.rung, cards: p.cards, result: p.result, how: p.how, done: p.result !== null })) };
    }
    function lmsPublic(c) {
      const gm = c.game; if (!gm || gm.kind !== 'lms') return null;
      return { kind: 'lms', phase: gm.phase, prize: gm.prize, prizeIndex: gm.prizeIndex, field: gm.field, out: gm.order.slice(0, gm.out), remaining: gm.field.length - gm.out, round: gm.round,
        winner: gm.phase === 'won' ? gm.win.ticket : null, seq: gm.seq || 0, events: gm.events };
    }
    function bankerPublic(c) {
      const gm = c.game; if (!gm) return null;
      return { phase: gm.phase, current: gm.current, values: gm.values, max: c.bankerMax, totalPlayers: c.bankerPlayers, seq: gm.seq || 0, events: gm.events || [],
        players: gm.players.map(p => ({ ticket: p.ticket, name: p.name, town: p.town, myBox: p.myBox, opened: p.opened.map(n => ({ box: n, value: p.boxes[n] })),
          offers: p.offers, offer: p.offer, result: p.result, dealt: p.dealt, ownValue: p.result !== null ? p.boxes[p.myBox] : null, round: p.round, roundLeft: p.roundLeft, done: p.result !== null })) };
    }
    function gamePayload(db, c, u) {
      const mine = [];
      if (u) for (const o of db.orders) if (o.userId === u.id && o.status === 'confirmed') for (const it of o.items) if (it.compId === c.id) mine.push(...it.tickets);
      return { serverNow: now(), mode: c.gameMode || 'standard', status: c.status, laps: c.raceLaps || 1, mine,
        banker: c.gameMode === 'banker' ? bankerPublic(c) : null, hilo: c.gameMode === 'hilo' ? hiloPublic(c) : null,
        races: (c.winners || []).filter(w => w.race).map(w => { const shown = !w.revealAt || Date.parse(w.revealAt) <= now(); return { prize: w.prize, ticket: w.ticket, name: shown ? w.name : '', town: shown ? w.town : '', at: w.at, race: w.race }; }) };
    }
    function entrantPool(db, c) {
      const won = new Set((c.winners || []).map(w => w.ticket));
      const groups = [], idx = new Map(), tickets = [];
      for (const o of db.orders) {
        if (o.status !== 'confirmed') continue;
        for (const it of o.items) {
          if (it.compId !== c.id) continue;
          const key = o.userId || ('p:' + o.id);
          if (!idx.has(key)) { const who = entrantOf(db, o); idx.set(key, groups.length); groups.push({ name: who.name, town: who.town, userId: o.userId || null, ref: o.ref, email: o.postal?.email || '' }); }
          for (const t of it.tickets) if (!won.has(t)) tickets.push([t, idx.get(key)]);
        }
      }
      tickets.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
      return { groups, tickets, total: c.totalTickets };
    }

    return { handle, housekeeping, autoDraws, cardSweep, dashboard, compLeft: (db, c) => unl(c) ? null : stats(db, c).available };
  }

  return { createApp, emptyDb, DEFAULT_SETTINGS };
});
