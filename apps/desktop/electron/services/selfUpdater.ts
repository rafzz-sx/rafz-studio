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
      // Clean stale setup installers from earlier updates so _staging never bloats
      for (const entry of fs.readdirSync(stagingDir)) {
        if (/^rafz-studio-setup-.*\.exe(\.part)?$/i.test(entry)) {
          fs.rmSync(path.join(stagingDir, entry), { force: true });
        }
      }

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
      // Spawn a hidden detached PowerShell helper that waits for all Rafz Studio processes
      // to exit, runs the silent NSIS update to completion, verifies the updated executable,
      // relaunches Rafz Studio in the foreground, and cleans up temporary files.
      const helperScriptPath = path.join(stagingDir, 'apply-self-update.ps1');
      const logPath = path.join(stagingDir, 'last-self-update.log');
      const helperScript = [
        'param(',
        '  [int]$ParentPid,',
        '  [string]$InstallerPath,',
        '  [string]$AppExePath,',
        '  [string]$LogPath',
        ')',
        '$ErrorActionPreference = "SilentlyContinue"',
        'function Log([string]$msg) {',
        '  $ts = (Get-Date).ToString("yyyy-MM-dd HH:mm:ss")',
        '  Add-Content -LiteralPath $LogPath -Value "[$ts] $msg"',
        '}',
        'Set-Content -LiteralPath $LogPath -Value ""',
        'Log "Starting self-update helper. ParentPid=$ParentPid Installer=$InstallerPath Target=$AppExePath"',
        '$deadline = (Get-Date).AddSeconds(20)',
        'while ((Get-Date) -lt $deadline) {',
        '  $pMain = Get-Process -Id $ParentPid -ErrorAction SilentlyContinue',
        '  $pAll = Get-Process -Name "Rafz Studio" -ErrorAction SilentlyContinue',
        '  if (-not $pMain -and -not $pAll) { break }',
        '  Start-Sleep -Milliseconds 250',
        '}',
        'Start-Sleep -Milliseconds 600',
        'Log "Running silent NSIS installer..."',
        '$proc = Start-Process -FilePath $InstallerPath -ArgumentList "/S" -Wait -PassThru',
        'Log "Installer exited with code $($proc.ExitCode)"',
        '$targetExe = $AppExePath',
        '$waitExe = (Get-Date).AddSeconds(12)',
        'while ((Get-Date) -lt $waitExe) {',
        '  if (Test-Path -LiteralPath $targetExe) { break }',
        '  $fallback = Join-Path $env:LOCALAPPDATA "Programs\\Rafz Studio\\Rafz Studio.exe"',
        '  if (Test-Path -LiteralPath $fallback) { $targetExe = $fallback; break }',
        '  Start-Sleep -Milliseconds 300',
        '}',
        'Start-Sleep -Milliseconds 500',
        'if (Test-Path -LiteralPath $targetExe) {',
        '  $workDir = Split-Path -Parent $targetExe',
        '  Log "Relaunching $targetExe..."',
        '  Start-Process -FilePath $targetExe -WorkingDirectory $workDir -WindowStyle Normal',
        '  Start-Sleep -Milliseconds 2500',
        '  $visible = Get-Process -Name "Rafz Studio" -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 }',
        '  if (-not $visible) {',
        '    Log "Visible window not detected; launching via explorer.exe..."',
        '    Start-Process -FilePath "explorer.exe" -ArgumentList ("`"" + $targetExe + "`"")',
        '  }',
        '  Log "Relaunch triggered successfully."',
        '} else {',
        '  Log "ERROR: Target executable not found after update."',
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
          '-LogPath',
          logPath,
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
