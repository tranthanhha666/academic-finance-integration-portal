import type { FastifyInstance } from 'fastify';
import { randomUUID } from 'node:crypto';

declare module 'fastify' {
  interface FastifyRequest {
    correlationId: string;
    startTime: number;
  }
}

export function registerTracing(app: FastifyInstance, serviceName: string): void {
  app.addHook('onRequest', async (request, reply) => {
    const headerId = request.headers['x-correlation-id'];
    const correlationId = typeof headerId === 'string' && headerId.trim() ? headerId : randomUUID();
    request.correlationId = correlationId;
    request.startTime = performance.now();
    reply.header('x-correlation-id', correlationId);
  });

  app.addHook('onResponse', async (request, reply) => {
    const latencyMs = Number((performance.now() - request.startTime).toFixed(2));
    console.log(
      JSON.stringify({
        timestamp: new Date().toISOString(),
        service: serviceName,
        correlation_id: request.correlationId,
        method: request.method,
        url: request.url,
        status_code: reply.statusCode,
        latency_ms: latencyMs,
      }),
    );
  });
}
