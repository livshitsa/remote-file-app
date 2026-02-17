import { deleteItem } from './api-client.js';
import { navigateTo } from './app.js';

function formatSize(bytes) {
  if (bytes == null) return '-';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  const now = new Date();
  const diff = now - d;
  if (diff < 60000) return 'just now';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: d.getFullYear() !== now.getFullYear() ? 'numeric' : undefined });
}

function joinPath(base, name) {
  if (base === '/' || base === '') return '/' + name;
  return base.replace(/\/$/, '') + '/' + name;
}

function parentPath(path) {
  const parts = path.replace(/\/$/, '').split('/').filter(Boolean);
  parts.pop();
  return '/' + parts.join('/');
}

export function renderExplorer(entries, currentPath) {
  const app = document.getElementById('app');

  const dirs = entries.filter(e => e.type === 'directory').sort((a, b) => a.name.localeCompare(b.name));
  const files = entries.filter(e => e.type !== 'directory').sort((a, b) => a.name.localeCompare(b.name));
  const sorted = [...dirs, ...files];

  const showParent = currentPath && currentPath !== '/';

  let html = '<table class="listing-table"><thead><tr>';
  html += '<th>Name</th><th class="size-col">Size</th><th class="modified-col">Modified</th><th class="actions-col"></th>';
  html += '</tr></thead><tbody>';

  if (showParent) {
    html += `<tr><td><div class="name-cell"><span class="icon">..</span><a href="${parentPath(currentPath)}" data-nav="${parentPath(currentPath)}">..</a></div></td><td class="size-col">-</td><td class="modified-col">-</td><td class="actions-col"></td></tr>`;
  }

  for (const entry of sorted) {
    const isDir = entry.type === 'directory';
    const icon = isDir ? '\uD83D\uDCC1' : '\uD83D\uDCC4';
    const entryPath = joinPath(currentPath, entry.name);
    const size = isDir ? '-' : formatSize(entry.size);
    const modified = formatDate(entry.modified);

    html += `<tr>`;
    html += `<td><div class="name-cell"><span class="icon">${icon}</span><a href="${entryPath}" data-nav="${entryPath}">${entry.name}</a></div></td>`;
    html += `<td class="size-col">${size}</td>`;
    html += `<td class="modified-col">${modified}</td>`;
    html += `<td class="actions-col"><button class="btn btn-small btn-danger" data-delete="${entryPath}" data-name="${entry.name}">Delete</button></td>`;
    html += `</tr>`;
  }

  html += '</tbody></table>';
  app.innerHTML = html;

  // Navigation links
  app.querySelectorAll('a[data-nav]').forEach(a => {
    a.addEventListener('click', (e) => {
      e.preventDefault();
      navigateTo(a.dataset.nav);
    });
  });

  // Delete buttons
  app.querySelectorAll('button[data-delete]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const name = btn.dataset.name;
      if (!confirm(`Delete "${name}"?`)) return;
      try {
        await deleteItem(btn.dataset.delete);
        navigateTo(currentPath);
      } catch (err) {
        alert('Delete failed: ' + err.message);
      }
    });
  });
}
