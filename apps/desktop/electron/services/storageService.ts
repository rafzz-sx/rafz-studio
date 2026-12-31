import fs from 'node:fs';
import path from 'node:path';
import { app } from 'electron';
import {
  DEFAULT_CATALOG_URL,
  type CatalogDocument,
  type InstalledAppRecord,
} from '@rafz/shared';
import type { LauncherSettings } from '../ipc/types';

function writeJsonAtomic(filePath: string, payload: unknown): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function readJsonSafe<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
  } catch {
    return fallback;
  }
}

export class StorageService {
  private readonly userDataDir: string;
  private readonly settingsPath: string;
  private readonly catalogCachePath: string;
  private readonly installedPath: string;

  constructor() {
    this.userDataDir = app.getPath('userData');
    this.settingsPath = path.join(this.userDataDir, 'settings.json');
    this.catalogCachePath = path.join(this.userDataDir, 'catalog.cache.json');
    this.installedPath = path.join(this.userDataDir, 'installed.json');
  }

  getDefaultInstallRoot(): string {
    const localAppData =
      process.env.LOCALAPPDATA ?? path.join(app.getPath('home'), 'AppData', 'Local');
    return path.join(localAppData, 'RafzStudio');
  }

  getSettings(): LauncherSettings {
    const defaults: LauncherSettings = {
      catalogUrl: DEFAULT_CATALOG_URL,
      installRoot: this.getDefaultInstallRoot(),
      minimizeToTray: true,
    };
    const saved = readJsonSafe<Partial<LauncherSettings>>(this.settingsPath, {});
    return { ...defaults, ...saved };
  }

  updateSettings(partial: Partial<LauncherSettings>): LauncherSettings {
    const next = { ...this.getSettings(), ...partial };
    writeJsonAtomic(this.settingsPath, next);
    this.ensureWorkspaceDirs(next.installRoot);
    return next;
  }

  ensureWorkspaceDirs(installRoot?: string): {
    root: string;
    appsDir: string;
    stagingDir: string;
    backupDir: string;
  } {
    const root = installRoot ?? this.getSettings().installRoot;
    const appsDir = path.join(root, 'Apps');
    const stagingDir = path.join(root, '_staging');
    const backupDir = path.join(root, '_backup');
    fs.mkdirSync(appsDir, { recursive: true });
    fs.mkdirSync(stagingDir, { recursive: true });
    fs.mkdirSync(backupDir, { recursive: true });
    return { root, appsDir, stagingDir, backupDir };
  }

  getAppInstallDir(appId: string): string {
    const { appsDir } = this.ensureWorkspaceDirs();
    return path.join(appsDir, appId);
  }

  readCatalogCache(): CatalogDocument | null {
    return readJsonSafe<CatalogDocument | null>(this.catalogCachePath, null);
  }

  writeCatalogCache(catalog: CatalogDocument): void {
    writeJsonAtomic(this.catalogCachePath, catalog);
  }

  getInstalledApps(): Record<string, InstalledAppRecord> {
    return readJsonSafe<Record<string, InstalledAppRecord>>(this.installedPath, {});
  }

  setInstalledApp(record: InstalledAppRecord): void {
    const all = this.getInstalledApps();
    all[record.appId] = record;
    writeJsonAtomic(this.installedPath, all);
  }

  removeInstalledApp(appId: string): void {
    const all = this.getInstalledApps();
    delete all[appId];
    writeJsonAtomic(this.installedPath, all);
  }
}
