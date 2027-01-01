/* Cybersoft Books — accounting engine (double entry postings derived from documents) */
'use strict';

const Engine = (() => {
  let C = null;
  const S = () => Store.settings;
  const T = () => Store.t;
  const n = U.n, r2 = U.r2;
  const OPEN_DATE = '0000-00-00';

  function invalidate() { C = null; }
  function ctx() { if (!C) C = build(); return C; }

  function build() {
    const t = T();
    const ixCache = {};
    const c = {
      ix(tbl) { if (!ixCache[tbl]) { const m = new Map(); (t[tbl] || []).forEach(r => m.set(r.id, r)); ixCache[tbl] = m; } return ixCache[tbl]; }
    };
    c.linesBy = U.groupBy(t.InvoiceLines, 'invoiceId');
    c.cnLinesBy = U.groupBy(t.CreditNoteLines, 'creditNoteId');
    c.billLinesBy = U.groupBy(t.BillLines, 'billId');
    c.jvLinesBy = U.groupBy(t.JournalLines, 'journalId');
    c.allocByTarget = U.groupBy(t.Allocations, 'targetId');
    c.allocBySource = U.groupBy(t.Allocations, 'sourceId');
    c.interestLinesByRef = U.groupBy((t.InvoiceLines || []).filter(l => l.refInvoiceId), 'refInvoiceId');
    c.postings = buildPostings(c);
    c.byAcc = U.groupBy(c.postings, 'a');
    c.byParty = U.groupBy(c.postings.filter(p => p.pid), p => p.pt + ':' + p.pid);
    return c;
  }

  /* ----------------------------- GST helpers ----------------------------- */
  const companyState = () => S().stateCode || '';
  const isIntra = pos => !companyState() || !pos || pos === companyState();

  /** Recalculates line and header totals in place (invoice / credit note / bill). */
  function calcDoc(doc, lines, { purchase = false } = {}) {
    const intra = isIntra(doc.placeOfSupply);
    const zero = !purchase && (doc.gstTreatment === 'SEZ' || doc.gstTreatment === 'Overseas') && doc.lut === 'Y';
    let sub = 0;
    lines.forEach((l, i) => {
      l.lineNo = i + 1;
      l.qty = n(l.qty === '' || l.qty === undefined ? 1 : l.qty); l.rate = n(l.rate);
      const gross = r2(l.qty * l.rate); sub += gross;
      l.taxable = r2(gross * (1 - n(l.discountPct) / 100));
      const rt = zero ? 0 : n(l.gstRate);
      if (intra) { l.cgst = r2(l.taxable * rt / 200); l.sgst = l.cgst; l.igst = 0; } else { l.igst = r2(l.taxable * rt / 100); l.cgst = 0; l.sgst = 0; }
      l.amount = r2(l.taxable + l.cgst + l.sgst + l.igst);
    });
    doc.subTotal = r2(sub);
    doc.taxable = U.sum(lines, 'taxable');
    doc.discount = r2(doc.subTotal - doc.taxable);
    doc.cgst = U.sum(lines, 'cgst'); doc.sgst = U.sum(lines, 'sgst'); doc.igst = U.sum(lines, 'igst');
    const rcm = purchase && doc.reverseCharge === 'Y';
    const raw = r2(doc.taxable + (rcm ? 0 : doc.cgst + doc.sgst + doc.igst));
    doc.roundOff = S().roundOff === 'Y' ? r2(Math.round(raw) - raw) : 0;
    doc.total = r2(raw + doc.roundOff);
    return doc;
  }

  /* ------------------------------ Postings ------------------------------ */
  function itemAccount(c, itemId) { const it = c.ix('Items').get(itemId); return (it && it.incomeAccountId) || 'acc_sales_other'; }

  function buildPostings(c) {
    const P = []; const t = T();
    const add = (d, a, amt, o) => { amt = r2(amt); if (!amt) return; P.push(Object.assign({ d, a, dr: amt > 0 ? amt : 0, cr: amt < 0 ? -amt : 0 }, o)); };
    // Opening balances
    let diff = 0;
    (t.Accounts || []).forEach(a => { const ob = n(a.openingBalance); if (!ob) return; const s = a.openingType === 'Cr' ? -ob : ob; add(OPEN_DATE, a.id, s, { vt: 'Opening', nar: 'Opening balance' }); diff += s; });
    (t.Customers || []).forEach(x => { const ob = n(x.openingBalance); if (!ob) return; const s = x.openingType === 'Cr' ? -ob : ob; add(OPEN_DATE, SYS.debtors, s, { vt: 'Opening', pt: 'C', pid: x.id, vid: 'OB-' + x.id, nar: 'Opening balance' }); diff += s; });
    (t.Vendors || []).forEach(x => { const ob = n(x.openingBalance); if (!ob) return; const s = x.openingType === 'Dr' ? ob : -ob; add(OPEN_DATE, SYS.creditors, s, { vt: 'Opening', pt: 'V', pid: x.id, vid: 'OBV-' + x.id, nar: 'Opening balance' }); diff += s; });
    if (r2(diff)) add(OPEN_DATE, 'acc_obe', -diff, { vt: 'Opening', nar: 'Difference in opening balances' });

    (t.Invoices || []).forEach(d => {
      if (d.status !== 'Posted') return;
      const o = { vt: 'Invoice', vid: d.id, vno: d.number, nar: 'Sales invoice ' + d.number };
      add(d.date, SYS.debtors, d.total, Object.assign({ pt: 'C', pid: d.customerId }, o));
      (c.linesBy.get(d.id) || []).forEach(l => add(d.date, l.accountId || itemAccount(c, l.itemId), -l.taxable, o));
      add(d.date, 'acc_ocgst', -d.cgst, o); add(d.date, 'acc_osgst', -d.sgst, o); add(d.date, 'acc_oigst', -d.igst, o);
      add(d.date, 'acc_roundoff', -d.roundOff, o);
    });
    (t.CreditNotes || []).forEach(d => {
      if (d.status !== 'Posted') return;
      const o = { vt: 'Credit Note', vid: d.id, vno: d.number, nar: 'Credit note ' + d.number };
      add(d.date, SYS.debtors, -d.total, Object.assign({ pt: 'C', pid: d.customerId }, o));
      (c.cnLinesBy.get(d.id) || []).forEach(l => add(d.date, l.accountId || itemAccount(c, l.itemId), l.taxable, o));
      add(d.date, 'acc_ocgst', d.cgst, o); add(d.date, 'acc_osgst', d.sgst, o); add(d.date, 'acc_oigst', d.igst, o);
      add(d.date, 'acc_roundoff', d.roundOff, o);
    });
    (t.Receipts || []).forEach(d => {
      if (d.status === 'Void') return;
      const o = { vt: 'Receipt', vid: d.id, vno: d.number, nar: `Receipt ${d.number}${d.reference ? ' / ' + d.reference : ''}` };
      add(d.date, d.accountId || 'acc_bank', d.amount, o);
      add(d.date, 'acc_tdsrec', d.tdsAmount, o);
      add(d.date, SYS.debtors, -(n(d.amount) + n(d.tdsAmount)), Object.assign({ pt: 'C', pid: d.customerId }, o));
    });
    (t.Bills || []).forEach(d => {
      if (d.status !== 'Posted') return;
      const o = { vt: 'Bill', vid: d.id, vno: d.number, nar: `Purchase bill ${d.vendorBillNo || d.number}` };
      const rcm = d.reverseCharge === 'Y';
      (c.billLinesBy.get(d.id) || []).forEach(l => {
        const tax = n(l.cgst) + n(l.sgst) + n(l.igst);
        if (l.itcEligible === 'N') { add(d.date, l.accountId || 'acc_misc', n(l.taxable) + tax, o); }
        else { add(d.date, l.accountId || 'acc_misc', l.taxable, o); add(d.date, 'acc_icgst', l.cgst, o); add(d.date, 'acc_isgst', l.sgst, o); add(d.date, 'acc_iigst', l.igst, o); }
        if (rcm) add(d.date, 'acc_rcm', -tax, o);
      });
      add(d.date, 'acc_roundoff', d.roundOff, o);
      add(d.date, SYS.creditors, -d.total, Object.assign({ pt: 'V', pid: d.vendorId }, o));
    });
    (t.Payments || []).forEach(d => {
      if (d.status === 'Void') return;
      const o = { vt: 'Payment', vid: d.id, vno: d.number, nar: `Payment ${d.number}${d.reference ? ' / ' + d.reference : ''}` };
      add(d.date, SYS.creditors, n(d.amount) + n(d.tdsAmount), Object.assign({ pt: 'V', pid: d.vendorId }, o));
      add(d.date, d.accountId || 'acc_bank', -d.amount, o);
      add(d.date, 'acc_tdspay', -d.tdsAmount, o);
    });
    (t.Expenses || []).forEach(d => {
      if (d.status === 'Void') return;
      const o = { vt: 'Expense', vid: d.id, vno: d.number, nar: d.description || 'Expense' };
      const tax = n(d.cgst) + n(d.sgst) + n(d.igst);
      if (d.itcEligible === 'Y') { add(d.date, d.accountId, d.taxable, o); add(d.date, 'acc_icgst', d.cgst, o); add(d.date, 'acc_isgst', d.sgst, o); add(d.date, 'acc_iigst', d.igst, o); }
      else add(d.date, d.accountId, n(d.taxable) + tax, o);
      add(d.date, d.paidFromId || 'acc_cash', -d.total, o);
    });
    (t.Journals || []).forEach(d => {
      if (d.status === 'Void') return;
      const o = { vt: d.type || 'Journal', vid: d.id, vno: d.number, nar: d.narration || 'Journal' };
      (c.jvLinesBy.get(d.id) || []).forEach(l => add(d.date, l.accountId, n(l.debit) - n(l.credit), Object.assign({ pt: l.partyType || '', pid: l.partyId || '', memo: l.memo }, o)));
    });
    P.sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0);
    return P;
  }

  /* ------------------------------ Balances ------------------------------ */
  function sumP(list, from, to) {
    let dr = 0, cr = 0;
    (list || []).forEach(p => { if ((!from || p.d >= from) && (!to || p.d <= to)) { dr += p.dr; cr += p.cr; } });
    return { dr: r2(dr), cr: r2(cr), bal: r2(dr - cr) };
  }
  const accBal = (a, to, from) => sumP(ctx().byAcc.get(a), from, to).bal;
  const partyBal = (pt, pid, to) => sumP(ctx().byParty.get(pt + ':' + pid), null, to).bal;
  const custBal = (id, to) => partyBal('C', id, to);          // + = customer owes us
  const vendBal = (id, to) => -partyBal('V', id, to);         // + = we owe vendor
  const accountsIn = (...groups) => (T().Accounts || []).filter(a => groups.includes(a.group) && a.active !== 'N');
  const cashBankAccounts = () => accountsIn('Cash-in-Hand', 'Bank Accounts');
  const accName = id => { const a = ctx().ix('Accounts').get(id); return a ? a.name : id; };
  const custName = id => { const x = ctx().ix('Customers').get(id); return x ? x.name : ''; };
  const vendName = id => { const x = ctx().ix('Vendors').get(id); return x ? x.name : ''; };
  const partyName = (pt, pid) => pt === 'C' ? custName(pid) : pt === 'V' ? vendName(pid) : '';

  /* ---------------------- Document settlement / status ---------------------- */
  const allocsTo = (id, asOf) => (ctx().allocByTarget.get(id) || []).filter(a => !asOf || !a.date || a.date <= asOf);
  const allocsFrom = id => ctx().allocBySource.get(id) || [];
  const paidOn = (id, asOf) => U.sum(allocsTo(id, asOf), 'amount');
  const invBalance = (inv, asOf) => r2(n(inv.total) - paidOn(inv.id, asOf));
  function invStatus(inv, asOf = U.today()) {
    if (inv.status === 'Draft' || inv.status === 'Void') return inv.status;
    const bal = invBalance(inv);
    if (bal <= 0.009) return 'Paid';
    if (inv.dueDate && inv.dueDate < asOf) return 'Overdue';
    return bal < n(inv.total) ? 'Partially Paid' : 'Unpaid';
  }
  const billBalance = (b, asOf) => r2(n(b.total) - paidOn(b.id, asOf));
  function billStatus(b, asOf = U.today()) {
    if (b.status === 'Draft' || b.status === 'Void') return b.status;
    const bal = billBalance(b);
    if (bal <= 0.009) return 'Paid';
    if (b.dueDate && b.dueDate < asOf) return 'Overdue';
    return bal < n(b.total) ? 'Partially Paid' : 'Unpaid';
  }
  const receiptUnused = r => r2(n(r.amount) + n(r.tdsAmount) - U.sum(allocsFrom(r.id), 'amount'));
  const cnUnused = cn => r2(n(cn.total) - U.sum(allocsFrom(cn.id), 'amount'));
  const paymentUnused = p => r2(n(p.amount) + n(p.tdsAmount) - U.sum(allocsFrom(p.id), 'amount'));

  /** Open receivable documents of a customer (invoices + opening balance), oldest first. */
  function openDocsForCustomer(custId, asOf, includeId) {
    const out = [];
    const cu = ctx().ix('Customers').get(custId);
    if (cu && n(cu.openingBalance) > 0 && cu.openingType !== 'Cr') {
      const id = 'OB-' + custId; const bal = r2(n(cu.openingBalance) - paidOn(id, asOf));
      if (bal > 0.009 || includeId === id) out.push({ id, type: 'Opening', number: 'Opening Balance', date: '', dueDate: '', total: n(cu.openingBalance), taxable: n(cu.openingBalance), balance: bal });
    }
    (T().Invoices || []).filter(i => i.customerId === custId && i.status === 'Posted' && (!asOf || i.date <= asOf)).sort((a, b) => a.date.localeCompare(b.date))
      .forEach(i => { const bal = invBalance(i, asOf); if (bal > 0.009 || includeId === i.id) out.push({ id: i.id, type: 'Invoice', number: i.number, date: i.date, dueDate: i.dueDate, total: n(i.total), taxable: n(i.taxable), balance: bal, kind: i.kind }); });
    return out;
  }
  function openDocsForVendor(vendId, asOf, includeId) {
    const out = [];
    const v = ctx().ix('Vendors').get(vendId);
    if (v && n(v.openingBalance) > 0 && v.openingType !== 'Dr') {
      const id = 'OBV-' + vendId; const bal = r2(n(v.openingBalance) - paidOn(id, asOf));
      if (bal > 0.009 || includeId === id) out.push({ id, type: 'Opening', number: 'Opening Balance', date: '', dueDate: '', total: n(v.openingBalance), balance: bal });
    }
    (T().Bills || []).filter(b => b.vendorId === vendId && b.status === 'Posted' && (!asOf || b.date <= asOf)).sort((a, b) => a.date.localeCompare(b.date))
      .forEach(b => { const bal = billBalance(b, asOf); if (bal > 0.009 || includeId === b.id) out.push({ id: b.id, type: 'Bill', number: b.vendorBillNo || b.number, date: b.date, dueDate: b.dueDate, total: n(b.total), taxable: n(b.taxable), balance: bal }); });
    return out;
  }
  /** Unapplied credits of a customer: receipts / credit notes with unallocated amount. */
  function customerCredits(custId) {
    const out = [];
    (T().Receipts || []).filter(r => r.customerId === custId && r.status !== 'Void').forEach(r => { const u = receiptUnused(r); if (u > 0.009) out.push({ type: 'Receipt', id: r.id, number: r.number, date: r.date, unused: u }); });
    (T().CreditNotes || []).filter(r => r.customerId === custId && r.status === 'Posted').forEach(r => { const u = cnUnused(r); if (u > 0.009) out.push({ type: 'CreditNote', id: r.id, number: r.number, date: r.date, unused: u }); });
    return out;
  }

  /* -------------------------------- Aging -------------------------------- */
  const BUCKETS = ['Not due', '1-30', '31-60', '61-90', '91-180', '180+'];
  function bucketOf(dueDate, asOf) {
    if (!dueDate) return '180+';
    const d = U.diffDays(dueDate, asOf);
    if (d <= 0) return 'Not due'; if (d <= 30) return '1-30'; if (d <= 60) return '31-60'; if (d <= 90) return '61-90'; if (d <= 180) return '91-180'; return '180+';
  }
  function arAging(asOf = U.today()) {
    return (T().Customers || []).map(cu => {
      const row = { id: cu.id, name: cu.name, total: 0, credits: 0 }; BUCKETS.forEach(b => row[b] = 0);
      openDocsForCustomer(cu.id, asOf).forEach(d => { const b = bucketOf(d.dueDate, asOf); row[b] = r2(row[b] + d.balance); row.total = r2(row.total + d.balance); });
      row.balance = custBal(cu.id, asOf);
      row.credits = r2(row.total - row.balance); // unapplied receipts / credit notes / other adjustments
      row.overdue = r2(row.total - row['Not due']);
      return row;
    }).filter(r => Math.abs(r.total) > 0.009 || Math.abs(r.balance) > 0.009);
  }
  function apAging(asOf = U.today()) {
    return (T().Vendors || []).map(v => {
      const row = { id: v.id, name: v.name, total: 0 }; BUCKETS.forEach(b => row[b] = 0);
      openDocsForVendor(v.id, asOf).forEach(d => { const b = bucketOf(d.dueDate, asOf); row[b] = r2(row[b] + d.balance); row.total = r2(row.total + d.balance); });
      row.balance = vendBal(v.id, asOf); row.advances = r2(row.total - row.balance);
      row.overdue = r2(row.total - row['Not due']);
      return row;
    }).filter(r => Math.abs(r.total) > 0.009 || Math.abs(r.balance) > 0.009);
  }

  /* ------------------------- Interest on overdue ------------------------- */
  function interestChargedTo(invId) {
    let to = '';
    (ctx().interestLinesByRef.get(invId) || []).forEach(l => { const h = ctx().ix('Invoices').get(l.invoiceId); if (h && h.status !== 'Void') to = U.maxDate(to, l.periodTo); });
    return to;
  }
  function interestFor(inv, asOf = U.today()) {
    const st = S(); const rate = n(st.interestRate), grace = n(st.interestGraceDays);
    if (!rate || inv.status !== 'Posted' || inv.kind === 'Interest' || !inv.dueDate) return null;
    const cu = ctx().ix('Customers').get(inv.customerId);
    if (cu && cu.interestApplicable === 'N') return null;
    const due = inv.dueDate;
    if (U.diffDays(due, asOf) <= grace) return null;
    const chargedTo = interestChargedTo(inv.id);
    const start = U.addDays(U.maxDate(due, chargedTo), 1);
    if (start > asOf) return null;
    const graceEnd = U.addDays(due, grace);
    const allocs = allocsTo(inv.id).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
    let bal = n(inv.total), cur = start, interest = 0, days = 0, maxBal = 0, end = asOf;
    for (const a of allocs) {
      const ad = a.date || inv.date;
      if (ad < start || ad <= graceEnd) { bal -= n(a.amount); continue; }
      if (ad > asOf) break;
      const dd = U.diffDays(cur, ad);
      if (bal > 0 && dd > 0) { interest += bal * rate / 100 * dd / 365; days += dd; maxBal = Math.max(maxBal, bal); }
      bal -= n(a.amount); cur = ad;
      if (bal <= 0.009) { end = U.addDays(ad, -1); break; }
    }
    if (bal > 0.009) { const dd = U.diffDays(cur, asOf) + 1; if (dd > 0) { interest += bal * rate / 100 * dd / 365; days += dd; maxBal = Math.max(maxBal, bal); } }
    interest = r2(interest);
    if (interest <= 0) return null;
    return { inv, interest, days, from: start, to: end < start ? start : end, principal: r2(maxBal), outstanding: r2(Math.max(bal, 0)), chargedTo };
  }
  function interestLine(res) {
    const st = S(); const inv = res.inv;
    return {
      itemId: '', description: `Interest @ ${n(st.interestRate)}% p.a. on delayed payment of invoice ${inv.number} dated ${U.fdate(inv.date)} (due ${U.fdate(inv.dueDate)}) for the period ${U.fdate(res.from)} to ${U.fdate(res.to)}`,
      sac: st.interestSac || '998422', qty: 1, unit: 'Nos', rate: res.interest, discountPct: 0, gstRate: n(st.interestGstRate), accountId: 'acc_int_inc',
      refInvoiceId: inv.id, periodFrom: res.from, periodTo: res.to
    };
  }

  /* --------------------------- Recurring billing --------------------------- */
  const CYCLE_MONTHS = { Monthly: 1, Quarterly: 3, 'Half-Yearly': 6, Yearly: 12 };
  function periodEnd(sub, start) {
    const months = CYCLE_MONTHS[sub.billingCycle] || 1;
    let end;
    if (sub.billingAnchor === 'Anniversary') end = U.addDays(U.addMonths(start, months), -1);
    else {
      const d = U.parse(start); const fm = (d.getMonth() + 9) % 12; // months since April
      const blockEnd = Math.floor(fm / months) * months + months - 1;
      end = U.eom(U.addMonths(U.som(start), blockEnd - fm));
    }
    if (sub.endDate && sub.endDate < end) end = sub.endDate;
    return end;
  }
  function nextPeriod(sub) {
    const start = sub.lastBilledTo ? U.addDays(sub.lastBilledTo, 1) : sub.startDate;
    if (!start || (sub.endDate && start > sub.endDate)) return null;
    return { from: start, to: periodEnd(sub, start) };
  }
  /** Monthly rate prorated over a date range (calendar days in each month). */
  function prorate(monthly, from, to) {
    let amt = 0, cur = from, guard = 0;
    while (cur <= to && guard++ < 400) {
      const me = U.eom(cur); const end = to < me ? to : me; const d = U.parse(cur);
      amt += monthly * (U.diffDays(cur, end) + 1) / U.dim(d.getFullYear(), d.getMonth());
      cur = U.addDays(end, 1);
    }
    return r2(amt);
  }
  function monthsBetween(from, to) { return prorate(1, from, to); }
  const subIsArrears = s => s.billingMode === 'Arrears' || s.pricingModel === 'Burstable (95th %ile)' || s.pricingModel === 'Data (per GB)';
  function isDue(sub, p, asOf) { return subIsArrears(sub) ? p.to <= asOf : p.from <= asOf; }

  function subMRR(s) {
    if (s.status !== 'Active') return 0;
    return r2(n(s.rate));
  }
  function subLabel(s) {
    const it = ctx().ix('Items').get(s.itemId);
    const bw = n(s.bandwidthMbps) ? `${n(s.bandwidthMbps)} Mbps ` : '';
    return s.description || `${it ? it.name : s.serviceType || 'Service'} ${bw}`.trim();
  }
  /** Billing lines for a subscription up to asOf (can catch up multiple periods). */
  function billingFor(sub, asOf, maxPeriods = 12) {
    const out = { sub, lines: [], warnings: [], usageIds: [], lastTo: sub.lastBilledTo };
    if (sub.status !== 'Active') return out;
    const it = ctx().ix('Items').get(sub.itemId) || {};
    let s = Object.assign({}, sub), k = 0;
    while (k++ < maxPeriods) {
      const p = nextPeriod(s); if (!p || !isDue(s, p, asOf)) break;
      const months = monthsBetween(p.from, p.to);
      const full = s.billingAnchor === 'Anniversary' && U.addDays(U.addMonths(p.from, CYCLE_MONTHS[s.billingCycle] || 1), -1) === p.to;
      const base = full ? r2(n(s.rate) * (CYCLE_MONTHS[s.billingCycle] || 1)) : prorate(n(s.rate), p.from, p.to);
      const ends = [s.aEnd && `A-End: ${s.aEnd}`, s.bEnd && `B-End: ${s.bEnd}`].filter(Boolean).join(' | ');
      const desc = `${subLabel(s)}${s.circuitId ? ` — Circuit ID ${s.circuitId}` : ''}${ends ? `\n${ends}` : ''}\nPeriod: ${U.fdate(p.from)} to ${U.fdate(p.to)}`;
      const lineBase = { itemId: s.itemId, sac: it.sac || '998422', unit: it.unit || 'Month', gstRate: it.gstRate !== undefined && it.gstRate !== '' ? n(it.gstRate) : 18, accountId: it.incomeAccountId || '', subscriptionId: s.id, circuitId: s.circuitId, periodFrom: p.from, periodTo: p.to, discountPct: 0 };
      if (base > 0) out.lines.push(Object.assign({}, lineBase, { description: desc + (s.pricingModel === 'Burstable (95th %ile)' ? ` (Commit ${n(s.commitMbps)} Mbps)` : ''), qty: 1, rate: base }));
      if (s.pricingModel === 'Burstable (95th %ile)' || s.pricingModel === 'Data (per GB)') {
        const usage = (T().Usage || []).filter(u => u.subscriptionId === s.id && !u.invoiceId && u.periodFrom <= p.to && u.periodTo >= p.from);
        if (!usage.length) out.warnings.push(`${s.circuitId || subLabel(s)}: no usage record for ${U.fdate(p.from)}–${U.fdate(p.to)}`);
        usage.forEach(u => {
          out.usageIds.push(u.id);
          if (s.pricingModel === 'Burstable (95th %ile)') {
            const over = r2(n(u.p95Mbps) - n(s.commitMbps));
            if (over > 0) out.lines.push(Object.assign({}, lineBase, { description: `Burst usage above commit — Circuit ${s.circuitId || ''}\n95th percentile ${n(u.p95Mbps)} Mbps vs commit ${n(s.commitMbps)} Mbps (${U.fdate(u.periodFrom)}–${U.fdate(u.periodTo)})`, qty: over, unit: 'Mbps', rate: n(s.overageRate) }));
          } else if (n(u.dataGb) > 0) {
            out.lines.push(Object.assign({}, lineBase, { description: `Data usage — Circuit ${s.circuitId || ''} (${U.fdate(u.periodFrom)}–${U.fdate(u.periodTo)})`, qty: n(u.dataGb), unit: 'GB', rate: n(s.perGbRate) }));
          }
        });
      }
      s.lastBilledTo = p.to; out.lastTo = p.to;
      void months;
    }
    return out;
  }
  function dueSubscriptions(asOf) {
    return (T().Subscriptions || []).filter(s => s.status === 'Active').map(s => billingFor(s, asOf)).filter(b => b.lines.length || b.warnings.length);
  }

  /* ------------------------------- Reports ------------------------------- */
  function trialBalance(from, to) {
    const rows = (T().Accounts || []).map(a => {
      const list = ctx().byAcc.get(a.id) || [];
      const op = sumP(list, null, U.addDays(from, -1)).bal;
      const mv = sumP(list, from, to);
      return { id: a.id, code: a.code, name: a.name, type: a.type, group: a.group, opening: op, dr: mv.dr, cr: mv.cr, closing: r2(op + mv.dr - mv.cr) };
    }).filter(r => r.opening || r.dr || r.cr || r.closing);
    return rows.sort((a, b) => String(a.code).localeCompare(String(b.code), 'en', { numeric: true }));
  }
  function pnl(from, to) {
    const groups = {};
    (T().Accounts || []).filter(a => a.type === 'Income' || a.type === 'Expense').forEach(a => {
      const m = sumP(ctx().byAcc.get(a.id), from, to); const amt = a.type === 'Income' ? r2(m.cr - m.dr) : r2(m.dr - m.cr);
      if (!amt) return;
      (groups[a.group] = groups[a.group] || []).push({ id: a.id, name: a.name, amt });
    });
    const tot = g => U.sum(groups[g] || [], 'amt');
    const sales = tot('Sales Accounts') + tot('Direct Income');
    const direct = tot('Direct Expenses') + tot('Purchase Accounts');
    const gross = r2(sales - direct);
    const indInc = tot('Indirect Income'), indExp = tot('Indirect Expenses');
    return { groups, sales: r2(sales), direct: r2(direct), gross, indInc, indExp, net: r2(gross + indInc - indExp) };
  }
  function balanceSheet(asOf) {
    const sec = { Asset: {}, Liability: {}, Equity: {} };
    (T().Accounts || []).filter(a => sec[a.type]).forEach(a => {
      const b = sumP(ctx().byAcc.get(a.id), null, asOf).bal; const amt = a.type === 'Asset' ? b : -b;
      if (Math.abs(amt) < 0.005) return;
      (sec[a.type][a.group] = sec[a.type][a.group] || []).push({ id: a.id, name: a.name, amt: r2(amt) });
    });
    const fy = U.fy(asOf);
    const prior = pnl('0000-00-00', U.addDays(fy.start, -1)).net;
    const current = pnl(fy.start, asOf).net;
    const total = t => r2(Object.values(sec[t]).flat().reduce((s, x) => s + x.amt, 0));
    const assets = total('Asset'), liab = total('Liability'), eq = r2(total('Equity') + prior + current);
    return { sec, prior, current, assets, liab, eq, diff: r2(assets - liab - eq) };
  }
  function ledger(accountId, from, to, pt, pid) {
    let list = ctx().byAcc.get(accountId) || [];
    if (pid) list = list.filter(p => p.pid === pid && p.pt === pt);
    const opening = sumP(list, null, U.addDays(from, -1)).bal;
    let bal = opening;
    const rows = list.filter(p => p.d >= from && p.d <= to).map(p => { bal = r2(bal + p.dr - p.cr); return Object.assign({ bal }, p); });
    return { opening, rows, closing: bal };
  }
  function partyLedger(pt, pid, from, to) {
    const list = ctx().byParty.get(pt + ':' + pid) || [];
    const opening = sumP(list, null, U.addDays(from, -1)).bal;
    let bal = opening;
    const rows = list.filter(p => p.d >= from && p.d <= to).map(p => { bal = r2(bal + p.dr - p.cr); return Object.assign({ bal }, p); });
    return { opening, rows, closing: bal };
  }
  function vouchers(from, to) {
    const m = new Map();
    ctx().postings.filter(p => p.d >= from && p.d <= to && p.vt !== 'Opening').forEach(p => {
      if (!m.has(p.vid)) m.set(p.vid, { d: p.d, vt: p.vt, vid: p.vid, vno: p.vno, nar: p.nar, lines: [], amt: 0 });
      const v = m.get(p.vid); v.lines.push(p); v.amt = r2(v.amt + p.dr);
    });
    return Array.from(m.values()).sort((a, b) => a.d.localeCompare(b.d));
  }
  /** Cash flow (direct method) from cash/bank postings. */
  function cashFlow(from, to) {
    const cashIds = new Set(cashBankAccounts().map(a => a.id));
    const cats = {};
    const add = (cat, k, v) => { cats[cat] = cats[cat] || { in: 0, out: 0, months: {} }; cats[cat][k] = r2(cats[cat][k] + v); };
    const byV = U.groupBy(ctx().postings.filter(p => p.d >= from && p.d <= to && p.vt !== 'Opening'), 'vid');
    const monthly = {};
    byV.forEach(list => {
      const cashLines = list.filter(p => cashIds.has(p.a)); if (!cashLines.length) return;
      const net = U.sum(cashLines, p => p.dr - p.cr); if (!net) return;
      const other = list.filter(p => !cashIds.has(p.a));
      const vt = list[0].vt; let cat;
      if (!other.length) return; // contra between cash/bank
      if (vt === 'Receipt') cat = 'Collections from customers';
      else if (vt === 'Payment') cat = 'Payments to vendors';
      else if (vt === 'Expense') cat = 'Operating expenses';
      else {
        const g = other.map(p => (ctx().ix('Accounts').get(p.a) || {}).group);
        if (g.includes('Fixed Assets') || g.includes('Investments')) cat = 'Investing activities';
        else if (g.includes('Capital Account') || g.includes('Loans') || g.includes('Reserves & Surplus')) cat = 'Financing activities';
        else if (g.includes('Duties & Taxes')) cat = 'Taxes paid (GST / TDS)';
        else if (g.includes('Sundry Debtors')) cat = 'Collections from customers';
        else if (g.includes('Sundry Creditors')) cat = 'Payments to vendors';
        else cat = 'Other operating';
      }
      add(cat, net > 0 ? 'in' : 'out', Math.abs(net));
      const mk = list[0].d.slice(0, 7); monthly[mk] = monthly[mk] || { in: 0, out: 0 }; monthly[mk][net > 0 ? 'in' : 'out'] = r2(monthly[mk][net > 0 ? 'in' : 'out'] + Math.abs(net));
    });
    const opening = U.r2([...cashIds].reduce((s, id) => s + accBal(id, U.addDays(from, -1)), 0));
    const closing = U.r2([...cashIds].reduce((s, id) => s + accBal(id, to), 0));
    return { cats, monthly, opening, closing };
  }
  /** 13-week cash forecast from open receivables, payables and active subscriptions. */
  function forecast(weeks = 13) {
    const today = U.today();
    const cash = U.r2(cashBankAccounts().reduce((s, a) => s + accBal(a.id, today), 0));
    const rows = []; let bal = cash;
    const openInv = (T().Invoices || []).filter(i => i.status === 'Posted').map(i => ({ due: i.dueDate || i.date, amt: invBalance(i) })).filter(x => x.amt > 0.009);
    const openBills = (T().Bills || []).filter(b => b.status === 'Posted').map(b => ({ due: b.dueDate || b.date, amt: billBalance(b) })).filter(x => x.amt > 0.009);
    const mrrGross = U.r2((T().Subscriptions || []).reduce((s, x) => s + subMRR(x), 0) * 1.18);
    for (let w = 0; w < weeks; w++) {
      const ws = U.addDays(today, w * 7), we = U.addDays(ws, 6);
      const inn = U.sum(openInv.filter(x => (w === 0 ? x.due <= we : x.due >= ws && x.due <= we)), 'amt');
      const out = U.sum(openBills.filter(x => (w === 0 ? x.due <= we : x.due >= ws && x.due <= we)), 'amt');
      // new recurring billing expected to be collected ~ (credit days) after month start
      let rec = 0;
      const cd = n(S().defaultCreditDays) || 15;
      for (let d = ws; d <= we; d = U.addDays(d, 1)) { const coll = U.addDays(U.som(d), cd); if (d === coll && U.som(d) > U.som(today)) rec += mrrGross; }
      bal = U.r2(bal + inn + rec - out);
      rows.push({ ws, we, inflow: inn, recurring: U.r2(rec), outflow: out, closing: bal });
    }
    return { cash, rows };
  }

  /* --------------------------------- GST --------------------------------- */
  function custOf(id) { return ctx().ix('Customers').get(id) || {}; }
  const isRegistered = cu => !!(cu.gstin && String(cu.gstin).length === 15);
  function rateGroups(lines) {
    const m = {};
    lines.forEach(l => { const k = n(l.gstRate); m[k] = m[k] || { rt: k, txval: 0, iamt: 0, camt: 0, samt: 0 }; m[k].txval += n(l.taxable); m[k].iamt += n(l.igst); m[k].camt += n(l.cgst); m[k].samt += n(l.sgst); });
    return Object.values(m).map(x => ({ rt: x.rt, txval: r2(x.txval), iamt: r2(x.iamt), camt: r2(x.camt), samt: r2(x.samt) }));
  }
  function gstr1(from, to) {
    const st = S(); const cstate = companyState();
    const invs = (T().Invoices || []).filter(i => (i.status === 'Posted' || i.status === 'Void') && i.number && i.date >= from && i.date <= to);
    const posted = invs.filter(i => i.status === 'Posted');
    const cns = (T().CreditNotes || []).filter(i => i.status === 'Posted' && i.date >= from && i.date <= to);
    const b2b = [], b2cl = [], b2csMap = {}, exp = [], cdnr = [], cdnur = [], hsnB2B = {}, hsnB2C = {};
    const addHsn = (map, lines, sign) => lines.forEach(l => {
      const k = (l.sac || 'NA') + '|' + n(l.gstRate);
      const it = ctx().ix('Items').get(l.itemId);
      map[k] = map[k] || { hsn_sc: l.sac || '', desc: it ? it.name : String(l.description || '').split('\n')[0].slice(0, 30), uqc: it && it.type === 'Goods' ? 'NOS' : 'NA', qty: 0, rt: n(l.gstRate), txval: 0, iamt: 0, camt: 0, samt: 0, val: 0 };
      const h = map[k]; h.qty += it && it.type === 'Goods' ? sign * n(l.qty) : 0; h.txval += sign * n(l.taxable); h.iamt += sign * n(l.igst); h.camt += sign * n(l.cgst); h.samt += sign * n(l.sgst); h.val += sign * n(l.amount);
    });
    posted.forEach(i => {
      const cu = custOf(i.customerId); const lines = ctx().linesBy.get(i.id) || []; const pos = i.placeOfSupply || cu.stateCode || cstate;
      const base = { inum: i.number, idt: U.gdate(i.date), val: r2(i.total), pos, itms: rateGroups(lines), _inv: i, _cust: cu };
      if (i.gstTreatment === 'Overseas') { exp.push(Object.assign(base, { exp_typ: i.lut === 'Y' ? 'WOPAY' : 'WPAY' })); addHsn(hsnB2C, lines, 1); return; }
      if (isRegistered(cu)) {
        const inv_typ = i.gstTreatment === 'SEZ' ? (i.lut === 'Y' ? 'SEWOP' : 'SEWP') : 'R';
        b2b.push(Object.assign(base, { ctin: cu.gstin.toUpperCase(), rchrg: 'N', inv_typ })); addHsn(hsnB2B, lines, 1);
      } else {
        addHsn(hsnB2C, lines, 1);
        if (pos !== cstate && n(i.total) > 100000) b2cl.push(base);
        else base.itms.forEach(g => { const k = pos + '|' + g.rt; const s = b2csMap[k] = b2csMap[k] || { sply_ty: pos === cstate ? 'INTRA' : 'INTER', pos, typ: 'OE', rt: g.rt, txval: 0, iamt: 0, camt: 0, samt: 0 }; s.txval += g.txval; s.iamt += g.iamt; s.camt += g.camt; s.samt += g.samt; });
      }
    });
    cns.forEach(cn => {
      const cu = custOf(cn.customerId); const lines = ctx().cnLinesBy.get(cn.id) || []; const pos = cn.placeOfSupply || cu.stateCode || cstate;
      const base = { nt_num: cn.number, nt_dt: U.gdate(cn.date), ntty: 'C', val: r2(cn.total), pos, itms: rateGroups(lines), _cn: cn, _cust: cu };
      const orig = ctx().ix('Invoices').get(cn.invoiceId);
      if (isRegistered(cu)) { cdnr.push(Object.assign(base, { ctin: cu.gstin.toUpperCase(), rchrg: 'N', inv_typ: cn.gstTreatment === 'SEZ' ? 'SEWP' : 'R' })); addHsn(hsnB2B, lines, -1); }
      else {
        addHsn(hsnB2C, lines, -1);
        if (orig && pos !== cstate && n(orig.total) > 100000) cdnur.push(Object.assign(base, { typ: 'B2CL' }));
        else base.itms.forEach(g => { const k = pos + '|' + g.rt; const s = b2csMap[k] = b2csMap[k] || { sply_ty: pos === cstate ? 'INTRA' : 'INTER', pos, typ: 'OE', rt: g.rt, txval: 0, iamt: 0, camt: 0, samt: 0 }; s.txval -= g.txval; s.iamt -= g.iamt; s.camt -= g.camt; s.samt -= g.samt; });
      }
    });
    const b2cs = Object.values(b2csMap).map(s => ({ ...s, txval: r2(s.txval), iamt: r2(s.iamt), camt: r2(s.camt), samt: r2(s.samt) }));
    const hsnList = map => Object.values(map).map((h, i) => ({ num: i + 1, hsn_sc: h.hsn_sc, desc: h.desc, uqc: h.uqc, qty: r2(h.qty), rt: h.rt, txval: r2(h.txval), iamt: r2(h.iamt), camt: r2(h.camt), samt: r2(h.samt), csamt: 0, val: r2(h.val) }));
    const nums = invs.map(i => i.number).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
    const cnNums = (T().CreditNotes || []).filter(c => c.number && c.date >= from && c.date <= to).map(c => c.number).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
    const docs = [];
    if (nums.length) docs.push({ doc_num: 1, doc_typ: 'Invoices for outward supply', from: nums[0], to: nums[nums.length - 1], totnum: nums.length, cancel: invs.filter(i => i.status === 'Void').length });
    if (cnNums.length) docs.push({ doc_num: 5, doc_typ: 'Credit Note', from: cnNums[0], to: cnNums[cnNums.length - 1], totnum: cnNums.length, cancel: (T().CreditNotes || []).filter(c => c.number && c.status === 'Void' && c.date >= from && c.date <= to).length });
    return { b2b, b2cl, b2cs, exp, cdnr, cdnur, hsnB2B: hsnList(hsnB2B), hsnB2C: hsnList(hsnB2C), docs, gstin: st.gstin };
  }
  function gstr1Json(g, from) {
    const d = U.parse(from); const fp = U.pad(d.getMonth() + 1) + d.getFullYear();
    const itm = list => list.map((x, i) => ({ num: i + 1, itm_det: { txval: x.txval, rt: x.rt, iamt: x.iamt, camt: x.camt, samt: x.samt, csamt: 0 } }));
    const grp = (list, key, mapper) => { const m = {}; list.forEach(x => { (m[x[key]] = m[x[key]] || []).push(mapper(x)); }); return m; };
    const out = { gstin: (g.gstin || '').toUpperCase(), fp };
    if (g.b2b.length) { const m = grp(g.b2b, 'ctin', x => ({ inum: x.inum, idt: x.idt, val: x.val, pos: x.pos, rchrg: x.rchrg, inv_typ: x.inv_typ, itms: itm(x.itms) })); out.b2b = Object.keys(m).map(k => ({ ctin: k, inv: m[k] })); }
    if (g.b2cl.length) { const m = grp(g.b2cl, 'pos', x => ({ inum: x.inum, idt: x.idt, val: x.val, itms: itm(x.itms).map(i => ({ num: i.num, itm_det: { txval: i.itm_det.txval, rt: i.itm_det.rt, iamt: i.itm_det.iamt, csamt: 0 } })) })); out.b2cl = Object.keys(m).map(k => ({ pos: k, inv: m[k] })); }
    if (g.b2cs.length) out.b2cs = g.b2cs.map(x => { const o = { sply_ty: x.sply_ty, pos: x.pos, typ: 'OE', txval: x.txval, rt: x.rt, csamt: 0 }; if (x.sply_ty === 'INTER') o.iamt = x.iamt; else { o.camt = x.camt; o.samt = x.samt; } return o; });
    if (g.exp.length) { const m = grp(g.exp, 'exp_typ', x => ({ inum: x.inum, idt: x.idt, val: x.val, itms: x.itms.map(i => ({ txval: i.txval, rt: i.rt, iamt: i.iamt, csamt: 0 })) })); out.exp = Object.keys(m).map(k => ({ exp_typ: k, inv: m[k] })); }
    if (g.cdnr.length) { const m = grp(g.cdnr, 'ctin', x => ({ ntty: 'C', nt_num: x.nt_num, nt_dt: x.nt_dt, val: x.val, pos: x.pos, rchrg: 'N', inv_typ: x.inv_typ, itms: itm(x.itms) })); out.cdnr = Object.keys(m).map(k => ({ ctin: k, nt: m[k] })); }
    if (g.cdnur.length) out.cdnur = g.cdnur.map(x => ({ typ: 'B2CL', ntty: 'C', nt_num: x.nt_num, nt_dt: x.nt_dt, val: x.val, pos: x.pos, itms: itm(x.itms) }));
    const hsn = l => l.map(h => ({ num: h.num, hsn_sc: h.hsn_sc, desc: h.desc, uqc: h.uqc, qty: h.qty, rt: h.rt, txval: h.txval, iamt: h.iamt, camt: h.camt, samt: h.samt, csamt: 0 }));
    if (g.hsnB2B.length || g.hsnB2C.length) out.hsn = { hsn_b2b: hsn(g.hsnB2B), hsn_b2c: hsn(g.hsnB2C) };
    if (g.docs.length) out.doc_issue = { doc_det: g.docs.map(d => ({ doc_num: d.doc_num, docs: [{ num: 1, from: d.from, to: d.to, totnum: d.totnum, cancel: d.cancel, net_issue: d.totnum - d.cancel }] })) };
    return out;
  }
  function gstr3b(from, to) {
    const inR = d => d.date >= from && d.date <= to;
    const cstate = companyState();
    const out = { a: { txval: 0, iamt: 0, camt: 0, samt: 0 }, b: { txval: 0, iamt: 0, camt: 0, samt: 0 }, d: { txval: 0, iamt: 0, camt: 0, samt: 0 } };
    const interUnreg = {};
    const addTo = (o, x, s) => { o.txval += s * n(x.taxable); o.iamt += s * n(x.igst); o.camt += s * n(x.cgst); o.samt += s * n(x.sgst); };
    (T().Invoices || []).filter(i => i.status === 'Posted' && inR(i)).forEach(i => {
      const zero = i.gstTreatment === 'SEZ' || i.gstTreatment === 'Overseas';
      addTo(zero ? out.b : out.a, i, 1);
      const cu = custOf(i.customerId);
      if (!isRegistered(cu) && !zero && i.placeOfSupply && i.placeOfSupply !== cstate) { const k = i.placeOfSupply; interUnreg[k] = interUnreg[k] || { pos: k, txval: 0, iamt: 0 }; interUnreg[k].txval += n(i.taxable); interUnreg[k].iamt += n(i.igst); }
    });
    (T().CreditNotes || []).filter(i => i.status === 'Posted' && inR(i)).forEach(i => {
      const zero = i.gstTreatment === 'SEZ' || i.gstTreatment === 'Overseas'; addTo(zero ? out.b : out.a, i, -1);
      const cu = custOf(i.customerId);
      if (!isRegistered(cu) && !zero && i.placeOfSupply && i.placeOfSupply !== cstate) { const k = i.placeOfSupply; interUnreg[k] = interUnreg[k] || { pos: k, txval: 0, iamt: 0 }; interUnreg[k].txval -= n(i.taxable); interUnreg[k].iamt -= n(i.igst); }
    });
    const itc = { other: { iamt: 0, camt: 0, samt: 0 }, rcm: { iamt: 0, camt: 0, samt: 0 }, inel: { iamt: 0, camt: 0, samt: 0 } };
    (T().Bills || []).filter(b => b.status === 'Posted' && inR(b)).forEach(b => {
      const rcm = b.reverseCharge === 'Y';
      if (rcm) addTo(out.d, b, 1);
      (ctx().billLinesBy.get(b.id) || []).forEach(l => { const k = l.itcEligible === 'N' ? 'inel' : rcm ? 'rcm' : 'other'; itc[k].iamt += n(l.igst); itc[k].camt += n(l.cgst); itc[k].samt += n(l.sgst); });
    });
    (T().Expenses || []).filter(e => e.status !== 'Void' && inR(e)).forEach(e => { const k = e.itcEligible === 'Y' ? 'other' : 'inel'; itc[k].iamt += n(e.igst); itc[k].camt += n(e.cgst); itc[k].samt += n(e.sgst); });
    const R = o => { Object.keys(o).forEach(k => { if (typeof o[k] === 'number') o[k] = r2(o[k]); else if (o[k] && typeof o[k] === 'object') R(o[k]); }); return o; };
    R(out); R(itc);
    // Liability: outward (a + b with payment) + RCM. ITC set-off as per sec 49/49A/49B
    const liab = { i: r2(out.a.iamt + out.b.iamt + out.d.iamt), c: r2(out.a.camt + out.b.camt + out.d.camt), s: r2(out.a.samt + out.b.samt + out.d.samt) };
    const rcmCash = { i: out.d.iamt, c: out.d.camt, s: out.d.samt }; // RCM must be paid in cash
    const L = { i: r2(liab.i - rcmCash.i), c: r2(liab.c - rcmCash.c), s: r2(liab.s - rcmCash.s) };
    const credit = { i: r2(itc.other.iamt + itc.rcm.iamt), c: r2(itc.other.camt + itc.rcm.camt), s: r2(itc.other.samt + itc.rcm.samt) };
    const use = { iI: 0, iC: 0, iS: 0, cC: 0, cI: 0, sS: 0, sI: 0 };
    const take = (avail, need) => Math.min(Math.max(avail, 0), Math.max(need, 0));
    let x;
    x = take(credit.i, L.i); use.iI = x; credit.i -= x; L.i -= x;
    x = take(credit.i, L.c); use.iC = x; credit.i -= x; L.c -= x;
    x = take(credit.i, L.s); use.iS = x; credit.i -= x; L.s -= x;
    x = take(credit.c, L.c); use.cC = x; credit.c -= x; L.c -= x;
    x = take(credit.c, L.i); use.cI = x; credit.c -= x; L.i -= x;
    x = take(credit.s, L.s); use.sS = x; credit.s -= x; L.s -= x;
    x = take(credit.s, L.i); use.sI = x; credit.s -= x; L.i -= x;
    const cash = { i: r2(Math.max(L.i, 0) + rcmCash.i), c: r2(Math.max(L.c, 0) + rcmCash.c), s: r2(Math.max(L.s, 0) + rcmCash.s) };
    const carry = { i: r2(credit.i), c: r2(credit.c), s: r2(credit.s) };
    Object.keys(use).forEach(k => use[k] = r2(use[k]));
    return { out, itc, interUnreg: Object.values(interUnreg).map(R), liab, use, cash, carry };
  }

  /* --------------------------------- KPIs --------------------------------- */
  function mrr() { return U.r2((T().Subscriptions || []).reduce((s, x) => s + subMRR(x), 0)); }
  function monthlySeries(months = 12) {
    const end = U.eom(U.today()); const out = [];
    for (let i = months - 1; i >= 0; i--) {
      const ms = U.som(U.addMonths(U.som(end), -i)); const me = U.eom(ms);
      const p = pnl(ms, me);
      out.push({ m: ms, label: U.mlabel(ms), income: r2(p.sales + p.indInc), expense: r2(p.direct + p.indExp), profit: p.net });
    }
    return out;
  }

  return {
    invalidate, ctx, calcDoc, isIntra, companyState, accBal, custBal, vendBal, partyBal, accountsIn, cashBankAccounts, accName, custName, vendName, partyName,
    invBalance, invStatus, billBalance, billStatus, receiptUnused, cnUnused, paymentUnused, allocsTo, allocsFrom, paidOn, openDocsForCustomer, openDocsForVendor,
    customerCredits, arAging, apAging, BUCKETS, bucketOf, interestFor, interestLine, interestChargedTo, CYCLE_MONTHS, nextPeriod, periodEnd, prorate, billingFor,
    dueSubscriptions, subMRR, subLabel, subIsArrears, trialBalance, pnl, balanceSheet, ledger, partyLedger, vouchers, cashFlow, forecast, gstr1, gstr1Json, gstr3b,
    mrr, monthlySeries, isRegistered, OPEN_DATE, sumP
  };
})();
