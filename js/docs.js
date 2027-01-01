/* Jetsup Books — printable / emailable documents */
'use strict';

const Docs = {
  logoData: null,
  async loadLogo() {
    if (this.logoData) return this.logoData;
    try {
      const res = await fetch(Store.settings.logoUrl || 'assets/logo.jpg');
      const blob = await res.blob();
      this.logoData = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); });
    } catch (e) { this.logoData = Store.settings.logoUrl || 'assets/logo.jpg'; }
    return this.logoData;
  },
  css: `
  .paper{font-family:Arial,Helvetica,sans-serif;font-size:11.5px;color:#1d2333;padding:28px 30px;line-height:1.4}
  .paper table{border-collapse:collapse;width:100%}
  .paper .hd{display:table;width:100%;border-bottom:3px solid #277B97;padding-bottom:12px;margin-bottom:12px}
  .paper .hd>div{display:table-cell;vertical-align:top}
  .paper .hd img{height:62px}
  .paper .co{text-align:right;font-size:11px;color:#4a5168}
  .paper .co b{font-size:14px;color:#0A1650}
  .paper .title{text-align:center;font-size:17px;font-weight:bold;color:#0A1650;letter-spacing:2px;margin:6px 0 2px}
  .paper .copy{text-align:center;font-size:9.5px;color:#7c8399;margin-bottom:10px}
  .paper .meta td{border:1px solid #d9dde6;padding:6px 8px;vertical-align:top;width:50%}
  .paper .lbl{color:#7c8399;font-size:9.5px;text-transform:uppercase;letter-spacing:.5px}
  .paper .items{margin-top:12px}
  .paper .items th{background:#0A1650;color:#fff;font-size:10px;padding:6px;text-align:left;border:1px solid #0A1650}
  .paper .items td{border:1px solid #d9dde6;padding:6px;vertical-align:top}
  .paper .r{text-align:right;white-space:nowrap}
  .paper .c{text-align:center}
  .paper .desc{white-space:pre-line}
  .paper .tot td{padding:4px 8px}
  .paper .tot .g td{font-size:13.5px;font-weight:bold;border-top:2px solid #0A1650;background:#E4F1F6}
  .paper .words{margin-top:8px;padding:7px 9px;background:#f6f7fa;border-left:3px solid #277B97;font-weight:bold}
  .paper .box{border:1px solid #d9dde6;padding:8px;vertical-align:top}
  .paper .foot{margin-top:16px;font-size:9.5px;color:#7c8399;text-align:center;border-top:1px solid #e3e6ee;padding-top:8px}
  .paper .sign{text-align:right;padding-top:8px}
  .paper .sign .sp{height:46px}
  .paper .small{font-size:10px;color:#4a5168}
  .paper .wm{color:#c23b3b;font-weight:bold;text-align:center;font-size:13px;border:2px solid #c23b3b;padding:4px;margin-bottom:8px}`,

  companyBlock() {
    const s = Store.settings;
    const addr = [s.address, [s.city, STATE_NAME[s.stateCode], s.pincode].filter(Boolean).join(', ')].filter(Boolean).join('<br>');
    return `<b>${U.esc(s.legalName || s.companyName)}</b><br>${addr.replace(/\n/g, '<br>')}
      ${s.gstin ? `<br>GSTIN: <b>${U.esc(s.gstin)}</b>` : ''}${s.pan ? ` &nbsp;PAN: ${U.esc(s.pan)}` : ''}${s.cin ? `<br>CIN: ${U.esc(s.cin)}` : ''}
      ${s.phone || s.email ? `<br>${[s.phone, s.email].filter(Boolean).map(U.esc).join(' · ')}` : ''}${s.website ? `<br>${U.esc(s.website)}` : ''}`;
  },
  header(title, copy) {
    return `<div class="hd"><div><img src="${this.logoData || Store.settings.logoUrl}" alt="logo"></div><div class="co">${this.companyBlock()}</div></div>
      <div class="title">${title}</div>${copy ? `<div class="copy">${copy}</div>` : '<div style="height:8px"></div>'}`;
  },
  partyBlock(p, label = 'Bill To') {
    if (!p) return '';
    return `<div class="lbl">${label}</div><b>${U.esc(p.name)}</b><br>${U.esc(p.billingAddress || p.address || '').replace(/\n/g, '<br>')}
      ${p.city || p.stateCode ? `<br>${U.esc([p.city, STATE_NAME[p.stateCode], p.pincode].filter(Boolean).join(', '))}` : ''}
      ${p.gstin ? `<br>GSTIN: <b>${U.esc(p.gstin)}</b>` : '<br>GSTIN: Unregistered'}${p.stateCode ? ` &nbsp; State code: ${p.stateCode}` : ''}${p.pan ? `<br>PAN: ${U.esc(p.pan)}` : ''}`;
  },
  bankBlock(amountDue, ref) {
    const s = Store.settings;
    let qr = '';
    if (s.upiId && amountDue > 0 && typeof qrcode === 'function') {
      try {
        const q = qrcode(0, 'M');
        q.addData(`upi://pay?pa=${encodeURIComponent(s.upiId)}&pn=${encodeURIComponent(s.companyName)}&am=${U.r2(amountDue).toFixed(2)}&cu=INR&tn=${encodeURIComponent(ref || '')}`);
        q.make(); qr = `<img src="${q.createDataURL(3, 0)}" style="width:92px;height:92px;display:block;margin-left:auto" alt="UPI QR"><div class="small" style="text-align:right">Scan to pay via UPI</div>`;
      } catch (e) { qr = ''; }
    }
    if (!s.bankAccountNo && !qr) return '';
    return `<table style="width:100%"><tr><td style="vertical-align:top"><div class="lbl">Bank details for payment</div>
      ${s.bankAccountName ? `A/c name: <b>${U.esc(s.bankAccountName)}</b><br>` : ''}${s.bankName ? `Bank: ${U.esc(s.bankName)}<br>` : ''}
      ${s.bankAccountNo ? `A/c no: <b>${U.esc(s.bankAccountNo)}</b><br>` : ''}${s.bankIfsc ? `IFSC: <b>${U.esc(s.bankIfsc)}</b>` : ''}${s.bankBranch ? ` · ${U.esc(s.bankBranch)}` : ''}
      ${s.upiId ? `<br>UPI: ${U.esc(s.upiId)}` : ''}</td><td style="width:110px">${qr}</td></tr></table>`;
  },
  taxSummary(lines, intra) {
    const m = {};
    lines.filter(l => l.pureAgent !== 'Y').forEach(l => { const k = (l.sac || '-') + '|' + U.n(l.gstRate); m[k] = m[k] || { sac: l.sac || '-', rt: U.n(l.gstRate), tx: 0, c: 0, s: 0, i: 0 }; m[k].tx += U.n(l.taxable); m[k].c += U.n(l.cgst); m[k].s += U.n(l.sgst); m[k].i += U.n(l.igst); });
    const rows = Object.values(m);
    return `<table class="items" style="margin-top:10px"><tr><th>HSN/SAC</th><th class="r">Taxable value</th>${intra ? '<th class="r">CGST</th><th class="r">SGST</th>' : '<th class="r">IGST</th>'}<th class="r">Total tax</th></tr>
      ${rows.map(r => `<tr><td>${r.sac}</td><td class="r">${U.num(r.tx)}</td>${intra ? `<td class="r">${U.num(r.c)} (${r.rt / 2}%)</td><td class="r">${U.num(r.s)} (${r.rt / 2}%)</td>` : `<td class="r">${U.num(r.i)} (${r.rt}%)</td>`}<td class="r">${U.num(r.c + r.s + r.i)}</td></tr>`).join('')}</table>`;
  },
  linesTable(lines, intra) {
    return `<table class="items"><tr><th style="width:24px">#</th><th>Description</th><th>HSN/SAC</th><th class="r">Qty</th><th class="r">Rate</th><th class="r">Taxable</th><th class="r">GST</th><th class="r">Amount</th></tr>
      ${lines.map((l, i) => l.pureAgent === 'Y' ? `<tr><td class="c">${i + 1}</td><td class="desc">${U.esc(l.description || '')}<br><span class="small"><i>Reimbursement as pure agent, at actual cost</i></span></td><td></td>
        <td class="r">${U.n(l.qty)} ${U.esc(l.unit || '')}</td><td class="r">${U.num(l.rate)}</td><td class="r">—</td><td class="r">—</td><td class="r">${U.num(l.amount)}</td></tr>`
    : `<tr><td class="c">${i + 1}</td><td class="desc">${U.esc(l.description || '')}</td><td>${U.esc(l.sac || '')}</td>
        <td class="r">${U.n(l.qty)} ${U.esc(l.unit || '')}</td><td class="r">${U.num(l.rate)}${U.n(l.discountPct) ? `<br><span class="small">-${U.n(l.discountPct)}%</span>` : ''}</td>
        <td class="r">${U.num(l.taxable)}</td><td class="r">${U.n(l.gstRate)}%<br><span class="small">${U.num(U.n(l.cgst) + U.n(l.sgst) + U.n(l.igst))}</span></td><td class="r">${U.num(l.amount)}</td></tr>`).join('')}</table>`;
  },
  totals(d, intra, extra = '') {
    return `<table class="tot" style="width:300px;margin-left:auto">
      <tr><td>Taxable value</td><td class="r">${U.num(d.taxable)}</td></tr>
      ${intra ? `<tr><td>CGST</td><td class="r">${U.num(d.cgst)}</td></tr><tr><td>SGST</td><td class="r">${U.num(d.sgst)}</td></tr>` : `<tr><td>IGST</td><td class="r">${U.num(d.igst)}</td></tr>`}
      ${U.n(d.reimbursements) ? `<tr><td>Reimbursements (pure agent)</td><td class="r">${U.num(d.reimbursements)}</td></tr>` : ''}
      ${U.n(d.tcsAmount) ? `<tr><td>TCS @ ${U.n(d.tcsRate)}% (Sec 394, IT Act 2025)</td><td class="r">${U.num(d.tcsAmount)}</td></tr>` : ''}
      ${U.n(d.roundOff) ? `<tr><td>Round off</td><td class="r">${U.num(d.roundOff)}</td></tr>` : ''}
      <tr class="g"><td>Total</td><td class="r">₹ ${U.num(d.total)}</td></tr>${extra}</table>`;
  },
  signBlock() {
    const s = Store.settings;
    return `<div class="sign">For <b>${U.esc(s.legalName || s.companyName)}</b><div class="sp"></div>${U.esc(s.signatory || 'Authorised Signatory')}</div>`;
  },

  invoice(inv, copy = 'ORIGINAL FOR RECIPIENT') {
    const cu = Store.find('Customers', inv.customerId) || {};
    const lines = (Engine.ctx().linesBy.get(inv.id) || []).slice().sort((a, b) => a.lineNo - b.lineNo);
    const intra = Engine.isIntra(inv.placeOfSupply);
    const bal = inv.status === 'Posted' ? Engine.invBalance(inv) : U.n(inv.total);
    const paid = U.r2(U.n(inv.total) - bal);
    const s = Store.settings;
    const zeroNote = ((inv.gstTreatment === 'SEZ' || inv.gstTreatment === 'Overseas') && inv.lut === 'Y' ? `<div class="small" style="margin-top:6px"><b>Supply meant for ${inv.gstTreatment === 'SEZ' ? 'SEZ unit/developer' : 'export'} under LUT without payment of IGST.</b></div>` : '')
      + (inv.gstScheme === 'TOUR5' && s.tourGstNote ? `<div class="small" style="margin-top:6px">${U.esc(s.tourGstNote)}</div>` : '')
      + (U.n(inv.reimbursements) && s.pureAgentNote ? `<div class="small" style="margin-top:4px">${U.esc(s.pureAgentNote)}</div>` : '')
      + (U.n(inv.tcsAmount) && s.tcsNote ? `<div class="small" style="margin-top:4px">${U.esc(s.tcsNote)}${cu.pan ? ' Buyer PAN: <b>' + U.esc(cu.pan) + '</b>' : ''}</div>` : '');
    const trip = inv.destination || inv.travelFrom || inv.travellers || U.n(inv.pax) ? `<table class="meta" style="margin-top:8px"><tr><td style="width:50%"><div class="lbl">Tour / travel details</div>
      ${inv.destination ? `<b>${U.esc(inv.destination)}</b><br>` : ''}${inv.travelFrom ? `Travel: ${U.fdate(inv.travelFrom)}${inv.travelTo ? ' to ' + U.fdate(inv.travelTo) : ''}<br>` : ''}${U.n(inv.pax) ? `No. of travellers: ${U.n(inv.pax)}` : ''}
      ${(() => { const b = inv.bookingId && Store.find('Bookings', inv.bookingId); return b && b.number ? `<br>Booking ref: ${U.esc(b.number)}` : ''; })()}</td>
      <td><div class="lbl">Traveller(s)</div><div class="desc">${U.esc(inv.travellers || '—')}</div></td></tr></table>` : '';
    return `<div class="paper">${inv.status === 'Void' ? '<div class="wm">CANCELLED</div>' : inv.status === 'Draft' ? '<div class="wm" style="color:#7c8399;border-color:#7c8399">DRAFT — NOT A VALID TAX INVOICE</div>' : ''}
      ${this.header('TAX INVOICE', copy)}
      <table class="meta"><tr><td>${this.partyBlock(cu)}</td><td>
        <table style="width:100%"><tr><td style="border:0;padding:1px 0" class="lbl">Invoice no.</td><td style="border:0;padding:1px 0"><b>${U.esc(inv.number || 'DRAFT')}</b></td></tr>
        <tr><td style="border:0;padding:1px 0" class="lbl">Invoice date</td><td style="border:0;padding:1px 0">${U.fdate(inv.date)}</td></tr>
        <tr><td style="border:0;padding:1px 0" class="lbl">Due date</td><td style="border:0;padding:1px 0"><b>${U.fdate(inv.dueDate)}</b></td></tr>
        <tr><td style="border:0;padding:1px 0" class="lbl">Place of supply</td><td style="border:0;padding:1px 0">${U.esc(stateLabel(inv.placeOfSupply))}</td></tr>
        ${inv.periodFrom ? `<tr><td style="border:0;padding:1px 0" class="lbl">Billing period</td><td style="border:0;padding:1px 0">${U.fdate(inv.periodFrom)} – ${U.fdate(inv.periodTo)}</td></tr>` : ''}
        ${inv.reference ? `<tr><td style="border:0;padding:1px 0" class="lbl">PO / Ref.</td><td style="border:0;padding:1px 0">${U.esc(inv.reference)}</td></tr>` : ''}
        <tr><td style="border:0;padding:1px 0" class="lbl">Reverse charge</td><td style="border:0;padding:1px 0">No</td></tr></table></td></tr></table>
      ${trip}${this.linesTable(lines, intra)}
      <table style="margin-top:10px"><tr><td style="vertical-align:top;padding-right:16px">${this.taxSummary(lines, intra)}${zeroNote}</td>
        <td style="width:310px;vertical-align:top">${this.totals(inv, intra, inv.status === 'Posted' && paid > 0 ? `<tr><td>Amount received</td><td class="r">${U.num(paid)}</td></tr><tr><td><b>Balance due</b></td><td class="r"><b>₹ ${U.num(bal)}</b></td></tr>` : '')}</td></tr></table>
      <div class="words">${U.words(inv.total)}</div>
      ${inv.notes ? `<div style="margin-top:8px"><span class="lbl">Notes</span><div class="desc">${U.esc(inv.notes)}</div></div>` : ''}
      <table style="margin-top:12px"><tr><td class="box" style="width:55%">${this.bankBlock(bal, inv.number)}</td>
        <td class="box"><div class="lbl">Terms &amp; conditions</div><div class="desc small">${U.esc(inv.terms || s.invoiceTerms || '')}</div></td></tr></table>
      ${this.signBlock()}<div class="foot">${U.esc(s.invoiceFooter || '')}</div></div>`;
  },

  paymentSchedule(b) {
    const cu = Store.find('Customers', b.customerId) || {};
    const s = Engine.bookingStats(b); const rows = instalmentRows(s);
    return `<div class="paper">${this.header('PAYMENT SCHEDULE', 'Booking ' + U.esc(b.number || ''))}
      <table class="meta"><tr><td>${this.partyBlock(cu, 'Customer')}</td><td><div class="lbl">Tour</div><b>${U.esc(b.title || '')}</b><br>${U.esc(b.destination || '')}
        ${b.startDate ? `<br>Travel: ${U.fdate(b.startDate)}${b.endDate ? ' to ' + U.fdate(b.endDate) : ''}` : ''}${U.n(b.pax) ? `<br>Travellers: ${U.n(b.pax)}` : ''}
        <br>Package value: <b>₹ ${U.num(s.contract)}</b></td></tr></table>
      <table class="items"><tr><th>#</th><th>Due date</th><th>Particulars</th><th class="r">Amount</th><th class="r">Received</th><th class="r">Balance</th><th>Status</th></tr>
        ${rows.map(r => `<tr><td class="c">${r.no}</td><td>${U.fdate(r.date)}</td><td>${U.esc(r.note || '')}</td><td class="r">${U.num(r.amount)}</td><td class="r">${U.num(r.paid)}</td><td class="r">${U.num(r.pending)}</td><td>${r.status}</td></tr>`).join('')}
        <tr><td></td><td colspan="2"><b>Total</b></td><td class="r"><b>${U.num(U.sum(rows, 'amount'))}</b></td><td class="r"><b>${U.num(U.sum(rows, 'paid'))}</b></td><td class="r"><b>${U.num(U.sum(rows, 'pending'))}</b></td><td></td></tr></table>
      ${b.travellers ? `<div style="margin-top:10px"><span class="lbl">Travellers</span><div class="desc">${U.esc(b.travellers)}</div></div>` : ''}
      <table style="margin-top:12px"><tr><td class="box">${this.bankBlock(U.sum(rows.filter(r => r.date <= U.addDays(U.today(), 30)), 'pending'), b.number)}</td></tr></table>
      <div class="small" style="margin-top:8px">Tax invoices are issued separately. Cancellation charges apply as per airline, hotel and supplier policies.</div>
      ${this.signBlock()}<div class="foot">${U.esc(Store.settings.invoiceFooter || '')}</div></div>`;
  },

  creditNote(cn) {
    const cu = Store.find('Customers', cn.customerId) || {};
    const lines = (Engine.ctx().cnLinesBy.get(cn.id) || []).slice().sort((a, b) => a.lineNo - b.lineNo);
    const intra = Engine.isIntra(cn.placeOfSupply);
    const inv = Store.find('Invoices', cn.invoiceId);
    return `<div class="paper">${cn.status === 'Void' ? '<div class="wm">CANCELLED</div>' : ''}${this.header('CREDIT NOTE', 'ORIGINAL FOR RECIPIENT')}
      <table class="meta"><tr><td>${this.partyBlock(cu, 'Issued to')}</td><td>
        <div class="lbl">Credit note no.</div><b>${U.esc(cn.number || 'DRAFT')}</b><div class="lbl" style="margin-top:4px">Date</div>${U.fdate(cn.date)}
        ${inv ? `<div class="lbl" style="margin-top:4px">Against invoice</div>${U.esc(inv.number)} dated ${U.fdate(inv.date)}` : ''}
        <div class="lbl" style="margin-top:4px">Place of supply</div>${U.esc(stateLabel(cn.placeOfSupply))}
        <div class="lbl" style="margin-top:4px">Reason</div>${U.esc(cn.reason || '')}</td></tr></table>
      ${this.linesTable(lines, intra)}
      <table style="margin-top:10px"><tr><td style="vertical-align:top;padding-right:16px">${this.taxSummary(lines, intra)}</td><td style="width:310px;vertical-align:top">${this.totals(cn, intra)}</td></tr></table>
      <div class="words">${U.words(cn.total)}</div>${cn.notes ? `<div style="margin-top:8px" class="desc">${U.esc(cn.notes)}</div>` : ''}
      ${this.signBlock()}<div class="foot">${U.esc(Store.settings.invoiceFooter || '')}</div></div>`;
  },

  receipt(r) {
    const cu = Store.find('Customers', r.customerId) || {};
    const allocs = Engine.allocsFrom(r.id);
    const settle = U.r2(U.n(r.amount) + U.n(r.tdsAmount));
    return `<div class="paper">${r.status === 'Void' ? '<div class="wm">CANCELLED</div>' : ''}${this.header('PAYMENT RECEIPT', '')}
      <table class="meta"><tr><td>${this.partyBlock(cu, 'Received from')}</td><td><div class="lbl">Receipt no.</div><b>${U.esc(r.number)}</b>
        <div class="lbl" style="margin-top:4px">Date</div>${U.fdate(r.date)}<div class="lbl" style="margin-top:4px">Mode</div>${U.esc(r.mode)} ${r.reference ? '· Ref ' + U.esc(r.reference) : ''}
        <div class="lbl" style="margin-top:4px">Deposited to</div>${U.esc(Engine.accName(r.accountId))}</td></tr></table>
      <table class="items"><tr><th>Applied to</th><th>Date</th><th class="r">Amount</th></tr>
        ${allocs.map(a => { const d = Store.find('Invoices', a.targetId); return `<tr><td>${d ? U.esc(d.number) : 'Opening balance'}</td><td>${d ? U.fdate(d.date) : ''}</td><td class="r">${U.num(a.amount)}</td></tr>`; }).join('')}
        ${settle - U.sum(allocs, 'amount') > 0.009 ? `<tr><td>Advance / on account</td><td></td><td class="r">${U.num(settle - U.sum(allocs, 'amount'))}</td></tr>` : ''}</table>
      <table class="tot" style="width:300px;margin-left:auto;margin-top:8px"><tr><td>Amount received</td><td class="r">${U.num(r.amount)}</td></tr>
        ${U.n(r.tdsAmount) ? `<tr><td>TDS deducted ${r.tdsSection ? '(' + U.esc(r.tdsSection) + ')' : ''}</td><td class="r">${U.num(r.tdsAmount)}</td></tr>` : ''}
        <tr class="g"><td>Total settled</td><td class="r">₹ ${U.num(settle)}</td></tr></table>
      <div class="words">${U.words(r.amount)}</div>${this.signBlock()}<div class="foot">${U.esc(Store.settings.invoiceFooter || '')}</div></div>`;
  },

  statement(custId, from, to) {
    const cu = Store.find('Customers', custId) || {};
    const L = Engine.partyLedger('C', custId, from, to);
    const open = Engine.openDocsForCustomer(custId, to);
    const totalDr = U.sum(L.rows, 'dr'), totalCr = U.sum(L.rows, 'cr');
    return `<div class="paper">${this.header('STATEMENT OF ACCOUNT', `${U.fdate(from)} to ${U.fdate(to)}`)}
      <table class="meta"><tr><td>${this.partyBlock(cu, 'Customer')}</td><td><div class="lbl">Opening balance</div>${U.drcr(L.opening)}
        <div class="lbl" style="margin-top:4px">Invoiced / debits</div>${U.num(totalDr)}<div class="lbl" style="margin-top:4px">Payments / credits</div>${U.num(totalCr)}
        <div class="lbl" style="margin-top:4px">Closing balance</div><b style="font-size:14px">${U.drcr(L.closing)}</b></td></tr></table>
      <table class="items"><tr><th>Date</th><th>Particulars</th><th>Voucher</th><th class="r">Debit</th><th class="r">Credit</th><th class="r">Balance</th></tr>
        <tr><td>${U.fdate(from)}</td><td>Opening balance</td><td></td><td></td><td></td><td class="r">${U.drcr(L.opening)}</td></tr>
        ${L.rows.map(p => `<tr><td>${U.fdate(p.d)}</td><td>${U.esc(p.vt)}</td><td>${U.esc(p.vno || '')}</td><td class="r">${p.dr ? U.num(p.dr) : ''}</td><td class="r">${p.cr ? U.num(p.cr) : ''}</td><td class="r">${U.drcr(p.bal)}</td></tr>`).join('')}
        <tr><td></td><td><b>Closing balance</b></td><td></td><td class="r"><b>${U.num(totalDr)}</b></td><td class="r"><b>${U.num(totalCr)}</b></td><td class="r"><b>${U.drcr(L.closing)}</b></td></tr></table>
      ${open.length ? `<div class="lbl" style="margin-top:14px">Outstanding invoices as on ${U.fdate(to)}</div>
      <table class="items"><tr><th>Invoice</th><th>Date</th><th>Due date</th><th class="r">Days overdue</th><th class="r">Amount</th><th class="r">Balance</th></tr>
        ${open.map(d => `<tr><td>${U.esc(d.number)}</td><td>${U.fdate(d.date)}</td><td>${U.fdate(d.dueDate)}</td><td class="r">${d.dueDate ? Math.max(0, U.diffDays(d.dueDate, to)) : ''}</td><td class="r">${U.num(d.total)}</td><td class="r">${U.num(d.balance)}</td></tr>`).join('')}</table>` : ''}
      <table style="margin-top:12px"><tr><td class="box">${this.bankBlock(Math.max(L.closing, 0), 'Statement ' + (cu.code || ''))}</td></tr></table>
      ${this.signBlock()}<div class="foot">${U.esc(Store.settings.invoiceFooter || '')}</div></div>`;
  },

  fullHtml(inner, title = 'Document') {
    return `<!doctype html><html><head><meta charset="utf-8"><title>${U.esc(title)}</title><style>@page{size:A4;margin:10mm}body{margin:0}${this.css}</style></head><body>${inner}</body></html>`;
  },
  async preview(el, htmlFn) { await this.loadLogo(); el.innerHTML = `<style>${this.css}</style><div class="doc-preview">${htmlFn()}</div>`; },
  async print(htmlFn, title) {
    await this.loadLogo();
    const root = document.getElementById('print-root');
    root.innerHTML = `<style>${this.css}</style>${htmlFn()}`;
    const old = document.title; if (title) document.title = title;
    setTimeout(() => { window.print(); document.title = old; }, 150);
  },
  /** Opens an email composer modal; sends via Apps Script MailApp with a PDF attachment. */
  async emailDialog({ to = '', cc = '', subject, body, htmlFn, fileName, table, recordId, onSent }) {
    await this.loadLogo();
    const m = UI.modal({
      title: 'Send email', size: 'lg',
      body: `<div class="form"><div class="f c12"><label>To <span class="req">*</span></label><input name="to" value="${U.esc(to)}" placeholder="name@example.com, other@example.com"></div>
        <div class="f c12"><label>CC</label><input name="cc" value="${U.esc(cc)}"></div>
        <div class="f c12"><label>Subject</label><input name="subject" value="${U.esc(subject)}"></div>
        <div class="f c12"><label>Message</label><textarea name="body" style="min-height:180px">${U.esc(body)}</textarea></div>
        ${htmlFn ? `<div class="f c12"><label class="check"><input type="checkbox" name="attach" checked> Attach PDF (${U.esc(fileName)})</label></div>` : ''}</div>
        ${API.isDemo() ? '<div class="alert warn" style="margin-top:10px">Demo mode: email sending works only when connected to the Google Sheets backend.</div>' : ''}`,
      buttons: [{ label: 'Cancel' }, {
        label: 'Send', cls: 'btn-primary', onClick: async el => {
          const v = k => el.querySelector(`[name=${k}]`); if (!v('to').value.trim()) { UI.toast('Recipient is required', 'err'); return false; }
          const html = `<div style="font-family:Arial,sans-serif;font-size:14px;color:#1d2333;line-height:1.5">${U.esc(v('body').value).replace(/\n/g, '<br>')}</div>`;
          const payload = { to: v('to').value.trim(), cc: v('cc').value.trim(), subject: v('subject').value, html, table, recordId };
          if (htmlFn && v('attach') && v('attach').checked) { payload.pdfHtml = this.fullHtml(htmlFn(), fileName); payload.fileName = fileName; }
          const r = await UI.run(() => API.call('sendEmail', payload));
          UI.toast(`Email sent${r && r.remaining !== undefined ? ` · ${r.remaining} emails left today` : ''}`, 'ok');
          if (onSent) await onSent();
        }
      }]
    });
    return m;
  }
};
