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

  app.get<{ Querystring: { q?: string; status?: string; page?: number; limit?: number } }>(
    '/api/students',
    {
      schema: {
        tags: ['Academic'],
        summary: 'Lấy danh sách sinh viên (hỗ trợ tìm kiếm, lọc trạng thái, phân trang)',
        querystring: {
          type: 'object',
          properties: {
            q: { type: 'string', description: 'Từ khóa tìm theo mã SV hoặc họ tên' },
            status: { type: 'string', description: 'Lọc theo trạng thái (Đang học, Bảo lưu, Đã tốt nghiệp)' },
            page: { type: 'integer', default: 1 },
            limit: { type: 'integer', default: 10 },
          },
        },
      },
    },
    async (request) => service.listStudents(request.query),
  );

  app.get<{ Params: { id: string } }>(
    '/api/students/:id',
    {
      schema: {
        tags: ['Academic'],
        summary: 'Lấy thông tin chi tiết sinh viên và học phần theo mã SVxxx',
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

  app.post(
    '/api/students',
    {
      schema: {
        tags: ['Academic'],
        summary: 'Tạo mới hồ sơ sinh viên',
      },
    },
    async (request, reply) => {
      try {
        const created = service.createStudent(request.body);
        return reply.status(201).send(created);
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

  app.patch<{ Params: { id: string } }>(
    '/api/students/:id',
    {
      schema: {
        tags: ['Academic'],
        summary: 'Cập nhật thông tin lớp, trạng thái học tập hoặc GPA của sinh viên',
        params: {
          type: 'object',
          properties: {
            id: { type: 'string', description: 'Mã sinh viên dạng SVxxx' },
          },
          required: ['id'],
        },
      },
    },
    async (request, reply) => {
      try {
        return service.updateStudent(request.params.id, request.body);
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
