#!/usr/bin/env node

import { parseArgs } from 'node:util';
import { resolve } from 'node:path';
import { stat } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { createServer } from '../lib/server.js';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const pkg = JSON.parse(readFileSync(join(__dirname, '..', 'package.json'), 'utf8'));

const helpText = `
Usage: remote-file-app [directory] [options]

Serve a directory with a web UI for browsing, editing, uploading, and managing files.

Options:
  -p, --port <number>   Port to listen on (default: 3000)
  --cors                Enable CORS headers
  -h, --help            Show this help message
  -v, --version         Show version number
`.trim();

let parsed;
try {
  parsed = parseArgs({
    allowPositionals: true,
    options: {
      port: { type: 'string', short: 'p', default: '3000' },
      cors: { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
      version: { type: 'boolean', short: 'v', default: false },
    },
  });
} catch (err) {
  console.error(`Error: ${err.message}`);
  console.error(helpText);
  process.exit(1);
}

const { values, positionals } = parsed;

if (values.help) {
  console.log(helpText);
  process.exit(0);
}

if (values.version) {
  console.log(pkg.version);
  process.exit(0);
}

const directory = resolve(positionals[0] || '.');
const port = parseInt(values.port, 10);

if (isNaN(port) || port < 0 || port > 65535) {
  console.error('Error: Invalid port number');
  process.exit(1);
}

// Verify directory exists
try {
  const s = await stat(directory);
  if (!s.isDirectory()) {
    console.error(`Error: ${directory} is not a directory`);
    process.exit(1);
  }
} catch {
  console.error(`Error: ${directory} does not exist`);
  process.exit(1);
}

const server = createServer(directory, { cors: values.cors });

server.listen(port, () => {
  console.log(`\n  Serving ${directory}\n`);
  console.log(`  Local:  http://localhost:${port}\n`);
});
