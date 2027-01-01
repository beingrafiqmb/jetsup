/* Jetsup Books — Reports & GST compliance */
'use strict';

const REPORTS = [
  ['Financial statements', [['pnl', 'Profit & Loss', 'Income, direct costs, gross and net profit'], ['bs', 'Balance Sheet', 'Assets, liabilities and equity as on a date'], ['tb', 'Trial Balance', 'Opening, debit, credit and closing for every ledger'], ['cashflow', 'Cash Flow', 'Actual cash movement + 13-week forecast', 'cashflow']]],
  ['Receivables', [['ar-aging', 'Receivables Aging', 'Outstanding by age bucket per customer'], ['statement', 'Customer Statement', 'Printable statement of account'], ['sales-register', 'Sales Register', 'Invoice-wise sales with GST break-up'], ['tds-receivable', 'TDS Receivable', 'TDS deducted by customers, quarter-wise (match with 26AS)'], ['credit', 'Credit Control', 'Limits, overdue, reminders', 'credit']]],
  ['Payables', [['ap-aging', 'Payables Aging', 'Outstanding bills by age bucket'], ['purchase-register', 'Purchase Register', 'Bills and expenses with ITC'], ['tds-payable', 'TDS Payable', 'TDS deducted from vendors (for 26Q)']]],
  ['Business', [['booking-profit', 'Booking Profitability', 'Sales, supplier costs and margin per tour / booking'], ['instalments', 'Advances & Instalments', 'Scheduled collections due on bookings'], ['tcs', 'TCS Collected', 'TCS on overseas tour packages (for Form 27EQ)'], ['customer-revenue', 'Revenue by Customer', 'Top customers by billing'], ['daybook', 'Day Book', 'All vouchers', 'daybook'], ['ledger', 'General Ledger', 'Any account with running balance', 'ledger']]],
  ['GST', [['gstr1', 'GSTR-1', 'Outward supplies — B2B, B2CL, B2CS, CDNR, HSN, docs; JSON export', 'gstr1'], ['gstr3b', 'GSTR-3B', 'Summary return with ITC set-off', 'gstr3b'], ['itc', 'ITC Register & 2B match', 'Input tax credit with GSTR-2B reconciliation', 'itc']]]
];
Views.reports = () => {
  const el = App.page({ title: 'Reports', sub: 'Every report can be exported to CSV or printed' });
  el.querySelector('#dt').outerHTML = REPORTS.map(([g, list]) => `<h3 style="margin:18px 0 10px">${g}</h3><div class="report-hub">${list.map(([k, t, d, route]) => `<a class="card" href="#/${route || 'report/' + k}"><div class="t">${t}</div><div class="d">${d}</div></a>`).join('')}</div>`).join('');
};

function reportShell(title, filtersHtml) {
  const el = App.page({ title, back: 'reports', actions: '<button class="btn" id="csv">⬇ CSV</button><button class="btn" id="pr">🖨 Print</button>' });
  el.querySelector('#dt').innerHTML = `<div class="card-b no-print">${filtersHtml}</div><div id="rep" class="card-b"></div>`;
  return el;
}
const repTitle = (name, period) => `<div class="report-title"><div class="co">${U.esc(Store.settings.legalName || Store.settings.companyName)}</div><div class="rn">${name}</div><div class="pd">${period}</div></div>`;
function wire(el, name, draw, csvFn) {
  el.querySelector('#pr').onclick = () => printReport(el.querySelector('#rep').innerHTML, name);
  el.querySelector('#csv').onclick = () => { const [h, rows] = csvFn(); U.download(`${name.replace(/\W+/g, '-').toLowerCase()}-${U.today()}.csv`, U.toCSV(h, rows)); };
}

const ReportViews = {
  pnl() {
    const fy = U.fy();
    const el = reportShell('Profit & Loss', UI.dateRange('r', fy.start, U.today()));
    let P;
    const sec = (title, groups, sign = 1) => groups.filter(g => P.groups[g]).map(g => `<tr class="grp"><td>${g}</td><td class="r">${U.num(U.sum(P.groups[g], 'amt') * sign)}</td></tr>${P.groups[g].map(a => `<tr><td class="ind1"><a href="#/ledger?account=${a.id}">${U.esc(a.name)}</a></td><td class="r">${U.num(a.amt * sign)}</td></tr>`).join('')}`).join('');
    const draw = (f, t) => {
      P = Engine.pnl(f, t);
      el.querySelector('#rep').innerHTML = repTitle('Profit & Loss Statement', `${U.fdate(f)} to ${U.fdate(t)}`) + `<div class="tbl-wrap"><table class="tbl" style="max-width:720px;margin:0 auto"><thead><tr><th>Particulars</th><th class="r">Amount ₹</th></tr></thead><tbody>
        ${sec('', ['Sales Accounts', 'Direct Income'])}<tr class="grp"><td>Revenue from operations</td><td class="r">${U.num(P.sales)}</td></tr>
        ${sec('', ['Direct Expenses', 'Purchase Accounts'])}<tr class="grp"><td>Gross profit</td><td class="r ${P.gross < 0 ? 'neg' : 'pos'}">${U.num(P.gross)}</td></tr>
        ${sec('', ['Indirect Income'])}${sec('', ['Indirect Expenses'])}
        <tr class="grp"><td style="font-size:15px">Net ${P.net >= 0 ? 'profit' : 'loss'}</td><td class="r ${P.net < 0 ? 'neg' : 'pos'}" style="font-size:15px">${U.num(P.net)}</td></tr></tbody></table></div>
        <p class="small muted" style="text-align:center">Margin: gross ${P.sales ? Math.round(P.gross / P.sales * 1000) / 10 : 0}% · net ${P.sales ? Math.round(P.net / P.sales * 1000) / 10 : 0}%</p>`;
    };
    const g = UI.bindRange(el, 'r', draw); draw(...g());
    wire(el, 'Profit and Loss', draw, () => [['Group', 'Account', 'Amount'], Object.entries(P.groups).flatMap(([gname, list]) => list.map(a => [gname, a.name, a.amt])).concat([['', 'Gross profit', P.gross], ['', 'Net profit', P.net]])]);
  },
  bs() {
    const el = reportShell('Balance Sheet', `<div class="filters"><div class="f"><label>As on</label><input type="date" id="asOf" value="${U.today()}"></div></div>`);
    let B;
    const block = (type, title, extra = '') => `<table class="tbl"><thead><tr><th>${title}</th><th class="r">₹</th></tr></thead><tbody>${Object.entries(B.sec[type]).map(([g, list]) => `<tr class="grp"><td>${g}</td><td class="r">${U.num(U.sum(list, 'amt'))}</td></tr>${list.map(a => `<tr><td class="ind1"><a href="#/ledger?account=${a.id}">${U.esc(a.name)}</a></td><td class="r">${U.num(a.amt)}</td></tr>`).join('')}`).join('')}${extra}</tbody></table>`;
    const draw = () => {
      const d = el.querySelector('#asOf').value; B = Engine.balanceSheet(d);
      el.querySelector('#rep').innerHTML = repTitle('Balance Sheet', 'as on ' + U.fdate(d)) + `<div class="grid g2"><div>${block('Equity', 'Capital & liabilities', `<tr class="grp"><td>Profit & Loss A/c</td><td class="r">${U.num(B.prior + B.current)}</td></tr><tr><td class="ind1">Accumulated (previous years)</td><td class="r">${U.num(B.prior)}</td></tr><tr><td class="ind1">Current year</td><td class="r">${U.num(B.current)}</td></tr>`)}
        ${block('Liability', 'Liabilities')}<table class="tbl"><tfoot><tr><td>Total</td><td class="r">${U.num(B.liab + B.eq)}</td></tr></tfoot></table></div>
        <div>${block('Asset', 'Assets')}<table class="tbl"><tfoot><tr><td>Total</td><td class="r">${U.num(B.assets)}</td></tr></tfoot></table></div></div>
        ${Math.abs(B.diff) > 0.01 ? `<div class="alert err" style="margin-top:12px">Difference of ${U.money(B.diff)} — check opening balances of ledgers.</div>` : ''}`;
    };
    el.querySelector('#asOf').onchange = draw; draw();
    wire(el, 'Balance Sheet', draw, () => [['Type', 'Group', 'Account', 'Amount'], ['Asset', 'Liability', 'Equity'].flatMap(t => Object.entries(B.sec[t]).flatMap(([g, l]) => l.map(a => [t, g, a.name, a.amt]))).concat([['Equity', 'Profit & Loss', 'P&L A/c', U.r2(B.prior + B.current)]])]);
  },
  tb() {
    const fy = U.fy();
    const el = reportShell('Trial Balance', UI.dateRange('r', fy.start, U.today()));
    let rows = [];
    const draw = (f, t) => {
      rows = Engine.trialBalance(f, t);
      const dr = U.sum(rows, r => Math.max(r.closing, 0)), cr = U.sum(rows, r => Math.max(-r.closing, 0));
      el.querySelector('#rep').innerHTML = repTitle('Trial Balance', `${U.fdate(f)} to ${U.fdate(t)}`) + simpleTable([
        { l: 'Code', k: 'code' }, { l: 'Account', raw: 1, f: r => `<a href="#/ledger?account=${r.id}&from=${f}&to=${t}">${U.esc(r.name)}</a>` }, { l: 'Group', k: 'group' },
        { l: 'Opening', r: 1, f: r => U.drcr(r.opening) }, { l: 'Debit', r: 1, m: 1, k: 'dr' }, { l: 'Credit', r: 1, m: 1, k: 'cr' },
        { l: 'Closing Dr', r: 1, f: r => r.closing > 0 ? U.num(r.closing) : '' }, { l: 'Closing Cr', r: 1, f: r => r.closing < 0 ? U.num(-r.closing) : '' }], rows,
        { foot: { Code: 'Total', Debit: U.sum(rows, 'dr'), Credit: U.sum(rows, 'cr'), 'Closing Dr': U.num(dr), 'Closing Cr': U.num(cr) } }) +
        (Math.abs(dr - cr) > 0.01 ? `<div class="alert err" style="margin-top:10px">Trial balance does not tally by ${U.money(dr - cr)}.</div>` : '<div class="alert ok" style="margin-top:10px">Trial balance tallies.</div>');
    };
    const g = UI.bindRange(el, 'r', draw); draw(...g());
    wire(el, 'Trial Balance', draw, () => [['Code', 'Account', 'Type', 'Group', 'Opening', 'Debit', 'Credit', 'Closing'], rows.map(r => [r.code, r.name, r.type, r.group, r.opening, r.dr, r.cr, r.closing])]);
  },
  'ar-aging'() { agingReport('C'); },
  'ap-aging'() { agingReport('V'); },
  statement() {
    const fy = U.fy();
    const el = reportShell('Customer Statement', UI.dateRange('r', fy.start, U.today(), `<div class="f"><label>Customer</label><select id="cu" style="min-width:240px">${UI.opts(Opt.customers())}</select></div>`));
    let cur = null;
    const draw = async (f, t) => { const id = el.querySelector('#cu').value; cur = { id, f, t }; if (!id) return; await Docs.loadLogo(); el.querySelector('#rep').innerHTML = `<style>${Docs.css}</style><div class="doc-preview">${Docs.statement(id, f, t)}</div>`; };
    const g = UI.bindRange(el, 'r', draw); el.querySelector('#cu').onchange = () => draw(...g()); draw(...g());
    el.querySelector('#pr').onclick = () => Docs.print(() => Docs.statement(cur.id, cur.f, cur.t), 'Statement');
    el.querySelector('#csv').onclick = () => { const L = Engine.partyLedger('C', cur.id, cur.f, cur.t); U.download('statement.csv', U.toCSV(['Date', 'Type', 'Voucher', 'Debit', 'Credit', 'Balance'], [['', 'Opening', '', '', '', L.opening], ...L.rows.map(p => [p.d, p.vt, p.vno, p.dr, p.cr, p.bal])])); };
  },
  'sales-register'() {
    const t = U.today();
    const el = reportShell('Sales Register', UI.dateRange('r', U.som(t), t));
    let rows = [];
    const draw = (f, to) => {
      const inv = Store.get('Invoices').filter(i => i.status === 'Posted' && i.date >= f && i.date <= to).map(i => ({ ...i, type: 'Invoice' }));
      const cn = Store.get('CreditNotes').filter(i => i.status === 'Posted' && i.date >= f && i.date <= to).map(i => ({ ...i, type: 'Credit Note', taxable: -i.taxable, cgst: -i.cgst, sgst: -i.sgst, igst: -i.igst, total: -i.total }));
      rows = [...inv, ...cn].sort((a, b) => a.date.localeCompare(b.date) || String(a.number).localeCompare(String(b.number)));
      el.querySelector('#rep').innerHTML = repTitle('Sales Register', `${U.fdate(f)} to ${U.fdate(to)}`) + simpleTable([
        { l: 'Date', f: r => U.fdate(r.date) }, { l: 'Number', raw: 1, f: r => `<a href="#/${r.type === 'Invoice' ? 'invoice' : 'credit-note'}/${r.id}">${U.esc(r.number)}</a>` }, { l: 'Type', k: 'type' },
        { l: 'Customer', f: r => Engine.custName(r.customerId) }, { l: 'GSTIN', f: r => (Store.find('Customers', r.customerId) || {}).gstin || 'URP' }, { l: 'POS', k: 'placeOfSupply' },
        { l: 'Taxable', r: 1, m: 1, k: 'taxable' }, { l: 'CGST', r: 1, m: 1, k: 'cgst' }, { l: 'SGST', r: 1, m: 1, k: 'sgst' }, { l: 'IGST', r: 1, m: 1, k: 'igst' }, { l: 'Total', r: 1, m: 1, k: 'total' }], rows,
        { foot: { Date: 'Total', Taxable: U.sum(rows, 'taxable'), CGST: U.sum(rows, 'cgst'), SGST: U.sum(rows, 'sgst'), IGST: U.sum(rows, 'igst'), Total: U.sum(rows, 'total') } });
    };
    const g = UI.bindRange(el, 'r', draw); draw(...g());
    wire(el, 'Sales Register', draw, () => [['Date', 'Number', 'Type', 'Customer', 'GSTIN', 'POS', 'Taxable', 'CGST', 'SGST', 'IGST', 'Total'], rows.map(r => [r.date, r.number, r.type, Engine.custName(r.customerId), (Store.find('Customers', r.customerId) || {}).gstin || '', r.placeOfSupply, r.taxable, r.cgst, r.sgst, r.igst, r.total])]);
  },
  'purchase-register'() {
    const t = U.today();
    const el = reportShell('Purchase Register', UI.dateRange('r', U.som(t), t));
    let rows = [];
    const draw = (f, to) => {
      const bills = Store.get('Bills').filter(b => b.status === 'Posted' && b.date >= f && b.date <= to).map(b => { const v = Store.find('Vendors', b.vendorId) || {}; return { date: b.date, no: b.vendorBillNo, ref: b.number, party: v.name, gstin: v.gstin || '', type: b.reverseCharge === 'Y' ? 'Bill (RCM)' : 'Bill', taxable: b.taxable, cgst: b.cgst, sgst: b.sgst, igst: b.igst, total: b.total, link: 'bill/' + b.id }; });
      const exps = Store.get('Expenses').filter(e => e.status !== 'Void' && e.date >= f && e.date <= to).map(e => ({ date: e.date, no: e.vendorInvoiceNo || '', ref: e.number, party: e.payee || Engine.vendName(e.vendorId), gstin: e.gstin || '', type: 'Expense', taxable: e.taxable, cgst: e.cgst, sgst: e.sgst, igst: e.igst, total: e.total, link: 'expense/' + e.id }));
      rows = [...bills, ...exps].sort((a, b) => a.date.localeCompare(b.date));
      el.querySelector('#rep').innerHTML = repTitle('Purchase Register', `${U.fdate(f)} to ${U.fdate(to)}`) + simpleTable([
        { l: 'Date', f: r => U.fdate(r.date) }, { l: 'Supplier inv.', k: 'no' }, { l: 'Our ref', raw: 1, f: r => `<a href="#/${r.link}">${U.esc(r.ref || '')}</a>` }, { l: 'Supplier', k: 'party' }, { l: 'GSTIN', k: 'gstin' }, { l: 'Type', k: 'type' },
        { l: 'Taxable', r: 1, m: 1, k: 'taxable' }, { l: 'CGST', r: 1, m: 1, k: 'cgst' }, { l: 'SGST', r: 1, m: 1, k: 'sgst' }, { l: 'IGST', r: 1, m: 1, k: 'igst' }, { l: 'Total', r: 1, m: 1, k: 'total' }], rows,
        { foot: { Date: 'Total', Taxable: U.sum(rows, 'taxable'), CGST: U.sum(rows, 'cgst'), SGST: U.sum(rows, 'sgst'), IGST: U.sum(rows, 'igst'), Total: U.sum(rows, 'total') } });
    };
    const g = UI.bindRange(el, 'r', draw); draw(...g());
    wire(el, 'Purchase Register', draw, () => [['Date', 'Supplier invoice', 'Our ref', 'Supplier', 'GSTIN', 'Type', 'Taxable', 'CGST', 'SGST', 'IGST', 'Total'], rows.map(r => [r.date, r.no, r.ref, r.party, r.gstin, r.type, r.taxable, r.cgst, r.sgst, r.igst, r.total])]);
  },
  'tds-receivable'() { tdsReport('C'); },
  'tds-payable'() { tdsReport('V'); },
  'booking-profit'() {
    const fy = U.fy();
    const el = reportShell('Booking Profitability', UI.dateRange('r', fy.start, U.today(), `<div class="f"><label>Status</label><select id="bst">${UI.opts([['', 'All except cancelled'], ...BOOKING_STATUS.map(x => [x, x])], '')}</select></div>`));
    let rows = [];
    const draw = (f, t) => {
      const stf = el.querySelector('#bst').value;
      rows = Store.get('Bookings').filter(b => { const d = b.startDate || b.date; return d >= f && d <= t && (stf ? b.status === stf : b.status !== 'Cancelled'); })
        .map(b => Object.assign({ b, customer: Engine.custName(b.customerId) }, Engine.bookingStats(b))).sort((a, b) => String(a.b.startDate || a.b.date).localeCompare(String(b.b.startDate || b.b.date)));
      const byType = {}; rows.forEach(r => { const k = r.b.tripType || 'Other'; byType[k] = byType[k] || { k, n: 0, pax: 0, sales: 0, cost: 0, margin: 0 }; const x = byType[k]; x.n++; x.pax += U.n(r.b.pax); x.sales += r.sales; x.cost += r.cost; x.margin += r.margin; });
      const types = Object.values(byType).map(x => Object.assign(x, { pct: x.sales ? U.r2(x.margin / x.sales * 100) + '%' : '' })).sort((a, b) => b.sales - a.sales);
      const S = U.sum(rows, 'sales'), Cst = U.sum(rows, 'cost'), M = U.sum(rows, 'margin');
      el.querySelector('#rep').innerHTML = repTitle('Booking Profitability', `Travel dates ${U.fdate(f)} to ${U.fdate(t)}`) + `<div class="grid g4" style="margin-bottom:16px">
        <div class="card kpi navy"><div class="lbl">Bookings</div><div class="val">${rows.length}</div><div class="foot">${U.sum(rows, r => U.n(r.b.pax))} travellers</div></div>
        <div class="card kpi accent"><div class="lbl">Sales (excl. GST)</div><div class="val">${U.money(S)}</div></div>
        <div class="card kpi red"><div class="lbl">Supplier costs</div><div class="val">${U.money(Cst)}</div></div>
        <div class="card kpi green"><div class="lbl">Gross margin</div><div class="val">${U.money(M)}</div><div class="foot">${S ? U.r2(M / S * 100) + '%' : ''}</div></div></div>
        <h3 style="margin:4px 0 8px">By type</h3>${simpleTable([{ l: 'Type', k: 'k' }, { l: 'Bookings', r: 1, k: 'n' }, { l: 'Pax', r: 1, k: 'pax' }, { l: 'Sales', r: 1, m: 1, k: 'sales' }, { l: 'Costs', r: 1, m: 1, k: 'cost' }, { l: 'Margin', r: 1, m: 1, k: 'margin' }, { l: 'Margin %', r: 1, k: 'pct' }], types)}
        <h3 style="margin:18px 0 8px">By booking</h3>${simpleTable([{ l: 'Booking', raw: 1, f: r => `<a href="#/booking/${r.b.id}">${U.esc(r.b.number || '')}</a>` }, { l: 'Customer', k: 'customer' }, { l: 'Tour', f: r => r.b.title || r.b.destination || '' }, { l: 'Travel', f: r => U.fdate(r.b.startDate) }, { l: 'Pax', r: 1, f: r => U.n(r.b.pax) || '' },
          { l: 'Sales', r: 1, m: 1, k: 'sales' }, { l: 'Costs', r: 1, m: 1, k: 'cost' }, { l: 'Margin', r: 1, m: 1, k: 'margin' }, { l: '%', r: 1, f: r => r.sales ? r.marginPct + '%' : '' }, { l: 'Collected', r: 1, m: 1, k: 'collected' }, { l: 'To collect', r: 1, m: 1, k: 'toCollect' }],
          rows, { foot: { Booking: 'Total', Sales: U.num(S), Costs: U.num(Cst), Margin: U.num(M), Collected: U.num(U.sum(rows, 'collected')), 'To collect': U.num(U.sum(rows, 'toCollect')) } })}
        <p class="small muted">Sales = taxable value invoiced less credit notes. Costs = supplier bills and expenses tagged to the booking (GST included where ITC is not claimed). Pure-agent air fares and visa fees are excluded from both.</p>`;
    };
    const g = UI.bindRange(el, 'r', draw); el.querySelector('#bst').onchange = () => draw(...g()); draw(...g());
    wire(el, 'Booking profitability', draw, () => [['Booking', 'Customer', 'Tour', 'Type', 'Start', 'End', 'Pax', 'Status', 'Sales', 'Costs', 'Margin', 'Margin %', 'Pure agent billed', 'Pure agent cost', 'Collected', 'To collect'],
      rows.map(r => [r.b.number, r.customer, r.b.title, r.b.tripType, r.b.startDate, r.b.endDate, r.b.pax, r.b.status, r.sales, r.cost, r.margin, r.marginPct, r.reimb, r.paCost, r.collected, r.toCollect])]);
  },
  instalments() {
    const el = reportShell('Advances & Instalments', `<div class="filters"><div class="f"><label>Due up to</label><input type="date" id="asOf" value="${U.addDays(U.today(), 30)}"></div></div>`);
    let rows = [];
    const draw = () => {
      const asOf = el.querySelector('#asOf').value; const today = U.today();
      rows = [];
      Store.get('Bookings').filter(b => b.status === 'Confirmed' || b.status === 'Enquiry').forEach(b => {
        const s = Engine.bookingStats(b);
        instalmentRows(s).filter(x => x.pending > 0.009 && x.date <= asOf).forEach(x => rows.push({ b, customer: Engine.custName(b.customerId), date: x.date, note: x.note, amount: x.amount, pending: x.pending, overdue: x.date < today }));
      });
      rows.sort((a, b) => a.date.localeCompare(b.date));
      el.querySelector('#rep').innerHTML = repTitle('Advances & Instalments Due', `Up to ${U.fdate(asOf)}`) + (rows.length ? simpleTable([{ l: 'Due', raw: 1, f: r => r.overdue ? `<span class="neg">${U.fdate(r.date)}</span>` : U.fdate(r.date) }, { l: 'Booking', raw: 1, f: r => `<a href="#/booking/${r.b.id}">${U.esc(r.b.number || '')}</a>` }, { l: 'Customer', k: 'customer' }, { l: 'Tour', f: r => r.b.title || '' }, { l: 'Departure', f: r => U.fdate(r.b.startDate) }, { l: 'Particulars', k: 'note' }, { l: 'Instalment', r: 1, m: 1, k: 'amount' }, { l: 'Pending', r: 1, m: 1, k: 'pending' }],
        rows, { foot: { Due: 'Total', Pending: U.num(U.sum(rows, 'pending')) } }) : UI.empty('No instalments due', '✅'));
    };
    el.querySelector('#asOf').onchange = draw; draw();
    wire(el, 'Instalments due', draw, () => [['Due', 'Booking', 'Customer', 'Tour', 'Departure', 'Particulars', 'Instalment', 'Pending'], rows.map(r => [r.date, r.b.number, r.customer, r.b.title, r.b.startDate, r.note, r.amount, r.pending])]);
  },
  tcs() {
    const fy = U.fy();
    const el = reportShell('TCS Collected', UI.dateRange('r', fy.start, U.today()));
    let rows = [];
    const draw = (f, t) => {
      rows = Store.get('Invoices').filter(i => i.status === 'Posted' && U.n(i.tcsAmount) && i.date >= f && i.date <= t).sort((a, b) => a.date.localeCompare(b.date)).map(i => {
        const c = Store.find('Customers', i.customerId) || {};
        return { i, name: c.name || '', pan: c.pan || '', value: U.r2(U.n(i.total) - U.n(i.tcsAmount) - U.n(i.roundOff)), rate: U.n(i.tcsRate), tcs: U.n(i.tcsAmount) };
      });
      const noPan = rows.filter(r => !r.pan).length;
      el.querySelector('#rep').innerHTML = repTitle('TCS Collected on Overseas Tour Packages', `${U.fdate(f)} to ${U.fdate(t)}`) + (noPan ? `<div class="alert warn">${noPan} invoice(s) have no buyer PAN. A higher TCS rate applies without PAN; add PAN on the customer.</div>` : '')
        + (rows.length ? simpleTable([{ l: 'Date', f: r => U.fdate(r.i.date) }, { l: 'Invoice', raw: 1, f: r => `<a href="#/invoice/${r.i.id}">${U.esc(r.i.number)}</a>` }, { l: 'Buyer', k: 'name' }, { l: 'PAN', k: 'pan' }, { l: 'Package value', r: 1, m: 1, k: 'value' }, { l: 'Rate', r: 1, f: r => r.rate + '%' }, { l: 'TCS', r: 1, m: 1, k: 'tcs' }],
          rows, { foot: { Date: 'Total', 'Package value': U.num(U.sum(rows, 'value')), TCS: U.num(U.sum(rows, 'tcs')) } }) : UI.empty('No TCS collected in this period'))
        + `<p class="small muted">TCS ledger balance today: ${U.money(-Engine.accBal('acc_tcspay', U.today()))}. Deposit by the 7th of the next month and file Form 27EQ quarterly. Record the deposit as a journal: Dr TCS Payable, Cr Bank.</p>`;
    };
    const g = UI.bindRange(el, 'r', draw); draw(...g());
    wire(el, 'TCS collected', draw, () => [['Date', 'Invoice', 'Buyer', 'PAN', 'Package value', 'Rate', 'TCS'], rows.map(r => [r.i.date, r.i.number, r.name, r.pan, r.value, r.rate, r.tcs])]);
  },
  'customer-revenue'() {
    const fy = U.fy();
    const el = reportShell('Revenue by Customer', UI.dateRange('r', fy.start, U.today()));
    let rows = [];
    const draw = (f, t) => {
      const m = {};
      Store.get('Invoices').filter(i => i.status === 'Posted' && i.date >= f && i.date <= t).forEach(i => { m[i.customerId] = m[i.customerId] || { id: i.customerId, n: 0, taxable: 0, total: 0, cn: 0 }; m[i.customerId].n++; m[i.customerId].taxable += U.n(i.taxable); m[i.customerId].total += U.n(i.total); });
      Store.get('CreditNotes').filter(i => i.status === 'Posted' && i.date >= f && i.date <= t).forEach(i => { m[i.customerId] = m[i.customerId] || { id: i.customerId, n: 0, taxable: 0, total: 0, cn: 0 }; m[i.customerId].cn += U.n(i.taxable); });
      rows = Object.values(m).map(r => ({ ...r, name: Engine.custName(r.id), net: U.r2(r.taxable - r.cn) })).sort((a, b) => b.net - a.net);
      const tot = U.sum(rows, 'net');
      el.querySelector('#rep').innerHTML = repTitle('Revenue by Customer', `${U.fdate(f)} to ${U.fdate(t)}`) + simpleTable([{ l: 'Customer', k: 'name' }, { l: 'Invoices', r: 1, k: 'n' }, { l: 'Taxable billed', r: 1, m: 1, k: 'taxable' }, { l: 'Credit notes', r: 1, m: 1, k: 'cn' }, { l: 'Net revenue', r: 1, m: 1, k: 'net' }, { l: 'Share', r: 1, f: r => tot ? (r.net / tot * 100).toFixed(1) + '%' : '' }], rows, { foot: { Customer: 'Total', 'Net revenue': tot } });
    };
    const g = UI.bindRange(el, 'r', draw); draw(...g());
    wire(el, 'Revenue by customer', draw, () => [['Customer', 'Invoices', 'Taxable', 'Credit notes', 'Net'], rows.map(r => [r.name, r.n, r.taxable, r.cn, r.net])]);
  }
};
Views.report = name => (ReportViews[name] ? ReportViews[name]() : App.notFound());

function agingReport(kind) {
  const isC = kind === 'C';
  const el = reportShell(isC ? 'Receivables Aging' : 'Payables Aging', `<div class="filters"><div class="f"><label>As on</label><input type="date" id="asOf" value="${U.today()}"></div><label class="check"><input type="checkbox" id="det"> Show invoice-wise detail</label></div>`);
  let rows = [];
  const B = Engine.BUCKETS;
  const draw = () => {
    const d = el.querySelector('#asOf').value, det = el.querySelector('#det').checked;
    rows = isC ? Engine.arAging(d) : Engine.apAging(d);
    rows.sort((a, b) => b.total - a.total);
    const foot = { Party: 'Total' }; B.forEach(b => foot[b] = U.sum(rows, b)); foot['Total due'] = U.sum(rows, 'total'); foot[isC ? 'Unapplied credits' : 'Advances'] = U.sum(rows, isC ? 'credits' : 'advances'); foot['Net balance'] = U.sum(rows, 'balance');
    let html = simpleTable([{ l: 'Party', raw: 1, f: r => `<a href="#/${isC ? 'customer' : 'vendor'}/${r.id}">${U.esc(r.name)}</a>` }, ...B.map(b => ({ l: b, r: 1, m: 1, k: b })), { l: 'Total due', r: 1, m: 1, k: 'total' }, { l: isC ? 'Unapplied credits' : 'Advances', r: 1, m: 1, k: isC ? 'credits' : 'advances' }, { l: 'Net balance', r: 1, m: 1, k: 'balance' }], rows, { foot });
    if (det) {
      const docs = rows.flatMap(r => (isC ? Engine.openDocsForCustomer(r.id, d) : Engine.openDocsForVendor(r.id, d)).map(x => ({ ...x, party: r.name, days: x.dueDate ? U.diffDays(x.dueDate, d) : '', bucket: Engine.bucketOf(x.dueDate, d) })));
      html += `<h3 style="margin:18px 0 8px">Document-wise</h3>` + simpleTable([{ l: 'Party', k: 'party' }, { l: 'Document', k: 'number' }, { l: 'Date', f: r => U.fdate(r.date) }, { l: 'Due', f: r => U.fdate(r.dueDate) }, { l: 'Days overdue', r: 1, f: r => r.days > 0 ? r.days : '' }, { l: 'Bucket', k: 'bucket' }, { l: 'Balance', r: 1, m: 1, k: 'balance' }], docs);
    }
    const chartData = B.map(b => U.sum(rows, b));
    el.querySelector('#rep').innerHTML = repTitle(isC ? 'Receivables Aging' : 'Payables Aging', 'as on ' + U.fdate(d)) + `<div class="grid g6" style="margin-bottom:16px">${B.map((b, i) => `<div class="card kpi ${i === 0 ? 'green' : i > 3 ? 'red' : 'accent'}"><div class="lbl">${b === 'Not due' ? 'Not due' : b + ' days'}</div><div class="val" style="font-size:17px">${U.short(chartData[i])}</div></div>`).join('')}</div>` + html;
  };
  el.querySelector('#asOf').onchange = draw; el.querySelector('#det').onchange = draw; draw();
  wire(el, isC ? 'Receivables aging' : 'Payables aging', draw, () => [['Party', ...B, 'Total due', 'Net balance'], rows.map(r => [r.name, ...B.map(b => r[b]), r.total, r.balance])]);
}

function tdsReport(kind) {
  const isC = kind === 'C';
  const fy = U.fy();
  const el = reportShell(isC ? 'TDS Receivable' : 'TDS Payable', UI.dateRange('r', fy.start, fy.end));
  let rows = [];
  const quarter = d => { const m = +d.slice(5, 7); return m >= 4 && m <= 6 ? 'Q1 (Apr–Jun)' : m <= 9 && m >= 7 ? 'Q2 (Jul–Sep)' : m >= 10 ? 'Q3 (Oct–Dec)' : 'Q4 (Jan–Mar)'; };
  const draw = (f, t) => {
    rows = Store.get(isC ? 'Receipts' : 'Payments').filter(r => r.status !== 'Void' && U.n(r.tdsAmount) && r.date >= f && r.date <= t).map(r => {
      const p = isC ? Store.find('Customers', r.customerId) : Store.find('Vendors', r.vendorId);
      return { date: r.date, number: r.number, party: p ? p.name : '', pan: p ? (p.pan || (p.gstin ? p.gstin.slice(2, 12) : '')) : '', section: r.tdsSection, gross: U.n(r.amount) + U.n(r.tdsAmount), tds: U.n(r.tdsAmount), q: quarter(r.date) };
    }).sort((a, b) => a.date.localeCompare(b.date));
    const byQ = U.groupBy(rows, 'q');
    el.querySelector('#rep').innerHTML = repTitle(isC ? 'TDS deducted by customers (receivable)' : 'TDS deducted from vendors (payable)', `${U.fdate(f)} to ${U.fdate(t)}`) +
      `<div class="grid g4" style="margin-bottom:14px">${['Q1 (Apr–Jun)', 'Q2 (Jul–Sep)', 'Q3 (Oct–Dec)', 'Q4 (Jan–Mar)'].map(q => `<div class="card kpi accent"><div class="lbl">${q}</div><div class="val" style="font-size:17px">${U.money(U.sum(byQ.get(q) || [], 'tds'))}</div></div>`).join('')}</div>` +
      simpleTable([{ l: 'Date', f: r => U.fdate(r.date) }, { l: isC ? 'Receipt' : 'Payment', k: 'number' }, { l: isC ? 'Customer (deductor)' : 'Vendor (deductee)', k: 'party' }, { l: 'PAN', k: 'pan' }, { l: 'Section', k: 'section' }, { l: 'Quarter', k: 'q' }, { l: 'Gross settled', r: 1, m: 1, k: 'gross' }, { l: 'TDS', r: 1, m: 1, k: 'tds' }], rows, { foot: { Date: 'Total', 'Gross settled': U.sum(rows, 'gross'), TDS: U.sum(rows, 'tds') } }) +
      `<p class="small muted">${isC ? 'Match this with Form 26AS / AIS. TDS Receivable ledger balance: ' + U.money(Engine.accBal('acc_tdsrec', t)) : 'Deposit by the 7th of next month and file Form 26Q quarterly. TDS Payable ledger balance: ' + U.money(-Engine.accBal('acc_tdspay', t))}</p>`;
  };
  const g = UI.bindRange(el, 'r', draw); draw(...g());
  wire(el, isC ? 'TDS receivable' : 'TDS payable', draw, () => [['Date', 'Voucher', 'Party', 'PAN', 'Section', 'Quarter', 'Gross', 'TDS'], rows.map(r => [r.date, r.number, r.party, r.pan, r.section, r.q, r.gross, r.tds])]);
}

/* =================================== GST =================================== */
function gstPeriodPicker() {
  const t = U.today(); const lm = U.addDays(U.som(t), -1);
  const months = []; for (let i = 0; i < 18; i++) { const m = U.som(U.addMonths(U.som(t), -i)); months.push([m, MONTHS[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4)]); }
  return `<div class="filters"><div class="f"><label>Return period</label><select id="gp">${UI.opts(months, U.som(lm))}</select></div>
    <div class="f"><label>Or custom from</label><input type="date" id="gf" value="${U.som(lm)}"></div><div class="f"><label>To</label><input type="date" id="gt" value="${lm}"></div></div>`;
}
function bindGstPeriod(el, draw) {
  const p = el.querySelector('#gp'), f = el.querySelector('#gf'), t = el.querySelector('#gt');
  p.onchange = () => { f.value = p.value; t.value = U.eom(p.value); draw(f.value, t.value); };
  f.onchange = t.onchange = () => draw(f.value, t.value);
  draw(f.value, t.value);
  return () => [f.value, t.value];
}
Views.gstr1 = () => {
  const el = App.page({ title: 'GSTR-1', sub: 'Outward supplies return', back: 'reports', actions: '<button class="btn" id="json">⬇ JSON for GST portal</button><button class="btn" id="xls">⬇ CSV (all sections)</button>' });
  el.querySelector('#dt').outerHTML = `<div class="card"><div class="card-b">${gstPeriodPicker()}</div></div><div id="g1"></div>`;
  let G, period;
  const draw = (f, t) => {
    period = [f, t]; G = Engine.gstr1(f, t);
    const warn = [];
    if (!Store.settings.gstin) warn.push('Company GSTIN is not set in Settings.');
    G.b2b.forEach(x => { if (!U.validGSTIN(x.ctin)) warn.push(`Invalid customer GSTIN ${x.ctin} on ${x.inum}`); });
    const sumI = (l) => ({ tx: U.sum(l, x => U.sum(x.itms, 'txval')), i: U.sum(l, x => U.sum(x.itms, 'iamt')), c: U.sum(l, x => U.sum(x.itms, 'camt')), s: U.sum(l, x => U.sum(x.itms, 'samt')), v: U.sum(l, 'val') });
    const card = (title, l, n, html) => { const s = Array.isArray(l) && l[0] && l[0].itms ? sumI(l) : { tx: U.sum(l, 'txval'), i: U.sum(l, 'iamt'), c: U.sum(l, 'camt'), s: U.sum(l, 'samt') }; return `<div class="card"><div class="card-h"><h3>${title}</h3><span class="muted small">${n} records · taxable ${U.money(s.tx)} · IGST ${U.money(s.i)} · CGST ${U.money(s.c)} · SGST ${U.money(s.s)}</span></div>${l.length ? html : '<div class="card-b muted small">No records</div>'}</div>`; };
    const docCols = [{ l: 'GSTIN', k: 'ctin' }, { l: 'Party', f: x => (x._cust || {}).name }, { l: 'Number', f: x => x.inum || x.nt_num }, { l: 'Date', f: x => x.idt || x.nt_dt }, { l: 'POS', k: 'pos' }, { l: 'Value', r: 1, m: 1, k: 'val' }, { l: 'Taxable', r: 1, f: x => U.num(U.sum(x.itms, 'txval')) }, { l: 'IGST', r: 1, f: x => U.num(U.sum(x.itms, 'iamt')) }, { l: 'CGST', r: 1, f: x => U.num(U.sum(x.itms, 'camt')) }, { l: 'SGST', r: 1, f: x => U.num(U.sum(x.itms, 'samt')) }];
    const hsnCols = [{ l: 'HSN/SAC', k: 'hsn_sc' }, { l: 'Description', k: 'desc' }, { l: 'UQC', k: 'uqc' }, { l: 'Qty', r: 1, k: 'qty' }, { l: 'Rate', r: 1, k: 'rt' }, { l: 'Taxable', r: 1, m: 1, k: 'txval' }, { l: 'IGST', r: 1, m: 1, k: 'iamt' }, { l: 'CGST', r: 1, m: 1, k: 'camt' }, { l: 'SGST', r: 1, m: 1, k: 'samt' }, { l: 'Total value', r: 1, m: 1, k: 'val' }];
    el.querySelector('#g1').innerHTML = `${warn.map(w => `<div class="alert warn">${U.esc(w)}</div>`).join('')}
      ${card('4A · B2B invoices', G.b2b, G.b2b.length, simpleTable(docCols, G.b2b))}
      ${card('5 · B2C Large (inter-state > ₹1 lakh)', G.b2cl, G.b2cl.length, simpleTable(docCols.slice(1), G.b2cl))}
      ${card('7 · B2C Small (summary)', G.b2cs, G.b2cs.length, simpleTable([{ l: 'Type', k: 'sply_ty' }, { l: 'POS', f: x => stateLabel(x.pos) }, { l: 'Rate', r: 1, k: 'rt' }, { l: 'Taxable', r: 1, m: 1, k: 'txval' }, { l: 'IGST', r: 1, m: 1, k: 'iamt' }, { l: 'CGST', r: 1, m: 1, k: 'camt' }, { l: 'SGST', r: 1, m: 1, k: 'samt' }], G.b2cs))}
      ${card('6A · Exports', G.exp, G.exp.length, simpleTable(docCols.slice(1).concat([{ l: 'Type', k: 'exp_typ' }]), G.exp))}
      ${card('9B · Credit notes — registered (CDNR)', G.cdnr, G.cdnr.length, simpleTable(docCols, G.cdnr))}
      ${card('9B · Credit notes — unregistered (CDNUR)', G.cdnur, G.cdnur.length, simpleTable(docCols.slice(1), G.cdnur))}
      ${card('12 · HSN summary — B2B', G.hsnB2B, G.hsnB2B.length, simpleTable(hsnCols, G.hsnB2B))}
      ${card('12 · HSN summary — B2C', G.hsnB2C, G.hsnB2C.length, simpleTable(hsnCols, G.hsnB2C))}
      <div class="card"><div class="card-h"><h3>13 · Documents issued</h3></div>${simpleTable([{ l: 'Nature', k: 'doc_typ' }, { l: 'From', k: 'from' }, { l: 'To', k: 'to' }, { l: 'Total', r: 1, k: 'totnum' }, { l: 'Cancelled', r: 1, k: 'cancel' }, { l: 'Net issued', r: 1, f: d => d.totnum - d.cancel }], G.docs)}</div>
      <div class="alert info">Before filing, import the JSON into the GST portal / offline tool and review each table. Validate HSN/SAC codes and UQC as per your consultant's advice.</div>`;
  };
  bindGstPeriod(el, draw);
  el.querySelector('#json').onclick = () => { if (!Store.settings.gstin) return UI.toast('Set your GSTIN in Settings first', 'err'); const j = Engine.gstr1Json(G, period[0]); U.download(`GSTR1_${j.gstin}_${j.fp}.json`, JSON.stringify(j, null, 1), 'application/json'); };
  el.querySelector('#xls').onclick = () => {
    const rows = [];
    const push = (sec, list, f) => list.forEach(x => rows.push([sec, ...f(x)]));
    const inv = x => [x.ctin || '', (x._cust || {}).name || '', x.inum || x.nt_num, x.idt || x.nt_dt, x.pos, x.val, U.sum(x.itms, 'txval'), U.sum(x.itms, 'iamt'), U.sum(x.itms, 'camt'), U.sum(x.itms, 'samt'), x.itms.map(i => i.rt + '%').join(' ')];
    push('B2B', G.b2b, inv); push('B2CL', G.b2cl, inv); push('EXP', G.exp, inv); push('CDNR', G.cdnr, inv); push('CDNUR', G.cdnur, inv);
    push('B2CS', G.b2cs, x => ['', x.sply_ty, '', '', x.pos, '', x.txval, x.iamt, x.camt, x.samt, x.rt + '%']);
    push('HSN-B2B', G.hsnB2B, h => [h.hsn_sc, h.desc, h.uqc, h.qty, '', h.val, h.txval, h.iamt, h.camt, h.samt, h.rt + '%']);
    push('HSN-B2C', G.hsnB2C, h => [h.hsn_sc, h.desc, h.uqc, h.qty, '', h.val, h.txval, h.iamt, h.camt, h.samt, h.rt + '%']);
    U.download(`GSTR1-${period[0]}.csv`, U.toCSV(['Section', 'GSTIN/HSN', 'Name/Desc', 'Number/UQC', 'Date/Qty', 'POS', 'Value', 'Taxable', 'IGST', 'CGST', 'SGST', 'Rate'], rows));
  };
};
Views.gstr3b = () => {
  const el = App.page({ title: 'GSTR-3B', sub: 'Monthly summary return with ITC utilisation', back: 'reports', actions: '<button class="btn" id="pr">🖨 Print</button>' });
  el.querySelector('#dt').outerHTML = `<div class="card"><div class="card-b">${gstPeriodPicker()}</div></div><div class="card" id="g3"></div>`;
  const draw = (f, t) => {
    const R = Engine.gstr3b(f, t);
    const r4 = (l, o) => `<tr><td>${l}</td><td class="r">${o.txval !== undefined ? U.num(o.txval) : ''}</td><td class="r">${U.num(o.iamt)}</td><td class="r">${U.num(o.camt)}</td><td class="r">${U.num(o.samt)}</td><td class="r">0.00</td></tr>`;
    const tblH = c => `<thead><tr><th>${c}</th><th class="r">Taxable value</th><th class="r">IGST</th><th class="r">CGST</th><th class="r">SGST/UTGST</th><th class="r">Cess</th></tr></thead>`;
    const netItc = { iamt: R.itc.other.iamt + R.itc.rcm.iamt, camt: R.itc.other.camt + R.itc.rcm.camt, samt: R.itc.other.samt + R.itc.rcm.samt };
    el.querySelector('#g3').innerHTML = `<div class="card-b">${repTitle('GSTR-3B summary', `${U.fdate(f)} to ${U.fdate(t)} · GSTIN ${U.esc(Store.settings.gstin || '—')}`)}
      <h3 style="margin:8px 0">3.1 Outward and inward supplies liable to reverse charge</h3><div class="tbl-wrap"><table class="tbl">${tblH('Nature of supplies')}<tbody>
      ${r4('(a) Outward taxable supplies (other than zero rated, nil rated and exempted)', R.out.a)}${r4('(b) Outward taxable supplies (zero rated)', R.out.b)}
      ${r4('(c) Other outward supplies (nil rated, exempted)', { txval: 0, iamt: 0, camt: 0, samt: 0 })}${r4('(d) Inward supplies (liable to reverse charge)', R.out.d)}${r4('(e) Non-GST outward supplies', { txval: 0, iamt: 0, camt: 0, samt: 0 })}</tbody></table></div>
      <h3 style="margin:18px 0 8px">3.2 Inter-state supplies to unregistered persons</h3>${R.interUnreg.length ? simpleTable([{ l: 'Place of supply', f: x => stateLabel(x.pos) }, { l: 'Taxable value', r: 1, m: 1, k: 'txval' }, { l: 'IGST', r: 1, m: 1, k: 'iamt' }], R.interUnreg) : '<p class="muted small">None</p>'}
      <h3 style="margin:18px 0 8px">4. Eligible ITC</h3><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Details</th><th class="r">IGST</th><th class="r">CGST</th><th class="r">SGST</th><th class="r">Cess</th></tr></thead><tbody>
      <tr class="grp"><td colspan="5">(A) ITC available</td></tr>
      <tr><td class="ind1">(3) Inward supplies liable to reverse charge</td><td class="r">${U.num(R.itc.rcm.iamt)}</td><td class="r">${U.num(R.itc.rcm.camt)}</td><td class="r">${U.num(R.itc.rcm.samt)}</td><td class="r">0.00</td></tr>
      <tr><td class="ind1">(5) All other ITC</td><td class="r">${U.num(R.itc.other.iamt)}</td><td class="r">${U.num(R.itc.other.camt)}</td><td class="r">${U.num(R.itc.other.samt)}</td><td class="r">0.00</td></tr>
      <tr class="grp"><td>(C) Net ITC available</td><td class="r">${U.num(netItc.iamt)}</td><td class="r">${U.num(netItc.camt)}</td><td class="r">${U.num(netItc.samt)}</td><td class="r">0.00</td></tr>
      <tr class="grp"><td colspan="5">(D) Ineligible ITC (not claimed)</td></tr><tr><td class="ind1">Blocked / ineligible</td><td class="r">${U.num(R.itc.inel.iamt)}</td><td class="r">${U.num(R.itc.inel.camt)}</td><td class="r">${U.num(R.itc.inel.samt)}</td><td class="r">0.00</td></tr></tbody></table></div>
      <h3 style="margin:18px 0 8px">6.1 Payment of tax (suggested set-off)</h3><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Tax</th><th class="r">Liability</th><th class="r">Paid via IGST ITC</th><th class="r">Paid via CGST ITC</th><th class="r">Paid via SGST ITC</th><th class="r">Payable in cash</th><th class="r">ITC carried forward</th></tr></thead><tbody>
      <tr><td>IGST</td><td class="r">${U.num(R.liab.i)}</td><td class="r">${U.num(R.use.iI)}</td><td class="r">${U.num(R.use.cI)}</td><td class="r">${U.num(R.use.sI)}</td><td class="r"><b>${U.num(R.cash.i)}</b></td><td class="r">${U.num(R.carry.i)}</td></tr>
      <tr><td>CGST</td><td class="r">${U.num(R.liab.c)}</td><td class="r">${U.num(R.use.iC)}</td><td class="r">${U.num(R.use.cC)}</td><td class="r">—</td><td class="r"><b>${U.num(R.cash.c)}</b></td><td class="r">${U.num(R.carry.c)}</td></tr>
      <tr><td>SGST</td><td class="r">${U.num(R.liab.s)}</td><td class="r">${U.num(R.use.iS)}</td><td class="r">—</td><td class="r">${U.num(R.use.sS)}</td><td class="r"><b>${U.num(R.cash.s)}</b></td><td class="r">${U.num(R.carry.s)}</td></tr></tbody>
      <tfoot><tr><td>Total cash payable</td><td></td><td></td><td></td><td></td><td class="r">${U.money(R.cash.i + R.cash.c + R.cash.s)}</td><td></td></tr></tfoot></table></div>
      <p class="small muted">Reverse-charge tax is always paid in cash. ITC is set off in the order prescribed under Sections 49, 49A and 49B. Verify your ITC against GSTR-2B before filing and add any brought-forward ITC from the electronic credit ledger.</p></div>`;
  };
  bindGstPeriod(el, draw);
  el.querySelector('#pr').onclick = () => printReport(el.querySelector('#g3').innerHTML, 'GSTR-3B');
};
Views.itc = () => {
  const el = App.page({ title: 'ITC register & GSTR-2B reconciliation', back: 'reports', actions: Store.can('write') ? '<button class="btn" id="imp">⬆ Import GSTR-2B (CSV)</button>' : '' });
  el.querySelector('#dt').outerHTML = `<div class="card"><div class="card-b">${gstPeriodPicker()}</div></div><div class="card" id="it"></div><div id="rec"></div>`;
  let period;
  const draw = (f, t) => {
    period = [f, t];
    const rows = [
      ...Store.get('Bills').filter(b => b.status === 'Posted' && b.date >= f && b.date <= t).map(b => { const v = Store.find('Vendors', b.vendorId) || {}; const ls = Engine.ctx().billLinesBy.get(b.id) || []; const el2 = ls.filter(l => l.itcEligible !== 'N'); return { id: b.id, kind: 'Bill', date: b.date, no: b.vendorBillNo, party: v.name, gstin: v.gstin || '', taxable: b.taxable, igst: U.sum(el2, 'igst'), cgst: U.sum(el2, 'cgst'), sgst: U.sum(el2, 'sgst'), rcm: b.reverseCharge === 'Y', matched: b.gstr2bMatched === 'Y' }; }),
      ...Store.get('Expenses').filter(e => e.status !== 'Void' && e.itcEligible === 'Y' && e.date >= f && e.date <= t).map(e => ({ id: e.id, kind: 'Expense', date: e.date, no: e.vendorInvoiceNo || e.number, party: e.payee, gstin: e.gstin, taxable: e.taxable, igst: e.igst, cgst: e.cgst, sgst: e.sgst, rcm: false, matched: null }))];
    new DataTable(el.querySelector('#it'), {
      rows, exportName: 'itc-register', pageSize: 100,
      columns: [{ key: 'date', label: 'Date', fmt: 'date' }, { key: 'no', label: 'Supplier invoice' }, { key: 'party', label: 'Supplier' }, { key: 'gstin', label: 'GSTIN' },
        { key: 'taxable', label: 'Taxable', align: 'r', fmt: 'money', sum: true }, { key: 'igst', label: 'IGST', align: 'r', fmt: 'money', sum: true }, { key: 'cgst', label: 'CGST', align: 'r', fmt: 'money', sum: true }, { key: 'sgst', label: 'SGST', align: 'r', fmt: 'money', sum: true },
        { key: 'matched', label: 'In GSTR-2B', render: r => r.kind !== 'Bill' ? '<span class="muted small">n/a</span>' : (r.matched ? UI.badge('Matched') : UI.badge('Pending')) + (r.rcm ? ' <span class="badge blue">RCM</span>' : '') }],
      onRow: r => App.go(r.kind === 'Bill' ? 'bill/' + r.id : 'expense/' + r.id)
    });
  };
  bindGstPeriod(el, draw);
  const imp = el.querySelector('#imp');
  if (imp) imp.onclick = () => UI.modal({
    title: 'Import GSTR-2B', size: 'lg',
    body: `<p style="margin-top:0">Download GSTR-2B from the GST portal (Excel), open the <b>B2B</b> sheet, delete the title rows above the column headers and save it as CSV. Required columns: <i>GSTIN of supplier</i>, <i>Invoice number</i>, <i>Taxable Value</i>, <i>Integrated Tax</i>, <i>Central Tax</i>, <i>State/UT Tax</i>.</p><input type="file" id="f2b" accept=".csv">`,
    buttons: [{ label: 'Cancel' }, {
      label: 'Reconcile', cls: 'btn-primary', onClick: async m => {
        const file = m.querySelector('#f2b').files[0]; if (!file) { UI.toast('Choose the CSV file', 'err'); return false; }
        const data = U.parseCSV(await file.text());
        const hi = data.findIndex(r => r.some(c => /gstin/i.test(c)) && r.some(c => /invoice/i.test(c)));
        if (hi < 0) { UI.toast('Could not find the header row with GSTIN and Invoice columns', 'err'); return false; }
        const h = data[hi].map(x => x.toLowerCase());
        const col = re => h.findIndex(x => re.test(x));
        const cG = col(/gstin/), cN = col(/invoice\s*(number|no)/), cT = col(/taxable/), cI = col(/integrated/), cC = col(/central/), cS = col(/state/);
        const norm = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
        const twoB = data.slice(hi + 1).filter(r => r[cG]).map(r => ({ gstin: r[cG].trim().toUpperCase(), no: r[cN], key: norm(r[cG]) + '|' + norm(r[cN]), tx: U.n(r[cT]), tax: U.n(r[cI]) + U.n(r[cC]) + U.n(r[cS]) }));
        const bills = Store.get('Bills').filter(b => b.status === 'Posted' && b.date >= U.addDays(period[0], -365) && b.date <= period[1]);
        const bmap = new Map(bills.map(b => { const v = Store.find('Vendors', b.vendorId) || {}; return [norm(v.gstin) + '|' + norm(b.vendorBillNo), b]; }));
        const matched = [], mismatch = [], missingBooks = [], ops = [];
        twoB.forEach(x => {
          const b = bmap.get(x.key);
          if (!b) { missingBooks.push(x); return; }
          const tax = U.n(b.cgst) + U.n(b.sgst) + U.n(b.igst);
          if (Math.abs(tax - x.tax) > 1 || Math.abs(U.n(b.taxable) - x.tx) > 1) mismatch.push({ ...x, books: tax, booksTx: b.taxable });
          else { matched.push(x); if (b.gstr2bMatched !== 'Y') ops.push(Store.up('Bills', Object.assign({}, b, { gstr2bMatched: 'Y' }))); }
          bmap.delete(x.key);
        });
        const missing2b = [...bmap.values()].filter(b => b.date >= period[0] && b.gstr2bMatched !== 'Y');
        if (ops.length) await UI.run(() => Store.commit(ops));
        const rec = el.querySelector('#rec');
        rec.innerHTML = `<div class="card"><div class="card-h"><h3>Reconciliation result</h3><span class="muted small">${matched.length} matched · ${mismatch.length} value mismatch · ${missingBooks.length} in 2B not in books · ${missing2b.length} in books not in 2B</span></div>
          ${mismatch.length ? '<div class="card-b"><b>Value mismatch</b></div>' + simpleTable([{ l: 'GSTIN', k: 'gstin' }, { l: 'Invoice', k: 'no' }, { l: '2B taxable', r: 1, m: 1, k: 'tx' }, { l: 'Books taxable', r: 1, m: 1, k: 'booksTx' }, { l: '2B tax', r: 1, m: 1, k: 'tax' }, { l: 'Books tax', r: 1, m: 1, k: 'books' }], mismatch) : ''}
          ${missingBooks.length ? '<div class="card-b"><b>In GSTR-2B but not recorded in books</b></div>' + simpleTable([{ l: 'GSTIN', k: 'gstin' }, { l: 'Invoice', k: 'no' }, { l: 'Taxable', r: 1, m: 1, k: 'tx' }, { l: 'Tax', r: 1, m: 1, k: 'tax' }], missingBooks) : ''}
          ${missing2b.length ? '<div class="card-b"><b>In books but not in GSTR-2B (follow up with supplier; ITC at risk)</b></div>' + simpleTable([{ l: 'Supplier', f: b => Engine.vendName(b.vendorId) }, { l: 'Invoice', k: 'vendorBillNo' }, { l: 'Date', f: b => U.fdate(b.date) }, { l: 'Tax', r: 1, f: b => U.num(U.n(b.cgst) + U.n(b.sgst) + U.n(b.igst)) }], missing2b) : ''}</div>`;
        draw(...period);
      }
    }]
  });
};
