import Fastify from 'fastify';
import cors from '@fastify/cors';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import { createFinanceDatabase } from './db/database.js';
import { TuitionRepository } from './repositories/tuition.repository.js';
import { TuitionService } from './services/tuition.service.js';
import { registerTracing } from './plugins/tracing.js';
import { registerTuitionRoutes } from './routes/tuition.routes.js';

export async function buildFinanceApp() {
  const app = Fastify({ logger: false });

  await app.register(cors, { origin: true });
  await app.register(swagger, {
    openapi: {
      info: {
        title: 'Finance API',
        description: 'Service quản lý học phí & giao dịch thanh toán (Database-per-Service: SQLite)',
        version: '1.0.0',
      },
    },
  });
  await app.register(swaggerUi, { routePrefix: '/docs' });

  registerTracing(app, 'finance-api');

  const db = createFinanceDatabase();
  const repo = new TuitionRepository(db);
  const service = new TuitionService(repo);

  registerTuitionRoutes(app, service);

  app.setErrorHandler((error, _request, reply) => {
    console.error('[finance-api] Unhandled error:', error);
    reply.status(500).send({
      error: 'INTERNAL_ERROR',
      message: 'Lỗi hệ thống nội bộ tại Finance API.',
    });
  });

  return app;
}
