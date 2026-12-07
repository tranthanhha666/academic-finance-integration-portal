import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import type { FastifyInstance } from 'fastify';
import { buildFinanceApp } from '../src/app.js';

describe('Finance API - HTTP Routes', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    app = await buildFinanceApp(':memory:');
  });

  afterEach(async () => {
    await app.close();
  });

  it('GET /api/health và GET /api/tuition/:id trả dữ liệu và mã lỗi chuẩn', async () => {
    const health = await app.inject({
      method: 'GET',
      url: '/api/health',
      headers: { 'x-correlation-id': 'fin-corr-1' },
    });
    assert.equal(health.statusCode, 200);
    assert.equal(health.headers['x-correlation-id'], 'fin-corr-1');

    const ok = await app.inject({ method: 'GET', url: '/api/tuition/SV002' });
    assert.equal(ok.statusCode, 200);
    assert.equal(ok.json().remaining, 7_000_000);

    const bad = await app.inject({ method: 'GET', url: '/api/tuition/SV01' });
    assert.equal(bad.statusCode, 400);
    assert.equal(bad.json().error, 'INVALID_STUDENT_ID');

    const notFound = await app.inject({ method: 'GET', url: '/api/tuition/SV999' });
    assert.equal(notFound.statusCode, 404);
    assert.equal(notFound.json().error, 'TUITION_NOT_FOUND');
  });

  it('POST /api/tuition/:id/payments hỗ trợ Idempotency-Key chống ghi trùng và chặn xung đột 409', async () => {
    const payload = { amount: 2_000_000, method: 'Chuyển khoản VietQR', note: 'Đợt 2' };
    const first = await app.inject({
      method: 'POST',
      url: '/api/tuition/SV002/payments',
      headers: { 'idempotency-key': 'idem-sv002-001' },
      payload,
    });
    assert.equal(first.statusCode, 201);
    assert.equal(first.json().paid, 7_000_000);
    assert.equal(first.json().remaining, 5_000_000);

    const replay = await app.inject({
      method: 'POST',
      url: '/api/tuition/SV002/payments',
      headers: { 'idempotency-key': 'idem-sv002-001' },
      payload,
    });
    assert.equal(replay.statusCode, 201);
    assert.equal(replay.headers['x-idempotency-replayed'], 'true');
    assert.equal(replay.json().paid, 7_000_000);
    assert.equal(replay.json().transactions.length, first.json().transactions.length);

    const conflict = await app.inject({
      method: 'POST',
      url: '/api/tuition/SV002/payments',
      headers: { 'idempotency-key': 'idem-sv002-001' },
      payload: { ...payload, amount: 1_000_000 },
    });
    assert.equal(conflict.statusCode, 409);
    assert.equal(conflict.json().error, 'IDEMPOTENCY_KEY_CONFLICT');
  });

  it('PATCH và DELETE /api/tuition/:id cập nhật và xóa tài khoản học phí an toàn', async () => {
    const invalidPatch = await app.inject({
      method: 'PATCH',
      url: '/api/tuition/SV002',
      payload: { total: 4_000_000 },
    });
    assert.equal(invalidPatch.statusCode, 400);
    assert.equal(invalidPatch.json().error, 'INVALID_TOTAL_AMOUNT');

    const validPatch = await app.inject({
      method: 'PATCH',
      url: '/api/tuition/SV002',
      payload: { total: 15_000_000 },
    });
    assert.equal(validPatch.statusCode, 200);
    assert.equal(validPatch.json().remaining, 10_000_000);

    const del = await app.inject({ method: 'DELETE', url: '/api/tuition/SV003' });
    assert.equal(del.statusCode, 200);
    assert.deepEqual(del.json(), { deleted: true, student_id: 'SV003' });

    const afterDel = await app.inject({ method: 'GET', url: '/api/tuition/SV003' });
    assert.equal(afterDel.statusCode, 404);
  });

  it('POST /api/events/student-created tự khởi tạo tài khoản học phí và xử lý lặp idempotent', async () => {
    const first = await app.inject({
      method: 'POST',
      url: '/api/events/student-created',
      payload: { event: 'student.created', student_id: 'SV007', semester: 'HK1-2026-2027', total: 11_500_000 },
    });
    assert.equal(first.statusCode, 201);
    assert.equal(first.json().created, true);
    assert.equal(first.json().tuition.remaining, 11_500_000);

    const second = await app.inject({
      method: 'POST',
      url: '/api/events/student-created',
      payload: { event: 'student.created', student_id: 'SV007' },
    });
    assert.equal(second.statusCode, 200);
    assert.equal(second.json().created, false);
  });

  it('yêu cầu X-Service-Key khi bật SERVICE_API_KEY', async () => {
    const securedApp = await buildFinanceApp({ dbPath: ':memory:', serviceApiKey: 'fin-secret' });
    try {
      const health = await securedApp.inject({ method: 'GET', url: '/api/health' });
      assert.equal(health.statusCode, 200);

      const denied = await securedApp.inject({ method: 'GET', url: '/api/tuition/SV001' });
      assert.equal(denied.statusCode, 401);

      const allowed = await securedApp.inject({
        method: 'GET',
        url: '/api/tuition/SV001',
        headers: { 'x-service-key': 'fin-secret' },
      });
      assert.equal(allowed.statusCode, 200);
    } finally {
      await securedApp.close();
    }
  });
});
