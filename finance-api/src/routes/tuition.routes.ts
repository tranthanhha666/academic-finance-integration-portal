import type { FastifyInstance } from 'fastify';
import { DomainError, TuitionService } from '../services/tuition.service.js';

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
      errorHandler(error, _request, reply) {
        if (error instanceof DomainError) {
          return reply.status(error.statusCode).send({
            error: error.errorCode,
            message: error.message,
          });
        }
        if (error.code === 'FST_ERR_CTP_INVALID_JSON_BODY' || error.code === 'FST_ERR_CTP_EMPTY_JSON_BODY') {
          return reply.status(400).send({
            error: 'INVALID_TUITION_ACCOUNT_BODY',
            message: 'Nội dung yêu cầu phải là JSON hợp lệ.',
          });
        }
        throw error;
      },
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
      errorHandler(error, _request, reply) {
        if (error instanceof DomainError) {
          return reply.status(error.statusCode).send({
            error: error.errorCode,
            message: error.message,
          });
        }
        if (error.code === 'FST_ERR_CTP_INVALID_JSON_BODY' || error.code === 'FST_ERR_CTP_EMPTY_JSON_BODY') {
          return reply.status(400).send({
            error: 'INVALID_PAYMENT_BODY',
            message: 'Nội dung yêu cầu phải là JSON hợp lệ.',
          });
        }
        throw error;
      },
    },
    async (request, reply) => {
      const tuition = service.recordPayment(request.params.id, request.body);
      return reply.status(201).send(tuition);
    },
  );
}
