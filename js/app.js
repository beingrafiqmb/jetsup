/* Jetsup Books — application shell, router, login, bootstrap */
'use strict';

const NAV = [
  [null, [['dashboard', 'Dashboard', '◧']]],
  ['Sales', [['customers', 'Customers', '◎'], ['bookings', 'Bookings & tours', '✈'], ['invoices', 'Invoices', '▤'], ['receipts', 'Payments received', '↓'], ['credit-notes', 'Credit notes', '↺']]],
  ['Credit & collections', [['credit', 'Credit control', '⚑'], ['interest', 'Interest on overdue', '%']]],
  ['Purchases', [['vendors', 'Vendors', '◎'], ['bills', 'Bills', '▤'], ['payments', 'Payments made', '↑'], ['expenses', 'Expenses', '◇']]],
  ['Banking', [['banking', 'Bank & cash', '▣'], ['cashflow', 'Cash flow', '≋']]],
  ['Accounting', [['accounts', 'Chart of accounts', '☰'], ['journals', 'Journal vouchers', '✎'], ['ledger', 'Ledger', '▥'], ['daybook', 'Day book', '▦']]],
  ['GST', [['gstr1', 'GSTR-1', '①'], ['gstr3b', 'GSTR-3B', '③'], ['itc', 'ITC & 2B match', '✓']]],
  ['Reports', [['reports', 'All reports', '▧']]],
  ['Admin', [['items', 'Items & services', '◫'], ['settings', 'Settings', '⚙'], ['users', 'Users & roles', '◉'], ['audit', 'Audit log', '◷']]]
];

const ROUTES = [
  ['dashboard', () => Views.dashboard()],
  ['customers', () => Views.customers()], ['customer/:id', p => Views.customer(p.id)],
  ['bookings', () => Views.bookings()], ['booking/:id', p => Views.booking(p.id)],
  ['invoices', () => Views.invoices()], ['invoice/new', (p, q) => Views.invoiceEdit(null, q), 'w'], ['invoice/:id/edit', (p, q) => Views.invoiceEdit(p.id, q), 'w'], ['invoice/:id', p => Views.invoice(p.id)],
  ['receipts', () => Views.receipts()], ['receipt/new', (p, q) => Views.receiptEdit(null, q), 'w'], ['receipt/:id/edit', (p, q) => Views.receiptEdit(p.id, q), 'w'], ['receipt/:id', p => Views.receipt(p.id)],
  ['credit-notes', () => Views.creditNotes()], ['credit-note/new', (p, q) => Views.creditNoteEdit(null, q), 'w'], ['credit-note/:id/edit', (p, q) => Views.creditNoteEdit(p.id, q), 'w'], ['credit-note/:id', p => Views.creditNote(p.id)],
  ['credit', () => Views.credit()], ['interest', (p, q) => Views.interest(null, q)],
  ['vendors', () => Views.vendors()], ['vendor/:id', p => Views.vendor(p.id)],
  ['bills', () => Views.bills()], ['bill/new', (p, q) => Views.billEdit(null, q), 'w'], ['bill/:id/edit', (p, q) => Views.billEdit(p.id, q), 'w'], ['bill/:id', p => Views.bill(p.id)],
  ['payments', () => Views.payments()], ['payment/new', (p, q) => Views.paymentEdit(null, q), 'w'], ['payment/:id/edit', (p, q) => Views.paymentEdit(p.id, q), 'w'], ['payment/:id', p => Views.payment(p.id)],
  ['expenses', () => Views.expenses()], ['expense/:id', p => Views.expenses(p.id)],
  ['banking', () => Views.banking()], ['cashflow', () => Views.cashflow()],
  ['accounts', () => Views.accounts()], ['journals', () => Views.journals()], ['journal/new', (p, q) => Views.journalEdit(null, q), 'w'], ['journal/:id/edit', (p, q) => Views.journalEdit(p.id, q), 'w'], ['journal/:id', p => Views.journal(p.id)],
  ['ledger', (p, q) => Views.ledger(null, q)], ['daybook', () => Views.daybook()],
  ['gstr1', () => Views.gstr1()], ['gstr3b', () => Views.gstr3b()], ['itc', () => Views.itc()],
  ['reports', () => Views.reports()], ['report/:name', p => Views.report(p.name)],
  ['items', () => Views.items()], ['settings', () => Views.settings()], ['users', () => Views.users()], ['audit', () => Views.audit()]
];

const App = {
  root: () => document.getElementById('app'),
  init() {
    if (window.Chart) { Chart.defaults.animation = false; Chart.defaults.font.family = "Inter, system-ui, sans-serif"; }
    if (!API.mode) return this.showConnect();
    const u = localStorage.getItem('jsb_user');
    if (API.token && u) { Store.me = JSON.parse(u); return this.boot(); }
    this.showLogin();
  },
  showConnect() {
    this.root().innerHTML = `<div class="login-wrap"><div class="login-card" style="width:520px">
      <img src="assets/logo.jpg" alt="Jetsup"><h2>Connect your books</h2>
      <div class="sub">Paste the Google Apps Script Web App URL (ends with /exec). Setup steps are in the README.</div>
      <div class="f"><label>Web App URL</label><input id="url" placeholder="https://script.google.com/macros/s/…/exec" value="${U.esc(API.url)}"></div>
      <button class="btn btn-primary" id="go">Connect</button>
      <div class="alt">or <button class="btn-link" id="demo">try the demo with sample data</button> (stored only in this browser)</div></div></div>`;
    UI.$('#go').onclick = async () => {
      const url = UI.$('#url').value.trim();
      if (!/^https:\/\/script\.google(usercontent)?\.com\//.test(url)) return UI.toast('That does not look like an Apps Script Web App URL', 'err');
      localStorage.setItem('jsb_api_url', url); localStorage.setItem('jsb_mode', 'remote');
      try { await UI.run(() => API.call('ping')); UI.toast('Connected', 'ok'); this.showLogin(); }
      catch (e) { localStorage.removeItem('jsb_mode'); }
    };
    UI.$('#demo').onclick = () => { localStorage.setItem('jsb_mode', 'demo'); this.login('admin', 'demo'); };
  },
  showLogin(msg) {
    document.body.classList.remove('nav-open');
    this.root().innerHTML = `<div class="login-wrap"><form class="login-card" id="lf">
      <img src="assets/logo.jpg" alt="Jetsup"><h2>Sign in</h2><div class="sub">Accounting &amp; billing${API.isDemo() ? ' · demo mode' : ''}</div>
      ${msg ? `<div class="alert warn">${U.esc(msg)}</div>` : ''}
      <div class="f"><label>Username</label><input name="u" autocomplete="username" required></div>
      <div class="f"><label>Password</label><input name="p" type="password" autocomplete="current-password" ${API.isDemo() ? '' : 'required'}></div>
      <button class="btn btn-primary" type="submit">Sign in</button>
      <div class="alt"><button type="button" class="btn-link" id="sw">Change backend connection</button></div></form></div>`;
    UI.$('#lf').onsubmit = e => { e.preventDefault(); this.login(e.target.u.value, e.target.p.value); };
    UI.$('#sw').onclick = () => { localStorage.removeItem('jsb_mode'); API.token = ''; this.showConnect(); };
    setTimeout(() => { const i = UI.$('[name=u]'); if (i) i.focus(); }, 50);
  },
  async login(u, p) {
    try {
      const r = await UI.run(() => API.call('login', { username: u, password: p }));
      API.token = r.token; Store.me = r.user; localStorage.setItem('jsb_user', JSON.stringify(r.user));
      await this.boot();
    } catch (e) { /* toast shown */ }
  },
  async logout(silent) {
    try { if (!silent) await API.call('logout'); } catch (e) { /* ignore */ }
    API.token = ''; localStorage.removeItem('jsb_user'); this.showLogin();
  },
  async boot() {
    UI.busy(true);
    try {
      await Store.load();
      await ensureDefaults();
      if (API.isDemo() && !Store.get('Customers').length) await seedDemo();
    } catch (e) {
      UI.busy(false);
      if (e.code === 'AUTH') return; // login screen already shown
      this.root().innerHTML = `<div class="login-wrap"><div class="login-card"><img src="assets/logo.jpg" alt=""><div class="alert err">${U.esc(e.message)}</div><button class="btn btn-primary" onclick="location.reload()">Retry</button><div class="alt"><button class="btn-link" onclick="App.logout(true)">Sign out</button></div></div></div>`;
      return;
    }
    UI.busy(false);
    this.renderShell();
    window.onhashchange = () => this.render();
    if (!location.hash || location.hash === '#/' || location.hash === '#') location.hash = '#/dashboard'; else this.render();
    if (Store.me && Store.me.mustChange && !API.isDemo()) changePasswordDialog(true);
  },
  renderShell() {
    const st = Store.settings; const me = Store.me || {};
    const due = Engine.instalmentsDue(U.today()).length;
    const visible = k => !((k === 'users' || k === 'audit') && !Store.can('admin'));
    this.root().innerHTML = `<header class="topbar"><button class="hamburger" id="hb" aria-label="Menu">☰</button>
        <a class="brand" href="#/dashboard"><img src="${U.esc(st.logoUrl || 'assets/logo.jpg')}" alt="${U.esc(st.companyName)}" onerror="this.src='assets/logo.jpg'"></a>
        <span class="fy-chip">${U.fy().label}</span>${API.isDemo() ? '<span class="demo-chip">DEMO</span>' : ''}<span class="spacer"></span>
        ${UI.dropdown(`<button class="user-btn"><span class="avatar">${U.initials(me.name)}</span><span class="uname">${U.esc(me.name || '')} · ${ROLES[me.role] || ''}</span></button>`, [['pw', 'Change password'], ['reload', 'Reload data from Sheets'], '-', ['conn', 'Switch backend'], ['out', 'Sign out']])}</header>
      <nav class="sidebar" id="sb">${NAV.map(([g, items]) => `${g ? `<div class="grp">${g}</div>` : ''}${items.filter(([k]) => visible(k)).map(([k, l, ic]) => `<a href="#/${k}" data-nav="${k}"><span class="ic">${ic}</span>${l}${k === 'bookings' && due ? `<span class="count">${due}</span>` : ''}</a>`).join('')}`).join('')}</nav>
      <div class="backdrop-nav" id="bd"></div><main class="main" id="view"></main>`;
    UI.$('#hb').onclick = () => document.body.classList.toggle('nav-open');
    UI.$('#bd').onclick = () => document.body.classList.remove('nav-open');
    UI.bindDropdowns(UI.$('.topbar'), {
      pw: () => changePasswordDialog(false), out: () => this.logout(),
      reload: async () => { await UI.run(() => Store.load(), 'Data reloaded'); this.renderShell(); this.render(); },
      conn: () => { localStorage.removeItem('jsb_mode'); API.token = ''; this.showConnect(); }
    });
  },
  parse() {
    const h = decodeURIComponent(location.hash.replace(/^#\/?/, '')) || 'dashboard';
    const [path, qs] = h.split('?');
    const q = Object.fromEntries(new URLSearchParams(qs || ''));
    return { path, q };
  },
  render() {
    if (!UI.$('#view')) return;
    const { path, q } = this.parse();
    const segs = path.split('/');
    for (const [pat, fn, perm] of ROUTES) {
      const ps = pat.split('/'); if (ps.length !== segs.length) continue;
      const params = {}; let ok = true;
      ps.forEach((s, i) => { if (s.startsWith(':')) params[s.slice(1)] = segs[i]; else if (s !== segs[i]) ok = false; });
      if (!ok) continue;
      if (perm === 'w' && !Store.can('write')) { UI.toast('Your role is read-only', 'err'); history.back(); return; }
      UI.$$('.dropdown.open').forEach(x => x.classList.remove('open'));
      document.body.classList.remove('nav-open');
      UI.$$('.sidebar a').forEach(a => a.classList.toggle('active', a.dataset.nav === segs[0] || a.dataset.nav === segs[0] + 's' || (segs[0] === 'credit-note' && a.dataset.nav === 'credit-notes') || (segs[0] === 'report' && a.dataset.nav === 'reports')));
      window.scrollTo(0, 0);
      try { fn(params, q); } catch (e) { console.error(e); UI.$('#view').innerHTML = `<div class="alert err">Something went wrong: ${U.esc(e.message)}</div>`; }
      return;
    }
    this.notFound();
  },
  page({ title, sub = '', back, actions = '' }) {
    const v = UI.$('#view');
    v.innerHTML = `<div class="page-head">${back ? `<a class="btn btn-icon" href="#/${back}" title="Back">←</a>` : ''}<div><h1>${title}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div><div class="actions">${actions}</div></div><div class="card" id="dt"></div>`;
    document.title = `${String(title).replace(/<[^>]+>/g, '')} · ${Store.settings.companyName}`;
    return v;
  },
  go(path) { location.hash = '#/' + path; },
  refresh() { this.render(); },
  notFound() { this.page({ title: 'Not found', back: 'dashboard' }).querySelector('#dt').innerHTML = UI.empty('This page or record does not exist', '🔍'); }
};

function changePasswordDialog(force) {
  UI.modal({
    title: force ? 'Set a new password' : 'Change password', size: 'sm',
    body: `${force ? '<div class="alert warn">For security, please replace the temporary password.</div>' : ''}<div class="form">
      <div class="f c12"><label>Current password</label><input type="password" name="o" autocomplete="current-password"></div>
      <div class="f c12"><label>New password (min 8 characters)</label><input type="password" name="n" autocomplete="new-password"></div>
      <div class="f c12"><label>Confirm new password</label><input type="password" name="c" autocomplete="new-password"></div></div>`,
    buttons: [{ label: force ? 'Later' : 'Cancel' }, { label: 'Update password', cls: 'btn-primary', onClick: async m => {
      const o = m.querySelector('[name=o]').value, n = m.querySelector('[name=n]').value, c = m.querySelector('[name=c]').value;
      if (n.length < 8) { UI.toast('Use at least 8 characters', 'err'); return false; }
      if (n !== c) { UI.toast('Passwords do not match', 'err'); return false; }
      await UI.run(() => API.call('changePassword', { oldPassword: o, newPassword: n }), 'Password updated');
      Store.me.mustChange = false; localStorage.setItem('jsb_user', JSON.stringify(Store.me));
    } }]
  });
}

/** Creates system ledgers and default service items the first time (and any missing later). */
async function ensureDefaults() {
  if (!Store.can('write')) return;
  const ops = [];
  const have = new Set(Store.get('Accounts').map(a => a.id));
  DEFAULT_ACCOUNTS.forEach(([id, code, name, type, group]) => { if (!have.has(id)) ops.push(Store.up('Accounts', { id, code, name, type, group, openingBalance: 0, openingType: ['Asset', 'Expense'].includes(type) ? 'Dr' : 'Cr', isSystem: 'Y', active: 'Y', description: '' })); });
  if (!Store.get('Items').length) DEFAULT_ITEMS.forEach(([id, name, category, type, sac, unit, rate, gstRate, incomeAccountId, pureAgent]) => ops.push(Store.up('Items', { id, name, category, type, sac, unit, rate, gstRate, incomeAccountId, pureAgent: pureAgent || 'N', description: '', active: 'Y' })));
  if (ops.length) await Store.commit(ops);
}

/* ------------------------------- Demo data ------------------------------- */
async function seedDemo() {
  await Store.saveSettings({ companyName: 'Jetsup', legalName: 'Jetsup Holidays Pvt Ltd (Demo)', stateCode: '09', gstin: '09AABCJ1234D1Z2', pan: 'AABCJ1234D',
    address: 'B-42, Sector 4', city: 'Noida', pincode: '201301', email: 'accounts@example.com', phone: '+91 120 400 0000', website: 'jetsup.in',
    bankAccountName: 'Jetsup Holidays Pvt Ltd', bankName: 'HDFC Bank', bankAccountNo: '50200012345678', bankIfsc: 'HDFC0000001', bankBranch: 'Sector 18, Noida', upiId: 'jetsup@hdfcbank' });
  const today = U.today(); const start = U.som(U.addMonths(today, -7)); const D = d => U.addDays(start, d);
  const C = [
    { id: 'c1', code: 'C0001', name: 'Northwind Logistics Pvt Ltd', customerType: 'Corporate', gstTreatment: 'Registered', gstin: '07AAACN1111A1Z2', pan: 'AAACN1111A', stateCode: '07', city: 'New Delhi', billingAddress: 'A-21, Mohan Co-op Industrial Estate', email: 'admin@northwind.example', contactPerson: 'Ritu Sharma', creditDays: 15, creditLimit: 2500000, tdsRate: 2, status: 'Active', interestApplicable: 'Y' },
    { id: 'c2', code: 'C0002', name: 'Bluepeak Software Solutions LLP', customerType: 'Corporate', gstTreatment: 'Registered', gstin: '06AAJFB2222B1Z8', pan: 'AAJFB2222B', stateCode: '06', city: 'Gurugram', billingAddress: 'Tower B, Cyber City', email: 'hr@bluepeak.example', contactPerson: 'Arjun Mehta', creditDays: 30, creditLimit: 3000000, tdsRate: 2, status: 'Active', interestApplicable: 'Y' },
    { id: 'c3', code: 'C0003', name: 'Meridian Pharma Ltd', customerType: 'Corporate', gstTreatment: 'Registered', gstin: '27AABCM3333C1Z1', pan: 'AABCM3333C', stateCode: '27', city: 'Mumbai', billingAddress: 'LBS Marg, Kurla West', email: 'events@meridian.example', contactPerson: 'Dr. S. Iyer', creditDays: 15, creditLimit: 1500000, tdsRate: 2, status: 'Active', interestApplicable: 'Y' },
    { id: 'c4', code: 'C0004', name: 'Rahul Verma', customerType: 'Individual', gstTreatment: 'Unregistered', pan: 'ABCPV1234K', stateCode: '09', city: 'Noida', billingAddress: 'C-118, Sector 50', email: 'rahul.verma@example.com', phone: '+91 98100 00000', creditDays: 0, creditLimit: 0, tdsRate: 0, status: 'Active', interestApplicable: 'N' },
    { id: 'c5', code: 'C0005', name: 'Skyline Holidays', customerType: 'Travel agent', gstTreatment: 'Registered', gstin: '09AAKFS5555E1Z4', pan: 'AAKFS5555E', stateCode: '09', city: 'Ghaziabad', billingAddress: 'RDC, Raj Nagar', email: 'ops@skyline.example', contactPerson: 'Imran Khan', creditDays: 7, creditLimit: 500000, tdsRate: 0, status: 'Active', interestApplicable: 'Y' }
  ].map(c => Object.assign({ openingBalance: 0, openingType: 'Dr' }, c));
  const V = [
    { id: 'v1', code: 'V0001', name: 'Coastal Resorts & Hotels Pvt Ltd', gstTreatment: 'Registered', gstin: '30AACCC4444D1Z6', stateCode: '30', paymentDays: 15, tdsSection: '194C', tdsRate: 2, defaultAccountId: 'acc_cost_hotel' },
    { id: 'v2', code: 'V0002', name: 'AirConsol Travel Services Pvt Ltd', gstTreatment: 'Registered', gstin: '07AADCA5555E1Z3', stateCode: '07', paymentDays: 7, tdsSection: '', tdsRate: 0, defaultAccountId: 'acc_pureagent' },
    { id: 'v3', code: 'V0003', name: 'Royal Coaches & Cabs', gstTreatment: 'Registered', gstin: '09AAHFR6666F1Z9', stateCode: '09', paymentDays: 15, tdsSection: '194C', tdsRate: 1, defaultAccountId: 'acc_cost_trans' },
    { id: 'v4', code: 'V0004', name: 'Island Dreams DMC (Overseas)', gstTreatment: 'Overseas', stateCode: '96', paymentDays: 0, tdsSection: '', tdsRate: 0, defaultAccountId: 'acc_cost_dmc' },
    { id: 'v5', code: 'V0005', name: 'Pink City Convention Centre', gstTreatment: 'Registered', gstin: '08AAACP7777G1Z1', stateCode: '08', paymentDays: 15, tdsSection: '194C', tdsRate: 2, defaultAccountId: 'acc_cost_event' }
  ].map(v => Object.assign({ openingBalance: 0, openingType: 'Cr' }, v));
  const cu = id => C.find(c => c.id === id); const vd = id => V.find(v => v.id === id);
  const sch = (...x) => JSON.stringify(x.map(([date, amount, note]) => ({ date, amount, note })));
  const B = [
    { id: 'b1', customerId: 'c1', date: D(2), title: 'Northwind annual offsite — Goa 3N/4D', tripType: 'Domestic tour', destination: 'Goa', overseas: 'N', startDate: D(24), endDate: D(27), pax: 40, gstScheme: 'TOUR5', packageValue: 1436000, reference: 'PO/NW/2291', travellers: '40 employees (list attached with PO)', status: 'Completed' },
    { id: 'b2', customerId: 'c2', date: D(30), title: 'Bluepeak sales incentive — Bali 4N/5D', tripType: 'International tour', destination: 'Bali, Indonesia', overseas: 'Y', startDate: D(78), endDate: D(82), pax: 25, gstScheme: 'TOUR5', packageValue: 3181250, reference: 'BP/HR/INC-26', travellers: 'Top 25 sales achievers FY26 (passport list on file)', status: 'Completed' },
    { id: 'b3', customerId: 'c3', date: D(60), title: 'Meridian medical conference — Jaipur', tripType: 'MICE / corporate event', destination: 'Jaipur', overseas: 'N', startDate: D(112), endDate: D(114), pax: 120, gstScheme: 'STD', packageValue: 1121000, reference: 'MPL/CONF/26', status: 'Completed' },
    { id: 'b4', customerId: 'c4', date: D(120), title: 'Verma family — Dubai 5N/6D', tripType: 'International tour', destination: 'Dubai, UAE', overseas: 'Y', startDate: D(155), endDate: D(160), pax: 4, gstScheme: 'TOUR5', packageValue: 310590, travellers: 'Rahul Verma\nPriya Verma\nAarav Verma (child)\nAnaya Verma (child)', status: 'Completed',
      schedule: sch([D(120), 93000, 'Advance to confirm (30%)'], [D(134), 217590, 'Balance 21 days before departure']) },
    { id: 'b5', customerId: 'c5', date: D(140), title: 'Skyline B2B group — Kashmir 5N/6D', tripType: 'Domestic tour', destination: 'Srinagar · Gulmarg · Pahalgam', overseas: 'N', startDate: D(178), endDate: D(183), pax: 18, gstScheme: 'TOUR5', packageValue: 453600, reference: 'SKY/KAS/DEC', status: 'Completed' },
    { id: 'b6', customerId: 'c2', date: D(186), title: 'Bluepeak project team — air tickets DEL–BLR', tripType: 'Air tickets', destination: 'Delhi – Bengaluru return', overseas: 'N', startDate: D(192), endDate: D(196), pax: 6, gstScheme: 'STD', travellers: 'A. Mehta, K. Rao, S. Nair, P. Gupta, R. Das, M. Ali', status: 'Completed' },
    { id: 'b7', customerId: 'c1', date: U.addDays(today, -20), title: 'Northwind leadership retreat — Singapore 3N/4D', tripType: 'International tour', destination: 'Singapore', overseas: 'Y', startDate: U.addDays(today, 6), endDate: U.addDays(today, 9), pax: 12, gstScheme: 'TOUR5', packageValue: 1512000, reference: 'PO/NW/2410', travellers: '12 senior managers', status: 'Confirmed',
      schedule: sch([U.addDays(today, -20), 450000, 'Advance (30%)'], [U.addDays(today, -3), 1092240, 'Balance incl. TCS before departure']) },
    { id: 'b8', customerId: 'c4', date: U.addDays(today, -4), title: 'Verma — Kerala backwaters 4N/5D (enquiry)', tripType: 'Domestic tour', destination: 'Kochi · Munnar · Alleppey', overseas: 'N', startDate: U.addDays(today, 60), endDate: U.addDays(today, 64), pax: 4, gstScheme: 'TOUR5', packageValue: 168000, status: 'Enquiry' }
  ];
  const bk = id => B.find(b => b.id === id);
  const events = []; // [date, ops]
  const ev = (date, ops) => events.push([date, ops]);
  const invDocs = {};
  const mkInv = (key, bid, date, lines, tcsRate = 0) => {
    const b = bk(bid), c = cu(b.customerId), id = U.uid();
    const doc = { id, date, dueDate: U.addDays(date, U.n(c.creditDays)), customerId: c.id, bookingId: b.id, kind: 'Regular', gstScheme: b.gstScheme, placeOfSupply: c.stateCode, gstTreatment: c.gstTreatment, lut: 'N',
      reference: b.reference || '', destination: b.destination, travelFrom: b.startDate, travelTo: b.endDate, pax: b.pax, travellers: b.travellers || '', tcsRate, terms: Store.settings.invoiceTerms, notes: '', status: 'Posted' };
    const ls = lines.map(l => Object.assign({ id: U.uid(), discountPct: 0, accountId: '', unit: 'Pax', pureAgent: 'N' }, l));
    Engine.calcDoc(doc, ls);
    invDocs[key] = doc;
    ev(date, [Store.up('Invoices', doc), ...ls.map(l => Store.up('InvoiceLines', Object.assign(l, { invoiceId: id })))]);
    return doc;
  };
  const bills = [];
  const mkBill = (vid, no, date, bid, lines) => {
    const v = vd(vid), id = U.uid();
    const b = { id, vendorBillNo: no, date, dueDate: U.addDays(date, v.paymentDays), vendorId: vid, bookingId: bid || '', placeOfSupply: v.stateCode, reverseCharge: 'N', gstr2bMatched: date < U.addDays(today, -45) ? 'Y' : 'N', status: 'Posted' };
    const ls = lines.map(l => Object.assign({ id: U.uid(), qty: 1, itcEligible: 'Y' }, l));
    Engine.calcDoc(b, ls, { purchase: true });
    bills.push(b);
    ev(date, [Store.up('Bills', b), ...ls.map(l => Store.up('BillLines', Object.assign(l, { billId: id })))]);
  };
  const mkRcpt = (date, bid, amount, tds, allocs) => {
    const b = bk(bid), id = U.uid();
    ev(date, [Store.up('Receipts', { id, date, customerId: b.customerId, bookingId: bid, mode: cu(b.customerId).customerType === 'Individual' ? 'UPI' : 'NEFT', accountId: 'acc_bank', amount: U.r2(amount), tdsAmount: U.r2(tds), tdsSection: tds ? '194C' : '', reference: 'UTR' + (4000000000 + events.length * 7919), status: 'Posted' }),
      ...allocs.map(([k, amt]) => Store.up('Allocations', { id: U.uid(), sourceType: 'Receipt', sourceId: id, targetType: 'Invoice', targetId: invDocs[k].id, amount: U.r2(amt), date }))]);
  };
  const tdsOn = (k, rate = 2) => U.r2(U.n(invDocs[k].taxable) * rate / 100);

  // b1 Goa offsite (5% tour, air fares as pure agent)
  let i = mkInv('i1', 'b1', D(20), [{ itemId: 'itm_dom', description: 'Goa 3N/4D package: 4-star resort, all meals, transfers, sightseeing, gala dinner', sac: '998555', qty: 40, rate: 28000, gstRate: 5 },
    { itemId: 'itm_airfare', description: 'Air fare DEL–GOI–DEL (40 tickets, at actual cost)', qty: 40, rate: 6500, unit: 'Ticket', pureAgent: 'Y' }]);
  mkBill('v2', 'AC/2627/118', D(8), 'b1', [{ accountId: 'acc_pureagent', description: 'Group air fare DEL–GOI–DEL, 40 pax', hsnSac: '996425', qty: 40, rate: 6500, gstRate: 0, itcEligible: 'N' }]);
  mkBill('v1', 'CRH/GOA/771', D(27), 'b1', [{ accountId: 'acc_cost_hotel', description: 'Rooms 20 × 3 nights, MAP + gala dinner', hsnSac: '996311', qty: 40, rate: 18000, gstRate: 18, itcEligible: 'N' }]);
  mkBill('v3', 'RC/1042', D(27), 'b1', [{ accountId: 'acc_cost_trans', description: 'Coaches in Goa, 4 days', hsnSac: '996601', qty: 1, rate: 60000, gstRate: 5, itcEligible: 'N' }]);
  mkRcpt(D(2), 'b1', 400000, 0, []);
  mkRcpt(D(38), 'b1', U.r2(i.total - 400000 - tdsOn('i1')), tdsOn('i1'), []);
  // b2 Bali incentive (overseas package: TCS 2% applies to corporates too; they also deduct TDS)
  i = mkInv('i2', 'b2', D(70), [{ itemId: 'itm_intl', description: 'Bali 4N/5D incentive package: villa resort, meals, tours, beach party, tour manager', sac: '998555', qty: 25, rate: 85000, gstRate: 5 },
    { itemId: 'itm_airfare', description: 'International air fare DEL–DPS–DEL (25 tickets, at actual cost)', qty: 25, rate: 38000, unit: 'Ticket', pureAgent: 'Y' }], 2);
  mkBill('v2', 'AC/2627/301', D(50), 'b2', [{ accountId: 'acc_pureagent', description: 'Group air fare DEL–DPS–DEL, 25 pax', hsnSac: '996425', qty: 25, rate: 38000, gstRate: 0, itcEligible: 'N' }]);
  mkBill('v4', 'IDD-INV-5521', D(76), 'b2', [{ accountId: 'acc_cost_dmc', description: 'Ground package Bali, 25 pax (USD 15,600 @ 83.33)', hsnSac: '', qty: 1, rate: 1300000, gstRate: 0, itcEligible: 'N' }]);
  mkRcpt(D(31), 'b2', 1000000, 0, []);
  mkRcpt(D(104), 'b2', U.r2(i.total - 1000000 - tdsOn('i2')), tdsOn('i2'), []);
  // b3 Jaipur conference (18% with ITC)
  i = mkInv('i3', 'b3', D(115), [{ itemId: 'itm_mice', description: 'Medical conference management, Jaipur: venue, stay for 120 delegates, AV, registrations, hospitality', sac: '998596', qty: 1, rate: 950000, gstRate: 18, unit: 'Nos' }]);
  mkBill('v5', 'PCCC/26/088', D(114), 'b3', [{ accountId: 'acc_cost_event', description: 'Convention hall, rooms and F&B for conference', hsnSac: '997212', qty: 1, rate: 600000, gstRate: 18, itcEligible: 'Y' }]);
  mkBill('v3', 'RC/1187', D(114), 'b3', [{ accountId: 'acc_cost_trans', description: 'Delegate transfers, Jaipur airport & hotels', hsnSac: '996601', qty: 1, rate: 90000, gstRate: 5, itcEligible: 'N' }]);
  mkRcpt(D(175), 'b3', U.r2(i.total - tdsOn('i3')), tdsOn('i3'), []);
  // b4 Dubai family trip (individual, overseas: TCS 2%)
  i = mkInv('i4', 'b4', D(134), [{ itemId: 'itm_intl', description: 'Dubai 5N/6D family package: hotel, breakfast, desert safari, Burj Khalifa, city tour, transfers, visas', sac: '998555', qty: 4, rate: 72500, gstRate: 5 }], 2);
  mkBill('v4', 'IDD-INV-5788', D(150), 'b4', [{ accountId: 'acc_cost_dmc', description: 'Dubai land package, 4 pax (AED 9,800 @ 22.45)', qty: 1, rate: 220000, gstRate: 0, itcEligible: 'N' }]);
  mkRcpt(D(120), 'b4', 93000, 0, []);
  mkRcpt(D(134), 'b4', U.r2(i.total - 93000), 0, []);
  // b5 Kashmir B2B group for an agent
  i = mkInv('i5', 'b5', D(175), [{ itemId: 'itm_dom', description: 'Kashmir 5N/6D group package (B2B rate)', sac: '998555', qty: 18, rate: 24000, gstRate: 5 }]);
  mkBill('v1', 'CRH/KAS/093', D(183), 'b5', [{ accountId: 'acc_cost_hotel', description: 'Hotels & houseboat, 9 rooms × 5 nights', hsnSac: '996311', qty: 1, rate: 300000, gstRate: 5, itcEligible: 'N' }]);
  mkBill('v3', 'RC/1290', D(183), 'b5', [{ accountId: 'acc_cost_trans', description: 'Tempo travellers, 6 days', hsnSac: '996601', qty: 1, rate: 52000, gstRate: 5, itcEligible: 'N' }]);
  mkRcpt(D(150), 'b5', 150000, 0, []);
  // b6 air tickets with service fee
  i = mkInv('i6', 'b6', D(187), [{ itemId: 'itm_airfare', description: 'Air fare DEL–BLR–DEL (6 tickets, at actual cost)', qty: 6, rate: 11800, unit: 'Ticket', pureAgent: 'Y' },
    { itemId: 'itm_airfee', description: 'Air ticketing service fee', sac: '998551', qty: 6, rate: 500, gstRate: 18, unit: 'Ticket' }]);
  mkBill('v2', 'AC/2627/655', D(186), 'b6', [{ accountId: 'acc_pureagent', description: 'Air fare DEL–BLR–DEL, 6 pax', hsnSac: '996425', qty: 6, rate: 11800, gstRate: 0, itcEligible: 'N' }]);
  // b7 Singapore: invoiced on advance (GST is due on advances), balance instalment overdue
  mkInv('i7', 'b7', U.addDays(today, -19), [{ itemId: 'itm_intl', description: 'Singapore 3N/4D leadership retreat: 4-star hotel, breakfast, Sentosa, Gardens by the Bay, transfers, tour manager', sac: '998555', qty: 12, rate: 120000, gstRate: 5 }], 2);
  mkBill('v4', 'IDD-INV-6012', U.addDays(today, -10), 'b7', [{ accountId: 'acc_cost_dmc', description: 'Singapore land package, 12 pax (SGD 14,200 @ 66.20)', qty: 1, rate: 940040, gstRate: 0, itcEligible: 'N' }]);
  mkRcpt(U.addDays(today, -19), 'b7', 450000, 0, []);

  // Allocate receipts of each booking to its invoice (advances first)
  const ordered = events.slice().sort((a, b) => a[0].localeCompare(b[0]));
  const alloc = [];
  const rcptOps = ordered.flatMap(e => e[1]).filter(o => o.table === 'Receipts').map(o => o.record);
  Object.entries(invDocs).forEach(([k, inv]) => {
    let left = U.n(inv.total);
    rcptOps.filter(r => r.bookingId === inv.bookingId).forEach(r => { const a = Math.min(left, U.n(r.amount) + U.n(r.tdsAmount)); if (a > 0.009) { alloc.push(Store.up('Allocations', { id: U.uid(), sourceType: 'Receipt', sourceId: r.id, targetType: 'Invoice', targetId: inv.id, amount: U.r2(a), date: U.maxDate(r.date, inv.date) })); left -= a; } });
  });
  // Vendor payments on due date for bills due before today
  bills.filter(b => b.dueDate < U.addDays(today, -2)).forEach(b => {
    const v = vd(b.vendorId); const tds = U.r2(U.n(b.taxable) * U.n(v.tdsRate) / 100); const id = U.uid();
    ev(b.dueDate, [Store.up('Payments', { id, date: b.dueDate, vendorId: b.vendorId, mode: v.id === 'v4' ? 'Other' : 'NEFT', accountId: 'acc_bank', amount: U.r2(b.total - tds), tdsAmount: tds, tdsSection: v.tdsSection, reference: v.id === 'v4' ? 'Outward remittance (A2)' : 'NEFT' + (70000000 + events.length * 131), notes: '', status: 'Posted' }),
      Store.up('Allocations', { id: U.uid(), sourceType: 'Payment', sourceId: id, targetType: 'Bill', targetId: b.id, amount: b.total, date: b.dueDate })]);
  });
  // Monthly overheads
  for (let m = 0; m < 8; m++) {
    const ms = U.addMonths(start, m); if (ms > today) break;
    ev(U.addDays(ms, 1), [Store.up('Expenses', { id: U.uid(), date: U.addDays(ms, 1), accountId: 'acc_rent', paidFromId: 'acc_bank', payee: 'Sector 4 Estates', description: 'Office rent ' + U.mlabel(ms), taxable: 35000, gstRate: 18, placeOfSupply: '09', cgst: 3150, sgst: 3150, igst: 0, total: 41300, itcEligible: 'Y', gstin: '09AAFFS8888H1Z2', vendorInvoiceNo: 'SE/' + m, status: 'Posted' })]);
    const pay = U.eom(ms) < today ? U.eom(ms) : today;
    ev(pay, [Store.up('Expenses', { id: U.uid(), date: pay, accountId: 'acc_salary', paidFromId: 'acc_bank', payee: 'Staff salaries', description: 'Salaries ' + U.mlabel(ms), taxable: 95000, gstRate: 0, cgst: 0, sgst: 0, igst: 0, total: 95000, itcEligible: 'N', status: 'Posted' }),
      Store.up('Expenses', { id: U.uid(), date: pay, accountId: 'acc_mkt', paidFromId: 'acc_bank', payee: 'Digital ads', description: 'Online marketing ' + U.mlabel(ms), taxable: 20000, gstRate: 18, placeOfSupply: '09', cgst: 1800, sgst: 1800, igst: 0, total: 23600, itcEligible: 'Y', gstin: '09AACCG9999J1Z5', vendorInvoiceNo: 'ADS/' + m, status: 'Posted' })]);
  }
  // Bookings first (numbered by booking date), then everything else in date order
  await Store.commit([...C.map(c => Store.up('Customers', c)), ...V.map(v => Store.up('Vendors', v)),
    Store.up('Accounts', { id: 'acc_capital', code: '3000', name: 'Capital Account', type: 'Equity', group: 'Capital Account', openingBalance: 2500000, openingType: 'Cr', isSystem: 'Y', active: 'Y' }),
    Store.up('Accounts', { id: 'acc_bank', code: '1010', name: 'HDFC Bank — Current A/c', type: 'Asset', group: 'Bank Accounts', openingBalance: 2300000, openingType: 'Dr', isSystem: 'Y', active: 'Y' }),
    Store.up('Accounts', { id: 'acc_fa_net', code: '1500', name: 'Furniture, Fixtures & Vehicles', type: 'Asset', group: 'Fixed Assets', openingBalance: 200000, openingType: 'Dr', isSystem: 'Y', active: 'Y' }),
    ...B.slice().sort((a, b) => a.date.localeCompare(b.date)).map(b => Store.up('Bookings', b))]);
  const flat = events.sort((a, b) => a[0].localeCompare(b[0])).flatMap(e => e[1]).concat(alloc);
  for (let k = 0; k < flat.length; k += 150) await Store.commit(flat.slice(k, k + 150));
  await Store.commit([Store.up('FollowUps', { id: U.uid(), customerId: 'c5', date: U.addDays(today, -6), type: 'Call', note: 'Imran confirmed the Kashmir group balance will be paid after their client settles.', promiseDate: U.addDays(today, -1), promiseAmount: 200000, status: 'Promise' })]);
}

document.addEventListener('DOMContentLoaded', () => App.init());
