import type { DatabaseSync } from 'node:sqlite';

export interface EnrollmentRecord {
  id: number;
  course_code: string;
  course_name: string;
  credits: number;
  grade: number | null;
}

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

export interface StudentDetailRecord extends StudentRecord {
  enrollments: EnrollmentRecord[];
}

export interface AcademicSummary {
  total_students: number;
  active_count: number;
  reserved_count: number;
  graduated_count: number;
  average_gpa: number;
}

export interface ListStudentsFilter {
  q?: string;
  status?: string;
  page: number;
  limit: number;
}

export interface CreateStudentInput {
  student_id: string;
  full_name: string;
  dob: string;
  class_name: string;
  major: string;
  email: string;
  academic_status: string;
  gpa: number;
  credits_completed: number;
}

export interface UpdateStudentInput {
  class_name?: string;
  academic_status?: string;
  gpa?: number;
  credits_completed?: number;
}

export interface CreateEnrollmentInput {
  course_code: string;
  course_name: string;
  credits: number;
  grade: number | null;
}

export type AddEnrollmentResult =
  | { kind: 'created'; student: StudentDetailRecord }
  | { kind: 'not-found' }
  | { kind: 'duplicate-course' };

export class StudentRepository {
  constructor(private readonly db: DatabaseSync) {}

  findAll(filter: ListStudentsFilter): { items: StudentRecord[]; total: number } {
    const conditions: string[] = [];
    const params: Array<string | number> = [];

    if (filter.q) {
      conditions.push('(student_id LIKE ? OR full_name LIKE ?)');
      const pattern = `%${filter.q}%`;
      params.push(pattern, pattern);
    }
    if (filter.status) {
      conditions.push('academic_status = ?');
      params.push(filter.status);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const countRow = this.db
      .prepare(`SELECT COUNT(*) AS count FROM students ${whereClause}`)
      .get(...params) as { count: number };

    const offset = (filter.page - 1) * filter.limit;
    const items = this.db
      .prepare(
        `SELECT * FROM students ${whereClause} ORDER BY student_id ASC LIMIT ? OFFSET ?`,
      )
      .all(...params, filter.limit, offset) as unknown as StudentRecord[];

    return { items, total: countRow.count };
  }

  getSummary(): AcademicSummary {
    const row = this.db
      .prepare(
        `SELECT
          COUNT(*) AS total_students,
          COALESCE(SUM(CASE WHEN academic_status = 'Đang học' THEN 1 ELSE 0 END), 0) AS active_count,
          COALESCE(SUM(CASE WHEN academic_status = 'Bảo lưu' THEN 1 ELSE 0 END), 0) AS reserved_count,
          COALESCE(SUM(CASE WHEN academic_status = 'Đã tốt nghiệp' THEN 1 ELSE 0 END), 0) AS graduated_count,
          COALESCE(ROUND(AVG(gpa), 2), 0) AS average_gpa
        FROM students`,
      )
      .get() as unknown as AcademicSummary;

    return row;
  }

  findById(studentId: string): StudentDetailRecord | null {
    const row = this.db
      .prepare('SELECT * FROM students WHERE student_id = ?')
      .get(studentId) as unknown as StudentRecord | undefined;

    if (!row) {
      return null;
    }

    const enrollments = this.db
      .prepare(
        'SELECT id, course_code, course_name, credits, grade FROM enrollments WHERE student_id = ? ORDER BY course_code ASC',
      )
      .all(studentId) as unknown as EnrollmentRecord[];

    return { ...row, enrollments };
  }

  create(input: CreateStudentInput): StudentDetailRecord {
    this.db
      .prepare(
        `INSERT INTO students (
          student_id, full_name, dob, class_name, major, email, academic_status, gpa, credits_completed
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        input.student_id,
        input.full_name,
        input.dob,
        input.class_name,
        input.major,
        input.email,
        input.academic_status,
        input.gpa,
        input.credits_completed,
      );

    return this.findById(input.student_id)!;
  }

  update(studentId: string, input: UpdateStudentInput): StudentDetailRecord | null {
    const sets: string[] = [];
    const params: Array<string | number> = [];

    if (input.class_name !== undefined) {
      sets.push('class_name = ?');
      params.push(input.class_name);
    }
    if (input.academic_status !== undefined) {
      sets.push('academic_status = ?');
      params.push(input.academic_status);
    }
    if (input.gpa !== undefined) {
      sets.push('gpa = ?');
      params.push(input.gpa);
    }
    if (input.credits_completed !== undefined) {
      sets.push('credits_completed = ?');
      params.push(input.credits_completed);
    }

    if (sets.length > 0) {
      sets.push('updated_at = CURRENT_TIMESTAMP');
      this.db
        .prepare(`UPDATE students SET ${sets.join(', ')} WHERE student_id = ?`)
        .run(...params, studentId);
    }

    return this.findById(studentId);
  }

  addEnrollment(studentId: string, input: CreateEnrollmentInput): AddEnrollmentResult {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const student = this.db
        .prepare('SELECT student_id FROM students WHERE student_id = ?')
        .get(studentId) as { student_id: string } | undefined;

      if (!student) {
        this.db.exec('ROLLBACK');
        return { kind: 'not-found' };
      }

      const existingCourse = this.db
        .prepare('SELECT id FROM enrollments WHERE student_id = ? AND course_code = ?')
        .get(studentId, input.course_code) as { id: number } | undefined;

      if (existingCourse) {
        this.db.exec('ROLLBACK');
        return { kind: 'duplicate-course' };
      }

      this.db
        .prepare(
          'INSERT INTO enrollments (student_id, course_code, course_name, credits, grade) VALUES (?, ?, ?, ?, ?)',
        )
        .run(studentId, input.course_code, input.course_name, input.credits, input.grade);

      const updated = this.findById(studentId);
      if (!updated) {
        throw new Error('Student disappeared during enrollment');
      }

      this.db.exec('COMMIT');
      return { kind: 'created', student: updated };
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  delete(studentId: string): boolean {
    const result = this.db.prepare('DELETE FROM students WHERE student_id = ?').run(studentId);
    return result.changes > 0;
  }
}
