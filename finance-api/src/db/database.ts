import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = process.env.FINANCE_DB_PATH || path.join(__dirname, '..', '..', 'finance.db');

export function createFinanceDatabase(dbPath: string = DB_PATH): DatabaseSync {
  const db = new DatabaseSync(dbPath);

  db.exec(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS tuition_accounts (
      student_id TEXT PRIMARY KEY,
      semester TEXT NOT NULL,
      total INTEGER NOT NULL CHECK (total >= 0),
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS payment_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id TEXT NOT NULL,
      amount INTEGER NOT NULL CHECK (amount > 0),
      method TEXT NOT NULL,
      paid_at TEXT NOT NULL,
      note TEXT NOT NULL,
      FOREIGN KEY (student_id) REFERENCES tuition_accounts(student_id)
    );

    CREATE TABLE IF NOT EXISTS idempotency_keys (
      key TEXT PRIMARY KEY,
      student_id TEXT NOT NULL,
      payload_hash TEXT NOT NULL,
      status_code INTEGER NOT NULL,
      response_body TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  const existingCount = db
    .prepare('SELECT COUNT(*) AS count FROM tuition_accounts')
    .get() as { count: number };

  if (existingCount.count === 0) {
    const insertAccount = db.prepare(
      'INSERT INTO tuition_accounts (student_id, semester, total) VALUES (?, ?, ?)',
    );
    const insertTx = db.prepare(
      'INSERT INTO payment_transactions (student_id, amount, method, paid_at, note) VALUES (?, ?, ?, ?, ?)',
    );

    insertAccount.run('SV001', 'HK1-2026-2027', 12000000);
    insertAccount.run('SV002', 'HK1-2026-2027', 12000000);
    insertAccount.run('SV003', 'HK1-2026-2027', 10000000);
    insertAccount.run('SV004', 'HK1-2026-2027', 11000000);

    insertTx.run('SV001', 7000000, 'Chuyển khoản VietQR', '2026-09-05T08:30:00Z', 'Đợt 1 học phí HK1');
    insertTx.run('SV001', 5000000, 'Ví MoMo', '2026-10-12T14:15:00Z', 'Đợt 2 tất toán học phí');
    insertTx.run('SV002', 5000000, 'Chuyển khoản ngân hàng', '2026-09-18T10:05:00Z', 'Đóng trước đợt 1');
    insertTx.run('SV004', 11000000, 'Thẻ nội địa Napas', '2026-09-10T09:20:00Z', 'Đóng đủ học phí HK1');
  }

  return db;
}
