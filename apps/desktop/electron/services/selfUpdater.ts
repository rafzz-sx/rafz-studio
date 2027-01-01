import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { app } from 'electron';
import { isVersionNewer, type SelfUpdateDesktopEntry } from '@rafz/shared';
import type { SelfUpdateStatus } from '../ipc/types';
import type { CatalogService } from './catalogService';
import type { DownloadService } from './downloadService';
import { computeFileSha256 } from './hashService';
import type { StorageService } from './storageService';

const SELF_UPDATE_ID = '__rafz_launcher_self_update__';

export class SelfUpdaterService {
  private lastStatus: SelfUpdateStatus;
  private pendingRelease: SelfUpdateDesktopEntry | null = null;
  private busy = false;

  constructor(
    private readonly catalogService: CatalogService,
    private readonly downloader: DownloadService,
    private readonly storage: StorageService,
    private readonly onBeforeInstallQuit: () => void,
    private readonly emitStatus: (status: SelfUpdateStatus) => void,
  ) {
    this.lastStatus = {
      state: 'idle',
      currentVersion: app.getVersion(),
    };
  }

  getCurrentVersion(): string {
    return app.getVersion();
  }

  private push(status: SelfUpdateStatus): SelfUpdateStatus {
    this.lastStatus = status;
    this.emitStatus(status);
    return status;
  }

  async check(): Promise<SelfUpdateStatus> {
    if (this.busy) return this.lastStatus;

    const currentVersion = app.getVersion();
    this.push({
      state: 'checking',
      currentVersion,
      message: 'Verificando atualização do Rafz Studio...',
    });

    try {
      const result = await this.catalogService.fetchCatalog();
      const entry = result.catalog.selfUpdate?.desktop;

      if (!entry || !entry.latestVersion || !entry.downloadUrl) {
        this.pendingRelease = null;
        return this.push({
          state: 'not-available',
          currentVersion,
          version: currentVersion,
          message: `Rafz Studio v${currentVersion} já está na versão mais recente.`,
        });
      }

      if (isVersionNewer(entry.latestVersion, currentVersion)) {
        this.pendingRelease = entry;
        return this.push({
          state: 'available',
          currentVersion,
          version: entry.latestVersion,
          releaseNotes: entry.releaseNotes,
          fileSizeBytes: entry.fileSizeBytes,
          message: `Nova versão v${entry.latestVersion} disponível!`,
        });
      }

      this.pendingRelease = null;
      return this.push({
        state: 'not-available',
        currentVersion,
        version: currentVersion,
        message: `Rafz Studio v${currentVersion} já está atualizado.`,
      });
    } catch (error) {
      return this.push({
        state: 'error',
        currentVersion,
        message:
          error instanceof Error
            ? error.message
            : 'Não foi possível verificar atualizações do launcher.',
      });
    }
  }

  async downloadAndInstall(): Promise<SelfUpdateStatus> {
    if (this.busy) return this.lastStatus;

    const currentVersion = app.getVersion();
    if (!this.pendingRelease) {
      const checked = await this.check();
      if (checked.state !== 'available' || !this.pendingRelease) {
        return checked;
      }
    }

    const release = this.pendingRelease;
    this.busy = true;

    const { stagingDir } = this.storage.ensureWorkspaceDirs();
    const partPath = path.join(stagingDir, `rafz-studio-setup-${release.latestVersion}.exe.part`);
    const installerPath = path.join(stagingDir, `rafz-studio-setup-${release.latestVersion}.exe`);

    try {
      // Remove any stale partial installer from an earlier attempt
      if (fs.existsSync(partPath)) fs.rmSync(partPath, { force: true });
      if (fs.existsSync(installerPath)) fs.rmSync(installerPath, { force: true });

      this.push({
        state: 'downloading',
        currentVersion,
        version: release.latestVersion,
        progress: 0,
        message: `Baixando Rafz Studio v${release.latestVersion}...`,
      });

      await this.downloader.downloadFile(
        SELF_UPDATE_ID,
        release.downloadUrl,
        partPath,
        release.fileSizeBytes,
        {
          onProgress: (info) => {
            this.push({
              state: 'downloading',
              currentVersion,
              version: release.latestVersion,
              progress: info.percent,
              speedBytesPerSec: info.speedBytesPerSec,
              etaSeconds: info.etaSeconds,
              message: `Baixando v${release.latestVersion} (${Math.round(info.percent)}%)`,
            });
          },
        },
      );

      this.push({
        state: 'verifying',
        currentVersion,
        version: release.latestVersion,
        progress: 0,
        message: 'Verificando integridade SHA-256...',
      });

      const { sha256 } = await computeFileSha256(partPath, (percent) => {
        this.push({
          state: 'verifying',
          currentVersion,
          version: release.latestVersion,
          progress: percent,
          message: 'Verificando integridade SHA-256...',
        });
      });

      const expectedSha = release.sha256.trim().toLowerCase();
      if (expectedSha && sha256.toLowerCase() !== expectedSha) {
        fs.rmSync(partPath, { force: true });
        return this.push({
          state: 'error',
          currentVersion,
          version: release.latestVersion,
          message: 'Falha na verificação SHA-256 da atualização. Download descartado.',
        });
      }

      fs.renameSync(partPath, installerPath);

      this.push({
        state: 'installing',
        currentVersion,
        version: release.latestVersion,
        progress: 100,
        message: `Aplicando atualização v${release.latestVersion} e reiniciando...`,
      });

      // NSIS ignores runAfterFinish when executed with /S on non-oneClick installers.
      // Spawn a hidden detached PowerShell helper that waits for this process to exit,
      // runs the silent NSIS update to completion, and then relaunches Rafz Studio.
      const helperScriptPath = path.join(stagingDir, 'apply-self-update.ps1');
      const helperScript = [
        'param(',
        '  [int]$ParentPid,',
        '  [string]$InstallerPath,',
        '  [string]$AppExePath',
        ')',
        '$ErrorActionPreference = "SilentlyContinue"',
        '$deadline = (Get-Date).AddSeconds(15)',
        'while ((Get-Date) -lt $deadline) {',
        '  if (-not (Get-Process -Id $ParentPid -ErrorAction SilentlyContinue)) { break }',
        '  Start-Sleep -Milliseconds 250',
        '}',
        'Start-Sleep -Milliseconds 500',
        'Start-Process -FilePath $InstallerPath -ArgumentList "/S" -Wait -PassThru | Out-Null',
        'Start-Sleep -Milliseconds 700',
        '$targetExe = $AppExePath',
        'if (-not (Test-Path -LiteralPath $targetExe)) {',
        '  $fallback = Join-Path $env:LOCALAPPDATA "Programs\\Rafz Studio\\Rafz Studio.exe"',
        '  if (Test-Path -LiteralPath $fallback) { $targetExe = $fallback }',
        '}',
        'if (Test-Path -LiteralPath $targetExe) {',
        '  Start-Process -FilePath $targetExe',
        '}',
        'Remove-Item -LiteralPath $InstallerPath -Force -ErrorAction SilentlyContinue',
        'Remove-Item -LiteralPath $PSCommandPath -Force -ErrorAction SilentlyContinue',
        '',
      ].join('\r\n');

      fs.writeFileSync(helperScriptPath, helperScript, 'utf8');

      const child = spawn(
        'powershell.exe',
        [
          '-NoProfile',
          '-NonInteractive',
          '-WindowStyle',
          'Hidden',
          '-ExecutionPolicy',
          'Bypass',
          '-File',
          helperScriptPath,
          '-ParentPid',
          String(process.pid),
          '-InstallerPath',
          installerPath,
          '-AppExePath',
          process.execPath,
        ],
        {
          detached: true,
          stdio: 'ignore',
          windowsHide: true,
        },
      );
      child.unref();

      this.onBeforeInstallQuit();
      setTimeout(() => {
        app.quit();
      }, 350);

      return this.lastStatus;
    } catch (error) {
      fs.rmSync(partPath, { force: true });
      return this.push({
        state: 'error',
        currentVersion,
        version: release.latestVersion,
        message:
          error instanceof Error
            ? error.message
            : 'Erro ao baixar ou aplicar atualização do launcher.',
      });
    } finally {
      this.busy = false;
    }
  }
}
