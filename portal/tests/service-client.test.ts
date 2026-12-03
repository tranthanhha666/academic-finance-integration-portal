import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { CircuitBreaker } from '../src/resilience/circuit-breaker.js';
import { ResilientServiceClient } from '../src/clients/service-client.js';

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe('ResilientServiceClient.postJson', () => {
  it('sends the payment once with JSON and the correlation ID', async () => {
    const payment = { amount: 7000000, method: 'Chuyển khoản VietQR', note: '' };
    const tuition = { student_id: 'SV002', remaining: 0, status: 'PAID' };
    let requestCount = 0;

    globalThis.fetch = async (_input, init) => {
      requestCount += 1;
      assert.equal(init?.method, 'POST');
      assert.equal(new Headers(init?.headers).get('Content-Type'), 'application/json');
      assert.equal(new Headers(init?.headers).get('X-Correlation-ID'), 'corr-123');
      assert.equal(init?.body, JSON.stringify(payment));
      return new Response(JSON.stringify(tuition), { status: 201 });
    };

    const client = new ResilientServiceClient(
      'finance-api',
      'http://localhost:5002',
      new CircuitBreaker('finance-api'),
    );
    const result = await client.postJson<typeof tuition>(
      '/api/tuition/SV002/payments',
      payment,
      'corr-123',
    );

    assert.equal(requestCount, 1);
    assert.equal(result.ok, true);
    assert.equal(result.status_code, 201);
    assert.deepEqual(result.data, tuition);
  });

  it('does not retry a failed payment request', async () => {
    let requestCount = 0;
    globalThis.fetch = async () => {
      requestCount += 1;
      return new Response(JSON.stringify({ error: 'UPSTREAM_ERROR', message: 'Unavailable' }), {
        status: 503,
      });
    };

    const client = new ResilientServiceClient(
      'finance-api',
      'http://localhost:5002',
      new CircuitBreaker('finance-api'),
    );
    const result = await client.postJson(
      '/api/tuition/SV002/payments',
      { amount: 7000000, method: 'Chuyển khoản VietQR', note: '' },
      'corr-456',
    );

    assert.equal(requestCount, 1);
    assert.equal(result.ok, false);
    assert.equal(result.status_code, 503);
    assert.equal(result.error?.error, 'UPSTREAM_ERROR');
  });
});
