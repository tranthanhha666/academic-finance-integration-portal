import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import type { DatabaseSync } from 'node:sqlite';
import { createAcademicDatabase } from '../src/db/database.js';
import { StudentRepository } from '../src/repositories/student.repository.js';
import { DomainError, StudentService } from '../src/services/student.service.js';

describe('Academic API - StudentService', () => {
  let db: DatabaseSync;
  let service: StudentService;

  beforeEach(() => {
    db = createAcademicDatabase(':memory:');
    const repo = new StudentRepository(db);
    service = new StudentService(repo);
  });

  afterEach(() => {
    db.close();
  });

  it('trả về đầy đủ thông tin và enrollments cho SV001', () => {
    const student = service.getStudentById('SV001');
    assert.equal(student.student_id, 'SV001');
    assert.equal(student.full_name, 'Nguyễn Văn An');
    assert.ok(student.enrollments.length >= 1);
  });

  it('ném lỗi 404 STUDENT_NOT_FOUND khi mã hợp lệ nhưng không tồn tại', () => {
    assert.throws(
      () => service.getStudentById('SV999'),
      (err: unknown) => err instanceof DomainError && err.statusCode === 404 && err.errorCode === 'STUDENT_NOT_FOUND',
    );
  });

  it('ném lỗi 400 INVALID_STUDENT_ID khi mã sai định dạng', () => {
    assert.throws(
      () => service.getStudentById('ABC'),
      (err: unknown) => err instanceof DomainError && err.statusCode === 400 && err.errorCode === 'INVALID_STUDENT_ID',
    );
  });

  it('hỗ trợ tìm kiếm theo tên và lọc theo trạng thái', () => {
    const res = service.listStudents({ q: 'Bình', status: 'Đang học', page: 1, limit: 10 });
    assert.equal(res.total, 1);
    assert.equal(res.items[0]?.student_id, 'SV002');
  });

  it('tạo mới sinh viên SV005 và chặn trùng mã 409', () => {
    const created = service.createStudent({
      student_id: 'SV005',
      full_name: 'Phạm Minh Đức',
      dob: '2004-03-15',
      class_name: 'CNTT-K18A',
      major: 'Công nghệ thông tin',
      email: 'duc.pm@edu.vn',
      academic_status: 'Đang học',
      gpa: 3.6,
      credits_completed: 80,
    });
    assert.equal(created.student_id, 'SV005');

    assert.throws(
      () =>
        service.createStudent({
          student_id: 'SV001',
          full_name: 'Trùng Mã',
          dob: '2004-01-01',
          class_name: 'CNTT-K18A',
          major: 'CNTT',
          email: 'dup@edu.vn',
        }),
      (err: unknown) => err instanceof DomainError && err.statusCode === 409 && err.errorCode === 'STUDENT_ALREADY_EXISTS',
    );
  });

  it('cập nhật trạng thái học tập cho SV003', () => {
    const updated = service.updateStudent('SV003', { academic_status: 'Đang học', gpa: 3.0 });
    assert.equal(updated.academic_status, 'Đang học');
    assert.equal(updated.gpa, 3.0);
  });
});
