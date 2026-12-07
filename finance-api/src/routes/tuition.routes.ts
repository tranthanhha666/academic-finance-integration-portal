import type { FastifyInstance } from 'fastify';
import { createDomainErrorHandler, extractIdempotencyKey } from '@btl/shared';
import { TuitionService } from '../services/tuition.service.js';

export function registerTuitionRoutes(app: FastifyInstance, service: TuitionService): void {
  app.get(
    '/api/health',
    {
      schema: {
        tags: ['System'],
        summary: 'Kiểm tra trạng thái Finance API',
      },
    },
    async () => ({
      status: 'ok',
      service: 'finance-api',
      database: 'sqlite',
      timestamp: new Date().toISOString(),
    }),
  );

  app.get(
    '/api/tuition/summary',
    {
      schema: {
        tags: ['Finance'],
        summary: 'Thống kê số tài khoản và công nợ học phí',
      },
    },
    async () => service.getSummary(),
  );

  app.get<{ Params: { id: string } }>(
    '/api/tuition/:id',
    {
      schema: {
        tags: ['Finance'],
        summary: 'Lấy thông tin học phí và lịch sử giao dịch theo mã SVxxx',
        params: {
          type: 'object',
          properties: {
            id: { type: 'string', description: 'Mã sinh viên dạng SVxxx (vd: SV001)' },
          },
          required: ['id'],
        },
      },
      errorHandler: createDomainErrorHandler('INVALID_TUITION_ACCOUNT_BODY'),
    },
    async (request) => service.getTuitionByStudentId(request.params.id),
  );

  app.post<{ Body: unknown }>(
    '/api/tuition',
    {
      schema: {
        tags: ['Finance'],
        summary: 'Tạo tài khoản học phí',
      },
      errorHandler: createDomainErrorHandler('INVALID_TUITION_ACCOUNT_BODY'),
    },
    async (request, reply) => {
      return reply.status(201).send(service.createAccount(request.body));
    },
  );

  app.post<{ Params: { id: string }; Body: unknown }>(
    '/api/tuition/:id/payments',
    {
      schema: {
        tags: ['Finance'],
        summary: 'Ghi nhận giao dịch đóng học phí giả lập',
      },
      errorHandler: createDomainErrorHandler('INVALID_PAYMENT_BODY'),
    },
    async (request, reply) => {
      const idempotencyKey = extractIdempotencyKey(request.headers);
      const result = service.recordPaymentWithIdempotency(request.params.id, request.body, idempotencyKey);
      if (result.replayed) {
        reply.header('x-idempotency-replayed', 'true');
      }
      return reply.status(result.statusCode).send(result.tuition);
    },
  );

  app.patch<{ Params: { id: string }; Body: unknown }>(
    '/api/tuition/:id',
    {
      schema: {
        tags: ['Finance'],
        summary: 'Cập nhật học kỳ hoặc tổng học phí sinh viên',
      },
      errorHandler: createDomainErrorHandler('INVALID_TUITION_UPDATE_BODY'),
    },
    async (request) => service.updateAccount(request.params.id, request.body),
  );

  app.delete<{ Params: { id: string } }>(
    '/api/tuition/:id',
    {
      schema: {
        tags: ['Finance'],
        summary: 'Xóa tài khoản học phí và giao dịch liên quan',
      },
      errorHandler: createDomainErrorHandler('INVALID_TUITION_ACCOUNT_BODY'),
    },
    async (request) => service.deleteAccount(request.params.id),
  );

  app.post<{ Body: unknown }>(
    '/api/events/student-created',
    {
      schema: {
        tags: ['Events'],
        summary: 'Nhận sự kiện student.created từ Academic API để tự tạo tài khoản học phí',
      },
      errorHandler: createDomainErrorHandler('INVALID_EVENT_PAYLOAD'),
    },
    async (request, reply) => {
      const result = service.syncStudentCreated(request.body);
      return reply.status(result.created ? 201 : 200).send(result);
    },
  );
}
