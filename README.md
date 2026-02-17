# remote-file-app

A zero-dependency CLI tool that serves any directory with a web UI for browsing, editing, uploading, and managing files.

## Features

- **File Explorer** — Browse directories with a clean, minimal UI
- **Code Editor** — CodeMirror 6 with syntax highlighting for JS, TS, HTML, CSS, JSON, Python, YAML, and Markdown
- **Markdown Preview** — Live split-pane editor with rendered preview
- **File Management** — Create, rename, delete files and folders
- **Upload** — Drag-and-drop or button-based file upload
- **Binary Detection** — Auto-detects binary files and offers download
- **Zero Dependencies** — Node.js 18+ built-ins only, no `npm install` needed

## Quick Start

```bash
npx github:livshitsa/remote-file-app
```

Or clone and run:

```bash
git clone https://github.com/livshitsa/remote-file-app.git
node remote-file-app/bin/cli.js .
```

Then open [http://localhost:3000](http://localhost:3000)

## Usage

```
Usage: remote-file-app [directory] [options]

Arguments:
  directory          Directory to serve (default: ".")

Options:
  -p, --port <num>   Port number (default: 3000)
  --cors             Enable CORS headers
  -h, --help         Show help
  -v, --version      Show version
```

### Examples

```bash
# Serve current directory on port 3000
remote-file-app

# Serve a specific directory on port 8080
remote-file-app ~/projects -p 8080

# Enable CORS for API access from other origins
remote-file-app . --cors
```

## API Endpoints

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/api/list?path=` | List directory entries |
| GET | `/api/read?path=` | Read file content |
| GET | `/api/download?path=` | Download raw file |
| PUT | `/api/write?path=` | Save file content |
| POST | `/api/create?path=` | Create new file |
| POST | `/api/mkdir?path=` | Create directory |
| DELETE | `/api/delete?path=` | Delete file or folder |
| POST | `/api/upload?path=` | Upload files (multipart) |
| POST | `/api/rename?path=` | Rename or move |

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Cmd/Ctrl + S` | Save file |
| `Tab` | Indent |
| `Shift + Tab` | Dedent |

## Architecture

```
remote-file-app/
  bin/cli.js              # CLI entry point
  lib/
    server.js             # HTTP server, route dispatch
    api.js                # REST handlers + multipart parser
    security.js           # Path traversal prevention
    mime.js               # MIME type mapping
  public/
    index.html            # SPA shell with CodeMirror import map
    css/style.css         # Styles
    js/
      app.js              # SPA router (History API)
      explorer.js         # Directory listing
      editor.js           # CodeMirror 6 wrapper
      preview.js          # Markdown live preview
      upload.js           # Drag-and-drop upload
      dialogs.js          # Modal prompts
      api-client.js       # Fetch wrapper
```

## Security

- Path traversal protection with symlink resolution
- Null byte and control character rejection
- All file operations restricted to the served directory

## Requirements

Node.js 18 or later. No other dependencies.

## License

MIT
