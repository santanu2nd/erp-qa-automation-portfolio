// Mini-ERP "Bank Reconciliation" demo app — the system under test.
// Zero dependencies: run with `node demo-app/server.js`.
// Contains ONE intentionally seeded defect (BUG-001) so the test suite can
// demonstrate how a known defect is tracked. See docs/bug-reports/BUG-001.md.

const http = require('http');
const crypto = require('crypto');
const { URL } = require('url');

const PORT = Number(process.env.PORT || 3000);
const USER = { username: 'qa.user', password: 'Test@123', name: 'QA User' };

// ---------- seed data ----------
function seed() {
  return {
    nextId: 6,
    // Entries recorded in the company's books (cash book / bank ledger)
    book: [
      { id: 1, date: '2026-11-01', description: 'Opening balance', amount: 50000.0, type: 'Dr' },
      { id: 2, date: '2026-11-03', description: 'Customer receipt - INV-1001', amount: 12500.0, type: 'Dr' },
      { id: 3, date: '2026-11-05', description: 'Vendor payment - PO-778', amount: 8200.0, type: 'Cr' },
      { id: 4, date: '2026-11-08', description: 'Office rent - November', amount: 15000.0, type: 'Cr' },
      { id: 5, date: '2026-11-10', description: 'Customer receipt - INV-1002', amount: 6400.0, type: 'Dr' },
    ],
    // Lines from the bank statement (read-only)
    bank: [
      { ref: 'BS-01', date: '2026-11-01', description: 'Opening balance', amount: 50000.0, type: 'Dr' },
      { ref: 'BS-02', date: '2026-11-03', description: 'NEFT IN INV-1001', amount: 12500.0, type: 'Dr' },
      { ref: 'BS-03', date: '2026-11-05', description: 'NEFT OUT PO-778', amount: 8200.0, type: 'Cr' },
      { ref: 'BS-04', date: '2026-11-08', description: 'RENT NOV', amount: 15000.0, type: 'Cr' },
      { ref: 'BS-05', date: '2026-11-10', description: 'IMPS IN INV-1002', amount: 6400.0, type: 'Dr' },
      { ref: 'BS-06', date: '2026-11-12', description: 'BANK CHARGES', amount: 250.0, type: 'Cr' },
    ],
  };
}
let db = seed();
const sessions = new Set();

// ---------- business logic ----------
const round2 = (n) => Math.round(n * 100) / 100;
const signed = (t) => (t.type === 'Dr' ? t.amount : -t.amount);

function parseAmount(raw) {
  // BUG-001 (intentional): thousands separators are not handled.
  // "1,250.00" is parsed as 1 instead of 1250. A correct implementation would
  // strip commas first: Number(String(raw).replace(/,/g, '')).
  if (typeof raw === 'number') return raw;
  return parseFloat(String(raw));
}

function validate(input) {
  const errors = [];
  const description = String(input.description || '').trim();
  const date = String(input.date || '').trim();
  const type = input.type;
  const amount = parseAmount(input.amount);

  if (!description) errors.push('Description is required');
  else if (description.length > 100) errors.push('Description must be 100 characters or fewer');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(Date.parse(date))) errors.push('Date must be a valid date (YYYY-MM-DD)');
  else if (date > new Date().toISOString().slice(0, 10)) errors.push('Date cannot be in the future');
  if (type !== 'Dr' && type !== 'Cr') errors.push('Type must be Dr or Cr');
  if (input.amount === undefined || input.amount === null || String(input.amount).trim() === '' || isNaN(amount)) errors.push('Amount must be a number');
  else if (amount <= 0) errors.push('Amount must be greater than 0');
  else if (amount > 9999999.99) errors.push('Amount cannot exceed 9,999,999.99');
  else if (round2(amount) !== amount) errors.push('Amount can have at most 2 decimal places');

  return { errors, value: { description, date, type, amount: round2(amount) } };
}

function reconcile() {
  // Match each bank line to one unused book entry with the same type and amount.
  const used = new Set();
  const matched = [];
  const unmatchedBank = [];
  for (const line of db.bank) {
    const hit = db.book.find((b) => !used.has(b.id) && b.type === line.type && b.amount === line.amount);
    if (hit) { used.add(hit.id); matched.push({ bankRef: line.ref, bookId: hit.id }); }
    else unmatchedBank.push(line);
  }
  const unmatchedBook = db.book.filter((b) => !used.has(b.id));
  const bookBalance = round2(db.book.reduce((s, t) => s + signed(t), 0));
  const bankBalance = round2(db.bank.reduce((s, t) => s + signed(t), 0));
  return {
    bookBalance, bankBalance,
    difference: round2(bankBalance - bookBalance),
    matchedCount: matched.length,
    unmatchedBank, unmatchedBook,
    status: unmatchedBank.length === 0 && unmatchedBook.length === 0 ? 'Reconciled' : 'Not reconciled',
  };
}

// ---------- http helpers ----------
function send(res, status, body, headers = {}) {
  const isJson = typeof body !== 'string';
  res.writeHead(status, { 'Content-Type': isJson ? 'application/json' : 'text/html; charset=utf-8', ...headers });
  res.end(isJson ? JSON.stringify(body) : body);
}
function readBody(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (c) => (data += c));
    req.on('end', () => {
      const ct = req.headers['content-type'] || '';
      if (ct.includes('application/json')) { try { resolve(JSON.parse(data || '{}')); } catch { resolve({ __invalidJson: true }); } }
      else resolve(Object.fromEntries(new URLSearchParams(data)));
    });
  });
}
function cookies(req) {
  return Object.fromEntries((req.headers.cookie || '').split(';').map((c) => c.trim().split('=')).filter((p) => p[0]));
}
function authed(req) {
  const bearer = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  return sessions.has(cookies(req).sid) || sessions.has(bearer);
}

// ---------- pages ----------
const layout = (title, body) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${title} | MiniERP</title>
<style>
body{font-family:Segoe UI,Arial,sans-serif;margin:0;background:#f4f6f9;color:#1f2937}
header{background:#0b1a33;color:#fff;padding:12px 24px;display:flex;justify-content:space-between;align-items:center}
header a{color:#7dd3fc;margin-left:16px;text-decoration:none}
main{max-width:960px;margin:24px auto;background:#fff;padding:24px;border-radius:8px}
table{width:100%;border-collapse:collapse;margin-top:12px}th,td{border-bottom:1px solid #e5e7eb;padding:8px;text-align:left}
td.num,th.num{text-align:right}.error{color:#b91c1c}.ok{color:#15803d}
input,select,button{padding:6px 8px;margin:4px 4px 4px 0}button{background:#0b1a33;color:#fff;border:0;border-radius:4px;cursor:pointer}
.cards{display:flex;gap:12px}.card{flex:1;background:#f8fafc;padding:12px;border-radius:6px}
</style></head><body>${body}</body></html>`;

const nav = `<header><strong>MiniERP · Bank Reconciliation</strong><nav>
<a href="/transactions" data-testid="nav-transactions">Transactions</a>
<a href="/reconciliation" data-testid="nav-reconciliation">Reconciliation</a>
<a href="/logout" data-testid="nav-logout">Logout</a></nav></header>`;

const loginPage = (error = '') => layout('Login', `<main style="max-width:380px">
<h1>Sign in</h1>
<form method="post" action="/login" novalidate>
<label>Username<br><input name="username" data-testid="username" autocomplete="username"></label><br>
<label>Password<br><input name="password" type="password" data-testid="password" autocomplete="current-password"></label><br>
<button type="submit" data-testid="login-button">Sign in</button>
</form>
<p class="error" role="alert" data-testid="login-error">${error}</p></main>`);

const transactionsPage = () => layout('Transactions', `${nav}<main>
<h1>Bank book entries</h1>
<form id="add-form" data-testid="add-form">
<input name="date" type="date" data-testid="txn-date" aria-label="Date">
<input name="description" data-testid="txn-description" aria-label="Description" placeholder="Description">
<input name="amount" data-testid="txn-amount" aria-label="Amount" placeholder="Amount">
<select name="type" data-testid="txn-type" aria-label="Type"><option value="Dr">Dr (money in)</option><option value="Cr">Cr (money out)</option></select>
<button type="submit" data-testid="txn-submit">Add entry</button>
</form>
<ul class="error" role="alert" data-testid="form-errors"></ul>
<p class="ok" role="status" data-testid="form-success"></p>
<table data-testid="txn-table"><thead><tr><th>ID</th><th>Date</th><th>Description</th><th>Type</th><th class="num">Amount</th><th></th></tr></thead><tbody></tbody></table>
<p>Book balance: <strong data-testid="book-balance"></strong></p>
<script>
const fmt = (n) => n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
async function load() {
  const r = await fetch('/api/transactions'); const list = await r.json();
  document.querySelector('tbody').innerHTML = list.map(t => '<tr data-testid="txn-row" data-id="'+t.id+'"><td>'+t.id+'</td><td>'+t.date+'</td><td>'+t.description.replace(/</g,'&lt;')+'</td><td>'+t.type+'</td><td class="num">'+fmt(t.amount)+'</td><td><button data-testid="delete-'+t.id+'" onclick="del('+t.id+')">Delete</button></td></tr>').join('');
  const bal = list.reduce((s,t)=> s + (t.type==='Dr'? t.amount : -t.amount), 0);
  document.querySelector('[data-testid=book-balance]').textContent = fmt(Math.round(bal*100)/100);
}
async function del(id){ await fetch('/api/transactions/'+id,{method:'DELETE'}); load(); }
document.getElementById('add-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const body = Object.fromEntries(new FormData(e.target));
  const r = await fetch('/api/transactions', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(body) });
  const data = await r.json();
  const errs = document.querySelector('[data-testid=form-errors]'); const ok = document.querySelector('[data-testid=form-success]');
  if (!r.ok) { errs.innerHTML = data.errors.map(x=>'<li>'+x+'</li>').join(''); ok.textContent=''; return; }
  errs.innerHTML=''; ok.textContent = 'Entry ' + data.id + ' added'; e.target.reset(); load();
});
load();
</script></main>`);

const reconciliationPage = () => {
  const r = reconcile();
  const fmt = (n) => n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const rows = (list, kind) => list.map((t) => `<tr data-testid="unmatched-${kind}"><td>${t.ref || t.id}</td><td>${t.date}</td><td>${t.description}</td><td>${t.type}</td><td class="num">${fmt(t.amount)}</td></tr>`).join('');
  return layout('Reconciliation', `${nav}<main>
<h1>Reconciliation · November 2026</h1>
<div class="cards">
<div class="card">Book balance<br><strong data-testid="rec-book-balance">${fmt(r.bookBalance)}</strong></div>
<div class="card">Bank balance<br><strong data-testid="rec-bank-balance">${fmt(r.bankBalance)}</strong></div>
<div class="card">Difference<br><strong data-testid="rec-difference">${fmt(r.difference)}</strong></div>
<div class="card">Status<br><strong data-testid="rec-status">${r.status}</strong></div>
</div>
<p>Matched lines: <strong data-testid="rec-matched">${r.matchedCount}</strong></p>
<h2>Unmatched bank lines</h2><table><tbody>${rows(r.unmatchedBank, 'bank') || '<tr><td>None</td></tr>'}</tbody></table>
<h2>Unmatched book entries</h2><table><tbody>${rows(r.unmatchedBook, 'book') || '<tr><td>None</td></tr>'}</tbody></table>
</main>`);
};

// ---------- router ----------
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const path = url.pathname;
  const method = req.method;

  // Test helper: reset data to the seed state (used by tests for isolation)
  if (path === '/api/reset' && method === 'POST') { db = seed(); return send(res, 200, { ok: true }); }

  if (path === '/api/login' && method === 'POST') {
    const b = await readBody(req);
    if (b.username === USER.username && b.password === USER.password) {
      const token = crypto.randomBytes(16).toString('hex'); sessions.add(token);
      return send(res, 200, { token });
    }
    return send(res, 401, { error: 'Invalid username or password' });
  }

  if (path === '/' || path === '/login') {
    if (method === 'POST') {
      const b = await readBody(req);
      if (!b.username || !b.password) return send(res, 400, loginPage('Username and password are required'));
      if (b.username === USER.username && b.password === USER.password) {
        const sid = crypto.randomBytes(16).toString('hex'); sessions.add(sid);
        return send(res, 302, '', { Location: '/transactions', 'Set-Cookie': `sid=${sid}; HttpOnly; Path=/; SameSite=Lax` });
      }
      return send(res, 401, loginPage('Invalid username or password'));
    }
    return send(res, 200, loginPage());
  }
  if (path === '/logout') {
    sessions.delete(cookies(req).sid);
    return send(res, 302, '', { Location: '/login', 'Set-Cookie': 'sid=; Path=/; Max-Age=0' });
  }

  // Everything below requires authentication
  if (!authed(req)) {
    if (path.startsWith('/api/')) return send(res, 401, { error: 'Authentication required' });
    return send(res, 302, '', { Location: '/login' });
  }

  if (path === '/transactions') return send(res, 200, transactionsPage());
  if (path === '/reconciliation') return send(res, 200, reconciliationPage());

  if (path === '/api/transactions' && method === 'GET') return send(res, 200, db.book);
  if (path === '/api/transactions' && method === 'POST') {
    const b = await readBody(req);
    if (b.__invalidJson) return send(res, 400, { errors: ['Request body must be valid JSON'] });
    const { errors, value } = validate(b);
    if (errors.length) return send(res, 400, { errors });
    const entry = { id: db.nextId++, ...value };
    db.book.push(entry);
    return send(res, 201, entry);
  }
  const m = path.match(/^\/api\/transactions\/(\d+)$/);
  if (m) {
    const id = Number(m[1]);
    const idx = db.book.findIndex((t) => t.id === id);
    if (idx < 0) return send(res, 404, { error: `Transaction ${id} not found` });
    if (method === 'GET') return send(res, 200, db.book[idx]);
    if (method === 'DELETE') { db.book.splice(idx, 1); return send(res, 204, ''); }
  }
  if (path === '/api/bank-statement' && method === 'GET') return send(res, 200, db.bank);
  if (path === '/api/reconciliation' && method === 'GET') return send(res, 200, reconcile());

  return send(res, 404, { error: 'Not found' });
});

server.listen(PORT, () => console.log(`MiniERP running on http://localhost:${PORT}`));
