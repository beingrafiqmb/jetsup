/* Jetsup Books — Purchases: vendors, bills (ITC), payments made, expenses */
'use strict';

const VENDOR_FIELDS = () => [
  { t: 'sec', l: 'Vendor' },
  { k: 'name', l: 'Vendor name', req: true, c: 'c8' }, { k: 'code', l: 'Code', c: 'c4', ph: 'Auto' },
  { k: 'contactPerson', l: 'Contact person', c: 'c4' }, { k: 'email', l: 'Email', t: 'email', c: 'c4' }, { k: 'phone', l: 'Phone', c: 'c4' },
  { t: 'sec', l: 'GST & TDS' },
  { k: 'gstTreatment', l: 'GST treatment', t: 'select', opts: ['Registered', 'Unregistered', 'Composition', 'Overseas'], def: 'Registered', c: 'c3' },
  { k: 'gstin', l: 'GSTIN', c: 'c3', upper: true, max: 15 }, { k: 'pan', l: 'PAN', c: 'c3', upper: true, max: 10 },
  { k: 'stateCode', l: 'State', t: 'select', opts: STATES, blank: 'Select', req: true, c: 'c3' },
  { k: 'tdsSection', l: 'TDS section (we deduct)', t: 'select', opts: ['194C', '194J', '194I', '194H', '194Q', '194A', 'Other'], blank: 'No TDS', c: 'c4' },
  { k: 'tdsRate', l: 'TDS rate %', t: 'number', c: 'c4' },
  { k: 'defaultAccountId', l: 'Default expense account', t: 'select', opts: () => Opt.expense(), blank: '—', c: 'c4' },
  { t: 'sec', l: 'Address & terms' },
  { k: 'address', l: 'Address', t: 'textarea', c: 'c12' }, { k: 'city', l: 'City', c: 'c4' }, { k: 'pincode', l: 'PIN', c: 'c4' },
  { k: 'paymentDays', l: 'Payment terms (days)', t: 'number', c: 'c4', def: 30 },
  { k: 'openingBalance', l: 'Opening balance ₹', t: 'number', c: 'c6' }, { k: 'openingType', l: 'Type', t: 'select', opts: [['Cr', 'Cr: we owe vendor'], ['Dr', 'Dr: advance paid']], def: 'Cr', c: 'c6' },
  { k: 'notes', l: 'Notes', t: 'textarea', c: 'c12' }
];
async function editVendor(rec = {}) {
  return editRecord({
    table: 'Vendors', title: rec.id ? 'Edit vendor' : 'New vendor', fields: VENDOR_FIELDS(), rec, onOpen: gstinAutofill,
    prepare: r => { if (!r.code) r.code = 'V' + U.pad(Store.get('Vendors').length + 1, 4); return r; }
  });
}
Views.vendors = () => {
  const el = App.page({ title: 'Vendors', sub: 'Hotels, airlines / consolidators, transporters, DMCs and event suppliers', actions: Store.can('write') ? '<button class="btn" id="imp">⬆ Import CSV</button><button class="btn btn-primary" id="new">+ New vendor</button>' : '' });
  const today = U.today();
  new DataTable(el.querySelector('#dt'), {
    rows: Store.get('Vendors').map(v => Object.assign({}, v, { bal: Engine.vendBal(v.id), overdue: U.sum(Engine.openDocsForVendor(v.id).filter(d => d.dueDate && d.dueDate < today), 'balance') })),
    exportName: 'vendors', sortKey: 'name',
    columns: [
      { key: 'name', label: 'Vendor', render: r => `<b>${U.esc(r.name)}</b><div class="small muted">${U.esc(r.code || '')} ${r.gstin ? '· ' + U.esc(r.gstin) : ''}</div>` },
      { key: 'stateCode', label: 'State', value: r => STATE_NAME[r.stateCode] || '' },
      { key: 'tdsSection', label: 'TDS', render: r => r.tdsSection ? `${U.esc(r.tdsSection)} @ ${U.n(r.tdsRate)}%` : '—' },
      { key: 'bal', label: 'Payable', align: 'r', fmt: 'money', sum: true },
      { key: 'overdue', label: 'Overdue', align: 'r', sum: true, render: r => r.overdue > 0 ? `<span class="neg">${U.num(r.overdue)}</span>` : '—' }
    ],
    onRow: r => App.go('vendor/' + r.id)
  });
  const n = el.querySelector('#new'); if (n) n.onclick = async () => { const v = await editVendor({}); if (v) App.go('vendor/' + v.id); };
  const imp = el.querySelector('#imp'); if (imp) imp.onclick = () => csvImportDialog({ table: 'Vendors', title: 'Import vendors', fields: VENDOR_FIELDS(), template: { name: 'Upstream Telecom Ltd', gstin: '', stateCode: '07', paymentDays: 30 }, map: r => Object.assign({ gstTreatment: r.gstin ? 'Registered' : 'Unregistered', openingType: 'Cr' }, r) });
};
Views.vendor = id => {
  const v = Store.find('Vendors', id); if (!v) return App.notFound();
  const w = Store.can('write');
  const el = App.page({ title: v.name, sub: `${v.code || ''} ${v.gstin ? '· GSTIN ' + v.gstin : ''}`, back: 'vendors',
    actions: w ? `<button class="btn" id="edit">Edit</button><a class="btn" href="#/payment/new?vendor=${id}">Record payment</a><a class="btn btn-primary" href="#/bill/new?vendor=${id}">+ New bill</a>` : '' });
  const open = Engine.openDocsForVendor(id);
  el.querySelector('#dt').outerHTML = `<div class="grid g3" style="margin-bottom:16px">
    <div class="card kpi navy"><div class="lbl">Payable</div><div class="val">${U.money(Engine.vendBal(id))}</div></div>
    <div class="card kpi red"><div class="lbl">Overdue</div><div class="val">${U.money(U.sum(open.filter(d => d.dueDate && d.dueDate < U.today()), 'balance'))}</div></div>
    <div class="card kpi accent"><div class="lbl">Bills this FY</div><div class="val">${U.money(U.sum(Store.get('Bills').filter(b => b.vendorId === id && b.status === 'Posted' && b.date >= U.fy().start), 'total'))}</div></div></div>
    <div class="tabs" id="tabs">${['Bills', 'Payments', 'Ledger'].map((t, i) => `<button data-t="${i}" class="${i ? '' : 'active'}">${t}</button>`).join('')}</div><div id="tab"></div>`;
  const tab = el.querySelector('#tab');
  const tabs = [
    () => { tab.innerHTML = '<div class="card" id="t"></div>'; billsTable(tab.querySelector('#t'), Store.get('Bills').filter(b => b.vendorId === id)); },
    () => { tab.innerHTML = '<div class="card" id="t"></div>'; paymentsTable(tab.querySelector('#t'), Store.get('Payments').filter(b => b.vendorId === id)); },
    () => {
      const fy = U.fy(); tab.innerHTML = `<div class="card"><div class="card-h">${UI.dateRange('vr', fy.start, U.today())}</div><div id="lg"></div></div>`;
      const draw = (f, t) => { const L = Engine.partyLedger('V', id, f, t); tab.querySelector('#lg').innerHTML = ledgerTableHtml(L, f); };
      const g = UI.bindRange(tab, 'vr', draw); draw(...g());
    }];
  UI.$$('#tabs button', el).forEach(b => b.onclick = () => { UI.$$('#tabs button', el).forEach(x => x.classList.remove('active')); b.classList.add('active'); tabs[+b.dataset.t](); });
  tabs[0]();
  if (w) el.querySelector('#edit').onclick = async () => { if (await editVendor(v)) App.refresh(); };
};

/* ---------------------------------- Bills ---------------------------------- */
function billsTable(container, rows) {
  const today = U.today();
  return new DataTable(container, {
    rows: rows.map(b => Object.assign({}, b, { _status: Engine.billStatus(b, today), _bal: b.status === 'Posted' ? Engine.billBalance(b) : 0 })),
    exportName: 'bills', sortKey: 'date', sortDir: -1,
    filters: [{ key: '_status', label: 'All statuses', options: ['Draft', 'Unpaid', 'Partially Paid', 'Overdue', 'Paid', 'Void'], fn: (r, v) => r._status === v }],
    columns: [
      { key: 'date', label: 'Date', fmt: 'date' }, { key: 'vendorBillNo', label: 'Vendor bill #', render: r => `<b>${U.esc(r.vendorBillNo)}</b><div class="small muted">${U.esc(r.number || '')}</div>` },
      { key: 'v', label: 'Vendor', value: r => Engine.vendName(r.vendorId) }, { key: 'dueDate', label: 'Due', fmt: 'date' },
      { key: 'gst', label: 'GST', align: 'r', value: r => U.n(r.cgst) + U.n(r.sgst) + U.n(r.igst), fmt: 'money', sum: true },
      { key: 'total', label: 'Amount', align: 'r', fmt: 'money', sum: true }, { key: '_bal', label: 'Balance', align: 'r', fmt: 'money', sum: true },
      { key: '_status', label: 'Status', render: r => UI.badge(r._status) + (r.reverseCharge === 'Y' ? ' <span class="badge blue">RCM</span>' : '') }
    ],
    onRow: r => App.go('bill/' + r.id)
  });
}
Views.bills = () => {
  const el = App.page({ title: 'Bills', sub: 'Purchase bills with input tax credit', actions: Store.can('write') ? '<a class="btn btn-primary" href="#/bill/new">+ New bill</a>' : '' });
  billsTable(el.querySelector('#dt'), Store.get('Bills'));
};
Views.billEdit = (id, q) => {
  const existing = id ? Store.find('Bills', id) : null;
  if (id && !existing) return App.notFound();
  const doc = existing ? Object.assign({}, existing) : { date: U.today(), vendorId: q.vendor || '', bookingId: q.booking || '', reverseCharge: 'N', gstr2bMatched: 'N' };
  if (!doc.id) doc.id = U.uid();
  const lines = existing ? (Engine.ctx().billLinesBy.get(existing.id) || []).slice().sort((a, b) => a.lineNo - b.lineNo).map(l => Object.assign({}, l)) : [];
  const el = App.page({ title: existing ? `Edit bill ${existing.vendorBillNo}` : 'New purchase bill', back: existing ? 'bill/' + id : 'bills' });
  el.querySelector('#dt').outerHTML = `<div class="card"><div class="card-b"><div class="form">
      <div class="f c6"><label>Vendor <span class="req">*</span></label><select name="vendorId">${UI.opts(Opt.vendors(), doc.vendorId, 'Select vendor')}</select></div>
      <div class="f c3"><label>Vendor bill no. <span class="req">*</span></label><input name="vendorBillNo" value="${U.esc(doc.vendorBillNo || '')}"></div>
      <div class="f c3"><label>Bill date <span class="req">*</span></label><input type="date" name="date" value="${doc.date}"></div>
      <div class="f c3"><label>Due date</label><input type="date" name="dueDate" value="${doc.dueDate || ''}"></div>
      <div class="f c3"><label>Vendor state (supply from)</label><select name="placeOfSupply">${UI.opts(STATES, doc.placeOfSupply, 'Select')}</select></div>
      <div class="f c3"><label>Reverse charge</label><select name="reverseCharge">${UI.opts([['N', 'No'], ['Y', 'Yes (RCM)']], doc.reverseCharge)}</select></div>
      <div class="f c3"><label>Matched in GSTR-2B</label><select name="gstr2bMatched">${UI.opts([['N', 'Not yet'], ['Y', 'Yes']], doc.gstr2bMatched || 'N')}</select></div>
      <div class="f c6"><label>Cost of booking / tour</label><select name="bookingId"><option value="">— Overhead (not linked) —</option>${UI.opts(Opt.bookings(null, doc.bookingId), doc.bookingId)}</select><div class="hint" id="bkHint"></div></div>
    </div></div></div>
    <div class="card"><div class="card-h"><h3>Bill items</h3></div><div class="card-b" id="lines"></div>
    <div class="card-b" style="display:flex;gap:24px;flex-wrap:wrap;border-top:1px solid var(--line-2)"><div style="flex:1;min-width:240px"><label>Notes</label><textarea name="notes">${U.esc(doc.notes || '')}</textarea></div><div id="tot"></div></div></div>
    <div class="card" style="position:sticky;bottom:0;z-index:5"><div class="card-b inline" style="justify-content:flex-end"><a class="btn" href="#/bills">Cancel</a>
      ${!existing || existing.status === 'Draft' ? '<button class="btn" id="draft">Save as draft</button>' : ''}<button class="btn btn-primary" id="post">Save & post</button></div></div>`;
  const $ = s => el.querySelector(s);
  const read = () => ['vendorId', 'vendorBillNo', 'date', 'dueDate', 'placeOfSupply', 'reverseCharge', 'gstr2bMatched', 'bookingId', 'notes'].forEach(k => doc[k] = $(`[name=${k}]`).value);
  const recalc = () => { read(); Engine.calcDoc(doc, lines, { purchase: true }); $('#tot').innerHTML = totalsHtml(doc, Engine.isIntra(doc.placeOfSupply), doc.reverseCharge === 'Y'); ed.refresh(); };
  const ed = LineEditor($('#lines'), { lines, mode: 'purchase', onChange: recalc });
  $('[name=vendorId]').onchange = () => {
    const v = Store.find('Vendors', $('[name=vendorId]').value); if (!v) return;
    $('[name=placeOfSupply]').value = v.stateCode || ''; $('[name=dueDate]').value = U.addDays($('[name=date]').value, U.n(v.paymentDays || 30));
    if (v.defaultAccountId) { lines.forEach(l => { if (!l.accountId) l.accountId = v.defaultAccountId; }); ed.render(); }
    recalc();
  };
  UI.$$('[name=placeOfSupply],[name=reverseCharge],[name=date]', el).forEach(x => x.onchange = recalc);
  const onBooking = (apply) => {
    const b = Store.find('Bookings', $('[name=bookingId]').value);
    const t5 = b && b.gstScheme === 'TOUR5';
    $('#bkHint').textContent = t5 ? 'This tour is billed at 5% without ITC, so GST on its costs is not claimed (ITC set to No).' : '';
    if (t5 && apply) { lines.forEach(l => { if (l.accountId !== 'acc_pureagent') l.itcEligible = 'N'; }); ed.render(); }
    recalc();
  };
  $('[name=bookingId]').onchange = () => onBooking(true);
  onBooking(!existing);
  const save = async post => {
    recalc();
    if (!doc.vendorId || !doc.vendorBillNo) return UI.toast('Vendor and vendor bill number are required', 'err');
    const ls = lines.filter(l => U.n(l.taxable)); if (!ls.length) return UI.toast('Add at least one line', 'err');
    if (ls.some(l => !l.accountId)) return UI.toast('Select an account on every line', 'err');
    if (Store.get('Bills').some(b => b.id !== doc.id && b.vendorId === doc.vendorId && String(b.vendorBillNo).trim().toLowerCase() === doc.vendorBillNo.trim().toLowerCase() && b.status !== 'Void'))
      if (!(await UI.confirm('A bill with this number already exists for this vendor. Save anyway?'))) return;
    Engine.calcDoc(doc, ls, { purchase: true });
    if (!doc.dueDate) doc.dueDate = doc.date;
    const status = existing && existing.status === 'Posted' ? 'Posted' : post ? 'Posted' : 'Draft';
    if (existing && Engine.paidOn(existing.id) > doc.total + 0.01) return UI.toast('Bill total is less than the amount already paid', 'err');
    const header = {}; ['id', 'number', 'vendorBillNo', 'date', 'dueDate', 'vendorId', 'bookingId', 'placeOfSupply', 'reverseCharge', 'subTotal', 'taxable', 'cgst', 'sgst', 'igst', 'roundOff', 'total', 'gstr2bMatched', 'notes'].forEach(k => header[k] = doc[k] ?? '');
    header.status = status;
    const [saved] = await UI.run(() => Store.commit([Store.up('Bills', header), Store.delWhere('BillLines', 'billId', doc.id), ...ls.map(l => Store.up('BillLines', Object.assign({}, l, { id: l.id || U.uid(), billId: doc.id })))]), 'Bill saved');
    App.go('bill/' + saved.id);
  };
  if ($('#draft')) $('#draft').onclick = () => save(false);
  $('#post').onclick = () => save(true);
};
Views.bill = id => {
  const b = Store.find('Bills', id); if (!b) return App.notFound();
  const v = Store.find('Vendors', b.vendorId) || {};
  const lines = (Engine.ctx().billLinesBy.get(id) || []);
  const w = Store.can('write');
  const bal = b.status === 'Posted' ? Engine.billBalance(b) : 0;
  const el = App.page({ title: `Bill ${b.vendorBillNo}`, sub: `${v.name || ''} · ${U.fdate(b.date)} · ${b.number || 'Draft'}`, back: 'bills',
    actions: `${UI.badge(Engine.billStatus(b))}${w && b.status !== 'Void' ? `${UI.dropdown('<button class="btn">More ▾</button>', [['edit', 'Edit'], ...(b.status === 'Posted' ? [['match', b.gstr2bMatched === 'Y' ? 'Mark as not in GSTR-2B' : 'Mark matched in GSTR-2B'], ['void', 'Void bill']] : [['del', 'Delete draft']])])}${bal > 0 ? `<a class="btn btn-primary" href="#/payment/new?vendor=${b.vendorId}">Record payment</a>` : ''}` : ''}` });
  el.querySelector('#dt').outerHTML = `<div class="grid g4" style="margin-bottom:16px">
      <div class="card kpi navy"><div class="lbl">Total</div><div class="val">${U.money(b.total)}</div></div>
      <div class="card kpi accent"><div class="lbl">GST ${b.reverseCharge === 'Y' ? '(RCM)' : ''}</div><div class="val">${U.money(U.n(b.cgst) + U.n(b.sgst) + U.n(b.igst))}</div></div>
      <div class="card kpi red"><div class="lbl">Balance</div><div class="val">${U.money(bal)}</div><div class="foot">Due ${U.fdate(b.dueDate)}</div></div>
      <div class="card kpi green"><div class="lbl">GSTR-2B</div><div class="val" style="font-size:16px">${b.gstr2bMatched === 'Y' ? '✓ Matched' : 'Not matched'}</div></div></div>
    <div class="card">${simpleTable([{ l: 'Account', f: l => Engine.accName(l.accountId) }, { l: 'Description', k: 'description' }, { l: 'HSN/SAC', k: 'hsnSac' }, { l: 'Qty', r: 1, k: 'qty' }, { l: 'Rate', r: 1, m: 1, k: 'rate' }, { l: 'Taxable', r: 1, m: 1, k: 'taxable' }, { l: 'GST %', r: 1, k: 'gstRate' }, { l: 'Tax', r: 1, f: l => U.num(U.n(l.cgst) + U.n(l.sgst) + U.n(l.igst)) }, { l: 'ITC', f: l => l.itcEligible === 'N' ? 'Ineligible' : 'Eligible' }], lines)}
    <div class="card-b">${totalsHtml(b, Engine.isIntra(b.placeOfSupply), b.reverseCharge === 'Y')}${b.notes ? `<p class="muted">${U.esc(b.notes)}</p>` : ''}</div></div>`;
  if (!w) return;
  UI.bindDropdowns(el, {
    edit: () => App.go(`bill/${id}/edit`),
    match: async () => { await UI.run(() => Store.commit([Store.up('Bills', Object.assign({}, b, { gstr2bMatched: b.gstr2bMatched === 'Y' ? 'N' : 'Y' }))]), 'Updated'); App.refresh(); },
    void: async () => { if (await UI.confirm('Void this bill? Payments applied will become advances.', { danger: true, ok: 'Void' })) { await UI.run(() => Store.commit([Store.up('Bills', Object.assign({}, b, { status: 'Void' })), Store.delWhere('Allocations', 'targetId', id)]), 'Voided'); App.refresh(); } },
    del: async () => { if (await UI.confirm('Delete this draft bill?', { danger: true, ok: 'Delete' })) { await UI.run(() => Store.commit([Store.del('Bills', id), Store.delWhere('BillLines', 'billId', id)]), 'Deleted'); App.go('bills'); } }
  });
};

/* --------------------------------- Payments --------------------------------- */
function paymentsTable(container, rows) {
  return new DataTable(container, {
    rows, exportName: 'payments-made', sortKey: 'date', sortDir: -1,
    columns: [
      { key: 'date', label: 'Date', fmt: 'date' }, { key: 'number', label: 'Payment #', render: r => `<b>${U.esc(r.number)}</b>` },
      { key: 'v', label: 'Vendor', value: r => Engine.vendName(r.vendorId) }, { key: 'mode', label: 'Mode', render: r => `${U.esc(r.mode)}<div class="small muted">${U.esc(r.reference || '')}</div>` },
      { key: 'acc', label: 'Paid from', value: r => Engine.accName(r.accountId) },
      { key: 'amount', label: 'Amount', align: 'r', fmt: 'money', sum: true }, { key: 'tdsAmount', label: 'TDS', align: 'r', fmt: 'money', sum: true },
      { key: 'status', label: 'Status', render: r => UI.badge(r.status === 'Void' ? 'Void' : 'Posted') }
    ],
    onRow: r => App.go('payment/' + r.id)
  });
}
Views.payments = () => {
  const el = App.page({ title: 'Payments made', sub: 'Vendor payments with TDS deduction', actions: Store.can('write') ? '<a class="btn btn-primary" href="#/payment/new">+ Record payment</a>' : '' });
  paymentsTable(el.querySelector('#dt'), Store.get('Payments'));
};
Views.paymentEdit = (id, q) => settlementEditor('V', id, q);
Views.payment = id => {
  const p = Store.find('Payments', id); if (!p) return App.notFound();
  const w = Store.can('write');
  const allocs = Engine.allocsFrom(id);
  const el = App.page({ title: `Payment ${p.number}`, sub: `${Engine.vendName(p.vendorId)} · ${U.fdate(p.date)}`, back: 'payments',
    actions: `${UI.badge(p.status === 'Void' ? 'Void' : 'Posted')}${w && p.status !== 'Void' ? UI.dropdown('<button class="btn">More ▾</button>', [['edit', 'Edit'], ['void', 'Void'], ['del', 'Delete']]) : ''}` });
  el.querySelector('#dt').outerHTML = `<div class="card"><div class="card-b kv">
    <div class="k">Vendor</div><div><a href="#/vendor/${p.vendorId}">${U.esc(Engine.vendName(p.vendorId))}</a></div><div class="k">Date</div><div>${U.fdate(p.date)}</div>
    <div class="k">Mode / ref</div><div>${U.esc(p.mode)} ${U.esc(p.reference || '')}</div><div class="k">Paid from</div><div>${U.esc(Engine.accName(p.accountId))}</div>
    <div class="k">Amount paid</div><div><b>${U.money(p.amount)}</b></div><div class="k">TDS deducted</div><div>${U.money(p.tdsAmount)} ${U.esc(p.tdsSection || '')}</div>
    <div class="k">Unapplied</div><div>${U.money(Engine.paymentUnused(p))}</div><div class="k">Notes</div><div>${U.esc(p.notes || '—')}</div></div>
    ${allocs.length ? simpleTable([{ l: 'Bill', f: a => { const b = Store.find('Bills', a.targetId); return b ? `${b.vendorBillNo} (${b.number})` : 'Opening balance'; } }, { l: 'Amount', r: 1, m: 1, k: 'amount' }], allocs) : ''}</div>`;
  if (!w) return;
  UI.bindDropdowns(el, {
    edit: () => App.go(`payment/${id}/edit`),
    void: async () => { if (await UI.confirm('Void this payment?', { danger: true, ok: 'Void' })) { await UI.run(() => Store.commit([Store.up('Payments', Object.assign({}, p, { status: 'Void' })), Store.delWhere('Allocations', 'sourceId', id)]), 'Voided'); App.refresh(); } },
    del: async () => { if (await UI.confirm('Delete this payment?', { danger: true, ok: 'Delete' })) { await UI.run(() => Store.commit([Store.del('Payments', id), Store.delWhere('Allocations', 'sourceId', id)]), 'Deleted'); App.go('payments'); } }
  });
};

/* --------------------------------- Expenses --------------------------------- */
function expenseFields() {
  return [
    { k: 'date', l: 'Date', t: 'date', req: true, def: U.today(), c: 'c4' },
    { k: 'accountId', l: 'Expense account', t: 'select', opts: () => Opt.expense(), blank: 'Select', req: true, c: 'c4' },
    { k: 'paidFromId', l: 'Paid from', t: 'select', opts: Opt.cashBank, req: true, c: 'c4' },
    { k: 'payee', l: 'Paid to (payee)', c: 'c6' }, { k: 'vendorId', l: 'Vendor (optional)', t: 'select', opts: Opt.vendors, blank: '—', c: 'c6' },
    { k: 'description', l: 'Description', c: 'c12', req: true },
    { k: 'taxable', l: 'Amount before GST ₹', t: 'number', req: true, c: 'c3' }, { k: 'gstRate', l: 'GST %', t: 'select', opts: [0, 5, 12, 18, 28], def: 0, c: 'c3' },
    { k: 'placeOfSupply', l: 'Supplier state', t: 'select', opts: STATES, blank: 'Same state', c: 'c3' },
    { k: 'itcEligible', l: 'Claim ITC', t: 'yn', def: 'N', c: 'c3' },
    { k: 'gstin', l: 'Supplier GSTIN', c: 'c4', upper: true }, { k: 'vendorInvoiceNo', l: 'Supplier invoice no.', c: 'c4' }, { k: 'reference', l: 'Payment reference', c: 'c4' },
    { k: 'bookingId', l: 'Cost of booking / tour (optional)', t: 'select', opts: () => Opt.bookings(), blank: '— Overhead —', c: 'c12' }
  ];
}
async function editExpense(rec = {}) {
  const r = await editRecord({
    table: 'Expenses', title: rec.id ? `Edit expense ${rec.number || ''}` : 'Record expense', fields: expenseFields(), rec: Object.assign({ paidFromId: 'acc_cash' }, rec),
    onOpen: el => { const v = el.querySelector('[name=vendorId]'); v.addEventListener('change', () => { const x = Store.find('Vendors', v.value); if (x) { el.querySelector('[name=payee]').value = x.name; el.querySelector('[name=gstin]').value = x.gstin || ''; el.querySelector('[name=placeOfSupply]').value = x.stateCode || ''; if (x.defaultAccountId) el.querySelector('[name=accountId]').value = x.defaultAccountId; } }); },
    prepare: x => {
      const intra = Engine.isIntra(x.placeOfSupply); const t = U.r2(x.taxable); const rt = U.n(x.gstRate);
      Object.assign(x, { taxable: t, cgst: intra ? U.r2(t * rt / 200) : 0, sgst: intra ? U.r2(t * rt / 200) : 0, igst: intra ? 0 : U.r2(t * rt / 100), status: 'Posted' });
      x.total = U.r2(t + x.cgst + x.sgst + x.igst);
      if (x.itcEligible === 'Y' && !x.gstin) { UI.toast('Supplier GSTIN is needed to claim ITC', 'err'); return null; }
      return x;
    }
  });
  if (r) App.refresh();
}
Views.expenses = (id) => {
  const el = App.page({ title: 'Expenses', sub: 'Direct expenses paid by cash or bank', actions: Store.can('write') ? '<button class="btn btn-primary" id="new">+ Record expense</button>' : '' });
  new DataTable(el.querySelector('#dt'), {
    rows: Store.get('Expenses'), exportName: 'expenses', sortKey: 'date', sortDir: -1,
    filters: [{ key: 'accountId', label: 'All accounts', options: Opt.expense(), fn: (r, v) => r.accountId === v }],
    columns: [
      { key: 'date', label: 'Date', fmt: 'date' }, { key: 'number', label: 'Ref #' },
      { key: 'acc', label: 'Account', value: r => Engine.accName(r.accountId) },
      { key: 'description', label: 'Description', render: r => `${U.esc(r.description)}<div class="small muted">${U.esc(r.payee || '')}</div>` },
      { key: 'paid', label: 'Paid from', value: r => Engine.accName(r.paidFromId) },
      { key: 'gst', label: 'GST', align: 'r', value: r => U.n(r.cgst) + U.n(r.sgst) + U.n(r.igst), fmt: 'money', sum: true },
      { key: 'total', label: 'Total', align: 'r', fmt: 'money', sum: true },
      { key: 'status', label: '', render: r => r.status === 'Void' ? UI.badge('Void') : r.itcEligible === 'Y' ? '<span class="badge blue">ITC</span>' : '' }
    ],
    onRow: Store.can('write') ? r => expenseActions(r) : null
  });
  const n = el.querySelector('#new'); if (n) n.onclick = () => editExpense({});
  if (id) { const e = Store.find('Expenses', id); if (e && Store.can('write')) expenseActions(e); }
};
function expenseActions(e) {
  UI.modal({ title: `Expense ${e.number}`, size: 'sm', body: `<div class="kv"><div class="k">Date</div><div>${U.fdate(e.date)}</div><div class="k">Account</div><div>${U.esc(Engine.accName(e.accountId))}</div><div class="k">Description</div><div>${U.esc(e.description)}</div><div class="k">Total</div><div><b>${U.money(e.total)}</b></div><div class="k">Status</div><div>${U.esc(e.status)}</div></div>`,
    buttons: [{ label: 'Delete', cls: 'btn-danger', onClick: async () => { if (await UI.confirm('Delete this expense?', { danger: true, ok: 'Delete' })) { await UI.run(() => Store.commit([Store.del('Expenses', e.id)]), 'Deleted'); App.refresh(); } } },
      ...(e.status !== 'Void' ? [{ label: 'Void', onClick: async () => { await UI.run(() => Store.commit([Store.up('Expenses', Object.assign({}, e, { status: 'Void' }))]), 'Voided'); App.refresh(); } }] : []),
      { label: 'Edit', cls: 'btn-primary', onClick: () => { setTimeout(() => editExpense(e), 0); } }] });
}
