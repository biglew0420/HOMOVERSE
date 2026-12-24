import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import checkout from '../api/checkout.js';
import checkoutConfirm from '../api/checkout-confirm.js';
import leaderboard from '../api/leaderboard.js';
import presence from '../api/presence.js';
import duels from '../api/duels.js';
import house from '../api/house.js';

function localApi(): Plugin {
  const attach = (server: { middlewares: { use: (fn: (req: any, res: any, next: () => void) => void) => void } }) => {
    server.middlewares.use((req, res, next) => {
      const url = req.url || '';
      const route = url.split('?')[0];
      const handler = route.startsWith('/api/checkout-confirm')
        ? checkoutConfirm
        : route.startsWith('/api/checkout')
          ? checkout
          : route.startsWith('/api/leaderboard')
            ? leaderboard
            : route.startsWith('/api/presence')
              ? presence
              : route.startsWith('/api/duels')
                ? duels
                : route.startsWith('/api/house')
                  ? house
                  : null;
      if (!handler) return next();
      const chunks: Buffer[] = [];
      req.on('data', (chunk: Buffer) => chunks.push(chunk));
      req.on('end', () => {
        const raw = Buffer.concat(chunks).toString('utf8');
        try {
          (req as { body?: unknown }).body = raw ? JSON.parse(raw) : {};
        } catch {
          (req as { body?: unknown }).body = raw;
        }
        const fake = {
          status(code: number) { res.statusCode = code; return fake; },
          json(payload: unknown) {
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(payload));
          },
        };
        void handler(req, fake);
      });
    });
  };
  return {
    name: 'local-homoverse-api',
    configureServer: attach,
    configurePreviewServer: attach,
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), localApi()],
  resolve: {
    alias: {
      '@sweep': path.resolve(__dirname, '../packages/sweepstakes-core/src/index.ts'),
    },
  },
});
