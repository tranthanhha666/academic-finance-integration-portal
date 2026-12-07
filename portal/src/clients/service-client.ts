import { CircuitBreaker, CircuitOpenError, type CircuitState } from '../resilience/circuit-breaker.js';
import { retryWithBackoff } from '../resilience/retry.js';

export interface ServiceCallResult<T> {
  ok: boolean;
  status_code: number;
  latency_ms: number;
  circuit_state: CircuitState;
  replayed?: boolean;
  data: T | null;
  error: {
    error: string;
    message: string;
  } | null;
}

class TransientHttpError extends Error {
  constructor(public readonly statusCode: number, message: string) {
    super(message);
  }
}

export class ResilientServiceClient {
  constructor(
    private readonly serviceName: string,
    private readonly baseUrl: string,
    private readonly circuitBreaker: CircuitBreaker,
    private readonly timeoutMs: number = 2500,
    private readonly serviceApiKey: string = (process.env.SERVICE_API_KEY ?? '').trim(),
  ) {}

  private buildHeaders(correlationId: string, extra?: Record<string, string>): Record<string, string> {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'X-Correlation-ID': correlationId,
      ...extra,
    };
    if (this.serviceApiKey) {
      headers['X-Service-Key'] = this.serviceApiKey;
    }
    return headers;
  }

  async getJson<T>(path: string, correlationId: string): Promise<ServiceCallResult<T>> {
    const start = performance.now();

    if (!this.circuitBreaker.canExecute()) {
      const err = new CircuitOpenError(this.serviceName);
      return {
        ok: false,
        status_code: 503,
        latency_ms: 0,
        circuit_state: this.circuitBreaker.snapshot().state,
        data: null,
        error: { error: 'CIRCUIT_OPEN', message: err.message },
      };
    }

    try {
      const response = await retryWithBackoff(
        async () => {
          const res = await fetch(`${this.baseUrl}${path}`, {
            method: 'GET',
            headers: this.buildHeaders(correlationId),
            signal: AbortSignal.timeout(this.timeoutMs),
          });
          if (res.status >= 500) {
            throw new TransientHttpError(res.status, `${this.serviceName} trả về HTTP ${res.status}`);
          }
          return res;
        },
        (err) => err instanceof TransientHttpError || err instanceof TypeError || (err instanceof Error && err.name === 'TimeoutError'),
        1,
        200,
      );

      const latencyMs = Number((performance.now() - start).toFixed(2));
      this.circuitBreaker.recordSuccess();
      const body = (await response.json()) as T & { error?: string; message?: string };

      if (response.ok) {
        return {
          ok: true,
          status_code: response.status,
          latency_ms: latencyMs,
          circuit_state: this.circuitBreaker.snapshot().state,
          data: body,
          error: null,
        };
      }

      return {
        ok: false,
        status_code: response.status,
        latency_ms: latencyMs,
        circuit_state: this.circuitBreaker.snapshot().state,
        data: null,
        error: {
          error: body.error ?? 'UPSTREAM_ERROR',
          message: body.message ?? `Lỗi HTTP ${response.status} từ ${this.serviceName}.`,
        },
      };
    } catch (err) {
      const latencyMs = Number((performance.now() - start).toFixed(2));
      this.circuitBreaker.recordFailure();
      const isTimeout = err instanceof Error && err.name === 'TimeoutError';

      return {
        ok: false,
        status_code: isTimeout ? 504 : 503,
        latency_ms: latencyMs,
        circuit_state: this.circuitBreaker.snapshot().state,
        data: null,
        error: {
          error: isTimeout ? 'GATEWAY_TIMEOUT' : 'SERVICE_UNAVAILABLE',
          message: isTimeout
            ? `${this.serviceName} phản hồi quá thời gian (${this.timeoutMs}ms).`
            : `Không thể kết nối tới ${this.serviceName} (${this.baseUrl}).`,
        },
      };
    }
  }

  async postJson<T>(
    path: string,
    body: unknown,
    correlationId: string,
    idempotencyKey?: string,
  ): Promise<ServiceCallResult<T>> {
    const start = performance.now();

    if (!this.circuitBreaker.canExecute()) {
      const err = new CircuitOpenError(this.serviceName);
      return {
        ok: false,
        status_code: 503,
        latency_ms: 0,
        circuit_state: this.circuitBreaker.snapshot().state,
        data: null,
        error: { error: 'CIRCUIT_OPEN', message: err.message },
      };
    }

    try {
      const extraHeaders: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (idempotencyKey) {
        extraHeaders['Idempotency-Key'] = idempotencyKey;
      }

      const response = await fetch(`${this.baseUrl}${path}`, {
        method: 'POST',
        headers: this.buildHeaders(correlationId, extraHeaders),
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      const responseBody = (await response.json()) as T & { error?: string; message?: string };
      const latencyMs = Number((performance.now() - start).toFixed(2));
      const replayed = response.headers.get('x-idempotency-replayed') === 'true';

      if (response.status >= 500) {
        this.circuitBreaker.recordFailure();
      } else {
        this.circuitBreaker.recordSuccess();
      }

      if (response.ok) {
        return {
          ok: true,
          status_code: response.status,
          latency_ms: latencyMs,
          circuit_state: this.circuitBreaker.snapshot().state,
          replayed,
          data: responseBody,
          error: null,
        };
      }

      return {
        ok: false,
        status_code: response.status,
        latency_ms: latencyMs,
        circuit_state: this.circuitBreaker.snapshot().state,
        data: null,
        error: {
          error: responseBody.error ?? 'UPSTREAM_ERROR',
          message: responseBody.message ?? `Lỗi HTTP ${response.status} từ ${this.serviceName}.`,
        },
      };
    } catch (err) {
      const latencyMs = Number((performance.now() - start).toFixed(2));
      this.circuitBreaker.recordFailure();
      const isTimeout = err instanceof Error && err.name === 'TimeoutError';

      return {
        ok: false,
        status_code: isTimeout ? 504 : 503,
        latency_ms: latencyMs,
        circuit_state: this.circuitBreaker.snapshot().state,
        data: null,
        error: {
          error: isTimeout ? 'GATEWAY_TIMEOUT' : 'SERVICE_UNAVAILABLE',
          message: isTimeout
            ? `${this.serviceName} phản hồi quá thời gian (${this.timeoutMs}ms).`
            : `Không thể kết nối tới ${this.serviceName} (${this.baseUrl}).`,
        },
      };
    }
  }

  async checkHealth(): Promise<{
    service: string;
    url: string;
    up: boolean;
    latency_ms: number;
    circuit: ReturnType<CircuitBreaker['snapshot']>;
  }> {
    const start = performance.now();
    try {
      const res = await fetch(`${this.baseUrl}/api/health`, {
        signal: AbortSignal.timeout(1500),
      });
      return {
        service: this.serviceName,
        url: this.baseUrl,
        up: res.ok,
        latency_ms: Number((performance.now() - start).toFixed(2)),
        circuit: this.circuitBreaker.snapshot(),
      };
    } catch {
      return {
        service: this.serviceName,
        url: this.baseUrl,
        up: false,
        latency_ms: Number((performance.now() - start).toFixed(2)),
        circuit: this.circuitBreaker.snapshot(),
      };
    }
  }
}
