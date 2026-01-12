# Electron Desktop App Tutorial - Markdown Note Editor

## Project Overview
A TypeScript-based Electron app that teaches core Electron concepts through building a markdown note editor with split-pane editing and preview.

---

## Initial Setup

### Project Structure
```
markdown-notes/
├── src/
│   ├── main/
│   │   └── main.ts          # Main process
│   ├── preload/
│   │   └── preload.ts       # Preload script (security bridge)
│   └── renderer/
│       ├── index.html
│       ├── renderer.ts      # Renderer logic
│       └── styles.css
├── package.json
└── tsconfig.json
```

### Installation Commands
```bash
mkdir markdown-notes && cd markdown-notes
npm init -y
npm install --save-dev electron typescript
npm install --save-dev @types/node
```

### package.json
```json
{
  "name": "markdown-notes",
  "version": "1.0.0",
  "main": "dist/main/main.js",
  "scripts": {
    "build": "tsc",
    "start": "npm run build && electron .",
    "dev": "tsc && electron ."
  },
  "devDependencies": {
    "@types/node": "^20.0.0",
    "electron": "^28.0.0",
    "typescript": "^5.0.0"
  }
}
```

### tsconfig.json
```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "commonjs",
    "lib": ["ES2020", "DOM"],
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "resolveJsonModule": true
  },
  "include": ["src/**/*"]
}
```

---

## Core Electron Concepts

### Process Architecture
- **Main Process**: Node.js backend that creates windows, handles file operations, manages app lifecycle
- **Renderer Process**: Browser frontend that renders UI, one per window
- **Communication**: IPC (Inter-Process Communication) between processes

### Security Best Practices
- `nodeIntegration: false` - Don't give renderer full Node.js access
- `contextIsolation: true` - Isolate preload script context
- Use preload scripts to expose specific APIs securely via `contextBridge`

---

## Main Process Code

**src/main/main.ts**

```typescript
import { app, BrowserWindow, Menu, dialog, ipcMain } from 'electron';
import * as path from 'path';
import * as fs from 'fs';

let mainWindow: BrowserWindow | null = null;
let currentFilePath: string | null = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, '../preload/preload.js'),
      contextIsolation: true,
      nodeIntegration: false, // Security best practice
    }
  });

  mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));

  // Build native menu
  const menu = Menu.buildFromTemplate(getMenuTemplate());
  Menu.setApplicationMenu(menu);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function getMenuTemplate(): Electron.MenuItemConstructorOptions[] {
  return [
    {
      label: 'File',
      submenu: [
        {
          label: 'New',
          accelerator: 'CmdOrCtrl+N',
          click: () => handleNew()
        },
        {
          label: 'Open',
          accelerator: 'CmdOrCtrl+O',
          click: () => handleOpen()
        },
        {
          label: 'Save',
          accelerator: 'CmdOrCtrl+S',
          click: () => handleSave()
        },
        {
          label: 'Save As...',
          accelerator: 'CmdOrCtrl+Shift+S',
          click: () => handleSaveAs()
        },
        { type: 'separator' },
        {
          label: 'Quit',
          accelerator: 'CmdOrCtrl+Q',
          click: () => app.quit()
        }
      ]
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' }
      ]
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' }
      ]
    }
  ];
}

// IPC Handlers - Main process handles file operations
function handleNew() {
  currentFilePath = null;
  mainWindow?.webContents.send('file:new');
}

async function handleOpen() {
  const result = await dialog.showOpenDialog(mainWindow!, {
    properties: ['openFile'],
    filters: [
      { name: 'Markdown', extensions: ['md', 'markdown', 'txt'] },
      { name: 'All Files', extensions: ['*'] }
    ]
  });

  if (!result.canceled && result.filePaths.length > 0) {
    const filePath = result.filePaths[0];
    const content = fs.readFileSync(filePath, 'utf-8');
    currentFilePath = filePath;
    
    mainWindow?.webContents.send('file:opened', {
      path: filePath,
      content: content
    });
  }
}

async function handleSave() {
  if (currentFilePath) {
    // Request content from renderer
    mainWindow?.webContents.send('file:requestContent', 'save');
  } else {
    handleSaveAs();
  }
}

async function handleSaveAs() {
  mainWindow?.webContents.send('file:requestContent', 'saveAs');
}

// Listen for content from renderer to save
ipcMain.on('file:saveContent', async (event, { content, action }) => {
  if (action === 'save' && currentFilePath) {
    fs.writeFileSync(currentFilePath, content, 'utf-8');
    mainWindow?.webContents.send('file:saved', currentFilePath);
  } else if (action === 'saveAs') {
    const result = await dialog.showSaveDialog(mainWindow!, {
      filters: [
        { name: 'Markdown', extensions: ['md'] },
        { name: 'Text', extensions: ['txt'] }
      ]
    });

    if (!result.canceled && result.filePath) {
      fs.writeFileSync(result.filePath, content, 'utf-8');
      currentFilePath = result.filePath;
      mainWindow?.webContents.send('file:saved', result.filePath);
    }
  }
});

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
```

---

## Preload Script (Security Bridge)

**src/preload/preload.ts**

```typescript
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
```

---

## Renderer Process

**src/renderer/index.html**

```html
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'">
  <title>Markdown Notes</title>
  <link rel="stylesheet" href="styles.css">
</head>
<body>
  <div class="container">
    <div class="editor-pane">
      <div class="pane-header">Editor</div>
      <textarea id="editor" placeholder="Start writing..."></textarea>
    </div>
    <div class="preview-pane">
      <div class="pane-header">Preview</div>
      <div id="preview"></div>
    </div>
  </div>
  <div class="status-bar">
    <span id="status">Ready</span>
    <span id="filepath"></span>
  </div>
  <script src="renderer.js"></script>
</body>
</html>
```

**src/renderer/renderer.ts**

```typescript
const editor = document.getElementById('editor') as HTMLTextAreaElement;
const preview = document.getElementById('preview') as HTMLDivElement;
const status = document.getElementById('status') as HTMLSpanElement;
const filepath = document.getElementById('filepath') as HTMLSpanElement;

// Simple markdown parser (you can use marked.js for production)
function parseMarkdown(text: string): string {
  return text
    .replace(/^### (.*$)/gim, '<h3>$1</h3>')
    .replace(/^## (.*$)/gim, '<h2>$1</h2>')
    .replace(/^# (.*$)/gim, '<h1>$1</h1>')
    .replace(/\*\*(.*)\*\*/gim, '<strong>$1</strong>')
    .replace(/\*(.*)\*/gim, '<em>$1</em>')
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
  filepath.textContent = 'Untitled';
  status.textContent = 'New file';
});

window.electronAPI.onFileOpened((data) => {
  editor.value = data.content;
  preview.innerHTML = parseMarkdown(data.content);
  filepath.textContent = data.path;
  status.textContent = 'File opened';
});

window.electronAPI.onRequestContent((action) => {
  window.electronAPI.saveContent(editor.value, action);
});

window.electronAPI.onFileSaved((path) => {
  filepath.textContent = path;
  status.textContent = 'File saved';
});
```

**src/renderer/styles.css**

```css
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  height: 100vh;
  display: flex;
  flex-direction: column;
}

.container {
  display: flex;
  flex: 1;
  overflow: hidden;
}

.editor-pane, .preview-pane {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.editor-pane {
  border-right: 1px solid #ddd;
}

.pane-header {
  padding: 10px 15px;
  background: #f5f5f5;
  border-bottom: 1px solid #ddd;
  font-weight: 600;
}

#editor {
  flex: 1;
  padding: 20px;
  border: none;
  resize: none;
  font-family: 'Monaco', 'Courier New', monospace;
  font-size: 14px;
  line-height: 1.6;
}

#preview {
  flex: 1;
  padding: 20px;
  overflow-y: auto;
  line-height: 1.6;
}

.status-bar {
  display: flex;
  justify-content: space-between;
  padding: 5px 15px;
  background: #333;
  color: #fff;
  font-size: 12px;
}

#preview h1, #preview h2, #preview h3 {
  margin: 15px 0 10px;
}
```

---

## Running the Project

```bash
npm run dev
```

---

## Key Learning Points

1. **Process Architecture** - Main process handles file I/O and OS integration, renderer handles UI
2. **IPC Communication** - Bidirectional messaging between main and renderer processes
3. **Preload Scripts** - Secure API exposure using `contextBridge` to avoid security vulnerabilities
4. **Native Menus** - Desktop-style menus with keyboard shortcuts (File, Edit, View)
5. **File System Access** - All file operations happen in main process for security
6. **TypeScript Integration** - Full type safety across all processes

---

## JetBrains IDE Setup

**Recommended IDE**: WebStorm (or IntelliJ IDEA Ultimate)

### Setup Steps:
1. Mark `src` directory as Sources Root
2. Add npm run configuration for `dev` script
3. WebStorm auto-detects tsconfig.json
4. Use built-in terminal for npm commands

### Debugging:
- **Main Process**: Create Node.js debug config pointing to `node_modules/.bin/electron`
- **Renderer Process**: Use Chrome DevTools (Ctrl+Shift+I) or WebStorm's JavaScript debugger

---

## Next Enhancement Ideas

- Add **marked.js** library for better markdown parsing
- Implement **recent files** menu
- Add **system tray** icon for background operation
- Use **electron-store** for app settings/preferences
- Package with **electron-builder** for distribution
- Add **auto-updater** for production apps

---

## Popular Apps Built with Electron

- VS Code
- Slack
- Discord
- Figma
- Notion
- GitHub Desktop
