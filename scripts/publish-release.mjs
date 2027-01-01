#!/usr/bin/env node
/**
 * Rafz Studio — Publicador Oficial de Releases
 *
 * Uso (a partir da raiz de C:\Projetos\rafz-studio):
 *   node scripts/publish-release.mjs \
 *     --app anti-mafia \
 *     --platform windows \
 *     --version 1.1.0 \
 *     --file "C:\Projetos\jogo\build\AntiMafia.exe" \
 *     --title "Novo mapa e balanceamento" \
 *     --notes "Adicionada fase nova|Melhoria de FPS em 15%"
 *
 * Para Android (.apk):
 *   node scripts/publish-release.mjs \
 *     --app chess-assist \
 *     --platform android \
 *     --version 1.1.0 \
 *     --versionCode 2 \
 *     --file "C:\Users\perei\OneDrive\Documentos\VSCODE\chess_assistant\release\Chess Assist 1.1.0.apk" \
 *     --title "Novos puzzles e melhorias no Stockfish" \
 *     --notes "100 novos puzzles|Correção de layout em telas pequenas"
 *
 * Opcionais:
 *   --tagline "Nova tagline curta para a Visão Geral"
 *   --description "Nova descrição completa para a Visão Geral"
 *   --no-upload   (apenas empacota, calcula SHA-256 e atualiza catalog.json localmente)
 */

import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CATALOG_PATH = path.join(ROOT, 'catalog', 'catalog.json');
const STAGE_DIR = path.join(ROOT, '.release-staging');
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

function zipExe(srcPath, entryName, destZip) {
  fs.mkdirSync(STAGE_DIR, { recursive: true });
  if (fs.existsSync(destZip)) fs.rmSync(destZip, { force: true });

  const tmpDir = path.join(STAGE_DIR, `tmp_${Date.now()}`);
  fs.mkdirSync(tmpDir, { recursive: true });
  fs.copyFileSync(srcPath, path.join(tmpDir, entryName));

  const psScript = `
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    [System.IO.Compression.ZipFile]::CreateFromDirectory('${tmpDir.replace(/'/g, "''")}', '${destZip.replace(/'/g, "''")}', [System.IO.Compression.CompressionLevel]::Fastest, $false)
  `;
  execFileSync('powershell', ['-NoProfile', '-Command', psScript], { stdio: 'inherit' });
  fs.rmSync(tmpDir, { recursive: true, force: true });
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const appId = args.app;
  const platform = args.platform;
  const version = args.version;
  const inputFile = args.file;
  const title = args.title || `Atualização v${version}`;
  const notesRaw = args.notes || 'Melhorias gerais e correções de estabilidade.';

  if (!appId || !platform || !version || !inputFile) {
    console.error(
      'Uso obrigatório: --app <id> --platform <windows|android> --version <semver> --file <caminho> [--versionCode <int>] [--title "..."] [--notes "item1|item2"]',
    );
    process.exit(1);
  }

  if (!fs.existsSync(inputFile)) {
    console.error(`Arquivo não encontrado: ${inputFile}`);
    process.exit(1);
  }

  const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
  const appEntry = catalog.apps.find((a) => a.id === appId);
  if (!appEntry) {
    console.error(`appId "${appId}" não encontrado em catalog/catalog.json.`);
    process.exit(1);
  }

  const artifact = appEntry.platforms?.[platform];
  if (!artifact) {
    console.error(`App "${appId}" não possui bloco platforms.${platform}.`);
    process.exit(1);
  }

  fs.mkdirSync(STAGE_DIR, { recursive: true });

  let assetPath;
  let assetName;
  if (platform === 'windows') {
    assetName = `${appId}-${version}-win.zip`;
    assetPath = path.join(STAGE_DIR, assetName);
    if (inputFile.toLowerCase().endsWith('.zip')) {
      fs.copyFileSync(inputFile, assetPath);
    } else {
      const exeName = path.basename(artifact.executableRelativePath);
      console.log(`Compactando ${inputFile} como ${exeName} -> ${assetName}...`);
      zipExe(inputFile, exeName, assetPath);
    }
  } else {
    assetName = `${appId}-${version}.apk`;
    assetPath = path.join(STAGE_DIR, assetName);
    fs.copyFileSync(inputFile, assetPath);
  }

  const stat = fs.statSync(assetPath);
  const sha256 = sha256File(assetPath);
  const tag = `${appId}-v${version}`;
  const downloadUrl = `https://github.com/${REPO}/releases/download/${tag}/${assetName}`;
  const highlights = String(notesRaw)
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean);

  artifact.latestVersion = version;
  artifact.downloadUrl = downloadUrl;
  artifact.fileSizeBytes = stat.size;
  artifact.sha256 = sha256;

  const releaseNote = {
    version,
    releaseDate: new Date().toISOString().slice(0, 10),
    title,
    highlights,
  };

  if (platform === 'android') {
    const code = Number.parseInt(String(args.versionCode ?? artifact.versionCode + 1), 10);
    artifact.versionCode = code;
    releaseNote.versionCode = code;
  }

  artifact.releases = [
    releaseNote,
    ...(artifact.releases || []).filter((r) => r.version !== version),
  ];

  if (typeof args.tagline === 'string' && args.tagline.trim()) {
    appEntry.tagline = args.tagline.trim();
  }
  if (typeof args.description === 'string' && args.description.trim()) {
    appEntry.description = args.description.trim();
  }

  catalog.updatedAt = new Date().toISOString();
  fs.writeFileSync(CATALOG_PATH, `${JSON.stringify(catalog, null, 2)}\n`, 'utf8');

  console.log(`Catalogo atualizado: ${appId} (${platform}) -> v${version}`);
  console.log(`Tamanho: ${stat.size} bytes | SHA-256: ${sha256}`);

  if (!args['no-upload']) {
    console.log(`Subindo release ${tag} no GitHub (${REPO})...`);
    try {
      execFileSync(
        'gh',
        ['release', 'view', tag, '--repo', REPO],
        { stdio: 'ignore' },
      );
      execFileSync(
        'gh',
        ['release', 'upload', tag, assetPath, '--clobber', '--repo', REPO],
        { stdio: 'inherit' },
      );
    } catch {
      execFileSync(
        'gh',
        [
          'release',
          'create',
          tag,
          assetPath,
          '--repo',
          REPO,
          '--title',
          `${appEntry.name} v${version}`,
          '--notes',
          `${title}\n\n${highlights.map((h) => `- ${h}`).join('\n')}`,
        ],
        { stdio: 'inherit' },
      );
    }

    console.log('Commitando e enviando catalog/catalog.json para o GitHub...');
    execFileSync('git', ['-C', ROOT, 'add', 'catalog/catalog.json'], { stdio: 'inherit' });
    execFileSync(
      'git',
      ['-C', ROOT, 'commit', '-m', `release(${appId}): v${version} (${platform})`],
      { stdio: 'inherit' },
    );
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

    // Limpa releases antigos <appId>-v* que não são mais referenciados em nenhuma URL do catalog.json
    try {
      const catalogText = fs.readFileSync(CATALOG_PATH, 'utf8');
      const raw = execFileSync(
        'gh',
        ['release', 'list', '--repo', REPO, '--limit', '50', '--json', 'tagName'],
        { encoding: 'utf8' },
      );
      const releases = JSON.parse(raw);
      for (const rel of releases) {
        const oldTag = rel.tagName;
        if (
          typeof oldTag === 'string' &&
          oldTag.startsWith(`${appId}-v`) &&
          oldTag !== tag &&
          !catalogText.includes(`/releases/download/${oldTag}/`)
        ) {
          console.log(`Removendo release antigo não utilizado: ${oldTag}`);
          execFileSync(
            'gh',
            ['release', 'delete', oldTag, '--repo', REPO, '--yes', '--cleanup-tag'],
            { stdio: 'inherit' },
          );
        }
      }
    } catch (err) {
      console.warn('Aviso ao limpar releases antigos:', err instanceof Error ? err.message : err);
    }

    // Remove staging local após upload
    try {
      fs.rmSync(assetPath, { force: true });
    } catch {}

    console.log('Publicação concluída! O Rafz Studio já exibe a atualização automaticamente.');
  }
}

main();
