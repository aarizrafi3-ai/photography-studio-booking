// Photography Studio Booking — REST API server
// Copyright (c) 2026 Aariz Rafi. All rights reserved.
// Run: node server.js   (Node.js 22.5+ — no npm packages needed)
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { db, hashPassword, verifyPassword } = require('./db');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC = path.join(__dirname, 'public');
const sessions = new Map(); // token -> user
const routes = [];

function route(method, pattern, handler, open = false) {
  const re = new RegExp('^' + pattern.replace(':id', '(\\d+)') + '$');
  routes.push({ method, re, handler, open });
}
function send(res, code, data) {
  res.writeHead(code, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', c => { raw += c; if (raw.length > 1e6) req.destroy(); });
    req.on('end', () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch { reject(new Error('Invalid JSON')); } });
  });
}
const num = v => (v === undefined || v === null || v === '' ? null : Number(v));
const str = v => (v === undefined || v === null || v === '' ? null : String(v).trim());
function currentUser(req) {
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  return sessions.get(token);
}

// ---------- Auth ----------
route('POST', '/api/auth/register', async (req, res) => {
  const { name, email, password } = await readBody(req);
  if (!name || !email || !password || password.length < 6) return send(res, 400, { errors: ['name, email and a 6+ character password are required'] });
  if (db.prepare('SELECT id FROM users WHERE email = ?').get(email)) return send(res, 409, { errors: ['email already registered'] });
  const r = db.prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)').run(name, email, hashPassword(password));
  const token = crypto.randomBytes(24).toString('hex');
  sessions.set(token, { id: Number(r.lastInsertRowid), name, email });
  send(res, 201, { token, user: { name, email } });
}, true);

route('POST', '/api/auth/login', async (req, res) => {
  const { email, password } = await readBody(req);
  const u = db.prepare('SELECT * FROM users WHERE email = ?').get(email || '');
  if (!u || !verifyPassword(password || '', u.password_hash)) return send(res, 401, { errors: ['wrong email or password'] });
  const token = crypto.randomBytes(24).toString('hex');
  sessions.set(token, { id: u.id, name: u.name, email: u.email });
  send(res, 200, { token, user: { name: u.name, email: u.email } });
}, true);

route('POST', '/api/auth/logout', (req, res) => {
  sessions.delete((req.headers.authorization || '').replace('Bearer ', ''));
  send(res, 200, { ok: true });
});

route('GET', '/api/auth/me', (req, res) => send(res, 200, currentUser(req)));

// ---------- Photo Packages ----------
function validatePhotoPackage(b) {
  const errors = [];
  if (b.name === undefined || b.name === null || String(b.name).trim() === '') errors.push('name is required');
  if (b.price === undefined || b.price === null || String(b.price).trim() === '') errors.push('price is required');
  if (b.price != null && b.price !== '' && isNaN(Number(b.price))) errors.push('price must be a number');
  if (b.hours != null && b.hours !== '' && isNaN(Number(b.hours))) errors.push('hours must be a number');
  return errors;
}

route('GET', '/api/photo_packages', (req, res, query) => {
  const s = '%' + (query.get('q') || '') + '%';
  send(res, 200, db.prepare('SELECT * FROM photo_packages WHERE name LIKE ? ORDER BY id DESC').all(s));
});

route('GET', '/api/photo_packages/:id', (req, res, query, id) => {
  const row = db.prepare('SELECT * FROM photo_packages WHERE id = ?').get(id);
  row ? send(res, 200, row) : send(res, 404, { error: 'PhotoPackage not found' });
});

route('POST', '/api/photo_packages', async (req, res) => {
  const b = await readBody(req);
  const errors = validatePhotoPackage(b);
  if (errors.length) return send(res, 400, { errors });
  const r = db.prepare('INSERT INTO photo_packages (name, price, hours) VALUES (?, ?, ?)').run(str(b.name), num(b.price), num(b.hours));
  send(res, 201, db.prepare('SELECT * FROM photo_packages WHERE id = ?').get(r.lastInsertRowid));
});

route('PUT', '/api/photo_packages/:id', async (req, res, query, id) => {
  if (!db.prepare('SELECT id FROM photo_packages WHERE id = ?').get(id)) return send(res, 404, { error: 'PhotoPackage not found' });
  const b = await readBody(req);
  const errors = validatePhotoPackage(b);
  if (errors.length) return send(res, 400, { errors });
  db.prepare('UPDATE photo_packages SET name = ?, price = ?, hours = ? WHERE id = ?').run(str(b.name), num(b.price), num(b.hours), id);
  send(res, 200, db.prepare('SELECT * FROM photo_packages WHERE id = ?').get(id));
});

route('DELETE', '/api/photo_packages/:id', (req, res, query, id) => {
  const r = db.prepare('DELETE FROM photo_packages WHERE id = ?').run(id);
  r.changes ? send(res, 200, { deleted: id }) : send(res, 404, { error: 'PhotoPackage not found' });
});

// ---------- Clients ----------
function validateClient(b) {
  const errors = [];
  if (b.name === undefined || b.name === null || String(b.name).trim() === '') errors.push('name is required');
  if (b.phone === undefined || b.phone === null || String(b.phone).trim() === '') errors.push('phone is required');
  if (b.email && !/^\S+@\S+\.\S+$/.test(b.email)) errors.push('email must be a valid email');
  return errors;
}

route('GET', '/api/clients', (req, res, query) => {
  const s = '%' + (query.get('q') || '') + '%';
  send(res, 200, db.prepare('SELECT * FROM clients WHERE name LIKE ? OR phone LIKE ? OR email LIKE ? ORDER BY id DESC').all(s, s, s));
});

route('GET', '/api/clients/:id', (req, res, query, id) => {
  const row = db.prepare('SELECT * FROM clients WHERE id = ?').get(id);
  row ? send(res, 200, row) : send(res, 404, { error: 'Client not found' });
});

route('POST', '/api/clients', async (req, res) => {
  const b = await readBody(req);
  const errors = validateClient(b);
  if (errors.length) return send(res, 400, { errors });
  const r = db.prepare('INSERT INTO clients (name, phone, email) VALUES (?, ?, ?)').run(str(b.name), str(b.phone), str(b.email));
  send(res, 201, db.prepare('SELECT * FROM clients WHERE id = ?').get(r.lastInsertRowid));
});

route('PUT', '/api/clients/:id', async (req, res, query, id) => {
  if (!db.prepare('SELECT id FROM clients WHERE id = ?').get(id)) return send(res, 404, { error: 'Client not found' });
  const b = await readBody(req);
  const errors = validateClient(b);
  if (errors.length) return send(res, 400, { errors });
  db.prepare('UPDATE clients SET name = ?, phone = ?, email = ? WHERE id = ?').run(str(b.name), str(b.phone), str(b.email), id);
  send(res, 200, db.prepare('SELECT * FROM clients WHERE id = ?').get(id));
});

route('DELETE', '/api/clients/:id', (req, res, query, id) => {
  const r = db.prepare('DELETE FROM clients WHERE id = ?').run(id);
  r.changes ? send(res, 200, { deleted: id }) : send(res, 404, { error: 'Client not found' });
});

// ---------- Shoots ----------
function validateShoot(b) {
  const errors = [];
  if (b.package === undefined || b.package === null || String(b.package).trim() === '') errors.push('package is required');
  if (b.package != null && b.package !== '' && isNaN(Number(b.package))) errors.push('package must be a number');
  if (b.package && !db.prepare('SELECT id FROM photo_packages WHERE id = ?').get(Number(b.package))) errors.push('package not found');
  if (b.client === undefined || b.client === null || String(b.client).trim() === '') errors.push('client is required');
  if (b.client != null && b.client !== '' && isNaN(Number(b.client))) errors.push('client must be a number');
  if (b.client && !db.prepare('SELECT id FROM clients WHERE id = ?').get(Number(b.client))) errors.push('client not found');
  if (b.date === undefined || b.date === null || String(b.date).trim() === '') errors.push('date is required');
  if (b.date && !/^\d{4}-\d{2}-\d{2}$/.test(b.date)) errors.push('date must be a date (YYYY-MM-DD)');
  if (b.status && !["Booked", "Shot", "Delivered"].includes(b.status)) errors.push('status must be one of: Booked, Shot, Delivered');
  return errors;
}

route('GET', '/api/shoots', (req, res, query) => {
  const s = '%' + (query.get('q') || '') + '%';
  send(res, 200, db.prepare('SELECT * FROM shoots WHERE location LIKE ? ORDER BY id DESC').all(s));
});

route('GET', '/api/shoots/:id', (req, res, query, id) => {
  const row = db.prepare('SELECT * FROM shoots WHERE id = ?').get(id);
  row ? send(res, 200, row) : send(res, 404, { error: 'Shoot not found' });
});

route('POST', '/api/shoots', async (req, res) => {
  const b = await readBody(req);
  const errors = validateShoot(b);
  if (errors.length) return send(res, 400, { errors });
  const r = db.prepare('INSERT INTO shoots (package, client, date, location, status) VALUES (?, ?, ?, ?, ?)').run(num(b.package), num(b.client), str(b.date), str(b.location), str(b.status));
  send(res, 201, db.prepare('SELECT * FROM shoots WHERE id = ?').get(r.lastInsertRowid));
});

route('PUT', '/api/shoots/:id', async (req, res, query, id) => {
  if (!db.prepare('SELECT id FROM shoots WHERE id = ?').get(id)) return send(res, 404, { error: 'Shoot not found' });
  const b = await readBody(req);
  const errors = validateShoot(b);
  if (errors.length) return send(res, 400, { errors });
  db.prepare('UPDATE shoots SET package = ?, client = ?, date = ?, location = ?, status = ? WHERE id = ?').run(num(b.package), num(b.client), str(b.date), str(b.location), str(b.status), id);
  send(res, 200, db.prepare('SELECT * FROM shoots WHERE id = ?').get(id));
});

route('DELETE', '/api/shoots/:id', (req, res, query, id) => {
  const r = db.prepare('DELETE FROM shoots WHERE id = ?').run(id);
  r.changes ? send(res, 200, { deleted: id }) : send(res, 404, { error: 'Shoot not found' });
});

// ---------- Dashboard ----------
route('GET', '/api/stats', (req, res) => {
  const out = { counts: {}, totals: {}, groups: {} };
  out.counts.photo_packages = db.prepare('SELECT COUNT(*) AS n FROM photo_packages').get().n;
  out.totals['Photo Packages · price'] = db.prepare('SELECT COALESCE(SUM(price), 0) AS s FROM photo_packages').get().s;
  out.totals['Photo Packages · hours'] = db.prepare('SELECT COALESCE(SUM(hours), 0) AS s FROM photo_packages').get().s;
  out.counts.clients = db.prepare('SELECT COUNT(*) AS n FROM clients').get().n;
  out.counts.shoots = db.prepare('SELECT COUNT(*) AS n FROM shoots').get().n;
  out.groups['Shoots by status'] = db.prepare('SELECT status AS label, COUNT(*) AS n FROM shoots GROUP BY status').all();
  send(res, 200, out);
});

// ---------- HTTP server ----------
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml' };

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) {
    for (const r of routes) {
      const m = url.pathname.match(r.re);
      if (m && r.method === req.method) {
        if (!r.open && !currentUser(req)) return send(res, 401, { error: 'Please log in' });
        try { return await r.handler(req, res, url.searchParams, m[1] ? Number(m[1]) : undefined); }
        catch (err) { return send(res, 500, { error: err.message }); }
      }
    }
    return send(res, 404, { error: 'Not found' });
  }
  const file = path.join(PUBLIC, url.pathname === '/' ? 'index.html' : url.pathname);
  if (!file.startsWith(PUBLIC) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404); return res.end('Not found');
  }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

if (require.main === module) server.listen(PORT, () => console.log('Photography Studio Booking running on http://localhost:' + PORT));
module.exports = server;
