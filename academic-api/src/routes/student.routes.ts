import type { FastifyError, FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { DomainError, StudentService } from '../services/student.service.js';

function handleRouteError(error: FastifyError, _request: FastifyRequest, reply: FastifyReply) {
  if (error instanceof DomainError) {
    return reply.status(error.statusCode).send({
      error: error.errorCode,
      message: error.message,
    });
  }
  if (error.code === 'FST_ERR_CTP_INVALID_JSON_BODY' || error.code === 'FST_ERR_CTP_EMPTY_JSON_BODY') {
    return reply.status(400).send({
      error: 'INVALID_JSON_BODY',
      message: 'Body JSON không hợp lệ hoặc bị bỏ trống.',
    });
  }
  throw error;
}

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

  app.get(
    '/api/students/summary',
    {
      schema: {
        tags: ['Academic'],
        summary: 'Thống kê số lượng sinh viên theo trạng thái và GPA trung bình',
      },
    },
    async () => service.getSummary(),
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
      errorHandler: handleRouteError,
    },
    async (request) => service.getStudentById(request.params.id),
  );

  app.post(
    '/api/students',
    {
      schema: {
        tags: ['Academic'],
        summary: 'Tạo mới hồ sơ sinh viên',
      },
      errorHandler: handleRouteError,
    },
    async (request, reply) => {
      const created = await service.createStudentAndPublish(request.body, request.correlationId);
      return reply.status(201).send(created);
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
      errorHandler: handleRouteError,
    },
    async (request) => service.updateStudent(request.params.id, request.body),
  );

  app.post<{ Params: { id: string } }>(
    '/api/students/:id/enrollments',
    {
      schema: {
        tags: ['Academic'],
        summary: 'Đăng ký thêm học phần cho sinh viên',
        params: {
          type: 'object',
          properties: {
            id: { type: 'string', description: 'Mã sinh viên dạng SVxxx' },
          },
          required: ['id'],
        },
      },
      errorHandler: handleRouteError,
    },
    async (request, reply) => {
      const updated = service.addEnrollment(request.params.id, request.body);
      return reply.status(201).send(updated);
    },
  );

  app.delete<{ Params: { id: string } }>(
    '/api/students/:id',
    {
      schema: {
        tags: ['Academic'],
        summary: 'Xóa hồ sơ sinh viên theo mã SVxxx',
        params: {
          type: 'object',
          properties: {
            id: { type: 'string', description: 'Mã sinh viên dạng SVxxx' },
          },
          required: ['id'],
        },
      },
      errorHandler: handleRouteError,
    },
    async (request) => service.deleteStudent(request.params.id),
  );
}
