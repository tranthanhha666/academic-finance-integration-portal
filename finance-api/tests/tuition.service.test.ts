import assert from 'node:assert/strict';
import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { createFinanceDatabase } from '../src/db/database.js';
import { TuitionRepository } from '../src/repositories/tuition.repository.js';
import { DomainError, TuitionService } from '../src/services/tuition.service.js';

describe('Finance API - TuitionService', () => {
  let db: DatabaseSync;
  let service: TuitionService;
  const payment = { amount: 7_000_000, method: 'Chuyển khoản ngân hàng' };

  beforeEach(() => {
    db = createFinanceDatabase(':memory:');
    service = new TuitionService(new TuitionRepository(db));
  });

  afterEach(() => {
    db.close();
  });

  for (const [id, status, paid, remaining] of [
    ['SV001', 'PAID', 12_000_000, 0],
    ['SV002', 'PARTIAL', 5_000_000, 7_000_000],
    ['SV003', 'UNPAID', 0, 10_000_000],
  ] as const) {
    it(`tính đúng học phí và trạng thái ${status} của ${id}`, () => {
      const record = service.getTuitionByStudentId(id);
      assert.equal(record.status, status);
      assert.equal(record.paid, paid);
      assert.equal(record.remaining, remaining);
    });
  }

  it('ghi giao dịch và tất toán SV002 khi đóng đủ số tiền còn nợ', () => {
    const before = service.getTuitionByStudentId('SV002');
    const after = service.recordPayment('SV002', payment);
    assert.equal(after.paid, 12_000_000);
    assert.equal(after.remaining, 0);
    assert.equal(after.status, 'PAID');
    assert.equal(after.transactions.length, before.transactions.length + 1);
    const transaction = after.transactions.find((entry) =>
      before.transactions.every((existing) => existing.id !== entry.id),
    );
    assert.ok(transaction);
    assert.equal(transaction.amount, payment.amount);
    assert.equal(transaction.method, payment.method);
    assert.equal(transaction.note, '');
    assert.deepEqual(service.getTuitionByStudentId('SV002'), after);
  });

  it('từ chối đóng vượt và giữ nguyên số dư cùng lịch sử', () => {
    const before = service.getTuitionByStudentId('SV002');
    assert.throws(
      () => service.recordPayment('SV002', { ...payment, amount: 7_000_001 }),
      (error: unknown) => error instanceof DomainError
        && error.statusCode === 400 && error.errorCode === 'OVERPAYMENT_NOT_ALLOWED',
    );
    assert.deepEqual(service.getTuitionByStudentId('SV002'), before);
  });

  it('trả lỗi 400 cho mã sinh viên sai định dạng', () => {
    assert.throws(
      () => service.recordPayment('SV01', payment),
      (error: unknown) => error instanceof DomainError
        && error.statusCode === 400 && error.errorCode === 'INVALID_STUDENT_ID',
    );
  });

  it('trả lỗi 400 cho body không hợp lệ và giữ nguyên dữ liệu', () => {
    const before = service.getTuitionByStudentId('SV002');
    for (const body of [
      { ...payment, amount: 0 },
      { ...payment, amount: 1.5 },
      { ...payment, amount: '7000000' },
      { ...payment, method: ' ' },
      { ...payment, note: null },
    ]) {
      assert.throws(
        () => service.recordPayment('SV002', body),
        (error: unknown) => error instanceof DomainError
          && error.statusCode === 400 && error.errorCode === 'INVALID_PAYMENT_BODY',
      );
    }
    assert.deepEqual(service.getTuitionByStudentId('SV002'), before);
  });

  it('trả lỗi 404 cho tài khoản học phí không tồn tại', () => {
    assert.throws(
      () => service.recordPayment('SV999', payment),
      (error: unknown) => error instanceof DomainError
        && error.statusCode === 404 && error.errorCode === 'TUITION_NOT_FOUND',
    );
  });
});
