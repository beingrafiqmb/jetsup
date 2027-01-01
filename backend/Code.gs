/**
 * Cybersoft Books — Google Apps Script backend (Google Sheets database)
 * ---------------------------------------------------------------------
 * 1. Open your Google Sheet > Extensions > Apps Script, paste this whole file as Code.gs
 * 2. Run the function `setup` once (authorize when asked). It creates every sheet + header.
 * 3. Deploy > New deployment > Web app: Execute as "Me", Who has access "Anyone".
 * 4. Copy the /exec URL into the dashboard's connection screen (or js/config.js).
 * Default login: admin / Admin@123  (you will be asked to change it on first login)
 */

const APP = { name: 'Cybersoft Books', version: '1.0.0', sessionHours: 6, tz: 'Asia/Kolkata' };

/* ----------------------------- Database schema ----------------------------- */
const SCHEMA = {
  Settings: ['key', 'value'],
  Users: ['id', 'username', 'name', 'email', 'role', 'passwordHash', 'salt', 'active', 'mustChange', 'createdAt', 'lastLogin'],
  Accounts: ['id', 'code', 'name', 'type', 'group', 'openingBalance', 'openingType', 'isSystem', 'description', 'active', 'createdAt', 'updatedAt'],
  Customers: ['id', 'code', 'name', 'contactPerson', 'email', 'ccEmail', 'phone', 'gstin', 'pan', 'gstTreatment', 'billingAddress', 'city', 'stateCode', 'pincode',
    'creditLimit', 'creditDays', 'tdsRate', 'interestApplicable', 'openingBalance', 'openingType', 'status', 'notes', 'createdAt', 'updatedAt'],
  Vendors: ['id', 'code', 'name', 'contactPerson', 'email', 'phone', 'gstin', 'pan', 'gstTreatment', 'address', 'city', 'stateCode', 'pincode',
    'paymentDays', 'tdsSection', 'tdsRate', 'defaultAccountId', 'openingBalance', 'openingType', 'notes', 'createdAt', 'updatedAt'],
  Items: ['id', 'name', 'category', 'type', 'sac', 'unit', 'rate', 'gstRate', 'incomeAccountId', 'description', 'active', 'createdAt', 'updatedAt'],
  Subscriptions: ['id', 'customerId', 'circuitId', 'itemId', 'description', 'serviceType', 'bandwidthMbps', 'aEnd', 'bEnd', 'stateCode', 'billingCycle',
    'billingAnchor', 'billingMode', 'pricingModel', 'rate', 'commitMbps', 'overageRate', 'perGbRate', 'startDate', 'endDate', 'lastBilledTo', 'status',
    'poNumber', 'poExpiry', 'notes', 'createdAt', 'updatedAt'],
  Usage: ['id', 'subscriptionId', 'periodFrom', 'periodTo', 'p95Mbps', 'dataGb', 'notes', 'invoiceId', 'createdAt', 'updatedAt'],
  Invoices: ['id', 'number', 'date', 'dueDate', 'customerId', 'kind', 'placeOfSupply', 'gstTreatment', 'lut', 'reference', 'periodFrom', 'periodTo',
    'subTotal', 'discount', 'taxable', 'cgst', 'sgst', 'igst', 'roundOff', 'total', 'status', 'notes', 'terms', 'voidReason', 'emailedAt',
    'createdBy', 'createdAt', 'updatedAt'],
  InvoiceLines: ['id', 'invoiceId', 'lineNo', 'itemId', 'description', 'sac', 'subscriptionId', 'circuitId', 'periodFrom', 'periodTo', 'qty', 'unit',
    'rate', 'discountPct', 'taxable', 'gstRate', 'cgst', 'sgst', 'igst', 'amount', 'accountId', 'refInvoiceId'],
  Receipts: ['id', 'number', 'date', 'customerId', 'mode', 'accountId', 'amount', 'tdsAmount', 'tdsSection', 'reference', 'notes', 'status',
    'createdBy', 'createdAt', 'updatedAt'],
  CreditNotes: ['id', 'number', 'date', 'customerId', 'invoiceId', 'reason', 'placeOfSupply', 'gstTreatment', 'subTotal', 'taxable', 'cgst', 'sgst', 'igst',
    'roundOff', 'total', 'status', 'notes', 'createdBy', 'createdAt', 'updatedAt'],
  CreditNoteLines: ['id', 'creditNoteId', 'lineNo', 'itemId', 'description', 'sac', 'qty', 'unit', 'rate', 'discountPct', 'taxable', 'gstRate',
    'cgst', 'sgst', 'igst', 'amount', 'accountId'],
  Bills: ['id', 'number', 'vendorBillNo', 'date', 'dueDate', 'vendorId', 'placeOfSupply', 'reverseCharge', 'subTotal', 'taxable', 'cgst', 'sgst', 'igst',
    'roundOff', 'total', 'gstr2bMatched', 'status', 'notes', 'createdBy', 'createdAt', 'updatedAt'],
  BillLines: ['id', 'billId', 'lineNo', 'accountId', 'description', 'hsnSac', 'qty', 'rate', 'taxable', 'gstRate', 'cgst', 'sgst', 'igst', 'amount', 'itcEligible'],
  Payments: ['id', 'number', 'date', 'vendorId', 'mode', 'accountId', 'amount', 'tdsAmount', 'tdsSection', 'reference', 'notes', 'status',
    'createdBy', 'createdAt', 'updatedAt'],
  Expenses: ['id', 'number', 'date', 'accountId', 'paidFromId', 'vendorId', 'payee', 'gstin', 'vendorInvoiceNo', 'placeOfSupply', 'description',
    'taxable', 'gstRate', 'cgst', 'sgst', 'igst', 'total', 'itcEligible', 'reference', 'status', 'createdBy', 'createdAt', 'updatedAt'],
  Journals: ['id', 'number', 'date', 'type', 'narration', 'total', 'status', 'createdBy', 'createdAt', 'updatedAt'],
  JournalLines: ['id', 'journalId', 'lineNo', 'accountId', 'partyType', 'partyId', 'refDocId', 'debit', 'credit', 'memo'],
  Allocations: ['id', 'sourceType', 'sourceId', 'targetType', 'targetId', 'amount', 'date', 'createdAt', 'updatedAt'],
  FollowUps: ['id', 'customerId', 'date', 'type', 'note', 'promiseDate', 'promiseAmount', 'status', 'createdBy', 'createdAt', 'updatedAt'],
  AuditLog: ['id', 'timestamp', 'user', 'action', 'table', 'recordId', 'details']
};

const NUMERIC = {};
['openingBalance', 'creditLimit', 'creditDays', 'tdsRate', 'rate', 'gstRate', 'bandwidthMbps', 'commitMbps', 'overageRate', 'perGbRate', 'p95Mbps',
  'dataGb', 'subTotal', 'discount', 'taxable', 'cgst', 'sgst', 'igst', 'roundOff', 'total', 'qty', 'discountPct', 'amount', 'tdsAmount', 'debit',
  'credit', 'promiseAmount', 'paymentDays', 'lineNo'].forEach(function (k) { NUMERIC[k] = true; });

/** Tables that get an automatic document number (prefix + FY + running serial). */
const TABLE_SEQ = { Invoices: 'INV', CreditNotes: 'CN', Receipts: 'RV', Bills: 'PB', Payments: 'PV', Expenses: 'EX', Journals: 'JV' };
const SEQ_PREFIX = { INV: 'CST/', CN: 'CN/', RV: 'RV/', PB: 'PB/', PV: 'PV/', EX: 'EX/', JV: 'JV/' };
const PROTECTED = { Users: 1, Settings: 1, AuditLog: 1 };
const ROLES = ['admin', 'accountant', 'viewer'];

/* --------------------------------- HTTP ---------------------------------- */
function doGet() {
  return ContentService.createTextOutput(APP.name + ' API v' + APP.version + ' is running. Open the dashboard to use it.');
}

function doPost(e) {
  var out;
  try {
    var req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    out = { ok: true, data: route_(req) };
  } catch (err) {
    out = { ok: false, error: String((err && err.message) || err), code: (err && err.code) || 'ERR' };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function route_(req) {
  _tables = {};
  ensureSetup_();
  var a = req.action;
  if (a === 'ping') return { app: APP.name, version: APP.version, time: new Date().toISOString() };
  if (a === 'login') return login_(req.username, req.password);
  var s = session_(req.token);
  switch (a) {
    case 'logout': CacheService.getScriptCache().remove('tok_' + req.token); return true;
    case 'bootstrap': return bootstrap_(s);
    case 'commit': requireRole_(s, ['admin', 'accountant']); return commit_(s, req.ops || []);
    case 'saveSettings': requireRole_(s, ['admin']); return saveSettings_(s, req.settings || {});
    case 'saveUser': requireRole_(s, ['admin']); return saveUser_(s, req.user || {}, req.password);
    case 'deleteUser': requireRole_(s, ['admin']); return deleteUser_(s, req.id);
    case 'changePassword': return changePassword_(s, req.oldPassword, req.newPassword);
    case 'sendEmail': requireRole_(s, ['admin', 'accountant']); return sendEmail_(s, req);
    case 'audit': requireRole_(s, ['admin']); return readTable_('AuditLog').slice(-1500);
  }
  fail_('Unknown action: ' + a);
}

function fail_(msg, code) { var e = new Error(msg); e.code = code || 'ERR'; throw e; }
function requireRole_(s, roles) { if (roles.indexOf(s.role) < 0) fail_('Your role (' + s.role + ') is not allowed to do this.', 'FORBIDDEN'); }
function uid_() { return Utilities.getUuid().replace(/-/g, '').slice(0, 16); }
function nowIso_() { return Utilities.formatDate(new Date(), APP.tz, "yyyy-MM-dd'T'HH:mm:ss"); }

/* ------------------------------ Sheet helpers ------------------------------ */
var _tables = {};
function ss_() { return SpreadsheetApp.getActiveSpreadsheet(); }
function sheet_(name) {
  var sh = ss_().getSheetByName(name);
  if (!sh) sh = ss_().insertSheet(name);
  return sh;
}

/** Creates the sheet if missing and adds any missing header columns (safe to run any time). */
function ensureHeaders_(name) {
  var cols = SCHEMA[name], sh = sheet_(name);
  var lc = sh.getLastColumn();
  var headers = lc ? sh.getRange(1, 1, 1, lc).getValues()[0].map(String) : [];
  while (headers.length && headers[headers.length - 1] === '') headers.pop();
  var missing = cols.filter(function (c) { return headers.indexOf(c) < 0; });
  if (missing.length) {
    sh.getRange(1, headers.length + 1, 1, missing.length).setValues([missing]);
    headers = headers.concat(missing);
  }
  if (sh.getMaxColumns() > headers.length) sh.deleteColumns(headers.length + 1, sh.getMaxColumns() - headers.length);
  var maxRows = sh.getMaxRows();
  headers.forEach(function (h, i) {
    sh.getRange(2, i + 1, Math.max(maxRows - 1, 1), 1).setNumberFormat(NUMERIC[h] ? '#,##0.00' : '@');
  });
  sh.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#2D3651').setFontColor('#FFFFFF');
  sh.setFrozenRows(1);
}

function readTable_(name) {
  if (_tables[name]) return _tables[name];
  var sh = sheet_(name), lr = sh.getLastRow(), lc = sh.getLastColumn();
  if (lr < 2 || lc < 1) { _tables[name] = []; return _tables[name]; }
  var vals = sh.getRange(1, 1, lr, lc).getValues(), h = vals[0];
  var rows = [];
  for (var r = 1; r < vals.length; r++) {
    var row = vals[r];
    if (!row.some(function (v) { return v !== '' && v !== null; })) continue;
    var o = {};
    for (var i = 0; i < h.length; i++) {
      var k = h[i]; if (!k) continue;
      var v = row[i];
      if (v instanceof Date) v = Utilities.formatDate(v, APP.tz, 'yyyy-MM-dd');
      else if (NUMERIC[k]) v = (v === '' || v === null) ? 0 : (Number(v) || 0);
      else v = (v === null || v === undefined) ? '' : String(v);
      o[k] = v;
    }
    rows.push(o);
  }
  _tables[name] = rows;
  return rows;
}

function toCell_(k, v) {
  if (NUMERIC[k]) { var n = Number(v); return isFinite(n) ? Math.round(n * 100) / 100 : 0; }
  if (v === null || v === undefined) return '';
  if (typeof v === 'object') v = JSON.stringify(v);
  v = String(v);
  if (/^[=+\-@]/.test(v)) v = "'" + v; // never let user text become a formula
  return v;
}

function writeTable_(name, rows) {
  var sh = sheet_(name), lc = sh.getLastColumn();
  var h = sh.getRange(1, 1, 1, lc).getValues()[0];
  var lr = sh.getLastRow();
  var data = rows.map(function (o) { return h.map(function (k) { return k ? toCell_(k, o[k]) : ''; }); });
  if (data.length) {
    if (sh.getMaxRows() < data.length + 1) sh.insertRowsAfter(sh.getMaxRows(), data.length + 1 - sh.getMaxRows());
    sh.getRange(2, 1, data.length, lc).setValues(data);
  }
  if (lr > data.length + 1) sh.getRange(data.length + 2, 1, lr - data.length - 1, lc).clearContent();
  _tables[name] = rows;
}

function settingsMap_() {
  var m = {};
  readTable_('Settings').forEach(function (r) { if (r.key) m[r.key] = r.value; });
  return m;
}
function writeSettings_(m) {
  writeTable_('Settings', Object.keys(m).sort().map(function (k) { return { key: k, value: m[k] }; }));
}

/* --------------------------------- Setup ---------------------------------- */
/** Run this once from the Apps Script editor. Safe to run again (repairs missing sheets/headers). */
function setup() {
  Object.keys(SCHEMA).forEach(ensureHeaders_);
  var def = ss_().getSheetByName('Sheet1');
  if (def && def.getLastRow() === 0 && ss_().getSheets().length > 1) ss_().deleteSheet(def);
  var users = readTable_('Users');
  if (!users.length) {
    var salt = uid_();
    users.push({ id: uid_(), username: 'admin', name: 'Administrator', email: '', role: 'admin', passwordHash: hash_('Admin@123', salt), salt: salt,
      active: 'Y', mustChange: 'Y', createdAt: nowIso_(), lastLogin: '' });
    writeTable_('Users', users);
  }
  var st = settingsMap_();
  if (!st.companyName) { st.companyName = 'Cybersoft Technologies'; writeSettings_(st); }
  PropertiesService.getScriptProperties().setProperty('SETUP_VERSION', APP.version);
  return 'Setup complete. Sheets: ' + Object.keys(SCHEMA).join(', ');
}

function ensureSetup_() {
  if (PropertiesService.getScriptProperties().getProperty('SETUP_VERSION') !== APP.version) setup();
}

/** Emergency: run from the editor to reset the 'admin' user's password to Admin@123. */
function resetAdminPassword() {
  var users = readTable_('Users');
  var u = users.filter(function (x) { return String(x.username).toLowerCase() === 'admin'; })[0];
  var salt = uid_();
  if (!u) { u = { id: uid_(), username: 'admin', name: 'Administrator', role: 'admin', createdAt: nowIso_() }; users.push(u); }
  u.salt = salt; u.passwordHash = hash_('Admin@123', salt); u.active = 'Y'; u.mustChange = 'Y'; u.role = 'admin';
  writeTable_('Users', users);
  return 'admin password reset to Admin@123';
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Cybersoft Books')
    .addItem('Setup / repair sheets', 'setup')
    .addItem('Reset admin password', 'resetAdminPassword')
    .addToUi();
}

/* ------------------------------ Auth & users ------------------------------ */
function hash_(pw, salt) {
  var h = String(salt) + '|' + String(pw);
  for (var i = 0; i < 100; i++) {
    h = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, h + '|' + salt, Utilities.Charset.UTF_8));
  }
  return h;
}

function login_(username, password) {
  username = String(username || '').trim().toLowerCase();
  var cache = CacheService.getScriptCache(), fk = 'fail_' + username;
  var fails = Number(cache.get(fk) || 0);
  if (fails >= 8) fail_('Too many failed attempts. Try again in 15 minutes.');
  var users = readTable_('Users');
  var u = users.filter(function (x) { return String(x.username).toLowerCase() === username; })[0];
  if (!u || u.active !== 'Y' || hash_(password, u.salt) !== u.passwordHash) {
    cache.put(fk, String(fails + 1), 900);
    fail_('Invalid username or password');
  }
  cache.remove(fk);
  var token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  var sess = { id: u.id, username: u.username, name: u.name, role: u.role, email: u.email };
  cache.put('tok_' + token, JSON.stringify(sess), APP.sessionHours * 3600);
  u.lastLogin = nowIso_();
  writeTable_('Users', users);
  audit_([[uid_(), nowIso_(), u.username, 'login', 'Users', u.id, '']]);
  return { token: token, user: Object.assign({ mustChange: u.mustChange === 'Y' }, sess) };
}

function session_(token) {
  if (!token) fail_('Please sign in.', 'AUTH');
  var cache = CacheService.getScriptCache();
  var raw = cache.get('tok_' + token);
  if (!raw) fail_('Your session has expired. Please sign in again.', 'AUTH');
  cache.put('tok_' + token, raw, APP.sessionHours * 3600); // sliding expiry
  return JSON.parse(raw);
}

function publicUser_(u, full) {
  var o = { id: u.id, username: u.username, name: u.name, role: u.role };
  if (full) { o.email = u.email; o.active = u.active; o.lastLogin = u.lastLogin; o.mustChange = u.mustChange; o.createdAt = u.createdAt; }
  return o;
}

function saveUser_(s, user, password) {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var users = readTable_('Users');
    var uname = String(user.username || '').trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,30}$/.test(uname)) fail_('Username must be 3-30 characters (letters, digits, . _ -).');
    if (ROLES.indexOf(user.role) < 0) fail_('Invalid role');
    if (users.some(function (u) { return u.username.toLowerCase() === uname && u.id !== user.id; })) fail_('Username already exists');
    var u = users.filter(function (x) { return x.id === user.id; })[0];
    if (!u) {
      if (!password) fail_('Password is required for a new user');
      u = { id: uid_(), createdAt: nowIso_(), lastLogin: '' }; users.push(u);
    }
    var wasAdmin = u.role === 'admin' && u.active === 'Y';
    u.username = uname; u.name = user.name || uname; u.email = user.email || ''; u.role = user.role; u.active = user.active === 'N' ? 'N' : 'Y';
    if (wasAdmin && (u.role !== 'admin' || u.active !== 'Y') &&
      !users.some(function (x) { return x !== u && x.role === 'admin' && x.active === 'Y'; })) fail_('At least one active admin is required.');
    if (password) {
      if (String(password).length < 8) fail_('Password must be at least 8 characters');
      u.salt = uid_(); u.passwordHash = hash_(password, u.salt); u.mustChange = 'Y';
    }
    writeTable_('Users', users);
    audit_([[uid_(), nowIso_(), s.username, 'saveUser', 'Users', u.id, u.username + ' (' + u.role + ')']]);
    return publicUser_(u, true);
  } finally { lock.releaseLock(); }
}

function deleteUser_(s, id) {
  if (id === s.id) fail_('You cannot delete yourself.');
  var users = readTable_('Users').filter(function (u) { return u.id !== id; });
  if (!users.some(function (x) { return x.role === 'admin' && x.active === 'Y'; })) fail_('At least one active admin is required.');
  writeTable_('Users', users);
  audit_([[uid_(), nowIso_(), s.username, 'deleteUser', 'Users', id, '']]);
  return true;
}

function changePassword_(s, oldPw, newPw) {
  if (String(newPw || '').length < 8) fail_('New password must be at least 8 characters');
  var users = readTable_('Users');
  var u = users.filter(function (x) { return x.id === s.id; })[0];
  if (!u || hash_(oldPw, u.salt) !== u.passwordHash) fail_('Current password is incorrect');
  u.salt = uid_(); u.passwordHash = hash_(newPw, u.salt); u.mustChange = 'N';
  writeTable_('Users', users);
  audit_([[uid_(), nowIso_(), s.username, 'changePassword', 'Users', u.id, '']]);
  return true;
}

/* ------------------------------- Data access ------------------------------- */
function bootstrap_(s) {
  var tables = {};
  Object.keys(SCHEMA).forEach(function (t) { if (!PROTECTED[t]) tables[t] = readTable_(t); });
  var users = readTable_('Users').map(function (u) { return publicUser_(u, s.role === 'admin'); });
  return { tables: tables, settings: settingsMap_(), users: users, me: s, version: APP.version, serverTime: nowIso_() };
}

function saveSettings_(s, incoming) {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var m = settingsMap_();
    Object.keys(incoming).forEach(function (k) { m[k] = incoming[k] === null || incoming[k] === undefined ? '' : String(incoming[k]); });
    writeSettings_(m);
    audit_([[uid_(), nowIso_(), s.username, 'saveSettings', 'Settings', '', Object.keys(incoming).join(', ').slice(0, 400)]]);
    return m;
  } finally { lock.releaseLock(); }
}

function fyShort_(date) {
  var y = Number(String(date).slice(0, 4)), m = Number(String(date).slice(5, 7));
  if (!y) { var d = new Date(); y = d.getFullYear(); m = d.getMonth() + 1; }
  var start = m >= 4 ? y : y - 1;
  return String(start).slice(2) + '-' + String(start + 1).slice(2);
}

function nextNumber_(seq, date, settings) {
  var fy = fyShort_(date), key = 'seq.' + seq + '.' + fy;
  var n = (Number(settings[key]) || 0) + 1;
  settings[key] = String(n);
  var p = settings['prefix.' + seq];
  var prefix = (p === undefined || p === '') ? SEQ_PREFIX[seq] : p;
  var serial = String(n); while (serial.length < 4) serial = '0' + serial;
  return prefix + fy + '/' + serial;
}

function checkLock_(s, lockDate, rec) {
  if (!lockDate || s.role === 'admin' || !rec || !rec.date) return;
  if (String(rec.date) <= lockDate) fail_('Books are locked up to ' + lockDate + '. Ask an admin to change the lock date.');
}

/**
 * Atomic batch write. ops: [{op:'upsert', table, record}, {op:'delete', table, id}, {op:'deleteWhere', table, field, value}]
 * Everything is validated in memory first and written to the sheet only if every op succeeds.
 */
function commit_(s, ops) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    _tables = {};
    var settings = settingsMap_(), settingsDirty = false;
    var lockDate = settings.lockDate || '';
    var dirty = {}, results = [], audit = [], now = nowIso_();
    ops.forEach(function (op) {
      var t = op.table;
      if (!SCHEMA[t] || PROTECTED[t]) fail_('Table is not writable: ' + t);
      var rows = readTable_(t);
      if (op.op === 'upsert') {
        var rec = Object.assign({}, op.record || {});
        if (!rec.id) rec.id = uid_();
        var ix = -1;
        for (var i = 0; i < rows.length; i++) if (rows[i].id === rec.id) { ix = i; break; }
        var prev = ix >= 0 ? rows[ix] : null;
        checkLock_(s, lockDate, prev); checkLock_(s, lockDate, rec);
        if (prev && prev.number && !rec.number) rec.number = prev.number;
        if (TABLE_SEQ[t] && !rec.number && rec.status && rec.status !== 'Draft') {
          rec.number = nextNumber_(TABLE_SEQ[t], rec.date, settings); settingsDirty = true;
        }
        if (t === 'Invoices' && rec.number) {
          rows.forEach(function (r) { if (r.number === rec.number && r.id !== rec.id) fail_('Invoice number ' + rec.number + ' already exists'); });
        }
        rec.updatedAt = now;
        if (!prev) { rec.createdAt = rec.createdAt || now; if (SCHEMA[t].indexOf('createdBy') >= 0) rec.createdBy = s.username; }
        var merged = Object.assign({}, prev || {}, rec);
        Object.keys(merged).forEach(function (k) { if (NUMERIC[k]) merged[k] = toCell_(k, merged[k]); else if (merged[k] === null || merged[k] === undefined) merged[k] = ''; });
        if (ix >= 0) rows[ix] = merged; else rows.push(merged);
        results.push(merged);
        if (!/Lines$|Allocations/.test(t)) audit.push([uid_(), now, s.username, prev ? 'update' : 'create', t, merged.id, merged.number || merged.name || merged.code || '']);
      } else if (op.op === 'delete') {
        var keep = rows.filter(function (r) {
          if (r.id !== op.id) return true;
          checkLock_(s, lockDate, r);
          audit.push([uid_(), now, s.username, 'delete', t, r.id, r.number || r.name || '']);
          return false;
        });
        _tables[t] = keep; results.push(null);
      } else if (op.op === 'deleteWhere') {
        if (!op.field) fail_('deleteWhere needs a field');
        _tables[t] = rows.filter(function (r) { return String(r[op.field]) !== String(op.value); });
        results.push(null);
      } else fail_('Unknown op ' + op.op);
      dirty[t] = true;
    });
    Object.keys(dirty).forEach(function (t) { writeTable_(t, _tables[t]); });
    if (settingsDirty) writeSettings_(settings);
    audit_(audit);
    return { results: results, settings: settingsDirty ? settings : null };
  } finally {
    lock.releaseLock();
  }
}

function audit_(rows) {
  if (!rows || !rows.length) return;
  var sh = sheet_('AuditLog');
  rows = rows.map(function (r) { return r.map(function (v) { return toCell_('', v); }); });
  sh.getRange(sh.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
}

/* --------------------------------- Email ---------------------------------- */
function sendEmail_(s, req) {
  if (!req.to) fail_('Recipient email is required');
  var st = settingsMap_();
  var opts = { htmlBody: req.html || '', name: st.companyName || APP.name };
  if (req.cc) opts.cc = req.cc;
  if (st.email) opts.replyTo = st.email;
  if (req.pdfHtml) {
    var blob = Utilities.newBlob(req.pdfHtml, 'text/html', 'doc.html').getAs('application/pdf').setName(req.fileName || 'document.pdf');
    opts.attachments = [blob];
  }
  MailApp.sendEmail(req.to, req.subject || st.companyName, 'Please open this email in an HTML capable mail client.', opts);
  audit_([[uid_(), nowIso_(), s.username, 'email', req.table || '', req.recordId || '', 'To: ' + req.to + ' | ' + (req.subject || '')]]);
  return { sent: true, remaining: MailApp.getRemainingDailyQuota() };
}
