import type { FastifyError, FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';

declare module 'fastify' {
  interface FastifyRequest {
    correlationId: string;
    startTime: number;
  }
}

/**
 * Schema kiểm tra định dạng mã sinh viên chuẩn (SVxxx).
 */
export const studentIdSchema = z
  .string()
  .regex(/^SV\d{3}$/, 'Mã sinh viên phải đúng định dạng SVxxx (ví dụ: SV001).');

/**
 * Lỗi nghiệp vụ chuẩn hóa mang mã HTTP và mã lỗi JSON.
 */
export class DomainError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly errorCode: string,
    message: string,
  ) {
    super(message);
    this.name = 'DomainError';
  }
}

/**
 * Đăng ký hook truy vết phân tán qua X-Correlation-ID và log JSON có cấu trúc.
 */
export function registerTracing(app: FastifyInstance, serviceName: string): void {
  app.addHook('onRequest', async (request, reply) => {
    const headerId = request.headers['x-correlation-id'];
    const correlationId = typeof headerId === 'string' && headerId.trim() ? headerId.trim() : randomUUID();
    request.correlationId = correlationId;
    request.startTime = performance.now();
    reply.header('x-correlation-id', correlationId);
  });

  app.addHook('onResponse', async (request, reply) => {
    const latencyMs = Number((performance.now() - request.startTime).toFixed(2));
    console.log(
      JSON.stringify({
        timestamp: new Date().toISOString(),
        service: serviceName,
        correlation_id: request.correlationId,
        method: request.method,
        url: request.url,
        status_code: reply.statusCode,
        latency_ms: latencyMs,
      }),
    );
  });
}

/**
 * Đăng ký kiểm tra header X-Service-Key cho các endpoint nội bộ khi bật SERVICE_API_KEY.
 */
export function registerServiceAuth(app: FastifyInstance, configuredKey?: string): void {
  const expectedKey = (configuredKey ?? process.env.SERVICE_API_KEY ?? '').trim();
  if (!expectedKey) {
    return;
  }

  app.addHook('onRequest', async (request, reply) => {
    const pathname = request.url.split('?')[0] ?? '';
    if (pathname === '/api/health' || pathname === '/docs' || pathname.startsWith('/docs/')) {
      return;
    }

    if (!pathname.startsWith('/api/')) {
      return;
    }

    const providedKey = request.headers['x-service-key'];
    if (typeof providedKey !== 'string' || providedKey !== expectedKey) {
      return reply.status(401).send({
        error: 'UNAUTHORIZED',
        message: 'Thiếu hoặc sai header X-Service-Key để truy cập dịch vụ nội bộ.',
      });
    }
  });
}

/**
 * Tạo route errorHandler chuẩn hóa cho DomainError và lỗi JSON body của Fastify.
 */
export function createDomainErrorHandler(
  invalidJsonCode: string,
  invalidJsonMessage = 'Nội dung yêu cầu phải là JSON hợp lệ.',
) {
  return (error: FastifyError, _request: FastifyRequest, reply: FastifyReply) => {
    if (error instanceof DomainError) {
      return reply.status(error.statusCode).send({
        error: error.errorCode,
        message: error.message,
      });
    }
    if (error.code === 'FST_ERR_CTP_INVALID_JSON_BODY' || error.code === 'FST_ERR_CTP_EMPTY_JSON_BODY') {
      return reply.status(400).send({
        error: invalidJsonCode,
        message: invalidJsonMessage,
      });
    }
    throw error;
  };
}

/**
 * Trích xuất và chuẩn hóa header Idempotency-Key (giới hạn 128 ký tự).
 */
export function extractIdempotencyKey(headers: FastifyRequest['headers']): string | undefined {
  const rawKey = headers['idempotency-key'];
  if (typeof rawKey !== 'string') {
    return undefined;
  }
  const trimmed = rawKey.trim();
  return trimmed.length > 0 ? trimmed.slice(0, 128) : undefined;
}
