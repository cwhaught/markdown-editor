import { parseMarkdown } from './markdown-utils';

const editor = document.getElementById('editor') as HTMLTextAreaElement;
const preview = document.getElementById('preview') as HTMLDivElement;
const statusElement = document.getElementById('status') as HTMLSpanElement;
const filepathElement = document.getElementById('filepath') as HTMLSpanElement;

// Update preview as user types
editor.addEventListener('input', () => {
  preview.innerHTML = parseMarkdown(editor.value);
});

// Listen for IPC messages from main process
window.electronAPI.onFileNew(() => {
  editor.value = '';
  preview.innerHTML = '';
  filepathElement.textContent = 'Untitled';
  statusElement.textContent = 'New file';
});

window.electronAPI.onFileOpened((data) => {
  editor.value = data.content;
  preview.innerHTML = parseMarkdown(data.content);
  filepathElement.textContent = data.path;
  statusElement.textContent = 'File opened';
});

window.electronAPI.onRequestContent((action) => {
  window.electronAPI.saveContent(editor.value, action);
});

window.electronAPI.onFileSaved((path) => {
  filepathElement.textContent = path;
  statusElement.textContent = 'File saved';
});
