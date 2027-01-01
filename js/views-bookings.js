/* Jetsup Books — Bookings / tour files: travellers, instalment schedule, collections and profitability */
'use strict';

const BOOKING_FIELDS = () => [
  { t: 'sec', l: 'Booking' },
  { k: 'customerId', l: 'Customer', t: 'select', opts: Opt.customers, blank: 'Select customer', req: true, c: 'c6' },
  { k: 'date', l: 'Booking date', t: 'date', req: true, c: 'c3', def: U.today() },
  { k: 'status', l: 'Status', t: 'select', opts: BOOKING_STATUS, def: 'Confirmed', c: 'c3' },
  { k: 'title', l: 'Tour / booking name', req: true, c: 'c6', ph: 'e.g. Acme sales incentive — Bali 4N/5D' },
  { k: 'tripType', l: 'Type', t: 'select', opts: TRIP_TYPES, def: 'Domestic tour', c: 'c3' },
  { k: 'overseas', l: 'Overseas travel', t: 'yn', def: 'N', c: 'c3' },
  { k: 'destination', l: 'Destination(s)', c: 'c6' },
  { k: 'startDate', l: 'Departure / start', t: 'date', c: 'c3' }, { k: 'endDate', l: 'Return / end', t: 'date', c: 'c3' },
  { k: 'pax', l: 'No. of travellers (pax)', t: 'number', c: 'c3' },
  { k: 'gstScheme', l: 'GST scheme', t: 'select', opts: GST_SCHEMES, def: Store.settings.defaultGstScheme || 'TOUR5', c: 'c5' },
  { k: 'packageValue', l: 'Agreed package value ₹ (incl. GST)', t: 'number', c: 'c4', hint: 'Used for the payment schedule and balance to collect' },
  { k: 'reference', l: 'Customer PO / reference', c: 'c4' },
  { k: 'travellers', l: 'Traveller names', t: 'textarea', c: 'c8', ph: 'One per line (name as per passport for international trips)' },
  { k: 'notes', l: 'Internal notes (hotels, flights, inclusions)', t: 'textarea', c: 'c12' }
];

function scheduleEditorHtml(rows) {
  return `<div class="card-h" style="padding:14px 0 8px;border:0"><h3>Payment schedule (advances & instalments)</h3><div class="actions">
      <button type="button" class="btn btn-sm" data-sug>Suggest: 30% now, balance 21 days before departure</button><button type="button" class="btn btn-sm" data-addi>+ Instalment</button></div></div>
    <div class="tbl-wrap"><table class="lines"><thead><tr><th>Due date</th><th>Amount ₹</th><th>Note</th><th></th></tr></thead><tbody>
    ${rows.map((r, i) => `<tr><td><input type="date" data-i="${i}" data-k="date" value="${r.date || ''}"></td><td><input type="number" step="any" data-i="${i}" data-k="amount" value="${r.amount || ''}"></td>
      <td><input data-i="${i}" data-k="note" value="${U.esc(r.note || '')}"></td><td><button type="button" class="del" data-deli="${i}">×</button></td></tr>`).join('') || '<tr><td colspan="4" class="muted small">No schedule. Add instalments to track advances and get reminders.</td></tr>'}
    </tbody></table></div><div class="small muted" data-schsum style="margin-top:6px"></div>`;
}

async function editBooking(rec = {}) {
  let rows = Engine.schedule(rec).map(x => Object.assign({}, x));
  const mount = el => {
    (el.querySelector('.form') || el.querySelector('.modal-b')).insertAdjacentHTML('afterend', '<div data-sched></div>');
    const box = el.querySelector('[data-sched]');
    const sync = () => UI.$$('[data-i]', box).forEach(inp => { rows[+inp.dataset.i][inp.dataset.k] = inp.dataset.k === 'amount' ? U.n(inp.value) : inp.value; });
    const sum = () => { const pv = U.n(el.querySelector('[name=packageValue]').value); const t = U.sum(rows, r => U.n(r.amount)); box.querySelector('[data-schsum]').innerHTML = rows.length ? `Scheduled ${U.money(t)}${pv ? ` of package ${U.money(pv)}${Math.abs(pv - t) > 0.5 ? ` · <span class="neg">difference ${U.money(pv - t)}</span>` : ' ✓'}` : ''}` : ''; };
    const draw = () => {
      box.innerHTML = scheduleEditorHtml(rows);
      UI.$$('[data-i]', box).forEach(inp => inp.oninput = () => { sync(); sum(); });
      UI.$$('[data-deli]', box).forEach(b => b.onclick = () => { sync(); rows.splice(+b.dataset.deli, 1); draw(); });
      box.querySelector('[data-addi]').onclick = () => { sync(); rows.push({ date: rows.length ? '' : U.today(), amount: '', note: rows.length ? 'Instalment' : 'Advance' }); draw(); };
      box.querySelector('[data-sug]').onclick = () => {
        const pv = U.n(el.querySelector('[name=packageValue]').value), sd = el.querySelector('[name=startDate]').value;
        if (!pv || !sd) return UI.toast('Enter the package value and departure date first', 'err');
        const adv = U.r2(Math.round(pv * 0.3)); const bal = U.addDays(sd, -21);
        rows = [{ date: U.today(), amount: adv, note: 'Advance to confirm booking (30%)' }, { date: bal < U.today() ? U.today() : bal, amount: U.r2(pv - adv), note: 'Balance before departure' }];
        draw();
      };
      sum();
    };
    draw();
    el.querySelector('[name=packageValue]').addEventListener('input', sum);
    const tt = el.querySelector('[name=tripType]'), ov = el.querySelector('[name=overseas]');
    tt.addEventListener('change', () => { if (tt.value === 'International tour') ov.value = 'Y'; });
    el._sync = sync;
  };
  return editRecord({
    table: 'Bookings', title: rec.id ? `Edit booking ${rec.number || ''}` : 'New booking / tour file', fields: BOOKING_FIELDS(), rec, onOpen: mount,
    prepare: (r, el) => {
      el._sync();
      if (r.endDate && r.startDate && r.endDate < r.startDate) { UI.toast('Return date is before departure', 'err'); return null; }
      const sch = rows.filter(x => x.date && U.n(x.amount) > 0).map(x => ({ date: x.date, amount: U.r2(U.n(x.amount)), note: x.note || '' })).sort((a, b) => a.date.localeCompare(b.date));
      r.schedule = sch.length ? JSON.stringify(sch) : '';
      r.pax = U.n(r.pax); r.packageValue = U.n(r.packageValue);
      return r;
    }
  });
}

function bookingsTable(container, rows, compact, custId) {
  const data = rows.map(b => Object.assign({}, b, { _s: Engine.bookingStats(b) }));
  return new DataTable(container, {
    rows: data, exportName: 'bookings', search: !compact, sortKey: 'startDate', sortDir: -1,
    toolbar: Store.can('write') ? `<button class="btn btn-sm btn-primary" data-newbk>+ New booking</button>` : '',
    filters: compact ? [] : [{ key: 'status', label: 'All statuses', options: BOOKING_STATUS, fn: (r, v) => r.status === v }, { key: 'tripType', label: 'All types', options: TRIP_TYPES, fn: (r, v) => r.tripType === v }],
    columns: [
      { key: 'number', label: 'Booking', render: r => `<b>${U.esc(r.number || '—')}</b><div class="small muted">${U.esc(r.tripType || '')}${r.overseas === 'Y' ? ' · overseas' : ''}</div>` },
      ...(compact ? [] : [{ key: 'customer', label: 'Customer', value: r => Engine.custName(r.customerId) }]),
      { key: 'title', label: 'Tour', render: r => `${U.esc(r.title || '')}<div class="small muted">${U.esc(r.destination || '')}</div>` },
      { key: 'startDate', label: 'Travel', value: r => r.startDate || '', render: r => r.startDate ? `${U.fdate(r.startDate)}${r.endDate ? ' – ' + U.fdate(r.endDate) : ''}` : '—' },
      { key: 'pax', label: 'Pax', align: 'r' },
      { key: 'billed', label: 'Invoiced', align: 'r', sum: true, value: r => r._s.billed, fmt: 'money' },
      { key: 'collected', label: 'Collected', align: 'r', sum: true, value: r => r._s.collected, fmt: 'money' },
      { key: 'margin', label: 'Margin', align: 'r', sum: true, value: r => r._s.margin, render: r => r._s.sales ? `${U.num(r._s.margin)}<div class="small ${r._s.margin < 0 ? 'neg' : 'muted'}">${r._s.marginPct}%</div>` : '—' },
      { key: 'status', label: 'Status', render: r => UI.badge(r.status) + (r._s.overdueInst > 0 ? `<div class="small neg">${U.money(r._s.overdueInst)} instalment due</div>` : '') }
    ],
    onRow: r => App.go('booking/' + r.id),
    afterRender: el => { const b = el.querySelector('[data-newbk]'); if (b) b.onclick = async () => { const x = await editBooking(custId ? { customerId: custId } : {}); if (x) App.go('booking/' + x.id); }; }
  });
}

Views.bookings = () => {
  const el = App.page({ title: 'Bookings & tours', sub: 'Tour files: travellers, payment schedule, supplier costs and margin', actions: Store.can('write') ? '<button class="btn btn-primary" id="new">+ New booking</button>' : '' });
  const all = Store.get('Bookings'); const today = U.today(); const fy = U.fy();
  const upcoming = all.filter(b => b.status === 'Confirmed' && b.startDate >= today && b.startDate <= U.addDays(today, 30));
  const due = Engine.instalmentsDue(today);
  const fyB = all.filter(b => b.status !== 'Cancelled' && (b.startDate || b.date) >= fy.start);
  const st = fyB.map(b => Engine.bookingStats(b)); const sales = U.sum(st, 'sales'), margin = U.sum(st, 'margin');
  el.querySelector('#dt').insertAdjacentHTML('beforebegin', `<div class="grid g4" style="margin-bottom:16px">
    <div class="card kpi navy"><div class="lbl">Departures in next 30 days</div><div class="val">${upcoming.length}</div><div class="foot">${U.sum(upcoming, b => U.n(b.pax))} travellers</div></div>
    <div class="card kpi red"><div class="lbl">Instalments due, not received</div><div class="val">${U.money(U.sum(due, 'pending'))}</div><div class="foot">${due.length} booking(s)</div></div>
    <div class="card kpi accent"><div class="lbl">Sales ${fy.label} (excl. GST)</div><div class="val">${U.money(sales)}</div><div class="foot">${fyB.length} booking(s)</div></div>
    <div class="card kpi green"><div class="lbl">Gross margin ${fy.label}</div><div class="val">${U.money(margin)}</div><div class="foot">${sales ? U.r2(margin / sales * 100) + '% of sales' : '&nbsp;'}</div></div></div>`);
  bookingsTable(el.querySelector('#dt'), all, false);
  const n = el.querySelector('#new'); if (n) n.onclick = async () => { const b = await editBooking({}); if (b) App.go('booking/' + b.id); };
};

function instalmentRows(s) {
  let left = s.collected; const today = U.today();
  return s.schedule.map((x, i) => {
    const paid = U.r2(Math.min(Math.max(left, 0), x.amount)); left = U.r2(left - x.amount);
    const status = paid >= x.amount - 0.009 ? 'Paid' : x.date < today ? 'Overdue' : paid > 0 ? 'Partially Paid' : 'Unpaid';
    return Object.assign({ no: i + 1, paid, pending: U.r2(x.amount - paid), status }, x);
  });
}

Views.booking = id => {
  const b = Store.find('Bookings', id); if (!b) return App.notFound();
  const c = Store.find('Customers', b.customerId) || {};
  const s = Engine.bookingStats(b);
  const w = Store.can('write');
  const invs = Store.get('Invoices').filter(i => i.bookingId === id);
  const rcpts = Store.get('Receipts').filter(r => r.bookingId === id);
  const bills = Store.get('Bills').filter(x => x.bookingId === id);
  const exps = Store.get('Expenses').filter(x => x.bookingId === id && x.status !== 'Void');
  const cns = Store.get('CreditNotes').filter(x => x.bookingId === id);
  const el = App.page({
    title: `${U.esc(b.number || 'Booking')} · ${U.esc(b.title || '')}`, sub: `<a href="#/customer/${c.id}">${U.esc(c.name || '')}</a> · ${U.esc(b.destination || '')}${b.startDate ? ' · ' + U.fdate(b.startDate) + (b.endDate ? ' – ' + U.fdate(b.endDate) : '') : ''}`, back: 'bookings',
    actions: `${UI.badge(b.status)}${s.schedule.length ? '<button class="btn" id="psch">🖨 Payment schedule</button>' : ''}${w ? `${UI.dropdown('<button class="btn">More ▾</button>', [['edit', 'Edit booking'], ...(s.schedule.length ? [['mail', 'Email payment schedule']] : []), ['bill', 'Add supplier bill'], ['exp', 'Add expense'], ['cn', 'Credit note (cancellation)'], '-',
      ...BOOKING_STATUS.filter(x => x !== b.status).map(x => ['st:' + x, 'Mark as ' + x]), '-', ['del', 'Delete booking']])}
      <button class="btn" id="rcpt">Record advance / payment</button><a class="btn btn-primary" href="#/invoice/new?booking=${id}">+ Invoice</a>` : ''}`
  });
  const paWarn = Math.abs(s.paGap) > 1 ? `<div class="alert warn">Pure-agent reimbursements billed (${U.money(s.reimb)}) differ from pure-agent costs booked (${U.money(s.paCost)}) by ${U.money(s.paGap)}. Air fares and visa fees should be recovered at actual cost.</div>` : '';
  const inst = instalmentRows(s);
  el.querySelector('#dt').outerHTML = `${paWarn}${s.overdueInst > 0 ? `<div class="alert err">${U.money(s.overdueInst)} of scheduled payments is overdue.</div>` : ''}
    <div class="grid g4" style="margin-bottom:16px">
      <div class="card kpi navy"><div class="lbl">Package value</div><div class="val">${U.money(s.contract)}</div><div class="foot">Invoiced ${U.money(s.billed)}</div></div>
      <div class="card kpi green"><div class="lbl">Collected</div><div class="val">${U.money(s.collected)}</div><div class="foot">To collect ${U.money(s.toCollect)}</div></div>
      <div class="card kpi red"><div class="lbl">Supplier costs</div><div class="val">${U.money(s.cost)}</div><div class="foot">+ ${U.money(s.paCost)} pure-agent (air / visa)</div></div>
      <div class="card kpi accent"><div class="lbl">Gross margin</div><div class="val ${s.margin < 0 ? 'neg' : ''}">${U.money(s.margin)}</div><div class="foot">${s.sales ? s.marginPct + '% of sales ' + U.money(s.sales) : 'No sales invoiced yet'}</div></div></div>
    <div class="grid g2">
      <div class="card"><div class="card-h"><h3>Tour details</h3></div><div class="card-b kv">
        <div class="k">Type</div><div>${U.esc(b.tripType || '')}${b.overseas === 'Y' ? ' · overseas' : ''}</div>
        <div class="k">GST scheme</div><div>${U.esc((GST_SCHEMES.find(x => x[0] === b.gstScheme) || [, ''])[1])}</div>
        <div class="k">Travellers</div><div style="white-space:pre-line">${U.n(b.pax) ? b.pax + ' pax' : ''}${b.travellers ? '\n' + U.esc(b.travellers) : ''}</div>
        <div class="k">Reference</div><div>${U.esc(b.reference || '—')}</div>
        <div class="k">Booked on</div><div>${U.fdate(b.date)}</div>
        ${s.tcs ? `<div class="k">TCS collected</div><div>${U.money(s.tcs)}</div>` : ''}
        <div class="k">Notes</div><div style="white-space:pre-line">${U.esc(b.notes || '—')}</div></div></div>
      <div class="card"><div class="card-h"><h3>Payment schedule</h3></div><div class="card-b" style="padding:0">${inst.length ? simpleTable([{ l: '#', k: 'no' }, { l: 'Due', f: r => U.fdate(r.date) }, { l: 'Note', k: 'note' }, { l: 'Amount', r: 1, m: 1, k: 'amount' }, { l: 'Received', r: 1, m: 1, k: 'paid' }, { l: 'Status', raw: 1, f: r => UI.badge(r.status) }], inst, { foot: { Amount: U.num(U.sum(inst, 'amount')), Received: U.num(U.sum(inst, 'paid')) } }) : UI.empty('No instalment schedule. Edit the booking to add one.', '🗓')}</div></div></div>
    <div class="card"><div class="card-h"><h3>Invoices & credit notes</h3></div><div class="card-b" style="padding:0">${invs.length || cns.length ? simpleTable([{ l: 'Date', f: r => U.fdate(r.date) }, { l: 'Document', raw: 1, f: r => r._cn ? `<a href="#/credit-note/${r.id}">${U.esc(r.number || 'Draft')}</a> (credit note)` : `<a href="#/invoice/${r.id}">${U.esc(r.number || 'Draft')}</a>` }, { l: 'Taxable', r: 1, f: r => U.num((r._cn ? -1 : 1) * U.n(r.taxable)) }, { l: 'GST', r: 1, f: r => U.num((r._cn ? -1 : 1) * (U.n(r.cgst) + U.n(r.sgst) + U.n(r.igst))) }, { l: 'Reimb.', r: 1, f: r => U.num((r._cn ? -1 : 1) * U.n(r.reimbursements)) }, { l: 'TCS', r: 1, f: r => U.num(U.n(r.tcsAmount)) }, { l: 'Total', r: 1, f: r => U.num((r._cn ? -1 : 1) * U.n(r.total)) }, { l: 'Status', raw: 1, f: r => UI.badge(r._cn ? r.status : Engine.invStatus(r)) }], [...invs, ...cns.map(x => Object.assign({ _cn: 1 }, x))].sort((a, b2) => a.date.localeCompare(b2.date))) : UI.empty('Not invoiced yet')}</div></div>
    <div class="grid g2">
      <div class="card"><div class="card-h"><h3>Advances & payments received</h3></div><div class="card-b" style="padding:0">${rcpts.length ? simpleTable([{ l: 'Date', f: r => U.fdate(r.date) }, { l: 'Receipt', raw: 1, f: r => `<a href="#/receipt/${r.id}">${U.esc(r.number)}</a>` }, { l: 'Mode', k: 'mode' }, { l: 'Amount', r: 1, f: r => U.num(U.n(r.amount) + U.n(r.tdsAmount)) }, { l: 'Status', raw: 1, f: r => UI.badge(r.status === 'Void' ? 'Void' : 'Posted') }], rcpts) : UI.empty('No payments yet')}</div></div>
      <div class="card"><div class="card-h"><h3>Supplier costs</h3></div><div class="card-b" style="padding:0">${bills.length || exps.length ? simpleTable([{ l: 'Date', f: r => U.fdate(r.date) }, { l: 'Supplier', raw: 1, f: r => r._e ? U.esc(r.payee || Engine.vendName(r.vendorId) || 'Expense') : `<a href="#/bill/${r.id}">${U.esc(Engine.vendName(r.vendorId))} · ${U.esc(r.vendorBillNo || r.number || '')}</a>` }, { l: 'Taxable', r: 1, m: 1, k: 'taxable' }, { l: 'Total', r: 1, m: 1, k: 'total' }, { l: 'Balance', r: 1, f: r => r._e ? '—' : U.num(r.status === 'Posted' ? Engine.billBalance(r) : 0) }], [...bills, ...exps.map(x => Object.assign({ _e: 1 }, x))].sort((a, b2) => a.date.localeCompare(b2.date))) : UI.empty('No supplier bills linked')}</div></div></div>`;
  const schedDoc = () => Docs.paymentSchedule(b);
  const ps = el.querySelector('#psch'); if (ps) ps.onclick = () => Docs.print(schedDoc, 'Payment schedule ' + (b.number || ''));
  if (!w) return;
  el.querySelector('#rcpt').onclick = () => App.go(`receipt/new?customer=${b.customerId}&booking=${id}`);
  UI.bindDropdowns(el, Object.assign({
    edit: async () => { if (await editBooking(b)) App.refresh(); },
    mail: () => Docs.emailDialog({ to: c.email, cc: c.ccEmail, subject: `Payment schedule — ${b.title || b.number} — ${Store.settings.companyName}`,
      body: `Dear ${c.contactPerson || c.name},\n\nPlease find attached the payment schedule for ${b.title || 'your booking'}${b.startDate ? ` departing ${U.fdate(b.startDate)}` : ''}.\nReceived so far: ${U.money(s.collected)}. Balance: ${U.money(s.toCollect)}${s.next ? `, next instalment of ${U.money(s.next.amount)} due on ${U.fdate(s.next.date)}` : ''}.\n\nRegards,\nAccounts Team\n${Store.settings.companyName}`,
      htmlFn: schedDoc, fileName: `Payment-schedule-${String(b.number || 'booking').replace(/\W+/g, '-')}.pdf`, table: 'Bookings', recordId: id }),
    bill: () => App.go('bill/new?booking=' + id),
    exp: () => editExpense({ bookingId: id }),
    cn: () => { const inv = invs.find(i => i.status === 'Posted'); App.go('credit-note/new?' + (inv ? 'invoice=' + inv.id : 'customer=' + b.customerId)); },
    del: async () => {
      if (invs.length || rcpts.length || bills.length || exps.length || cns.length) return UI.toast('This booking has linked documents. Mark it Cancelled instead.', 'err');
      if (await UI.confirm(`Delete booking <b>${U.esc(b.number || b.title)}</b>?`, { danger: true, ok: 'Delete' })) { await UI.run(() => Store.commit([Store.del('Bookings', id)]), 'Deleted'); App.go('bookings'); }
    }
  }, Object.fromEntries(BOOKING_STATUS.map(x => ['st:' + x, async () => { await UI.run(() => Store.commit([Store.up('Bookings', Object.assign({}, b, { status: x }))]), 'Marked ' + x); App.refresh(); }]))));
};
