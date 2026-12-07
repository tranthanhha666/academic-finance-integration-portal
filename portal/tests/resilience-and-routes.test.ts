import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { CircuitBreaker } from '../src/resilience/circuit-breaker.js';
import { retryWithBackoff } from '../src/resilience/retry.js';
import { ResilientServiceClient } from '../src/clients/service-client.js';
import { PortalAggregatorService } from '../src/services/aggregator.service.js';
import { buildPortalApp } from '../src/app.js';

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe('CircuitBreaker & Retry', () => {
  it('chuyển trạng thái CLOSED -> OPEN -> HALF_OPEN -> CLOSED theo ngưỡng lỗi và thời gian chờ', async () => {
    const breaker = new CircuitBreaker('finance-api', 3, 25);
    assert.equal(breaker.canExecute(), true);

    breaker.recordFailure();
    breaker.recordFailure();
    assert.equal(breaker.snapshot().state, 'CLOSED');

    breaker.recordFailure();
    assert.equal(breaker.snapshot().state, 'OPEN');
    assert.equal(breaker.canExecute(), false);

    await new Promise((resolve) => setTimeout(resolve, 35));
    assert.equal(breaker.canExecute(), true);
    assert.equal(breaker.snapshot().state, 'HALF_OPEN');

    breaker.recordSuccess();
    assert.equal(breaker.snapshot().state, 'CLOSED');
    assert.equal(breaker.snapshot().failure_count, 0);
  });

  it('retryWithBackoff thử lại khi lỗi tạm thời rồi thành công', async () => {
    let attempts = 0;
    const result = await retryWithBackoff(
      async () => {
        attempts += 1;
        if (attempts < 2) {
          throw new Error('temporary failure');
        }
        return 'ok';
      },
      () => true,
      2,
      5,
    );
    assert.equal(result, 'ok');
    assert.equal(attempts, 2);
  });
});

describe('ResilientServiceClient.getJson & PortalAggregatorService', () => {
  it('retry GET khi gặp HTTP 500 rồi thành công và truyền X-Service-Key', async () => {
    let calls = 0;
    globalThis.fetch = async (_input, init) => {
      calls += 1;
      assert.equal(new Headers(init?.headers).get('X-Service-Key'), 'key-abc');
      assert.equal(new Headers(init?.headers).get('X-Correlation-ID'), 'corr-get-1');
      if (calls === 1) {
        return new Response(JSON.stringify({ error: 'ERR' }), { status: 500 });
      }
      return new Response(JSON.stringify({ student_id: 'SV001' }), { status: 200 });
    };

    const client = new ResilientServiceClient(
      'academic-api',
      'http://localhost:5001',
      new CircuitBreaker('academic-api', 3, 15000),
      2500,
      'key-abc',
    );
    const res = await client.getJson<{ student_id: string }>('/api/students/SV001', 'corr-get-1');
    assert.equal(calls, 2);
    assert.equal(res.ok, true);
    assert.equal(res.status_code, 200);
    assert.equal(res.data?.student_id, 'SV001');
  });

  it('trả 504 GATEWAY_TIMEOUT khi quá thời gian và 503 CIRCUIT_OPEN khi mạch mở', async () => {
    globalThis.fetch = async () => {
      const err = new Error('Timed out');
      err.name = 'TimeoutError';
      throw err;
    };

    const breaker = new CircuitBreaker('finance-api', 1, 15000);
    const client = new ResilientServiceClient('finance-api', 'http://localhost:5002', breaker, 50);

    const first = await client.getJson('/api/tuition/SV001', 'corr-to-1');
    assert.equal(first.ok, false);
    assert.equal(first.status_code, 504);
    assert.equal(first.error?.error, 'GATEWAY_TIMEOUT');
    assert.equal(first.circuit_state, 'OPEN');

    const second = await client.getJson('/api/tuition/SV001', 'corr-to-2');
    assert.equal(second.ok, false);
    assert.equal(second.status_code, 503);
    assert.equal(second.latency_ms, 0);
    assert.equal(second.error?.error, 'CIRCUIT_OPEN');
  });

  it('PortalAggregatorService trả Partial Response khi Finance lỗi nhưng Academic vẫn 200', async () => {
    globalThis.fetch = async (input) => {
      const url = String(input);
      if (url.includes(':5001')) {
        return new Response(JSON.stringify({ student_id: 'SV001', full_name: 'Nguyễn Văn An' }), {
          status: 200,
        });
      }
      throw new TypeError('fetch failed');
    };

    const aggregator = new PortalAggregatorService('http://localhost:5001', 'http://localhost:5002');
    const result = await aggregator.lookupStudent('SV001', 'corr-partial-1');
    assert.equal(result.academic.ok, true);
    assert.equal(result.academic.status_code, 200);
    assert.equal(result.finance.ok, false);
    assert.equal(result.finance.status_code, 503);
    assert.equal(result.finance.error?.error, 'SERVICE_UNAVAILABLE');
  });
});

describe('Portal BFF - HTTP Routes & Swagger', () => {
  it('phục vụ /api/health, /docs/json, tổng hợp /api/portal/students/:id, /summary và Idempotency-Key', async () => {
    globalThis.fetch = async (input, init) => {
      const url = String(input);
      if (url.endsWith('/api/health')) {
        return new Response(JSON.stringify({ status: 'ok' }), { status: 200 });
      }
      if (url.endsWith('/api/students/summary')) {
        return new Response(JSON.stringify({ total_students: 3, average_gpa: 3.34 }), { status: 200 });
      }
      if (url.endsWith('/api/tuition/summary')) {
        return new Response(JSON.stringify({ total_students: 4, total_remaining: 17000000 }), { status: 200 });
      }
      if (url.endsWith('/api/students/SV001')) {
        return new Response(JSON.stringify({ student_id: 'SV001', enrollments: [] }), { status: 200 });
      }
      if (url.endsWith('/api/tuition/SV001')) {
        return new Response(JSON.stringify({ student_id: 'SV001', status: 'PAID' }), { status: 200 });
      }
      if (url.endsWith('/api/tuition/SV002/payments')) {
        assert.equal(new Headers(init?.headers).get('Idempotency-Key'), 'portal-idem-99');
        return new Response(JSON.stringify({ student_id: 'SV002', status: 'PAID', remaining: 0 }), {
          status: 201,
          headers: { 'x-idempotency-replayed': 'true' },
        });
      }
      return new Response('{}', { status: 404 });
    };

    const app = await buildPortalApp({
      academicUrl: 'http://localhost:5001',
      financeUrl: 'http://localhost:5002',
      serveStatic: false,
    });

    try {
      const health = await app.inject({ method: 'GET', url: '/api/health' });
      assert.equal(health.statusCode, 200);
      assert.equal(health.json().service, 'portal-bff');

      const docs = await app.inject({ method: 'GET', url: '/docs/json' });
      assert.equal(docs.statusCode, 200);
      assert.equal(docs.json().info.title, 'Portal BFF API');

      const badId = await app.inject({ method: 'GET', url: '/api/portal/students/ABC' });
      assert.equal(badId.statusCode, 400);
      assert.equal(badId.json().error, 'INVALID_STUDENT_ID');

      const lookup = await app.inject({
        method: 'GET',
        url: '/api/portal/students/SV001',
        headers: { 'x-correlation-id': 'portal-corr-1' },
      });
      assert.equal(lookup.statusCode, 200);
      assert.equal(lookup.json().correlation_id, 'portal-corr-1');
      assert.equal(lookup.json().academic.ok, true);
      assert.equal(lookup.json().finance.ok, true);

      const summary = await app.inject({ method: 'GET', url: '/api/portal/summary' });
      assert.equal(summary.statusCode, 200);
      assert.equal(summary.json().academic.data.total_students, 3);
      assert.equal(summary.json().finance.data.total_remaining, 17000000);

      const pay = await app.inject({
        method: 'POST',
        url: '/api/portal/tuition/SV002/payments',
        headers: { 'idempotency-key': 'portal-idem-99' },
        payload: { amount: 7000000, method: 'Chuyển khoản VietQR', note: 'Tất toán' },
      });
      assert.equal(pay.statusCode, 201);
      assert.equal(pay.headers['x-idempotency-replayed'], 'true');
      assert.equal(pay.json().status, 'PAID');
    } finally {
      await app.close();
    }
  });
});
