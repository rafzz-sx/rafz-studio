import {
  formatBytes,
  formatVersion,
  isVersionNewer,
  type AppRuntimeStatus,
  type CatalogApp,
  type DirectUpdatePlan,
  type SelfUpdateMobileEntry,
  type TransferProgress,
} from '@rafz/shared';
import { PrimaryActionCTA, VersionJumpBadge } from '@rafz/shared/ui';
import { ArrowUpCircle, CheckCircle2 } from 'lucide-react';

interface UpdatesViewProps {
  apps: CatalogApp[];
  selfUpdateEntry: SelfUpdateMobileEntry | null;
  selfUpdateAvailable: boolean;
  selfVersion: { versionName: string; versionCode: number };
  progressByApp: Record<string, TransferProgress | null>;
  getUpdatePlan: (app: CatalogApp) => DirectUpdatePlan | null;
  getAppStatus: (app: CatalogApp) => AppRuntimeStatus;
  onInstallSelfUpdate: () => void;
  onInstallApp: (app: CatalogApp) => void;
  onCancel: (appId: string) => void;
}

function getSelfStatus(progress?: TransferProgress | null): AppRuntimeStatus {
  if (!progress) return 'update_available';
  if (progress.phase === 'verifying') return 'verifying';
  if (progress.phase === 'installing') return 'installing';
  return 'downloading';
}

export function UpdatesView({
  apps,
  selfUpdateEntry,
  selfUpdateAvailable,
  selfVersion,
  progressByApp,
  getUpdatePlan,
  getAppStatus,
  onInstallSelfUpdate,
  onInstallApp,
  onCancel,
}: UpdatesViewProps) {
  const pendingApps = apps
    .map((app) => ({ app, plan: getUpdatePlan(app) }))
    .filter((entry): entry is { app: CatalogApp; plan: DirectUpdatePlan } =>
      Boolean(entry.plan && entry.plan.status === 'update_available'),
    );

  const hasAny = selfUpdateAvailable || pendingApps.length > 0;

  return (
    <div className="space-y-4">
      <div className="px-1">
        <h1 className="font-display text-2xl font-bold text-[#F3F5F9]">Atualizações</h1>
        <p className="mt-1 text-xs text-[#9BA3B4]">
          Salto direto para a versão mais recente, sem downloads intermediários.
        </p>
      </div>

      {selfUpdateAvailable && selfUpdateEntry && (
        <section className="space-y-3 rounded-[24px] border border-violet-400/35 bg-gradient-to-br from-violet-500/20 via-[#11131A] to-[#11131A] p-5">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/25 text-violet-200">
              <ArrowUpCircle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#F3F5F9]">
                Atualização do Rafz Studio Mobile
              </h2>
              <p className="font-mono-tech mt-0.5 text-[11px] text-[#C7CFDF]">
                {formatVersion(selfVersion.versionName)} →{' '}
                {formatVersion(selfUpdateEntry.latestVersion)} ·{' '}
                {formatBytes(selfUpdateEntry.fileSizeBytes)}
              </p>
            </div>
          </div>

          {(() => {
            const newer = selfUpdateEntry.releases.filter((rel) =>
              isVersionNewer(
                rel.version,
                selfVersion.versionName,
                rel.versionCode,
                selfVersion.versionCode,
              ),
            );
            const notes = (newer.length > 0 ? newer : selfUpdateEntry.releases.slice(0, 1))
              .flatMap((rel) => rel.highlights)
              .slice(0, 4);
            if (notes.length === 0) return null;
            return (
              <ul className="space-y-1 rounded-xl border border-violet-300/15 bg-black/25 px-3 py-2.5 text-[11px] leading-relaxed text-violet-100/90">
                {notes.map((line, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span
                      aria-hidden="true"
                      className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-violet-300"
                    />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            );
          })()}

          <PrimaryActionCTA
            size="mobile"
            status={getSelfStatus(progressByApp[selfUpdateEntry.appId])}
            accentColor="#8B5CF6"
            targetVersion={selfUpdateEntry.latestVersion}
            progress={progressByApp[selfUpdateEntry.appId]}
            onPrimaryAction={onInstallSelfUpdate}
            onCancel={() => onCancel(selfUpdateEntry.appId)}
          />
        </section>
      )}

      {pendingApps.map(({ app, plan }) => (
        <section
          key={app.id}
          className="space-y-3 rounded-[24px] border border-white/[0.1] bg-[#11131A]/85 p-5"
        >
          <div className="flex items-center gap-3">
            <img src={app.iconUrl} alt="" width={44} height={44} className="h-11 w-11 rounded-xl" />
            <div className="min-w-0 flex-1">
              <h2 className="font-display truncate text-base font-bold text-[#F3F5F9]">
                {app.name}
              </h2>
              <div className="mt-1">
                <VersionJumpBadge plan={plan} accentColor={app.accentColor} />
              </div>
            </div>
          </div>

          <PrimaryActionCTA
            size="mobile"
            status={getAppStatus(app)}
            accentColor={app.accentColor}
            targetVersion={plan.targetVersion}
            progress={progressByApp[app.id]}
            onPrimaryAction={() => onInstallApp(app)}
            onCancel={() => onCancel(app.id)}
          />
        </section>
      ))}

      {!hasAny && (
        <div className="flex flex-col items-center justify-center rounded-[24px] border border-white/[0.08] bg-[#11131A]/60 px-6 py-12 text-center">
          <CheckCircle2 className="h-9 w-9 text-emerald-400" aria-hidden="true" />
          <h2 className="mt-3 text-sm font-semibold text-[#F3F5F9]">
            Tudo atualizado por aqui
          </h2>
          <p className="mt-1 text-xs text-[#9BA3B4]">
            Puxe a tela para baixo para consultar o GitHub Raw novamente.
          </p>
        </div>
      )}
    </div>
  );
}
