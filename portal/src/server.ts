import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import fastifyStatic from '@fastify/static';
import { z } from 'zod';
import { PortalAggregatorService, studentIdSchema } from './services/aggregator.service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT ?? 5000);
const HOST = process.env.HOST ?? '0.0.0.0';

const app = Fastify({ logger: false });
await app.register(cors, { origin: true });

const aggregator = new PortalAggregatorService();
const paymentSchema = z.object({
  amount: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  method: z.string().trim().min(1),
  note: z.string().default(''),
});

app.get('/api/system/status', async () => aggregator.getSystemStatus());

app.get<{ Params: { id: string } }>('/api/portal/students/:id', async (request, reply) => {
  const correlationId =
    (typeof request.headers['x-correlation-id'] === 'string' && request.headers['x-correlation-id']) ||
    randomUUID();
  reply.header('x-correlation-id', correlationId);

  const parsed = studentIdSchema.safeParse(request.params.id);
  if (!parsed.success) {
    return reply.status(400).send({
      error: 'INVALID_STUDENT_ID',
      message: parsed.error.issues[0]?.message ?? 'Mã sinh viên không hợp lệ.',
      correlation_id: correlationId,
    });
  }

  const start = performance.now();
  const result = await aggregator.lookupStudent(parsed.data, correlationId);
  const latencyMs = Number((performance.now() - start).toFixed(2));

  console.log(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      service: 'portal-bff',
      correlation_id: correlationId,
      student_id: parsed.data,
      academic_status: result.academic.status_code,
      finance_status: result.finance.status_code,
      total_latency_ms: latencyMs,
    }),
  );

  return result;
});

app.post<{ Params: { id: string }; Body: unknown }>(
  '/api/portal/tuition/:id/payments',
  async (request, reply) => {
    const correlationId =
      (typeof request.headers['x-correlation-id'] === 'string' && request.headers['x-correlation-id']) ||
      randomUUID();
    reply.header('x-correlation-id', correlationId);

    const parsedId = studentIdSchema.safeParse(request.params.id);
    if (!parsedId.success) {
      return reply.status(400).send({
        error: 'INVALID_STUDENT_ID',
        message: parsedId.error.issues[0]?.message ?? 'Mã sinh viên không hợp lệ.',
        correlation_id: correlationId,
      });
    }

    const parsedPayment = paymentSchema.safeParse(request.body);
    if (!parsedPayment.success) {
      return reply.status(400).send({
        error: 'INVALID_PAYMENT_BODY',
        message: 'Số tiền phải là số nguyên dương, phương thức phải có nội dung và ghi chú phải là chuỗi.',
        correlation_id: correlationId,
      });
    }

    const result = await aggregator.recordTuitionPayment(
      parsedId.data,
      parsedPayment.data,
      correlationId,
    );

    if (result.ok && result.data !== null) {
      return reply.status(result.status_code).send(result.data);
    }

    if (!result.ok && result.error) {
      return reply.status(result.status_code).send({
        ...result.error,
        correlation_id: correlationId,
      });
    }

    return reply.status(502).send({
      error: 'INVALID_FINANCE_RESPONSE',
      message: 'Finance API trả về phản hồi không hợp lệ.',
      correlation_id: correlationId,
    });
  },
);

const webDistPath = path.join(__dirname, '..', 'web', 'dist');
if (existsSync(webDistPath)) {
  await app.register(fastifyStatic, {
    root: webDistPath,
    prefix: '/',
  });
}

try {
  await app.listen({ port: PORT, host: HOST });
  console.log(`[portal] BFF + SPA running on http://localhost:${PORT}`);
} catch (err) {
  console.error('[portal] Failed to start:', err);
  process.exit(1);
}
