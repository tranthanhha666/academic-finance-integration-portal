import { z } from 'zod';
import {
  StudentRepository,
  type AcademicSummary,
  type StudentDetailRecord,
  type StudentRecord,
} from '../repositories/student.repository.js';

import type { StudentEventPublisher } from './event-publisher.js';

export const studentIdSchema = z
  .string()
  .regex(/^SV\d{3}$/, 'Mã sinh viên phải đúng định dạng SVxxx (ví dụ: SV001).');

export const createStudentSchema = z.object({
  student_id: studentIdSchema,
  full_name: z.string().trim().min(2, 'Họ tên phải có ít nhất 2 ký tự.'),
  dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày sinh phải có định dạng YYYY-MM-DD.'),
  class_name: z.string().trim().min(2, 'Lớp học không được để trống.'),
  major: z.string().trim().min(2, 'Ngành học không được để trống.'),
  email: z.string().email('Email không đúng định dạng.'),
  academic_status: z.enum(['Đang học', 'Bảo lưu', 'Đã tốt nghiệp']).default('Đang học'),
  gpa: z.number().min(0).max(4).default(0),
  credits_completed: z.number().int().min(0).default(0),
});

export const updateStudentSchema = z
  .object({
    class_name: z.string().trim().min(2).optional(),
    academic_status: z.enum(['Đang học', 'Bảo lưu', 'Đã tốt nghiệp']).optional(),
    gpa: z.number().min(0).max(4).optional(),
    credits_completed: z.number().int().min(0).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Cần cung cấp ít nhất một trường để cập nhật.',
  });

export const createEnrollmentSchema = z.object({
  course_code: z.string().trim().regex(/^[A-Z]{2,5}\d{3,4}$/, 'Mã học phần không hợp lệ (vd: INT3401).'),
  course_name: z.string().trim().min(2, 'Tên học phần phải có ít nhất 2 ký tự.'),
  credits: z.number().int().min(1).max(10),
  grade: z.number().min(0).max(10).nullable().optional().default(null),
});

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
  constructor(
    private readonly repo: StudentRepository,
    private readonly eventPublisher?: StudentEventPublisher,
  ) {}

  private parseStudentId(rawId: string): string {
    const parsed = studentIdSchema.safeParse(rawId);
    if (!parsed.success) {
      throw new DomainError(
        400,
        'INVALID_STUDENT_ID',
        parsed.error.issues[0]?.message ?? 'Mã sinh viên không hợp lệ.',
      );
    }
    return parsed.data;
  }

  listStudents(query: {
    q?: string;
    status?: string;
    page?: number;
    limit?: number;
  } = {}): { items: StudentRecord[]; total: number; page: number; limit: number } {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(query.limit) || 10));
    const { items, total } = this.repo.findAll({
      q: query.q?.trim() || undefined,
      status: query.status?.trim() || undefined,
      page,
      limit,
    });
    return { items, total, page, limit };
  }

  getSummary(): AcademicSummary {
    return this.repo.getSummary();
  }

  getStudentById(rawId: string): StudentDetailRecord {
    const studentId = this.parseStudentId(rawId);
    const student = this.repo.findById(studentId);
    if (!student) {
      throw new DomainError(
        404,
        'STUDENT_NOT_FOUND',
        `Không tìm thấy thông tin sinh viên ${studentId}.`,
      );
    }

    return student;
  }

  createStudent(payload: unknown): StudentDetailRecord {
    const parsed = createStudentSchema.safeParse(payload);
    if (!parsed.success) {
      throw new DomainError(
        400,
        'INVALID_STUDENT_PAYLOAD',
        parsed.error.issues[0]?.message ?? 'Dữ liệu tạo sinh viên không hợp lệ.',
      );
    }

    const existing = this.repo.findById(parsed.data.student_id);
    if (existing) {
      throw new DomainError(
        409,
        'STUDENT_ALREADY_EXISTS',
        `Sinh viên ${parsed.data.student_id} đã tồn tại.`,
      );
    }

    return this.repo.create(parsed.data);
  }

  async createStudentAndPublish(payload: unknown, correlationId?: string): Promise<StudentDetailRecord> {
    const created = this.createStudent(payload);
    if (this.eventPublisher) {
      await this.eventPublisher.publishStudentCreated(
        { student_id: created.student_id, full_name: created.full_name },
        correlationId,
      );
    }
    return created;
  }

  updateStudent(rawId: string, payload: unknown): StudentDetailRecord {
    const studentId = this.parseStudentId(rawId);
    const bodyParsed = updateStudentSchema.safeParse(payload);
    if (!bodyParsed.success) {
      throw new DomainError(
        400,
        'INVALID_UPDATE_PAYLOAD',
        bodyParsed.error.issues[0]?.message ?? 'Dữ liệu cập nhật không hợp lệ.',
      );
    }

    const existing = this.repo.findById(studentId);
    if (!existing) {
      throw new DomainError(
        404,
        'STUDENT_NOT_FOUND',
        `Không tìm thấy thông tin sinh viên ${studentId}.`,
      );
    }

    return this.repo.update(studentId, bodyParsed.data)!;
  }

  addEnrollment(rawId: string, payload: unknown): StudentDetailRecord {
    const studentId = this.parseStudentId(rawId);
    const parsed = createEnrollmentSchema.safeParse(payload);
    if (!parsed.success) {
      throw new DomainError(
        400,
        'INVALID_ENROLLMENT_BODY',
        parsed.error.issues[0]?.message ?? 'Dữ liệu đăng ký học phần không hợp lệ.',
      );
    }

    const result = this.repo.addEnrollment(studentId, parsed.data);
    switch (result.kind) {
      case 'not-found':
        throw new DomainError(
          404,
          'STUDENT_NOT_FOUND',
          `Không tìm thấy thông tin sinh viên ${studentId}.`,
        );
      case 'duplicate-course':
        throw new DomainError(
          409,
          'ENROLLMENT_ALREADY_EXISTS',
          `Sinh viên ${studentId} đã đăng ký học phần ${parsed.data.course_code}.`,
        );
      case 'created':
        return result.student;
    }
  }

  deleteStudent(rawId: string): { deleted: true; student_id: string } {
    const studentId = this.parseStudentId(rawId);
    const deleted = this.repo.delete(studentId);
    if (!deleted) {
      throw new DomainError(
        404,
        'STUDENT_NOT_FOUND',
        `Không tìm thấy thông tin sinh viên ${studentId}.`,
      );
    }
    return { deleted: true, student_id: studentId };
  }
}
