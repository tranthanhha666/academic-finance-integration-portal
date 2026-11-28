import { z } from 'zod';
import { StudentRepository, type StudentRecord } from '../repositories/student.repository.js';

export const studentIdSchema = z
  .string()
  .regex(/^SV\d{3}$/, 'Mã sinh viên phải đúng định dạng SVxxx (ví dụ: SV001).');

export class DomainError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly errorCode: string,
    message: string,
  ) {
    super(message);
  }
}

export class StudentService {
  constructor(private readonly repo: StudentRepository) {}

  listStudents(): { items: StudentRecord[]; total: number } {
    const items = this.repo.findAll();
    return { items, total: items.length };
  }

  getStudentById(rawId: string): StudentRecord {
    const parsed = studentIdSchema.safeParse(rawId);
    if (!parsed.success) {
      throw new DomainError(
        400,
        'INVALID_STUDENT_ID',
        parsed.error.issues[0]?.message ?? 'Mã sinh viên không hợp lệ.',
      );
    }

    const student = this.repo.findById(parsed.data);
    if (!student) {
      throw new DomainError(
        404,
        'STUDENT_NOT_FOUND',
        `Không tìm thấy thông tin sinh viên ${parsed.data}.`,
      );
    }

    return student;
  }
}
