import { motion } from 'framer-motion';
import {
  formatBytes,
  formatVersion,
  hasOtherPlatform,
  type AppRuntimeStatus,
  type CatalogApp,
  type DirectUpdatePlan,
  type InstalledAppRecord,
  type TransferProgress,
} from '@rafz/shared';
import {
  PlatformBadge,
  PrimaryActionCTA,
  SPRING_SNAPPY,
  VersionJumpBadge,
} from '@rafz/shared/ui';
import {
  FolderOpen,
  Link2,
  ShieldAlert,
  Smartphone,
  Trash2,
  Wrench,
} from 'lucide-react';

interface HeroShowcaseProps {
  app: CatalogApp;
  status: AppRuntimeStatus;
  plan: DirectUpdatePlan | null;
  installed?: InstalledAppRecord;
  progress?: TransferProgress | null;
  errorMessage?: string;
  onPrimaryAction: () => void;
  onPauseToggle: () => void;
  onCancel: () => void;
  onKillAndUpdate: () => void;
  onCreateShortcut: () => void;
  onOpenFolder: () => void;
  onRepair: () => void;
  onUninstall: () => void;
}

export function HeroShowcase({
  app,
  status,
  plan,
  installed,
  progress,
  errorMessage,
  onPrimaryAction,
  onPauseToggle,
  onCancel,
  onKillAndUpdate,
  onCreateShortcut,
  onOpenFolder,
  onRepair,
  onUninstall,
}: HeroShowcaseProps) {
  const winArtifact = app.platforms.windows;
  const alsoAndroid = hasOtherPlatform(app, 'windows') === 'android';
  const isTransferBusy =
    status === 'downloading' ||
    status === 'paused' ||
    status === 'verifying' ||
    status === 'extracting' ||
    status === 'installing';

  return (
    <motion.section
      key={app.id}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={SPRING_SNAPPY}
      className="relative overflow-hidden rounded-3xl border border-white/[0.09] bg-[#11131A]/75"
    >
      {/* Widescreen backdrop banner */}
      <div className="relative min-h-[300px] w-full overflow-hidden lg:min-h-[330px]">
        <img
          src={app.bannerUrl}
          alt={app.name}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(90deg, rgba(8,9,12,0.96) 0%, rgba(8,9,12,0.74) 48%, rgba(8,9,12,0.18) 100%), linear-gradient(180deg, rgba(8,9,12,0.1) 0%, rgba(17,19,26,0.96) 100%)',
          }}
        />

        {/* Hero foreground */}
        <div className="relative z-10 flex min-h-[300px] flex-col justify-end p-7 lg:min-h-[330px] lg:p-9">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            {winArtifact && <PlatformBadge platform="windows" />}
            {alsoAndroid && (
              <PlatformBadge platform="android" label="Também no Android" />
            )}
            <span className="rounded-full border border-white/[0.1] bg-black/30 px-2.5 py-1 text-[11px] font-medium text-[#C7CFDF]">
              {app.genre}
            </span>
            {plan && <VersionJumpBadge plan={plan} accentColor={app.accentColor} />}
          </div>

          <div className="flex items-start gap-4">
            <img
              src={app.iconUrl}
              alt=""
              width={64}
              height={64}
              className="hidden h-16 w-16 shrink-0 rounded-2xl border border-white/[0.14] shadow-2xl sm:block"
            />
            <div className="min-w-0 max-w-2xl">
              <h1 className="font-display text-3xl font-bold tracking-tight text-[#F3F5F9] lg:text-4xl">
                {app.name}
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-[#C7CFDF] lg:text-[15px]">
                {app.tagline}
              </p>
            </div>
          </div>

          {/* Action bar */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              {winArtifact ? (
                <PrimaryActionCTA
                  status={status}
                  accentColor={app.accentColor}
                  targetVersion={winArtifact.latestVersion}
                  progress={progress}
                  hasPendingUpdate={plan?.status === 'update_available'}
                  onPrimaryAction={onPrimaryAction}
                  onPauseToggle={onPauseToggle}
                  onCancel={onCancel}
                  onKillAndUpdate={onKillAndUpdate}
                  errorMessage={errorMessage}
                />
              ) : (
                <div className="inline-flex h-[50px] items-center gap-2 rounded-xl border border-sky-400/30 bg-sky-500/15 px-5 text-sm font-medium text-sky-100">
                  <Smartphone className="h-4 w-4" aria-hidden="true" />
                  <span>Exclusivo para Android (instale pelo app mobile)</span>
                </div>
              )}

              {winArtifact && (
                <div className="font-mono-tech flex flex-col text-[11px] text-[#9BA3B4]">
                  <span>
                    {installed
                      ? `Instalado ${formatVersion(installed.version)}`
                      : `Versão ${formatVersion(winArtifact.latestVersion)}`}
                  </span>
                  <span>{formatBytes(winArtifact.fileSizeBytes)}</span>
                </div>
              )}
            </div>

            {winArtifact && installed && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={onCreateShortcut}
                  disabled={isTransferBusy}
                  title="Criar atalho na Área de Trabalho"
                  aria-label="Criar atalho na Área de Trabalho"
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.1] bg-[#0B0D13]/70 text-[#C7CFDF] backdrop-blur transition-colors hover:border-white/[0.22] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Link2 className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onOpenFolder}
                  title="Abrir pasta de instalação"
                  aria-label="Abrir pasta de instalação"
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.1] bg-[#0B0D13]/70 text-[#C7CFDF] backdrop-blur transition-colors hover:border-white/[0.22] hover:text-white"
                >
                  <FolderOpen className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onRepair}
                  disabled={isTransferBusy}
                  title="Reparar arquivos"
                  aria-label="Reparar arquivos"
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.1] bg-[#0B0D13]/70 text-[#C7CFDF] backdrop-blur transition-colors hover:border-white/[0.22] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Wrench className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onUninstall}
                  disabled={isTransferBusy}
                  title="Desinstalar aplicativo"
                  aria-label="Desinstalar aplicativo"
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.1] bg-[#0B0D13]/70 text-[#C7CFDF] backdrop-blur transition-colors hover:border-red-400/40 hover:bg-red-500/15 hover:text-red-200 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Process lock contextual warning */}
      {status === 'running' && plan?.status === 'update_available' && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-amber-400/25 bg-amber-500/10 px-7 py-3 text-xs text-amber-100">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
            <span>
              O executável{' '}
              <strong className="font-mono-tech">{winArtifact?.executableRelativePath}</strong> está
              em execução. Encerre com segurança antes de aplicar o salto para{' '}
              <strong className="font-mono-tech">{formatVersion(plan.targetVersion)}</strong>.
            </span>
          </div>
          <button
            type="button"
            onClick={onKillAndUpdate}
            className="rounded-lg bg-amber-400 px-3 py-1.5 font-semibold text-[#08090C] transition-[filter] hover:brightness-110"
          >
            Encerrar e atualizar
          </button>
        </div>
      )}
    </motion.section>
  );
}
