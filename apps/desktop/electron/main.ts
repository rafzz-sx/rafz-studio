import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  nativeImage,
  shell,
  Tray,
} from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import type { CatalogApp, TransferProgress } from '@rafz/shared';
import type { LauncherSettings, SelfUpdateStatus } from './ipc/types';
import { CatalogService } from './services/catalogService';
import { DownloadService } from './services/downloadService';
import { computeFileSha256 } from './services/hashService';
import { InstallerService } from './services/installerService';
import {
  isExecutableRunning,
  killExecutable,
  launchExecutable,
} from './services/processService';
import { SelfUpdaterService } from './services/selfUpdater';
import { createWindowsDesktopShortcut } from './services/shortcutService';
import { StorageService } from './services/storageService';

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let isQuitting = false;

const hasSingleInstanceLock = app.requestSingleInstanceLock();
if (!hasSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

const storage = new StorageService();
const catalogService = new CatalogService(storage);
const downloadService = new DownloadService();

function sendToRenderer(channel: string, payload?: unknown): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, payload);
  }
}

const installer = new InstallerService(
  storage,
  downloadService,
  (progress: TransferProgress) => sendToRenderer('transfer:progress', progress),
);

const selfUpdater = new SelfUpdaterService(
  catalogService,
  downloadService,
  storage,
  () => {
    isQuitting = true;
  },
  (status: SelfUpdateStatus) => sendToRenderer('updater:status', status),
);

function getIconPath(): string {
  const packagedPath = path.join(process.resourcesPath, 'build', 'icon.png');
  if (fs.existsSync(packagedPath)) return packagedPath;
  return path.join(__dirname, '..', 'build', 'icon.png');
}

function createTray(): void {
  const iconPath = getIconPath();
  const icon = fs.existsSync(iconPath)
    ? nativeImage.createFromPath(iconPath).resize({ width: 18, height: 18 })
    : nativeImage.createEmpty();

  tray = new Tray(icon);
  tray.setToolTip('Rafz Studio');

  const menu = Menu.buildFromTemplate([
    {
      label: 'Abrir Rafz Studio',
      click: () => {
        mainWindow?.show();
        mainWindow?.focus();
      },
    },
    {
      label: 'Dev Release Helper',
      click: () => {
        mainWindow?.show();
        mainWindow?.focus();
        sendToRenderer('ui:open-dev-helper');
      },
    },
    { type: 'separator' },
    {
      label: 'Encerrar',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(menu);
  tray.on('click', () => {
    if (!mainWindow) return;
    if (mainWindow.isVisible()) {
      mainWindow.focus();
    } else {
      mainWindow.show();
      mainWindow.focus();
    }
  });
  tray.on('double-click', () => {
    mainWindow?.show();
    mainWindow?.focus();
  });
}

function createMainWindow(): void {
  const iconPath = getIconPath();

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 980,
    minHeight: 640,
    frame: false,
    show: false,
    backgroundColor: '#08090C',
    title: 'Rafz Studio',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.on('maximize', () => sendToRenderer('window:maximized-changed', true));
  mainWindow.on('unmaximize', () => sendToRenderer('window:maximized-changed', false));

  // Window-scoped Ctrl+Shift+D shortcut (never hijacks global OS shortcuts!)
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (
      input.type === 'keyDown' &&
      (input.control || input.meta) &&
      input.shift &&
      input.key.toLowerCase() === 'd'
    ) {
      event.preventDefault();
      sendToRenderer('ui:open-dev-helper');
    }
  });

  mainWindow.on('close', (event) => {
    const { minimizeToTray } = storage.getSettings();
    if (!isQuitting && minimizeToTray) {
      event.preventDefault();
      mainWindow?.hide();
    }
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }
}

function registerIpcHandlers(): void {
  ipcMain.handle('window:minimize', () => mainWindow?.minimize());
  ipcMain.handle('window:toggle-maximize', () => {
    if (!mainWindow) return false;
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
      return false;
    }
    mainWindow.maximize();
    return true;
  });
  ipcMain.handle('window:is-maximized', () => mainWindow?.isMaximized() ?? false);
  ipcMain.handle('window:close', () => {
    const { minimizeToTray } = storage.getSettings();
    if (minimizeToTray) {
      mainWindow?.hide();
    } else {
      isQuitting = true;
      mainWindow?.close();
    }
  });

  ipcMain.handle('settings:get', () => storage.getSettings());
  ipcMain.handle('settings:update', (_e, partial: Partial<LauncherSettings>) =>
    storage.updateSettings(partial),
  );
  ipcMain.handle('catalog:fetch', () => catalogService.fetchCatalog());
  ipcMain.handle('apps:installed', () => storage.getInstalledApps());

  ipcMain.handle('process:is-running', (_e, exeName: string) =>
    isExecutableRunning(exeName),
  );
  ipcMain.handle('process:kill', (_e, exeName: string) => killExecutable(exeName));

  ipcMain.handle('apps:launch', async (_e, appEntry: CatalogApp) => {
    const record = storage.getInstalledApps()[appEntry.id];
    const artifact = appEntry.platforms.windows;
    const exePath =
      record?.executablePath ??
      (artifact
        ? path.join(storage.getAppInstallDir(appEntry.id), artifact.executableRelativePath)
        : '');
    return launchExecutable(exePath);
  });

  ipcMain.handle('apps:install-or-update', (_e, appEntry: CatalogApp) =>
    installer.installOrUpdate(appEntry),
  );
  ipcMain.handle('apps:pause-download', (_e, appId: string) => installer.pause(appId));
  ipcMain.handle('apps:cancel-download', (_e, appId: string) => installer.cancel(appId));
  ipcMain.handle('apps:uninstall', (_e, appEntry: CatalogApp) =>
    installer.uninstall(appEntry),
  );
  ipcMain.handle('apps:repair', (_e, appEntry: CatalogApp) => installer.repair(appEntry));

  ipcMain.handle('shell:create-shortcut', (_e, appEntry: CatalogApp) => {
    const record = storage.getInstalledApps()[appEntry.id];
    const artifact = appEntry.platforms.windows;
    const exePath =
      record?.executablePath ??
      (artifact
        ? path.join(storage.getAppInstallDir(appEntry.id), artifact.executableRelativePath)
        : '');
    return createWindowsDesktopShortcut(appEntry, exePath);
  });

  ipcMain.handle('shell:open-folder', async (_e, appId: string) => {
    const installDir = storage.getAppInstallDir(appId);
    fs.mkdirSync(installDir, { recursive: true });
    const err = await shell.openPath(installDir);
    return err ? { ok: false, message: err } : { ok: true };
  });

  ipcMain.handle('dev:select-package', async () => {
    const result = await dialog.showOpenDialog({
      title: 'Selecionar pacote (.zip ou .apk)',
      properties: ['openFile'],
      filters: [{ name: 'Pacotes Rafz Studio', extensions: ['zip', 'apk'] }],
    });
    if (result.canceled || result.filePaths.length === 0) return null;
    const filePath = result.filePaths[0];
    const { sha256, fileSizeBytes } = await computeFileSha256(filePath);
    return {
      filePath,
      fileName: path.basename(filePath),
      fileSizeBytes,
      sha256,
    };
  });

  ipcMain.handle('dev:hash-file', async (_e, filePath: string) => {
    const { sha256, fileSizeBytes } = await computeFileSha256(filePath);
    return {
      filePath,
      fileName: path.basename(filePath),
      fileSizeBytes,
      sha256,
    };
  });

  ipcMain.handle('updater:version', () => selfUpdater.getCurrentVersion());
  ipcMain.handle('updater:check', () => selfUpdater.check());
  ipcMain.handle('updater:install', () => selfUpdater.downloadAndInstall());
}

if (hasSingleInstanceLock) {
  app.whenReady().then(() => {
    storage.ensureWorkspaceDirs();
    registerIpcHandlers();
    createMainWindow();
    createTray();
  });

  app.on('before-quit', () => {
    isQuitting = true;
    tray?.destroy();
    tray = null;
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin' && isQuitting) {
      app.quit();
    }
  });
}
