import type { FastifyInstance } from 'fastify';
import { DomainError, StudentService } from '../services/student.service.js';

export function registerStudentRoutes(app: FastifyInstance, service: StudentService): void {
  app.get(
    '/api/health',
    {
      schema: {
        tags: ['System'],
        summary: 'Kiểm tra trạng thái Academic API',
      },
    },
    async () => ({
      status: 'ok',
      service: 'academic-api',
      database: 'sqlite',
      timestamp: new Date().toISOString(),
    }),
  );

  app.get(
    '/api/students',
    {
      schema: {
        tags: ['Academic'],
        summary: 'Lấy danh sách tất cả sinh viên',
      },
    },
    async () => service.listStudents(),
  );

  app.get<{ Params: { id: string } }>(
    '/api/students/:id',
    {
      schema: {
        tags: ['Academic'],
        summary: 'Lấy thông tin chi tiết sinh viên theo mã SVxxx',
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
        return service.getStudentById(request.params.id);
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
