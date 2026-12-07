import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import type { FastifyInstance } from 'fastify';
import { buildAcademicApp } from '../src/app.js';

describe('Academic API - HTTP Routes', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    app = await buildAcademicApp(':memory:');
  });

  afterEach(async () => {
    await app.close();
  });

  it('GET /api/health trả về 200 và truyền x-correlation-id', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/health',
      headers: { 'x-correlation-id': 'test-corr-123' },
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.headers['x-correlation-id'], 'test-corr-123');
    const body = res.json();
    assert.equal(body.status, 'ok');
    assert.equal(body.service, 'academic-api');
  });

  it('GET /api/students/summary trả về thống kê đúng trên dữ liệu mẫu', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/students/summary' });
    assert.equal(res.statusCode, 200);
    const body = res.json();
    assert.equal(body.total_students, 3);
    assert.equal(body.active_count, 2);
    assert.equal(body.reserved_count, 1);
    assert.equal(body.graduated_count, 0);
  });

  it('GET /api/students/SV001 trả về 200 kèm enrollments', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/students/SV001' });
    assert.equal(res.statusCode, 200);
    const body = res.json();
    assert.equal(body.student_id, 'SV001');
    assert.ok(Array.isArray(body.enrollments) && body.enrollments.length >= 3);
  });

  it('GET /api/students/ABC trả về 400 INVALID_STUDENT_ID và SV999 trả về 404', async () => {
    const badRes = await app.inject({ method: 'GET', url: '/api/students/ABC' });
    assert.equal(badRes.statusCode, 400);
    assert.equal(badRes.json().error, 'INVALID_STUDENT_ID');

    const notFoundRes = await app.inject({ method: 'GET', url: '/api/students/SV999' });
    assert.equal(notFoundRes.statusCode, 404);
    assert.equal(notFoundRes.json().error, 'STUDENT_NOT_FOUND');
  });

  it('POST /api/students trả 400 khi JSON rỗng và 201 khi hợp lệ', async () => {
    const emptyRes = await app.inject({
      method: 'POST',
      url: '/api/students',
      headers: { 'content-type': 'application/json' },
      payload: '',
    });
    assert.equal(emptyRes.statusCode, 400);
    assert.equal(emptyRes.json().error, 'INVALID_JSON_BODY');

    const createRes = await app.inject({
      method: 'POST',
      url: '/api/students',
      payload: {
        student_id: 'SV005',
        full_name: 'Phạm Minh Đức',
        dob: '2004-03-15',
        class_name: 'CNTT-K18A',
        major: 'Công nghệ thông tin',
        email: 'duc.pm@edu.vn',
      },
    });
    assert.equal(createRes.statusCode, 201);
    assert.equal(createRes.json().student_id, 'SV005');
  });

  it('POST /api/students/:id/enrollments đăng ký học phần và chặn trùng mã học phần 409', async () => {
    const okRes = await app.inject({
      method: 'POST',
      url: '/api/students/SV001/enrollments',
      payload: {
        course_code: 'INT3500',
        course_name: 'Kiến trúc Microservices',
        credits: 3,
        grade: 9.0,
      },
    });
    assert.equal(okRes.statusCode, 201);
    assert.ok(okRes.json().enrollments.some((e: { course_code: string }) => e.course_code === 'INT3500'));

    const dupRes = await app.inject({
      method: 'POST',
      url: '/api/students/SV001/enrollments',
      payload: {
        course_code: 'INT3500',
        course_name: 'Kiến trúc Microservices',
        credits: 3,
      },
    });
    assert.equal(dupRes.statusCode, 409);
    assert.equal(dupRes.json().error, 'ENROLLMENT_ALREADY_EXISTS');
  });

  it('DELETE /api/students/:id xóa hồ sơ sinh viên và trả 404 sau khi đã xóa', async () => {
    const delRes = await app.inject({ method: 'DELETE', url: '/api/students/SV003' });
    assert.equal(delRes.statusCode, 200);
    assert.deepEqual(delRes.json(), { deleted: true, student_id: 'SV003' });

    const getRes = await app.inject({ method: 'GET', url: '/api/students/SV003' });
    assert.equal(getRes.statusCode, 404);
  });

  it('kiểm tra X-Service-Key khi bật SERVICE_API_KEY và phát sự kiện student.created', async () => {
    const events: Array<{ student_id: string; correlationId?: string }> = [];
    const securedApp = await buildAcademicApp({
      dbPath: ':memory:',
      serviceApiKey: 'secret-key-123',
      eventPublisher: {
        async publishStudentCreated(payload, correlationId) {
          events.push({ student_id: payload.student_id, correlationId });
        },
      },
    });

    try {
      const healthRes = await securedApp.inject({ method: 'GET', url: '/api/health' });
      assert.equal(healthRes.statusCode, 200);

      const unauthRes = await securedApp.inject({ method: 'GET', url: '/api/students/SV001' });
      assert.equal(unauthRes.statusCode, 401);
      assert.equal(unauthRes.json().error, 'UNAUTHORIZED');

      const createRes = await securedApp.inject({
        method: 'POST',
        url: '/api/students',
        headers: {
          'x-service-key': 'secret-key-123',
          'x-correlation-id': 'corr-sync-01',
        },
        payload: {
          student_id: 'SV006',
          full_name: 'Ngô Minh Tâm',
          dob: '2004-07-22',
          class_name: 'CNTT-K18C',
          major: 'Công nghệ thông tin',
          email: 'tam.nm@edu.vn',
        },
      });
      assert.equal(createRes.statusCode, 201);
      assert.deepEqual(events, [{ student_id: 'SV006', correlationId: 'corr-sync-01' }]);
    } finally {
      await securedApp.close();
    }
  });
});
