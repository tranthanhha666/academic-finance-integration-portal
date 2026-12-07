import Fastify from 'fastify';
import cors from '@fastify/cors';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import { createAcademicDatabase } from './db/database.js';
import { StudentRepository } from './repositories/student.repository.js';
import { StudentService } from './services/student.service.js';
import { registerTracing } from './plugins/tracing.js';
import { registerServiceAuth } from './plugins/service-auth.js';
import { registerStudentRoutes } from './routes/student.routes.js';
import { WebhookStudentEventPublisher, type StudentEventPublisher } from './services/event-publisher.js';

export interface AcademicAppOptions {
  dbPath?: string;
  serviceApiKey?: string;
  financeWebhookUrl?: string;
  eventPublisher?: StudentEventPublisher;
}

export async function buildAcademicApp(dbPathOrOptions?: string | AcademicAppOptions) {
  const options: AcademicAppOptions =
    typeof dbPathOrOptions === 'string' ? { dbPath: dbPathOrOptions } : (dbPathOrOptions ?? {});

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
  registerServiceAuth(app, options.serviceApiKey);

  const db = createAcademicDatabase(options.dbPath);
  const repo = new StudentRepository(db);
  const webhookUrl = options.financeWebhookUrl ?? (process.env.FINANCE_WEBHOOK_URL ?? '').trim();
  const publisher =
    options.eventPublisher ??
    (webhookUrl ? new WebhookStudentEventPublisher(webhookUrl, options.serviceApiKey) : undefined);
  const service = new StudentService(repo, publisher);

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
