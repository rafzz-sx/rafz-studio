import type {
  CatalogApp,
  CatalogFetchResult,
  InstalledAppRecord,
  TransferProgress,
} from '@rafz/shared';

export interface LauncherSettings {
  catalogUrl: string;
  installRoot: string;
  minimizeToTray: boolean;
}

export interface FileHashResult {
  filePath: string;
  fileName: string;
  fileSizeBytes: number;
  sha256: string;
}

export interface InstallResult {
  ok: boolean;
  errorCode?:
    | 'PROCESS_RUNNING'
    | 'HASH_MISMATCH'
    | 'CANCELLED'
    | 'PAUSED'
    | 'ALREADY_IN_PROGRESS'
    | 'IO_ERROR';
  message?: string;
  record?: InstalledAppRecord;
}

export interface SelfUpdateStatus {
  state:
    | 'idle'
    | 'checking'
    | 'available'
    | 'not-available'
    | 'downloading'
    | 'verifying'
    | 'installing'
    | 'error';
  currentVersion: string;
  version?: string;
  releaseNotes?: string;
  fileSizeBytes?: number;
  progress?: number;
  speedBytesPerSec?: number;
  etaSeconds?: number;
  message?: string;
}

export interface RafzDesktopAPI {
  // Window controls
  windowMinimize: () => Promise<void>;
  windowToggleMaximize: () => Promise<boolean>;
  windowClose: () => Promise<void>;
  windowIsMaximized: () => Promise<boolean>;

  // Catalog & settings
  getSettings: () => Promise<LauncherSettings>;
  updateSettings: (partial: Partial<LauncherSettings>) => Promise<LauncherSettings>;
  fetchCatalog: (forceRefresh?: boolean) => Promise<CatalogFetchResult>;
  getInstalledApps: () => Promise<Record<string, InstalledAppRecord>>;

  // Process control
  isAppRunning: (exeName: string) => Promise<boolean>;
  killAppProcess: (exeName: string) => Promise<void>;
  launchApp: (app: CatalogApp) => Promise<{ ok: boolean; pid?: number; message?: string }>;

  // Direct-to-Latest download/install engine
  installOrUpdateApp: (app: CatalogApp) => Promise<InstallResult>;
  pauseDownload: (appId: string) => Promise<void>;
  cancelDownload: (appId: string) => Promise<void>;
  uninstallApp: (
    app: CatalogApp,
  ) => Promise<{ ok: boolean; errorCode?: 'PROCESS_RUNNING'; message?: string }>;
  repairApp: (app: CatalogApp) => Promise<InstallResult>;

  // Windows shell extras & Dev Release Helper
  createDesktopShortcut: (
    app: CatalogApp,
  ) => Promise<{ ok: boolean; shortcutPath?: string; message?: string }>;
  openInstallFolder: (appId: string) => Promise<{ ok: boolean; message?: string }>;
  selectLocalPackage: () => Promise<FileHashResult | null>;
  hashLocalFile: (filePath: string) => Promise<FileHashResult>;
  getPathForFile: (file: File) => string | null;

  // Self-updater (1-click in-app launcher update)
  getLauncherVersion: () => Promise<string>;
  checkSelfUpdate: () => Promise<SelfUpdateStatus>;
  installSelfUpdate: () => Promise<SelfUpdateStatus>;

  // Events
  onTransferProgress: (listener: (progress: TransferProgress) => void) => () => void;
  onSelfUpdateStatus: (listener: (status: SelfUpdateStatus) => void) => () => void;
  onOpenDevHelper: (listener: () => void) => () => void;
  onMaximizedChange: (listener: (maximized: boolean) => void) => () => void;
}
