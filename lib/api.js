import { readdir, stat, readFile, writeFile, mkdir, rm, rename } from 'node:fs/promises';
import { join, basename } from 'node:path';
import { safePath, safePathReal } from './security.js';
import { getMimeType } from './mime.js';

// ── Helpers ──────────────────────────────────────────────────────────

function jsonResponse(res, statusCode, data) {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function errorResponse(res, err) {
  const status = err.statusCode || 500;
  const message = err.message || 'Internal server error';
  jsonResponse(res, status, { error: message });
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function parseRawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function parseMultipart(rawBody, boundary) {
  const files = [];
  const boundaryBuf = Buffer.from('--' + boundary);
  const endBuf = Buffer.from('--' + boundary + '--');

  // Split body on boundary
  let start = 0;
  const parts = [];

  while (true) {
    const idx = rawBody.indexOf(boundaryBuf, start);
    if (idx === -1) break;
    if (start > 0) {
      // The data between previous boundary end and this boundary start
      parts.push(rawBody.subarray(start, idx));
    }
    start = idx + boundaryBuf.length;
    // Skip \r\n after boundary
    if (rawBody[start] === 0x0d && rawBody[start + 1] === 0x0a) {
      start += 2;
    } else if (rawBody[start] === 0x2d && rawBody[start + 1] === 0x2d) {
      // End boundary --
      break;
    }
  }

  for (const part of parts) {
    // Find header/body separator (\r\n\r\n)
    const sepIdx = part.indexOf('\r\n\r\n');
    if (sepIdx === -1) continue;

    const headerStr = part.subarray(0, sepIdx).toString('utf8');
    // Body is between separator and trailing \r\n
    let body = part.subarray(sepIdx + 4);
    // Remove trailing \r\n
    if (body.length >= 2 && body[body.length - 2] === 0x0d && body[body.length - 1] === 0x0a) {
      body = body.subarray(0, body.length - 2);
    }

    // Extract filename from Content-Disposition
    const match = headerStr.match(/filename="([^"]+)"/);
    if (!match) continue;

    files.push({ filename: match[1], data: body });
  }

  return files;
}

function isBinary(buffer) {
  const check = buffer.subarray(0, 8192);
  for (let i = 0; i < check.length; i++) {
    if (check[i] === 0) return true;
  }
  return false;
}

// ── Handlers ─────────────────────────────────────────────────────────

async function handleList(req, res, rootDir, params) {
  const userPath = params.get('path') || '/';
  const absPath = await safePathReal(rootDir, userPath);
  const s = await stat(absPath);
  if (!s.isDirectory()) {
    throw Object.assign(new Error('Not a directory'), { statusCode: 400 });
  }
  const entries = await readdir(absPath, { withFileTypes: true });

  const result = await Promise.all(
    entries.map(async (entry) => {
      const fullPath = join(absPath, entry.name);
      try {
        const s = await stat(fullPath);
        return {
          name: entry.name,
          type: entry.isDirectory() ? 'directory' : 'file',
          size: s.size,
          modified: s.mtime.toISOString(),
        };
      } catch {
        return {
          name: entry.name,
          type: entry.isDirectory() ? 'directory' : 'file',
          size: 0,
          modified: null,
        };
      }
    })
  );

  // Sort: directories first, then alphabetical
  result.sort((a, b) => {
    if (a.type !== b.type) return a.type === 'directory' ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  jsonResponse(res, 200, result);
}

async function handleRead(req, res, rootDir, params) {
  const userPath = params.get('path') || '/';
  const absPath = await safePathReal(rootDir, userPath);
  const s = await stat(absPath);
  const buffer = await readFile(absPath);
  const binary = isBinary(buffer);

  jsonResponse(res, 200, {
    content: binary ? '' : buffer.toString('utf8'),
    size: s.size,
    modified: s.mtime.toISOString(),
    binary,
  });
}

async function handleDownload(req, res, rootDir, params) {
  const userPath = params.get('path') || '/';
  const absPath = await safePathReal(rootDir, userPath);
  const s = await stat(absPath);
  const buffer = await readFile(absPath);
  const mime = getMimeType(absPath);
  const filename = basename(absPath);
  res.writeHead(200, {
    'Content-Type': mime,
    'Content-Length': s.size,
    'Content-Disposition': `attachment; filename="${filename}"`,
  });
  res.end(buffer);
}

async function handleWrite(req, res, rootDir, params) {
  const userPath = params.get('path') || '/';
  const absPath = await safePathReal(rootDir, userPath);
  const body = JSON.parse(await parseBody(req));
  if (typeof body.content !== 'string') {
    throw Object.assign(new Error('Missing content field'), { statusCode: 400 });
  }
  await writeFile(absPath, body.content, 'utf8');
  jsonResponse(res, 200, { ok: true });
}

async function handleMkdir(req, res, rootDir, params) {
  const userPath = params.get('path') || '/';
  const absPath = safePath(rootDir, userPath);
  await mkdir(absPath, { recursive: true });
  jsonResponse(res, 200, { ok: true });
}

async function handleCreate(req, res, rootDir, params) {
  const userPath = params.get('path') || '/';
  const absPath = safePath(rootDir, userPath);
  let content = '';
  const rawBody = await parseBody(req);
  if (rawBody) {
    try {
      const body = JSON.parse(rawBody);
      if (typeof body.content === 'string') content = body.content;
    } catch {
      // empty body is fine
    }
  }
  await writeFile(absPath, content, 'utf8');
  jsonResponse(res, 201, { ok: true });
}

async function handleDelete(req, res, rootDir, params) {
  const userPath = params.get('path') || '/';
  const absPath = await safePathReal(rootDir, userPath);
  await rm(absPath, { recursive: true });
  jsonResponse(res, 200, { ok: true });
}

async function handleUpload(req, res, rootDir, params) {
  const userPath = params.get('path') || '/';
  const absPath = await safePathReal(rootDir, userPath);

  const contentType = req.headers['content-type'] || '';
  const boundaryMatch = contentType.match(/boundary=(.+)/);
  if (!boundaryMatch) {
    throw Object.assign(new Error('Missing multipart boundary'), { statusCode: 400 });
  }

  const rawBody = await parseRawBody(req);
  const files = parseMultipart(rawBody, boundaryMatch[1]);

  if (files.length === 0) {
    throw Object.assign(new Error('No files found in upload'), { statusCode: 400 });
  }

  const uploaded = [];
  for (const file of files) {
    const filePath = safePath(rootDir, join(userPath, file.filename));
    await writeFile(filePath, file.data);
    uploaded.push(file.filename);
  }

  jsonResponse(res, 200, { ok: true, files: uploaded });
}

async function handleRename(req, res, rootDir, params) {
  const userPath = params.get('path') || '/';
  const absPath = await safePathReal(rootDir, userPath);
  const body = JSON.parse(await parseBody(req));
  if (typeof body.newPath !== 'string') {
    throw Object.assign(new Error('Missing newPath field'), { statusCode: 400 });
  }
  const newAbs = safePath(rootDir, body.newPath);
  await rename(absPath, newAbs);
  jsonResponse(res, 200, { ok: true });
}

// ── Route dispatcher ─────────────────────────────────────────────────

const routes = {
  'GET /api/list': handleList,
  'GET /api/read': handleRead,
  'GET /api/download': handleDownload,
  'PUT /api/write': handleWrite,
  'POST /api/mkdir': handleMkdir,
  'POST /api/create': handleCreate,
  'DELETE /api/delete': handleDelete,
  'POST /api/upload': handleUpload,
  'POST /api/rename': handleRename,
};

export async function handleApi(req, res, rootDir, pathname, params) {
  const key = `${req.method} ${pathname}`;
  const handler = routes[key];
  if (!handler) {
    jsonResponse(res, 404, { error: 'Not found' });
    return;
  }

  try {
    await handler(req, res, rootDir, params);
  } catch (err) {
    errorResponse(res, err);
  }
}
