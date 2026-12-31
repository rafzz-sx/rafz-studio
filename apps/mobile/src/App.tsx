import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { AmbientBacklight, SPRING_SNAPPY } from '@rafz/shared/ui';
import { useState } from 'react';
import { AppDetailSheet } from './components/AppDetailSheet';
import { AppShowcaseCard } from './components/AppShowcaseCard';
import { BottomNav, type MobileTab } from './components/BottomNav';
import { MobileHeader } from './components/MobileHeader';
import { PullToRefresh } from './components/PullToRefresh';
import { SettingsView } from './components/SettingsView';
import { UpdatesView } from './components/UpdatesView';
import { useMobileLauncher } from './hooks/useMobileLauncher';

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
