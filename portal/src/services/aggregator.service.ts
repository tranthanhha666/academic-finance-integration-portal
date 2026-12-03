import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { CircuitBreaker } from '../resilience/circuit-breaker.js';
import { ResilientServiceClient, type ServiceCallResult } from '../clients/service-client.js';

export const studentIdSchema = z
  .string()
  .regex(/^SV\d{3}$/, 'Mã sinh viên phải đúng định dạng SVxxx (ví dụ: SV001).');

export interface AggregatedStudentResponse {
  correlation_id: string;
  student_id: string;
  academic: ServiceCallResult<Record<string, unknown>>;
  finance: ServiceCallResult<Record<string, unknown>>;
}

export class PortalAggregatorService {
  private readonly academicBreaker = new CircuitBreaker('academic-api', 3, 15000);
  private readonly financeBreaker = new CircuitBreaker('finance-api', 3, 15000);
  private readonly academicClient: ResilientServiceClient;
  private readonly financeClient: ResilientServiceClient;

  constructor(
    academicUrl = process.env.ACADEMIC_API_URL ?? 'http://localhost:5001',
    financeUrl = process.env.FINANCE_API_URL ?? 'http://localhost:5002',
  ) {
    this.academicClient = new ResilientServiceClient('academic-api', academicUrl, this.academicBreaker);
    this.financeClient = new ResilientServiceClient('finance-api', financeUrl, this.financeBreaker);
  }

  async lookupStudent(studentId: string, correlationId: string = randomUUID()): Promise<AggregatedStudentResponse> {
    const [academic, finance] = await Promise.all([
      this.academicClient.getJson<Record<string, unknown>>(`/api/students/${studentId}`, correlationId),
      this.financeClient.getJson<Record<string, unknown>>(`/api/tuition/${studentId}`, correlationId),
    ]);

    return {
      correlation_id: correlationId,
      student_id: studentId,
      academic,
      finance,
    };
  }

  async recordTuitionPayment(
    studentId: string,
    payment: { amount: number; method: string; note: string },
    correlationId: string,
  ): Promise<ServiceCallResult<Record<string, unknown>>> {
    return this.financeClient.postJson<Record<string, unknown>>(
      `/api/tuition/${studentId}/payments`,
      payment,
      correlationId,
    );
  }

  async getSystemStatus() {
    const [academic, finance] = await Promise.all([
      this.academicClient.checkHealth(),
      this.financeClient.checkHealth(),
    ]);
    return {
      portal: { status: 'ok', port: Number(process.env.PORT ?? 5000) },
      services: [academic, finance],
      timestamp: new Date().toISOString(),
    };
  }
}
