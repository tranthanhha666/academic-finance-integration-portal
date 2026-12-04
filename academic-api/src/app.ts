import Fastify from 'fastify';
import cors from '@fastify/cors';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import { createAcademicDatabase } from './db/database.js';
import { StudentRepository } from './repositories/student.repository.js';
import { StudentService } from './services/student.service.js';
import { registerTracing } from './plugins/tracing.js';
import { registerStudentRoutes } from './routes/student.routes.js';

export async function buildAcademicApp(dbPath?: string) {
  const app = Fastify({ logger: false });

  await app.register(cors, { origin: true });
  await app.register(swagger, {
    openapi: {
      info: {
        title: 'Academic API',
        description: 'Service quản lý hồ sơ sinh viên (Database-per-Service: SQLite)',
        version: '1.0.0',
      },
    },
  });
  await app.register(swaggerUi, { routePrefix: '/docs' });

  registerTracing(app, 'academic-api');

  const db = createAcademicDatabase(dbPath);
  const repo = new StudentRepository(db);
  const service = new StudentService(repo);

  registerStudentRoutes(app, service);

  app.setErrorHandler((error, _request, reply) => {
    console.error('[academic-api] Unhandled error:', error);
    reply.status(500).send({
      error: 'INTERNAL_ERROR',
      message: 'Lỗi hệ thống nội bộ tại Academic API.',
    });
  });

  return app;
}
