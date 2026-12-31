import path from 'node:path';
import { app, shell } from 'electron';
import type { CatalogApp } from '@rafz/shared';

export function createWindowsDesktopShortcut(
  appEntry: CatalogApp,
  executablePath: string,
): { ok: boolean; shortcutPath?: string; message?: string } {
  if (process.platform !== 'win32') {
    return { ok: false, message: 'Atalhos .lnk só são suportados no Windows.' };
  }

  try {
    const desktopDir = app.getPath('desktop');
    const safeName = appEntry.name.replace(/[<>:"/\\|?*]/g, '');
    const shortcutPath = path.join(desktopDir, `${safeName}.lnk`);
    const created = shell.writeShortcutLink(shortcutPath, 'create', {
      target: executablePath,
      cwd: path.dirname(executablePath),
      description: appEntry.tagline,
    });

    if (!created) {
      return { ok: false, message: 'Não foi possível criar o atalho.' };
    }
    return { ok: true, shortcutPath };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : 'Erro ao criar atalho.',
    };
  }
}
