import type { DatabaseSync } from 'node:sqlite';

export interface StudentRecord {
  student_id: string;
  full_name: string;
  dob: string;
  class_name: string;
  major: string;
  email: string;
  academic_status: string;
  gpa: number;
  credits_completed: number;
  updated_at: string;
}

export class StudentRepository {
  constructor(private readonly db: DatabaseSync) {}

  findAll(): StudentRecord[] {
    const stmt = this.db.prepare('SELECT * FROM students ORDER BY student_id ASC');
    return stmt.all() as unknown as StudentRecord[];
  }

  findById(studentId: string): StudentRecord | null {
    const stmt = this.db.prepare('SELECT * FROM students WHERE student_id = ?');
    const row = stmt.get(studentId) as unknown as StudentRecord | undefined;
    return row ?? null;
  }
}
