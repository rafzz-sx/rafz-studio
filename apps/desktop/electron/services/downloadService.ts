import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';

export interface DownloadResult {
  filePath: string;
  totalBytes: number;
}

export interface DownloadCallbacks {
  onProgress: (info: {
    downloadedBytes: number;
    totalBytes: number;
    percent: number;
    speedBytesPerSec: number;
    etaSeconds: number;
  }) => void;
}

interface ActiveDownload {
  request: http.ClientRequest | null;
  response: http.IncomingMessage | null;
  fileStream: fs.WriteStream | null;
  partFilePath: string;
  reason: 'none' | 'paused' | 'cancelled';
}

function unlinkWithRetry(filePath: string, attempts = 6, delayMs = 80): Promise<void> {
  return new Promise((resolve) => {
    const tryUnlink = (remaining: number) => {
      if (!fs.existsSync(filePath)) {
        resolve();
        return;
      }
      try {
        fs.unlinkSync(filePath);
        resolve();
      } catch {
        if (remaining <= 1) {
          resolve();
          return;
        }
        setTimeout(() => tryUnlink(remaining - 1), delayMs);
      }
    };
    tryUnlink(attempts);
  });
}

function closeStreamSafely(stream: fs.WriteStream | null): Promise<void> {
  if (!stream) return Promise.resolve();
  return new Promise((resolve) => {
    if (stream.closed || stream.destroyed) {
      resolve();
      return;
    }
    const timer = setTimeout(resolve, 600);
    stream.once('close', () => {
      clearTimeout(timer);
      resolve();
    });
    stream.destroy();
  });
}

export class DownloadService {
  private readonly active = new Map<string, ActiveDownload>();

  isDownloading(appId: string): boolean {
    return this.active.has(appId);
  }

  async downloadFile(
    appId: string,
    url: string,
    partFilePath: string,
    expectedTotalBytes: number,
    callbacks: DownloadCallbacks,
  ): Promise<DownloadResult> {
    if (this.active.has(appId)) {
      throw new Error('ALREADY_IN_PROGRESS');
    }

    fs.mkdirSync(path.dirname(partFilePath), { recursive: true });

    let existingBytes = fs.existsSync(partFilePath) ? fs.statSync(partFilePath).size : 0;
    if (expectedTotalBytes > 0 && existingBytes > expectedTotalBytes) {
      // Stale or corrupt .part larger than expected package — start fresh
      await unlinkWithRetry(partFilePath);
      existingBytes = 0;
    }

    const controller: ActiveDownload = {
      request: null,
      response: null,
      fileStream: null,
      partFilePath,
      reason: 'none',
    };
    this.active.set(appId, controller);

    try {
      return await this.runRequest(
        url,
        partFilePath,
        existingBytes,
        expectedTotalBytes,
        controller,
        callbacks,
        0,
      );
    } finally {
      this.active.delete(appId);
    }
  }

  async pause(appId: string): Promise<void> {
    const entry = this.active.get(appId);
    if (!entry) return;
    entry.reason = 'paused';
    if (entry.response && entry.fileStream) {
      entry.response.unpipe(entry.fileStream);
    }
    entry.response?.destroy();
    entry.request?.destroy();
    await closeStreamSafely(entry.fileStream);
  }

  async cancel(appId: string, partFilePath?: string): Promise<void> {
    const entry = this.active.get(appId);
    const targetPath = partFilePath ?? entry?.partFilePath;
    if (entry) {
      entry.reason = 'cancelled';
      if (entry.response && entry.fileStream) {
        entry.response.unpipe(entry.fileStream);
      }
      entry.response?.destroy();
      entry.request?.destroy();
      await closeStreamSafely(entry.fileStream);
    }
    if (targetPath) {
      await unlinkWithRetry(targetPath);
    }
  }

  private runRequest(
    url: string,
    partFilePath: string,
    startByte: number,
    expectedTotalBytes: number,
    controller: ActiveDownload,
    callbacks: DownloadCallbacks,
    redirectDepth: number,
  ): Promise<DownloadResult> {
    return new Promise((resolve, reject) => {
      let settled = false;
      const finishResolve = (res: DownloadResult) => {
        if (settled) return;
        settled = true;
        resolve(res);
      };
      const finishReject = (err: Error) => {
        if (settled) return;
        settled = true;
        reject(err);
      };

      if (redirectDepth > 5) {
        finishReject(new Error('Número máximo de redirecionamentos excedido.'));
        return;
      }

      let parsed: URL;
      try {
        parsed = new URL(url);
      } catch {
        finishReject(new Error('URL de download inválida.'));
        return;
      }

      const client = parsed.protocol === 'https:' ? https : http;
      const headers: Record<string, string> = {
        'User-Agent': 'RafzStudio-Desktop/1.0',
      };
      if (startByte > 0) {
        headers.Range = `bytes=${startByte}-`;
      }

      const req = client.get(parsed, { headers }, (res) => {
        controller.response = res;
        const status = res.statusCode ?? 0;

        if (status >= 300 && status < 400 && res.headers.location) {
          res.resume();
          const nextUrl = new URL(res.headers.location, url).toString();
          this.runRequest(
            nextUrl,
            partFilePath,
            startByte,
            expectedTotalBytes,
            controller,
            callbacks,
            redirectDepth + 1,
          ).then(finishResolve, finishReject);
          return;
        }

        // Range Not Satisfiable (stale .part) -> reset and retry from byte 0
        if (status === 416 && startByte > 0) {
          res.resume();
          void unlinkWithRetry(partFilePath).then(() => {
            this.runRequest(
              url,
              partFilePath,
              0,
              expectedTotalBytes,
              controller,
              callbacks,
              redirectDepth,
            ).then(finishResolve, finishReject);
          });
          return;
        }

        if (status !== 200 && status !== 206) {
          res.resume();
          finishReject(new Error(`Servidor retornou HTTP ${status}`));
          return;
        }

        const isResume = status === 206 && startByte > 0;
        const baseBytes = isResume ? startByte : 0;
        const contentLength = Number.parseInt(res.headers['content-length'] ?? '0', 10);
        const totalBytes =
          contentLength > 0 ? baseBytes + contentLength : expectedTotalBytes;

        const fileStream = fs.createWriteStream(partFilePath, {
          flags: isResume ? 'a' : 'w',
        });
        controller.fileStream = fileStream;

        let downloadedBytes = baseBytes;
        let lastTickTime = Date.now();
        let lastTickBytes = downloadedBytes;
        let smoothedSpeed = 0;

        res.on('data', (chunk: Buffer) => {
          downloadedBytes += chunk.length;
          const now = Date.now();
          const elapsedSec = (now - lastTickTime) / 1000;
          if (elapsedSec >= 0.12) {
            const instantSpeed = (downloadedBytes - lastTickBytes) / elapsedSec;
            smoothedSpeed =
              smoothedSpeed === 0 ? instantSpeed : smoothedSpeed * 0.7 + instantSpeed * 0.3;
            const remaining = Math.max(0, totalBytes - downloadedBytes);
            const etaSeconds = smoothedSpeed > 0 ? remaining / smoothedSpeed : 0;
            const percent =
              totalBytes > 0 ? Math.min(100, (downloadedBytes / totalBytes) * 100) : 0;

            callbacks.onProgress({
              downloadedBytes,
              totalBytes,
              percent,
              speedBytesPerSec: smoothedSpeed,
              etaSeconds,
            });
            lastTickTime = now;
            lastTickBytes = downloadedBytes;
          }
        });

        res.pipe(fileStream);

        fileStream.on('close', () => {
          if (controller.reason === 'paused') {
            finishReject(new Error('PAUSED'));
            return;
          }
          if (controller.reason === 'cancelled') {
            void unlinkWithRetry(partFilePath).finally(() =>
              finishReject(new Error('CANCELLED')),
            );
            return;
          }
          if (!settled) {
            callbacks.onProgress({
              downloadedBytes: totalBytes || downloadedBytes,
              totalBytes: totalBytes || downloadedBytes,
              percent: 100,
              speedBytesPerSec: smoothedSpeed,
              etaSeconds: 0,
            });
            finishResolve({ filePath: partFilePath, totalBytes: totalBytes || downloadedBytes });
          }
        });

        fileStream.on('error', (err) => {
          if (controller.reason === 'paused') {
            finishReject(new Error('PAUSED'));
            return;
          }
          if (controller.reason === 'cancelled') {
            void unlinkWithRetry(partFilePath).finally(() =>
              finishReject(new Error('CANCELLED')),
            );
            return;
          }
          finishReject(err);
        });

        res.on('error', (err) => {
          void closeStreamSafely(fileStream).finally(() => {
            if (controller.reason === 'paused') {
              finishReject(new Error('PAUSED'));
            } else if (controller.reason === 'cancelled') {
              void unlinkWithRetry(partFilePath).finally(() =>
                finishReject(new Error('CANCELLED')),
              );
            } else {
              finishReject(err);
            }
          });
        });
      });

      controller.request = req;
      req.setTimeout(30_000, () => {
        req.destroy(new Error('Tempo limite de conexão excedido durante o download.'));
      });

      req.on('error', (err) => {
        void closeStreamSafely(controller.fileStream).finally(() => {
          if (controller.reason === 'paused') {
            finishReject(new Error('PAUSED'));
          } else if (controller.reason === 'cancelled') {
            void unlinkWithRetry(partFilePath).finally(() =>
              finishReject(new Error('CANCELLED')),
            );
          } else {
            finishReject(err);
          }
        });
      });
    });
  }
}
