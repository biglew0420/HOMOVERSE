import { buildApp } from './app.ts';

const app = await buildApp();
const host = process.env.HOST ?? '127.0.0.1';
const port = Number(process.env.PORT ?? 8787);
await app.listen({ host, port });
console.log(`sweepstakes demo api on http://${host}:${port}`);
