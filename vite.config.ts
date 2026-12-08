import type { IncomingMessage } from 'node:http';
import { loadEnv, type Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

// Serves api/*.ts from the dev server, so `npm run dev` runs the same handlers Vercel runs in
// production. Keep this map in step with the `rewrites` in vercel.json.
const routes: Record<string, string> = {
  '/api/clouds': 'clouds',
  '/api/places': 'places',
  '/admin': 'admin',
  '/admin/login': 'admin-login',
  '/admin/logout': 'admin-logout',
};

async function readBody(req: IncomingMessage): Promise<Uint8Array<ArrayBuffer>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return new Uint8Array(Buffer.concat(chunks));
}

function localApi(): Plugin {
  return {
    name: 'local-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url ?? '/', 'http://localhost');
        const name = routes[url.pathname];
        if (!name) return next();

        try {
          const method = req.method ?? 'GET';
          const headers = new Headers();
          for (const [key, value] of Object.entries(req.headers)) {
            if (typeof value === 'string') headers.set(key, value);
            else if (Array.isArray(value)) value.forEach((v) => headers.append(key, v));
          }
          const body = method === 'GET' || method === 'HEAD' ? undefined : await readBody(req);
          const request = new Request(url, { method, headers, body });

          // Stand-in for the Vercel Routing Middleware (middleware.ts), which only matches /api/clouds.
          if (url.pathname === '/api/clouds') {
            const middleware = await server.ssrLoadModule(fileURLToPath(new URL('./middleware.ts', import.meta.url)));
            if (method === 'GET' && middleware.recordingEnabled()) await middleware.countForecast(request);
          }

          const mod = await server.ssrLoadModule(fileURLToPath(new URL(`./api/${name}.ts`, import.meta.url)));
          const handler = mod[method];
          if (typeof handler !== 'function') {
            res.statusCode = 405;
            return res.end();
          }
          const response: Response = await handler(request);
          res.statusCode = response.status;
          response.headers.forEach((value, key) => {
            if (key !== 'set-cookie') res.setHeader(key, value);
          });
          const cookies = response.headers.getSetCookie();
          if (cookies.length) res.setHeader('set-cookie', cookies);
          res.end(Buffer.from(await response.arrayBuffer()));
        } catch (err) {
          // Without this a throwing handler leaves the request hanging; Vite answers 500 instead.
          next(err);
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  // Vercel injects env vars into functions; in dev, hand .env / .env.local to the handlers too.
  // Never in tests: a developer's local keys would change what the handlers do.
  if (mode !== 'test') Object.assign(process.env, { ...loadEnv(mode, process.cwd(), ''), ...process.env });
  return {
    root: 'web',
    build: { outDir: '../dist', emptyOutDir: true, target: 'es2022' },
    plugins: [localApi()],
    // `root` points at web/ for the app; tests live in test/ at the repo root.
    test: { root: fileURLToPath(new URL('.', import.meta.url)) },
  };
});
