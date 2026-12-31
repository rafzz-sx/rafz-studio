import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function normalizeExeName(exeNameOrPath: string): string {
  return path.basename(exeNameOrPath).trim();
}

export async function isExecutableRunning(exeNameOrPath: string): Promise<boolean> {
  if (process.platform !== 'win32') return false;
  const exeName = normalizeExeName(exeNameOrPath);
  if (!exeName) return false;

  try {
    const { stdout } = await execFileAsync(
      'tasklist',
      ['/FI', `IMAGENAME eq ${exeName}`, '/FO', 'CSV', '/NH'],
      { windowsHide: true },
    );
    const targetLower = exeName.toLowerCase();
    return stdout
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .some((line) => {
        const match = /^"([^"]+)"/.exec(line);
        return match !== null && match[1].toLowerCase() === targetLower;
      });
  } catch {
    return false;
  }
}

export async function killExecutable(exeNameOrPath: string): Promise<void> {
  if (process.platform !== 'win32') return;
  const exeName = normalizeExeName(exeNameOrPath);
  if (!exeName) return;

  try {
    await execFileAsync('taskkill', ['/IM', exeName, '/T', '/F'], {
      windowsHide: true,
    });
  } catch (error) {
    // Exit code 128 means process already exited — safe to ignore
    const code = (error as { code?: number }).code;
    if (code !== 128) {
      throw error;
    }
  }

  // Wait for Windows to actually release the executable file handle before swap
  const deadline = Date.now() + 5000;
  while (Date.now() < deadline) {
    const stillRunning = await isExecutableRunning(exeName);
    if (!stillRunning) {
      await sleep(180);
      return;
    }
    await sleep(200);
  }
}

export async function launchExecutable(
  exePath: string,
): Promise<{ ok: boolean; pid?: number; message?: string }> {
  if (!fs.existsSync(exePath)) {
    return {
      ok: false,
      message: `Executável não encontrado: ${exePath}`,
    };
  }

  return new Promise((resolve) => {
    const child = spawn(exePath, [], {
      cwd: path.dirname(exePath),
      detached: true,
      stdio: 'ignore',
    });

    child.once('error', (error) => {
      resolve({ ok: false, message: error.message });
    });

    child.once('spawn', () => {
      const pid = child.pid;
      child.unref();
      resolve({ ok: true, pid });
    });
  });
}
