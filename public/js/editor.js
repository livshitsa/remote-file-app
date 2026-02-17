import { writeFile } from './api-client.js';
import { renderMarkdownEditor } from './preview.js';

const langMap = {
  js: () => import('@codemirror/lang-javascript').then(m => m.javascript()),
  jsx: () => import('@codemirror/lang-javascript').then(m => m.javascript({ jsx: true })),
  ts: () => import('@codemirror/lang-javascript').then(m => m.javascript({ typescript: true })),
  tsx: () => import('@codemirror/lang-javascript').then(m => m.javascript({ jsx: true, typescript: true })),
  html: () => import('@codemirror/lang-html').then(m => m.html()),
  css: () => import('@codemirror/lang-css').then(m => m.css()),
  json: () => import('@codemirror/lang-json').then(m => m.json()),
  md: () => import('@codemirror/lang-markdown').then(m => m.markdown()),
  py: () => import('@codemirror/lang-python').then(m => m.python()),
  yaml: () => import('@codemirror/lang-yaml').then(m => m.yaml()),
  yml: () => import('@codemirror/lang-yaml').then(m => m.yaml()),
};

function getExt(filePath) {
  const dot = filePath.lastIndexOf('.');
  if (dot === -1) return '';
  return filePath.slice(dot + 1).toLowerCase();
}

export function showSaveIndicator() {
  let el = document.querySelector('.save-indicator');
  if (!el) {
    el = document.createElement('div');
    el.className = 'save-indicator';
    el.textContent = 'Saved';
    document.body.appendChild(el);
  }
  el.classList.add('visible');
  setTimeout(() => el.classList.remove('visible'), 1200);
}

function addSaveButton(getContent, filePath) {
  const actions = document.querySelector('.toolbar-actions');
  // Remove existing save button if any
  const existing = document.getElementById('btn-save');
  if (existing) existing.remove();

  const btn = document.createElement('button');
  btn.id = 'btn-save';
  btn.className = 'btn btn-save';
  btn.textContent = 'Save';
  btn.addEventListener('click', () => {
    const text = getContent();
    writeFile(filePath, text)
      .then(() => showSaveIndicator())
      .catch(err => alert('Save failed: ' + err.message));
  });
  actions.prepend(btn);
}

export async function renderEditor(content, filePath, data) {
  const ext = getExt(filePath);

  // Binary file
  if (data && data.binary) {
    const app = document.getElementById('app');
    app.innerHTML = `<div class="binary-notice"><p>Binary file cannot be displayed.</p><p><a href="/api/download?path=${encodeURIComponent(filePath)}">Download file</a></p></div>`;
    return;
  }

  // Markdown files get split preview
  if (ext === 'md') {
    return renderMarkdownEditor(content, filePath);
  }

  const app = document.getElementById('app');
  app.innerHTML = '<div class="editor-container"><div id="editor-mount"></div></div>';

  const { basicSetup } = await import('codemirror');
  const { EditorView, keymap } = await import('@codemirror/view');
  const { EditorState } = await import('@codemirror/state');
  const { indentWithTab } = await import('@codemirror/commands');

  const extensions = [basicSetup, EditorView.lineWrapping, keymap.of([indentWithTab])];

  // Lazy load language
  const langLoader = langMap[ext];
  if (langLoader) {
    try {
      const langExt = await langLoader();
      extensions.push(langExt);
    } catch {}
  }

  // Save keymap
  extensions.push(keymap.of([{
    key: 'Mod-s',
    run(view) {
      const text = view.state.doc.toString();
      writeFile(filePath, text)
        .then(() => showSaveIndicator())
        .catch(err => alert('Save failed: ' + err.message));
      return true;
    }
  }]));

  // Prevent default browser save
  extensions.push(EditorView.domEventHandlers({
    keydown(event) {
      if ((event.ctrlKey || event.metaKey) && event.key === 's') {
        event.preventDefault();
      }
    }
  }));

  const state = EditorState.create({
    doc: content,
    extensions,
  });

  const view = new EditorView({
    state,
    parent: document.getElementById('editor-mount'),
  });

  addSaveButton(() => view.state.doc.toString(), filePath);
}
