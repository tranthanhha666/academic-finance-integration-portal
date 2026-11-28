import { buildAcademicApp } from './app.js';

const PORT = Number(process.env.PORT ?? 5001);
const HOST = process.env.HOST ?? '0.0.0.0';

const app = await buildAcademicApp();

try {
  await app.listen({ port: PORT, host: HOST });
  console.log(`[academic-api] Running on http://localhost:${PORT} (Swagger: /docs)`);
} catch (err) {
  console.error('[academic-api] Failed to start:', err);
  process.exit(1);
}
