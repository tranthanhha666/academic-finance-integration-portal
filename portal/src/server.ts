import { buildPortalApp } from './app.js';

const PORT = Number(process.env.PORT ?? 5000);
const HOST = process.env.HOST ?? '0.0.0.0';

const app = await buildPortalApp();

try {
  await app.listen({ port: PORT, host: HOST });
  console.log(`[portal] BFF + SPA running on http://localhost:${PORT} (Swagger: /docs)`);
} catch (err) {
  console.error('[portal] Failed to start:', err);
  process.exit(1);
}
