import fs from 'node:fs';
import path from 'node:path';
import fastifyStatic from '@fastify/static';
import Fastify from 'fastify';
import { registerRoutes } from './api/routes';
import { registerAuth } from './auth';
import { loadConfig, ROOT_DIR } from './config';
import { DocumentService } from './service';
import { LocalFolderSource } from './source/local';

const cfg = loadConfig();
const app = Fastify({ logger: { level: 'warn' } });

// Strikte Content-Security-Policy: nichts darf von externen Servern geladen
// oder dorthin gesendet werden (Vertraulichkeit, Anforderung 2.1).
app.addHook('onSend', async (_req, reply) => {
  reply.header(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; font-src 'self' data: blob:; img-src 'self' data: blob:; media-src 'self' blob:; worker-src 'self' blob:; " +
      "style-src 'self' 'unsafe-inline'; frame-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'",
  );
  reply.header('Referrer-Policy', 'no-referrer');
  reply.header('X-Content-Type-Options', 'nosniff');
});

registerAuth(app);

// Oberfläche (gebaut mit `npm run build`) + Fallback für Client-Routen
const webDist = path.join(ROOT_DIR, 'web/dist');
const hasWeb = fs.existsSync(path.join(webDist, 'index.html'));
await app.register(fastifyStatic, { root: hasWeb ? webDist : ROOT_DIR, serve: hasWeb });
app.setNotFoundHandler((req, reply) => {
  if (req.url.startsWith('/api/') || !hasWeb || req.method !== 'GET') return reply.code(404).send({ error: 'not_found' });
  return reply.sendFile('index.html', webDist);
});

const svc = new DocumentService(cfg, new LocalFolderSource(cfg));
registerRoutes(app, svc);

console.log(`[start] Dokumente: ${cfg.data.documentsDir}`);
console.log(`[start] Metadaten: ${cfg.data.metadataFile}`);
console.log(`[start] Cache:     ${cfg.data.cacheDir}`);
await svc.start();
await app.listen({ host: cfg.server.host, port: cfg.server.port });
console.log(`[start] ${cfg.appName} läuft auf http://${cfg.server.host === '0.0.0.0' ? 'localhost' : cfg.server.host}:${cfg.server.port}`);
if (!hasWeb) console.log('[start] Hinweis: Oberfläche nicht gebaut – "npm start" oder "npm run dev" verwenden.');

const shutdown = async () => {
  svc.stop();
  await app.close();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
