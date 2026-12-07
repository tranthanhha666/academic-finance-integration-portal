import Fastify from 'fastify';
import cors from '@fastify/cors';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import { createFinanceDatabase } from './db/database.js';
import { TuitionRepository } from './repositories/tuition.repository.js';
import { TuitionService } from './services/tuition.service.js';
import { registerTracing } from './plugins/tracing.js';
import { registerServiceAuth } from './plugins/service-auth.js';
import { registerTuitionRoutes } from './routes/tuition.routes.js';

export interface FinanceAppOptions {
  dbPath?: string;
  serviceApiKey?: string;
}

export async function buildFinanceApp(dbPathOrOptions?: string | FinanceAppOptions) {
  const options: FinanceAppOptions =
    typeof dbPathOrOptions === 'string' ? { dbPath: dbPathOrOptions } : (dbPathOrOptions ?? {});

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
  registerServiceAuth(app, options.serviceApiKey);

  const db = createFinanceDatabase(options.dbPath);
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
