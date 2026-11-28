import { buildFinanceApp } from './app.js';

const PORT = Number(process.env.PORT ?? 5002);
const HOST = process.env.HOST ?? '0.0.0.0';

const app = await buildFinanceApp();

try {
  await app.listen({ port: PORT, host: HOST });
  console.log(`[finance-api] Running on http://localhost:${PORT} (Swagger: /docs)`);
} catch (err) {
  console.error('[finance-api] Failed to start:', err);
  process.exit(1);
}
