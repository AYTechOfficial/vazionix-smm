import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const DB_PATH = process.env.DB_PATH || path.join(process.cwd(), 'data', 'vazionix.db');
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
export const db = new DatabaseSync(DB_PATH);

db.exec(`
PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user',
  balance REAL NOT NULL DEFAULT 0,
  api_key TEXT UNIQUE,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  icon TEXT NOT NULL DEFAULT 'sparkles',
  sort INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS services (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  rate REAL NOT NULL,
  min INTEGER NOT NULL DEFAULT 100,
  max INTEGER NOT NULL DEFAULT 100000,
  description TEXT NOT NULL DEFAULT '',
  refill INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  service_id INTEGER NOT NULL,
  link TEXT NOT NULL,
  quantity INTEGER NOT NULL,
  charge REAL NOT NULL,
  status TEXT NOT NULL DEFAULT 'Pending',
  start_count INTEGER NOT NULL DEFAULT 0,
  remains INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS deposits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  amount REAL NOT NULL,
  method TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Pending',
  reference TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS tickets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  subject TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'Normal',
  status TEXT NOT NULL DEFAULT 'Open',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS ticket_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  is_admin INTEGER NOT NULL DEFAULT 0,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  type TEXT NOT NULL,
  amount REAL NOT NULL,
  balance_after REAL NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`);

export function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(String(pw), salt, 64);
  return salt.toString('hex') + ':' + hash.toString('hex');
}

export function verifyPassword(pw, stored) {
  const [saltHex, hashHex] = String(stored || '').split(':');
  if (!saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, 'hex');
  const actual = crypto.scryptSync(String(pw), Buffer.from(saltHex, 'hex'), 64);
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

export function newToken(bytes = 24) {
  return crypto.randomBytes(bytes).toString('hex');
}

export function seed() {
  const users = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
  if (users === 0) {
    const adminEmail = process.env.ADMIN_EMAIL || 'admin@vazionix.local';
    const adminPassword = process.env.ADMIN_PASSWORD || 'VazionixAdmin!2026';
    const demoPassword = process.env.DEMO_PASSWORD || 'VazionixDemo!2026';
    const insUser = db.prepare(
      'INSERT INTO users (username,email,password_hash,role,balance,api_key) VALUES (?,?,?,?,?,?)'
    );
    insUser.run('admin', adminEmail, hashPassword(adminPassword), 'admin', 0, newToken());
    insUser.run('demo', 'demo@vazionix.local', hashPassword(demoPassword), 'user', 50, newToken());
  }

  const cats = db.prepare('SELECT COUNT(*) AS c FROM categories').get().c;
  if (cats === 0) {
    const seedData = [
      {
        name: 'Instagram', icon: 'instagram', services: [
          ['Instagram Followers — Real User [Refill 30D]', 1.20, 100, 100000, 'Start 0–5 min · Speed 1500–3000/day · Drop 0–10%', 1],
          ['Instagram Likes — Instant [Refill 7D]', 0.35, 50, 50000, 'Start 0–2 min · Speed fast', 1],
          ['Instagram Views — Fast', 0.12, 100, 500000, 'Start 0–1 min', 0],
          ['Instagram Reels Views', 0.08, 500, 1000000, 'Start 0–5 min', 0],
        ],
      },
      {
        name: 'TikTok', icon: 'tiktok', services: [
          ['TikTok Followers — Premium', 1.80, 100, 50000, 'Start 0–10 min · Drop 0–15%', 1],
          ['TikTok Likes — Instant', 0.28, 50, 50000, 'Start 0–2 min', 0],
          ['TikTok Views — Fast', 0.06, 500, 1000000, 'Start 0–1 min', 0],
        ],
      },
      {
        name: 'YouTube', icon: 'youtube', services: [
          ['YouTube Subscribers — Drip Feed', 8.50, 50, 20000, 'Start 1–2 h · Drip 500/day', 0],
          ['YouTube Views — High Retention', 0.45, 500, 500000, 'Start 0–30 min', 0],
          ['YouTube Likes', 1.10, 50, 20000, 'Start 0–15 min', 0],
        ],
      },
      {
        name: 'Telegram', icon: 'send', services: [
          ['Telegram Members — Public', 3.20, 100, 50000, 'Start 0–30 min', 0],
          ['Telegram Post Views', 0.03, 100, 200000, 'Start 0–5 min', 0],
        ],
      },
      {
        name: 'Facebook', icon: 'facebook', services: [
          ['Facebook Page Likes', 1.60, 100, 100000, 'Start 0–15 min', 0],
          ['Facebook Post Likes', 0.50, 50, 20000, 'Start 0–10 min', 0],
        ],
      },
      {
        name: 'X / Twitter', icon: 'twitter', services: [
          ['X Followers', 2.40, 100, 50000, 'Start 0–15 min', 0],
          ['X Likes', 0.60, 50, 20000, 'Start 0–10 min', 0],
        ],
      },
      {
        name: 'Spotify', icon: 'music', services: [
          ['Spotify Plays', 0.30, 1000, 1000000, 'Start 0–1 h', 0],
          ['Spotify Monthly Listeners', 1.90, 1000, 100000, 'Start 1–6 h', 0],
        ],
      },
    ];
    const insCat = db.prepare('INSERT INTO categories (name,icon,sort) VALUES (?,?,?)');
    const insSvc = db.prepare(
      'INSERT INTO services (category_id,name,rate,min,max,description,refill,active) VALUES (?,?,?,?,?,?,?,1)'
    );
    let sort = 0;
    for (const c of seedData) {
      const r = insCat.run(c.name, c.icon, sort++);
      const cid = Number(r.lastInsertRowid);
      for (const s of c.services) insSvc.run(cid, s[0], s[1], s[2], s[3], s[4], s[5]);
    }
  }

  const settings = db.prepare('SELECT COUNT(*) AS c FROM settings').get().c;
  if (settings === 0) {
    const ins = db.prepare('INSERT OR REPLACE INTO settings (key,value) VALUES (?,?)');
    ins.run('site_name', 'Vazionix');
    ins.run('currency', 'USD');
    ins.run('crypto_bonus_pct', '5');
  }
}
