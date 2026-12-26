import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db, seed, hashPassword, verifyPassword, newToken } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
seed();

const app = express();
app.use(express.json({ limit: '1mb' }));

/* ---------------- helpers ---------------- -*/
function httpError(status, message) {
  const e = new Error(message);
  e.status = status;
  return e;
}
function round4(n) {
  return Math.round(Number(n) * 10000) / 10000;
}
function parseCookies(req) {
  const out = {};
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i === -1) continue;
    out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
function setSessionCookie(res, sid) {
  const maxAge = 60 * 60 * 24 * 30;
  res.setHeader(
    'Set-Cookie',
    `vz_sid=${encodeURIComponent(sid)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${maxAge}`
  );
}
function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', 'vz_sid=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0');
}
function getSessionUser(req) {
  const sid = parseCookies(req)['vz_sid'];
  if (!sid) return null;
  const s = db.prepare('SELECT user_id, expires_at FROM sessions WHERE id = ?').get(sid);
  if (!s || s.expires_at < Date.now()) return null;
  return db.prepare('SELECT * FROM users WHERE id = ?').get(s.user_id) || null;
}
function publicUser(u) {
  return {
    id: u.id,
    username: u.username,
    email: u.email,
    role: u.role,
    balance: round4(u.balance),
    api_key: u.api_key,
    created_at: u.created_at,
  };
}
function makeSession(userId) {
  const sid = newToken();
  const expires = Date.now() + 1000 * 60 * 60 * 24 * 30;
  db.prepare('INSERT INTO sessions (id,user_id,expires_at) VALUES (?,?,?)').run(sid, userId, expires);
  return sid;
}
function requireAuth(req, res, next) {
  const u = getSessionUser(req);
  if (!u) return res.status(401).json({ error: 'Not signed in' });
  req.user = u;
  next();
}
function requireAdmin(req, res, next) {
  const u = getSessionUser(req);
  if (!u) return res.status(401).json({ error: 'Not signed in' });
  if (u.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
  req.user = u;
  next();
}
function addBalance(userId, delta, type, note) {
  const cur = db.prepare('SELECT balance FROM users WHERE id = ?').get(userId);
  const after = round4(cur.balance + delta);
  db.prepare('UPDATE users SET balance = ? WHERE id = ?').run(after, userId);
  db.prepare(
    'INSERT INTO transactions (user_id,type,amount,balance_after,note) VALUES (?,?,?,?,?)'
  ).run(userId, type, round4(delta), after, note || '');
  return after;
}
function createOrder(user, payload) {
  const svc = db
    .prepare('SELECT * FROM services WHERE id = ? AND active = 1')
    .get(Number(payload.service_id));
  if (!svc) throw httpError(400, 'Service not found');
  const q = Math.trunc(Number(payload.quantity));
  if (!Number.isFinite(q) || q < svc.min || q > svc.max) {
    throw httpError(400, `Quantity must be between ${svc.min} and ${svc.max}`);
  }
  const link = String(payload.link || '').trim();
  if (!link) throw httpError(400, 'Link is required');
  const charge = round4((svc.rate * q) / 1000);
  const fresh = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
  if (fresh.balance < charge) throw httpError(400, 'Not enough balance');
  const after = addBalance(user.id, -charge, 'order', `Order — ${svc.name}`);
  const info = db
    .prepare(
      "INSERT INTO orders (user_id,service_id,link,quantity,charge,status,remains) VALUES (?,?,?,?,?,'Pending',?)"
    )
    .run(user.id, svc.id, link, q, charge, q);
  const id = Number(info.lastInsertRowid);
  return { id, charge, balance: after };
}

/* ---------------- auth ---------------- -*/
app.post('/api/auth/register', (req, res) => {
  const { username, email, password } = req.body || {};
  const uname = String(username || '').trim();
  const mail = String(email || '').trim().toLowerCase();
  if (uname.length < 3 || uname.length > 24) return res.status(400).json({ error: 'Username must be 3–24 characters' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) return res.status(400).json({ error: 'Enter a valid email' });
  if (String(password || '').length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });
  const dup = db.prepare('SELECT id FROM users WHERE username = ? OR email = ?').get(uname, mail);
  if (dup) return res.status(400).json({ error: 'Username or email already in use' });
  const info = db
    .prepare('INSERT INTO users (username,email,password_hash,role,balance,api_key) VALUES (?,?,?,?,?,?)')
    .run(uname, mail, hashPassword(password), 'user', 0, newToken());
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(info.lastInsertRowid));
  setSessionCookie(res, makeSession(user.id));
  res.json({ user: publicUser(user) });
});

app.post('/api/auth/login', (req, res) => {
  const { login, password } = req.body || {};
  const key = String(login || '').trim();
  const u = db
    .prepare('SELECT * FROM users WHERE email = ? OR username = ?')
    .get(key.toLowerCase(), key);
  if (!u || !verifyPassword(password, u.password_hash)) {
    return res.status(400).json({ error: 'Wrong email/username or password' });
  }
  setSessionCookie(res, makeSession(u.id));
  res.json({ user: publicUser(u) });
});

app.post('/api/auth/logout', (req, res) => {
  const sid = parseCookies(req)['vz_sid'];
  if (sid) db.prepare('DELETE FROM sessions WHERE id = ?').run(sid);
  clearSessionCookie(res);
  res.json({ ok: true });
});

app.get('/api/me', (req, res) => {
  const u = getSessionUser(req);
  if (!u) return res.status(401).json({ error: 'Not signed in' });
  res.json({ user: publicUser(u) });
});

/* ---------------- public ---------------- -*/
app.get('/health', (req, res) => res.json({ ok: true, name: 'Vazionix' }));

app.get('/api/stats', (req, res) => {
  const users = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
  const orders = db.prepare('SELECT COUNT(*) AS c FROM orders').get().c;
  const services = db.prepare('SELECT COUNT(*) AS c FROM services WHERE active = 1').get().c;
  const completed = db.prepare("SELECT COUNT(*) AS c FROM orders WHERE status = 'Completed'").get().c;
  res.json({ users, orders, services, completed });
});

app.get('/api/services', (req, res) => {
  const cats = db.prepare('SELECT * FROM categories ORDER BY sort, id').all();
  const svcs = db.prepare('SELECT * FROM services WHERE active = 1 ORDER BY id').all();
  const out = cats
    .map((c) => ({
      id: c.id,
      name: c.name,
      icon: c.icon,
      services: svcs
        .filter((s) => s.category_id === c.id)
        .map((s) => ({
          id: s.id,
          category_id: s.category_id,
          name: s.name,
          rate: s.rate,
          min: s.min,
          max: s.max,
          description: s.description,
          refill: !!s.refill,
        })),
    }))
    .filter((c) => c.services.length > 0);
  res.json({ categories: out });
});

/* ---------------- user ---------------- -*/
app.get('/api/orders', requireAuth, (req, res) => {
  const rows = db
    .prepare(
      `SELECT o.*, s.name AS service_name FROM orders o JOIN services s ON s.id = o.service_id
       WHERE o.user_id = ? ORDER BY o.id DESC`
    )
    .all(req.user.id);
  res.json({ orders: rows });
});

app.post('/api/orders', requireAuth, (req, res, next) => {
  try {
    res.json(createOrder(req.user, req.body || {}));
  } catch (e) {
    next(e);
  }
});

app.get('/api/deposits', requireAuth, (req, res) => {
  const rows = db.prepare('SELECT * FROM deposits WHERE user_id = ? ORDER BY id DESC').all(req.user.id);
  res.json({ deposits: rows });
});

app.post('/api/deposits', requireAuth, (req, res) => {
  const amount = round4(req.body?.amount);
  const method = String(req.body?.method || 'Cryptocurrency').slice(0, 40);
  if (!Number.isFinite(amount) || amount < 1) return res.status(400).json({ error: 'Minimum deposit is $1' });
  const ref = String(req.body?.reference || '').slice(0, 120);
  const info = db
    .prepare("INSERT INTO deposits (user_id,amount,method,status,reference) VALUES (?,?,?,'Pending',?)")
    .run(req.user.id, amount, method, ref);
  res.json({ deposit: db.prepare('SELECT * FROM deposits WHERE id = ?').get(Number(info.lastInsertRowid)) });
});

app.get('/api/tickets', requireAuth, (req, res) => {
  const rows = db.prepare('SELECT * FROM tickets WHERE user_id = ? ORDER BY id DESC').all(req.user.id);
  res.json({ tickets: rows });
});

app.post('/api/tickets', requireAuth, (req, res) => {
  const subject = String(req.body?.subject || '').trim();
  const message = String(req.body?.message || '').trim();
  const priority = ['Low', 'Normal', 'High'].includes(req.body?.priority) ? req.body.priority : 'Normal';
  if (subject.length < 3) return res.status(400).json({ error: 'Subject is too short' });
  if (message.length < 3) return res.status(400).json({ error: 'Message is too short' });
  const info = db
    .prepare('INSERT INTO tickets (user_id,subject,priority) VALUES (?,?,?)')
    .run(req.user.id, subject, priority);
  const tid = Number(info.lastInsertRowid);
  db.prepare('INSERT INTO ticket_messages (ticket_id,user_id,is_admin,message) VALUES (?,?,0,?)').run(
    tid,
    req.user.id,
    message
  );
  res.json({ ticket: db.prepare('SELECT * FROM tickets WHERE id = ?').get(tid) });
});

app.get('/api/tickets/:id', requireAuth, (req, res) => {
  const t = db.prepare('SELECT * FROM tickets WHERE id = ?').get(Number(req.params.id));
  if (!t || (t.user_id !== req.user.id && req.user.role !== 'admin')) {
    return res.status(404).json({ error: 'Ticket not found' });
  }
  const messages = db
    .prepare('SELECT * FROM ticket_messages WHERE ticket_id = ? ORDER BY id')
    .all(t.id);
  res.json({ ticket: t, messages });
});

app.post('/api/tickets/:id/messages', requireAuth, (req, res) => {
  const t = db.prepare('SELECT * FROM tickets WHERE id = ?').get(Number(req.params.id));
  if (!t || (t.user_id !== req.user.id && req.user.role !== 'admin')) {
    return res.status(404).json({ error: 'Ticket not found' });
  }
  const message = String(req.body?.message || '').trim();
  if (message.length < 1) return res.status(400).json({ error: 'Message is empty' });
  const isAdmin = req.user.role === 'admin' && t.user_id !== req.user.id ? 1 : 0;
  db.prepare('INSERT INTO ticket_messages (ticket_id,user_id,is_admin,message) VALUES (?,?,?,?)').run(
    t.id,
    req.user.id,
    isAdmin,
    message
  );
  if (isAdmin) db.prepare("UPDATE tickets SET status = 'Answered' WHERE id = ?").run(t.id);
  res.json({ ok: true });
});

app.get('/api/transactions', requireAuth, (req, res) => {
  const rows = db
    .prepare('SELECT * FROM transactions WHERE user_id = ? ORDER BY id DESC LIMIT 100')
    .all(req.user.id);
  res.json({ transactions: rows });
});

/* ---------------- standard SMM API v2 ---------------- -*/
app.post('/api/v2', (req, res) => {
  const body = req.body || {};
  const u = db.prepare('SELECT * FROM users WHERE api_key = ?').get(String(body.key || ''));
  if (!u) return res.json({ error: 'Incorrect API key' });
  const action = String(body.action || '');
  try {
    if (action === 'balance') {
      return res.json({ balance: String(round4(u.balance)), currency: 'USD' });
    }
    if (action === 'services') {
      const rows = db
        .prepare(
          `SELECT s.id, s.name, s.rate, s.min, s.max, c.name AS category
           FROM services s JOIN categories c ON c.id = s.category_id WHERE s.active = 1 ORDER BY s.id`
        )
        .all();
      return res.json(
        rows.map((s) => ({
          service: s.id,
          name: s.name,
          category: s.category,
          rate: String(s.rate),
          min: String(s.min),
          max: String(s.max),
          type: 'Default',
        }))
      );
    }
    if (action === 'add') {
      const r = createOrder(u, { service_id: body.service, link: body.link, quantity: body.quantity });
      return res.json({ order: r.id });
    }
    if (action === 'status') {
      const o = db.prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?').get(Number(body.order), u.id);
      if (!o) return res.json({ error: 'Incorrect order ID' });
      return res.json({
        charge: String(o.charge),
        start_count: String(o.start_count),
        status: o.status,
        remains: String(o.remains),
        currency: 'USD',
      });
    }
    return res.json({ error: 'Incorrect action' });
  } catch (e) {
    res.json({ error: e.message || 'Request failed' });
  }
});

/* ---------------- admin ---------------- -*/
app.get('/api/admin/stats', requireAdmin, (req, res) => {
  const g = (sql) => db.prepare(sql).get().c;
  res.json({
    users: g('SELECT COUNT(*) AS c FROM users'),
    orders: g('SELECT COUNT(*) AS c FROM orders'),
    services: g('SELECT COUNT(*) AS c FROM services'),
    revenue: round4(db.prepare('SELECT COALESCE(SUM(charge),0) AS c FROM orders').get().c),
    pending_deposits: g("SELECT COUNT(*) AS c FROM deposits WHERE status='Pending'"),
    open_tickets: g("SELECT COUNT(*) AS c FROM tickets WHERE status='Open'"),
  });
});

app.get('/api/admin/users', requireAdmin, (req, res) => {
  const rows = db
    .prepare('SELECT id,username,email,role,balance,api_key,created_at FROM users ORDER BY id DESC')
    .all();
  res.json({ users: rows });
});

app.patch('/api/admin/users/:id', requireAdmin, (req, res, next) => {
  try {
    const u = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(req.params.id));
    if (!u) throw httpError(404, 'User not found');
    const { delta, balance, role } = req.body || {};
    if (delta !== undefined && Number(delta) !== 0) {
      addBalance(u.id, round4(Number(delta)), 'adjustment', 'Admin balance adjustment');
    }
    if (balance !== undefined && Number.isFinite(Number(balance))) {
      const diff = round4(Number(balance) - u.balance);
      if (diff !== 0) addBalance(u.id, diff, 'adjustment', 'Admin balance set');
    }
    if (role === 'admin' || role === 'user') {
      db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, u.id);
    }
    res.json({ user: publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(u.id)) });
  } catch (e) {
    next(e);
  }
});

app.get('/api/admin/services', requireAdmin, (req, res) => {
  const rows = db
    .prepare(
      `SELECT s.*, c.name AS category FROM services s JOIN categories c ON c.id = s.category_id ORDER BY s.id`
    )
    .all();
  res.json({ services: rows, categories: db.prepare('SELECT * FROM categories ORDER BY sort, id').all() });
});

app.post('/api/admin/services', requireAdmin, (req, res, next) => {
  try {
    const b = req.body || {};
    const cat = db.prepare('SELECT id FROM categories WHERE id = ?').get(Number(b.category_id));
    if (!cat) throw httpError(400, 'Pick a valid category');
    if (!String(b.name || '').trim()) throw httpError(400, 'Name is required');
    const rate = round4(Number(b.rate));
    if (!Number.isFinite(rate) || rate <= 0) throw httpError(400, 'Rate must be above 0');
    const info = db
      .prepare(
        'INSERT INTO services (category_id,name,rate,min,max,description,refill,active) VALUES (?,?,?,?,?,?,?,1)'
      )
      .run(
        cat.id,
        String(b.name).trim(),
        rate,
        Math.trunc(Number(b.min) || 100),
        Math.trunc(Number(b.max) || 100000),
        String(b.description || '').trim(),
        b.refill ? 1 : 0
      );
    res.json({ service: db.prepare('SELECT * FROM services WHERE id = ?').get(Number(info.lastInsertRowid)) });
  } catch (e) {
    next(e);
  }
});

app.put('/api/admin/services/:id', requireAdmin, (req, res, next) => {
  try {
    const s = db.prepare('SELECT * FROM services WHERE id = ?').get(Number(req.params.id));
    if (!s) throw httpError(404, 'Service not found');
    const b = req.body || {};
    db.prepare(
      'UPDATE services SET name=?, rate=?, min=?, max=?, description=?, refill=?, active=? WHERE id=?'
    ).run(
      b.name !== undefined ? String(b.name).trim() : s.name,
      b.rate !== undefined ? round4(Number(b.rate)) : s.rate,
      b.min !== undefined ? Math.trunc(Number(b.min)) : s.min,
      b.max !== undefined ? Math.trunc(Number(b.max)) : s.max,
      b.description !== undefined ? String(b.description) : s.description,
      b.refill !== undefined ? (b.refill ? 1 : 0) : s.refill,
      b.active !== undefined ? (b.active ? 1 : 0) : s.active,
      s.id
    );
    res.json({ service: db.prepare('SELECT * FROM services WHERE id = ?').get(s.id) });
  } catch (e) {
    next(e);
  }
});

app.get('/api/admin/orders', requireAdmin, (req, res) => {
  const rows = db
    .prepare(
      `SELECT o.*, s.name AS service_name, u.username FROM orders o
       JOIN services s ON s.id = o.service_id JOIN users u ON u.id = o.user_id
       ORDER BY o.id DESC LIMIT 200`
    )
    .all();
  res.json({ orders: rows });
});

app.patch('/api/admin/orders/:id', requireAdmin, (req, res, next) => {
  try {
    const o = db.prepare('SELECT * FROM orders WHERE id = ?').get(Number(req.params.id));
    if (!o) throw httpError(404, 'Order not found');
    const b = req.body || {};
    const status = String(b.status || o.status);
    const start = b.start_count !== undefined ? Math.trunc(Number(b.start_count)) : o.start_count;
    const remains = b.remains !== undefined ? Math.trunc(Number(b.remains)) : o.remains;
    db.prepare(
      "UPDATE orders SET status=?, start_count=?, remains=?, updated_at=datetime('now') WHERE id=?"
    ).run(status, start, remains, o.id);
    res.json({ order: db.prepare('SELECT * FROM orders WHERE id = ?').get(o.id) });
  } catch (e) {
    next(e);
  }
});

app.get('/api/admin/deposits', requireAdmin, (req, res) => {
  const rows = db
    .prepare(
      'SELECT d.*, u.username FROM deposits d JOIN users u ON u.id = d.user_id ORDER BY d.id DESC'
    )
    .all();
  res.json({ deposits: rows });
});

app.patch('/api/admin/deposits/:id', requireAdmin, (req, res, next) => {
  try {
    const d = db.prepare('SELECT * FROM deposits WHERE id = ?').get(Number(req.params.id));
    if (!d) throw httpError(404, 'Deposit not found');
    const status = String(req.body?.status || '');
    if (!['Pending', 'Completed', 'Rejected'].includes(status)) throw httpError(400, 'Bad status');
    if (status === 'Completed' && d.status !== 'Completed') {
      addBalance(d.user_id, d.amount, 'deposit', `Deposit #${d.id} approved`);
    }
    db.prepare('UPDATE deposits SET status = ? WHERE id = ?').run(status, d.id);
    res.json({ deposit: db.prepare('SELECT * FROM deposits WHERE id = ?').get(d.id) });
  } catch (e) {
    next(e);
  }
});

app.get('/api/admin/tickets', requireAdmin, (req, res) => {
  const rows = db
    .prepare('SELECT t.*, u.username FROM tickets t JOIN users u ON u.id = t.user_id ORDER BY t.id DESC')
    .all();
  res.json({ tickets: rows });
});

/* ---------------- static SPA ---------------- -*/
app.use(express.static(path.join(__dirname, 'public')));

app.use((req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.use((err, req, res, next) => {
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: err.message || 'Server error' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Vazionix running on http://localhost:${PORT}`);
});
