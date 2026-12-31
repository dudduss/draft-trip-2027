// Local preview: npm start. Places are kept in memory and vanish when you stop it.
process.env.STORE ??= 'memory';
import http from 'node:http';
import { readFile } from 'node:fs/promises';

const api = {
  '/api/search': (await import('./api/search.js')).default,
  '/api/places': (await import('./api/places.js')).default,
};
const files = { '/': ['index.html', 'text/html; charset=utf-8'], '/map.json': ['map.json', 'application/json'] };
const port = process.env.PORT ?? 3000;

http.createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://x');
  if (api[pathname]) return api[pathname](req, res);
  const file = files[pathname];
  if (!file) { res.statusCode = 404; return res.end('Not found'); }
  res.setHeader('Content-Type', file[1]);
  res.end(await readFile(new URL(`./public/${file[0]}`, import.meta.url)));
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
