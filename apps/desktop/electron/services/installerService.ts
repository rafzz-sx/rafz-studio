import AdmZip from 'adm-zip';
import fs from 'node:fs';
import path from 'node:path';
import type { CatalogApp, InstalledAppRecord, TransferProgress } from '@rafz/shared';
import type { InstallResult } from '../ipc/types';
import { DownloadService } from './downloadService';
import { computeFileSha256 } from './hashService';
import { isExecutableRunning } from './processService';
import type { StorageService } from './storageService';

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Windows-resilient directory move:
 * - Retries transient EPERM / EBUSY / EACCES locks (Defender / Explorer)
 * - Falls back to copy + remove on EXDEV (cross-drive moves between C: and D:)
 */
async function safeMoveDir(src: string, dest: string, retries = 5): Promise<void> {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      fs.renameSync(src, dest);
      return;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code === 'EXDEV') {
        fs.cpSync(src, dest, { recursive: true, force: true });
        fs.rmSync(src, { recursive: true, force: true });
        return;
      }
      if ((code === 'EPERM' || code === 'EBUSY' || code === 'EACCES') && attempt < retries - 1) {
        await sleep(150 * (attempt + 1));
        continue;
      }
      throw error;
    }
  }
}

export class InstallerService {
  private readonly inFlight = new Set<string>();

  constructor(
    private readonly storage: StorageService,
    private readonly downloader: DownloadService,
    private readonly emitProgress: (progress: TransferProgress) => void,
  ) {}

  private getPartPath(appId: string): string {
    const { stagingDir } = this.storage.ensureWorkspaceDirs();
    return path.join(stagingDir, `${appId}.zip.part`);
  }

  async pause(appId: string): Promise<void> {
    await this.downloader.pause(appId);
  }

  async cancel(appId: string): Promise<void> {
    await this.downloader.cancel(appId, this.getPartPath(appId));
  }

  async repair(appEntry: CatalogApp): Promise<InstallResult> {
    // Drop any stale partial download before repairing
    const partFile = this.getPartPath(appEntry.id);
    if (fs.existsSync(partFile)) {
      fs.rmSync(partFile, { force: true });
    }
    return this.installOrUpdate(appEntry);
  }

  private safeExtractZip(zipPath: string, destinationDir: string): void {
    const zip = new AdmZip(zipPath);
    const resolvedDest = path.resolve(destinationDir);
    fs.mkdirSync(resolvedDest, { recursive: true });

    for (const entry of zip.getEntries()) {
      const targetPath = path.resolve(resolvedDest, entry.entryName);
      if (!targetPath.startsWith(resolvedDest + path.sep) && targetPath !== resolvedDest) {
        throw new Error(`Entrada insegura detectada no arquivo ZIP: ${entry.entryName}`);
      }
      if (entry.isDirectory) {
        fs.mkdirSync(targetPath, { recursive: true });
      } else {
        fs.mkdirSync(path.dirname(targetPath), { recursive: true });
        fs.writeFileSync(targetPath, entry.getData());
      }
    }
  }

  private copyPreservePaths(
    oldDir: string,
    newDir: string,
    preservePaths: string[],
  ): void {
    if (!fs.existsSync(oldDir)) return;
    const resolvedOld = path.resolve(oldDir);
    const resolvedNew = path.resolve(newDir);

    for (const relativePath of preservePaths) {
      const src = path.resolve(resolvedOld, relativePath);
      const dest = path.resolve(resolvedNew, relativePath);

      // Guard against accidental path traversal in preservePaths
      if (
        !src.startsWith(resolvedOld + path.sep) ||
        !dest.startsWith(resolvedNew + path.sep)
      ) {
        continue;
      }
      if (!fs.existsSync(src)) continue;

      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.cpSync(src, dest, { recursive: true, force: true });
    }
  }

  async installOrUpdate(appEntry: CatalogApp): Promise<InstallResult> {
    if (this.inFlight.has(appEntry.id)) {
      return {
        ok: false,
        errorCode: 'ALREADY_IN_PROGRESS',
        message: 'Uma operação já está em andamento para este aplicativo.',
      };
    }

    const artifact = appEntry.platforms.windows;
    if (!artifact) {
      return {
        ok: false,
        errorCode: 'IO_ERROR',
        message: 'Este app não possui pacote Windows no catálogo.',
      };
    }

    this.inFlight.add(appEntry.id);

    const { appsDir, stagingDir, backupDir } = this.storage.ensureWorkspaceDirs();
    const partFile = path.join(stagingDir, `${appEntry.id}.zip.part`);
    const newDir = path.join(stagingDir, `${appEntry.id}_new`);
    const targetDir = path.join(appsDir, appEntry.id);
    const backupTargetDir = path.join(backupDir, `${appEntry.id}_${Date.now()}`);

    try {
      const exeRunning = await isExecutableRunning(artifact.executableRelativePath);
      if (exeRunning) {
        return {
          ok: false,
          errorCode: 'PROCESS_RUNNING',
          message: `${path.basename(artifact.executableRelativePath)} está em execução. Encerre antes de atualizar.`,
        };
      }

      // Step 1: Download directly to latest version into _staging/<appId>.zip.part
      await this.downloader.downloadFile(
        appEntry.id,
        artifact.downloadUrl,
        partFile,
        artifact.fileSizeBytes,
        {
          onProgress: (info) => {
            this.emitProgress({
              appId: appEntry.id,
              phase: 'downloading',
              progress: info.percent,
              downloadedBytes: info.downloadedBytes,
              totalBytes: info.totalBytes,
              speedBytesPerSec: info.speedBytesPerSec,
              etaSeconds: info.etaSeconds,
            });
          },
        },
      );

      // Step 2: Mandatory streaming SHA-256 verification
      this.emitProgress({
        appId: appEntry.id,
        phase: 'verifying',
        progress: 0,
        downloadedBytes: artifact.fileSizeBytes,
        totalBytes: artifact.fileSizeBytes,
        speedBytesPerSec: 0,
        etaSeconds: 0,
        message: 'Verificando integridade SHA-256',
      });

      const { sha256 } = await computeFileSha256(partFile, (percent) => {
        this.emitProgress({
          appId: appEntry.id,
          phase: 'verifying',
          progress: percent,
          downloadedBytes: artifact.fileSizeBytes,
          totalBytes: artifact.fileSizeBytes,
          speedBytesPerSec: 0,
          etaSeconds: 0,
          message: 'Verificando integridade SHA-256',
        });
      });

      const expectedSha = artifact.sha256.trim().toLowerCase();
      if (expectedSha && sha256.toLowerCase() !== expectedSha) {
        fs.rmSync(partFile, { force: true });
        return {
          ok: false,
          errorCode: 'HASH_MISMATCH',
          message: `Falha na validação SHA-256. Esperado ${expectedSha.slice(0, 10)}…, recebido ${sha256.slice(0, 10)}….`,
        };
      }

      // Step 3: Extract into isolated staging directory
      this.emitProgress({
        appId: appEntry.id,
        phase: 'extracting',
        progress: 35,
        downloadedBytes: artifact.fileSizeBytes,
        totalBytes: artifact.fileSizeBytes,
        speedBytesPerSec: 0,
        etaSeconds: 0,
        message: 'Extraindo pacote em área segura',
      });

      fs.rmSync(newDir, { recursive: true, force: true });
      this.safeExtractZip(partFile, newDir);

      // Step 4: Preserve user saves/configs before atomic swap
      this.emitProgress({
        appId: appEntry.id,
        phase: 'extracting',
        progress: 72,
        downloadedBytes: artifact.fileSizeBytes,
        totalBytes: artifact.fileSizeBytes,
        speedBytesPerSec: 0,
        etaSeconds: 0,
        message: 'Preservando saves e configurações',
      });

      this.copyPreservePaths(targetDir, newDir, artifact.preservePaths ?? []);

      // Step 5: Atomic swap with automatic rollback safety net
      let backedUp = false;
      try {
        if (fs.existsSync(targetDir)) {
          await safeMoveDir(targetDir, backupTargetDir);
          backedUp = true;
        }
        await safeMoveDir(newDir, targetDir);

        const executablePath = path.join(targetDir, artifact.executableRelativePath);
        if (!fs.existsSync(executablePath)) {
          throw new Error(
            `Executável esperado não encontrado após extração: ${artifact.executableRelativePath}`,
          );
        }

        const record: InstalledAppRecord = {
          appId: appEntry.id,
          version: artifact.latestVersion,
          platform: 'windows',
          installDir: targetDir,
          executablePath,
          installedAt: new Date().toISOString(),
          sha256,
        };
        this.storage.setInstalledApp(record);

        // Cleanup backup & staging artifact only after confirmed promotion
        if (backedUp) {
          fs.rmSync(backupTargetDir, { recursive: true, force: true });
        }
        fs.rmSync(partFile, { force: true });

        this.emitProgress({
          appId: appEntry.id,
          phase: 'extracting',
          progress: 100,
          downloadedBytes: artifact.fileSizeBytes,
          totalBytes: artifact.fileSizeBytes,
          speedBytesPerSec: 0,
          etaSeconds: 0,
          message: 'Instalação concluída',
        });

        return { ok: true, record };
      } catch (swapError) {
        // Automatic rollback restoring _backup/ cleanly
        fs.rmSync(targetDir, { recursive: true, force: true });
        if (backedUp && fs.existsSync(backupTargetDir)) {
          await safeMoveDir(backupTargetDir, targetDir);
        }
        fs.rmSync(newDir, { recursive: true, force: true });
        throw swapError;
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (message === 'PAUSED') {
        return { ok: false, errorCode: 'PAUSED', message: 'Download pausado.' };
      }
      if (message === 'CANCELLED') {
        return { ok: false, errorCode: 'CANCELLED', message: 'Operação cancelada.' };
      }
      if (message === 'ALREADY_IN_PROGRESS') {
        return {
          ok: false,
          errorCode: 'ALREADY_IN_PROGRESS',
          message: 'Operação já em andamento.',
        };
      }
      // Clean orphan extraction folder on failure
      fs.rmSync(newDir, { recursive: true, force: true });
      return { ok: false, errorCode: 'IO_ERROR', message };
    } finally {
      this.inFlight.delete(appEntry.id);
    }
  }

  async uninstall(
    appEntry: CatalogApp,
  ): Promise<{ ok: boolean; errorCode?: 'PROCESS_RUNNING'; message?: string }> {
    const artifact = appEntry.platforms.windows;
    if (artifact && (await isExecutableRunning(artifact.executableRelativePath))) {
      return {
        ok: false,
        errorCode: 'PROCESS_RUNNING',
        message: 'Encerre o aplicativo antes de desinstalar.',
      };
    }

    const installDir = this.storage.getAppInstallDir(appEntry.id);
    if (fs.existsSync(installDir)) {
      fs.rmSync(installDir, { recursive: true, force: true });
    }
    this.storage.removeInstalledApp(appEntry.id);
    return { ok: true };
  }
}
