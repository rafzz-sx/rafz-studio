import { AnimatePresence, motion } from 'framer-motion';
import { formatBytes, type PlatformType } from '@rafz/shared';
import { SPRING_SHEET } from '@rafz/shared/ui';
import { AlertTriangle, Check, Copy, FileUp, Loader2, Terminal, X } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import type { FileHashResult } from '../../electron/ipc/types';
import { desktopClient, hashBrowserFile, isElectronEnv } from '../bridge/desktopClient';

interface DevReleaseHelperModalProps {
  open: boolean;
  onClose: () => void;
  onCopy: (text: string, label: string) => void;
}

export function DevReleaseHelperModal({ open, onClose, onCopy }: DevReleaseHelperModalProps) {
  const [platform, setPlatform] = useState<PlatformType>('windows');
  const [appId, setAppId] = useState('anti-mafia');
  const [version, setVersion] = useState('1.1.0');
  const [versionCode, setVersionCode] = useState('2');
  const [exeOrPkg, setExeOrPkg] = useState('AntiMafia.exe');
  const [downloadUrl, setDownloadUrl] = useState(
    'https://github.com/rafzz-sx/rafz-studio/releases/download/anti-mafia-v1.1.0/anti-mafia-1.1.0-win.zip',
  );
  const [title, setTitle] = useState('Nova atualização com melhorias de performance');
  const [highlightsText, setHighlightsText] = useState(
    'Otimização de shaders e carregamento mais rápido.\nCorreções gerais reportadas pela comunidade.',
  );
  const [hashInfo, setHashInfo] = useState<FileHashResult | null>(null);
  const [hashError, setHashError] = useState<string | null>(null);
  const [hashing, setHashing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [copied, setCopied] = useState(false);

  const processDroppedFile = async (file: File) => {
    setHashing(true);
    setHashError(null);
    try {
      // Electron 33+ sandbox-safe path resolution via preload webUtils.getPathForFile
      const nativePath = isElectronEnv() ? desktopClient.getPathForFile(file) : null;
      const result = nativePath
        ? await desktopClient.hashLocalFile(nativePath)
        : await hashBrowserFile(file);

      setHashInfo(result);
      if (file.name.toLowerCase().endsWith('.apk')) {
        setPlatform('android');
        setExeOrPkg('com.chessassist.app');
      } else if (file.name.toLowerCase().endsWith('.zip')) {
        setPlatform('windows');
      }
      setDownloadUrl(
        `https://github.com/rafzz-sx/rafz-studio/releases/download/${appId}-v${version}/${file.name}`,
      );
    } catch (error) {
      setHashError(
        error instanceof Error ? error.message : 'Não foi possível calcular o hash SHA-256.',
      );
    } finally {
      setHashing(false);
    }
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files[0];
    if (file) void processDroppedFile(file);
  };

  const handlePickNative = async () => {
    setHashError(null);
    if (isElectronEnv()) {
      setHashing(true);
      try {
        const result = await desktopClient.selectLocalPackage();
        if (result) {
          setHashInfo(result);
          if (result.fileName.toLowerCase().endsWith('.apk')) {
            setPlatform('android');
            setExeOrPkg('com.chessassist.app');
          } else if (result.fileName.toLowerCase().endsWith('.zip')) {
            setPlatform('windows');
          }
          setDownloadUrl(
            `https://github.com/rafzz-sx/rafz-studio/releases/download/${appId}-v${version}/${result.fileName}`,
          );
        }
      } catch (error) {
        setHashError(
          error instanceof Error ? error.message : 'Falha ao ler o pacote selecionado.',
        );
      } finally {
        setHashing(false);
      }
    } else {
      document.getElementById('rafz-dev-file-input')?.click();
    }
  };

  const generatedJson = useMemo(() => {
    const highlights = highlightsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    const parsedCode = Number.parseInt(versionCode, 10) || 10000;
    const releaseEntry = {
      version: version.trim() || '1.0.0',
      ...(platform === 'android' ? { versionCode: parsedCode } : {}),
      releaseDate: new Date().toISOString().slice(0, 10),
      title: title.trim() || 'Nova versão',
      highlights,
    };

    const payload =
      platform === 'windows'
        ? {
            latestVersion: releaseEntry.version,
            executableRelativePath: exeOrPkg.trim(),
            downloadUrl: downloadUrl.trim(),
            fileSizeBytes: hashInfo?.fileSizeBytes ?? 0,
            sha256: hashInfo?.sha256 ?? '<arraste-o-zip-acima>',
            preservePaths: ['user/saves', 'config.json'],
            releases: [releaseEntry],
          }
        : {
            latestVersion: releaseEntry.version,
            versionCode: parsedCode,
            packageId: exeOrPkg.trim(),
            downloadUrl: downloadUrl.trim(),
            fileSizeBytes: hashInfo?.fileSizeBytes ?? 0,
            sha256: hashInfo?.sha256 ?? '<arraste-o-apk-acima>',
            releases: [releaseEntry],
          };

    return JSON.stringify(payload, null, 2);
  }, [downloadUrl, exeOrPkg, hashInfo, highlightsText, platform, title, version, versionCode]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dev-helper-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={SPRING_SHEET}
            className="relative z-10 flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-white/[0.12] bg-[#101219] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/20 text-violet-300">
                  <Terminal className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 id="dev-helper-title" className="font-display text-base font-semibold text-[#F3F5F9]">
                    Dev Release Helper
                  </h2>
                  <p className="text-xs text-[#9BA3B4]">
                    Arraste um `.zip` ou `.apk` para calcular SHA-256 em streaming e gerar o JSON do catalog.json
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar Dev Release Helper"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-[#9BA3B4] hover:bg-white/[0.08] hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid flex-1 gap-5 overflow-y-auto p-6 lg:grid-cols-2">
              <div className="space-y-4">
                <div
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      void handlePickNative();
                    }
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={handleDrop}
                  onClick={() => void handlePickNative()}
                  className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
                    dragging
                      ? 'border-violet-400 bg-violet-500/15'
                      : 'border-white/[0.14] bg-[#0B0D13] hover:border-white/[0.26]'
                  }`}
                >
                  <input
                    id="rafz-dev-file-input"
                    type="file"
                    accept=".zip,.apk"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void processDroppedFile(file);
                    }}
                  />
                  {hashing ? (
                    <Loader2 className="h-7 w-7 animate-spin text-violet-300" aria-hidden="true" />
                  ) : (
                    <FileUp className="h-7 w-7 text-violet-300" aria-hidden="true" />
                  )}
                  <p className="mt-2.5 text-sm font-medium text-[#F3F5F9]">
                    {hashInfo ? hashInfo.fileName : 'Solte seu .zip ou .apk aqui'}
                  </p>
                  <p className="font-mono-tech mt-1 text-xs text-[#9BA3B4]">
                    {hashInfo
                      ? `${formatBytes(hashInfo.fileSizeBytes)} · SHA-256 calculado`
                      : 'ou clique para selecionar o arquivo local'}
                  </p>
                </div>

                {hashError && (
                  <div className="flex items-center gap-2 rounded-xl border border-red-400/35 bg-red-500/15 px-3 py-2 text-xs text-red-200">
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{hashError}</span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-xs text-[#9BA3B4]">
                    Plataforma
                    <select
                      value={platform}
                      onChange={(e) => {
                        const next = e.target.value as PlatformType;
                        setPlatform(next);
                        setExeOrPkg(
                          next === 'android' ? 'com.chessassist.app' : 'AntiMafia.exe',
                        );
                      }}
                      className="mt-1 w-full rounded-xl border border-white/[0.1] bg-[#08090C] px-3 py-2 text-xs text-[#F3F5F9]"
                    >
                      <option value="windows">Windows (.zip)</option>
                      <option value="android">Android (.apk)</option>
                    </select>
                  </label>
                  <label className="block text-xs text-[#9BA3B4]">
                    appId
                    <input
                      value={appId}
                      onChange={(e) => setAppId(e.target.value)}
                      className="font-mono-tech mt-1 w-full rounded-xl border border-white/[0.1] bg-[#08090C] px-3 py-2 text-xs text-[#F3F5F9]"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-xs text-[#9BA3B4]">
                    Versão (SemVer)
                    <input
                      value={version}
                      onChange={(e) => setVersion(e.target.value)}
                      className="font-mono-tech mt-1 w-full rounded-xl border border-white/[0.1] bg-[#08090C] px-3 py-2 text-xs text-[#F3F5F9]"
                    />
                  </label>
                  {platform === 'android' ? (
                    <label className="block text-xs text-[#9BA3B4]">
                      versionCode
                      <input
                        value={versionCode}
                        onChange={(e) => setVersionCode(e.target.value)}
                        className="font-mono-tech mt-1 w-full rounded-xl border border-white/[0.1] bg-[#08090C] px-3 py-2 text-xs text-[#F3F5F9]"
                      />
                    </label>
                  ) : (
                    <label className="block text-xs text-[#9BA3B4]">
                      Executável relativo
                      <input
                        value={exeOrPkg}
                        onChange={(e) => setExeOrPkg(e.target.value)}
                        className="font-mono-tech mt-1 w-full rounded-xl border border-white/[0.1] bg-[#08090C] px-3 py-2 text-xs text-[#F3F5F9]"
                      />
                    </label>
                  )}
                </div>

                {platform === 'android' && (
                  <label className="block text-xs text-[#9BA3B4]">
                    packageId
                    <input
                      value={exeOrPkg}
                      onChange={(e) => setExeOrPkg(e.target.value)}
                      className="font-mono-tech mt-1 w-full rounded-xl border border-white/[0.1] bg-[#08090C] px-3 py-2 text-xs text-[#F3F5F9]"
                    />
                  </label>
                )}

                <label className="block text-xs text-[#9BA3B4]">
                  URL do GitHub Release
                  <input
                    value={downloadUrl}
                    onChange={(e) => setDownloadUrl(e.target.value)}
                    className="font-mono-tech mt-1 w-full rounded-xl border border-white/[0.1] bg-[#08090C] px-3 py-2 text-xs text-[#F3F5F9]"
                  />
                </label>

                <label className="block text-xs text-[#9BA3B4]">
                  Título do changelog
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-white/[0.1] bg-[#08090C] px-3 py-2 text-xs text-[#F3F5F9]"
                  />
                </label>

                <label className="block text-xs text-[#9BA3B4]">
                  Destaques (1 por linha)
                  <textarea
                    rows={3}
                    value={highlightsText}
                    onChange={(e) => setHighlightsText(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-white/[0.1] bg-[#08090C] px-3 py-2 text-xs text-[#F3F5F9]"
                  />
                </label>
              </div>

              <div className="flex flex-col">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-medium text-[#9BA3B4]">
                    JSON pronto para catalog/catalog.json
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onCopy(generatedJson, 'Bloco JSON copiado!');
                      setCopied(true);
                      window.setTimeout(() => setCopied(false), 1600);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-violet-500 px-3 py-1.5 text-xs font-semibold text-white transition-[filter] hover:brightness-110"
                  >
                    {copied ? (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    Copiar JSON
                  </button>
                </div>
                <pre className="font-mono-tech flex-1 overflow-auto rounded-2xl border border-white/[0.08] bg-[#08090C] p-4 text-[11px] leading-relaxed text-[#C7CFDF]">
                  {generatedJson}
                </pre>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
