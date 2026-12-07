import type { FastifyError, FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { DomainError, TuitionService } from '../services/tuition.service.js';

function createTuitionErrorHandler(jsonErrorCode: string) {
  return (error: FastifyError, _request: FastifyRequest, reply: FastifyReply) => {
    if (error instanceof DomainError) {
      return reply.status(error.statusCode).send({
        error: error.errorCode,
        message: error.message,
      });
    }
    if (error.code === 'FST_ERR_CTP_INVALID_JSON_BODY' || error.code === 'FST_ERR_CTP_EMPTY_JSON_BODY') {
      return reply.status(400).send({
        error: jsonErrorCode,
        message: 'Nội dung yêu cầu phải là JSON hợp lệ.',
      });
    }
    throw error;
  };
}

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
    },
    async (request, reply) => {
      try {
        return service.getTuitionByStudentId(request.params.id);
      } catch (err) {
        if (err instanceof DomainError) {
          return reply.status(err.statusCode).send({
            error: err.errorCode,
            message: err.message,
          });
        }
        throw err;
      }
    },
  );

  app.post<{ Body: unknown }>(
    '/api/tuition',
    {
      schema: {
        tags: ['Finance'],
        summary: 'Tạo tài khoản học phí',
      },
      errorHandler: createTuitionErrorHandler('INVALID_TUITION_ACCOUNT_BODY'),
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
      errorHandler: createTuitionErrorHandler('INVALID_PAYMENT_BODY'),
    },
    async (request, reply) => {
      const rawKey = request.headers['idempotency-key'];
      const idempotencyKey =
        typeof rawKey === 'string' && rawKey.trim().length > 0 ? rawKey.trim().slice(0, 128) : undefined;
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
      errorHandler: createTuitionErrorHandler('INVALID_TUITION_UPDATE_BODY'),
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
      errorHandler: createTuitionErrorHandler('INVALID_TUITION_ACCOUNT_BODY'),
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
      errorHandler: createTuitionErrorHandler('INVALID_EVENT_PAYLOAD'),
    },
    async (request, reply) => {
      const result = service.syncStudentCreated(request.body);
      return reply.status(result.created ? 201 : 200).send(result);
    },
  );
}
