import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';

const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
};

const pages = new Set(['/index.html', '/styles.css', '/robots.txt', '/sitemap.xml', '/llms.txt', '/llms-full.txt', '/404.html']);
const eventSlug = '[a-z0-9]+(?:-[a-z0-9]+)*';
const eventPagePattern = new RegExp(`^/eventos/${eventSlug}/?$`);
const eventMarkdownPattern = new RegExp(`^/eventos/${eventSlug}/index\\.md$`);

export function createSiteServer({ root = 'dist', allowedHost } = {}) {
  const directory = resolve(root);
  return createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' https://fonts.googleapis.com https://cdnjs.cloudflare.com; font-src https://fonts.gstatic.com https://cdnjs.cloudflare.com; img-src 'self' data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"
    );

    const respond = (code, message) => {
      res.writeHead(code, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(req.method === 'HEAD' ? undefined : message);
    };

    if (!['GET', 'HEAD'].includes(req.method)) {
      res.setHeader('Allow', 'GET, HEAD');
      return respond(405, 'Método não permitido');
    }

    let pathname;
    try {
      pathname = decodeURIComponent(req.url.split('?')[0]);
    } catch {
      return respond(400, 'Requisição inválida');
    }

    // Health check endpoint for Docker / local development
    if (pathname === '/healthz') return respond(200, 'ok');

    const hostname = (req.headers.host || '').toLowerCase().split(':')[0];
    if (allowedHost && hostname !== allowedHost) return respond(404, 'Não encontrado');
    if (allowedHost) res.setHeader('Strict-Transport-Security', 'max-age=31536000');

    const isEventPage = eventPagePattern.test(pathname);
    const isEventMarkdown = eventMarkdownPattern.test(pathname);
    if (pathname === '/') pathname = '/index.html';
    else if (isEventPage) pathname = `${pathname.replace(/\/$/, '')}/index.html`;
    const file = resolve(directory, '.' + pathname);

    const isAllowedDir = pathname.startsWith('/assets/') || pathname.startsWith('/data/');
    if (
      (!pages.has(pathname) && !isAllowedDir && !isEventPage && !isEventMarkdown) ||
      !file.startsWith(directory + sep) ||
      !types[extname(file)] ||
      pathname.includes('..')
    ) {
      return respond(404, 'Não encontrado');
    }

    try {
      const content = await readFile(file);
      res.writeHead(200, {
        'Content-Type': types[extname(file)],
        'Content-Length': content.length,
        'Cache-Control': pathname.startsWith('/assets/')
          ? 'public, max-age=86400'
          : 'no-cache',
      });
      res.end(req.method === 'HEAD' ? undefined : content);
    } catch (error) {
      respond(['ENOENT', 'EISDIR', 'ENOTDIR'].includes(error.code) ? 404 : 500, 'Não encontrado');
    }
  });
}
