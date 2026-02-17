import { writeFile } from './api-client.js';
import { showSaveIndicator } from './editor.js';

function debounce(fn, ms) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}

export async function renderMarkdownEditor(content, filePath) {
  const app = document.getElementById('app');
  app.innerHTML = `<div class="split-pane">
    <div class="editor-pane"><div id="editor-mount"></div></div>
    <div class="preview-pane" id="preview-mount"></div>
  </div>`;

  const { marked } = await import('marked');
  const { basicSetup } = await import('codemirror');
  const { EditorView, keymap } = await import('@codemirror/view');
  const { EditorState } = await import('@codemirror/state');
  const { indentWithTab } = await import('@codemirror/commands');

  const previewEl = document.getElementById('preview-mount');

  // Initial render
  previewEl.innerHTML = marked.parse(content);

  const updatePreview = debounce((text) => {
    previewEl.innerHTML = marked.parse(text);
  }, 150);

  const extensions = [
    basicSetup,
    EditorView.lineWrapping,
    keymap.of([indentWithTab, {
      key: 'Mod-s',
      run(view) {
        const text = view.state.doc.toString();
        writeFile(filePath, text)
          .then(() => showSaveIndicator())
          .catch(err => alert('Save failed: ' + err.message));
        return true;
      }
    }]),
    EditorView.domEventHandlers({
      keydown(event) {
        if ((event.ctrlKey || event.metaKey) && event.key === 's') {
          event.preventDefault();
        }
      }
    }),
    EditorView.updateListener.of((update) => {
      if (update.docChanged) {
        updatePreview(update.state.doc.toString());
      }
    }),
  ];

  // Try loading markdown language
  try {
    const { markdown } = await import('@codemirror/lang-markdown');
    extensions.splice(1, 0, markdown());
  } catch {}

  const state = EditorState.create({
    doc: content,
    extensions,
  });

  const view = new EditorView({
    state,
    parent: document.getElementById('editor-mount'),
  });

  // Add save button to toolbar
  const actions = document.querySelector('.toolbar-actions');
  const existing = document.getElementById('btn-save');
  if (existing) existing.remove();

  const btn = document.createElement('button');
  btn.id = 'btn-save';
  btn.className = 'btn btn-save';
  btn.textContent = 'Save';
  btn.addEventListener('click', () => {
    const text = view.state.doc.toString();
    writeFile(filePath, text)
      .then(() => showSaveIndicator())
      .catch(err => alert('Save failed: ' + err.message));
  });
  actions.prepend(btn);
}
