import { motion } from 'framer-motion';
import {
  formatBytes,
  formatVersion,
  type AppRuntimeStatus,
  type CatalogApp,
  type DirectUpdatePlan,
  type InstalledAppRecord,
  type TransferProgress,
} from '@rafz/shared';
import {
  PrimaryActionCTA,
  SPRING_SNAPPY,
  VersionJumpBadge,
} from '@rafz/shared/ui';
import { ChevronRight, ShieldCheck } from 'lucide-react';

interface AppShowcaseCardProps {
  app: CatalogApp;
  status: AppRuntimeStatus;
  plan: DirectUpdatePlan;
  installed?: InstalledAppRecord;
  progress?: TransferProgress | null;
  errorMessage?: string;
  onPrimaryAction: () => void;
  onCancel: () => void;
  onOpenDetails: () => void;
}

export function AppShowcaseCard({
  app,
  status,
  plan,
  installed,
  progress,
  errorMessage,
  onPrimaryAction,
  onCancel,
  onOpenDetails,
}: AppShowcaseCardProps) {
  const android = app.platforms.android;
  if (!android) return null;

  return (
    <motion.article
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={SPRING_SNAPPY}
      className="overflow-hidden rounded-[28px] border border-white/[0.1] bg-[#11131A]/85 shadow-2xl"
    >
      {/* Visual Hero Banner */}
      <div className="relative h-48 w-full overflow-hidden">
        <img
          src={app.bannerUrl}
          alt={app.name}
          className="h-full w-full object-cover"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(8,9,12,0.12) 0%, rgba(17,19,26,0.98) 100%)',
          }}
        />
        <div className="absolute left-4 right-4 top-4 flex items-center justify-between gap-2">
          <span className="rounded-full border border-white/[0.12] bg-black/45 px-2.5 py-1 text-[11px] font-medium text-[#E5E9F0] backdrop-blur">
            {app.genre}
          </span>
          <span className="font-mono-tech inline-flex items-center gap-1 rounded-full border border-emerald-400/25 bg-black/45 px-2.5 py-1 text-[10px] text-emerald-200 backdrop-blur">
            <ShieldCheck className="h-3 w-3" aria-hidden="true" />
            SHA-256
          </span>
        </div>
      </div>

      {/* Content & Thumb-Zone CTA */}
      <div className="-mt-8 relative z-10 px-5 pb-5">
        <div className="flex items-end gap-3.5">
          <img
            src={app.iconUrl}
            alt=""
            width={64}
            height={64}
            className="h-16 w-16 shrink-0 rounded-2xl border border-white/[0.16] shadow-xl"
          />
          <div className="min-w-0 pb-1">
            <h2 className="font-display truncate text-xl font-bold text-[#F3F5F9]">
              {app.name}
            </h2>
            <p className="font-mono-tech text-[11px] text-[#9BA3B4]">
              {installed
                ? `${formatVersion(installed.version)} instalada`
                : `Última ${formatVersion(android.latestVersion)}`}{' '}
              · {formatBytes(android.fileSizeBytes)}
            </p>
          </div>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-[#B6BFCE]">{app.tagline}</p>

        <div className="mt-3">
          <VersionJumpBadge plan={plan} accentColor={app.accentColor} />
        </div>

        <div className="mt-4 space-y-2.5">
          <PrimaryActionCTA
            size="mobile"
            status={status}
            accentColor={app.accentColor}
            targetVersion={android.latestVersion}
            progress={progress}
            onPrimaryAction={onPrimaryAction}
            onCancel={onCancel}
            errorMessage={errorMessage}
          />

          <button
            type="button"
            onClick={onOpenDetails}
            className="flex min-h-[48px] w-full items-center justify-between rounded-xl border border-white/[0.08] bg-white/[0.04] px-4 text-xs font-semibold text-[#C7CFDF] active:bg-white/[0.08]"
          >
            <span>Novidades acumuladas & opções</span>
            <ChevronRight className="h-4 w-4 text-[#9BA3B4]" aria-hidden="true" />
          </button>
        </div>
      </div>
    </motion.article>
  );
}
