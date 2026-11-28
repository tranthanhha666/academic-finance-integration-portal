import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = process.env.ACADEMIC_DB_PATH || path.join(__dirname, '..', '..', 'academic.db');

export function createAcademicDatabase(dbPath: string = DB_PATH): DatabaseSync {
  const db = new DatabaseSync(dbPath);

  db.exec(`
    CREATE TABLE IF NOT EXISTS students (
      student_id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      dob TEXT NOT NULL,
      class_name TEXT NOT NULL,
      major TEXT NOT NULL,
      email TEXT NOT NULL,
      academic_status TEXT NOT NULL,
      gpa REAL NOT NULL DEFAULT 0.0,
      credits_completed INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  const seedStmt = db.prepare(`
    INSERT OR IGNORE INTO students (
      student_id, full_name, dob, class_name, major, email, academic_status, gpa, credits_completed
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const seedData = [
    ['SV001', 'Nguyễn Văn An', '2004-05-12', 'CNTT-K18A', 'Công nghệ thông tin', 'an.nv@edu.vn', 'Đang học', 3.45, 92],
    ['SV002', 'Trần Thị Bình', '2004-09-20', 'CNTT-K18B', 'Kỹ thuật phần mềm', 'binh.tt@edu.vn', 'Đang học', 3.72, 98],
    ['SV003', 'Lê Hoàng Cường', '2003-11-03', 'HTTT-K17A', 'Hệ thống thông tin', 'cuong.lh@edu.vn', 'Bảo lưu', 2.85, 68],
  ];

  for (const row of seedData) {
    seedStmt.run(...row);
  }

  return db;
}
