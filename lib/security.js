import { realpath } from 'node:fs/promises';
import { resolve, normalize } from 'node:path';

/**
 * Resolve userPath within rootDir. Throws if the result escapes rootDir
 * or contains dangerous characters.
 */
export function safePath(rootDir, userPath) {
  if (typeof userPath !== 'string') {
    throw Object.assign(new Error('Invalid path'), { statusCode: 400 });
  }

  // Reject null bytes and control characters
  if (/[\x00-\x1f]/.test(userPath)) {
    throw Object.assign(new Error('Path contains invalid characters'), { statusCode: 400 });
  }

  const root = resolve(rootDir);
  // Strip leading slashes so path.resolve treats it as relative to root
  const cleaned = userPath.replace(/^\/+/, '');
  const resolved = resolve(root, normalize(cleaned || '.'));

  // Must be within root (equal to root or a child)
  if (resolved !== root && !resolved.startsWith(root + '/')) {
    throw Object.assign(new Error('Path traversal denied'), { statusCode: 403 });
  }

  return resolved;
}

/**
 * Like safePath but also resolves symlinks. Throws if the real path escapes rootDir.
 */
export async function safePathReal(rootDir, userPath) {
  const resolved = safePath(rootDir, userPath);
  const root = resolve(rootDir);

  let real;
  try {
    real = await realpath(resolved);
  } catch {
    // If file doesn't exist yet, fall back to the resolved path
    return resolved;
  }

  if (real !== root && !real.startsWith(root + '/')) {
    throw Object.assign(new Error('Path traversal denied (symlink)'), { statusCode: 403 });
  }

  return real;
}
