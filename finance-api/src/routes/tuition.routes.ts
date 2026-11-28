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
}
