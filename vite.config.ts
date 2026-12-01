import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

// Serves api/*.ts from the dev server, so `npm run dev` runs the same handlers
// Vercel runs in production.
function localApi(): Plugin {
  const routes = new Set(['/api/clouds', '/api/places']);
  return {
    name: 'local-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url ?? '/', 'http://localhost');
        if (!routes.has(url.pathname)) return next();

        const file = fileURLToPath(new URL(`.${url.pathname}.ts`, import.meta.url));
        const { GET } = await server.ssrLoadModule(file);
        const response: Response = await GET(new Request(url));
        res.statusCode = response.status;
        response.headers.forEach((value, name) => res.setHeader(name, value));
        res.end(Buffer.from(await response.arrayBuffer()));
      });
    },
  };
}

export default defineConfig({
  root: 'web',
  build: { outDir: '../dist', emptyOutDir: true, target: 'es2022' },
  plugins: [localApi()],
  // `root` points at web/ for the app; tests live in test/ at the repo root.
  test: { root: fileURLToPath(new URL('.', import.meta.url)) },
});
