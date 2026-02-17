import { uploadFiles } from './api-client.js';

let dropOverlay;

function showStatus(msg) {
  let el = document.querySelector('.upload-status');
  if (!el) {
    el = document.createElement('div');
    el.className = 'upload-status';
    document.body.appendChild(el);
  }
  el.textContent = msg;
  setTimeout(() => el.remove(), 3000);
}

export function initUpload(getCurrentPath, onRefresh) {
  dropOverlay = document.getElementById('drop-overlay');
  let dragCounter = 0;

  document.addEventListener('dragenter', (e) => {
    e.preventDefault();
    dragCounter++;
    if (dragCounter === 1) {
      dropOverlay.classList.remove('hidden');
    }
  });

  document.addEventListener('dragover', (e) => {
    e.preventDefault();
  });

  document.addEventListener('dragleave', (e) => {
    e.preventDefault();
    dragCounter--;
    if (dragCounter === 0) {
      dropOverlay.classList.add('hidden');
    }
  });

  document.addEventListener('drop', async (e) => {
    e.preventDefault();
    dragCounter = 0;
    dropOverlay.classList.add('hidden');

    const files = e.dataTransfer.files;
    if (files.length === 0) return;

    showStatus(`Uploading ${files.length} file(s)...`);
    try {
      await uploadFiles(getCurrentPath(), files);
      showStatus('Upload complete');
      onRefresh();
    } catch (err) {
      showStatus('Upload failed: ' + err.message);
    }
  });
}

export function triggerUpload(currentPath, onRefresh) {
  const input = document.createElement('input');
  input.type = 'file';
  input.multiple = true;
  input.style.display = 'none';
  document.body.appendChild(input);

  input.addEventListener('change', async () => {
    if (input.files.length === 0) return;
    showStatus(`Uploading ${input.files.length} file(s)...`);
    try {
      await uploadFiles(currentPath, input.files);
      showStatus('Upload complete');
      onRefresh();
    } catch (err) {
      showStatus('Upload failed: ' + err.message);
    }
    input.remove();
  });

  input.click();
}
