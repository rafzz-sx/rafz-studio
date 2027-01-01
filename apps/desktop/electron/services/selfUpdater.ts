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

      // NSIS ignores runAfterFinish when executed with /S on non-oneClick installers,
      // and Node.js spawn(powershell, { detached: true, windowsHide: true }) fails silently
      // on Windows because DETACHED_PROCESS + CREATE_NO_WINDOW are incompatible in CreateProcessW.
      // Using wscript.exe (GUI subsystem) with a UTF-16LE .vbs helper runs silently with zero
      // console flash, waits for Rafz Studio to exit, runs NSIS /S synchronously, relaunches
      // Rafz Studio in a normal foreground window, and deletes temporary files.
      const helperScriptPath = path.join(stagingDir, 'apply-self-update.vbs');
      const logPath = path.join(stagingDir, 'last-self-update.log');
      const escapeVbs = (value: string) => value.replace(/"/g, '""');

      const vbsScript = [
        'Option Explicit',
        'On Error Resume Next',
        'Dim sh, fso, logFile, svc, procs, i, exitCode, targetExe, fallbackExe',
        `Dim parentPid, installerPath, appExePath, logPath`,
        `parentPid = ${process.pid}`,
        `installerPath = "${escapeVbs(installerPath)}"`,
        `appExePath = "${escapeVbs(process.execPath)}"`,
        `logPath = "${escapeVbs(logPath)}"`,
        'Set sh = CreateObject("WScript.Shell")',
        'Set fso = CreateObject("Scripting.FileSystemObject")',
        'Sub WriteLog(msg)',
        '  Dim ts',
        '  Set ts = fso.OpenTextFile(logPath, 8, True, -1)',
        '  ts.WriteLine "[" & Now() & "] " & msg',
        '  ts.Close',
        'End Sub',
        'If fso.FileExists(logPath) Then fso.DeleteFile logPath, True',
        'WriteLog "Self-update helper started. PID=" & parentPid & " Installer=" & installerPath',
        'Set svc = GetObject("winmgmts:\\\\.\\root\\cimv2")',
        'For i = 1 To 40',
        '  Set procs = svc.ExecQuery("SELECT ProcessId FROM Win32_Process WHERE ProcessId = " & parentPid & " OR Name = \'Rafz Studio.exe\'")',
        '  If Err.Number = 0 Then',
        '    If procs.Count = 0 Then Exit For',
        '  Else',
        '    Err.Clear',
        '    Exit For',
        '  End If',
        '  WScript.Sleep 400',
        'Next',
        'WScript.Sleep 600',
        'WriteLog "Executing silent NSIS installer..."',
        'exitCode = sh.Run("""" & installerPath & """ /S", 0, True)',
        'WriteLog "NSIS exited with code " & exitCode',
        'targetExe = appExePath',
        'fallbackExe = sh.ExpandEnvironmentStrings("%LOCALAPPDATA%") & "\\Programs\\Rafz Studio\\Rafz Studio.exe"',
        'For i = 1 To 30',
        '  If fso.FileExists(targetExe) Then Exit For',
        '  If fso.FileExists(fallbackExe) Then',
        '    targetExe = fallbackExe',
        '    Exit For',
        '  End If',
        '  WScript.Sleep 400',
        'Next',
        'WScript.Sleep 500',
        'If fso.FileExists(targetExe) Then',
        '  WriteLog "Relaunching " & targetExe',
        '  sh.CurrentDirectory = fso.GetParentFolderName(targetExe)',
        '  sh.Run """" & targetExe & """", 1, False',
        '  WriteLog "Relaunch command issued."',
        'Else',
        '  WriteLog "ERROR: Executable not found at " & targetExe',
        'End If',
        'If fso.FileExists(installerPath) Then fso.DeleteFile installerPath, True',
        'fso.DeleteFile WScript.ScriptFullName, True',
        '',
      ].join('\r\n');

      // Write UTF-16LE with BOM so wscript.exe natively handles any Unicode Windows paths
      fs.writeFileSync(
        helperScriptPath,
        Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(vbsScript, 'utf16le')]),
      );

      const wscriptPath = path.join(
        process.env.SystemRoot || 'C:\\Windows',
        'System32',
        'wscript.exe',
      );

      const child = spawn(wscriptPath, ['//B', '//Nologo', helperScriptPath], {
        detached: true,
        stdio: 'ignore',
      });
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
