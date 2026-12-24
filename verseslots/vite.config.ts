import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import checkout from '../api/checkout.js';
import checkoutConfirm from '../api/checkout-confirm.js';
import leaderboard from '../api/leaderboard.js';

function localApi(): Plugin {
  const attach = (server: { middlewares: { use: (fn: (req: any, res: any, next: () => void) => void) => void } }) => {
    server.middlewares.use((req, res, next) => {
      const url = req.url || '';
      if (!url.startsWith('/api/checkout') && !url.startsWith('/api/leaderboard')) return next();
      const chunks: Buffer[] = [];
      req.on('data', (chunk: Buffer) => chunks.push(chunk));
      req.on('end', () => {
        const raw = Buffer.concat(chunks).toString('utf8');
        try {
          (req as { body?: unknown }).body = raw ? JSON.parse(raw) : {};
        } catch {
          (req as { body?: unknown }).body = raw;
        }
        const handler = url.startsWith('/api/leaderboard')
          ? leaderboard
          : url.startsWith('/api/checkout-confirm')
            ? checkoutConfirm
            : checkout;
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
    name: 'local-api',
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
