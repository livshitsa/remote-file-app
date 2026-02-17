# Plan: Web-Based File Explorer & Editor CLI

## Context
Build `remote-file-app` — a CLI tool that serves a directory with a web UI for browsing, editing, uploading, and managing files. Inspired by Vercel's `serve` (read-only directory listing), but extended with a CodeMirror 6 editor, markdown preview, and full file management (create, delete, upload, rename).

## Tech Decisions
- **Zero runtime dependencies** — Node.js 18+ built-ins only (`node:http`, `node:fs`, `node:util/parseArgs`)
- **No build step** — vanilla JS ES modules served directly
- **CodeMirror 6 from CDN** via `<script type="importmap">` pointing to esm.sh (with `*` prefix to externalize deps)
- **Markdown preview** via `marked@15` from esm.sh
- **Static asset prefix `/~/`** to avoid collision with served file paths

## Project Structure
```
remote-file-app/
  package.json
  bin/cli.js              # CLI entry point (parseArgs, starts server)
  lib/
    server.js             # HTTP server, route dispatch (/api/, /~/, SPA fallback)
    api.js                # REST handlers + multipart parser
    security.js           # Path traversal prevention (resolve + realpath checks)
    mime.js               # Extension → MIME type map
  public/
    index.html            # SPA shell with import map for CodeMirror + marked
    css/style.css         # Clean minimal styling (serve-inspired)
    js/
      app.js              # SPA router (History API), view switching
      explorer.js         # Directory listing table component
      editor.js           # CodeMirror 6 wrapper with lazy language loading
      preview.js          # Markdown live preview (debounced marked.parse)
      upload.js           # Drag-and-drop + button upload
      dialogs.js          # Modal prompts for create/rename
      api-client.js       # Fetch wrapper for all REST calls
```

## API Endpoints
| Method | Path | Purpose |
|--------|------|---------|
| GET | `/api/list?path=` | List directory entries (name, type, size, modified) |
| GET | `/api/read?path=` | Read file content (returns `{content, size, modified, binary}`) |
| PUT | `/api/write?path=` | Save file content `{content}` |
| POST | `/api/mkdir?path=` | Create directory |
| POST | `/api/create?path=` | Create file (optional `{content}`) |
| DELETE | `/api/delete?path=` | Delete file or folder (recursive) |
| POST | `/api/upload?path=` | Upload files (multipart/form-data) |
| POST | `/api/rename?path=` | Rename/move `{newPath}` |

## Security
- `safePath(rootDir, userPath)` — resolve + relative check, reject `..` escapes
- `safePathReal()` — additionally resolves symlinks, rejects if real path escapes root
- Reject null bytes, control chars in filenames
- Binary file detection (scan first 8KB for null bytes) → show download link, not editor

## Frontend Architecture
- **SPA routing**: URL path = file path. History API pushState/popstate.
- **View detection**: Call `/api/list` first. If directory → render explorer. If error → call `/api/read` → render editor.
- **Editor**: CodeMirror 6 with `basicSetup`. Languages loaded lazily per extension (js, ts, json, yaml, md, py, html, css). Ctrl/Cmd+S to save.
- **Markdown**: Split pane — editor left, `marked.parse()` preview right, debounced at 150ms.
- **Upload**: Drag-and-drop overlay on entire page + upload button. FormData POST.
- **Dialogs**: Lightweight modal for new file/folder name input.

## CLI
```
Usage: remote-file-app [directory] [options]
  -p, --port <number>   Port (default: 3000)
  --cors                Enable CORS
  -h, --help            Show help
  -v, --version         Show version
```

## Implementation Order
1. `package.json` — project metadata, bin field
2. `lib/security.js` — path safety (foundational)
3. `lib/mime.js` — MIME type map
4. `lib/api.js` — REST handlers + multipart parser
5. `lib/server.js` — HTTP server, routing, static serving
6. `bin/cli.js` — CLI argument parsing
7. `public/index.html` — SPA shell + import map
8. `public/css/style.css` — all styles
9. `public/js/api-client.js` — fetch wrapper
10. `public/js/app.js` — SPA router
11. `public/js/explorer.js` — directory listing
12. `public/js/editor.js` — CodeMirror integration
13. `public/js/preview.js` — markdown preview
14. `public/js/upload.js` — drag-and-drop upload
15. `public/js/dialogs.js` — modal prompts

## Verification
1. `node bin/cli.js .` — should start server on port 3000
2. Browse `http://localhost:3000` — see directory listing
3. Click a `.js` file — CodeMirror editor with syntax highlighting
4. Click a `.md` file — split pane with live preview
5. Ctrl+S in editor — file saved to disk
6. Drag file onto browser — upload completes, listing refreshes
7. Click "New File" / "New Folder" — modal, creation works
8. Click delete icon — file removed after confirmation
9. Test path traversal: `curl localhost:3000/api/read?path=../../etc/passwd` → rejected
