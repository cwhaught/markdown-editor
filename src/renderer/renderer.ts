const editor = document.getElementById('editor') as HTMLTextAreaElement;
const preview = document.getElementById('preview') as HTMLDivElement;
const statusElement = document.getElementById('status') as HTMLSpanElement;
const filepathElement = document.getElementById('filepath') as HTMLSpanElement;

// Escape HTML to prevent XSS attacks
function escapeHtml(text: string): string {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// Simple markdown parser (you can use marked.js for production)
function parseMarkdown(text: string): string {
  // First escape any HTML to prevent XSS
  const escaped = escapeHtml(text);

  return escaped
    .replace(/^### (.*$)/gim, '<h3>$1</h3>')
    .replace(/^## (.*$)/gim, '<h2>$1</h2>')
    .replace(/^# (.*$)/gim, '<h1>$1</h1>')
    .replace(/\*\*(.*?)\*\*/gim, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/gim, '<em>$1</em>')
    .replace(/\n/gim, '<br>');
}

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
