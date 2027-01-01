import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  formatBytes,
  formatVersion,
  isVersionNewer,
  type AppRuntimeStatus,
  type SelfUpdateMobileEntry,
  type TransferProgress,
} from '@rafz/shared';
import { AmbientBacklight, PrimaryActionCTA, SPRING_SNAPPY } from '@rafz/shared/ui';
import { ArrowUpCircle } from 'lucide-react';
import { useState } from 'react';
import { AppDetailSheet } from './components/AppDetailSheet';
import { AppShowcaseCard } from './components/AppShowcaseCard';
import { BottomNav, type MobileTab } from './components/BottomNav';
import { MobileHeader } from './components/MobileHeader';
import { PullToRefresh } from './components/PullToRefresh';
import { SettingsView } from './components/SettingsView';
import { UpdatesView } from './components/UpdatesView';
import { useMobileLauncher } from './hooks/useMobileLauncher';

function getSelfUpdateStatus(progress?: TransferProgress | null): AppRuntimeStatus {
  if (!progress) return 'update_available';
  if (progress.phase === 'verifying') return 'verifying';
  if (progress.phase === 'installing') return 'installing';
  return 'downloading';
}

function getSelfUpdateHighlights(
  entry: SelfUpdateMobileEntry,
  currentVersion: { versionName: string; versionCode: number },
): string[] {
  const newerReleases = entry.releases.filter((rel) =>
    isVersionNewer(rel.version, currentVersion.versionName, rel.versionCode, currentVersion.versionCode),
  );
  const source = newerReleases.length > 0 ? newerReleases : entry.releases.slice(0, 1);
  return source.flatMap((rel) => rel.highlights).slice(0, 4);
}

export default function App() {
  const launcher = useMobileLauncher();
  const [activeTab, setActiveTab] = useState<MobileTab>('library');

  const primaryApp = launcher.androidApps[0];
  const sheetApp =
    launcher.androidApps.find((a) => a.id === launcher.selectedSheetAppId) ?? null;

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative flex min-h-screen flex-col bg-[#08090C] text-[#F3F5F9]">
        <AmbientBacklight
          accentColor={primaryApp?.accentColor ?? '#8B5CF6'}
          secondaryColor={primaryApp?.accentSecondary ?? '#38BDF8'}
        />

        <MobileHeader
          isOffline={launcher.isOffline}
          selfUpdateAvailable={launcher.selfUpdateAvailable}
          selfTargetVersion={launcher.selfUpdateEntry?.latestVersion}
          onTapSelfUpdate={() => setActiveTab('updates')}
        />

        <PullToRefresh
          isRefreshing={launcher.isRefreshing}
          disabled={Boolean(launcher.selectedSheetAppId)}
          onRefresh={() => void launcher.refreshCatalog(true)}
        >
          <main className="relative z-10 mx-auto w-full max-w-lg px-4 pb-28 pt-4">
            {activeTab === 'library' && (
              <div className="space-y-4">
                <div className="flex items-end justify-between px-1">
                  <div>
                    <h1 className="font-display text-2xl font-bold text-[#F3F5F9]">
                      Seus apps Android
                    </h1>
                    <p className="mt-0.5 text-xs text-[#9BA3B4]">
                      Puxe para atualizar · Instalação direta por APK
                    </p>
                  </div>
                </div>

                {launcher.selfUpdateAvailable && launcher.selfUpdateEntry && (
                  <motion.section
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={SPRING_SNAPPY}
                    className="space-y-3 rounded-[24px] border border-violet-400/35 bg-gradient-to-br from-violet-500/20 via-[#11131A] to-[#11131A] p-4 shadow-xl"
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/25 text-violet-200">
                        <ArrowUpCircle className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h2 className="text-sm font-bold text-[#F3F5F9]">
                          Nova versão do Rafz Studio disponível
                        </h2>
                        <p className="font-mono-tech mt-0.5 text-[11px] text-[#C7CFDF]">
                          {formatVersion(launcher.selfVersion.versionName)} →{' '}
                          {formatVersion(launcher.selfUpdateEntry.latestVersion)} ·{' '}
                          {formatBytes(launcher.selfUpdateEntry.fileSizeBytes)}
                        </p>
                      </div>
                    </div>
                    {(() => {
                      const notes = getSelfUpdateHighlights(
                        launcher.selfUpdateEntry,
                        launcher.selfVersion,
                      );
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
                      status={getSelfUpdateStatus(
                        launcher.progressByApp[launcher.selfUpdateEntry.appId],
                      )}
                      accentColor="#8B5CF6"
                      targetVersion={launcher.selfUpdateEntry.latestVersion}
                      progress={launcher.progressByApp[launcher.selfUpdateEntry.appId]}
                      onPrimaryAction={() => void launcher.installSelfUpdate()}
                      onCancel={() =>
                        void launcher.cancelDownload(launcher.selfUpdateEntry!.appId)
                      }
                    />
                  </motion.section>
                )}

                {launcher.androidApps.map((appEntry) => {
                  const plan = launcher.getUpdatePlan(appEntry);
                  if (!plan) return null;
                  const status = launcher.getAppStatus(appEntry);
                  return (
                    <AppShowcaseCard
                      key={appEntry.id}
                      app={appEntry}
                      status={status}
                      plan={plan}
                      installed={launcher.installedApps[appEntry.id]}
                      progress={launcher.progressByApp[appEntry.id]}
                      errorMessage={launcher.errorByApp[appEntry.id]}
                      onPrimaryAction={() =>
                        status === 'installed'
                          ? void launcher.launchApp(appEntry)
                          : void launcher.installOrUpdateApp(appEntry)
                      }
                      onCancel={() => void launcher.cancelDownload(appEntry.id)}
                      onOpenDetails={() => launcher.setSelectedSheetAppId(appEntry.id)}
                    />
                  );
                })}
              </div>
            )}

            {activeTab === 'updates' && (
              <UpdatesView
                apps={launcher.androidApps}
                selfUpdateEntry={launcher.selfUpdateEntry}
                selfUpdateAvailable={launcher.selfUpdateAvailable}
                selfVersion={launcher.selfVersion}
                progressByApp={launcher.progressByApp}
                getUpdatePlan={launcher.getUpdatePlan}
                getAppStatus={launcher.getAppStatus}
                onInstallSelfUpdate={() => void launcher.installSelfUpdate()}
                onInstallApp={(app) => void launcher.installOrUpdateApp(app)}
                onCancel={(appId) => void launcher.cancelDownload(appId)}
              />
            )}

            {activeTab === 'settings' && (
              <SettingsView
                catalogUrl={launcher.catalogUrl}
                selfVersion={launcher.selfVersion}
                canInstallApks={launcher.canInstallApks}
                isRefreshing={launcher.isRefreshing}
                onRefresh={() => void launcher.refreshCatalog(true)}
                onSaveUrl={(url) => void launcher.saveCatalogUrl(url)}
                onOpenPermissions={() => void launcher.openInstallPermissions()}
              />
            )}
          </main>
        </PullToRefresh>

        <BottomNav
          activeTab={activeTab}
          updatesCount={launcher.pendingUpdatesCount}
          onChange={setActiveTab}
        />

        <AppDetailSheet
          app={sheetApp}
          plan={sheetApp ? launcher.getUpdatePlan(sheetApp) : null}
          installed={sheetApp ? launcher.installedApps[sheetApp.id] : undefined}
          canInstallApks={launcher.canInstallApks}
          onClose={() => launcher.setSelectedSheetAppId(null)}
          onOpenPermissions={() => void launcher.openInstallPermissions()}
          onUninstall={(app) => void launcher.uninstallApp(app)}
        />

        {/* Mobile toast notification above bottom nav */}
        <div
          aria-live="polite"
          className="pointer-events-none fixed inset-x-4 bottom-24 z-[60] flex flex-col items-center gap-2"
        >
          <AnimatePresence>
            {launcher.toasts.map((toast) => (
              <motion.div
                key={toast.id}
                initial={{ opacity: 0, y: 12, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.96 }}
                transition={SPRING_SNAPPY}
                className="max-w-sm rounded-full border border-white/[0.14] bg-[#11131A]/95 px-4 py-2 text-center text-xs font-medium text-[#F3F5F9] shadow-xl backdrop-blur-xl"
              >
                {toast.text}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
    </MotionConfig>
  );
}
