import {
  DEFAULT_CATALOG_URL,
  MOCK_CATALOG,
  type CatalogApp,
  type CatalogFetchResult,
  type InstalledAppRecord,
} from '@rafz/shared';
import type {
  FileHashResult,
  LauncherSettings,
  RafzDesktopAPI,
  SelfUpdateStatus,
} from '../../electron/ipc/types';

const LS_SETTINGS_KEY = 'rafz_desktop_settings_v1';
const LS_INSTALLED_KEY = 'rafz_desktop_installed_v1';

export const isElectronEnv = () => typeof window !== 'undefined' && Boolean(window.rafzDesktop);

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export async function hashBrowserFile(file: File): Promise<FileHashResult> {
  const buffer = await file.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  const sha256 = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  return {
    filePath: file.name,
    fileName: file.name,
    fileSizeBytes: file.size,
    sha256,
  };
}

const defaultBrowserSettings: LauncherSettings = {
  catalogUrl: DEFAULT_CATALOG_URL,
  installRoot: 'C:\\Users\\Demo\\AppData\\Local\\RafzStudio',
  minimizeToTray: true,
};

export const desktopClient: RafzDesktopAPI = {
  windowMinimize: async () => {
    await window.rafzDesktop?.windowMinimize();
  },
  windowToggleMaximize: async () => {
    if (window.rafzDesktop) return window.rafzDesktop.windowToggleMaximize();
    return false;
  },
  windowClose: async () => {
    await window.rafzDesktop?.windowClose();
  },
  windowIsMaximized: async () => {
    if (window.rafzDesktop) return window.rafzDesktop.windowIsMaximized();
    return false;
  },

  getSettings: async () => {
    if (window.rafzDesktop) return window.rafzDesktop.getSettings();
    return { ...defaultBrowserSettings, ...readJson<Partial<LauncherSettings>>(LS_SETTINGS_KEY, {}) };
  },

  updateSettings: async (partial) => {
    if (window.rafzDesktop) return window.rafzDesktop.updateSettings(partial);
    const next = { ...defaultBrowserSettings, ...readJson<Partial<LauncherSettings>>(LS_SETTINGS_KEY, {}), ...partial };
    localStorage.setItem(LS_SETTINGS_KEY, JSON.stringify(next));
    return next;
  },

  fetchCatalog: async () => {
    if (window.rafzDesktop) return window.rafzDesktop.fetchCatalog();
    const fetchedAt = new Date().toISOString();
    try {
      const settings = await desktopClient.getSettings();
      const res = await fetch(settings.catalogUrl, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const catalog = await res.json();
      return { catalog, isOffline: false, source: 'remote', fetchedAt } as CatalogFetchResult;
    } catch {
      return {
        catalog: MOCK_CATALOG,
        isOffline: true,
        source: 'mock',
        fetchedAt,
      };
    }
  },

  getInstalledApps: async () => {
    if (window.rafzDesktop) return window.rafzDesktop.getInstalledApps();
    return readJson<Record<string, InstalledAppRecord>>(LS_INSTALLED_KEY, {});
  },

  isAppRunning: async (exeName) => {
    if (window.rafzDesktop) return window.rafzDesktop.isAppRunning(exeName);
    return false;
  },

  killAppProcess: async (exeName) => {
    if (window.rafzDesktop) return window.rafzDesktop.killAppProcess(exeName);
  },

  launchApp: async (appEntry: CatalogApp) => {
    if (window.rafzDesktop) return window.rafzDesktop.launchApp(appEntry);
    return { ok: true, pid: 4096 };
  },

  installOrUpdateApp: async (appEntry: CatalogApp) => {
    if (window.rafzDesktop) return window.rafzDesktop.installOrUpdateApp(appEntry);
    return {
      ok: false,
      errorCode: 'IO_ERROR',
      message: 'Modo pré-visualização web ativo. Use o Modo Simulação para testar o salto de versão.',
    };
  },

  pauseDownload: async (appId) => {
    if (window.rafzDesktop) return window.rafzDesktop.pauseDownload(appId);
  },

  cancelDownload: async (appId) => {
    if (window.rafzDesktop) return window.rafzDesktop.cancelDownload(appId);
  },

  uninstallApp: async (appEntry) => {
    if (window.rafzDesktop) return window.rafzDesktop.uninstallApp(appEntry);
    const all = readJson<Record<string, InstalledAppRecord>>(LS_INSTALLED_KEY, {});
    delete all[appEntry.id];
    localStorage.setItem(LS_INSTALLED_KEY, JSON.stringify(all));
    return { ok: true };
  },

  repairApp: async (appEntry) => {
    if (window.rafzDesktop) return window.rafzDesktop.repairApp(appEntry);
    return { ok: true };
  },

  createDesktopShortcut: async (appEntry) => {
    if (window.rafzDesktop) return window.rafzDesktop.createDesktopShortcut(appEntry);
    return { ok: true, shortcutPath: `Área de Trabalho\\${appEntry.name}.lnk (simulado)` };
  },

  openInstallFolder: async (appId) => {
    if (window.rafzDesktop) return window.rafzDesktop.openInstallFolder(appId);
    return { ok: true, message: `Pasta simulada: Apps\\${appId}` };
  },

  selectLocalPackage: async () => {
    if (window.rafzDesktop) return window.rafzDesktop.selectLocalPackage();
    return null;
  },

  hashLocalFile: async (filePath) => {
    if (window.rafzDesktop) return window.rafzDesktop.hashLocalFile(filePath);
    throw new Error('Use arrastar-e-soltar no navegador para calcular SHA-256.');
  },

  getPathForFile: (file) => {
    if (window.rafzDesktop) return window.rafzDesktop.getPathForFile(file);
    return null;
  },

  getLauncherVersion: async () => {
    if (window.rafzDesktop) return window.rafzDesktop.getLauncherVersion();
    return '1.0.1';
  },

  checkSelfUpdate: async (): Promise<SelfUpdateStatus> => {
    if (window.rafzDesktop) return window.rafzDesktop.checkSelfUpdate();
    return {
      state: 'not-available',
      currentVersion: '1.0.1',
      version: '1.0.1',
      message: 'Rafz Studio v1.0.1 já está atualizado.',
    };
  },

  installSelfUpdate: async (): Promise<SelfUpdateStatus> => {
    if (window.rafzDesktop) return window.rafzDesktop.installSelfUpdate();
    return {
      state: 'idle',
      currentVersion: '1.0.1',
      message: 'Atualização automática disponível no aplicativo Windows.',
    };
  },

  onTransferProgress: (listener) => {
    if (window.rafzDesktop) return window.rafzDesktop.onTransferProgress(listener);
    return () => {};
  },

  onSelfUpdateStatus: (listener) => {
    if (window.rafzDesktop) return window.rafzDesktop.onSelfUpdateStatus(listener);
    return () => {};
  },

  onOpenDevHelper: (listener) => {
    if (window.rafzDesktop) return window.rafzDesktop.onOpenDevHelper(listener);
    return () => {};
  },

  onMaximizedChange: (listener) => {
    if (window.rafzDesktop) return window.rafzDesktop.onMaximizedChange(listener);
    return () => {};
  },
};
