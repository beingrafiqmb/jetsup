/* Jetsup Books — core: utilities, constants, API, store, UI components */
'use strict';

/* ================================ Utilities ================================ */
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const U = {
  pad: (n, l = 2) => String(n).padStart(l, '0'),
  iso: d => `${d.getFullYear()}-${U.pad(d.getMonth() + 1)}-${U.pad(d.getDate())}`,
  parse: s => { if (!s) return null; const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); },
  today: () => U.iso(new Date()),
  addDays: (s, n) => { const d = U.parse(s); d.setDate(d.getDate() + Number(n || 0)); return U.iso(d); },
  diffDays: (a, b) => Math.round((U.parse(b) - U.parse(a)) / 86400000), // b - a
  dim: (y, m) => new Date(y, m + 1, 0).getDate(),
  som: s => String(s).slice(0, 8) + '01',
  eom: s => { const d = U.parse(s); return U.iso(new Date(d.getFullYear(), d.getMonth() + 1, 0)); },
  addMonths: (s, n) => { const d = U.parse(s); const day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); d.setDate(Math.min(day, U.dim(d.getFullYear(), d.getMonth()))); return U.iso(d); },
  fy: s => {
    const d = U.parse(s || U.today()); const y = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1;
    return { start: `${y}-04-01`, end: `${y + 1}-03-31`, label: `FY ${y}-${String(y + 1).slice(2)}`, short: `${String(y).slice(2)}-${String(y + 1).slice(2)}`, y };
  },
  fdate: s => { if (!s || s.startsWith('0000')) return ''; const d = U.parse(s); return `${U.pad(d.getDate())}-${MONTHS[d.getMonth()]}-${d.getFullYear()}`; },
  gdate: s => { const d = U.parse(s); return `${U.pad(d.getDate())}-${U.pad(d.getMonth() + 1)}-${d.getFullYear()}`; }, // dd-mm-yyyy for GST portal
  mlabel: s => { const d = U.parse(s); return `${MONTHS[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`; },
  n: v => { const x = parseFloat(String(v ?? '').replace(/,/g, '')); return isFinite(x) ? x : 0; },
  r2: v => Math.round((Number(v) + Number.EPSILON) * 100) / 100,
  nf: new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  nf0: new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }),
  num: v => U.nf.format(U.r2(v || 0)),
  money: v => (v < 0 ? '-₹' : '₹') + U.nf.format(Math.abs(U.r2(v || 0))),
  short: v => { const a = Math.abs(v); const s = v < 0 ? '-' : ''; if (a >= 1e7) return s + '₹' + (a / 1e7).toFixed(2) + ' Cr'; if (a >= 1e5) return s + '₹' + (a / 1e5).toFixed(2) + ' L'; return s + '₹' + U.nf0.format(a); },
  drcr: v => v === 0 || Math.abs(v) < 0.005 ? '0.00' : U.num(Math.abs(v)) + (v > 0 ? ' Dr' : ' Cr'),
  esc: s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
  uid: () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9),
  sum: (arr, f) => U.r2((arr || []).reduce((s, x) => s + U.n(typeof f === 'function' ? f(x) : x[f]), 0)),
  groupBy: (arr, f) => { const m = new Map(); (arr || []).forEach(x => { const k = typeof f === 'function' ? f(x) : x[f]; if (!m.has(k)) m.set(k, []); m.get(k).push(x); }); return m; },
  maxDate: (a, b) => (!a ? b : !b ? a : a > b ? a : b),
  minDate: (a, b) => (!a ? b : !b ? a : a < b ? a : b),
  debounce: (fn, ms = 250) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; },
  words(num) {
    const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
    const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
    const two = n => n < 20 ? a[n] : b[Math.floor(n / 10)] + (n % 10 ? ' ' + a[n % 10] : '');
    const three = n => (n >= 100 ? a[Math.floor(n / 100)] + ' Hundred' + (n % 100 ? ' ' : '') : '') + (n % 100 ? two(n % 100) : '');
    const conv = n => {
      if (n === 0) return 'Zero';
      let s = ''; const cr = Math.floor(n / 1e7); n %= 1e7; const lk = Math.floor(n / 1e5); n %= 1e5; const th = Math.floor(n / 1000); n %= 1000;
      if (cr) s += conv(cr) + ' Crore '; if (lk) s += two(lk) + ' Lakh '; if (th) s += two(th) + ' Thousand '; if (n) s += three(n);
      return s.trim();
    };
    const v = Math.abs(U.r2(num)); const r = Math.floor(v); const p = Math.round((v - r) * 100);
    return 'Rupees ' + conv(r) + (p ? ' and ' + two(p) + ' Paise' : '') + ' Only';
  },
  csvCell: v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; },
  toCSV: (headers, rows) => [headers, ...rows].map(r => r.map(U.csvCell).join(',')).join('\r\n'),
  download(name, content, mime = 'text/csv;charset=utf-8') {
    const blob = content instanceof Blob ? content : new Blob([mime.startsWith('text/csv') ? '﻿' + content : content], { type: mime });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  },
  parseCSV(text) {
    const rows = []; let row = [], cur = '', q = false;
    text = text.replace(/^﻿/, '');
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
      else if (ch === '"') q = true;
      else if (ch === ',') { row.push(cur); cur = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
      else cur += ch;
    }
    if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
    return rows.filter(r => r.some(c => c.trim() !== ''));
  },
  validGSTIN: g => /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(String(g || '').toUpperCase()),
  initials: s => String(s || '?').split(/\s+/).map(x => x[0]).join('').slice(0, 2).toUpperCase()
};

/* Page renderers are registered on this object by the views-*.js files */
const Views = {};

/* ================================ Constants ================================ */
const STATES = [
  ['01', 'Jammu and Kashmir'], ['02', 'Himachal Pradesh'], ['03', 'Punjab'], ['04', 'Chandigarh'], ['05', 'Uttarakhand'], ['06', 'Haryana'], ['07', 'Delhi'],
  ['08', 'Rajasthan'], ['09', 'Uttar Pradesh'], ['10', 'Bihar'], ['11', 'Sikkim'], ['12', 'Arunachal Pradesh'], ['13', 'Nagaland'], ['14', 'Manipur'],
  ['15', 'Mizoram'], ['16', 'Tripura'], ['17', 'Meghalaya'], ['18', 'Assam'], ['19', 'West Bengal'], ['20', 'Jharkhand'], ['21', 'Odisha'], ['22', 'Chhattisgarh'],
  ['23', 'Madhya Pradesh'], ['24', 'Gujarat'], ['26', 'Dadra and Nagar Haveli and Daman and Diu'], ['27', 'Maharashtra'], ['29', 'Karnataka'], ['30', 'Goa'],
  ['31', 'Lakshadweep'], ['32', 'Kerala'], ['33', 'Tamil Nadu'], ['34', 'Puducherry'], ['35', 'Andaman and Nicobar Islands'], ['36', 'Telangana'],
  ['37', 'Andhra Pradesh'], ['38', 'Ladakh'], ['97', 'Other Territory'], ['96', 'Outside India (Export)']
];
const STATE_NAME = Object.fromEntries(STATES);
const stateLabel = c => c ? `${STATE_NAME[c] || ''} (${c})` : '';

const ACCOUNT_GROUPS = {
  Asset: ['Cash-in-Hand', 'Bank Accounts', 'Sundry Debtors', 'Current Assets', 'Input Tax Credits', 'Fixed Assets', 'Investments'],
  Liability: ['Sundry Creditors', 'Duties & Taxes', 'Current Liabilities', 'Provisions', 'Loans'],
  Equity: ['Capital Account', 'Reserves & Surplus'],
  Income: ['Sales Accounts', 'Direct Income', 'Indirect Income'],
  Expense: ['Direct Expenses', 'Purchase Accounts', 'Indirect Expenses']
};

const DEFAULT_ACCOUNTS = [
  ['acc_cash', '1000', 'Cash in Hand', 'Asset', 'Cash-in-Hand'],
  ['acc_bank', '1010', 'Bank Account (Current)', 'Asset', 'Bank Accounts'],
  ['acc_debtors', '1100', 'Sundry Debtors', 'Asset', 'Sundry Debtors'],
  ['acc_tdsrec', '1200', 'TDS Receivable', 'Asset', 'Current Assets'],
  ['acc_advances', '1300', 'Advances & Security Deposits', 'Asset', 'Current Assets'],
  ['acc_icgst', '1400', 'Input CGST', 'Asset', 'Input Tax Credits'],
  ['acc_isgst', '1401', 'Input SGST', 'Asset', 'Input Tax Credits'],
  ['acc_iigst', '1402', 'Input IGST', 'Asset', 'Input Tax Credits'],
  ['acc_fa_net', '1500', 'Furniture, Fixtures & Vehicles', 'Asset', 'Fixed Assets'],
  ['acc_fa_comp', '1510', 'Computers & Office Equipment', 'Asset', 'Fixed Assets'],
  ['acc_supadv', '1310', 'Advances to Suppliers (Hotels, Airlines, DMCs)', 'Asset', 'Current Assets'],
  ['acc_creditors', '2000', 'Sundry Creditors', 'Liability', 'Sundry Creditors'],
  ['acc_ocgst', '2100', 'Output CGST', 'Liability', 'Duties & Taxes'],
  ['acc_osgst', '2101', 'Output SGST', 'Liability', 'Duties & Taxes'],
  ['acc_oigst', '2102', 'Output IGST', 'Liability', 'Duties & Taxes'],
  ['acc_rcm', '2103', 'GST Payable on Reverse Charge', 'Liability', 'Duties & Taxes'],
  ['acc_tdspay', '2200', 'TDS Payable', 'Liability', 'Duties & Taxes'],
  ['acc_tcspay', '2210', 'TCS Payable (Overseas Tour Packages)', 'Liability', 'Duties & Taxes'],
  ['acc_pureagent', '2300', 'Pure Agent Recoveries (Air fares, visa & fees)', 'Liability', 'Current Liabilities'],
  ['acc_loans', '2500', 'Loans & Borrowings', 'Liability', 'Loans'],
  ['acc_capital', '3000', 'Capital Account', 'Equity', 'Capital Account'],
  ['acc_obe', '3100', 'Opening Balance Difference', 'Equity', 'Capital Account'],
  ['acc_sales_dom', '4000', 'Sales - Domestic Tour Packages', 'Income', 'Sales Accounts'],
  ['acc_sales_intl', '4010', 'Sales - International Tour Packages', 'Income', 'Sales Accounts'],
  ['acc_sales_mice', '4020', 'Sales - MICE & Corporate Events', 'Income', 'Sales Accounts'],
  ['acc_sales_air', '4030', 'Air Ticketing Service Fees', 'Income', 'Sales Accounts'],
  ['acc_sales_hotel', '4040', 'Hotel Booking Income', 'Income', 'Sales Accounts'],
  ['acc_sales_trans', '4050', 'Cab & Coach Hire Income', 'Income', 'Sales Accounts'],
  ['acc_sales_visa', '4060', 'Visa & Documentation Fees', 'Income', 'Sales Accounts'],
  ['acc_sales_other', '4090', 'Other Operating Revenue', 'Income', 'Sales Accounts'],
  ['acc_comm_inc', '4110', 'Commission from Airlines / Hotels', 'Income', 'Direct Income'],
  ['acc_int_inc', '4100', 'Interest on Delayed Payments', 'Income', 'Indirect Income'],
  ['acc_other_inc', '4200', 'Other Income', 'Income', 'Indirect Income'],
  ['acc_cost_hotel', '5000', 'Hotel & Accommodation Costs', 'Expense', 'Direct Expenses'],
  ['acc_cost_air', '5010', 'Air Tickets (bought as principal)', 'Expense', 'Direct Expenses'],
  ['acc_cost_trans', '5020', 'Transport, Cab & Coach Hire', 'Expense', 'Direct Expenses'],
  ['acc_cost_dmc', '5030', 'Overseas DMC / Ground Handling', 'Expense', 'Direct Expenses'],
  ['acc_cost_event', '5040', 'Venue, Event & Activity Costs', 'Expense', 'Direct Expenses'],
  ['acc_cost_visa', '5050', 'Visa, Insurance & Permits', 'Expense', 'Direct Expenses'],
  ['acc_cost_guide', '5060', 'Tour Managers, Guides & Escorts', 'Expense', 'Direct Expenses'],
  ['acc_cost_comm', '5070', 'Commission to Sub-agents', 'Expense', 'Direct Expenses'],
  ['acc_salary', '6000', 'Salaries & Wages', 'Expense', 'Indirect Expenses'],
  ['acc_rent', '6010', 'Rent', 'Expense', 'Indirect Expenses'],
  ['acc_power', '6020', 'Electricity & Power', 'Expense', 'Indirect Expenses'],
  ['acc_telecom', '6030', 'Telephone & Communication', 'Expense', 'Indirect Expenses'],
  ['acc_mkt', '6035', 'Marketing & Advertising', 'Expense', 'Indirect Expenses'],
  ['acc_travel', '6040', 'Staff Travel & Conveyance', 'Expense', 'Indirect Expenses'],
  ['acc_repairs', '6050', 'Repairs & Maintenance', 'Expense', 'Indirect Expenses'],
  ['acc_prof', '6060', 'Professional & Legal Fees', 'Expense', 'Indirect Expenses'],
  ['acc_bankchg', '6070', 'Bank Charges', 'Expense', 'Indirect Expenses'],
  ['acc_roundoff', '6080', 'Round Off', 'Expense', 'Indirect Expenses'],
  ['acc_baddebt', '6090', 'Bad Debts Written Off', 'Expense', 'Indirect Expenses'],
  ['acc_discount', '6100', 'Discount Allowed', 'Expense', 'Indirect Expenses'],
  ['acc_fin_exp', '6110', 'Interest & Finance Charges', 'Expense', 'Indirect Expenses'],
  ['acc_misc', '6190', 'Miscellaneous Expenses', 'Expense', 'Indirect Expenses']
];
const SYS = { debtors: 'acc_debtors', creditors: 'acc_creditors' };

// [id, name, category, type, SAC, unit, rate, GST %, income account, pure agent]
const DEFAULT_ITEMS = [
  ['itm_dom', 'Domestic Tour Package', 'Tour package', 'Service', '998555', 'Pax', 0, 5, 'acc_sales_dom', 'N'],
  ['itm_intl', 'International Tour Package', 'Tour package', 'Service', '998555', 'Pax', 0, 5, 'acc_sales_intl', 'N'],
  ['itm_mice', 'MICE / Corporate Event Management', 'MICE & events', 'Service', '998596', 'Nos', 0, 18, 'acc_sales_mice', 'N'],
  ['itm_airfare', 'Air Fare (reimbursement as pure agent)', 'Air tickets', 'Service', '', 'Ticket', 0, 0, 'acc_pureagent', 'Y'],
  ['itm_airfee', 'Air Ticketing Service Fee', 'Air tickets', 'Service', '998551', 'Ticket', 0, 18, 'acc_sales_air', 'N'],
  ['itm_hotelfee', 'Hotel Booking Service Fee', 'Hotels', 'Service', '998552', 'Booking', 0, 18, 'acc_sales_hotel', 'N'],
  ['itm_cab', 'Cab / Coach Hire', 'Transport', 'Service', '996601', 'Day', 0, 5, 'acc_sales_trans', 'N'],
  ['itm_visafee', 'Visa Assistance Fee', 'Visa', 'Service', '998559', 'Pax', 0, 18, 'acc_sales_visa', 'N'],
  ['itm_visachg', 'Visa / Embassy Fee (reimbursement as pure agent)', 'Visa', 'Service', '', 'Pax', 0, 0, 'acc_pureagent', 'Y']
];

const GST_SCHEMES = [['TOUR5', 'Tour operator 5% (no ITC)'], ['STD', 'Standard rates with ITC']];
const TRIP_TYPES = ['Domestic tour', 'International tour', 'MICE / corporate event', 'Air tickets', 'Hotel booking', 'Cab / transport', 'Visa', 'Other'];
const BOOKING_STATUS = ['Enquiry', 'Confirmed', 'Completed', 'Cancelled'];
const CUSTOMER_TYPES = ['Corporate', 'Individual', 'Travel agent'];

const DEFAULT_SETTINGS = {
  companyName: 'Jetsup', legalName: '', tagline: 'Tours · MICE · Corporate Travel · Air Ticketing',
  address: '', city: '', stateCode: '', pincode: '', gstin: '', pan: '', cin: '', email: '', phone: '', website: '',
  bankName: '', bankAccountName: '', bankAccountNo: '', bankIfsc: '', bankBranch: '', upiId: '',
  'prefix.BK': 'BK/', 'prefix.INV': 'JET/', 'prefix.CN': 'CN/', 'prefix.RV': 'RV/', 'prefix.PB': 'PB/', 'prefix.PV': 'PV/', 'prefix.EX': 'EX/', 'prefix.JV': 'JV/',
  defaultCreditDays: '15', defaultTdsRate: '2', interestRate: '18', interestGraceDays: '0', interestGstRate: '18', interestSac: '998559', interestMinAmount: '100',
  defaultGstScheme: 'TOUR5', tcsRate: '2',
  tourGstNote: 'Tour operator service: GST charged @ 5%. Input tax credit on goods and services used for supplying this service has not been taken (Notification 11/2017-Central Tax (Rate), S. No. 23).',
  pureAgentNote: 'Reimbursements are recovered as a pure agent of the recipient (Rule 33, CGST Rules 2017) and are excluded from the value of taxable supply.',
  tcsNote: 'TCS collected on overseas tour programme package under Section 394 of the Income-tax Act, 2025 against the PAN of the buyer.',
  roundOff: 'Y', lockDate: '', logoUrl: 'assets/logo.jpg', signatory: 'Authorised Signatory',
  invoiceTerms: '1. Please pay within the due date mentioned above.\n2. Interest @ 18% p.a. will be charged on payments received after the due date.\n3. Please deduct TDS only on our service value, not on GST or pure-agent reimbursements, and share the TDS certificate every quarter.\n4. Cancellations and refunds are subject to the airline, hotel and supplier policies.\n5. All disputes are subject to local jurisdiction.',
  invoiceFooter: 'This is a computer generated document and does not require a physical signature.',
  reminderSubject: 'Payment reminder: outstanding dues of {amount} with {company}',
  reminderBody: 'Dear {customer},\n\nThis is a gentle reminder that the following invoices are outstanding as on {date}. The total amount due is {amount}.\n\n{table}\n\nKindly arrange the payment at the earliest. If you have already paid, please share the payment details so we can update our records.\n\nRegards,\nAccounts Team\n{company}'
};

const SEQ_OF = { Bookings: 'BK', Invoices: 'INV', CreditNotes: 'CN', Receipts: 'RV', Bills: 'PB', Payments: 'PV', Expenses: 'EX', Journals: 'JV' };
const PAY_MODES = ['NEFT', 'RTGS', 'IMPS', 'UPI', 'Cheque', 'Cash', 'Card', 'Other'];
const ROLES = { admin: 'Admin', accountant: 'Accountant', viewer: 'Viewer' };

/* ================================== API ================================== */
const API = {
  get url() { return localStorage.getItem('jsb_api_url') || (window.APP_CONFIG && APP_CONFIG.API_URL) || ''; },
  get mode() { return localStorage.getItem('jsb_mode') || (this.url ? 'remote' : ''); },
  get token() { return localStorage.getItem('jsb_token') || ''; },
  set token(v) { v ? localStorage.setItem('jsb_token', v) : localStorage.removeItem('jsb_token'); },
  isDemo() { return this.mode === 'demo'; },
  async call(action, payload = {}) {
    if (this.isDemo()) return Demo.handle(action, payload);
    if (!this.url) throw new Error('Backend URL is not configured');
    let res;
    try {
      res = await fetch(this.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ action, token: this.token }, payload)) });
    } catch (e) { throw new Error('Cannot reach the Google Sheets backend. Check your internet connection and the Web App URL.'); }
    let j;
    try { j = await res.json(); } catch (e) { throw new Error('Unexpected response from backend. Make sure the Web App is deployed with access "Anyone".'); }
    if (!j.ok) {
      const err = new Error(j.error || 'Request failed'); err.code = j.code;
      if (j.code === 'AUTH' && action !== 'login') { this.token = ''; setTimeout(() => App.showLogin(j.error), 0); }
      throw err;
    }
    return j.data;
  }
};

/* Offline demo backend (browser localStorage) — mirrors the Apps Script API */
const Demo = {
  key: 'jsb_demo_db',
  db() {
    let d = null; try { d = JSON.parse(localStorage.getItem(this.key)); } catch (e) { /* ignore */ }
    if (!d) d = { tables: {}, settings: { companyName: 'Jetsup' }, users: [{ id: 'u_admin', username: 'admin', name: 'Demo Admin', role: 'admin', active: 'Y', email: '' }], audit: [] };
    return d;
  },
  save(d) { try { localStorage.setItem(this.key, JSON.stringify(d)); } catch (e) { throw new Error('Browser storage is full. Demo data could not be saved.'); } },
  reset() { localStorage.removeItem(this.key); },
  fy(date) { return U.fy(date || U.today()).short; },
  async handle(action, p) {
    await new Promise(r => setTimeout(r, 60));
    const d = this.db(); const now = new Date().toISOString().slice(0, 19);
    const me = { id: 'u_admin', username: 'admin', name: 'Demo Admin', role: 'admin' };
    switch (action) {
      case 'ping': return { app: 'demo' };
      case 'login': return { token: 'demo', user: me };
      case 'logout': return true;
      case 'bootstrap': return { tables: d.tables, settings: d.settings, users: d.users, me };
      case 'saveSettings': Object.assign(d.settings, p.settings); this.save(d); return d.settings;
      case 'changePassword': return true;
      case 'audit': return d.audit.slice(-1500);
      case 'saveUser': {
        let u = d.users.find(x => x.id === p.user.id);
        if (!u) { u = { id: U.uid() }; d.users.push(u); }
        Object.assign(u, { username: p.user.username, name: p.user.name, email: p.user.email, role: p.user.role, active: p.user.active || 'Y' });
        this.save(d); return u;
      }
      case 'deleteUser': d.users = d.users.filter(u => u.id !== p.id); this.save(d); return true;
      case 'sendEmail': throw new Error('Email is not available in demo mode. Connect the Google Sheets backend to send emails.');
      case 'commit': {
        const T = d.tables; const results = [];
        for (const op of p.ops) {
          const rows = T[op.table] || (T[op.table] = []);
          if (op.op === 'upsert') {
            const rec = Object.assign({}, op.record); if (!rec.id) rec.id = U.uid();
            const ix = rows.findIndex(r => r.id === rec.id); const prev = ix >= 0 ? rows[ix] : null;
            if (prev && prev.number && !rec.number) rec.number = prev.number;
            const seq = SEQ_OF[op.table];
            if (seq && !rec.number && rec.status && rec.status !== 'Draft') {
              const fy = this.fy(rec.date), k = `seq.${seq}.${fy}`; const n = (+d.settings[k] || 0) + 1; d.settings[k] = String(n);
              const pre = d.settings['prefix.' + seq] ?? DEFAULT_SETTINGS['prefix.' + seq];
              rec.number = `${pre}${fy}/${U.pad(n, 4)}`;
            }
            rec.updatedAt = now; if (!prev) { rec.createdAt = now; rec.createdBy = 'admin'; }
            const merged = Object.assign({}, prev || {}, rec);
            if (ix >= 0) rows[ix] = merged; else rows.push(merged);
            results.push(merged);
            if (!/Lines$|Allocations/.test(op.table)) d.audit.push({ id: U.uid(), timestamp: now, user: 'admin', action: prev ? 'update' : 'create', table: op.table, recordId: merged.id, details: merged.number || merged.name || '' });
          } else if (op.op === 'delete') {
            T[op.table] = rows.filter(r => r.id !== op.id); results.push(null);
            d.audit.push({ id: U.uid(), timestamp: now, user: 'admin', action: 'delete', table: op.table, recordId: op.id, details: '' });
          } else if (op.op === 'deleteWhere') {
            T[op.table] = rows.filter(r => String(r[op.field]) !== String(op.value)); results.push(null);
          }
        }
        if (d.audit.length > 3000) d.audit = d.audit.slice(-2000);
        this.save(d);
        return { results: JSON.parse(JSON.stringify(results)), settings: d.settings };
      }
    }
    throw new Error('Unknown action ' + action);
  }
};

/* ================================= Store ================================= */
const TABLES = ['Accounts', 'Customers', 'Vendors', 'Items', 'Bookings', 'Invoices', 'InvoiceLines', 'Receipts', 'CreditNotes', 'CreditNoteLines',
  'Bills', 'BillLines', 'Payments', 'Expenses', 'Journals', 'JournalLines', 'Allocations', 'FollowUps'];

const Store = {
  t: {}, settings: { ...DEFAULT_SETTINGS }, rawSettings: {}, users: [], me: null,
  async load() {
    const d = await API.call('bootstrap');
    this.t = {}; TABLES.forEach(k => { this.t[k] = (d.tables && d.tables[k]) || []; });
    this.rawSettings = d.settings || {};
    this.settings = Object.assign({}, DEFAULT_SETTINGS, Object.fromEntries(Object.entries(this.rawSettings).filter(([, v]) => v !== '')));
    this.users = d.users || [];
    if (d.me) this.me = Object.assign({}, this.me || {}, d.me);
    Engine.invalidate();
  },
  get(tbl) { return this.t[tbl] || (this.t[tbl] = []); },
  find(tbl, id) { return id ? Engine.ctx().ix(tbl).get(id) : undefined; },
  can(role) { const r = this.me && this.me.role; if (role === 'write') return r === 'admin' || r === 'accountant'; if (role === 'admin') return r === 'admin'; return true; },
  async commit(ops) {
    if (!ops.length) return [];
    const res = await API.call('commit', { ops });
    ops.forEach((op, i) => {
      const arr = this.get(op.table);
      if (op.op === 'upsert') {
        const rec = res.results[i]; const ix = arr.findIndex(x => x.id === rec.id);
        if (ix >= 0) arr[ix] = rec; else arr.push(rec);
      } else if (op.op === 'delete') {
        this.t[op.table] = arr.filter(x => x.id !== op.id);
      } else if (op.op === 'deleteWhere') {
        this.t[op.table] = arr.filter(x => String(x[op.field]) !== String(op.value));
      }
    });
    if (res.settings) { this.rawSettings = res.settings; Object.entries(res.settings).forEach(([k, v]) => { if (v !== '') this.settings[k] = v; }); }
    Engine.invalidate();
    return res.results;
  },
  async saveSettings(obj) {
    const m = await API.call('saveSettings', { settings: obj });
    this.rawSettings = m; this.settings = Object.assign({}, DEFAULT_SETTINGS, Object.fromEntries(Object.entries(m).filter(([, v]) => v !== '')));
    Engine.invalidate();
  },
  up: (table, record) => ({ op: 'upsert', table, record }),
  del: (table, id) => ({ op: 'delete', table, id }),
  delWhere: (table, field, value) => ({ op: 'deleteWhere', table, field, value })
};

/* =================================== UI =================================== */
const UI = {
  $: (s, r = document) => r.querySelector(s),
  $$: (s, r = document) => Array.from(r.querySelectorAll(s)),
  toast(msg, type = '') {
    let w = UI.$('.toast-wrap'); if (!w) { w = document.createElement('div'); w.className = 'toast-wrap'; document.body.appendChild(w); }
    const t = document.createElement('div'); t.className = 'toast ' + type; t.textContent = msg; w.appendChild(t);
    setTimeout(() => t.remove(), type === 'err' ? 6000 : 3200);
  },
  busyCount: 0,
  busy(on) {
    UI.busyCount += on ? 1 : -1; if (UI.busyCount < 0) UI.busyCount = 0;
    let b = UI.$('.busy');
    if (UI.busyCount > 0 && !b) { b = document.createElement('div'); b.className = 'busy'; b.innerHTML = '<div class="spinner"></div>'; document.body.appendChild(b); }
    if (UI.busyCount === 0 && b) b.remove();
  },
  async run(fn, okMsg) {
    UI.busy(true);
    try { const r = await fn(); if (okMsg) UI.toast(okMsg, 'ok'); return r; }
    catch (e) { console.error(e); UI.toast(e.message || String(e), 'err'); throw e; }
    finally { UI.busy(false); }
  },
  modal({ title, body = '', size = '', buttons = [], onOpen }) {
    const bg = document.createElement('div'); bg.className = 'modal-bg';
    bg.innerHTML = `<div class="modal ${size}" role="dialog" aria-modal="true"><div class="modal-h"><h2>${U.esc(title)}</h2><button class="x" aria-label="Close">&times;</button></div>
      <div class="modal-b">${body}</div>${buttons.length ? `<div class="modal-f">${buttons.map((b, i) => `<button class="btn ${b.cls || ''}" data-bi="${i}">${b.label}</button>`).join('')}</div>` : ''}</div>`;
    document.body.appendChild(bg);
    const close = () => { bg.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    bg.querySelector('.x').onclick = close;
    bg.addEventListener('mousedown', e => { if (e.target === bg) close(); });
    const el = bg.querySelector('.modal');
    UI.$$('[data-bi]', bg).forEach(btn => btn.onclick = async () => {
      const b = buttons[+btn.dataset.bi];
      if (b.onClick) { btn.disabled = true; try { const r = await b.onClick(el, close); if (r !== false && b.close !== false) close(); } catch (e) { /* error already shown */ } finally { btn.disabled = false; } }
      else close();
    });
    if (onOpen) onOpen(el, close);
    const first = el.querySelector('input:not([type=hidden]):not([readonly]),select,textarea'); if (first) setTimeout(() => first.focus(), 30);
    return { el, close };
  },
  confirm(msg, { title = 'Please confirm', ok = 'Yes, continue', danger = false } = {}) {
    return new Promise(res => {
      UI.modal({ title, size: 'sm', body: `<p style="margin:0;line-height:1.5">${msg}</p>`, buttons: [
        { label: 'Cancel', onClick: () => res(false) },
        { label: ok, cls: danger ? 'btn-danger' : 'btn-primary', onClick: () => res(true) }] });
    });
  },
  /* Form builder. field: {k,l,t,req,opts,c,ph,hint,ro,step,def} */
  opts(list, val, blank) {
    const o = blank !== undefined ? [`<option value="">${U.esc(blank)}</option>`] : [];
    (list || []).forEach(x => { const [v, l] = Array.isArray(x) ? x : [x, x]; o.push(`<option value="${U.esc(v)}" ${String(v) === String(val ?? '') ? 'selected' : ''}>${U.esc(l)}</option>`); });
    return o.join('');
  },
  formHtml(fields, rec = {}) {
    return '<div class="form">' + fields.map(f => {
      if (f.t === 'sec') return `<div class="sec">${U.esc(f.l)}</div>`;
      const v = rec[f.k] ?? f.def ?? '';
      const lab = `<label for="f_${f.k}">${U.esc(f.l)}${f.req ? ' <span class="req">*</span>' : ''}</label>`;
      const common = `id="f_${f.k}" name="${f.k}" ${f.req ? 'required' : ''} ${f.ro ? 'readonly' : ''} ${f.ph ? `placeholder="${U.esc(f.ph)}"` : ''}`;
      let inp;
      if (f.t === 'select') inp = `<select ${common} ${f.ro ? 'disabled' : ''}>${UI.opts(typeof f.opts === 'function' ? f.opts() : f.opts, v, f.blank)}</select>`;
      else if (f.t === 'textarea') inp = `<textarea ${common}>${U.esc(v)}</textarea>`;
      else if (f.t === 'yn') inp = `<select ${common}>${UI.opts([['Y', 'Yes'], ['N', 'No']], v || f.def || 'Y')}</select>`;
      else if (f.t === 'number') inp = `<input type="number" step="${f.step || 'any'}" ${common} value="${U.esc(v)}">`;
      else inp = `<input type="${f.t || 'text'}" ${common} value="${U.esc(v)}" ${f.max ? `maxlength="${f.max}"` : ''}>`;
      return `<div class="f ${f.c || ''}">${lab}${inp}${f.hint ? `<div class="hint">${f.hint}</div>` : ''}</div>`;
    }).join('') + '</div>';
  },
  formRead(root, fields) {
    const o = {}; let ok = true; let firstBad = null;
    fields.forEach(f => {
      if (f.t === 'sec') return;
      const el = root.querySelector(`[name="${f.k}"]`); if (!el) return;
      let v = el.value.trim();
      if (f.t === 'number') v = v === '' ? 0 : U.n(v);
      if (f.upper) v = String(v).toUpperCase();
      el.classList.remove('invalid');
      if (f.req && (v === '' || v === null)) { ok = false; el.classList.add('invalid'); firstBad = firstBad || el; }
      o[f.k] = v;
    });
    if (!ok) { UI.toast('Please fill the required fields', 'err'); firstBad.focus(); }
    return ok ? o : null;
  },
  badge(status) {
    const map = { Paid: 'green', Posted: 'blue', Active: 'green', Matched: 'green', Applied: 'green', Overdue: 'red', Void: 'grey', Draft: 'grey', Unpaid: 'amber', 'Partially Paid': 'gold',
      'On Hold': 'red', Suspended: 'amber', Terminated: 'grey', Open: 'amber', Closed: 'grey', Pending: 'amber', 'Not due': 'blue', Inactive: 'grey', Unused: 'gold', 'Promise': 'blue' };
    return `<span class="badge ${map[status] || ''}">${U.esc(status)}</span>`;
  },
  empty(text = 'Nothing here yet', icon = '📄') { return `<div class="empty"><div class="big">${icon}</div>${text}</div>`; },
  dropdown(btnHtml, items) {
    return `<div class="dropdown">${btnHtml}<div class="menu">${items.map(i => i === '-' ? '<hr>' : `<button data-dd="${i[0]}">${i[1]}</button>`).join('')}</div></div>`;
  },
  bindDropdowns(root, handlers) {
    UI.$$('.dropdown', root).forEach(dd => {
      const btn = dd.firstElementChild;
      btn.onclick = e => { e.stopPropagation(); UI.$$('.dropdown.open').forEach(x => x !== dd && x.classList.remove('open')); dd.classList.toggle('open'); };
      UI.$$('[data-dd]', dd).forEach(b => b.onclick = e => { e.stopPropagation(); dd.classList.remove('open'); handlers[b.dataset.dd] && handlers[b.dataset.dd](); });
    });
  },
  dateRange(id, from, to, extra = '') {
    const fy = U.fy();
    const presets = [['fy', 'This FY'], ['pfy', 'Previous FY'], ['m', 'This month'], ['pm', 'Last month'], ['q', 'This quarter'], ['custom', 'Custom']];
    return `<div class="filters" id="${id}"><div class="f"><label>Period</label><select data-preset>${UI.opts(presets, 'custom')}</select></div>
      <div class="f"><label>From</label><input type="date" data-from value="${from || fy.start}"></div>
      <div class="f"><label>To</label><input type="date" data-to value="${to || U.today()}"></div>${extra}</div>`;
  },
  bindRange(root, id, cb) {
    const box = root.querySelector('#' + id); const f = box.querySelector('[data-from]'), t = box.querySelector('[data-to]'), p = box.querySelector('[data-preset]');
    p.onchange = () => {
      const td = U.today(), fy = U.fy(td);
      if (p.value === 'fy') { f.value = fy.start; t.value = fy.end; }
      if (p.value === 'pfy') { const pf = U.fy(U.addDays(fy.start, -1)); f.value = pf.start; t.value = pf.end; }
      if (p.value === 'm') { f.value = U.som(td); t.value = U.eom(td); }
      if (p.value === 'pm') { const lm = U.addDays(U.som(td), -1); f.value = U.som(lm); t.value = lm; }
      if (p.value === 'q') { const d = U.parse(td); const qm = Math.floor(((d.getMonth() + 9) % 12) / 3) * 3; const qs = U.addMonths(fy.start, qm); f.value = qs; t.value = U.eom(U.addMonths(qs, 2)); }
      cb(f.value, t.value);
    };
    f.onchange = t.onchange = () => { p.value = 'custom'; cb(f.value, t.value); };
    UI.$$('select:not([data-preset]),input:not([data-from]):not([data-to])', box).forEach(x => x.onchange = () => cb(f.value, t.value));
    return () => [f.value, t.value];
  }
};
document.addEventListener('click', () => UI.$$('.dropdown.open').forEach(x => x.classList.remove('open')));

/* ============================== Data table ============================== */
class DataTable {
  constructor(el, o) {
    this.el = typeof el === 'string' ? UI.$(el) : el;
    this.o = Object.assign({ search: true, pageSize: 50, filters: [], toolbar: '', exportName: '', emptyText: 'No records found' }, o);
    this.q = ''; this.page = 0; this.sortKey = this.o.sortKey || null; this.sortDir = this.o.sortDir || 1; this.fv = {};
    this.render();
  }
  val(r, c) { return c.value ? c.value(r) : r[c.key]; }
  cell(r, c) {
    if (c.render) return c.render(r);
    const v = this.val(r, c);
    if (c.fmt === 'money') return U.num(v); if (c.fmt === 'date') return U.fdate(v); if (c.fmt === 'drcr') return U.drcr(v);
    return U.esc(v);
  }
  rows() {
    let rows = this.o.rows.slice();
    this.o.filters.forEach(f => { const v = this.fv[f.key]; if (v) rows = rows.filter(r => f.fn(r, v)); });
    if (this.q) {
      const q = this.q.toLowerCase();
      rows = rows.filter(r => this.o.columns.some(c => String(this.val(r, c) ?? '').toLowerCase().includes(q)));
    }
    if (this.sortKey !== null) {
      const c = this.o.columns.find(x => (x.key || x.label) === this.sortKey);
      if (c) rows.sort((a, b) => { const x = this.val(a, c), y = this.val(b, c); return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''), 'en', { numeric: true })) * this.sortDir; });
    }
    return rows;
  }
  render() {
    const o = this.o; const all = this.rows(); this.filtered = all;
    const pages = Math.max(1, Math.ceil(all.length / o.pageSize)); if (this.page >= pages) this.page = pages - 1;
    const rows = all.slice(this.page * o.pageSize, (this.page + 1) * o.pageSize);
    const hasSum = o.columns.some(c => c.sum);
    const tools = (o.search || o.filters.length || o.exportName || o.toolbar) ? `<div class="dt-tools">
      ${o.search ? `<input class="search" type="search" placeholder="Search…" value="${U.esc(this.q)}">` : ''}
      ${o.filters.map(f => `<select data-fk="${f.key}" style="width:auto">${UI.opts(f.options, this.fv[f.key] || '', f.label)}</select>`).join('')}
      ${o.toolbar}
      <span class="info">${all.length} record${all.length === 1 ? '' : 's'}</span>
      ${o.exportName ? '<button class="btn btn-sm" data-export>⬇ CSV</button>' : ''}</div>` : '';
    const head = o.columns.map(c => `<th class="${c.align === 'r' ? 'r' : ''} ${c.nosort ? '' : 'sortable'}" data-sk="${U.esc(c.key || c.label)}">${U.esc(c.label)}${this.sortKey === (c.key || c.label) ? (this.sortDir > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('');
    const body = rows.map((r, i) => `<tr class="${o.onRow ? 'click' : ''} ${o.rowClass ? o.rowClass(r) : ''}" data-ri="${i}">${o.columns.map(c => `<td class="${c.align === 'r' ? 'r' : ''} ${c.cls || ''}">${this.cell(r, c) ?? ''}</td>`).join('')}</tr>`).join('');
    const foot = hasSum && all.length ? `<tfoot><tr>${o.columns.map((c, i) => `<td class="${c.align === 'r' ? 'r' : ''}">${c.sum ? (c.fmt === 'drcr' ? U.drcr(U.sum(all, r => this.val(r, c))) : U.num(U.sum(all, r => this.val(r, c)))) : i === 0 ? 'Total' : ''}</td>`).join('')}</tr></tfoot>` : '';
    this.el.innerHTML = `${tools}<div class="tbl-wrap"><table class="tbl"><thead><tr>${head}</tr></thead><tbody>${body}</tbody>${foot}</table></div>
      ${!all.length ? UI.empty(o.emptyText) : ''}
      ${pages > 1 ? `<div class="dt-pager">Page ${this.page + 1} of ${pages} <button class="btn btn-sm" data-pg="-1" ${this.page ? '' : 'disabled'}>‹ Prev</button><button class="btn btn-sm" data-pg="1" ${this.page < pages - 1 ? '' : 'disabled'}>Next ›</button></div>` : ''}`;
    const s = this.el.querySelector('.search');
    if (s) s.oninput = U.debounce(() => { this.q = s.value; this.page = 0; this.render(); const s2 = this.el.querySelector('.search'); s2.focus(); s2.setSelectionRange(s2.value.length, s2.value.length); }, 200);
    UI.$$('[data-fk]', this.el).forEach(sel => sel.onchange = () => { this.fv[sel.dataset.fk] = sel.value; this.page = 0; this.render(); });
    UI.$$('th.sortable', this.el).forEach(th => th.onclick = () => { const k = th.dataset.sk; if (this.sortKey === k) this.sortDir *= -1; else { this.sortKey = k; this.sortDir = 1; } this.render(); });
    UI.$$('[data-pg]', this.el).forEach(b => b.onclick = () => { this.page += +b.dataset.pg; this.render(); });
    const ex = this.el.querySelector('[data-export]'); if (ex) ex.onclick = () => this.exportCSV();
    if (o.onRow) UI.$$('tbody tr', this.el).forEach(tr => tr.onclick = e => { if (e.target.closest('button,a,input,select')) return; o.onRow(rows[+tr.dataset.ri]); });
    if (o.afterRender) o.afterRender(this.el, rows);
  }
  exportCSV() {
    const cols = this.o.columns.filter(c => !c.noexport);
    U.download(`${this.o.exportName}-${U.today()}.csv`, U.toCSV(cols.map(c => c.label), this.filtered.map(r => cols.map(c => { const v = c.exportValue ? c.exportValue(r) : this.val(r, c); return typeof v === 'number' ? U.r2(v) : v; }))));
  }
  setRows(rows) { this.o.rows = rows; this.render(); }
}

/* Simple static table (for reports). cols: [{l, r(align right), k|f}] */
function simpleTable(cols, rows, { foot, cls = '' } = {}) {
  return `<div class="tbl-wrap"><table class="tbl ${cls}"><thead><tr>${cols.map(c => `<th class="${c.r ? 'r' : ''}">${U.esc(c.l)}</th>`).join('')}</tr></thead>
  <tbody>${rows.map(r => r.__html ? r.__html : `<tr class="${r.__cls || ''}">${cols.map(c => { const v = c.f ? c.f(r) : r[c.k]; return `<td class="${c.r ? 'r' : ''} ${c.cls || ''}">${c.m ? U.num(v) : (c.raw ? v : U.esc(v ?? ''))}</td>`; }).join('')}</tr>`).join('')}</tbody>
  ${foot ? `<tfoot><tr>${cols.map(c => { const v = foot[c.l] !== undefined ? foot[c.l] : foot[c.k]; return `<td class="${c.r ? 'r' : ''}">${v === undefined ? '' : c.m && typeof v === 'number' ? U.num(v) : U.esc(v)}</td>`; }).join('')}</tr></tfoot>` : ''}</table></div>`;
}
