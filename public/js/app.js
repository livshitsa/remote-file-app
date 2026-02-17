import { listDir, readFile } from './api-client.js';
import { renderExplorer } from './explorer.js';
import { renderEditor } from './editor.js';
import { initUpload, triggerUpload } from './upload.js';
import { promptNewFile, promptNewFolder } from './dialogs.js';

let currentPath = '/';

export function navigateTo(path) {
  if (!path.startsWith('/')) path = '/' + path;
  currentPath = path;
  history.pushState(null, '', path);
  render();
}

function renderBreadcrumb(path) {
  const breadcrumb = document.getElementById('breadcrumb');
  const parts = path.split('/').filter(Boolean);
  let html = '<a href="/" data-nav="/">~</a>';

  let accumulated = '';
  for (const part of parts) {
    accumulated += '/' + part;
    html += `<span class="separator">/</span><a href="${accumulated}" data-nav="${accumulated}">${part}</a>`;
  }

  breadcrumb.innerHTML = html;

  breadcrumb.querySelectorAll('a[data-nav]').forEach(a => {
    a.addEventListener('click', (e) => {
      e.preventDefault();
      navigateTo(a.dataset.nav);
    });
  });
}

function looksLikeFile(path) {
  const last = path.split('/').filter(Boolean).pop();
  if (!last) return false;
  const dotIndex = last.lastIndexOf('.');
  return dotIndex > 0 && dotIndex < last.length - 1;
}

function setViewMode(mode) {
  // mode: 'dir' or 'editor'
  document.querySelectorAll('.dir-action').forEach(el => {
    el.style.display = mode === 'dir' ? '' : 'none';
  });
  const saveBtn = document.getElementById('btn-save');
  if (saveBtn && mode === 'dir') saveBtn.remove();
}

async function render() {
  const path = currentPath;
  const app = document.getElementById('app');
  renderBreadcrumb(path);

  if (looksLikeFile(path)) {
    try {
      const data = await readFile(path);
      setViewMode('editor');
      renderEditor(data.content, path, data);
      return;
    } catch {
      // Fall through to try as directory
    }
  }

  try {
    const entries = await listDir(path);
    setViewMode('dir');
    renderExplorer(entries, path);
  } catch {
    try {
      const data = await readFile(path);
      setViewMode('editor');
      renderEditor(data.content, path, data);
    } catch (err) {
      setViewMode('dir');
      app.innerHTML = `<div class="binary-notice"><p>Error: ${err.message}</p></div>`;
    }
  }
}

function getCurrentPath() {
  return currentPath;
}

function refresh() {
  render();
}

// Initialize
window.addEventListener('popstate', () => {
  currentPath = window.location.pathname || '/';
  render();
});

// Toolbar buttons
document.getElementById('btn-new-file').addEventListener('click', () => {
  promptNewFile(currentPath);
});

document.getElementById('btn-new-folder').addEventListener('click', () => {
  promptNewFolder(currentPath);
});

document.getElementById('btn-upload').addEventListener('click', () => {
  triggerUpload(currentPath, refresh);
});

// Drag-and-drop
initUpload(getCurrentPath, refresh);

// Initial render
currentPath = window.location.pathname || '/';
render();
