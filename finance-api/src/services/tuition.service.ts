import { z } from 'zod';
import { TuitionRepository, type TuitionRecord, type TuitionSummary } from '../repositories/tuition.repository.js';

export const studentIdSchema = z
  .string()
  .regex(/^SV\d{3}$/, 'Mã sinh viên phải đúng định dạng SVxxx (ví dụ: SV001).');

const paymentSchema = z.object({
  amount: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  method: z.string().trim().min(1),
  note: z.string().default(''),
});

const accountSchema = z.object({
  student_id: studentIdSchema,
  semester: z.string().trim().min(1),
  total: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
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

export class TuitionService {
  constructor(private readonly repo: TuitionRepository) {}

  getSummary(): TuitionSummary {
    return this.repo.getSummary();
  }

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

  private tuitionNotFound(studentId: string): DomainError {
    return new DomainError(
      404,
      'TUITION_NOT_FOUND',
      `Không tìm thấy thông tin học phí cho mã ${studentId}.`,
    );
  }

  getTuitionByStudentId(rawId: string): TuitionRecord {
    const studentId = this.parseStudentId(rawId);
    const tuition = this.repo.findByStudentId(studentId);
    if (!tuition) {
      throw this.tuitionNotFound(studentId);
    }

    return tuition;
  }

  createAccount(body: unknown): TuitionRecord {
    const account = accountSchema.safeParse(body);
    if (!account.success) {
      throw new DomainError(
        400,
        'INVALID_TUITION_ACCOUNT_BODY',
        'Cần mã sinh viên hợp lệ, học kỳ có nội dung và tổng học phí là số nguyên không âm.',
      );
    }
    const tuition = this.repo.createAccount(account.data);
    if (!tuition) {
      throw new DomainError(
        409,
        'TUITION_ACCOUNT_ALREADY_EXISTS',
        `Mã ${account.data.student_id} đã có tài khoản học phí.`,
      );
    }
    return tuition;
  }

  recordPayment(rawId: string, body: unknown): TuitionRecord {
    const studentId = this.parseStudentId(rawId);
    const payment = paymentSchema.safeParse(body);
    if (!payment.success) {
      throw new DomainError(
        400,
        'INVALID_PAYMENT_BODY',
        'Số tiền phải là số nguyên dương, phương thức phải có nội dung và ghi chú phải là chuỗi nếu được gửi.',
      );
    }

    const result = this.repo.recordPayment(studentId, payment.data);
    switch (result.kind) {
      case 'not-found':
        throw this.tuitionNotFound(studentId);
      case 'overpayment':
        throw new DomainError(400, 'OVERPAYMENT_NOT_ALLOWED', 'Số tiền đóng vượt số tiền còn nợ.');
      case 'created':
        return result.tuition;
    }
  }
}
