import { motion, type MotionStyle } from 'framer-motion';
import {
  AlertTriangle,
  Download,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  ShieldCheck,
  Square,
  X,
} from 'lucide-react';
import { formatBytes, formatEta, formatSpeed } from '../core/format';
import { formatVersion } from '../core/semver';
import type { AppRuntimeStatus, TransferProgress } from '../core/types';
import { SPRING_SNAPPY, TAP_FEEDBACK } from './motion';

interface PrimaryActionCTAProps {
  status: AppRuntimeStatus;
  accentColor: string;
  targetVersion: string;
  progress?: TransferProgress | null;
  hasPendingUpdate?: boolean;
  size?: 'desktop' | 'mobile';
  onPrimaryAction: () => void;
  onPauseToggle?: () => void;
  onCancel?: () => void;
  onKillAndUpdate?: () => void;
  disabled?: boolean;
  errorMessage?: string;
}

const PHASE_LABELS: Record<TransferProgress['phase'], string> = {
  downloading: 'Baixando pacote',
  verifying: 'Verificando SHA-256',
  extracting: 'Extraindo e preservando saves',
  installing: 'Abrindo instalador Android',
};

export function PrimaryActionCTA({
  status,
  accentColor,
  targetVersion,
  progress,
  hasPendingUpdate = false,
  size = 'desktop',
  onPrimaryAction,
  onPauseToggle,
  onCancel,
  onKillAndUpdate,
  disabled = false,
  errorMessage,
}: PrimaryActionCTAProps) {
  const isMobile = size === 'mobile';
  const heightClass = isMobile ? 'min-h-[52px] w-full' : 'h-[50px] min-w-[230px]';
  const isBusy =
    status === 'downloading' ||
    status === 'paused' ||
    status === 'verifying' ||
    status === 'extracting' ||
    status === 'installing';

  const glowStyle = {
    '--cta-glow': `${accentColor}90`,
  } as MotionStyle;

  if (isBusy) {
    const safeProgress: TransferProgress = progress ?? {
      appId: '',
      phase:
        status === 'verifying'
          ? 'verifying'
          : status === 'extracting'
            ? 'extracting'
            : status === 'installing'
              ? 'installing'
              : 'downloading',
      progress: 0,
      downloadedBytes: 0,
      totalBytes: 0,
      speedBytesPerSec: 0,
      etaSeconds: 0,
      message: 'Conectando...',
    };

    const numericProgress = Number.isFinite(safeProgress.progress) ? safeProgress.progress : 0;
    const clamped = Math.max(0, Math.min(100, numericProgress));
    const canPause = status === 'downloading' || status === 'paused';

    return (
      <div className={`flex items-center gap-2 ${isMobile ? 'w-full' : ''}`}>
        <div
          className={`relative ${heightClass} ${
            isMobile ? 'flex-1' : 'min-w-[290px]'
          } overflow-hidden rounded-xl border border-white/[0.14] bg-[#141722]/90 px-4 py-2`}
          role="progressbar"
          aria-valuenow={Math.round(clamped)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={PHASE_LABELS[safeProgress.phase]}
        >
          <motion.div
            aria-hidden="true"
            initial={false}
            animate={{ width: `${clamped}%` }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="shimmer-bar absolute inset-y-0 left-0 overflow-hidden"
            style={{
              background: `linear-gradient(90deg, ${accentColor}40 0%, ${accentColor}88 100%)`,
            }}
          />
          <div className="relative z-10 flex h-full items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2">
              {safeProgress.phase === 'verifying' ? (
                <ShieldCheck className="h-4 w-4 shrink-0 text-white" aria-hidden="true" />
              ) : (
                <Loader2
                  className={`h-4 w-4 shrink-0 text-white ${
                    status === 'paused' ? '' : 'animate-spin'
                  }`}
                  aria-hidden="true"
                />
              )}
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold text-white">
                  {status === 'paused'
                    ? 'Download pausado'
                    : safeProgress.message || PHASE_LABELS[safeProgress.phase]}
                </div>
                <div className="font-mono-tech flex items-center gap-2 truncate text-[11px] text-white/80">
                  {safeProgress.phase === 'downloading' ? (
                    <>
                      <span>{formatSpeed(safeProgress.speedBytesPerSec)}</span>
                      <span className="opacity-50">/</span>
                      <span>ETA {formatEta(safeProgress.etaSeconds)}</span>
                      {!isMobile && safeProgress.totalBytes > 0 && (
                        <>
                          <span className="opacity-50">/</span>
                          <span>
                            {formatBytes(safeProgress.downloadedBytes)} de{' '}
                            {formatBytes(safeProgress.totalBytes)}
                          </span>
                        </>
                      )}
                    </>
                  ) : (
                    <span>Integridade criptográfica</span>
                  )}
                </div>
              </div>
            </div>
            <span className="font-mono-tech shrink-0 text-sm font-semibold text-white">
              {Math.round(clamped)}%
            </span>
          </div>
        </div>

        {canPause && onPauseToggle && (
          <motion.button
            type="button"
            whileTap={TAP_FEEDBACK}
            transition={SPRING_SNAPPY}
            onClick={onPauseToggle}
            aria-label={status === 'paused' ? 'Retomar download' : 'Pausar download'}
            className="flex h-[50px] w-[50px] shrink-0 items-center justify-center rounded-xl border border-white/[0.12] bg-white/[0.06] text-[#F3F5F9] transition-colors hover:border-white/[0.22] hover:bg-white/[0.12]"
          >
            {status === 'paused' ? (
              <Play className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Pause className="h-4 w-4" aria-hidden="true" />
            )}
          </motion.button>
        )}

        {onCancel && (
          <motion.button
            type="button"
            whileTap={TAP_FEEDBACK}
            transition={SPRING_SNAPPY}
            onClick={onCancel}
            aria-label="Cancelar operação"
            className="flex h-[50px] w-[50px] shrink-0 items-center justify-center rounded-xl border border-white/[0.12] bg-white/[0.06] text-[#F3F5F9] transition-colors hover:border-red-400/40 hover:bg-red-500/20 hover:text-red-200"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </motion.button>
        )}
      </div>
    );
  }

  if (status === 'running') {
    return (
      <div className={`flex flex-wrap items-center gap-2.5 ${isMobile ? 'w-full' : ''}`}>
        <div
          className={`${heightClass} flex items-center justify-center gap-2.5 rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-5 text-sm font-semibold text-emerald-200`}
        >
          <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
          Em execução
        </div>
        {hasPendingUpdate && onKillAndUpdate && (
          <motion.button
            type="button"
            whileTap={disabled ? undefined : TAP_FEEDBACK}
            transition={SPRING_SNAPPY}
            onClick={onKillAndUpdate}
            disabled={disabled}
            style={{ backgroundColor: accentColor, ...glowStyle }}
            className={`cta-update-pulse ${heightClass} flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl px-5 text-sm font-semibold text-[#08090C] transition-[filter,opacity] duration-150 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45`}
          >
            <Square className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Encerrar e atualizar</span>
          </motion.button>
        )}
      </div>
    );
  }

  if (status === 'error') {
    return (
      <motion.button
        type="button"
        whileTap={disabled ? undefined : TAP_FEEDBACK}
        transition={SPRING_SNAPPY}
        onClick={onPrimaryAction}
        disabled={disabled}
        title={errorMessage}
        className={`${heightClass} flex cursor-pointer items-center justify-center gap-2.5 whitespace-nowrap rounded-xl border border-red-400/40 bg-red-500/20 px-6 text-sm font-semibold text-red-100 transition-colors hover:bg-red-500/30 disabled:cursor-not-allowed disabled:opacity-45`}
      >
        <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>Tentar novamente</span>
      </motion.button>
    );
  }

  const isUpdate = status === 'update_available';
  const isInstalled = status === 'installed';
  const formattedVersion = formatVersion(targetVersion);

  const label = isUpdate
    ? `Atualizar para ${formattedVersion}`
    : isInstalled
      ? 'Abrir'
      : `Instalar ${formattedVersion}`;

  const Icon = isUpdate ? RefreshCw : isInstalled ? Play : Download;

  return (
    <motion.button
      type="button"
      whileTap={disabled ? undefined : TAP_FEEDBACK}
      whileHover={disabled ? undefined : { y: -1 }}
      transition={SPRING_SNAPPY}
      onClick={onPrimaryAction}
      disabled={disabled}
      style={{
        backgroundColor: isInstalled ? '#F3F5F9' : accentColor,
        color: '#08090C',
        ...glowStyle,
      }}
      className={`${heightClass} ${
        isUpdate ? 'cta-update-pulse' : ''
      } inline-flex cursor-pointer items-center justify-center gap-2.5 whitespace-nowrap rounded-xl px-6 text-sm font-semibold tracking-tight transition-[filter,opacity] duration-150 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45`}
    >
      <Icon className="h-4 w-4 shrink-0" strokeWidth={2.2} aria-hidden="true" />
      <span>{label}</span>
    </motion.button>
  );
}
