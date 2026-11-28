import { z } from 'zod';
import { TuitionRepository, type TuitionRecord } from '../repositories/tuition.repository.js';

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

export class TuitionService {
  constructor(private readonly repo: TuitionRepository) {}

  getTuitionByStudentId(rawId: string): TuitionRecord {
    const parsed = studentIdSchema.safeParse(rawId);
    if (!parsed.success) {
      throw new DomainError(
        400,
        'INVALID_STUDENT_ID',
        parsed.error.issues[0]?.message ?? 'Mã sinh viên không hợp lệ.',
      );
    }

    const tuition = this.repo.findByStudentId(parsed.data);
    if (!tuition) {
      throw new DomainError(
        404,
        'TUITION_NOT_FOUND',
        `Không tìm thấy thông tin học phí cho mã ${parsed.data}.`,
      );
    }

    return tuition;
  }
}
