import { contextBridge, ipcRenderer, webUtils } from 'electron';
import type { TransferProgress } from '@rafz/shared';
import type { RafzDesktopAPI, SelfUpdateStatus } from './ipc/types';

const api: RafzDesktopAPI = {
  windowMinimize: () => ipcRenderer.invoke('window:minimize'),
  windowToggleMaximize: () => ipcRenderer.invoke('window:toggle-maximize'),
  windowClose: () => ipcRenderer.invoke('window:close'),
  windowIsMaximized: () => ipcRenderer.invoke('window:is-maximized'),

  getSettings: () => ipcRenderer.invoke('settings:get'),
  updateSettings: (partial) => ipcRenderer.invoke('settings:update', partial),
  fetchCatalog: () => ipcRenderer.invoke('catalog:fetch'),
  getInstalledApps: () => ipcRenderer.invoke('apps:installed'),

  isAppRunning: (exeName) => ipcRenderer.invoke('process:is-running', exeName),
  killAppProcess: (exeName) => ipcRenderer.invoke('process:kill', exeName),
  launchApp: (app) => ipcRenderer.invoke('apps:launch', app),

  installOrUpdateApp: (app) => ipcRenderer.invoke('apps:install-or-update', app),
  pauseDownload: (appId) => ipcRenderer.invoke('apps:pause-download', appId),
  cancelDownload: (appId) => ipcRenderer.invoke('apps:cancel-download', appId),
  uninstallApp: (app) => ipcRenderer.invoke('apps:uninstall', app),
  repairApp: (app) => ipcRenderer.invoke('apps:repair', app),

  createDesktopShortcut: (app) => ipcRenderer.invoke('shell:create-shortcut', app),
  openInstallFolder: (appId) => ipcRenderer.invoke('shell:open-folder', appId),
  selectLocalPackage: () => ipcRenderer.invoke('dev:select-package'),
  hashLocalFile: (filePath) => ipcRenderer.invoke('dev:hash-file', filePath),
  getPathForFile: (file) => {
    try {
      return webUtils.getPathForFile(file) || null;
    } catch {
      return null;
    }
  },

  getLauncherVersion: () => ipcRenderer.invoke('updater:version'),
  checkSelfUpdate: () => ipcRenderer.invoke('updater:check'),
  installSelfUpdate: () => ipcRenderer.invoke('updater:install'),

  onTransferProgress: (listener) => {
    const wrapped = (_event: Electron.IpcRendererEvent, data: TransferProgress) =>
      listener(data);
    ipcRenderer.on('transfer:progress', wrapped);
    return () => ipcRenderer.removeListener('transfer:progress', wrapped);
  },

  onSelfUpdateStatus: (listener) => {
    const wrapped = (_event: Electron.IpcRendererEvent, data: SelfUpdateStatus) =>
      listener(data);
    ipcRenderer.on('updater:status', wrapped);
    return () => ipcRenderer.removeListener('updater:status', wrapped);
  },

  onOpenDevHelper: (listener) => {
    const wrapped = () => listener();
    ipcRenderer.on('ui:open-dev-helper', wrapped);
    return () => ipcRenderer.removeListener('ui:open-dev-helper', wrapped);
  },

  onMaximizedChange: (listener) => {
    const wrapped = (_event: Electron.IpcRendererEvent, maximized: boolean) =>
      listener(maximized);
    ipcRenderer.on('window:maximized-changed', wrapped);
    return () => ipcRenderer.removeListener('window:maximized-changed', wrapped);
  },
};

contextBridge.exposeInMainWorld('rafzDesktop', api);
