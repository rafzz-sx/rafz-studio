import { app } from 'electron';
import { autoUpdater } from 'electron-updater';
import type { SelfUpdateStatus } from '../ipc/types';

export class SelfUpdaterService {
  private lastStatus: SelfUpdateStatus = { state: 'idle' };

  constructor(private readonly emitStatus: (status: SelfUpdateStatus) => void) {
    autoUpdater.autoDownload = false;
    autoUpdater.autoInstallOnAppQuit = true;

    autoUpdater.on('checking-for-update', () => {
      this.push({ state: 'checking', message: 'Verificando atualização do Rafz Studio...' });
    });

    autoUpdater.on('update-available', (info) => {
      this.push({
        state: 'available',
        version: info.version,
        message: `Nova versão do launcher disponível: v${info.version}`,
      });
    });

    autoUpdater.on('update-not-available', () => {
      this.push({
        state: 'not-available',
        version: app.getVersion(),
        message: 'O Rafz Studio já está na versão mais recente.',
      });
    });

    autoUpdater.on('download-progress', (progress) => {
      this.push({
        state: 'downloading',
        progress: progress.percent,
        message: `Baixando atualização (${Math.round(progress.percent)}%)`,
      });
    });

    autoUpdater.on('update-downloaded', (info) => {
      this.push({
        state: 'downloaded',
        version: info.version,
        progress: 100,
        message: `Atualização v${info.version} pronta para instalar.`,
      });
    });

    autoUpdater.on('error', (err) => {
      this.push({
        state: 'error',
        message: err.message || 'Erro ao verificar atualização do launcher.',
      });
    });
  }

  private push(status: SelfUpdateStatus): void {
    this.lastStatus = status;
    this.emitStatus(status);
  }

  async check(): Promise<SelfUpdateStatus> {
    if (!app.isPackaged) {
      const devStatus: SelfUpdateStatus = {
        state: 'dev-mode',
        version: app.getVersion(),
        message: 'Auto-update via electron-updater ativo apenas na build empacotada (.exe).',
      };
      this.push(devStatus);
      return devStatus;
    }

    try {
      await autoUpdater.checkForUpdates();
      return this.lastStatus;
    } catch (error) {
      const errStatus: SelfUpdateStatus = {
        state: 'error',
        message: error instanceof Error ? error.message : 'Falha ao consultar releases.',
      };
      this.push(errStatus);
      return errStatus;
    }
  }

  async quitAndInstall(): Promise<void> {
    if (!app.isPackaged) return;
    autoUpdater.quitAndInstall();
  }
}
