/* Jetsup Books — Accounting: chart of accounts, journals, ledger, day book, banking, cash flow, credit control, interest */
'use strict';

/* ----------------------------- Chart of accounts ----------------------------- */
const ACCOUNT_FIELDS = () => [
  { k: 'code', l: 'Code', req: true, c: 'c3' }, { k: 'name', l: 'Account name', req: true, c: 'c9' },
  { k: 'type', l: 'Type', t: 'select', opts: Object.keys(ACCOUNT_GROUPS), req: true, c: 'c6' },
  { k: 'group', l: 'Group', t: 'select', opts: Object.values(ACCOUNT_GROUPS).flat(), req: true, c: 'c6' },
  { k: 'openingBalance', l: 'Opening balance ₹', t: 'number', c: 'c6' }, { k: 'openingType', l: 'Dr / Cr', t: 'select', opts: ['Dr', 'Cr'], c: 'c6' },
  { k: 'description', l: 'Description', c: 'c12' }, { k: 'active', l: 'Active', t: 'yn', def: 'Y', c: 'c6' }
];
async function editAccount(rec = {}) {
  const r = await editRecord({
    table: 'Accounts', title: rec.id ? 'Edit account' : 'New account', fields: ACCOUNT_FIELDS(), rec, size: '',
    onOpen: el => {
      const t = el.querySelector('[name=type]'), g = el.querySelector('[name=group]');
      const sync = () => { const cur = g.value; g.innerHTML = UI.opts(ACCOUNT_GROUPS[t.value] || [], cur); };
      t.addEventListener('change', sync); sync();
      if (rec.isSystem === 'Y') { t.disabled = true; g.disabled = true; }
    },
    prepare: x => {
      if (Store.get('Accounts').some(a => a.code === x.code && a.id !== x.id)) { UI.toast('Account code already used', 'err'); return null; }
      if (rec.isSystem === 'Y') { x.type = rec.type; x.group = rec.group; }
      if (!x.openingType) x.openingType = ['Asset', 'Expense'].includes(x.type) ? 'Dr' : 'Cr';
      return x;
    }
  });
  if (r) App.refresh();
  return r;
}
Views.accounts = () => {
  const el = App.page({ title: 'Chart of accounts', sub: 'Ledgers grouped Tally-style', actions: Store.can('write') ? '<button class="btn btn-primary" id="new">+ New account</button>' : '' });
  const today = U.today();
  new DataTable(el.querySelector('#dt'), {
    rows: Store.get('Accounts').map(a => Object.assign({}, a, { bal: Engine.accBal(a.id, today) })), exportName: 'chart-of-accounts', sortKey: 'code', pageSize: 200,
    filters: [{ key: 'type', label: 'All types', options: Object.keys(ACCOUNT_GROUPS), fn: (r, v) => r.type === v }],
    columns: [
      { key: 'code', label: 'Code' }, { key: 'name', label: 'Account', render: r => `<b>${U.esc(r.name)}</b>${r.isSystem === 'Y' ? ' <span class="badge grey">system</span>' : ''}${r.active === 'N' ? ' <span class="badge grey">inactive</span>' : ''}` },
      { key: 'type', label: 'Type' }, { key: 'group', label: 'Group' },
      { key: 'bal', label: 'Balance', align: 'r', fmt: 'drcr' },
      { key: 'x', label: '', nosort: true, noexport: true, render: r => `<a href="#/ledger?account=${r.id}">Ledger</a>` }
    ],
    onRow: Store.can('write') ? r => editAccount(Store.find('Accounts', r.id)) : null
  });
  const n = el.querySelector('#new'); if (n) n.onclick = () => editAccount({ type: 'Expense', group: 'Indirect Expenses', openingType: 'Dr', active: 'Y' });
};

/* --------------------------------- Journals --------------------------------- */
Views.journals = () => {
  const el = App.page({ title: 'Journal vouchers', sub: 'Adjustments, contra entries, write-offs, depreciation, opening entries', actions: Store.can('write') ? '<a class="btn" href="#/journal/new?type=Contra">+ Contra</a><a class="btn btn-primary" href="#/journal/new">+ New journal</a>' : '' });
  new DataTable(el.querySelector('#dt'), {
    rows: Store.get('Journals'), exportName: 'journals', sortKey: 'date', sortDir: -1,
    filters: [{ key: 'type', label: 'All types', options: ['Journal', 'Contra'], fn: (r, v) => r.type === v }],
    columns: [{ key: 'date', label: 'Date', fmt: 'date' }, { key: 'number', label: 'Voucher #', render: r => `<b>${U.esc(r.number || 'DRAFT')}</b>` }, { key: 'type', label: 'Type' },
      { key: 'narration', label: 'Narration' }, { key: 'total', label: 'Amount', align: 'r', fmt: 'money', sum: true }, { key: 'status', label: 'Status', render: r => UI.badge(r.status) }],
    onRow: r => App.go('journal/' + r.id)
  });
};
Views.journalEdit = (id, q) => {
  const existing = id ? Store.find('Journals', id) : null;
  if (id && !existing) return App.notFound();
  const doc = existing ? Object.assign({}, existing) : { date: U.today(), type: q.type || 'Journal', narration: '' };
  if (!doc.id) doc.id = U.uid();
  const lines = existing ? (Engine.ctx().jvLinesBy.get(id) || []).slice().sort((a, b) => a.lineNo - b.lineNo).map(l => Object.assign({}, l)) : [{ id: U.uid(), debit: 0, credit: 0 }, { id: U.uid(), debit: 0, credit: 0 }];
  const el = App.page({ title: existing ? `Edit ${doc.type.toLowerCase()} ${existing.number}` : `New ${doc.type === 'Contra' ? 'contra (bank/cash transfer)' : 'journal voucher'}`, back: 'journals' });
  el.querySelector('#dt').outerHTML = `<div class="card"><div class="card-b"><div class="form">
    <div class="f c3"><label>Date</label><input type="date" name="date" value="${doc.date}"></div>
    <div class="f c3"><label>Type</label><select name="type">${UI.opts(['Journal', 'Contra'], doc.type)}</select></div>
    <div class="f c6"><label>Narration</label><input name="narration" value="${U.esc(doc.narration || '')}"></div></div></div>
    <div id="jl"></div><div class="card-b inline" style="justify-content:space-between"><button class="btn btn-sm" id="add">+ Add line</button><div id="jt"></div></div></div>
    <div class="card"><div class="card-b inline" style="justify-content:flex-end"><a class="btn" href="#/journals">Cancel</a><button class="btn btn-primary" id="save">Save & post</button></div></div>`;
  const $ = s => el.querySelector(s);
  const isCtl = a => a === SYS.debtors || a === SYS.creditors;
  const draw = () => {
    const type = $('[name=type]').value;
    const accs = type === 'Contra' ? Opt.cashBank() : Opt.accounts();
    $('#jl').innerHTML = `<div class="tbl-wrap"><table class="lines"><thead><tr><th>Account</th><th>Party / against</th><th>Debit ₹</th><th>Credit ₹</th><th>Memo</th><th></th></tr></thead><tbody>${lines.map((l, i) => {
      const pt = l.accountId === SYS.debtors ? 'C' : l.accountId === SYS.creditors ? 'V' : '';
      const docs = pt === 'C' && l.partyId ? Engine.openDocsForCustomer(l.partyId, null, l.refDocId) : pt === 'V' && l.partyId ? Engine.openDocsForVendor(l.partyId, null, l.refDocId) : [];
      return `<tr data-i="${i}"><td style="min-width:220px"><select data-f="accountId"><option value="">— Account —</option>${UI.opts(accs, l.accountId)}</select></td>
        <td style="min-width:220px">${pt ? `<select data-f="partyId"><option value="">— ${pt === 'C' ? 'Customer' : 'Vendor'} —</option>${UI.opts(pt === 'C' ? Opt.customers() : Opt.vendors(), l.partyId)}</select>
          ${l.partyId ? `<select data-f="refDocId" style="margin-top:4px"><option value="">On account (no document)</option>${UI.opts(docs.map(d => [d.id, `${d.number} · bal ${U.num(d.balance)}`]), l.refDocId)}</select>` : ''}` : '<span class="muted small">—</span>'}</td>
        <td style="width:130px"><input type="number" step="any" data-f="debit" value="${U.n(l.debit) || ''}"></td><td style="width:130px"><input type="number" step="any" data-f="credit" value="${U.n(l.credit) || ''}"></td>
        <td><input data-f="memo" value="${U.esc(l.memo || '')}"></td><td><button class="del">×</button></td></tr>`;
    }).join('')}</tbody></table></div>`;
    UI.$$('tr[data-i]', el).forEach(tr => {
      const i = +tr.dataset.i;
      UI.$$('[data-f]', tr).forEach(inp => {
        inp.oninput = () => { lines[i][inp.dataset.f] = inp.value; tot(); };
        inp.onchange = () => { lines[i][inp.dataset.f] = inp.value; if (inp.dataset.f === 'accountId') { lines[i].partyId = ''; lines[i].refDocId = ''; draw(); } if (inp.dataset.f === 'partyId') { lines[i].refDocId = ''; draw(); } tot(); };
      });
      tr.querySelector('.del').onclick = () => { lines.splice(i, 1); if (lines.length < 2) lines.push({ id: U.uid() }); draw(); };
    });
    tot();
  };
  const tot = () => { const d = U.sum(lines, 'debit'), c = U.sum(lines, 'credit'); $('#jt').innerHTML = `Debit <b>${U.num(d)}</b> &nbsp; Credit <b>${U.num(c)}</b> &nbsp; ${Math.abs(d - c) > 0.005 ? `<span class="badge red">Difference ${U.num(d - c)}</span>` : '<span class="badge green">Balanced</span>'}`; };
  $('[name=type]').onchange = draw; $('#add').onclick = () => { lines.push({ id: U.uid() }); draw(); };
  draw();
  $('#save').onclick = async () => {
    const ls = lines.filter(l => l.accountId && (U.n(l.debit) || U.n(l.credit)));
    const d = U.sum(ls, 'debit'), c = U.sum(ls, 'credit');
    if (ls.length < 2 || !d) return UI.toast('Enter at least two lines', 'err');
    if (Math.abs(d - c) > 0.005) return UI.toast('Debit and credit totals must match', 'err');
    if (ls.some(l => U.n(l.debit) && U.n(l.credit))) return UI.toast('A line cannot have both debit and credit', 'err');
    for (const l of ls) { if (isCtl(l.accountId) && !l.partyId) return UI.toast('Select the customer/vendor for Sundry Debtors/Creditors lines', 'err'); l.partyType = l.accountId === SYS.debtors ? 'C' : l.accountId === SYS.creditors ? 'V' : ''; if (!l.partyType) { l.partyId = ''; l.refDocId = ''; } }
    const rec = Object.assign({}, doc, { date: $('[name=date]').value, type: $('[name=type]').value, narration: $('[name=narration]').value, total: d, status: 'Posted' });
    const ops = [Store.up('Journals', rec), Store.delWhere('JournalLines', 'journalId', rec.id), Store.delWhere('Allocations', 'sourceId', rec.id)];
    ls.forEach((l, i) => {
      ops.push(Store.up('JournalLines', { id: l.id || U.uid(), journalId: rec.id, lineNo: i + 1, accountId: l.accountId, partyType: l.partyType, partyId: l.partyId || '', refDocId: l.refDocId || '', debit: U.n(l.debit), credit: U.n(l.credit), memo: l.memo || '' }));
      if (l.refDocId && ((l.partyType === 'C' && U.n(l.credit)) || (l.partyType === 'V' && U.n(l.debit))))
        ops.push(Store.up('Allocations', { id: U.uid(), sourceType: 'Journal', sourceId: rec.id, targetType: l.refDocId.startsWith('OB') ? 'Opening' : l.partyType === 'C' ? 'Invoice' : 'Bill', targetId: l.refDocId, amount: U.n(l.credit) || U.n(l.debit), date: rec.date }));
    });
    const [saved] = await UI.run(() => Store.commit(ops), 'Voucher posted');
    App.go('journal/' + saved.id);
  };
};
Views.journal = id => {
  const j = Store.find('Journals', id); if (!j) return App.notFound();
  const lines = (Engine.ctx().jvLinesBy.get(id) || []).slice().sort((a, b) => a.lineNo - b.lineNo);
  const w = Store.can('write');
  const el = App.page({ title: `${j.type} ${j.number}`, sub: U.fdate(j.date), back: 'journals', actions: `${UI.badge(j.status)}${w && j.status !== 'Void' ? `<a class="btn" href="#/journal/${id}/edit">Edit</a><button class="btn btn-danger" id="void">Void</button>` : ''}` });
  el.querySelector('#dt').innerHTML = `<div class="card-b"><b>Narration:</b> ${U.esc(j.narration || '—')}</div>${simpleTable([{ l: 'Account', f: l => Engine.accName(l.accountId) }, { l: 'Party', f: l => Engine.partyName(l.partyType, l.partyId) + (l.refDocId ? ' · ' + ((Store.find('Invoices', l.refDocId) || Store.find('Bills', l.refDocId) || {}).number || 'Opening') : '') }, { l: 'Memo', k: 'memo' }, { l: 'Debit', r: 1, f: l => U.n(l.debit) ? U.num(l.debit) : '' }, { l: 'Credit', r: 1, f: l => U.n(l.credit) ? U.num(l.credit) : '' }], lines, { foot: { Debit: U.sum(lines, 'debit'), Credit: U.sum(lines, 'credit'), Account: 'Total' } })}`;
  const v = el.querySelector('#void');
  if (v) v.onclick = async () => { if (await UI.confirm('Void this voucher?', { danger: true, ok: 'Void' })) { await UI.run(() => Store.commit([Store.up('Journals', Object.assign({}, j, { status: 'Void' })), Store.delWhere('Allocations', 'sourceId', id)]), 'Voided'); App.refresh(); } };
};

/* ---------------------------------- Ledger ---------------------------------- */
Views.ledger = (_, q) => {
  const el = App.page({ title: 'Ledger', sub: 'Account-wise or party-wise transactions with running balance', actions: '<button class="btn" id="csv">⬇ CSV</button><button class="btn" id="pr">🖨 Print</button>' });
  const fy = U.fy();
  el.querySelector('#dt').innerHTML = `<div class="card-b">${UI.dateRange('lr', q.from || fy.start, q.to || U.today(), `<div class="f"><label>Account</label><select id="acc" style="min-width:260px">${UI.opts(Opt.accounts(), q.account || 'acc_bank')}</select></div>
    <div class="f" id="pbox"><label>Party</label><select id="party" style="min-width:220px"></select></div>`)}</div><div id="lg"></div>`;
  const $ = s => el.querySelector(s);
  let last = null;
  const syncParty = () => {
    const a = $('#acc').value; const pt = a === SYS.debtors ? 'C' : a === SYS.creditors ? 'V' : '';
    $('#pbox').style.display = pt ? '' : 'none';
    $('#party').innerHTML = pt ? UI.opts(pt === 'C' ? Opt.customers() : Opt.vendors(), q.party || '', 'All parties') : '';
  };
  const draw = (f, t) => {
    const a = $('#acc').value; const pt = a === SYS.debtors ? 'C' : a === SYS.creditors ? 'V' : ''; const pid = pt ? $('#party').value : '';
    const L = Engine.ledger(a, f, t, pt, pid); last = { L, f, t, a };
    $('#lg').innerHTML = `<div class="report-title"><div class="co">${U.esc(Store.settings.companyName)}</div><div class="rn">${U.esc(Engine.accName(a))}${pid ? ' — ' + U.esc(Engine.partyName(pt, pid)) : ''}</div><div class="pd">${U.fdate(f)} to ${U.fdate(t)}</div></div>` + ledgerTableHtml(L, f);
  };
  syncParty();
  const get = UI.bindRange(el, 'lr', draw);
  $('#acc').addEventListener('change', () => { q.party = ''; syncParty(); draw(...get()); });
  $('#party').addEventListener('change', () => draw(...get()));
  draw(...get());
  $('#csv').onclick = () => U.download(`ledger-${last.a}-${last.f}-${last.t}.csv`, U.toCSV(['Date', 'Type', 'Voucher', 'Particulars', 'Party', 'Debit', 'Credit', 'Balance'], [['', 'Opening', '', '', '', '', '', U.r2(last.L.opening)], ...last.L.rows.map(p => [p.d, p.vt, p.vno || '', p.memo || p.nar, Engine.partyName(p.pt, p.pid), p.dr, p.cr, p.bal])]));
  $('#pr').onclick = () => printReport($('#lg').innerHTML, 'Ledger');
};
function printReport(inner, title) {
  const root = document.getElementById('print-root');
  root.innerHTML = `<style>body{font-family:Arial,sans-serif;font-size:11px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #ddd;padding:4px 6px;text-align:left}td.r,th.r{text-align:right}.report-title{text-align:center;margin-bottom:10px}.co{font-weight:bold;font-size:14px}tr.grp td{background:#f3f3f3;font-weight:bold}tfoot td{font-weight:bold}.badge{font-size:10px}</style><div>${inner}</div>`;
  const old = document.title; document.title = title; setTimeout(() => { window.print(); document.title = old; }, 100);
}

/* --------------------------------- Day book --------------------------------- */
Views.daybook = () => {
  const el = App.page({ title: 'Day book', sub: 'All vouchers in date order' });
  const t = U.today();
  el.querySelector('#dt').innerHTML = `<div class="card-b">${UI.dateRange('db', U.som(t), t)}</div><div id="vb"></div>`;
  const draw = (f, to) => {
    const vs = Engine.vouchers(f, to);
    el.querySelector('#vb').innerHTML = vs.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Date</th><th>Type</th><th>Voucher</th><th>Account</th><th class="r">Debit</th><th class="r">Credit</th></tr></thead><tbody>${vs.map(v =>
      v.lines.map((p, i) => `<tr class="${i ? 'sub' : ''}"><td>${i ? '' : U.fdate(v.d)}</td><td>${i ? '' : U.esc(v.vt)}</td><td>${i ? '' : voucherLink(p)}</td><td>${U.esc(Engine.accName(p.a))}${p.pid ? ' — ' + U.esc(Engine.partyName(p.pt, p.pid)) : ''}</td><td class="r">${p.dr ? U.num(p.dr) : ''}</td><td class="r">${p.cr ? U.num(p.cr) : ''}</td></tr>`).join('')
      + `<tr><td></td><td colspan="5" class="small muted" style="padding-top:0">${U.esc(v.nar || '')}</td></tr>`).join('')}</tbody></table></div>` : UI.empty('No vouchers in this period');
  };
  const g = UI.bindRange(el, 'db', draw); draw(...g());
};

/* ------------------------------- Bank & cash ------------------------------- */
Views.banking = () => {
  const el = App.page({ title: 'Bank & cash', sub: 'Balances, transfers and account statements', actions: Store.can('write') ? '<button class="btn" id="addb">+ Add bank / cash account</button><a class="btn btn-primary" href="#/journal/new?type=Contra">⇄ Transfer (contra)</a>' : '' });
  const accs = Engine.cashBankAccounts(); const today = U.today();
  const total = U.sum(accs, a => Engine.accBal(a.id, today));
  el.querySelector('#dt').outerHTML = `<div class="grid g4" style="margin-bottom:16px"><div class="card kpi accent"><div class="lbl">Total cash & bank</div><div class="val">${U.money(total)}</div></div>
    ${accs.map(a => `<a class="card kpi navy" href="#/ledger?account=${a.id}" style="color:inherit;text-decoration:none"><div class="lbl">${U.esc(a.group === 'Cash-in-Hand' ? '💵' : '🏦')} ${U.esc(a.name)}</div><div class="val">${U.money(Engine.accBal(a.id, today))}</div><div class="foot">View statement →</div></a>`).join('')}</div>
    <div class="card"><div class="card-h"><h3>Recent bank & cash transactions</h3></div><div id="tx"></div></div>`;
  const ids = new Set(accs.map(a => a.id));
  const rows = Engine.ctx().postings.filter(p => ids.has(p.a) && p.vt !== 'Opening').slice(-300).reverse();
  new DataTable(el.querySelector('#tx'), {
    rows, exportName: 'bank-transactions', search: true,
    filters: [{ key: 'a', label: 'All accounts', options: accs.map(a => [a.id, a.name]), fn: (r, v) => r.a === v }],
    columns: [{ key: 'd', label: 'Date', fmt: 'date' }, { key: 'a', label: 'Account', value: r => Engine.accName(r.a) }, { key: 'vt', label: 'Type' },
      { key: 'vno', label: 'Voucher', render: r => voucherLink(r) }, { key: 'nar', label: 'Particulars' },
      { key: 'dr', label: 'Deposit', align: 'r', render: r => r.dr ? U.num(r.dr) : '' }, { key: 'cr', label: 'Withdrawal', align: 'r', render: r => r.cr ? U.num(r.cr) : '' }]
  });
  const b = el.querySelector('#addb'); if (b) b.onclick = () => editAccount({ type: 'Asset', group: 'Bank Accounts', code: '10' + U.pad(Store.get('Accounts').filter(a => a.group === 'Bank Accounts').length + 11, 2), openingType: 'Dr', active: 'Y' });
};

/* -------------------------------- Cash flow -------------------------------- */
Views.cashflow = () => {
  const el = App.page({ title: 'Cash flow', sub: 'Actual cash movement and 13-week forecast' });
  const fy = U.fy();
  el.querySelector('#dt').outerHTML = `<div class="card"><div class="card-b">${UI.dateRange('cf', fy.start, U.today())}</div><div class="card-b grid g2" id="cfb"></div></div>
    <div class="card"><div class="card-h"><h3>13-week cash forecast</h3><span class="muted small">Open invoices by due date + booking instalments not yet invoiced − open bills</span></div><div class="card-b"><div class="chart-box"><canvas id="fc"></canvas></div></div><div id="fct"></div></div>`;
  let ch1, ch2;
  const draw = (f, t) => {
    const cf = Engine.cashFlow(f, t);
    const cats = Object.entries(cf.cats);
    const tin = U.sum(cats, ([, v]) => v.in), tout = U.sum(cats, ([, v]) => v.out);
    el.querySelector('#cfb').innerHTML = `<div>${simpleTable([{ l: 'Activity', k: 'k' }, { l: 'Inflow', r: 1, m: 1, k: 'in' }, { l: 'Outflow', r: 1, m: 1, k: 'out' }, { l: 'Net', r: 1, m: 1, f: r => r.in - r.out }],
      [{ k: 'Opening cash & bank', in: 0, out: 0, __cls: 'grp', __html: `<tr class="grp"><td>Opening cash & bank</td><td></td><td></td><td class="r">${U.num(cf.opening)}</td></tr>` },
        ...cats.map(([k, v]) => ({ k, in: v.in, out: v.out })),
        { __html: `<tr class="grp"><td>Net change</td><td class="r">${U.num(tin)}</td><td class="r">${U.num(tout)}</td><td class="r">${U.num(tin - tout)}</td></tr><tr class="grp"><td>Closing cash & bank</td><td></td><td></td><td class="r">${U.num(cf.closing)}</td></tr>` }])}</div>
      <div class="chart-box"><canvas id="cfc"></canvas></div>`;
    if (window.Chart) {
      const ms = Object.keys(cf.monthly).sort();
      if (ch1) ch1.destroy();
      ch1 = new Chart(el.querySelector('#cfc'), { type: 'bar', data: { labels: ms.map(m => U.mlabel(m + '-01')), datasets: [{ label: 'Inflow', data: ms.map(m => cf.monthly[m].in), backgroundColor: '#1F8A5B' }, { label: 'Outflow', data: ms.map(m => -cf.monthly[m].out), backgroundColor: '#C23B3B' }] }, options: chartOpts({ stacked: true }) });
    }
  };
  const g = UI.bindRange(el, 'cf', draw); draw(...g());
  const fc = Engine.forecast(13);
  el.querySelector('#fct').innerHTML = simpleTable([{ l: 'Week', f: r => `${U.fdate(r.ws)} – ${U.fdate(r.we)}` }, { l: 'Receivables due', r: 1, m: 1, k: 'inflow' }, { l: 'Instalments (uninvoiced)', r: 1, m: 1, k: 'instalments' }, { l: 'Payables due', r: 1, m: 1, k: 'outflow' }, { l: 'Projected balance', r: 1, m: 1, k: 'closing' }],
    [{ __html: `<tr class="grp"><td>Cash & bank today</td><td></td><td></td><td></td><td class="r">${U.num(fc.cash)}</td></tr>` }, ...fc.rows]);
  if (window.Chart) ch2 = new Chart(el.querySelector('#fc'), { type: 'line', data: { labels: fc.rows.map(r => U.fdate(r.ws).slice(0, 6)), datasets: [{ label: 'Projected balance', data: fc.rows.map(r => r.closing), borderColor: '#0A1650', backgroundColor: 'rgba(201,161,99,.18)', fill: true, tension: .25 }] }, options: chartOpts({}) });
  void ch2;
};
function chartOpts({ stacked = false, legend = true } = {}) {
  return { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: legend, position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } }, tooltip: { callbacks: { label: c => `${c.dataset.label || c.label}: ${U.money(Math.abs(c.parsed.y ?? c.parsed))}` } } },
    scales: { x: { stacked, grid: { display: false }, ticks: { font: { size: 11 } } }, y: { stacked, ticks: { callback: v => U.short(v), font: { size: 11 } }, grid: { color: '#EEF0F5' } } } };
}

/* ------------------------------ Credit control ------------------------------ */
Views.credit = () => {
  const el = App.page({ title: 'Credit control', sub: 'Credit limits, overdue follow-up, reminders and holds' });
  const rows = Store.get('Customers').filter(c => c.status !== 'Inactive').map(c => Object.assign({}, c, custSummary(c))).filter(r => Math.abs(r.bal) > 0.009 || r.limit);
  const over = rows.filter(r => r.limit && r.bal > r.limit);
  const totOver = U.sum(rows, 'overdue');
  const promises = Store.get('FollowUps').filter(f => f.status === 'Promise');
  const today = U.today();
  el.querySelector('#dt').outerHTML = `<div class="grid g4" style="margin-bottom:16px">
      <div class="card kpi navy"><div class="lbl">Total receivable</div><div class="val">${U.money(U.sum(rows, 'bal'))}</div></div>
      <div class="card kpi red"><div class="lbl">Overdue</div><div class="val">${U.money(totOver)}</div></div>
      <div class="card kpi accent"><div class="lbl">Over credit limit</div><div class="val">${over.length}</div><div class="foot">customers</div></div>
      <div class="card kpi green"><div class="lbl">Promises to pay</div><div class="val">${promises.length}</div><div class="foot">${promises.filter(p => p.promiseDate < today).length} broken</div></div></div>
    <div class="tabs" id="tabs"><button class="active" data-t="0">Customer credit status</button><button data-t="1">Follow-ups</button></div><div class="card" id="tab"></div>`;
  const tab = el.querySelector('#tab');
  const tabs = [() => new DataTable(tab, {
    rows, exportName: 'credit-control', sortKey: 'overdue', sortDir: -1,
    filters: [{ key: 'flag', label: 'All customers', options: [['over', 'Over limit'], ['od', 'Has overdue'], ['hold', 'On hold']], fn: (r, v) => v === 'over' ? r.limit && r.bal > r.limit : v === 'od' ? r.overdue > 0 : r.status === 'On Hold' }],
    columns: [
      { key: 'name', label: 'Customer', render: r => `<a href="#/customer/${r.id}"><b>${U.esc(r.name)}</b></a><div class="small muted">${r.creditDays || Store.settings.defaultCreditDays} days credit</div>` },
      { key: 'bal', label: 'Balance', align: 'r', fmt: 'money', sum: true },
      { key: 'limit', label: 'Limit / used', render: r => r.limit ? `<div class="bar ${r.util > 1 ? 'over' : r.util > .8 ? 'warn' : ''}"><span style="width:${Math.min(100, Math.max(0, r.util * 100))}%"></span></div><div class="small muted">${Math.round(r.util * 100)}% of ${U.short(r.limit)}</div>` : '<span class="muted small">No limit</span>' },
      { key: 'overdue', label: 'Overdue', align: 'r', sum: true, render: r => r.overdue > 0 ? `<span class="neg">${U.num(r.overdue)}</span>` : '—' },
      { key: 'oldest', label: 'Oldest (days)', align: 'r', render: r => r.oldest || '—' },
      { key: 'lastRcpt', label: 'Last payment', fmt: 'date' },
      { key: 'status', label: 'Status', render: r => UI.badge(r.status || 'Active') },
      { key: 'x', label: '', nosort: true, noexport: true, render: r => Store.can('write') ? `<button class="btn btn-sm" data-rem="${r.id}">Remind</button> <button class="btn btn-sm" data-fu="${r.id}">Note</button> <button class="btn btn-sm" data-hold="${r.id}">${r.status === 'On Hold' ? 'Release' : 'Hold'}</button>` : '' }
    ],
    afterRender: e => {
      UI.$$('[data-rem]', e).forEach(b => b.onclick = () => sendReminder(Store.find('Customers', b.dataset.rem)));
      UI.$$('[data-fu]', e).forEach(b => b.onclick = () => editFollowUp({ customerId: b.dataset.fu }));
      UI.$$('[data-hold]', e).forEach(b => b.onclick = async () => { const c = Store.find('Customers', b.dataset.hold); await UI.run(() => Store.commit([Store.up('Customers', Object.assign({}, c, { status: c.status === 'On Hold' ? 'Active' : 'On Hold' }))]), 'Updated'); App.refresh(); });
    }
  }), () => followUpsTable(tab)];
  UI.$$('#tabs button', el).forEach(b => b.onclick = () => { UI.$$('#tabs button', el).forEach(x => x.classList.remove('active')); b.classList.add('active'); tabs[+b.dataset.t](); });
  tabs[0]();
};

/* ---------------------------- Interest on overdue ---------------------------- */
Views.interest = (_, q) => {
  const st = Store.settings;
  const el = App.page({ title: 'Interest on overdue bills', sub: `Rate ${st.interestRate}% p.a. · grace ${st.interestGraceDays} days · GST ${st.interestGstRate}% on interest · change in Settings` });
  el.querySelector('#dt').outerHTML = `<div class="card"><div class="card-b filters">
      <div class="f"><label>Calculate up to</label><input type="date" id="asOf" value="${U.today()}"></div>
      <div class="f"><label>Customer</label><select id="cust">${UI.opts(Opt.customers(), q.customer || '', 'All customers')}</select></div>
      <div class="f"><label>Invoice date</label><input type="date" id="invDate" value="${U.today()}"></div>
      <label class="check"><input type="checkbox" id="post" checked> Post immediately</label></div></div>
    <div class="card"><div class="card-h"><h3>Interest accrued and not yet charged</h3><div class="actions"><button class="btn btn-gold" id="gen">Generate interest invoices</button></div></div><div id="list"></div></div>`;
  const $ = s => el.querySelector(s);
  let res = [];
  const draw = () => {
    const asOf = $('#asOf').value, cid = $('#cust').value;
    res = Store.get('Invoices').filter(i => i.status === 'Posted' && (!cid || i.customerId === cid)).map(i => Engine.interestFor(i, asOf)).filter(Boolean)
      .sort((a, b) => Engine.custName(a.inv.customerId).localeCompare(Engine.custName(b.inv.customerId)));
    const min = U.n(st.interestMinAmount);
    $('#list').innerHTML = res.length ? simpleTable([
      { l: '', raw: 1, f: r => `<input type="checkbox" data-iid="${r.inv.id}" ${r.interest >= min ? 'checked' : ''}>` },
      { l: 'Customer', f: r => Engine.custName(r.inv.customerId) }, { l: 'Invoice', raw: 1, f: r => `<a href="#/invoice/${r.inv.id}">${U.esc(r.inv.number)}</a>` },
      { l: 'Due date', f: r => U.fdate(r.inv.dueDate) }, { l: 'Period', f: r => `${U.fdate(r.from)} – ${U.fdate(r.to)}` },
      { l: 'Days', r: 1, k: 'days' }, { l: 'Outstanding now', r: 1, m: 1, k: 'outstanding' }, { l: 'Interest ₹', r: 1, m: 1, k: 'interest' }], res,
      { foot: { 'Interest ₹': U.sum(res, 'interest'), Customer: `${res.length} invoices` } }) + `<div class="card-b small muted">Interest is calculated day-by-day on the unpaid balance after the due date, considering part-payments. Invoices below the minimum (${U.money(min)}) are unticked. Customers set to "no interest" are excluded.</div>`
      : UI.empty('No overdue interest to charge', '✅');
  };
  ['#asOf', '#cust'].forEach(s => $(s).onchange = draw); draw();
  $('#gen').onclick = async () => {
    if (!Store.can('write')) return;
    const sel = new Set(UI.$$('[data-iid]:checked', el).map(x => x.dataset.iid));
    const chosen = res.filter(r => sel.has(r.inv.id)); if (!chosen.length) return UI.toast('Nothing selected', 'err');
    const byC = U.groupBy(chosen, r => r.inv.customerId);
    if (!(await UI.confirm(`Create ${byC.size} interest invoice(s) totalling ${U.money(U.sum(chosen, 'interest'))} + GST?`))) return;
    const ops = []; const invDate = $('#invDate').value;
    byC.forEach((list, cid) => {
      const cu = Store.find('Customers', cid); const id = U.uid();
      const lines = list.map(r => Object.assign({ id: U.uid() }, Engine.interestLine(r)));
      const doc = { id, date: invDate, dueDate: U.addDays(invDate, U.n(cu.creditDays || st.defaultCreditDays)), customerId: cid, kind: 'Interest', placeOfSupply: list[0].inv.placeOfSupply || cu.stateCode,
        gstTreatment: cu.gstTreatment || 'Registered', lut: 'N', reference: 'Interest on delayed payment', terms: st.invoiceTerms, notes: 'Interest charged on delayed payment as per agreed payment terms.', status: $('#post').checked ? 'Posted' : 'Draft' };
      Engine.calcDoc(doc, lines);
      ops.push(Store.up('Invoices', doc), ...lines.map(l => Store.up('InvoiceLines', Object.assign(l, { invoiceId: id }))));
    });
    await UI.run(() => Store.commit(ops), 'Interest invoices created');
    App.go('invoices');
  };
};
