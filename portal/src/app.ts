import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import Fastify, { type FastifyError } from 'fastify';
import cors from '@fastify/cors';
import fastifyStatic from '@fastify/static';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import { z } from 'zod';
import { extractIdempotencyKey, registerTracing } from '@btl/shared';
import { PortalAggregatorService, studentIdSchema } from './services/aggregator.service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const paymentSchema = z.object({
  amount: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  method: z.string().trim().min(1),
  note: z.string().default(''),
});

export interface PortalAppOptions {
  academicUrl?: string;
  financeUrl?: string;
  serviceApiKey?: string;
  aggregator?: PortalAggregatorService;
  serveStatic?: boolean;
}

export async function buildPortalApp(options: PortalAppOptions = {}) {
  const app = Fastify({ logger: false });
  await app.register(cors, { origin: true });
  await app.register(swagger, {
    openapi: {
      info: {
        title: 'Portal BFF API',
        description: 'Backend-for-Frontend tổng hợp dữ liệu Academic & Finance với Resilience Patterns',
        version: '1.0.0',
      },
    },
  });
  await app.register(swaggerUi, { routePrefix: '/docs' });

  registerTracing(app, 'portal-bff');

  const aggregator =
    options.aggregator ??
    new PortalAggregatorService(options.academicUrl, options.financeUrl, options.serviceApiKey);

  app.get(
    '/api/health',
    {
      schema: {
        tags: ['System'],
        summary: 'Kiểm tra trạng thái Portal BFF',
      },
    },
    async () => ({
      status: 'ok',
      service: 'portal-bff',
      timestamp: new Date().toISOString(),
    }),
  );

  app.get(
    '/api/system/status',
    {
      schema: {
        tags: ['System'],
        summary: 'Kiểm tra trạng thái UP/DOWN, độ trễ và Circuit Breaker của các dịch vụ nguồn',
      },
    },
    async () => aggregator.getSystemStatus(),
  );

  app.get(
    '/api/portal/summary',
    {
      schema: {
        tags: ['Portal'],
        summary: 'Thống kê tổng hợp từ Academic API và Finance API',
      },
    },
    async (request) => aggregator.getPortalSummary(request.correlationId),
  );

  app.get<{ Querystring: { q?: string; status?: string; page?: number; limit?: number } }>(
    '/api/portal/students',
    {
      schema: {
        tags: ['Portal'],
        summary: 'Tìm kiếm & lọc danh sách sinh viên qua Academic API',
      },
    },
    async (request, reply) => {
      const result = await aggregator.listStudents(request.query, request.correlationId);
      return reply.status(result.status_code).send({
        correlation_id: request.correlationId,
        ...result,
      });
    },
  );

  app.get<{ Params: { id: string } }>(
    '/api/portal/students/:id',
    {
      schema: {
        tags: ['Portal'],
        summary: 'Tra cứu tổng hợp hồ sơ học tập và học phí sinh viên',
      },
    },
    async (request, reply) => {
      const parsed = studentIdSchema.safeParse(request.params.id);
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'INVALID_STUDENT_ID',
          message: parsed.error.issues[0]?.message ?? 'Mã sinh viên không hợp lệ.',
          correlation_id: request.correlationId,
        });
      }

      return aggregator.lookupStudent(parsed.data, request.correlationId);
    },
  );

  app.post<{ Params: { id: string }; Body: unknown }>(
    '/api/portal/tuition/:id/payments',
    {
      schema: {
        tags: ['Portal'],
        summary: 'Chuyển tiếp yêu cầu đóng học phí sang Finance API (hỗ trợ Idempotency-Key)',
      },
    },
    async (request, reply) => {
      const idempotencyKey = extractIdempotencyKey(request.headers);

      const parsedId = studentIdSchema.safeParse(request.params.id);
      if (!parsedId.success) {
        return reply.status(400).send({
          error: 'INVALID_STUDENT_ID',
          message: parsedId.error.issues[0]?.message ?? 'Mã sinh viên không hợp lệ.',
          correlation_id: request.correlationId,
        });
      }

      const parsedPayment = paymentSchema.safeParse(request.body);
      if (!parsedPayment.success) {
        return reply.status(400).send({
          error: 'INVALID_PAYMENT_BODY',
          message: 'Số tiền phải là số nguyên dương, phương thức phải có nội dung và ghi chú phải là chuỗi.',
          correlation_id: request.correlationId,
        });
      }

      const result = await aggregator.recordTuitionPayment(
        parsedId.data,
        parsedPayment.data,
        request.correlationId,
        idempotencyKey,
      );

      if (result.replayed) {
        reply.header('x-idempotency-replayed', 'true');
      }

      if (result.ok && result.data !== null) {
        return reply.status(result.status_code).send(result.data);
      }

      if (!result.ok && result.error) {
        return reply.status(result.status_code).send({
          ...result.error,
          correlation_id: request.correlationId,
        });
      }

      return reply.status(502).send({
        error: 'INVALID_FINANCE_RESPONSE',
        message: 'Finance API trả về phản hồi không hợp lệ.',
        correlation_id: request.correlationId,
      });
    },
  );

  app.setErrorHandler((error: FastifyError, request, reply) => {
    if (error.code === 'FST_ERR_CTP_INVALID_JSON_BODY' || error.code === 'FST_ERR_CTP_EMPTY_JSON_BODY') {
      return reply.status(400).send({
        error: 'INVALID_JSON_BODY',
        message: 'Nội dung yêu cầu phải là JSON hợp lệ.',
        correlation_id: request.correlationId,
      });
    }
    console.error('[portal-bff] Unhandled error:', error);
    return reply.status(500).send({
      error: 'INTERNAL_ERROR',
      message: 'Lỗi hệ thống nội bộ tại Portal BFF.',
      correlation_id: request.correlationId,
    });
  });

  if (options.serveStatic !== false) {
    const webDistPath = path.join(__dirname, '..', 'web', 'dist');
    if (existsSync(webDistPath)) {
      await app.register(fastifyStatic, {
        root: webDistPath,
        prefix: '/',
      });
    }
  }

  return app;
}
