import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { once } from 'node:events';

export const fault = (status, message) => Object.assign(new Error(message), { status });
export const json = (response, value, status = 200) => response.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(value));
export async function body(request, limit = 4096) {
  if (request.headers['content-type']?.split(';')[0] !== 'application/json') throw fault(415, 'Use a JSON request.');
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > limit) throw fault(413, 'Request is too large.');
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  try { return { raw, value: JSON.parse(raw) }; } catch { throw fault(400, 'Invalid JSON.'); }
}
export function requireOrigin(request, ...origins) {
  if (!origins.includes(request.headers.origin)) throw fault(403, 'Not available to this origin.');
}
export async function asset(response, file, type) {
  const data = await readFile(new URL(`../web/${file}`, import.meta.url));
  response.writeHead(200, { 'Content-Type': type }).end(data);
}
export async function listen(port, peer, route) {
  const server = createServer(async (request, response) => {
    const origin = `http://127.0.0.1:${server.address().port}`;
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('Referrer-Policy', 'no-referrer');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Content-Security-Policy', `default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; connect-src 'self' ${peer() || ''}; img-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`);
    try {
      if (request.headers.host !== new URL(origin).host) throw fault(403, 'Use the loopback address shown at startup.');
      const path = new URL(request.url, origin).pathname;
      if (request.method === 'GET' && path === '/app.css') return await asset(response, 'app.css', 'text/css');
      if (request.method === 'GET' && path === '/workspace.css') return await asset(response, 'workspace.css', 'text/css');
      if (request.method === 'GET' && path === '/workspace-nav.js') return await asset(response, 'workspace-nav.js', 'text/javascript');
      if (request.method === 'GET' && path === '/motion.js') return await asset(response, 'motion.js', 'text/javascript');
      if (request.method === 'GET' && path === '/plain-request.js') return await asset(response, 'plain-request.js', 'text/javascript');
      if (request.method === 'GET' && path === '/favicon.svg') return await asset(response, 'favicon.svg', 'image/svg+xml');
      if (request.method === 'GET' && path === '/mark.svg') return await asset(response, 'mark.svg', 'image/svg+xml');
      await route({ request, response, path, origin });
    } catch (error) {
      if (!response.headersSent && !response.destroyed) json(response, { error: error.status ? error.message : 'The operation could not complete.' }, error.status || 500);
    }
  });
  server.listen(port, '127.0.0.1');
  await once(server, 'listening');
  return { server, origin: `http://127.0.0.1:${server.address().port}` };
}
