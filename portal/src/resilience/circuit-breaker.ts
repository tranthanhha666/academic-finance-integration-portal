export type CircuitState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export interface CircuitSnapshot {
  service: string;
  state: CircuitState;
  failure_count: number;
  failure_threshold: number;
  reset_timeout_ms: number;
  last_failure_at: string | null;
}

export class CircuitOpenError extends Error {
  constructor(public readonly service: string) {
    super(`Circuit Breaker đang OPEN cho ${service}. Tạm ngắt gọi để bảo vệ hệ thống.`);
  }
}

export class CircuitBreaker {
  private state: CircuitState = 'CLOSED';
  private failureCount = 0;
  private lastFailureTime = 0;

  constructor(
    private readonly serviceName: string,
    private readonly failureThreshold: number = 3,
    private readonly resetTimeoutMs: number = 15000,
  ) {}

  canExecute(): boolean {
    if (this.state === 'CLOSED') {
      return true;
    }
    if (this.state === 'OPEN') {
      const elapsed = Date.now() - this.lastFailureTime;
      if (elapsed >= this.resetTimeoutMs) {
        this.state = 'HALF_OPEN';
        return true;
      }
      return false;
    }
    return true;
  }

  recordSuccess(): void {
    this.failureCount = 0;
    this.state = 'CLOSED';
  }

  recordFailure(): void {
    this.failureCount += 1;
    this.lastFailureTime = Date.now();
    if (this.state === 'HALF_OPEN' || this.failureCount >= this.failureThreshold) {
      this.state = 'OPEN';
    }
  }

  snapshot(): CircuitSnapshot {
    // Refresh OPEN -> HALF_OPEN if timeout elapsed for accurate UI display
    if (this.state === 'OPEN' && Date.now() - this.lastFailureTime >= this.resetTimeoutMs) {
      this.state = 'HALF_OPEN';
    }
    return {
      service: this.serviceName,
      state: this.state,
      failure_count: this.failureCount,
      failure_threshold: this.failureThreshold,
      reset_timeout_ms: this.resetTimeoutMs,
      last_failure_at: this.lastFailureTime ? new Date(this.lastFailureTime).toISOString() : null,
    };
  }
}
