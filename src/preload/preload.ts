import { contextBridge, ipcRenderer } from 'electron';

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // Renderer to Main
  saveContent: (content: string, action: string) => {
    ipcRenderer.send('file:saveContent', { content, action });
  },

  // Main to Renderer (listeners)
  onFileNew: (callback: () => void) => {
    ipcRenderer.on('file:new', () => callback());
  },

  onFileOpened: (callback: (data: { path: string; content: string }) => void) => {
    ipcRenderer.on('file:opened', (_event, data) => callback(data));
  },

  onRequestContent: (callback: (action: string) => void) => {
    ipcRenderer.on('file:requestContent', (_event, action) => callback(action));
  },

  onFileSaved: (callback: (path: string) => void) => {
    ipcRenderer.on('file:saved', (_event, path) => callback(path));
  }
});

// TypeScript declaration for window.electronAPI
declare global {
  interface Window {
    electronAPI: {
      saveContent: (content: string, action: string) => void;
      onFileNew: (callback: () => void) => void;
      onFileOpened: (callback: (data: { path: string; content: string }) => void) => void;
      onRequestContent: (callback: (action: string) => void) => void;
      onFileSaved: (callback: (path: string) => void) => void;
    };
  }
}
