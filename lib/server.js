import { createServer as httpCreateServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleApi } from './api.js';
import { getMimeType } from './mime.js';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const PUBLIC_DIR = join(__dirname, '..', 'public');

async function serveStatic(res, filePath) {
  try {
    const s = await stat(filePath);
    if (!s.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not found');
      return;
    }
    const data = await readFile(filePath);
    const mime = getMimeType(filePath);
    res.writeHead(200, {
      'Content-Type': mime,
      'Content-Length': data.length,
      'Cache-Control': 'no-cache',
    });
    res.end(data);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found');
  }
}

async function serveSPA(res) {
  try {
    const indexPath = join(PUBLIC_DIR, 'index.html');
    const data = await readFile(indexPath);
    res.writeHead(200, {
      'Content-Type': 'text/html',
      'Content-Length': data.length,
    });
    res.end(data);
  } catch {
    res.writeHead(500, { 'Content-Type': 'text/plain' });
    res.end('index.html not found');
  }
}

export function createServer(rootDir, options = {}) {
  const { cors = false } = options;

  const server = httpCreateServer(async (req, res) => {
    // CORS headers
    if (cors) {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
      }
    }

    const url = new URL(req.url, `http://${req.headers.host}`);
    const pathname = url.pathname;
    const params = url.searchParams;

    try {
      if (pathname.startsWith('/api/')) {
        await handleApi(req, res, rootDir, pathname, params);
      } else if (pathname.startsWith('/~/')) {
        const relativePath = pathname.slice(3); // strip /~/
        const filePath = join(PUBLIC_DIR, relativePath);
        await serveStatic(res, filePath);
      } else {
        await serveSPA(res);
      }
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Internal server error' }));
    }
  });

  return server;
}
