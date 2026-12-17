import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import sirv from 'sirv';
import { createApi } from './api';

const app = sirv('dist', {
  single: true,
  setHeaders(res, path) {
    if (path === '/favicon.ico') res.setHeader('Content-Type', 'image/x-icon');
  },
});
if (existsSync('.env')) process.loadEnvFile('.env');
const api = createApi();
const port = Number(process.env.PORT || 3000);
createServer((req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  );
  api(req, res, () => app(req, res));
}).listen(port, process.env.HOST || '127.0.0.1', () => console.log('Poker Night · porta ' + port));
