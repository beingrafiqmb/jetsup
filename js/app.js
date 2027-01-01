/* Cybersoft Books — application shell, router, login, bootstrap */
'use strict';

const NAV = [
  [null, [['dashboard', 'Dashboard', '◧']]],
  ['Sales', [['customers', 'Customers', '◎'], ['subscriptions', 'Circuits & plans', '⇄'], ['usage', 'Usage records', '∿'], ['invoices', 'Invoices', '▤'], ['billing', 'Recurring billing', '↻'], ['receipts', 'Payments received', '↓'], ['credit-notes', 'Credit notes', '↺']]],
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
  ['subscriptions', () => Views.subscriptions()], ['usage', () => Views.usage()], ['billing', () => Views.billing(), 'w'],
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
    const u = localStorage.getItem('csb_user');
    if (API.token && u) { Store.me = JSON.parse(u); return this.boot(); }
    this.showLogin();
  },
  showConnect() {
    this.root().innerHTML = `<div class="login-wrap"><div class="login-card" style="width:520px">
      <img src="assets/logo.jpg" alt="Cybersoft Technologies"><h2>Connect your books</h2>
      <div class="sub">Paste the Google Apps Script Web App URL (ends with /exec). Setup steps are in the README.</div>
      <div class="f"><label>Web App URL</label><input id="url" placeholder="https://script.google.com/macros/s/…/exec" value="${U.esc(API.url)}"></div>
      <button class="btn btn-primary" id="go">Connect</button>
      <div class="alt">or <button class="btn-link" id="demo">try the demo with sample data</button> (stored only in this browser)</div></div></div>`;
    UI.$('#go').onclick = async () => {
      const url = UI.$('#url').value.trim();
      if (!/^https:\/\/script\.google(usercontent)?\.com\//.test(url)) return UI.toast('That does not look like an Apps Script Web App URL', 'err');
      localStorage.setItem('csb_api_url', url); localStorage.setItem('csb_mode', 'remote');
      try { await UI.run(() => API.call('ping')); UI.toast('Connected', 'ok'); this.showLogin(); }
      catch (e) { localStorage.removeItem('csb_mode'); }
    };
    UI.$('#demo').onclick = () => { localStorage.setItem('csb_mode', 'demo'); this.login('admin', 'demo'); };
  },
  showLogin(msg) {
    document.body.classList.remove('nav-open');
    this.root().innerHTML = `<div class="login-wrap"><form class="login-card" id="lf">
      <img src="assets/logo.jpg" alt="Cybersoft Technologies"><h2>Sign in</h2><div class="sub">Accounting &amp; billing${API.isDemo() ? ' · demo mode' : ''}</div>
      ${msg ? `<div class="alert warn">${U.esc(msg)}</div>` : ''}
      <div class="f"><label>Username</label><input name="u" autocomplete="username" required></div>
      <div class="f"><label>Password</label><input name="p" type="password" autocomplete="current-password" ${API.isDemo() ? '' : 'required'}></div>
      <button class="btn btn-primary" type="submit">Sign in</button>
      <div class="alt"><button type="button" class="btn-link" id="sw">Change backend connection</button></div></form></div>`;
    UI.$('#lf').onsubmit = e => { e.preventDefault(); this.login(e.target.u.value, e.target.p.value); };
    UI.$('#sw').onclick = () => { localStorage.removeItem('csb_mode'); API.token = ''; this.showConnect(); };
    setTimeout(() => { const i = UI.$('[name=u]'); if (i) i.focus(); }, 50);
  },
  async login(u, p) {
    try {
      const r = await UI.run(() => API.call('login', { username: u, password: p }));
      API.token = r.token; Store.me = r.user; localStorage.setItem('csb_user', JSON.stringify(r.user));
      await this.boot();
    } catch (e) { /* toast shown */ }
  },
  async logout(silent) {
    try { if (!silent) await API.call('logout'); } catch (e) { /* ignore */ }
    API.token = ''; localStorage.removeItem('csb_user'); this.showLogin();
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
    const due = Engine.dueSubscriptions(U.today()).filter(b => b.lines.length).length;
    const visible = k => !((k === 'users' || k === 'audit') && !Store.can('admin'));
    this.root().innerHTML = `<header class="topbar"><button class="hamburger" id="hb" aria-label="Menu">☰</button>
        <a class="brand" href="#/dashboard"><img src="${U.esc(st.logoUrl || 'assets/logo.jpg')}" alt="${U.esc(st.companyName)}" onerror="this.src='assets/logo.jpg'"></a>
        <span class="fy-chip">${U.fy().label}</span>${API.isDemo() ? '<span class="demo-chip">DEMO</span>' : ''}<span class="spacer"></span>
        ${UI.dropdown(`<button class="user-btn"><span class="avatar">${U.initials(me.name)}</span><span class="uname">${U.esc(me.name || '')} · ${ROLES[me.role] || ''}</span></button>`, [['pw', 'Change password'], ['reload', 'Reload data from Sheets'], '-', ['conn', 'Switch backend'], ['out', 'Sign out']])}</header>
      <nav class="sidebar" id="sb">${NAV.map(([g, items]) => `${g ? `<div class="grp">${g}</div>` : ''}${items.filter(([k]) => visible(k)).map(([k, l, ic]) => `<a href="#/${k}" data-nav="${k}"><span class="ic">${ic}</span>${l}${k === 'billing' && due ? `<span class="count">${due}</span>` : ''}</a>`).join('')}`).join('')}</nav>
      <div class="backdrop-nav" id="bd"></div><main class="main" id="view"></main>`;
    UI.$('#hb').onclick = () => document.body.classList.toggle('nav-open');
    UI.$('#bd').onclick = () => document.body.classList.remove('nav-open');
    UI.bindDropdowns(UI.$('.topbar'), {
      pw: () => changePasswordDialog(false), out: () => this.logout(),
      reload: async () => { await UI.run(() => Store.load(), 'Data reloaded'); this.renderShell(); this.render(); },
      conn: () => { localStorage.removeItem('csb_mode'); API.token = ''; this.showConnect(); }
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
      Store.me.mustChange = false; localStorage.setItem('csb_user', JSON.stringify(Store.me));
    } }]
  });
}

/** Creates system ledgers and default service items the first time (and any missing later). */
async function ensureDefaults() {
  if (!Store.can('write')) return;
  const ops = [];
  const have = new Set(Store.get('Accounts').map(a => a.id));
  DEFAULT_ACCOUNTS.forEach(([id, code, name, type, group]) => { if (!have.has(id)) ops.push(Store.up('Accounts', { id, code, name, type, group, openingBalance: 0, openingType: ['Asset', 'Expense'].includes(type) ? 'Dr' : 'Cr', isSystem: 'Y', active: 'Y', description: '' })); });
  if (!Store.get('Items').length) DEFAULT_ITEMS.forEach(([id, name, category, type, sac, unit, rate, gstRate, incomeAccountId]) => ops.push(Store.up('Items', { id, name, category, type, sac, unit, rate, gstRate, incomeAccountId, description: '', active: 'Y' })));
  if (ops.length) await Store.commit(ops);
}

/* ------------------------------- Demo data ------------------------------- */
async function seedDemo() {
  await Store.saveSettings({ companyName: 'Cybersoft Technologies', legalName: 'Cybersoft Technologies Pvt Ltd (Demo)', stateCode: '07', gstin: '07AABCC1234D1Z5', pan: 'AABCC1234D',
    address: 'Plot 12, Okhla Industrial Area Phase II', city: 'New Delhi', pincode: '110020', email: 'accounts@example.com', phone: '+91 11 4000 0000',
    bankAccountName: 'Cybersoft Technologies Pvt Ltd', bankName: 'HDFC Bank', bankAccountNo: '50200012345678', bankIfsc: 'HDFC0000001', bankBranch: 'Okhla', upiId: 'cybersoft@hdfcbank' });
  const today = U.today(); const start = U.som(U.addMonths(today, -7));
  const C = [
    { id: 'c1', code: 'C0001', name: 'Northwind Logistics Pvt Ltd', gstTreatment: 'Registered', gstin: '07AAACN1111A1Z2', stateCode: '07', city: 'New Delhi', billingAddress: 'A-21, Mohan Co-op Industrial Estate', email: 'ap@northwind.example', contactPerson: 'Ritu Sharma', creditDays: 15, creditLimit: 500000, tdsRate: 2, status: 'Active', interestApplicable: 'Y' },
    { id: 'c2', code: 'C0002', name: 'Bluepeak Software Solutions LLP', gstTreatment: 'Registered', gstin: '06AAJFB2222B1Z8', stateCode: '06', city: 'Gurugram', billingAddress: 'Tower B, Cyber City', email: 'finance@bluepeak.example', contactPerson: 'Arjun Mehta', creditDays: 30, creditLimit: 800000, tdsRate: 2, status: 'Active', interestApplicable: 'Y' },
    { id: 'c3', code: 'C0003', name: 'Meridian Hospitals Ltd', gstTreatment: 'Registered', gstin: '27AABCM3333C1Z1', stateCode: '27', city: 'Mumbai', billingAddress: 'LBS Marg, Kurla West', email: 'accounts@meridian.example', contactPerson: 'Dr. S. Iyer', creditDays: 15, creditLimit: 300000, tdsRate: 2, status: 'Active', interestApplicable: 'Y' },
    { id: 'c4', code: 'C0004', name: 'Greenfield Public School', gstTreatment: 'Unregistered', stateCode: '07', city: 'New Delhi', billingAddress: 'Sector 9, Dwarka', email: 'office@greenfield.example', creditDays: 10, creditLimit: 0, tdsRate: 0, status: 'Active', interestApplicable: 'N' }
  ].map(c => Object.assign({ openingBalance: 0, openingType: 'Dr' }, c));
  const V = [
    { id: 'v1', code: 'V0001', name: 'Tier-1 Transit Networks Ltd', gstTreatment: 'Registered', gstin: '09AACCT4444D1Z6', stateCode: '09', paymentDays: 30, tdsSection: '194C', tdsRate: 2, defaultAccountId: 'acc_bw_cost' },
    { id: 'v2', code: 'V0002', name: 'CityFibre Infra Pvt Ltd', gstTreatment: 'Registered', gstin: '07AADCC5555E1Z3', stateCode: '07', paymentDays: 15, tdsSection: '194C', tdsRate: 2, defaultAccountId: 'acc_lastmile' }
  ].map(v => Object.assign({ openingBalance: 0, openingType: 'Cr' }, v));
  const S = [
    { id: 's1', customerId: 'c1', circuitId: 'ILL-DEL-1001', itemId: 'itm_ill', serviceType: 'ILL', bandwidthMbps: 100, rate: 28000, billingCycle: 'Monthly', billingMode: 'Advance', billingAnchor: 'Calendar', pricingModel: 'Fixed', startDate: U.addDays(start, 9), status: 'Active', poNumber: 'PO/NW/2291', poExpiry: U.addDays(today, 20) },
    { id: 's2', customerId: 'c2', circuitId: 'NLD-GGN-MUM-07', itemId: 'itm_p2p', serviceType: 'P2P / NLD', bandwidthMbps: 50, aEnd: 'Cyber City, Gurugram', bEnd: 'BKC, Mumbai', rate: 42000, billingCycle: 'Quarterly', billingMode: 'Advance', billingAnchor: 'Calendar', pricingModel: 'Fixed', startDate: start, status: 'Active' },
    { id: 's3', customerId: 'c2', circuitId: 'ILL-GGN-2040', itemId: 'itm_ill', serviceType: 'ILL', bandwidthMbps: 200, rate: 45000, billingCycle: 'Monthly', billingMode: 'Advance', billingAnchor: 'Calendar', pricingModel: 'Fixed', startDate: start, status: 'Active' },
    { id: 's4', customerId: 'c3', circuitId: 'BW-MUM-0300', itemId: 'itm_bw', serviceType: 'Bandwidth / IP Transit', bandwidthMbps: 500, commitMbps: 300, overageRate: 120, rate: 36000, billingCycle: 'Monthly', billingMode: 'Arrears', billingAnchor: 'Calendar', pricingModel: 'Burstable (95th %ile)', startDate: start, status: 'Active' },
    { id: 's5', customerId: 'c4', circuitId: 'BB-DEL-0077', itemId: 'itm_ill', serviceType: 'ILL', bandwidthMbps: 50, rate: 9000, billingCycle: 'Monthly', billingMode: 'Advance', billingAnchor: 'Calendar', pricingModel: 'Fixed', startDate: start, status: 'Active' }
  ];
  const ops = [...C.map(c => Store.up('Customers', c)), ...V.map(v => Store.up('Vendors', v)), ...S.map(s => Store.up('Subscriptions', s)),
    Store.up('Accounts', { id: 'acc_capital', code: '3000', name: 'Capital Account', type: 'Equity', group: 'Capital Account', openingBalance: 1500000, openingType: 'Cr', isSystem: 'Y', active: 'Y' }),
    Store.up('Accounts', { id: 'acc_bank', code: '1010', name: 'HDFC Bank — Current A/c', type: 'Asset', group: 'Bank Accounts', openingBalance: 1200000, openingType: 'Dr', isSystem: 'Y', active: 'Y' }),
    Store.up('Accounts', { id: 'acc_fa_net', code: '1500', name: 'Network Equipment', type: 'Asset', group: 'Fixed Assets', openingBalance: 300000, openingType: 'Dr', isSystem: 'Y', active: 'Y' })];
  await Store.commit(ops);
  for (let m = 0; m < 8; m++) {
    const ms = U.addMonths(start, m); if (ms > today) break;
    const pm = U.addDays(ms, -1);
    const usage = [];
    if (pm >= start) usage.push(Store.up('Usage', { id: 'u' + m, subscriptionId: 's4', periodFrom: U.som(pm), periodTo: pm, p95Mbps: 300 + ((m * 37) % 90), dataGb: 0 }));
    if (usage.length) await Store.commit(usage);
    const due = Engine.dueSubscriptions(ms).filter(b => b.lines.length);
    if (due.length) { const { ops: bo } = buildBillingOps(due, { invDate: ms, group: true, post: true }); await Store.commit(bo); }
    const mops = [];
    const bdate = U.addDays(ms, 4);
    if (bdate <= today) {
      [['v1', 'TTN/' + ms.slice(0, 7), 'acc_bw_cost', 'IP transit 1 Gbps — ' + U.mlabel(ms), 1, 38000], ['v2', 'CF-' + (1200 + m), 'acc_lastmile', 'Last-mile fibre rental — ' + U.mlabel(ms), 5, 6000]].forEach(([vid, no, acc, desc, qty, rate]) => {
        const v = V.find(x => x.id === vid); const id = U.uid(); const lines = [{ id: U.uid(), accountId: acc, description: desc, hsnSac: '998421', qty, rate, gstRate: 18, itcEligible: 'Y' }];
        const b = { id, vendorBillNo: no, date: bdate, dueDate: U.addDays(bdate, v.paymentDays), vendorId: vid, placeOfSupply: v.stateCode, reverseCharge: 'N', gstr2bMatched: m < 6 ? 'Y' : 'N', status: 'Posted' };
        Engine.calcDoc(b, lines, { purchase: true });
        mops.push(Store.up('Bills', b), ...lines.map(l => Store.up('BillLines', Object.assign(l, { billId: id }))));
      });
      mops.push(Store.up('Expenses', { id: U.uid(), date: U.addDays(ms, 1), accountId: 'acc_rent', paidFromId: 'acc_bank', payee: 'Okhla Estates', description: 'Office & POP rent ' + U.mlabel(ms), taxable: 30000, gstRate: 18, placeOfSupply: '07', cgst: 2700, sgst: 2700, igst: 0, total: 35400, itcEligible: 'Y', gstin: '07AAFFO6666F1Z9', vendorInvoiceNo: 'OE/' + m, status: 'Posted' }));
      mops.push(Store.up('Expenses', { id: U.uid(), date: U.eom(ms) < today ? U.eom(ms) : today, accountId: 'acc_salary', paidFromId: 'acc_bank', payee: 'Staff salaries', description: 'Salaries ' + U.mlabel(ms), taxable: 45000, gstRate: 0, cgst: 0, sgst: 0, igst: 0, total: 45000, itcEligible: 'N', status: 'Posted' }));
    }
    if (mops.length) await Store.commit(mops);
  }
  // Receipts: most customers pay a few days after due; Meridian pays late; school pays some
  const rops = [];
  Store.get('Invoices').filter(i => i.status === 'Posted').forEach(i => {
    const slow = i.customerId === 'c3'; const lag = slow ? 55 : i.customerId === 'c4' ? 20 : 4;
    const pd = U.addDays(i.dueDate, lag); if (pd > U.addDays(today, -3)) return;
    const cu = C.find(c => c.id === i.customerId); const tds = U.r2(i.taxable * U.n(cu.tdsRate) / 100);
    const id = U.uid();
    rops.push(Store.up('Receipts', { id, date: pd, customerId: i.customerId, mode: 'NEFT', accountId: 'acc_bank', amount: U.r2(i.total - tds), tdsAmount: tds, tdsSection: tds ? '194J' : '', reference: 'UTR' + Math.floor(1e9 + Math.random() * 9e9), status: 'Posted' }));
    rops.push(Store.up('Allocations', { id: U.uid(), sourceType: 'Receipt', sourceId: id, targetType: 'Invoice', targetId: i.id, amount: i.total, date: pd }));
  });
  Store.get('Bills').filter(b => b.status === 'Posted' && b.dueDate < U.addDays(today, -2)).forEach(b => {
    const v = V.find(x => x.id === b.vendorId); const tds = U.r2(b.taxable * v.tdsRate / 100); const id = U.uid();
    rops.push(Store.up('Payments', { id, date: b.dueDate, vendorId: b.vendorId, mode: 'NEFT', accountId: 'acc_bank', amount: U.r2(b.total - tds), tdsAmount: tds, tdsSection: v.tdsSection, reference: 'NEFT' + Math.floor(1e8 + Math.random() * 9e8), status: 'Posted' }));
    rops.push(Store.up('Allocations', { id: U.uid(), sourceType: 'Payment', sourceId: id, targetType: 'Bill', targetId: b.id, amount: b.total, date: b.dueDate }));
  });
  rops.push(Store.up('FollowUps', { id: U.uid(), customerId: 'c3', date: U.addDays(today, -6), type: 'Call', note: 'Spoke to accounts; payment stuck in approval. Promised to clear two invoices.', promiseDate: U.addDays(today, -1), promiseAmount: 80000, status: 'Promise' }));
  for (let i = 0; i < rops.length; i += 150) await Store.commit(rops.slice(i, i + 150));
}

document.addEventListener('DOMContentLoaded', () => App.init());
