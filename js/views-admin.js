/* Jetsup Books — Dashboard, items, settings, users, audit log */
'use strict';

/* -------------------------------- Dashboard -------------------------------- */
Views.dashboard = () => {
  const st = Store.settings; const today = U.today(); const fy = U.fy();
  const el = App.page({ title: `Welcome, ${U.esc((Store.me && Store.me.name) || '')}`, sub: `${st.companyName} · ${fy.label} · ${U.fdate(today)}`,
    actions: Store.can('write') ? `${UI.dropdown('<button class="btn btn-primary">+ Create ▾</button>', [['inv', 'Invoice'], ['rcpt', 'Payment received'], ['bill', 'Purchase bill'], ['exp', 'Expense'], ['jv', 'Journal voucher'], '-', ['cust', 'Customer'], ['bk', 'Booking / tour']])}` : '' });
  const ar = Engine.arAging(today);
  const recv = U.sum(ar, 'balance'), overdue = U.sum(ar, 'overdue');
  const ap = Engine.apAging(today); const pay = U.sum(ap, 'balance');
  const cash = U.sum(Engine.cashBankAccounts(), a => Engine.accBal(a.id, today));
  const mtd = Engine.pnl(U.som(today), today); const ytd = Engine.pnl(fy.start, today);
  const g3 = Engine.gstr3b(U.som(today), today);
  const gstDue = g3.cash.i + g3.cash.c + g3.cash.s;
  const instDue = Engine.instalmentsDue(today);
  const bks = Store.get('Bookings');
  const upcoming = bks.filter(b => b.status === 'Confirmed' && b.startDate >= today && b.startDate <= U.addDays(today, 30));
  const toComplete = bks.filter(b => b.status === 'Confirmed' && b.endDate && b.endDate < today);
  const uninvoiced = bks.filter(b => b.status === 'Confirmed' && b.startDate && b.startDate <= U.addDays(today, 7) && !Store.get('Invoices').some(i => i.bookingId === b.id && i.status === 'Posted'));
  const drafts = Store.get('Invoices').filter(i => i.status === 'Draft').length;
  const overLimit = Store.get('Customers').filter(c => U.n(c.creditLimit) && Engine.custBal(c.id) > U.n(c.creditLimit));
  const broken = Store.get('FollowUps').filter(f => f.status === 'Promise' && f.promiseDate && f.promiseDate < today);
  const intr = U.sum(Store.get('Invoices').filter(i => i.status === 'Posted').map(i => Engine.interestFor(i, today)).filter(Boolean), 'interest');
  const alerts = [];
  if (!st.gstin || !st.stateCode) alerts.push(['warn', 'Complete your company profile (GSTIN, state, address, bank details) so invoices are GST-compliant.', '#/settings', 'Open settings']);
  if (instDue.length) alerts.push(['err', `${U.money(U.sum(instDue, 'pending'))} of scheduled advances / instalments is due and not received (${instDue.length} booking(s)).`, '#/bookings', 'View bookings']);
  if (uninvoiced.length) alerts.push(['warn', `${uninvoiced.length} confirmed booking(s) travelling within 7 days have no tax invoice yet.`, '#/bookings', 'Review']);
  if (toComplete.length) alerts.push(['info', `${toComplete.length} booking(s) have returned from travel. Check supplier bills and mark them Completed.`, '#/bookings', 'Review']);
  if (drafts) alerts.push(['info', `${drafts} draft invoice(s) waiting to be posted.`, '#/invoices', 'Review']);
  if (overLimit.length) alerts.push(['err', `${overLimit.length} customer(s) are above their credit limit.`, '#/credit', 'Credit control']);
  if (broken.length) alerts.push(['err', `${broken.length} payment promise(s) were broken.`, '#/credit', 'Follow up']);
  if (intr > 0) alerts.push(['warn', `${U.money(intr)} interest has accrued on overdue invoices and is not yet charged.`, '#/interest', 'Charge interest']);

  el.querySelector('#dt').outerHTML = `${alerts.map(([t, m, h, b]) => `<div class="alert ${t}"><span>${m}</span><a class="btn btn-sm" href="${h}">${b}</a></div>`).join('')}
    <div class="grid g4" style="margin-bottom:16px">
      <a class="card kpi navy" href="#/report/ar-aging" style="color:inherit;text-decoration:none"><div class="lbl">Total receivables</div><div class="val">${U.money(recv)}</div><div class="foot"><span class="neg">${U.money(overdue)} overdue</span></div></a>
      <a class="card kpi red" href="#/report/ap-aging" style="color:inherit;text-decoration:none"><div class="lbl">Total payables</div><div class="val">${U.money(pay)}</div><div class="foot">${U.money(U.sum(ap, 'overdue'))} overdue</div></a>
      <a class="card kpi green" href="#/banking" style="color:inherit;text-decoration:none"><div class="lbl">Cash & bank</div><div class="val">${U.money(cash)}</div><div class="foot">across ${Engine.cashBankAccounts().length} accounts</div></a>
      <a class="card kpi accent" href="#/bookings" style="color:inherit;text-decoration:none"><div class="lbl">Departures in next 30 days</div><div class="val">${upcoming.length}</div><div class="foot">${U.sum(upcoming, b => U.n(b.pax))} travellers · ${bks.filter(b => b.status === 'Confirmed').length} confirmed bookings</div></a>
      <div class="card kpi navy"><div class="lbl">Sales this month (taxable)</div><div class="val">${U.money(mtd.sales)}</div><div class="foot">Net profit MTD ${U.short(mtd.net)}</div></div>
      <div class="card kpi navy"><div class="lbl">Revenue ${fy.label}</div><div class="val">${U.money(ytd.sales + ytd.indInc)}</div><div class="foot">Net profit ${U.short(ytd.net)}</div></div>
      <a class="card kpi accent" href="#/gstr3b" style="color:inherit;text-decoration:none"><div class="lbl">GST payable this month (est.)</div><div class="val">${U.money(gstDue)}</div><div class="foot">after ITC set-off</div></a>
      <div class="card kpi red"><div class="lbl">Interest accrued (uncharged)</div><div class="val">${U.money(intr)}</div><div class="foot">@ ${st.interestRate}% p.a. on overdue</div></div></div>
    <div class="grid" style="grid-template-columns:minmax(0,2fr) minmax(0,1fr);margin-bottom:16px" id="chg">
      <div class="card"><div class="card-h"><h3>Income vs expense — last 12 months</h3></div><div class="card-b"><div class="chart-box"><canvas id="c1"></canvas></div></div></div>
      <div class="card"><div class="card-h"><h3>Receivables aging</h3></div><div class="card-b"><div class="chart-box"><canvas id="c2"></canvas></div></div></div></div>
    <div class="grid g2">
      <div class="card"><div class="card-h"><h3>Top overdue customers</h3><div class="actions"><a class="btn btn-sm" href="#/credit">Credit control</a></div></div><div id="t1"></div></div>
      <div class="card"><div class="card-h"><h3>Recent invoices</h3><div class="actions"><a class="btn btn-sm" href="#/invoices">All invoices</a></div></div><div id="t2"></div></div>
      <div class="card"><div class="card-h"><h3>Bills due in next 15 days</h3></div><div id="t3"></div></div>
      <div class="card"><div class="card-h"><h3>Sales by service — ${fy.label}</h3></div><div class="card-b"><div class="chart-box" style="height:220px"><canvas id="c3"></canvas></div></div></div></div>`;
  if (window.innerWidth < 1000) el.querySelector('#chg').style.gridTemplateColumns = 'minmax(0,1fr)';
  const topOd = ar.filter(r => r.overdue > 0).sort((a, b) => b.overdue - a.overdue).slice(0, 6);
  el.querySelector('#t1').innerHTML = topOd.length ? simpleTable([{ l: 'Customer', raw: 1, f: r => `<a href="#/customer/${r.id}">${U.esc(r.name)}</a>` }, { l: '90+ days', r: 1, f: r => U.num(r['91-180'] + r['180+']) }, { l: 'Overdue', r: 1, m: 1, k: 'overdue' }, { l: 'Balance', r: 1, m: 1, k: 'balance' }], topOd) : UI.empty('No overdue receivables', '🎉');
  const recent = Store.get('Invoices').slice().sort((a, b) => (b.date + b.createdAt).localeCompare(a.date + a.createdAt)).slice(0, 6);
  el.querySelector('#t2').innerHTML = recent.length ? simpleTable([{ l: 'Invoice', raw: 1, f: r => `<a href="#/invoice/${r.id}">${U.esc(r.number || 'Draft')}</a>` }, { l: 'Customer', f: r => Engine.custName(r.customerId) }, { l: 'Date', f: r => U.fdate(r.date) }, { l: 'Amount', r: 1, m: 1, k: 'total' }, { l: 'Status', raw: 1, f: r => UI.badge(Engine.invStatus(r)) }], recent) : UI.empty('No invoices yet');
  const bills = Store.get('Bills').filter(b => b.status === 'Posted' && Engine.billBalance(b) > 0 && b.dueDate <= U.addDays(today, 15)).sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 6);
  el.querySelector('#t3').innerHTML = bills.length ? simpleTable([{ l: 'Vendor', f: b => Engine.vendName(b.vendorId) }, { l: 'Bill', raw: 1, f: b => `<a href="#/bill/${b.id}">${U.esc(b.vendorBillNo)}</a>` }, { l: 'Due', raw: 1, f: b => b.dueDate < today ? `<span class="neg">${U.fdate(b.dueDate)}</span>` : U.fdate(b.dueDate) }, { l: 'Balance', r: 1, f: b => U.num(Engine.billBalance(b)) }], bills) : UI.empty('Nothing due', '✅');
  if (window.Chart) {
    const s = Engine.monthlySeries(12);
    new Chart(el.querySelector('#c1'), { data: { labels: s.map(x => x.label), datasets: [
      { type: 'bar', label: 'Income', data: s.map(x => x.income), backgroundColor: '#0A1650', borderRadius: 4 },
      { type: 'bar', label: 'Expense', data: s.map(x => x.expense), backgroundColor: '#277B97', borderRadius: 4 },
      { type: 'line', label: 'Profit', data: s.map(x => x.profit), borderColor: '#1F8A5B', backgroundColor: '#1F8A5B', tension: .3, pointRadius: 3 }] }, options: chartOpts({}) });
    const B = Engine.BUCKETS; const vals = B.map(b => U.sum(ar, b));
    new Chart(el.querySelector('#c2'), { type: 'doughnut', data: { labels: B.map(b => b === 'Not due' ? b : b + ' days'), datasets: [{ data: vals, backgroundColor: ['#2F6FB3', '#277B97', '#B7791F', '#D9822B', '#C23B3B', '#7A1F1F'], borderWidth: 2 }] },
      options: { responsive: true, maintainAspectRatio: false, cutout: '62%', plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 11 } } }, tooltip: { callbacks: { label: c => `${c.label}: ${U.money(c.parsed)}` } } } } });
    const svc = {}; (ytd.groups['Sales Accounts'] || []).concat(ytd.groups['Direct Income'] || []).sort((a, b) => b.amt - a.amt).forEach(x => { svc[x.name.replace(/^Sales - /, '')] = x.amt; });
    new Chart(el.querySelector('#c3'), { type: 'bar', data: { labels: Object.keys(svc), datasets: [{ label: 'Sales', data: Object.values(svc), backgroundColor: ['#0A1650', '#277B97', '#2F6FB3', '#1F8A5B', '#B7791F', '#7C8399'], borderRadius: 4 }] }, options: Object.assign(chartOpts({ legend: false }), { indexAxis: 'y', scales: { x: { ticks: { callback: v => U.short(v) } }, y: { grid: { display: false } } } }) });
  }
  UI.bindDropdowns(el, { inv: () => App.go('invoice/new'), rcpt: () => App.go('receipt/new'), bill: () => App.go('bill/new'), exp: () => editExpense({}), jv: () => App.go('journal/new'), cust: async () => { const c = await editCustomer({}); if (c) App.go('customer/' + c.id); }, bk: async () => { const b = await editBooking({}); if (b) App.go('booking/' + b.id); } });
};

/* ------------------------------ Items / services ------------------------------ */
const ITEM_FIELDS = () => [
  { k: 'name', l: 'Name', req: true, c: 'c8' }, { k: 'type', l: 'Type', t: 'select', opts: ['Service', 'Goods'], def: 'Service', c: 'c4' },
  { k: 'category', l: 'Category', t: 'select', opts: ['Tour package', 'MICE & events', 'Air tickets', 'Hotels', 'Transport', 'Visa', 'Insurance', 'Other'], c: 'c4' },
  { k: 'sac', l: 'HSN / SAC code', c: 'c4', hint: 'Tour operator 998555 · Air booking 998551 · Hotel booking 998552 · Events 998596' }, { k: 'unit', l: 'Unit', c: 'c4', def: 'Pax' },
  { k: 'rate', l: 'Default rate ₹', t: 'number', c: 'c4' }, { k: 'gstRate', l: 'GST %', t: 'select', opts: [0, 5, 12, 18, 28], def: 18, c: 'c4' },
  { k: 'incomeAccountId', l: 'Income account', t: 'select', opts: () => Opt.income(), c: 'c4' },
  { k: 'pureAgent', l: 'Pure agent reimbursement (no GST)', t: 'yn', def: 'N', c: 'c4', hint: 'Air fares, visa / embassy fees recovered at actual cost' },
  { k: 'description', l: 'Default invoice description', t: 'textarea', c: 'c12' }, { k: 'active', l: 'Active', t: 'yn', def: 'Y', c: 'c4' }
];
Views.items = () => {
  const el = App.page({ title: 'Items & services', sub: 'Services and products used on invoices', actions: Store.can('write') ? '<button class="btn btn-primary" id="new">+ New item</button>' : '' });
  const edit = async (r = {}) => { if (await editRecord({ table: 'Items', title: r.id ? 'Edit item' : 'New item', fields: ITEM_FIELDS(), rec: r })) App.refresh(); };
  new DataTable(el.querySelector('#dt'), {
    rows: Store.get('Items'), exportName: 'items', sortKey: 'name',
    columns: [{ key: 'name', label: 'Name', render: r => `<b>${U.esc(r.name)}</b>${r.active === 'N' ? ' <span class="badge grey">inactive</span>' : ''}` }, { key: 'category', label: 'Category' }, { key: 'type', label: 'Type' },
      { key: 'sac', label: 'HSN/SAC' }, { key: 'unit', label: 'Unit' }, { key: 'rate', label: 'Rate', align: 'r', fmt: 'money' }, { key: 'gstRate', label: 'GST %', align: 'r', render: r => r.pureAgent === 'Y' ? '<span class="small muted">Pure agent</span>' : U.esc(r.gstRate) }, { key: 'acc', label: 'Income account', value: r => Engine.accName(r.incomeAccountId) }],
    onRow: Store.can('write') ? edit : null
  });
  const n = el.querySelector('#new'); if (n) n.onclick = () => edit({});
};

/* --------------------------------- Settings --------------------------------- */
Views.settings = () => {
  const st = Store.settings; const admin = Store.can('admin'); const fy = U.fy();
  const el = App.page({ title: 'Settings', sub: admin ? 'Company profile, numbering, credit & interest policy' : 'Only admins can change settings', actions: admin ? '<button class="btn btn-primary" id="save">Save settings</button>' : '' });
  const seqNext = k => (U.n(Store.rawSettings[`seq.${k}.${fy.short}`]) || 0) + 1;
  const sections = {
    'Company': [
      { k: 'companyName', l: 'Company / brand name', req: true, c: 'c6' }, { k: 'legalName', l: 'Legal name (on invoices)', c: 'c6' },
      { k: 'tagline', l: 'Tagline', c: 'c12' },
      { k: 'gstin', l: 'GSTIN', c: 'c4', upper: true, max: 15 }, { k: 'pan', l: 'PAN', c: 'c4', upper: true }, { k: 'cin', l: 'CIN / LLPIN', c: 'c4' },
      { k: 'address', l: 'Registered address', t: 'textarea', c: 'c12' }, { k: 'city', l: 'City', c: 'c4' },
      { k: 'stateCode', l: 'State (determines CGST+SGST vs IGST)', t: 'select', opts: STATES, blank: 'Select state', req: true, c: 'c4' }, { k: 'pincode', l: 'PIN', c: 'c4' },
      { k: 'email', l: 'Accounts email (reply-to)', c: 'c4' }, { k: 'phone', l: 'Phone', c: 'c4' }, { k: 'website', l: 'Website', c: 'c4' },
      { k: 'logoUrl', l: 'Logo URL', c: 'c8', hint: 'Default assets/logo.jpg in the GitHub repo' }, { k: 'signatory', l: 'Signatory label', c: 'c4' }],
    'Bank & UPI': [
      { k: 'bankAccountName', l: 'Account name', c: 'c6' }, { k: 'bankName', l: 'Bank name', c: 'c6' },
      { k: 'bankAccountNo', l: 'Account number', c: 'c4' }, { k: 'bankIfsc', l: 'IFSC', c: 'c4', upper: true }, { k: 'bankBranch', l: 'Branch', c: 'c4' },
      { k: 'upiId', l: 'UPI ID (adds a payment QR on invoices)', c: 'c6', ph: 'yourname@bank' }],
    'Invoicing & numbering': [
      { t: 'sec', l: `Document prefixes — numbers look like PREFIX + FY + / + serial, e.g. ${st['prefix.INV']}${fy.short}/0001 (max 16 characters for GST)` },
      ...[['BK', 'Bookings'], ['INV', 'Invoices'], ['CN', 'Credit notes'], ['RV', 'Receipts'], ['PB', 'Purchase bills'], ['PV', 'Vendor payments'], ['EX', 'Expenses'], ['JV', 'Journals']].flatMap(([k, l]) => [
        { k: 'prefix.' + k, l: `${l} prefix`, c: 'c3' }, { k: 'next.' + k, l: `Next ${l.toLowerCase()} no. (${fy.label})`, t: 'number', c: 'c3', def: seqNext(k) }]),
      { t: 'sec', l: 'Defaults' },
      { k: 'roundOff', l: 'Round invoice totals to rupee', t: 'yn', c: 'c4' }, { k: 'defaultCreditDays', l: 'Default credit days', t: 'number', c: 'c4' }, { k: 'defaultTdsRate', l: 'Default customer TDS %', t: 'number', c: 'c4' },
      { k: 'invoiceTerms', l: 'Default terms & conditions', t: 'textarea', c: 'c12' }, { k: 'invoiceFooter', l: 'Invoice footer', c: 'c12' }],
    'Travel GST & TCS': [
      { k: 'defaultGstScheme', l: 'Default GST scheme for new bookings & invoices', t: 'select', opts: GST_SCHEMES, c: 'c6', hint: 'Can be changed on every invoice' },
      { k: 'tcsRate', l: 'TCS % on overseas tour packages', t: 'number', c: 'c6', hint: '2% flat from 1 April 2026 (Sec 394, Income-tax Act 2025). Suggested on invoices for overseas bookings.' },
      { k: 'tourGstNote', l: 'Declaration printed on 5% tour operator invoices', t: 'textarea', c: 'c12' },
      { k: 'pureAgentNote', l: 'Note printed when an invoice has pure-agent reimbursements', t: 'textarea', c: 'c12' },
      { k: 'tcsNote', l: 'Note printed when TCS is collected', t: 'textarea', c: 'c12' }],
    'Credit & interest': [
      { k: 'interestRate', l: 'Interest on overdue (% per annum)', t: 'number', c: 'c4' }, { k: 'interestGraceDays', l: 'Grace days after due date', t: 'number', c: 'c4' },
      { k: 'interestMinAmount', l: 'Minimum interest to bill ₹', t: 'number', c: 'c4' },
      { k: 'interestGstRate', l: 'GST % on interest', t: 'select', opts: [0, 5, 12, 18, 28], c: 'c4', hint: 'Interest on delayed payment is part of the value of supply (Sec 15(2)(d))' }, { k: 'interestSac', l: 'SAC for interest lines', c: 'c4' }],
    'Email templates': [
      { k: 'reminderSubject', l: 'Reminder subject', c: 'c12' }, { k: 'reminderBody', l: 'Reminder body — placeholders {customer} {amount} {date} {table} {company}', t: 'textarea', c: 'c12' }],
    'Period lock & data': [
      { k: 'lockDate', l: 'Lock books up to (inclusive)', t: 'date', c: 'c4', hint: 'Accountants cannot add/edit entries dated on or before this date (e.g. after GST filing). Admins can.' }]
  };
  const names = Object.keys(sections);
  el.querySelector('#dt').outerHTML = `<div class="tabs" id="tabs">${names.map((n, i) => `<button data-t="${i}" class="${i ? '' : 'active'}">${n}</button>`).join('')}</div>
    ${names.map((n, i) => `<div class="card" data-sec="${i}" style="${i ? 'display:none' : ''}"><div class="card-b">${UI.formHtml(sections[n], Object.assign({}, st, Store.rawSettings))}${n === 'Period lock & data' ? `
      <div class="inline" style="margin-top:18px"><button class="btn" id="backup">⬇ Download full backup (JSON)</button>${API.isDemo() ? '<button class="btn btn-danger" id="resetDemo">Reset demo data</button>' : ''}</div>
      <p class="small muted">Your live data is in Google Sheets${API.isDemo() ? ' (demo mode: stored only in this browser)' : ''}. The JSON backup contains every sheet and can be kept offline.</p>` : ''}</div></div>`).join('')}`;
  UI.$$('#tabs button', el).forEach(b => b.onclick = () => { UI.$$('#tabs button', el).forEach(x => x.classList.remove('active')); b.classList.add('active'); UI.$$('[data-sec]', el).forEach(s => s.style.display = s.dataset.sec === b.dataset.t ? '' : 'none'); });
  if (!admin) UI.$$('input,select,textarea', el).forEach(x => x.disabled = true);
  gstinAutofill(el);
  el.querySelector('#backup').onclick = () => U.download(`jetsup-books-backup-${U.today()}.json`, JSON.stringify({ exportedAt: new Date().toISOString(), settings: Store.rawSettings, tables: Store.t }, null, 1), 'application/json');
  const rd = el.querySelector('#resetDemo'); if (rd) rd.onclick = async () => { if (await UI.confirm('Erase all demo data from this browser?', { danger: true, ok: 'Erase' })) { Demo.reset(); location.reload(); } };
  const sv = el.querySelector('#save');
  if (sv) sv.onclick = async () => {
    const all = Object.values(sections).flat();
    const out = {};
    for (const f of all) {
      if (f.t === 'sec') continue;
      const inp = el.querySelector(`[name="${f.k}"]`); if (!inp) continue;
      let v = inp.value.trim(); if (f.upper) v = v.toUpperCase();
      if (f.k.startsWith('next.')) { const k = f.k.slice(5); const n = Math.max(1, Math.floor(U.n(v))); if (n !== seqNext(k)) out[`seq.${k}.${fy.short}`] = String(n - 1); continue; }
      out[f.k] = v;
    }
    if (!out.companyName || !out.stateCode) return UI.toast('Company name and state are required', 'err');
    if (out.gstin && !U.validGSTIN(out.gstin)) return UI.toast('GSTIN format is invalid', 'err');
    if (out.gstin && out.gstin.slice(0, 2) !== out.stateCode) return UI.toast('GSTIN state code does not match the selected state', 'err');
    const longest = ['INV', 'CN'].map(k => (out['prefix.' + k] || '') + fy.short + '/0001').find(x => x.length > 16);
    if (longest) return UI.toast(`"${longest}" is longer than 16 characters (GST limit). Shorten the prefix.`, 'err');
    await UI.run(() => Store.saveSettings(out), 'Settings saved');
    Docs.logoData = null; App.renderShell(); App.refresh();
  };
};

/* ---------------------------------- Users ---------------------------------- */
Views.users = () => {
  if (!Store.can('admin')) return App.page({ title: 'Users', sub: 'Only admins can manage users' });
  const el = App.page({ title: 'Users & roles', sub: 'Admin: everything · Accountant: all entries, no settings/users · Viewer: read-only', actions: '<button class="btn btn-primary" id="new">+ Add user</button>' });
  const edit = (u = {}) => {
    const fields = [{ k: 'name', l: 'Full name', req: true, c: 'c6' }, { k: 'username', l: 'Username', req: true, c: 'c6' }, { k: 'email', l: 'Email', c: 'c6' },
      { k: 'role', l: 'Role', t: 'select', opts: Object.entries(ROLES), def: 'accountant', c: 'c3' }, { k: 'active', l: 'Active', t: 'yn', def: 'Y', c: 'c3' },
      { k: 'password', l: u.id ? 'Reset password (leave blank to keep)' : 'Password (min 8 chars)', t: 'password', req: !u.id, c: 'c12', hint: 'The user will be asked to change it at first login.' }];
    UI.modal({ title: u.id ? 'Edit user' : 'Add user', body: UI.formHtml(fields, u), buttons: [{ label: 'Cancel' }, { label: 'Save', cls: 'btn-primary', onClick: async m => {
      const v = UI.formRead(m, fields); if (!v) return false;
      const pw = v.password; delete v.password;
      await UI.run(() => API.call('saveUser', { user: Object.assign({ id: u.id }, v), password: pw }), 'User saved');
      await Store.load(); App.refresh();
    } }] });
  };
  new DataTable(el.querySelector('#dt'), {
    rows: Store.users, search: false,
    columns: [{ key: 'name', label: 'Name', render: r => `<div class="inline"><span class="avatar">${U.initials(r.name)}</span><b>${U.esc(r.name)}</b></div>` }, { key: 'username', label: 'Username' }, { key: 'email', label: 'Email' },
      { key: 'role', label: 'Role', render: r => `<span class="badge ${r.role === 'admin' ? 'gold' : r.role === 'accountant' ? 'blue' : 'grey'}">${ROLES[r.role] || r.role}</span>` },
      { key: 'active', label: 'Status', render: r => UI.badge(r.active === 'N' ? 'Inactive' : 'Active') }, { key: 'lastLogin', label: 'Last login', render: r => U.esc(String(r.lastLogin || '—').replace('T', ' ')) },
      { key: 'x', label: '', nosort: true, render: r => r.id !== Store.me.id ? `<button class="btn btn-sm btn-danger" data-del="${r.id}">Delete</button>` : '<span class="small muted">you</span>' }],
    onRow: r => edit(r),
    afterRender: e => UI.$$('[data-del]', e).forEach(b => b.onclick = async () => { if (await UI.confirm('Delete this user?', { danger: true, ok: 'Delete' })) { await UI.run(() => API.call('deleteUser', { id: b.dataset.del }), 'Deleted'); await Store.load(); App.refresh(); } })
  });
  el.querySelector('#new').onclick = () => edit({});
};

/* -------------------------------- Audit log -------------------------------- */
Views.audit = async () => {
  const el = App.page({ title: 'Audit log', sub: 'Who created, changed or deleted what' });
  if (!Store.can('admin')) { el.querySelector('#dt').innerHTML = UI.empty('Only admins can view the audit log', '🔒'); return; }
  el.querySelector('#dt').innerHTML = '<div class="empty">Loading…</div>';
  const rows = await UI.run(() => API.call('audit'));
  new DataTable(el.querySelector('#dt'), {
    rows: rows.slice().reverse(), exportName: 'audit-log', pageSize: 100,
    filters: [{ key: 'action', label: 'All actions', options: ['create', 'update', 'delete', 'login', 'email', 'saveSettings', 'saveUser'], fn: (r, v) => r.action === v }],
    columns: [{ key: 'timestamp', label: 'When', render: r => U.esc(String(r.timestamp).replace('T', ' ')) }, { key: 'user', label: 'User' }, { key: 'action', label: 'Action', render: r => `<span class="badge ${r.action === 'delete' ? 'red' : r.action === 'create' ? 'green' : 'blue'}">${U.esc(r.action)}</span>` }, { key: 'table', label: 'Sheet' }, { key: 'details', label: 'Details' }]
  });
};
