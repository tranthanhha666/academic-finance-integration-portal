import type { FastifyInstance } from 'fastify';

export function registerServiceAuth(app: FastifyInstance, configuredKey?: string): void {
  const expectedKey = (configuredKey ?? process.env.SERVICE_API_KEY ?? '').trim();
  if (!expectedKey) {
    return;
  }

  app.addHook('onRequest', async (request, reply) => {
    const pathname = request.url.split('?')[0] ?? '';
    if (pathname === '/api/health' || pathname === '/docs' || pathname.startsWith('/docs/')) {
      return;
    }

    if (!pathname.startsWith('/api/')) {
      return;
    }

    const providedKey = request.headers['x-service-key'];
    if (typeof providedKey !== 'string' || providedKey !== expectedKey) {
      return reply.status(401).send({
        error: 'UNAUTHORIZED',
        message: 'Thiếu hoặc sai header X-Service-Key để truy cập dịch vụ nội bộ.',
      });
    }
  });
}
