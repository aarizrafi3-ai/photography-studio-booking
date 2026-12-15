// Photography Studio Booking — database layer
// Copyright (c) 2026 Aariz Rafi. All rights reserved.
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

const db = new DatabaseSync(process.env.DB_FILE || path.join(__dirname, 'data.db'));
db.exec('PRAGMA foreign_keys = ON');
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS photo_packages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    price REAL NOT NULL,
    hours REAL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS clients (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS shoots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    package INTEGER NOT NULL REFERENCES photo_packages(id) ON DELETE CASCADE,
    client INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
    date TEXT NOT NULL,
    location TEXT,
    status TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
`);

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  return salt + ':' + crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyPassword(password, stored) {
  const [salt, key] = stored.split(':');
  const test = crypto.scryptSync(password, salt, 64);
  return crypto.timingSafeEqual(Buffer.from(key, 'hex'), test);
}

// Demo data on first run (demo login: demo@example.com / demo1234)
if (!db.prepare('SELECT COUNT(*) AS n FROM users').get().n) {
  db.prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)')
    .run('Demo User', 'demo@example.com', hashPassword('demo1234'));
  const insPhotoPackage = db.prepare('INSERT INTO photo_packages (name, price, hours) VALUES (?, ?, ?)');
  insPhotoPackage.run("Ali Khan", 12, 12);
  insPhotoPackage.run("Sara Ahmed", 45, 45);
  insPhotoPackage.run("Usman Tariq", 7, 7);
  const insClient = db.prepare('INSERT INTO clients (name, phone, email) VALUES (?, ?, ?)');
  insClient.run("Ali Khan", "0300-1234500", "ali@example.com");
  insClient.run("Sara Ahmed", "0300-1234511", "sara@example.com");
  insClient.run("Usman Tariq", "0300-1234522", "usman@example.com");
  const insShoot = db.prepare('INSERT INTO shoots (package, client, date, location, status) VALUES (?, ?, ?, ?, ?)');
  insShoot.run(1, 1, "2026-01-10", "Karachi", "Booked");
  insShoot.run(2, 2, "2026-02-11", "Lahore", "Shot");
  insShoot.run(3, 3, "2026-03-12", "Islamabad", "Delivered");
}

module.exports = { db, hashPassword, verifyPassword };
