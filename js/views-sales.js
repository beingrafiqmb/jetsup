/* Jetsup Books — Sales: customers, invoices, receipts, credit notes, follow-ups */
'use strict';

/* ------------------------------ Shared helpers ------------------------------ */
const Opt = {
  customers: () => Store.get('Customers').slice().sort((a, b) => a.name.localeCompare(b.name)).map(c => [c.id, c.name + (c.status === 'On Hold' ? ' (On hold)' : '')]),
  vendors: () => Store.get('Vendors').slice().sort((a, b) => a.name.localeCompare(b.name)).map(c => [c.id, c.name]),
  items: () => Store.get('Items').filter(i => i.active !== 'N').map(i => [i.id, i.name]),
  accounts: (filter = () => true) => Store.get('Accounts').filter(a => a.active !== 'N').filter(filter).sort((a, b) => String(a.code).localeCompare(String(b.code), 'en', { numeric: true })).map(a => [a.id, `${a.code} · ${a.name}`]),
  cashBank: () => Opt.accounts(a => a.group === 'Cash-in-Hand' || a.group === 'Bank Accounts'),
  income: () => Opt.accounts(a => a.type === 'Income'),
  expense: () => Opt.accounts(a => a.type === 'Expense' || a.group === 'Fixed Assets' || a.group === 'Current Assets'),
  bookings: (custId, keepId) => Store.get('Bookings').filter(b => (!custId || b.customerId === custId) && (b.status !== 'Cancelled' || b.id === keepId)).sort((a, b) => String(b.startDate || b.date).localeCompare(String(a.startDate || a.date))).map(b => [b.id, `${b.number || 'Enquiry'} · ${b.title || b.destination || ''}${custId ? '' : ' · ' + Engine.custName(b.customerId)}${b.startDate ? ' · ' + U.fdate(b.startDate) : ''}`])
};

async function editRecord({ table, title, fields, rec = {}, size = 'lg', onOpen, prepare, after }) {
  return new Promise(resolve => {
    UI.modal({
      title, size, body: UI.formHtml(fields, rec), onOpen,
      buttons: [{ label: 'Cancel', onClick: () => resolve(null) }, {
        label: 'Save', cls: 'btn-primary', onClick: async el => {
          const v = UI.formRead(el, fields); if (!v) return false;
          let record = Object.assign({}, rec, v);
          if (prepare) { record = await prepare(record, el); if (!record) return false; }
          const [saved] = await UI.run(() => Store.commit([Store.up(table, record)]), 'Saved');
          if (after) await after(saved);
          resolve(saved);
        }
      }]
    });
  });
}

function csvImportDialog({ table, title, fields, map = r => r, template }) {
  const keys = fields.filter(f => f.t !== 'sec').map(f => f.k);
  UI.modal({
    title, size: 'lg',
    body: `<p class="muted" style="margin-top:0">Upload a CSV file whose first row contains column names. Use the field keys below (download the template to start).</p>
      <div class="small" style="background:var(--bg);padding:10px;border-radius:8px;word-break:break-word"><b>Columns:</b> ${keys.join(', ')}</div>
      <div class="inline" style="margin-top:14px"><input type="file" accept=".csv,text/csv" id="csvFile" style="width:auto"><button class="btn btn-sm" id="tpl">⬇ Template</button></div>
      <div id="csvPrev" style="margin-top:12px"></div>`,
    onOpen(el) {
      let rows = [];
      el.querySelector('#tpl').onclick = () => U.download(`${table}-template.csv`, U.toCSV(keys, template ? [template] : []));
      el.querySelector('#csvFile').onchange = async e => {
        const text = await e.target.files[0].text(); const data = U.parseCSV(text);
        const head = data[0].map(h => h.trim());
        rows = data.slice(1).map(r => { const o = {}; head.forEach((h, i) => { const k = keys.find(x => x.toLowerCase() === h.toLowerCase()) || (fields.find(f => f.l && f.l.toLowerCase() === h.toLowerCase()) || {}).k; if (k) o[k] = (r[i] || '').trim(); }); return o; }).filter(o => Object.values(o).some(Boolean));
        el.querySelector('#csvPrev').innerHTML = `<div class="alert info">${rows.length} rows ready to import.</div>`;
        el._rows = rows;
      };
    },
    buttons: [{ label: 'Cancel' }, {
      label: 'Import', cls: 'btn-primary', onClick: async el => {
        const rows = el._rows || []; if (!rows.length) { UI.toast('Choose a CSV file first', 'err'); return false; }
        const ops = rows.map(r => { const rec = map(Object.assign({ id: U.uid() }, r)); fields.forEach(f => { if (f.t === 'number') rec[f.k] = U.n(rec[f.k]); }); return Store.up(table, rec); });
        for (let i = 0; i < ops.length; i += 200) await UI.run(() => Store.commit(ops.slice(i, i + 200)));
        UI.toast(`${rows.length} records imported`, 'ok'); App.refresh();
      }
    }]
  });
}

/* --------------------------------- Customers --------------------------------- */
const CUSTOMER_FIELDS = () => [
  { t: 'sec', l: 'Basic details' },
  { k: 'name', l: 'Customer / company name', req: true, c: 'c8' }, { k: 'code', l: 'Customer code', c: 'c4', ph: 'Auto' },
  { k: 'contactPerson', l: 'Contact person', c: 'c4' }, { k: 'email', l: 'Billing email', t: 'email', c: 'c4' }, { k: 'phone', l: 'Phone', c: 'c4' },
  { k: 'ccEmail', l: 'CC emails (comma separated)', c: 'c12' },
  { t: 'sec', l: 'GST & TDS' },
  { k: 'customerType', l: 'Customer type', t: 'select', opts: CUSTOMER_TYPES, c: 'c3', def: 'Corporate', hint: 'Individuals buying overseas packages attract TCS' },
  { k: 'gstTreatment', l: 'GST treatment', t: 'select', opts: ['Registered', 'Unregistered', 'SEZ', 'Overseas'], c: 'c3', def: 'Registered' },
  { k: 'gstin', l: 'GSTIN', c: 'c3', upper: true, max: 15, hint: 'State & PAN auto-fill' }, { k: 'pan', l: 'PAN', c: 'c3', upper: true, max: 10, hint: 'Needed for TCS' },
  { k: 'tdsRate', l: 'TDS deducted by customer %', t: 'number', c: 'c3', def: Store.settings.defaultTdsRate, hint: 'Usually 0 for individuals' },
  { t: 'sec', l: 'Billing address' },
  { k: 'billingAddress', l: 'Address', t: 'textarea', c: 'c12' }, { k: 'city', l: 'City', c: 'c4' },
  { k: 'stateCode', l: 'State', t: 'select', opts: STATES, blank: 'Select state', req: true, c: 'c4' }, { k: 'pincode', l: 'PIN code', c: 'c4' },
  { t: 'sec', l: 'Credit control' },
  { k: 'creditDays', l: 'Credit period (days)', t: 'number', c: 'c3', def: Store.settings.defaultCreditDays }, { k: 'creditLimit', l: 'Credit limit ₹ (0 = none)', t: 'number', c: 'c3' },
  { k: 'interestApplicable', l: 'Charge overdue interest', t: 'yn', c: 'c3', def: 'Y' }, { k: 'status', l: 'Status', t: 'select', opts: ['Active', 'On Hold', 'Inactive'], c: 'c3', def: 'Active' },
  { t: 'sec', l: 'Opening balance (as on books start date)' },
  { k: 'openingBalance', l: 'Opening balance ₹', t: 'number', c: 'c4' }, { k: 'openingType', l: 'Type', t: 'select', opts: [['Dr', 'Dr: customer owes us'], ['Cr', 'Cr: advance received']], c: 'c4', def: 'Dr' },
  { k: 'notes', l: 'Internal notes', t: 'textarea', c: 'c12' }
];
function gstinAutofill(el) {
  const g = el.querySelector('[name=gstin]'); if (!g) return;
  g.addEventListener('change', () => {
    const v = g.value.trim().toUpperCase(); g.value = v;
    if (v.length >= 12) { const st = el.querySelector('[name=stateCode]'); if (st && STATE_NAME[v.slice(0, 2)]) st.value = v.slice(0, 2); const p = el.querySelector('[name=pan]'); if (p && !p.value) p.value = v.slice(2, 12); }
    if (v && !U.validGSTIN(v)) UI.toast('GSTIN format looks invalid, please check', 'err');
  });
}
async function editCustomer(rec = {}) {
  return editRecord({
    table: 'Customers', title: rec.id ? 'Edit customer' : 'New customer', fields: CUSTOMER_FIELDS(), rec, onOpen: gstinAutofill,
    prepare: r => {
      if (!r.code) r.code = 'C' + U.pad(Store.get('Customers').length + 1, 4);
      if (Store.get('Customers').some(c => c.code === r.code && c.id !== r.id)) { UI.toast('Customer code already used', 'err'); return null; }
      if (r.gstTreatment === 'Registered' && !r.gstin) { UI.toast('GSTIN is required for registered customers', 'err'); return null; }
      return r;
    }
  });
}
function custSummary(c) {
  const open = Engine.openDocsForCustomer(c.id);
  const today = U.today();
  const overdue = U.sum(open.filter(d => d.dueDate && d.dueDate < today), 'balance');
  const oldest = open.filter(d => d.dueDate && d.dueDate < today).reduce((m, d) => Math.max(m, U.diffDays(d.dueDate, today)), 0);
  const bal = Engine.custBal(c.id);
  const limit = U.n(c.creditLimit);
  const lastRcpt = Store.get('Receipts').filter(r => r.customerId === c.id && r.status !== 'Void').reduce((m, r) => U.maxDate(m, r.date), '');
  return { bal, overdue, oldest, limit, util: limit ? bal / limit : 0, lastRcpt, open };
}

Views.customers = () => {
  const el = App.page({
    title: 'Customers', sub: 'Corporates, individual travellers and travel agents',
    actions: Store.can('write') ? `<button class="btn" id="imp">⬆ Import CSV</button><button class="btn btn-primary" id="new">+ New customer</button>` : ''
  });
  const rows = Store.get('Customers').map(c => Object.assign({}, c, custSummary(c)));
  new DataTable(el.querySelector('#dt'), {
    rows, exportName: 'customers', sortKey: 'name',
    filters: [{ key: 'status', label: 'All statuses', options: ['Active', 'On Hold', 'Inactive'], fn: (r, v) => (r.status || 'Active') === v }, { key: 'customerType', label: 'All types', options: CUSTOMER_TYPES, fn: (r, v) => (r.customerType || 'Corporate') === v }],
    columns: [
      { key: 'name', label: 'Customer', render: r => `<b>${U.esc(r.name)}</b><div class="small muted">${U.esc(r.code || '')} ${r.gstin ? '· ' + U.esc(r.gstin) : ''}</div>` },
      { key: 'customerType', label: 'Type', value: r => r.customerType || 'Corporate' },
      { key: 'stateCode', label: 'State', value: r => STATE_NAME[r.stateCode] || '' },
      { key: 'contactPerson', label: 'Contact', render: r => `${U.esc(r.contactPerson || '')}<div class="small muted">${U.esc(r.email || '')} ${U.esc(r.phone || '')}</div>` },
      { key: 'creditLimit', label: 'Credit limit', align: 'r', fmt: 'money' },
      { key: 'bal', label: 'Balance', align: 'r', fmt: 'money', sum: true },
      { key: 'overdue', label: 'Overdue', align: 'r', sum: true, render: r => r.overdue > 0 ? `<span class="neg">${U.num(r.overdue)}</span>` : '—' },
      { key: 'status', label: 'Status', render: r => UI.badge(r.status || 'Active') }
    ],
    onRow: r => App.go('customer/' + r.id)
  });
  const n = el.querySelector('#new'); if (n) n.onclick = async () => { const c = await editCustomer({}); if (c) App.go('customer/' + c.id); };
  const imp = el.querySelector('#imp'); if (imp) imp.onclick = () => csvImportDialog({ table: 'Customers', title: 'Import customers', fields: CUSTOMER_FIELDS(), template: { name: 'Acme Pvt Ltd', gstTreatment: 'Registered', gstin: '07AAACA1234A1Z5', stateCode: '07', creditDays: 15, status: 'Active' }, map: r => Object.assign({ status: 'Active', customerType: 'Corporate', gstTreatment: r.gstin ? 'Registered' : 'Unregistered', interestApplicable: 'Y', openingType: 'Dr' }, r) });
};

Views.customer = id => {
  const c = Store.find('Customers', id); if (!c) return App.notFound();
  const s = custSummary(c);
  const bks = Store.get('Bookings').filter(x => x.customerId === id);
  const live = bks.filter(b => b.status === 'Confirmed' || b.status === 'Completed');
  const bkMargin = U.sum(live, b => Engine.bookingStats(b).margin);
  const credits = Engine.customerCredits(id);
  const el = App.page({
    title: c.name, sub: `${c.code || ''} ${c.gstin ? '· GSTIN ' + c.gstin : '· Unregistered'} · ${STATE_NAME[c.stateCode] || ''}`, back: 'customers',
    actions: `${UI.badge(c.status || 'Active')}${Store.can('write') ? `<button class="btn" id="edit">Edit</button>
      ${UI.dropdown('<button class="btn">More ▾</button>', [['bk', 'New booking'], ['stmt', 'Statement (print)'], ['stmtmail', 'Email statement'], ['remind', 'Send payment reminder'], ['follow', 'Add follow-up note'], '-', ['hold', c.status === 'On Hold' ? 'Release credit hold' : 'Put on credit hold'], ['credits', 'Apply unused credits'], '-', ['del', 'Delete customer']])}
      <button class="btn" id="rcpt">Record payment</button><button class="btn btn-primary" id="inv">+ New invoice</button>` : ''}`
  });
  el.querySelector('#dt').outerHTML = `<div class="grid g4" style="margin-bottom:16px">
      <div class="card kpi navy"><div class="lbl">Outstanding balance</div><div class="val">${U.money(s.bal)}</div><div class="foot">${credits.length ? 'Unused credits ' + U.money(U.sum(credits, 'unused')) : '&nbsp;'}</div></div>
      <div class="card kpi red"><div class="lbl">Overdue</div><div class="val">${U.money(s.overdue)}</div><div class="foot">${s.oldest ? 'Oldest ' + s.oldest + ' days overdue' : 'Nothing overdue'}</div></div>
      <div class="card kpi accent"><div class="lbl">Credit limit used</div><div class="val">${s.limit ? Math.round(s.util * 100) + '%' : 'No limit'}</div><div class="foot">${s.limit ? 'Limit ' + U.money(s.limit) + ' · ' + (c.creditDays || 0) + ' days' : (c.creditDays || Store.settings.defaultCreditDays) + ' days credit'}</div></div>
      <div class="card kpi green"><div class="lbl">Margin on bookings</div><div class="val">${U.money(bkMargin)}</div><div class="foot">${live.length} confirmed / completed booking(s)</div></div></div>
    <div class="tabs" id="tabs">${['Overview', 'Bookings', 'Invoices', 'Payments', 'Credit notes', 'Ledger', 'Follow-ups'].map((t, i) => `<button data-t="${i}" class="${i ? '' : 'active'}">${t}</button>`).join('')}</div><div id="tab"></div>`;
  const tab = el.querySelector('#tab');
  const tabs = [
    () => {
      tab.innerHTML = `<div class="grid g2"><div class="card"><div class="card-h"><h3>Details</h3></div><div class="card-b kv">
        <div class="k">Contact</div><div>${U.esc(c.contactPerson || '—')}</div><div class="k">Email</div><div>${U.esc(c.email || '—')}${c.ccEmail ? '<br><span class="small muted">cc ' + U.esc(c.ccEmail) + '</span>' : ''}</div>
        <div class="k">Phone</div><div>${U.esc(c.phone || '—')}</div><div class="k">Address</div><div style="white-space:pre-line">${U.esc([c.billingAddress, c.city, STATE_NAME[c.stateCode], c.pincode].filter(Boolean).join('\n'))}</div>
        <div class="k">Customer type</div><div>${U.esc(c.customerType || 'Corporate')}</div><div class="k">GST treatment</div><div>${U.esc(c.gstTreatment || '')}</div><div class="k">PAN</div><div>${U.esc(c.pan || '—')}</div>
        <div class="k">TDS rate</div><div>${U.n(c.tdsRate)}%</div><div class="k">Overdue interest</div><div>${c.interestApplicable === 'N' ? 'Not charged' : Store.settings.interestRate + '% p.a.'}</div>
        <div class="k">Last payment</div><div>${s.lastRcpt ? U.fdate(s.lastRcpt) : '—'}</div><div class="k">Notes</div><div style="white-space:pre-line">${U.esc(c.notes || '—')}</div></div></div>
        <div class="card"><div class="card-h"><h3>Open invoices</h3></div><div class="card-b" style="padding:0">${s.open.length ? simpleTable([{ l: 'Invoice', k: 'number' }, { l: 'Due', f: r => U.fdate(r.dueDate) }, { l: 'Days', r: 1, f: r => r.dueDate && r.dueDate < U.today() ? U.diffDays(r.dueDate, U.today()) : '' }, { l: 'Balance', r: 1, m: 1, k: 'balance' }], s.open) : UI.empty('No open invoices', '✅')}</div></div></div>`;
    },
    () => { tab.innerHTML = '<div class="card" id="t1"></div>'; bookingsTable(tab.querySelector('#t1'), bks, true, id); },
    () => { tab.innerHTML = '<div class="card" id="t1"></div>'; invoicesTable(tab.querySelector('#t1'), Store.get('Invoices').filter(x => x.customerId === id)); },
    () => { tab.innerHTML = '<div class="card" id="t1"></div>'; receiptsTable(tab.querySelector('#t1'), Store.get('Receipts').filter(x => x.customerId === id)); },
    () => { tab.innerHTML = '<div class="card" id="t1"></div>'; cnTable(tab.querySelector('#t1'), Store.get('CreditNotes').filter(x => x.customerId === id)); },
    () => {
      const fy = U.fy();
      tab.innerHTML = `<div class="card"><div class="card-h">${UI.dateRange('lr', fy.start, U.today())}<div class="actions"><button class="btn btn-sm" id="pst">Print statement</button></div></div><div id="lg"></div></div>`;
      const draw = (f, t) => { const L = Engine.partyLedger('C', id, f, t); tab.querySelector('#lg').innerHTML = ledgerTableHtml(L, f); };
      const get = UI.bindRange(tab, 'lr', draw); draw(...get());
      tab.querySelector('#pst').onclick = () => { const [f, t] = get(); Docs.print(() => Docs.statement(id, f, t), 'Statement ' + c.name); };
    },
    () => { tab.innerHTML = '<div class="card" id="t1"></div>'; followUpsTable(tab.querySelector('#t1'), id); }
  ];
  UI.$$('#tabs button', el).forEach(b => b.onclick = () => { UI.$$('#tabs button', el).forEach(x => x.classList.remove('active')); b.classList.add('active'); tabs[+b.dataset.t](); });
  tabs[0]();
  if (!Store.can('write')) return;
  el.querySelector('#edit').onclick = async () => { if (await editCustomer(c)) App.refresh(); };
  el.querySelector('#inv').onclick = () => App.go('invoice/new?customer=' + id);
  el.querySelector('#rcpt').onclick = () => App.go('receipt/new?customer=' + id);
  UI.bindDropdowns(el, {
    stmt: () => { const fy = U.fy(); Docs.print(() => Docs.statement(id, fy.start, U.today()), 'Statement ' + c.name); },
    stmtmail: () => { const fy = U.fy(); Docs.emailDialog({ to: c.email, cc: c.ccEmail, subject: `Statement of account — ${Store.settings.companyName}`, body: `Dear ${c.contactPerson || c.name},\n\nPlease find attached your statement of account for ${U.fdate(fy.start)} to ${U.fdate(U.today())}. Closing balance: ${U.money(Engine.custBal(id))}.\n\nRegards,\nAccounts Team\n${Store.settings.companyName}`, htmlFn: () => Docs.statement(id, fy.start, U.today()), fileName: `Statement-${(c.code || c.name).replace(/\W+/g, '_')}.pdf`, table: 'Customers', recordId: id }); },
    bk: async () => { const b = await editBooking({ customerId: id }); if (b) App.go('booking/' + b.id); },
    remind: () => sendReminder(c),
    follow: () => editFollowUp({ customerId: id }),
    hold: async () => { await UI.run(() => Store.commit([Store.up('Customers', Object.assign({}, c, { status: c.status === 'On Hold' ? 'Active' : 'On Hold' }))]), 'Updated'); App.refresh(); },
    credits: () => applyCreditsDialog(id),
    del: async () => {
      const used = ['Invoices', 'Receipts', 'CreditNotes', 'Bookings'].some(t => Store.get(t).some(x => x.customerId === id));
      if (used) return UI.toast('This customer has transactions. Mark as Inactive instead.', 'err');
      if (await UI.confirm(`Delete customer <b>${U.esc(c.name)}</b>?`, { danger: true, ok: 'Delete' })) { await UI.run(() => Store.commit([Store.del('Customers', id)]), 'Deleted'); App.go('customers'); }
    }
  });
};

function ledgerTableHtml(L, from) {
  return simpleTable([{ l: 'Date', f: r => U.fdate(r.d) }, { l: 'Type', k: 'vt' }, { l: 'Voucher', raw: 1, f: r => voucherLink(r) }, { l: 'Particulars', f: r => r.memo || r.nar }, { l: 'Debit', r: 1, f: r => r.dr ? U.num(r.dr) : '' }, { l: 'Credit', r: 1, f: r => r.cr ? U.num(r.cr) : '' }, { l: 'Balance', r: 1, f: r => U.drcr(r.bal) }],
    [{ __html: `<tr class="grp"><td>${U.fdate(from)}</td><td colspan="5">Opening balance</td><td class="r">${U.drcr(L.opening)}</td></tr>` }, ...L.rows,
    { __html: `<tr class="grp"><td></td><td colspan="3">Closing balance</td><td class="r">${U.num(U.sum(L.rows, 'dr'))}</td><td class="r">${U.num(U.sum(L.rows, 'cr'))}</td><td class="r">${U.drcr(L.closing)}</td></tr>` }]);
}
function voucherLink(p) {
  const map = { Invoice: 'invoice/', Booking: 'booking/', 'Credit Note': 'credit-note/', Receipt: 'receipt/', Bill: 'bill/', Payment: 'payment/', Journal: 'journal/', Contra: 'journal/', Expense: 'expense/' };
  if (!p.vno || !map[p.vt]) return U.esc(p.vno || '');
  return `<a href="#/${map[p.vt]}${p.vid}">${U.esc(p.vno)}</a>`;
}

/* -------------------------------- Line editor -------------------------------- */
function LineEditor(el, { lines, mode = 'sale', onChange, defaultRate }) {
  const blank = () => mode === 'sale' ? { id: U.uid(), itemId: '', description: '', sac: '', qty: 1, unit: '', rate: 0, discountPct: 0, gstRate: defaultRate ? defaultRate() : 18, accountId: '', pureAgent: 'N' }
    : { id: U.uid(), accountId: '', description: '', hsnSac: '', qty: 1, rate: 0, gstRate: 18, itcEligible: 'Y' };
  if (!lines.length) lines.push(blank());
  const itemOpts = Opt.items(), accOpts = mode === 'sale' ? Opt.income() : Opt.expense();
  const row = (l, i) => mode === 'sale' ? `<tr>
      <td style="min-width:170px"><select data-f="itemId"><option value="">— Item —</option>${UI.opts(itemOpts, l.itemId)}</select>
        ${l.pureAgent === 'Y' ? '' : `<select data-f="accountId" class="small" style="margin-top:4px" title="Income account"><option value="">Income a/c: item default</option>${UI.opts(accOpts, l.accountId)}</select>`}
        <label class="check small" style="margin-top:4px" title="Air fare, visa fee etc. recovered at actual cost: no GST, not part of taxable value"><input type="checkbox" data-pa ${l.pureAgent === 'Y' ? 'checked' : ''}> Pure agent reimbursement</label></td>
      <td style="min-width:240px"><textarea data-f="description" rows="2">${U.esc(l.description)}</textarea></td>
      <td style="width:95px"><input data-f="sac" value="${U.esc(l.sac)}"></td>
      <td style="width:80px"><input data-f="qty" type="number" step="any" value="${l.qty}"></td>
      <td style="width:110px"><input data-f="rate" type="number" step="any" value="${l.rate}"></td>
      <td style="width:70px"><input data-f="discountPct" type="number" step="any" value="${l.discountPct || 0}"></td>
      <td style="width:80px">${l.pureAgent === 'Y' ? '<span class="small muted">No GST</span>' : `<select data-f="gstRate">${UI.opts([0, 5, 12, 18, 28].map(x => [x, x + '%']), U.n(l.gstRate))}</select>`}</td>
      <td class="r amt" style="width:110px;padding-top:12px">${U.num(l.pureAgent === 'Y' ? l.amount || 0 : l.taxable || 0)}</td>
      <td style="width:30px"><button class="del" title="Remove">×</button></td></tr>`
    : `<tr><td style="min-width:200px"><select data-f="accountId"><option value="">— Account —</option>${UI.opts(accOpts, l.accountId)}</select></td>
      <td style="min-width:220px"><textarea data-f="description" rows="1">${U.esc(l.description)}</textarea></td>
      <td style="width:95px"><input data-f="hsnSac" value="${U.esc(l.hsnSac || '')}"></td>
      <td style="width:75px"><input data-f="qty" type="number" step="any" value="${l.qty}"></td>
      <td style="width:110px"><input data-f="rate" type="number" step="any" value="${l.rate}"></td>
      <td style="width:80px"><select data-f="gstRate">${UI.opts([0, 5, 12, 18, 28].map(x => [x, x + '%']), U.n(l.gstRate))}</select></td>
      <td style="width:80px"><select data-f="itcEligible">${UI.opts([['Y', 'Yes'], ['N', 'No']], l.itcEligible || 'Y')}</select></td>
      <td class="r amt" style="width:110px;padding-top:12px">${U.num(l.taxable || 0)}</td><td><button class="del" title="Remove">×</button></td></tr>`;
  const head = mode === 'sale' ? '<th>Item</th><th>Description</th><th>HSN/SAC</th><th>Qty</th><th>Rate ₹</th><th>Disc %</th><th>GST</th><th class="r">Taxable / at cost</th><th></th>'
    : '<th>Expense / asset account</th><th>Description</th><th>HSN/SAC</th><th>Qty</th><th>Rate ₹</th><th>GST</th><th>ITC</th><th class="r">Taxable</th><th></th>';
  function render() {
    el.innerHTML = `<div class="tbl-wrap"><table class="lines"><thead><tr>${head}</tr></thead><tbody>${lines.map(row).join('')}</tbody></table></div>
      <button class="btn btn-sm" data-add style="margin-top:8px">+ Add line</button>`;
    UI.$$('tbody tr', el).forEach((tr, i) => {
      UI.$$('[data-f]', tr).forEach(inp => {
        inp.addEventListener('input', () => { lines[i][inp.dataset.f] = inp.value; onChange(); });
        inp.addEventListener('change', () => {
          lines[i][inp.dataset.f] = inp.value;
          if (inp.dataset.f === 'itemId') {
            const it = Store.find('Items', inp.value);
            if (it) Object.assign(lines[i], { description: lines[i].description || it.description || it.name, sac: it.sac, unit: it.unit, rate: U.n(lines[i].rate) || U.n(it.rate), gstRate: it.gstRate === '' ? 18 : U.n(it.gstRate), pureAgent: it.pureAgent === 'Y' ? 'Y' : 'N' });
            if (it && it.pureAgent !== 'Y' && defaultRate && it.category === 'Tour package') lines[i].gstRate = defaultRate();
            render();
          }
          if (inp.dataset.f === 'accountId' && mode === 'purchase' && !lines[i].description) { /* keep */ }
          onChange();
        });
      });
      const pa = tr.querySelector('[data-pa]'); if (pa) pa.onchange = () => { lines[i].pureAgent = pa.checked ? 'Y' : 'N'; if (!pa.checked) lines[i].gstRate = defaultRate ? defaultRate() : 18; render(); onChange(); };
      tr.querySelector('.del').onclick = () => { lines.splice(i, 1); if (!lines.length) lines.push(blank()); render(); onChange(); };
    });
    el.querySelector('[data-add]').onclick = () => { lines.push(blank()); render(); onChange(); };
  }
  render();
  return { render, refresh() { UI.$$('tbody tr', el).forEach((tr, i) => { const c = tr.querySelector('.amt'); if (c && lines[i]) c.textContent = U.num(lines[i].pureAgent === 'Y' ? lines[i].amount || 0 : lines[i].taxable || 0); }); } };
}
function totalsHtml(d, intra, rcm) {
  return `<div class="totals"><div class="row"><span>Sub total</span><span>${U.num(d.subTotal)}</span></div>
    ${U.n(d.discount) ? `<div class="row"><span>Discount</span><span>-${U.num(d.discount)}</span></div>` : ''}
    <div class="row"><span>Taxable value</span><span>${U.num(d.taxable)}</span></div>
    ${intra ? `<div class="row"><span>CGST</span><span>${U.num(d.cgst)}</span></div><div class="row"><span>SGST</span><span>${U.num(d.sgst)}</span></div>` : `<div class="row"><span>IGST</span><span>${U.num(d.igst)}</span></div>`}
    ${rcm ? '<div class="row small muted"><span>GST payable by us (reverse charge)</span><span></span></div>' : ''}
    ${U.n(d.reimbursements) ? `<div class="row"><span>Reimbursements (pure agent)</span><span>${U.num(d.reimbursements)}</span></div>` : ''}
    ${U.n(d.tcsAmount) ? `<div class="row"><span>TCS @ ${U.n(d.tcsRate)}%</span><span>${U.num(d.tcsAmount)}</span></div>` : ''}
    ${U.n(d.roundOff) ? `<div class="row"><span>Round off</span><span>${U.num(d.roundOff)}</span></div>` : ''}
    <div class="row grand"><span>Total</span><span>${U.money(d.total)}</span></div></div>`;
}

/* --------------------------------- Invoices --------------------------------- */
function invoicesTable(container, rows, opts = {}) {
  const today = U.today();
  const data = rows.map(i => Object.assign({}, i, { _status: Engine.invStatus(i, today), _bal: i.status === 'Posted' ? Engine.invBalance(i) : 0 }));
  return new DataTable(container, Object.assign({
    rows: data, exportName: 'invoices', sortKey: 'date', sortDir: -1,
    filters: [{ key: '_status', label: 'All statuses', options: ['Draft', 'Unpaid', 'Partially Paid', 'Overdue', 'Paid', 'Void'], fn: (r, v) => r._status === v },
      { key: 'gstScheme', label: 'All GST schemes', options: GST_SCHEMES.map(x => x[1]), fn: (r, v) => (GST_SCHEMES.find(x => x[0] === r.gstScheme) || [])[1] === v }, { key: 'kind', label: 'All types', options: ['Regular', 'Interest'], fn: (r, v) => (r.kind || 'Regular') === v }],
    columns: [
      { key: 'date', label: 'Date', fmt: 'date' },
      { key: 'number', label: 'Invoice #', render: r => `<b>${U.esc(r.number || 'DRAFT')}</b>${r.kind === 'Interest' ? ' <span class="badge gold">Interest</span>' : ''}` },
      { key: 'customer', label: 'Customer', value: r => Engine.custName(r.customerId), render: r => `${U.esc(Engine.custName(r.customerId))}${r.destination ? `<div class="small muted">${U.esc(r.destination)}</div>` : ''}` },
      { key: 'dueDate', label: 'Due date', fmt: 'date' },
      { key: 'total', label: 'Amount', align: 'r', fmt: 'money', sum: true },
      { key: '_bal', label: 'Balance due', align: 'r', fmt: 'money', sum: true },
      { key: '_status', label: 'Status', render: r => UI.badge(r._status) + (r._status === 'Overdue' ? `<div class="small neg">${U.diffDays(r.dueDate, today)} days</div>` : '') }
    ],
    onRow: r => App.go('invoice/' + r.id)
  }, opts));
}
Views.invoices = () => {
  const el = App.page({ title: 'Invoices', sub: 'GST tax invoices', actions: Store.can('write') ? '<a class="btn btn-primary" href="#/invoice/new">+ New invoice</a>' : '' });
  invoicesTable(el.querySelector('#dt'), Store.get('Invoices'));
};

Views.invoiceEdit = (id, q) => {
  const existing = id ? Store.find('Invoices', id) : null;
  if (id && !existing) return App.notFound();
  const st = Store.settings;
  const src = q.copy ? Store.find('Invoices', q.copy) : existing;
  const qb = q.booking ? Store.find('Bookings', q.booking) : null;
  const doc = src ? Object.assign({}, src) : { kind: 'Regular', date: U.today(), terms: st.invoiceTerms, customerId: q.customer || (qb && qb.customerId) || '', bookingId: qb ? qb.id : '', lut: 'N', gstScheme: (qb && qb.gstScheme) || st.defaultGstScheme || 'TOUR5', tcsRate: 0 };
  if (q.copy) { delete doc.id; delete doc.number; doc.status = 'Draft'; doc.date = U.today(); doc.dueDate = ''; }
  if (!doc.id) doc.id = U.uid();
  let lines = src ? (Engine.ctx().linesBy.get(src.id) || []).slice().sort((a, b) => a.lineNo - b.lineNo).map(l => Object.assign({}, l, { id: q.copy ? U.uid() : l.id })) : [];
  const el = App.page({ title: existing ? `Edit invoice ${existing.number || '(draft)'}` : 'New invoice', back: existing ? 'invoice/' + existing.id : 'invoices' });
  el.querySelector('#dt').outerHTML = `
    ${existing && existing.status === 'Posted' ? '<div class="alert warn">You are editing a posted invoice. If it is already reported in GSTR-1, issue a credit note instead of changing it.</div>' : ''}
    <div class="card"><div class="card-b"><div class="form">
      <div class="f c6"><label>Customer <span class="req">*</span></label><select name="customerId">${UI.opts(Opt.customers(), doc.customerId, 'Select customer')}</select></div>
      <div class="f c3"><label>Invoice date <span class="req">*</span></label><input type="date" name="date" value="${doc.date}"></div>
      <div class="f c3"><label>Due date</label><input type="date" name="dueDate" value="${doc.dueDate || ''}"></div>
      <div class="f c4"><label>Place of supply <span class="req">*</span></label><select name="placeOfSupply">${UI.opts(STATES, doc.placeOfSupply, 'Select state')}</select></div>
      <div class="f c4"><label>GST treatment</label><select name="gstTreatment">${UI.opts(['Registered', 'Unregistered', 'SEZ', 'Overseas'], doc.gstTreatment || 'Registered')}</select></div>
      <div class="f c4"><label>PO / reference</label><input name="reference" value="${U.esc(doc.reference || '')}"></div>
      <div class="f c6"><label>Booking / tour file</label><select name="bookingId"><option value="">— Not linked —</option>${UI.opts(Opt.bookings(doc.customerId, doc.bookingId), doc.bookingId)}</select></div>
      <div class="f c3"><label>GST scheme</label><select name="gstScheme">${UI.opts(GST_SCHEMES, doc.gstScheme || 'STD')}</select></div>
      <div class="f c3"><label>Invoice type</label><select name="kind">${UI.opts(['Regular', 'Interest'], doc.kind === 'Recurring' ? 'Regular' : doc.kind || 'Regular')}</select></div>
      <div class="f c4"><label>Destination / tour</label><input name="destination" value="${U.esc(doc.destination || '')}" placeholder="e.g. Dubai 5N/6D"></div>
      <div class="f c3"><label>Travel from</label><input type="date" name="travelFrom" value="${doc.travelFrom || ''}"></div>
      <div class="f c3"><label>Travel to</label><input type="date" name="travelTo" value="${doc.travelTo || ''}"></div>
      <div class="f c2"><label>Pax</label><input type="number" name="pax" value="${doc.pax || ''}"></div>
      <div class="f c8"><label>Traveller names (printed on invoice)</label><textarea name="travellers" rows="2" placeholder="One per line or comma separated">${U.esc(doc.travellers || '')}</textarea></div>
      <div class="f c4"><label>TCS % (overseas tour package)</label><input type="number" step="any" name="tcsRate" value="${U.n(doc.tcsRate) || ''}" placeholder="0"><div class="hint" id="tcsHint"></div></div>
      <div class="f c3" id="lutBox"><label>Export / SEZ under LUT</label><select name="lut">${UI.opts([['N', 'No (IGST charged)'], ['Y', 'Yes (zero-rated, no IGST)']], doc.lut || 'N')}</select></div>
    </div><div id="custInfo" style="margin-top:12px"></div></div></div>
    <div class="card"><div class="card-h"><h3>Line items</h3></div><div class="card-b" id="lines"></div>
      <div class="card-b" style="display:flex;gap:24px;flex-wrap:wrap;border-top:1px solid var(--line-2)">
        <div style="flex:1;min-width:260px" class="form"><div class="f c12"><label>Notes (shown on invoice)</label><textarea name="notes">${U.esc(doc.notes || '')}</textarea></div>
          <div class="f c12"><label>Terms & conditions</label><textarea name="terms" style="min-height:96px">${U.esc(doc.terms || '')}</textarea></div></div>
        <div id="tot" style="min-width:300px"></div></div></div>
    <div class="card" style="position:sticky;bottom:0;z-index:5"><div class="card-b inline" style="justify-content:flex-end">
      <a class="btn" href="#/${existing ? 'invoice/' + existing.id : 'invoices'}">Cancel</a>
      ${!existing || existing.status === 'Draft' ? '<button class="btn" id="draft">Save as draft</button>' : ''}
      <button class="btn btn-primary" id="post">${existing && existing.status === 'Posted' ? 'Save changes' : 'Save & post'}</button></div></div>`;
  const $ = s => el.querySelector(s);
  const read = () => { ['customerId', 'bookingId', 'date', 'dueDate', 'placeOfSupply', 'gstTreatment', 'gstScheme', 'reference', 'destination', 'travelFrom', 'travelTo', 'pax', 'travellers', 'tcsRate', 'kind', 'lut', 'notes', 'terms'].forEach(k => doc[k] = $(`[name=${k}]`).value); };
  const recalc = () => { read(); Engine.calcDoc(doc, lines); $('#tot').innerHTML = totalsHtml(doc, Engine.isIntra(doc.placeOfSupply)); ed.refresh(); $('#lutBox').style.display = doc.gstTreatment === 'SEZ' || doc.gstTreatment === 'Overseas' ? '' : 'none';
    const b = Store.find('Bookings', doc.bookingId); const c = Store.find('Customers', doc.customerId);
    $('#tcsHint').textContent = b && b.overseas === 'Y' && !U.n(doc.tcsRate) && (!c || c.customerType !== 'Travel agent') ? `Overseas package: TCS @ ${st.tcsRate}% usually applies` : ''; };
  const schemeRate = () => ($('[name=gstScheme]').value === 'TOUR5' ? 5 : 18);
  const applyBooking = () => {
    const b = Store.find('Bookings', $('[name=bookingId]').value); if (!b) return recalc();
    const c = Store.find('Customers', b.customerId) || {};
    if (b.destination || b.title) $('[name=destination]').value = b.destination || b.title;
    if (b.startDate) $('[name=travelFrom]').value = b.startDate; if (b.endDate) $('[name=travelTo]').value = b.endDate;
    if (U.n(b.pax)) $('[name=pax]').value = b.pax; if (b.travellers) $('[name=travellers]').value = b.travellers;
    if (b.gstScheme) { $('[name=gstScheme]').value = b.gstScheme; onScheme(); }
    if (!$('[name=reference]').value) $('[name=reference]').value = b.reference || b.number || '';
    $('[name=tcsRate]').value = b.overseas === 'Y' && c.customerType !== 'Travel agent' && (b.tripType === 'International tour' || b.tripType === 'MICE / corporate event') ? st.tcsRate : '';
    recalc();
  };
  const onScheme = () => { const rt = schemeRate(); lines.forEach(l => { if (l.pureAgent !== 'Y' && (rt === 5 ? U.n(l.gstRate) === 18 : U.n(l.gstRate) === 5)) { const it = Store.find('Items', l.itemId); if (!it || it.category === 'Tour package' || !l.itemId) l.gstRate = rt; } }); ed.render(); recalc(); };
  const custInfo = () => {
    const c = Store.find('Customers', doc.customerId); if (!c) { $('#custInfo').innerHTML = ''; return; }
    const s = custSummary(c);
    $('#custInfo').innerHTML = `${c.status === 'On Hold' ? '<div class="alert err">This customer is on credit hold.</div>' : ''}
      ${s.limit && s.bal >= s.limit ? `<div class="alert warn">Credit limit of ${U.money(s.limit)} is already exhausted (balance ${U.money(s.bal)}).</div>` : ''}
      <div class="statline"><div class="s"><div class="l">GSTIN</div><div class="v" style="font-size:14px">${U.esc(c.gstin || 'Unregistered')}</div></div>
      <div class="s"><div class="l">Balance</div><div class="v">${U.money(s.bal)}</div></div><div class="s"><div class="l">Overdue</div><div class="v ${s.overdue > 0 ? 'neg' : ''}">${U.money(s.overdue)}</div></div>
      <div class="s"><div class="l">Credit</div><div class="v" style="font-size:14px">${c.creditDays || st.defaultCreditDays} days${s.limit ? ' · limit ' + U.money(s.limit) : ''}</div></div></div>`;
  };
  const onCustomer = () => {
    const c = Store.find('Customers', $('[name=customerId]').value); if (!c) return custInfo();
    $('[name=placeOfSupply]').value = c.stateCode || ''; $('[name=gstTreatment]').value = c.gstTreatment || (c.gstin ? 'Registered' : 'Unregistered');
    $('[name=dueDate]').value = U.addDays($('[name=date]').value, U.n(c.creditDays || st.defaultCreditDays));
    read(); custInfo(); recalc();
  };
  const ed = LineEditor($('#lines'), { lines, mode: 'sale', onChange: recalc, defaultRate: schemeRate });
  $('[name=customerId]').onchange = () => { $('[name=bookingId]').innerHTML = '<option value="">— Not linked —</option>' + UI.opts(Opt.bookings($('[name=customerId]').value), ''); onCustomer(); };
  $('[name=bookingId]').onchange = applyBooking; $('[name=gstScheme]').onchange = onScheme; $('[name=tcsRate]').oninput = recalc;
  $('[name=date]').onchange = () => { const c = Store.find('Customers', $('[name=customerId]').value); $('[name=dueDate]').value = U.addDays($('[name=date]').value, U.n((c && c.creditDays) || st.defaultCreditDays)); recalc(); };
  UI.$$('[name=placeOfSupply],[name=gstTreatment],[name=lut]', el).forEach(x => x.onchange = recalc);
  if (doc.customerId && !doc.placeOfSupply) onCustomer(); else { custInfo(); recalc(); }
  if (qb && !existing && !q.copy) applyBooking();

  const save = async post => {
    recalc();
    if (!doc.customerId) return UI.toast('Select a customer', 'err');
    if (!doc.placeOfSupply) return UI.toast('Select place of supply', 'err');
    lines = lines.filter(l => U.n(l.rate) || l.description);
    if (!lines.length || !lines.some(l => U.n(l.amount))) return UI.toast('Add at least one line with an amount', 'err');
    if (!doc.dueDate) doc.dueDate = doc.date;
    if (doc.dueDate < doc.date) return UI.toast('Due date cannot be before invoice date', 'err');
    Engine.calcDoc(doc, lines);
    const c = Store.find('Customers', doc.customerId);
    const status = existing && existing.status === 'Posted' ? 'Posted' : post ? 'Posted' : 'Draft';
    if (status === 'Posted') {
      const s = custSummary(c); const prevTotal = existing && existing.status === 'Posted' ? U.n(existing.total) : 0;
      if (c.status === 'On Hold' && !(await UI.confirm(`<b>${U.esc(c.name)}</b> is on credit hold. Post this invoice anyway?`))) return;
      if (s.limit && s.bal - prevTotal + doc.total > s.limit && !(await UI.confirm(`This invoice takes ${U.esc(c.name)} to ${U.money(s.bal - prevTotal + doc.total)}, above the credit limit of ${U.money(s.limit)}. Continue?`))) return;
      if (existing && Engine.paidOn(existing.id) > doc.total + 0.01) return UI.toast('Invoice total is less than the amount already received/adjusted', 'err');
    }
    const header = {};
    ['id', 'number', 'date', 'dueDate', 'customerId', 'bookingId', 'kind', 'gstScheme', 'placeOfSupply', 'gstTreatment', 'lut', 'reference', 'destination', 'travelFrom', 'travelTo', 'pax', 'travellers', 'periodFrom', 'periodTo', 'subTotal', 'discount', 'taxable', 'cgst', 'sgst', 'igst', 'reimbursements', 'tcsRate', 'tcsAmount', 'roundOff', 'total', 'notes', 'terms'].forEach(k => header[k] = doc[k] ?? '');
    header.status = status;
    const ops = [Store.up('Invoices', header), Store.delWhere('InvoiceLines', 'invoiceId', doc.id),
      ...lines.map(l => Store.up('InvoiceLines', Object.assign({}, l, { id: l.id || U.uid(), invoiceId: doc.id })))];
    const [saved] = await UI.run(() => Store.commit(ops), status === 'Posted' ? 'Invoice posted' : 'Draft saved');
    App.go('invoice/' + saved.id);
  };
  if ($('#draft')) $('#draft').onclick = () => save(false);
  $('#post').onclick = () => save(true);
};

Views.invoice = id => {
  const inv = Store.find('Invoices', id); if (!inv) return App.notFound();
  const c = Store.find('Customers', inv.customerId) || {};
  const status = Engine.invStatus(inv);
  const bal = inv.status === 'Posted' ? Engine.invBalance(inv) : 0;
  const allocs = Engine.allocsTo(id);
  const intr = Engine.interestFor(inv);
  const w = Store.can('write');
  const el = App.page({
    title: `Invoice ${inv.number || '(draft)'}`, sub: `${c.name || ''} · ${U.fdate(inv.date)}`, back: 'invoices',
    actions: `${UI.badge(status)}<button class="btn" id="print">🖨 Print / PDF</button>${w ? `<button class="btn" id="mail">✉ Email</button>
      ${UI.dropdown('<button class="btn">More ▾</button>', [
        ...(inv.status !== 'Void' ? [['edit', 'Edit']] : []), ['dup', 'Duplicate'],
        ...(inv.status === 'Posted' ? [['credits', 'Apply credits / advances'], ['cn', 'Create credit note'], ...(intr ? [['int', 'Charge overdue interest']] : []), '-', ['void', 'Void invoice']] : []),
        ...(inv.status === 'Draft' ? ['-', ['del', 'Delete draft']] : [])])}
      ${inv.status === 'Draft' ? '<button class="btn btn-primary" id="postBtn">Post invoice</button>' : ''}
      ${inv.status === 'Posted' && bal > 0 ? '<button class="btn btn-primary" id="pay">Record payment</button>' : ''}` : ''}`
  });
  el.querySelector('#dt').outerHTML = `<div class="grid" style="grid-template-columns:minmax(0,1fr) 300px;align-items:start" id="ivgrid">
    <div id="prev"></div>
    <div><div class="card"><div class="card-b"><div class="statline" style="flex-direction:column;gap:12px">
      <div class="s"><div class="l">Invoice total</div><div class="v">${U.money(inv.total)}</div></div>
      ${inv.status === 'Posted' ? `<div class="s"><div class="l">Received / adjusted</div><div class="v pos">${U.money(U.n(inv.total) - bal)}</div></div>
      <div class="s"><div class="l">Balance due</div><div class="v ${bal > 0 ? 'neg' : ''}">${U.money(bal)}</div></div>
      <div class="s"><div class="l">Due date</div><div class="v" style="font-size:14px">${U.fdate(inv.dueDate)} ${bal > 0 && inv.dueDate < U.today() ? `<span class="badge red">${U.diffDays(inv.dueDate, U.today())} days overdue</span>` : ''}</div></div>` : ''}
      ${inv.bookingId && Store.find('Bookings', inv.bookingId) ? `<div class="s"><div class="l">Booking</div><div class="v" style="font-size:14px"><a href="#/booking/${inv.bookingId}">${U.esc(Engine.bookingLabel(Store.find('Bookings', inv.bookingId)))}</a></div></div>` : ''}
      ${intr ? `<div class="s"><div class="l">Interest accrued (not yet charged)</div><div class="v" style="color:var(--amber)">${U.money(intr.interest)}</div><div class="small muted">${intr.days} days @ ${Store.settings.interestRate}% p.a.</div></div>` : ''}
    </div></div></div>
    <div class="card"><div class="card-h"><h3>Payments & adjustments</h3></div><div class="card-b" style="padding:0">${allocs.length ? simpleTable([{ l: 'Date', f: a => U.fdate(a.date) }, { l: 'Source', raw: 1, f: a => { const map = { Receipt: ['Receipts', 'receipt/'], CreditNote: ['CreditNotes', 'credit-note/'], Journal: ['Journals', 'journal/'] }; const m = map[a.sourceType]; const d = m && Store.find(m[0], a.sourceId); return d ? `<a href="#/${m[1]}${d.id}">${U.esc(d.number)}</a>` : U.esc(a.sourceType); } }, { l: 'Amount', r: 1, m: 1, k: 'amount' }], allocs) : '<div class="empty" style="padding:20px">No payments yet</div>'}</div></div>
    <div class="card"><div class="card-b small muted">Created by ${U.esc(inv.createdBy || '—')} on ${U.esc(String(inv.createdAt || '').replace('T', ' '))}${inv.emailedAt ? `<br>Emailed on ${U.esc(String(inv.emailedAt).replace('T', ' '))}` : ''}${inv.voidReason ? `<br>Void reason: ${U.esc(inv.voidReason)}` : ''}</div></div></div></div>`;
  if (window.innerWidth < 1000) el.querySelector('#ivgrid').style.gridTemplateColumns = 'minmax(0,1fr)';
  Docs.preview(el.querySelector('#prev'), () => Docs.invoice(inv));
  const fileName = `Invoice-${String(inv.number || 'draft').replace(/\W+/g, '-')}.pdf`;
  el.querySelector('#print').onclick = () => Docs.print(() => Docs.invoice(inv), fileName.replace('.pdf', ''));
  if (!w) return;
  el.querySelector('#mail').onclick = () => Docs.emailDialog({
    to: c.email, cc: c.ccEmail, subject: `Invoice ${inv.number} from ${Store.settings.companyName}`,
    body: `Dear ${c.contactPerson || c.name},\n\nPlease find attached invoice ${inv.number} dated ${U.fdate(inv.date)} for ${U.money(inv.total)}${inv.destination ? ` for ${inv.destination}` : ''}${inv.travelFrom ? ` (travel ${U.fdate(inv.travelFrom)}${inv.travelTo ? ' to ' + U.fdate(inv.travelTo) : ''})` : ''}.\nThe amount is due on ${U.fdate(inv.dueDate)}.\n\nRegards,\nAccounts Team\n${Store.settings.companyName}`,
    htmlFn: () => Docs.invoice(inv), fileName, table: 'Invoices', recordId: inv.id,
    onSent: async () => { await Store.commit([Store.up('Invoices', Object.assign({}, inv, { emailedAt: new Date().toISOString().slice(0, 19) }))]); }
  });
  const pb = el.querySelector('#postBtn'); if (pb) pb.onclick = () => App.go(`invoice/${id}/edit`);
  const pay = el.querySelector('#pay'); if (pay) pay.onclick = () => App.go(`receipt/new?customer=${inv.customerId}&invoice=${id}`);
  UI.bindDropdowns(el, {
    edit: () => App.go(`invoice/${id}/edit`),
    dup: () => App.go(`invoice/new?copy=${id}`),
    credits: () => applyCreditsDialog(inv.customerId, id),
    cn: () => App.go(`credit-note/new?invoice=${id}`),
    int: () => App.go(`interest?customer=${inv.customerId}`),
    void: async () => {
      const reason = await new Promise(res => UI.modal({ title: 'Void invoice', size: 'sm', body: `<p style="margin-top:0">Voiding keeps the number for GST records (reported as cancelled). Payments applied to it become unused advances.</p><label>Reason</label><input id="vr" placeholder="e.g. Raised in error">`, buttons: [{ label: 'Cancel', onClick: () => res(null) }, { label: 'Void invoice', cls: 'btn-danger', onClick: el2 => res(el2.querySelector('#vr').value || 'Voided') }] }));
      if (!reason) return;
      const ops = [Store.up('Invoices', Object.assign({}, inv, { status: 'Void', voidReason: reason })), Store.delWhere('Allocations', 'targetId', id)];
      await UI.run(() => Store.commit(ops), 'Invoice voided'); App.refresh();
    },
    del: async () => {
      if (!(await UI.confirm('Delete this draft invoice permanently?', { danger: true, ok: 'Delete' }))) return;
      const ops = [Store.del('Invoices', id), Store.delWhere('InvoiceLines', 'invoiceId', id)];
      await UI.run(() => Store.commit(ops), 'Draft deleted'); App.go('invoices');
    }
  });
};

/* Apply unused receipts / credit notes to open invoices */
function applyCreditsDialog(custId, invoiceId) {
  const credits = Engine.customerCredits(custId);
  const docs = Engine.openDocsForCustomer(custId).filter(d => !invoiceId || d.id === invoiceId);
  if (!credits.length) return UI.toast('No unused payments or credit notes for this customer', 'err');
  if (!docs.length) return UI.toast('No open invoices to apply credits to', 'err');
  UI.modal({
    title: 'Apply credits to invoices', size: 'lg',
    body: `<p class="muted" style="margin-top:0">Pick a credit, then enter how much of it to apply to each invoice.</p>
      <div class="f" style="display:flex;flex-direction:column;gap:5px;margin-bottom:12px"><label>Credit to use</label><select id="src">${UI.opts(credits.map(c => [c.id, `${c.type === 'Receipt' ? 'Payment' : 'Credit note'} ${c.number} (${U.fdate(c.date)}) — unused ${U.money(c.unused)}`]))}</select></div>
      ${simpleTable([{ l: 'Invoice', k: 'number' }, { l: 'Due', f: d => U.fdate(d.dueDate) }, { l: 'Balance', r: 1, m: 1, k: 'balance' }, { l: 'Apply', raw: 1, r: 1, f: d => `<input type="number" step="any" data-doc="${d.id}" data-type="${d.type}" style="width:120px;text-align:right" value="0">` }], docs)}`,
    onOpen(el) {
      const fill = () => { const c = credits.find(x => x.id === el.querySelector('#src').value); let left = c.unused; UI.$$('[data-doc]', el).forEach(i => { const d = docs.find(x => x.id === i.dataset.doc); const a = Math.min(left, d.balance); i.value = U.r2(a); left = U.r2(left - a); }); };
      el.querySelector('#src').onchange = fill; fill();
    },
    buttons: [{ label: 'Cancel' }, {
      label: 'Apply', cls: 'btn-primary', onClick: async el => {
        const c = credits.find(x => x.id === el.querySelector('#src').value);
        const rows = UI.$$('[data-doc]', el).map(i => ({ id: i.dataset.doc, type: i.dataset.type, amt: U.r2(U.n(i.value)) })).filter(r => r.amt > 0);
        if (U.sum(rows, 'amt') > c.unused + 0.009) { UI.toast('Applied amount exceeds the unused credit', 'err'); return false; }
        if (rows.some(r => r.amt > docs.find(d => d.id === r.id).balance + 0.009)) { UI.toast('Applied amount exceeds invoice balance', 'err'); return false; }
        const src = c.type === 'Receipt' ? Store.find('Receipts', c.id) : Store.find('CreditNotes', c.id);
        await UI.run(() => Store.commit(rows.map(r => Store.up('Allocations', { id: U.uid(), sourceType: c.type, sourceId: c.id, targetType: r.type, targetId: r.id, amount: r.amt, date: src.date }))), 'Credits applied');
        App.refresh();
      }
    }]
  });
}

/* --------------------------------- Receipts --------------------------------- */
function receiptsTable(container, rows) {
  return new DataTable(container, {
    rows, exportName: 'payments-received', sortKey: 'date', sortDir: -1,
    columns: [
      { key: 'date', label: 'Date', fmt: 'date' }, { key: 'number', label: 'Receipt #', render: r => `<b>${U.esc(r.number)}</b>` },
      { key: 'customer', label: 'Customer', value: r => Engine.custName(r.customerId) },
      { key: 'mode', label: 'Mode', render: r => `${U.esc(r.mode)}<div class="small muted">${U.esc(r.reference || '')}</div>` },
      { key: 'acc', label: 'Deposited to', value: r => Engine.accName(r.accountId) },
      { key: 'amount', label: 'Amount', align: 'r', fmt: 'money', sum: true }, { key: 'tdsAmount', label: 'TDS', align: 'r', fmt: 'money', sum: true },
      { key: 'unused', label: 'Unused', align: 'r', value: r => r.status === 'Void' ? 0 : Engine.receiptUnused(r), render: r => { const u = r.status === 'Void' ? 0 : Engine.receiptUnused(r); return u > 0 ? `<span style="color:var(--amber)">${U.num(u)}</span>` : '—'; } },
      { key: 'status', label: 'Status', render: r => UI.badge(r.status === 'Void' ? 'Void' : 'Posted') }
    ],
    onRow: r => App.go('receipt/' + r.id)
  });
}
Views.receipts = () => {
  const el = App.page({ title: 'Payments received', sub: 'Customer receipts with TDS and invoice-wise settlement', actions: Store.can('write') ? '<a class="btn btn-primary" href="#/receipt/new">+ Record payment</a>' : '' });
  receiptsTable(el.querySelector('#dt'), Store.get('Receipts'));
};

/** Rows available for allocation: open docs + docs already allocated from this source. */
function allocRows(kind, partyId, sourceId) {
  const existing = sourceId ? Engine.allocsFrom(sourceId) : [];
  const exMap = new Map(existing.map(a => [a.targetId, U.n(a.amount)]));
  const docs = kind === 'C' ? Engine.openDocsForCustomer(partyId) : Engine.openDocsForVendor(partyId);
  const ids = new Set(docs.map(d => d.id));
  existing.forEach(a => {
    if (ids.has(a.targetId)) return;
    if (kind === 'C') {
      const i = Store.find('Invoices', a.targetId);
      if (i) docs.push({ id: i.id, type: 'Invoice', number: i.number, date: i.date, dueDate: i.dueDate, total: U.n(i.total), taxable: U.n(i.taxable), balance: 0 });
      else docs.push({ id: a.targetId, type: 'Opening', number: 'Opening Balance', date: '', dueDate: '', total: 0, taxable: 0, balance: 0 });
    } else {
      const b = Store.find('Bills', a.targetId);
      if (b) docs.push({ id: b.id, type: 'Bill', number: b.vendorBillNo || b.number, date: b.date, dueDate: b.dueDate, total: U.n(b.total), taxable: U.n(b.taxable), balance: 0 });
      else docs.push({ id: a.targetId, type: 'Opening', number: 'Opening Balance', date: '', dueDate: '', total: 0, taxable: 0, balance: 0 });
    }
  });
  return docs.map(d => Object.assign(d, { current: exMap.get(d.id) || 0, available: U.r2(d.balance + (exMap.get(d.id) || 0)) }))
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
}

/* Shared editor for customer receipts (kind C) and vendor payments (kind V) */
function settlementEditor(kind, id, q) {
  const isC = kind === 'C';
  const table = isC ? 'Receipts' : 'Payments', partyKey = isC ? 'customerId' : 'vendorId';
  const existing = id ? Store.find(table, id) : null;
  if (id && !existing) return App.notFound();
  const doc = existing ? Object.assign({}, existing) : { date: U.today(), mode: 'NEFT', accountId: (Engine.cashBankAccounts().find(a => a.group === 'Bank Accounts') || {}).id || 'acc_bank', [partyKey]: q.customer || q.vendor || '', amount: 0, tdsAmount: 0, tdsSection: '', bookingId: q.booking || '' };
  if (isC && q.booking && !doc.customerId) { const b = Store.find('Bookings', q.booking); if (b) doc.customerId = b.customerId; }
  if (!doc.id) doc.id = U.uid();
  const el = App.page({ title: existing ? `Edit ${isC ? 'receipt' : 'payment'} ${existing.number}` : isC ? 'Record payment received' : 'Record payment made', back: existing ? `${isC ? 'receipt' : 'payment'}/${id}` : isC ? 'receipts' : 'payments' });
  const sections = isC ? ['194C', '194J', '194I', '194H', '194Q', 'Other'] : ['194C', '194J', '194I', '194H', '194Q', '194A', 'Other'];
  el.querySelector('#dt').outerHTML = `<div class="card"><div class="card-b"><div class="form">
      <div class="f c6"><label>${isC ? 'Customer' : 'Vendor'} <span class="req">*</span></label><select name="party">${UI.opts(isC ? Opt.customers() : Opt.vendors(), doc[partyKey], 'Select')}</select></div>
      <div class="f c3"><label>Date <span class="req">*</span></label><input type="date" name="date" value="${doc.date}"></div>
      <div class="f c3"><label>Mode</label><select name="mode">${UI.opts(PAY_MODES, doc.mode)}</select></div>
      <div class="f c4"><label>${isC ? 'Deposited to' : 'Paid from'} <span class="req">*</span></label><select name="accountId">${UI.opts(Opt.cashBank(), doc.accountId)}</select></div>
      <div class="f c4"><label>Amount ${isC ? 'received' : 'paid'} ₹ <span class="req">*</span></label><input type="number" step="any" name="amount" value="${doc.amount || ''}"></div>
      <div class="f c4"><label>Reference (UTR / cheque no.)</label><input name="reference" value="${U.esc(doc.reference || '')}"></div>
      <div class="f c4"><label>TDS ${isC ? 'deducted by customer' : 'deducted by us'} ₹</label><input type="number" step="any" name="tdsAmount" value="${doc.tdsAmount || ''}"></div>
      <div class="f c4"><label>TDS section</label><select name="tdsSection">${UI.opts(sections, doc.tdsSection, '—')}</select></div>
      <div class="f c4"><label>Notes</label><input name="notes" value="${U.esc(doc.notes || '')}"></div>
      ${isC ? `<div class="f c8"><label>Against booking / tour (advance or instalment)</label><select name="bookingId"><option value="">— Not linked —</option>${UI.opts(Opt.bookings(doc.customerId, doc.bookingId), doc.bookingId)}</select></div>` : ''}</div></div></div>
    <div class="card"><div class="card-h"><h3>Settle against ${isC ? 'invoices' : 'bills'}</h3><div class="actions">
      <button class="btn btn-sm" id="settleTds">Settle selected with TDS</button><button class="btn btn-sm" id="auto">Auto-allocate (this booking first, then oldest)</button><button class="btn btn-sm" id="clear">Clear</button></div></div>
      <div id="alloc"></div><div class="card-b" id="sum"></div></div>
    <div class="card" style="position:sticky;bottom:0;z-index:5"><div class="card-b inline" style="justify-content:flex-end"><a class="btn" href="#/${isC ? 'receipts' : 'payments'}">Cancel</a><button class="btn btn-primary" id="save">Save</button></div></div>`;
  const $ = s => el.querySelector(s);
  let rows = [];
  const drawAlloc = () => {
    const pid = $('[name=party]').value;
    rows = pid ? allocRows(kind, pid, existing ? existing.id : null) : [];
    if (!existing && q.invoice) rows.forEach(r => { if (r.id === q.invoice) r.sel = true; });
    $('#alloc').innerHTML = rows.length ? simpleTable([
      { l: '', raw: 1, f: r => `<input type="checkbox" data-sel="${r.id}" ${r.sel ? 'checked' : ''}>` },
      { l: isC ? 'Invoice' : 'Bill', k: 'number' }, { l: 'Date', f: r => U.fdate(r.date) }, { l: 'Due', f: r => U.fdate(r.dueDate) },
      { l: 'Total', r: 1, m: 1, k: 'total' }, { l: 'Outstanding', r: 1, m: 1, k: 'available' },
      { l: 'Apply ₹', r: 1, raw: 1, f: r => `<input type="number" step="any" data-alloc="${r.id}" value="${r.current || ''}" style="width:130px;text-align:right">` }], rows)
      : `<div class="empty" style="padding:24px">${pid ? 'No open ' + (isC ? 'invoices' : 'bills') + '. The full amount will be kept as an advance.' : 'Select a ' + (isC ? 'customer' : 'vendor')}</div>`;
    UI.$$('[data-alloc]', el).forEach(i => i.oninput = summary);
    if (!existing && q.invoice) { const r = rows.find(x => x.id === q.invoice); if (r && !U.n($('[name=amount]').value)) { $('[name=amount]').value = r.available; $(`[data-alloc="${r.id}"]`).value = r.available; } }
    summary();
  };
  const allocTotal = () => U.sum(UI.$$('[data-alloc]', el), i => U.n(i.value));
  const summary = () => {
    const settle = U.r2(U.n($('[name=amount]').value) + U.n($('[name=tdsAmount]').value)); const used = allocTotal();
    $('#sum').innerHTML = `<div class="statline"><div class="s"><div class="l">Amount + TDS</div><div class="v">${U.money(settle)}</div></div>
      <div class="s"><div class="l">Applied</div><div class="v">${U.money(used)}</div></div>
      <div class="s"><div class="l">${used > settle + 0.009 ? 'Over-applied' : 'Advance / unapplied'}</div><div class="v ${used > settle + 0.009 ? 'neg' : ''}">${U.money(settle - used)}</div></div></div>`;
  };
  $('[name=party]').onchange = () => { q.invoice = null; if (isC) $('[name=bookingId]').innerHTML = '<option value="">— Not linked —</option>' + UI.opts(Opt.bookings($('[name=party]').value), ''); drawAlloc(); };
  $('[name=amount]').oninput = summary; $('[name=tdsAmount]').oninput = summary;
  $('#auto').onclick = () => { let left = U.r2(U.n($('[name=amount]').value) + U.n($('[name=tdsAmount]').value)); const bkSel = isC ? ($('[name=bookingId]') || {}).value : ''; const inBk = r => { const d = bkSel && Store.find('Invoices', r.id); return d && d.bookingId === bkSel ? 0 : 1; }; rows.slice().sort((x, y) => inBk(x) - inBk(y)).forEach(r => { const a = Math.min(left, r.available); $(`[data-alloc="${r.id}"]`).value = a > 0 ? U.r2(a) : ''; left = U.r2(left - Math.max(a, 0)); }); summary(); };
  $('#clear').onclick = () => { UI.$$('[data-alloc]', el).forEach(i => i.value = ''); summary(); };
  $('#settleTds').onclick = () => {
    const party = isC ? Store.find('Customers', $('[name=party]').value) : Store.find('Vendors', $('[name=party]').value);
    const rate = U.n(party && party.tdsRate);
    const sel = rows.filter(r => { const c = $(`[data-sel="${r.id}"]`); return c && c.checked; });
    if (!sel.length) return UI.toast('Tick the invoices/bills to settle', 'err');
    let tds = 0, amt = 0;
    sel.forEach(r => { const t = r.total ? U.r2(rate / 100 * r.taxable * (r.available / r.total)) : 0; tds += t; amt += r.available - t; $(`[data-alloc="${r.id}"]`).value = r.available; });
    $('[name=tdsAmount]').value = U.r2(tds); $('[name=amount]').value = U.r2(amt);
    if (!rate) UI.toast(`No TDS rate set on this ${isC ? 'customer' : 'vendor'}; settled without TDS`);
    summary();
  };
  drawAlloc();
  $('#save').onclick = async () => {
    const pid = $('[name=party]').value; if (!pid) return UI.toast('Select a ' + (isC ? 'customer' : 'vendor'), 'err');
    const amount = U.r2(U.n($('[name=amount]').value)), tds = U.r2(U.n($('[name=tdsAmount]').value));
    if (amount <= 0 && tds <= 0) return UI.toast('Enter the amount', 'err');
    const allocs = UI.$$('[data-alloc]', el).map(i => ({ id: i.dataset.alloc, amt: U.r2(U.n(i.value)) })).filter(a => a.amt > 0);
    if (U.sum(allocs, 'amt') > amount + tds + 0.009) return UI.toast('Applied amount is more than amount + TDS', 'err');
    for (const a of allocs) { const r = rows.find(x => x.id === a.id); if (a.amt > r.available + 0.009) return UI.toast(`Applied amount exceeds outstanding on ${r.number}`, 'err'); }
    const rec = Object.assign({}, doc, { [partyKey]: pid, date: $('[name=date]').value, mode: $('[name=mode]').value, accountId: $('[name=accountId]').value, amount, tdsAmount: tds,
      tdsSection: $('[name=tdsSection]').value, reference: $('[name=reference]').value, notes: $('[name=notes]').value, status: 'Posted' });
    if (isC) { rec.bookingId = $('[name=bookingId]').value; if (!rec.bookingId && allocs.length === 1) { const inv = Store.find('Invoices', allocs[0].id); if (inv && inv.bookingId) rec.bookingId = inv.bookingId; } }
    const srcType = isC ? 'Receipt' : 'Payment';
    const ops = [Store.up(table, rec), Store.delWhere('Allocations', 'sourceId', rec.id),
      ...allocs.map(a => { const r = rows.find(x => x.id === a.id); return Store.up('Allocations', { id: U.uid(), sourceType: srcType, sourceId: rec.id, targetType: r.type, targetId: r.id, amount: a.amt, date: rec.date }); })];
    const [saved] = await UI.run(() => Store.commit(ops), 'Saved');
    App.go(`${isC ? 'receipt' : 'payment'}/${saved.id}`);
  };
}
Views.receiptEdit = (id, q) => settlementEditor('C', id, q);

Views.receipt = id => {
  const r = Store.find('Receipts', id); if (!r) return App.notFound();
  const c = Store.find('Customers', r.customerId) || {};
  const w = Store.can('write');
  const el = App.page({
    title: `Receipt ${r.number}`, sub: `${c.name || ''} · ${U.fdate(r.date)}`, back: 'receipts',
    actions: `${UI.badge(r.status === 'Void' ? 'Void' : 'Posted')}<button class="btn" id="print">🖨 Print</button>${w && r.status !== 'Void' ? `<button class="btn" id="mail">✉ Email</button>${UI.dropdown('<button class="btn">More ▾</button>', [['edit', 'Edit'], ['apply', 'Apply unused amount'], '-', ['void', 'Void receipt'], ['del', 'Delete']])}` : ''}`
  });
  el.querySelector('#dt').outerHTML = '<div id="prev"></div>';
  Docs.preview(el.querySelector('#prev'), () => Docs.receipt(r));
  el.querySelector('#print').onclick = () => Docs.print(() => Docs.receipt(r), 'Receipt ' + r.number);
  if (!w || r.status === 'Void') return;
  el.querySelector('#mail').onclick = () => Docs.emailDialog({ to: c.email, cc: c.ccEmail, subject: `Payment receipt ${r.number} — ${Store.settings.companyName}`, body: `Dear ${c.contactPerson || c.name},\n\nThank you for your payment of ${U.money(r.amount)} received on ${U.fdate(r.date)}${r.reference ? ' (ref ' + r.reference + ')' : ''}. The receipt is attached.\n\nRegards,\nAccounts Team\n${Store.settings.companyName}`, htmlFn: () => Docs.receipt(r), fileName: `Receipt-${r.number.replace(/\W+/g, '-')}.pdf`, table: 'Receipts', recordId: r.id });
  UI.bindDropdowns(el, {
    edit: () => App.go(`receipt/${id}/edit`),
    apply: () => applyCreditsDialog(r.customerId),
    void: async () => { if (await UI.confirm('Void this receipt? Its settlements against invoices will be removed.', { danger: true, ok: 'Void' })) { await UI.run(() => Store.commit([Store.up('Receipts', Object.assign({}, r, { status: 'Void' })), Store.delWhere('Allocations', 'sourceId', id)]), 'Receipt voided'); App.refresh(); } },
    del: async () => { if (await UI.confirm('Delete this receipt permanently?', { danger: true, ok: 'Delete' })) { await UI.run(() => Store.commit([Store.del('Receipts', id), Store.delWhere('Allocations', 'sourceId', id)]), 'Deleted'); App.go('receipts'); } }
  });
};

/* ------------------------------- Credit notes ------------------------------- */
function cnTable(container, rows) {
  return new DataTable(container, {
    rows, exportName: 'credit-notes', sortKey: 'date', sortDir: -1,
    columns: [
      { key: 'date', label: 'Date', fmt: 'date' }, { key: 'number', label: 'Credit note #', render: r => `<b>${U.esc(r.number || 'DRAFT')}</b>` },
      { key: 'customer', label: 'Customer', value: r => Engine.custName(r.customerId) },
      { key: 'inv', label: 'Against invoice', value: r => (Store.find('Invoices', r.invoiceId) || {}).number || '' },
      { key: 'reason', label: 'Reason' }, { key: 'total', label: 'Amount', align: 'r', fmt: 'money', sum: true },
      { key: 'unused', label: 'Unused', align: 'r', value: r => r.status === 'Posted' ? Engine.cnUnused(r) : 0, fmt: 'money' },
      { key: 'status', label: 'Status', render: r => UI.badge(r.status) }
    ],
    onRow: r => App.go('credit-note/' + r.id)
  });
}
Views.creditNotes = () => {
  const el = App.page({ title: 'Credit notes', sub: 'Cancellations, refunds, price revisions and billing corrections', actions: Store.can('write') ? '<a class="btn btn-primary" href="#/credit-note/new">+ New credit note</a>' : '' });
  cnTable(el.querySelector('#dt'), Store.get('CreditNotes'));
};
const CN_REASONS = ['Cancellation / refund', 'Partial cancellation (pax reduced)', 'Price revision', 'Billing error', 'Discount', 'Other'];
Views.creditNoteEdit = (id, q) => {
  const existing = id ? Store.find('CreditNotes', id) : null;
  if (id && !existing) return App.notFound();
  const baseInv = q.invoice ? Store.find('Invoices', q.invoice) : null;
  const doc = existing ? Object.assign({}, existing) : { date: U.today(), customerId: baseInv ? baseInv.customerId : (q.customer || ''), invoiceId: baseInv ? baseInv.id : '', placeOfSupply: baseInv ? baseInv.placeOfSupply : '', gstTreatment: baseInv ? baseInv.gstTreatment : '', bookingId: baseInv ? baseInv.bookingId || '' : '', reason: CN_REASONS[0] };
  if (!doc.id) doc.id = U.uid();
  const lines = existing ? (Engine.ctx().cnLinesBy.get(existing.id) || []).slice().sort((a, b) => a.lineNo - b.lineNo).map(l => Object.assign({}, l)) : [];
  const el = App.page({ title: existing ? `Edit credit note ${existing.number || ''}` : 'New credit note', back: existing ? 'credit-note/' + id : 'credit-notes' });
  const invOpts = cid => Store.get('Invoices').filter(i => i.customerId === cid && i.status === 'Posted').sort((a, b) => b.date.localeCompare(a.date)).map(i => [i.id, `${i.number} · ${U.fdate(i.date)} · ${U.money(i.total)}`]);
  el.querySelector('#dt').outerHTML = `<div class="card"><div class="card-b"><div class="form">
      <div class="f c6"><label>Customer <span class="req">*</span></label><select name="customerId">${UI.opts(Opt.customers(), doc.customerId, 'Select customer')}</select></div>
      <div class="f c6"><label>Against invoice</label><select name="invoiceId">${UI.opts(invOpts(doc.customerId), doc.invoiceId, '— Not linked —')}</select></div>
      <div class="f c3"><label>Date <span class="req">*</span></label><input type="date" name="date" value="${doc.date}"></div>
      <div class="f c3"><label>Reason</label><select name="reason">${UI.opts(CN_REASONS, doc.reason)}</select></div>
      <div class="f c3"><label>Place of supply <span class="req">*</span></label><select name="placeOfSupply">${UI.opts(STATES, doc.placeOfSupply, 'Select')}</select></div>
      <div class="f c3"><label>GST treatment</label><select name="gstTreatment">${UI.opts(['Registered', 'Unregistered', 'SEZ', 'Overseas'], doc.gstTreatment || 'Registered')}</select></div>
      <div class="f c12"><label class="check"><input type="checkbox" id="adjust" ${existing ? '' : 'checked'}> Adjust against the linked invoice's balance</label></div>
    </div></div></div>
    <div class="card"><div class="card-h"><h3>Line items</h3><div class="actions"><button class="btn btn-sm" id="copyLines">Copy lines from invoice</button></div></div><div class="card-b" id="lines"></div>
      <div class="card-b" style="display:flex;gap:24px;flex-wrap:wrap;border-top:1px solid var(--line-2)"><div style="flex:1;min-width:240px"><label>Notes</label><textarea name="notes">${U.esc(doc.notes || '')}</textarea></div><div id="tot"></div></div></div>
    <div class="card" style="position:sticky;bottom:0;z-index:5"><div class="card-b inline" style="justify-content:flex-end"><a class="btn" href="#/credit-notes">Cancel</a>
      ${!existing || existing.status === 'Draft' ? '<button class="btn" id="draft">Save as draft</button>' : ''}<button class="btn btn-primary" id="post">${existing && existing.status === 'Posted' ? 'Save changes' : 'Save & post'}</button></div></div>`;
  const $ = s => el.querySelector(s);
  const read = () => ['customerId', 'invoiceId', 'date', 'reason', 'placeOfSupply', 'gstTreatment', 'notes'].forEach(k => doc[k] = $(`[name=${k}]`).value);
  const recalc = () => { read(); Engine.calcDoc(doc, lines); $('#tot').innerHTML = totalsHtml(doc, Engine.isIntra(doc.placeOfSupply)); ed.refresh(); };
  const ed = LineEditor($('#lines'), { lines, mode: 'sale', onChange: recalc });
  $('[name=customerId]').onchange = () => { const c = Store.find('Customers', $('[name=customerId]').value); $('[name=invoiceId]').innerHTML = UI.opts(invOpts($('[name=customerId]').value), '', '— Not linked —'); if (c) { $('[name=placeOfSupply]').value = c.stateCode; $('[name=gstTreatment]').value = c.gstTreatment || 'Registered'; } recalc(); };
  $('[name=invoiceId]').onchange = () => { const i = Store.find('Invoices', $('[name=invoiceId]').value); if (i) { $('[name=placeOfSupply]').value = i.placeOfSupply; $('[name=gstTreatment]').value = i.gstTreatment; doc.bookingId = i.bookingId || ''; } recalc(); };
  UI.$$('[name=placeOfSupply],[name=gstTreatment],[name=date]', el).forEach(x => x.onchange = recalc);
  $('#copyLines').onclick = () => {
    const i = Store.find('Invoices', $('[name=invoiceId]').value); if (!i) return UI.toast('Select the invoice first', 'err');
    lines.length = 0; (Engine.ctx().linesBy.get(i.id) || []).forEach(l => lines.push({ id: U.uid(), itemId: l.itemId, description: l.description, sac: l.sac, qty: l.qty, unit: l.unit, rate: l.rate, discountPct: l.discountPct, gstRate: l.gstRate, accountId: l.accountId, pureAgent: l.pureAgent || 'N' }));
    ed.render(); recalc();
  };
  recalc();
  const save = async post => {
    recalc();
    if (!doc.customerId || !doc.placeOfSupply) return UI.toast('Customer and place of supply are required', 'err');
    const ls = lines.filter(l => U.n(l.amount)); if (!ls.length) return UI.toast('Add at least one line with an amount', 'err');
    Engine.calcDoc(doc, ls);
    const status = existing && existing.status === 'Posted' ? 'Posted' : post ? 'Posted' : 'Draft';
    const header = {}; ['id', 'number', 'date', 'customerId', 'invoiceId', 'bookingId', 'reason', 'placeOfSupply', 'gstTreatment', 'subTotal', 'taxable', 'cgst', 'sgst', 'igst', 'reimbursements', 'roundOff', 'total', 'notes'].forEach(k => header[k] = doc[k] ?? '');
    header.status = status;
    const ops = [Store.up('CreditNotes', header), Store.delWhere('CreditNoteLines', 'creditNoteId', doc.id), ...ls.map(l => Store.up('CreditNoteLines', Object.assign({}, l, { id: l.id || U.uid(), creditNoteId: doc.id })))];
    if (status === 'Posted') {
      const used = existing ? U.sum(Engine.allocsFrom(doc.id), 'amount') : 0;
      if (used > doc.total + 0.009) return UI.toast('Credit note total is less than the amount already applied', 'err');
      const inv = Store.find('Invoices', doc.invoiceId);
      if ($('#adjust').checked && inv) {
        const amt = U.r2(Math.min(Engine.invBalance(inv), doc.total - used));
        if (amt > 0) ops.push(Store.up('Allocations', { id: U.uid(), sourceType: 'CreditNote', sourceId: doc.id, targetType: 'Invoice', targetId: inv.id, amount: amt, date: doc.date }));
      }
    }
    const [saved] = await UI.run(() => Store.commit(ops), status === 'Posted' ? 'Credit note posted' : 'Draft saved');
    App.go('credit-note/' + saved.id);
  };
  if ($('#draft')) $('#draft').onclick = () => save(false);
  $('#post').onclick = () => save(true);
};
Views.creditNote = id => {
  const cn = Store.find('CreditNotes', id); if (!cn) return App.notFound();
  const c = Store.find('Customers', cn.customerId) || {};
  const w = Store.can('write');
  const el = App.page({
    title: `Credit note ${cn.number || '(draft)'}`, sub: `${c.name || ''} · ${U.fdate(cn.date)}`, back: 'credit-notes',
    actions: `${UI.badge(cn.status)}<button class="btn" id="print">🖨 Print / PDF</button>${w && cn.status !== 'Void' ? `<button class="btn" id="mail">✉ Email</button>${UI.dropdown('<button class="btn">More ▾</button>', [['edit', cn.status === 'Draft' ? 'Edit / post' : 'Edit'], ...(cn.status === 'Posted' ? [['apply', 'Apply to invoices'], ['void', 'Void']] : [['del', 'Delete draft']])])}` : ''}`
  });
  el.querySelector('#dt').outerHTML = `${cn.status === 'Posted' ? `<div class="alert info">Applied ${U.money(U.n(cn.total) - Engine.cnUnused(cn))} · Unused ${U.money(Engine.cnUnused(cn))}</div>` : ''}<div id="prev"></div>`;
  Docs.preview(el.querySelector('#prev'), () => Docs.creditNote(cn));
  el.querySelector('#print').onclick = () => Docs.print(() => Docs.creditNote(cn), 'Credit note ' + cn.number);
  if (!w || cn.status === 'Void') return;
  el.querySelector('#mail').onclick = () => Docs.emailDialog({ to: c.email, cc: c.ccEmail, subject: `Credit note ${cn.number} — ${Store.settings.companyName}`, body: `Dear ${c.contactPerson || c.name},\n\nPlease find attached credit note ${cn.number} for ${U.money(cn.total)} (${cn.reason}).\n\nRegards,\nAccounts Team\n${Store.settings.companyName}`, htmlFn: () => Docs.creditNote(cn), fileName: `CreditNote-${String(cn.number).replace(/\W+/g, '-')}.pdf`, table: 'CreditNotes', recordId: cn.id });
  UI.bindDropdowns(el, {
    edit: () => App.go(`credit-note/${id}/edit`),
    apply: () => applyCreditsDialog(cn.customerId),
    void: async () => { if (await UI.confirm('Void this credit note? Its adjustments will be removed.', { danger: true, ok: 'Void' })) { await UI.run(() => Store.commit([Store.up('CreditNotes', Object.assign({}, cn, { status: 'Void' })), Store.delWhere('Allocations', 'sourceId', id)]), 'Voided'); App.refresh(); } },
    del: async () => { if (await UI.confirm('Delete this draft?', { danger: true, ok: 'Delete' })) { await UI.run(() => Store.commit([Store.del('CreditNotes', id), Store.delWhere('CreditNoteLines', 'creditNoteId', id)]), 'Deleted'); App.go('credit-notes'); } }
  });
};

/* ----------------------------- Follow-ups & dunning ----------------------------- */
async function editFollowUp(rec = {}) {
  const fields = [
    { k: 'customerId', l: 'Customer', t: 'select', opts: Opt.customers, req: true, c: 'c12' },
    { k: 'date', l: 'Date', t: 'date', def: U.today(), req: true, c: 'c4' }, { k: 'type', l: 'Type', t: 'select', opts: ['Call', 'Email', 'Visit', 'WhatsApp', 'Other'], c: 'c4' },
    { k: 'status', l: 'Status', t: 'select', opts: ['Open', 'Promise', 'Closed'], def: 'Open', c: 'c4' },
    { k: 'note', l: 'Discussion / note', t: 'textarea', req: true, c: 'c12' },
    { k: 'promiseDate', l: 'Promised payment date', t: 'date', c: 'c6' }, { k: 'promiseAmount', l: 'Promised amount ₹', t: 'number', c: 'c6' }];
  const r = await editRecord({ table: 'FollowUps', title: rec.id ? 'Edit follow-up' : 'Add follow-up', fields, rec, size: '' });
  if (r) App.refresh();
}
function followUpsTable(container, custId) {
  const today = U.today();
  new DataTable(container, {
    rows: Store.get('FollowUps').filter(f => !custId || f.customerId === custId), exportName: 'follow-ups', sortKey: 'date', sortDir: -1,
    toolbar: Store.can('write') ? '<button class="btn btn-sm btn-primary" data-newf>+ Add follow-up</button>' : '',
    filters: [{ key: 'status', label: 'All', options: ['Open', 'Promise', 'Closed'], fn: (r, v) => r.status === v }],
    columns: [{ key: 'date', label: 'Date', fmt: 'date' }, ...(custId ? [] : [{ key: 'c', label: 'Customer', value: r => Engine.custName(r.customerId) }]),
      { key: 'type', label: 'Type' }, { key: 'note', label: 'Note', render: r => `<div style="white-space:pre-line;max-width:420px">${U.esc(r.note)}</div>` },
      { key: 'promiseDate', label: 'Promise', render: r => r.promiseDate ? `${U.fdate(r.promiseDate)}<div class="small ${r.promiseDate < today && r.status !== 'Closed' ? 'neg' : 'muted'}">${U.money(r.promiseAmount)}</div>` : '—' },
      { key: 'status', label: 'Status', render: r => UI.badge(r.status) }, { key: 'createdBy', label: 'By' }],
    onRow: Store.can('write') ? r => editFollowUp(r) : null,
    afterRender: el => { const b = el.querySelector('[data-newf]'); if (b) b.onclick = () => editFollowUp({ customerId: custId || '' }); }
  });
}
function reminderText(c, tpl) {
  const st = Store.settings; const open = Engine.openDocsForCustomer(c.id); const bal = Engine.custBal(c.id); const today = U.today();
  const table = open.map(d => `• ${d.number}  dated ${U.fdate(d.date)}  due ${U.fdate(d.dueDate)}  ${d.dueDate && d.dueDate < today ? '(' + U.diffDays(d.dueDate, today) + ' days overdue)' : ''}  —  ${U.money(d.balance)}`).join('\n');
  return String(tpl).replace(/\{customer\}/g, c.contactPerson || c.name).replace(/\{company\}/g, st.companyName).replace(/\{amount\}/g, U.money(bal)).replace(/\{date\}/g, U.fdate(today)).replace(/\{table\}/g, table);
}
function sendReminder(c) {
  const st = Store.settings; const fy = U.fy();
  Docs.emailDialog({ to: c.email, cc: c.ccEmail, subject: reminderText(c, st.reminderSubject), body: reminderText(c, st.reminderBody), htmlFn: () => Docs.statement(c.id, fy.start, U.today()),
    fileName: `Statement-${(c.code || c.name).replace(/\W+/g, '_')}.pdf`, table: 'Customers', recordId: c.id,
    onSent: async () => { await Store.commit([Store.up('FollowUps', { id: U.uid(), customerId: c.id, date: U.today(), type: 'Email', note: 'Payment reminder emailed with statement. Outstanding ' + U.money(Engine.custBal(c.id)), status: 'Open' })]); } });
}
