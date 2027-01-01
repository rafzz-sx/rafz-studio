#!/usr/bin/env node
/**
 * Rafz Studio — Publicador de Auto-Update do Próprio Launcher (Windows + Android)
 *
 * Uso (a partir da raiz C:\Projetos\rafz-studio):
 *   node scripts/publish-launcher.mjs --version 1.0.2 --notes "Melhorias visuais e correções"
 *
 * O script automaticamente:
 * 1. Atualiza a versão em apps/desktop/package.json e apps/mobile/android/app/build.gradle (versionCode + versionName).
 * 2. Compila o Setup Windows (.exe) e o APK Android assinado (assembleRelease).
 * 3. Calcula SHA-256 e fileSizeBytes exatos de ambos.
 * 4. Cria/atualiza a GitHub Release `launcher-v<versao>` em rafzz-sx/rafz-studio com os binários.
 * 5. Atualiza selfUpdate.desktop e selfUpdate.mobile em catalog/catalog.json e faz git push.
 *    -> Todos os PCs e celulares já instalados detectam e atualizam com 1 clique sem reinstalar manualmente!
 */

import { execFileSync, execSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CATALOG_PATH = path.join(ROOT, 'catalog', 'catalog.json');
const DESKTOP_PKG_PATH = path.join(ROOT, 'apps', 'desktop', 'package.json');
const ANDROID_GRADLE_PATH = path.join(ROOT, 'apps', 'mobile', 'android', 'app', 'build.gradle');
const REPO = 'rafzz-sx/rafz-studio';

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (!token.startsWith('--')) continue;
    const key = token.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith('--')) {
      args[key] = true;
    } else {
      args[key] = next;
      i++;
    }
  }
  return args;
}

function sha256File(filePath) {
  const hash = crypto.createHash('sha256');
  const fd = fs.openSync(filePath, 'r');
  const buf = Buffer.allocUnsafe(1024 * 1024);
  try {
    let bytesRead;
    while ((bytesRead = fs.readSync(fd, buf, 0, buf.length, null)) > 0) {
      hash.update(bytesRead === buf.length ? buf : buf.subarray(0, bytesRead));
    }
  } finally {
    fs.closeSync(fd);
  }
  return hash.digest('hex');
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const version = args.version;
  const notes = args.notes || `Atualização v${version} do Rafz Studio.`;

  if (!version || !/^\d+\.\d+\.\d+$/.test(version)) {
    console.error('Uso obrigatório: node scripts/publish-launcher.mjs --version X.Y.Z [--notes "..."]');
    process.exit(1);
  }

  const [major, minor, patch] = version.split('.').map(Number);
  const versionCode = major * 10000 + minor * 100 + patch;

  // 1. Bump Desktop package.json
  const desktopPkg = JSON.parse(fs.readFileSync(DESKTOP_PKG_PATH, 'utf8'));
  desktopPkg.version = version;
  fs.writeFileSync(DESKTOP_PKG_PATH, `${JSON.stringify(desktopPkg, null, 2)}\n`, 'utf8');

  // 2. Bump Android build.gradle
  let gradle = fs.readFileSync(ANDROID_GRADLE_PATH, 'utf8');
  gradle = gradle
    .replace(/versionCode\s+\d+/, `versionCode ${versionCode}`)
    .replace(/versionName\s+"[^"]+"/, `versionName "${version}"`);
  fs.writeFileSync(ANDROID_GRADLE_PATH, gradle, 'utf8');

  const releaseDir = path.join(ROOT, 'apps', 'desktop', 'release');
  const buildOutName = `release-v${version}`;
  const buildOutDir = path.join(ROOT, 'apps', 'desktop', buildOutName);

  // 3. Build Desktop Setup .exe and Mobile Signed Release .apk
  if (!args['skip-desktop']) {
    console.log(`\n[1/4] Compilando Rafz Studio Desktop v${version}...`);
    execSync('npm run build:desktop', { cwd: ROOT, stdio: 'inherit' });
    execSync(
      `npx --workspace=@rafz/desktop electron-builder --win --config.directories.output=${buildOutName}`,
      { cwd: ROOT, stdio: 'inherit' },
    );
    fs.mkdirSync(releaseDir, { recursive: true });
    // Limpa instaladores antigos para não poluir apps/desktop/release/
    for (const existing of fs.readdirSync(releaseDir)) {
      if (
        /^Rafz-Studio-(Setup|Portable)-.*\.exe(\.blockmap)?$/i.test(existing) ||
        existing === 'latest.yml' ||
        existing === 'builder-debug.yml'
      ) {
        fs.rmSync(path.join(releaseDir, existing), { force: true });
      }
    }
    for (const fileName of [
      `Rafz-Studio-Setup-${version}-x64.exe`,
      `Rafz-Studio-Portable-${version}-x64.exe`,
    ]) {
      const src = path.join(buildOutDir, fileName);
      if (fs.existsSync(src)) {
        fs.copyFileSync(src, path.join(releaseDir, fileName));
      }
    }
    // Remove pastas temporárias release-v* antigas e atual
    const desktopRoot = path.join(ROOT, 'apps', 'desktop');
    for (const entry of fs.readdirSync(desktopRoot)) {
      if (/^release-v\d+\.\d+\.\d+$/i.test(entry)) {
        try {
          fs.rmSync(path.join(desktopRoot, entry), { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
        } catch {
          // Windows Defender pode segurar brevemente o app.asar; será removido na próxima execução.
        }
      }
    }
  } else {
    console.log(`\n[1/4] Usando Rafz Studio Desktop v${version} já compilado.`);
  }

  console.log(`\n[2/4] Compilando Rafz Studio Mobile v${version} (code ${versionCode})...`);
  execSync('npm run sync:mobile', { cwd: ROOT, stdio: 'inherit' });
  const androidDir = path.join(ROOT, 'apps', 'mobile', 'android');
  const env = {
    ...process.env,
    ANDROID_HOME: process.env.ANDROID_HOME || path.join(process.env.LOCALAPPDATA || '', 'Android', 'Sdk'),
  };
  execFileSync('cmd.exe', ['/c', 'gradlew.bat', 'assembleRelease'], {
    cwd: androidDir,
    env,
    stdio: 'inherit',
  });

  const setupExe = path.join(ROOT, 'apps', 'desktop', 'release', `Rafz-Studio-Setup-${version}-x64.exe`);
  const apkOutDir = path.join(
    androidDir,
    'app',
    'build',
    'outputs',
    'apk',
    'release',
  );
  const builtApk = path.join(apkOutDir, 'app-release.apk');
  const namedApk = path.join(apkOutDir, `rafz-studio-mobile-${version}.apk`);
  // Limpa APKs antigos do launcher antes de copiar o novo
  for (const existing of fs.readdirSync(apkOutDir)) {
    if (/^rafz-studio-mobile-.*\.apk$/i.test(existing)) {
      fs.rmSync(path.join(apkOutDir, existing), { force: true });
    }
  }
  fs.copyFileSync(builtApk, namedApk);

  const exeStat = fs.statSync(setupExe);
  const exeSha = sha256File(setupExe);
  const apkStat = fs.statSync(namedApk);
  const apkSha = sha256File(namedApk);

  const tag = `launcher-v${version}`;
  const exeUrl = `https://github.com/${REPO}/releases/download/${tag}/${path.basename(setupExe)}`;
  const apkUrl = `https://github.com/${REPO}/releases/download/${tag}/${path.basename(namedApk)}`;

  // 4. Upload to GitHub Release
  console.log(`\n[3/4] Publicando Release ${tag} no GitHub...`);
  try {
    execFileSync('gh', ['release', 'view', tag, '--repo', REPO], { stdio: 'ignore' });
    execFileSync('gh', ['release', 'upload', tag, setupExe, namedApk, '--clobber', '--repo', REPO], {
      stdio: 'inherit',
    });
  } catch {
    execFileSync(
      'gh',
      [
        'release',
        'create',
        tag,
        setupExe,
        namedApk,
        '--repo',
        REPO,
        '--title',
        `Rafz Studio Launcher v${version}`,
        '--notes',
        notes,
      ],
      { stdio: 'inherit' },
    );
  }

  // 5. Update catalog/catalog.json selfUpdate section & push
  console.log('\n[4/4] Atualizando catalog/catalog.json e enviando para main...');
  const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
  catalog.updatedAt = new Date().toISOString();
  catalog.selfUpdate = catalog.selfUpdate || {};
  catalog.selfUpdate.desktop = {
    latestVersion: version,
    downloadUrl: exeUrl,
    fileSizeBytes: exeStat.size,
    sha256: exeSha,
    releaseNotes: notes,
  };
  catalog.selfUpdate.mobile = {
    ...(catalog.selfUpdate.mobile || {
      appId: 'rafz-studio-mobile',
      name: 'Rafz Studio Mobile',
      packageId: 'com.rafz.studio',
      minSdk: 24,
      releases: [],
    }),
    latestVersion: version,
    versionCode,
    downloadUrl: apkUrl,
    fileSizeBytes: apkStat.size,
    sha256: apkSha,
    releases: [
      {
        version,
        versionCode,
        releaseDate: new Date().toISOString().slice(0, 10),
        title: `Rafz Studio Mobile v${version}`,
        highlights: notes.split('|').map((s) => s.trim()).filter(Boolean),
      },
      ...((catalog.selfUpdate.mobile?.releases || []).filter((r) => r.version !== version)),
    ],
  };

  fs.writeFileSync(CATALOG_PATH, `${JSON.stringify(catalog, null, 2)}\n`, 'utf8');

  execFileSync('git', ['-C', ROOT, 'add', 'catalog/catalog.json', 'apps/desktop/package.json', 'apps/mobile/android/app/build.gradle', 'scripts/publish-launcher.mjs'], {
    stdio: 'inherit',
  });
  execFileSync('git', ['-C', ROOT, 'commit', '-m', `release(launcher): v${version}`], {
    stdio: 'inherit',
  });
  execFileSync(
    'git',
    [
      '-C',
      ROOT,
      '-c',
      'credential.helper=',
      '-c',
      'credential.helper=!gh auth git-credential',
      '-c',
      'http.postBuffer=524288000',
      'push',
      'origin',
      'main',
    ],
    { stdio: 'inherit' },
  );

  // Limpa releases antigos launcher-v* no GitHub para manter a aba Releases sempre limpa
  try {
    const raw = execFileSync(
      'gh',
      ['release', 'list', '--repo', REPO, '--limit', '50', '--json', 'tagName'],
      { encoding: 'utf8' },
    );
    const releases = JSON.parse(raw);
    for (const rel of releases) {
      if (typeof rel.tagName === 'string' && /^launcher-v\d+\.\d+\.\d+$/.test(rel.tagName) && rel.tagName !== tag) {
        console.log(`Removendo release antigo do launcher no GitHub: ${rel.tagName}`);
        execFileSync(
          'gh',
          ['release', 'delete', rel.tagName, '--repo', REPO, '--yes', '--cleanup-tag'],
          { stdio: 'inherit' },
        );
      }
    }
  } catch (err) {
    console.warn('Aviso ao limpar releases antigos no GitHub:', err instanceof Error ? err.message : err);
  }

  console.log(`\nRafz Studio v${version} publicado! Todos os launchers já detectarão a atualização automaticamente.`);
}

main();
