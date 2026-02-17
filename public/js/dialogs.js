import { createFile, createDir, renameItem } from './api-client.js';
import { navigateTo } from './app.js';

function showModal(title, defaultValue, onConfirm) {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `<div class="modal-box">
    <h3>${title}</h3>
    <input type="text" id="modal-input" value="${defaultValue || ''}" autocomplete="off" />
    <div class="modal-actions">
      <button class="btn" id="modal-cancel">Cancel</button>
      <button class="btn" id="modal-ok">OK</button>
    </div>
  </div>`;
  document.body.appendChild(overlay);

  const input = overlay.querySelector('#modal-input');
  const okBtn = overlay.querySelector('#modal-ok');
  const cancelBtn = overlay.querySelector('#modal-cancel');

  input.focus();
  input.select();

  function close() {
    overlay.remove();
  }

  function confirm() {
    const value = input.value.trim();
    if (!value) return;
    close();
    onConfirm(value);
  }

  okBtn.addEventListener('click', confirm);
  cancelBtn.addEventListener('click', close);

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') confirm();
    if (e.key === 'Escape') close();
  });
}

function joinPath(base, name) {
  if (base === '/' || base === '') return '/' + name;
  return base.replace(/\/$/, '') + '/' + name;
}

export function promptNewFile(currentPath) {
  showModal('New File', '', async (name) => {
    const filePath = joinPath(currentPath, name);
    try {
      await createFile(filePath);
      navigateTo(filePath);
    } catch (err) {
      alert('Failed to create file: ' + err.message);
    }
  });
}

export function promptNewFolder(currentPath) {
  showModal('New Folder', '', async (name) => {
    const dirPath = joinPath(currentPath, name);
    try {
      await createDir(dirPath);
      navigateTo(currentPath);
    } catch (err) {
      alert('Failed to create folder: ' + err.message);
    }
  });
}

export function promptRename(currentPath, oldName) {
  showModal('Rename', oldName, async (newName) => {
    const oldPath = joinPath(currentPath, oldName);
    const newPath = joinPath(currentPath, newName);
    try {
      await renameItem(oldPath, newPath);
      navigateTo(currentPath);
    } catch (err) {
      alert('Rename failed: ' + err.message);
    }
  });
}
