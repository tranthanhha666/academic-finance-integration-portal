import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = process.env.ACADEMIC_DB_PATH || path.join(__dirname, '..', '..', 'academic.db');

export function createAcademicDatabase(dbPath: string = DB_PATH): DatabaseSync {
  const db = new DatabaseSync(dbPath);

  db.exec(`
    PRAGMA foreign_keys = ON;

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

    CREATE TABLE IF NOT EXISTS enrollments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id TEXT NOT NULL,
      course_code TEXT NOT NULL,
      course_name TEXT NOT NULL,
      credits INTEGER NOT NULL CHECK (credits > 0),
      grade REAL,
      FOREIGN KEY (student_id) REFERENCES students(student_id) ON DELETE CASCADE
    );
  `);

  const seedStudent = db.prepare(`
    INSERT OR IGNORE INTO students (
      student_id, full_name, dob, class_name, major, email, academic_status, gpa, credits_completed
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const seedStudents = [
    ['SV001', 'Nguyễn Văn An', '2004-05-12', 'CNTT-K18A', 'Công nghệ thông tin', 'an.nv@edu.vn', 'Đang học', 3.45, 92],
    ['SV002', 'Trần Thị Bình', '2004-09-20', 'CNTT-K18B', 'Kỹ thuật phần mềm', 'binh.tt@edu.vn', 'Đang học', 3.72, 98],
    ['SV003', 'Lê Hoàng Cường', '2003-11-03', 'HTTT-K17A', 'Hệ thống thông tin', 'cuong.lh@edu.vn', 'Bảo lưu', 2.85, 68],
  ];

  for (const row of seedStudents) {
    seedStudent.run(...row);
  }

  const enrollmentCount = db
    .prepare('SELECT COUNT(*) AS count FROM enrollments')
    .get() as { count: number };

  if (enrollmentCount.count === 0) {
    const seedEnrollment = db.prepare(`
      INSERT INTO enrollments (student_id, course_code, course_name, credits, grade)
      VALUES (?, ?, ?, ?, ?)
    `);

    const seedEnrollments: Array<[string, string, string, number, number | null]> = [
      ['SV001', 'INT3306', 'Phát triển ứng dụng Web', 3, 8.5],
      ['SV001', 'INT3401', 'Nhập môn Tích hợp Hệ thống', 3, 8.8],
      ['SV001', 'INT3210', 'Cơ sở dữ liệu phân tán', 3, 8.2],
      ['SV002', 'INT3401', 'Nhập môn Tích hợp Hệ thống', 3, 9.2],
      ['SV002', 'INT3307', 'Kiến trúc phần mềm', 3, 9.0],
      ['SV003', 'INT2204', 'Lập trình hướng đối tượng', 3, 7.1],
    ];

    for (const row of seedEnrollments) {
      seedEnrollment.run(...row);
    }
  }

  return db;
}
