import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { AmbientBacklight, SPRING_SNAPPY } from '@rafz/shared/ui';
import { useEffect, useState } from 'react';
import { desktopClient } from './bridge/desktopClient';
import { AppDetailTabs } from './components/AppDetailTabs';
import { DevReleaseHelperModal } from './components/DevReleaseHelperModal';
import { HeroShowcase } from './components/HeroShowcase';
import { SettingsModal } from './components/SettingsModal';
import { Sidebar } from './components/Sidebar';
import { TitleBar } from './components/TitleBar';
import { useLauncherState } from './hooks/useLauncherState';

export default function App() {
  const launcher = useLauncherState();
  const [devHelperOpen, setDevHelperOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    const offDev = desktopClient.onOpenDevHelper(() =>
      setDevHelperOpen((open) => !open),
    );

    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 'd') {
        event.preventDefault();
        setDevHelperOpen((open) => !open);
      } else if (event.key === 'Escape') {
        setDevHelperOpen(false);
        setSettingsOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      offDev();
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const app = launcher.selectedApp;
  const plan = launcher.getUpdatePlan(app);
  const status = launcher.getAppStatus(app);
  const installed = launcher.installedApps[app.id];
  const progress = launcher.progressByApp[app.id];

  const handleCopy = (text: string, label: string) => {
    void navigator.clipboard
      .writeText(text)
      .then(() => launcher.pushToast(label, 'success'))
      .catch(() => launcher.pushToast('Não foi possível acessar a área de transferência.', 'error'));
  };

  const handlePrimaryAction = () => {
    if (status === 'installed') {
      void launcher.launchApp(app);
    } else {
      void launcher.installOrUpdate(app);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative flex h-screen w-screen flex-col overflow-hidden bg-[#08090C] text-[#F3F5F9]">
        <AmbientBacklight
          accentColor={app.accentColor}
          secondaryColor={app.accentSecondary}
        />

        <TitleBar
          isOffline={launcher.isOffline}
          selfUpdateStatus={launcher.selfUpdateStatus}
          onInstallSelfUpdate={() => void launcher.installSelfUpdate()}
        />

        <div className="relative z-10 flex min-h-0 flex-1 overflow-hidden">
          <Sidebar
            apps={launcher.visibleApps}
            selectedAppId={app.id}
            onSelectApp={launcher.setSelectedAppId}
            getStatus={launcher.getAppStatus}
            showAllPlatforms={launcher.showAllPlatforms}
            onToggleShowAll={launcher.setShowAllPlatforms}
            isRefreshing={launcher.isRefreshing}
            onRefresh={() => void launcher.refreshCatalog(true)}
            onOpenSettings={() => setSettingsOpen(true)}
          />

          <main className="flex-1 overflow-y-auto px-7 py-6 lg:px-10 lg:py-8">
            <div className="mx-auto max-w-5xl space-y-6 pb-8">
              <HeroShowcase
                app={app}
                status={status}
                plan={plan}
                installed={installed}
                progress={progress}
                errorMessage={launcher.errorByApp[app.id]}
                onPrimaryAction={handlePrimaryAction}
                onPauseToggle={() => void launcher.togglePause(app.id)}
                onCancel={() => void launcher.cancelTransfer(app.id)}
                onKillAndUpdate={() => void launcher.killAndUpdate(app)}
                onCreateShortcut={async () => {
                  const res = await desktopClient.createDesktopShortcut(app);
                  launcher.pushToast(
                    res.ok ? `Atalho criado: ${res.shortcutPath}` : res.message ?? 'Erro',
                    res.ok ? 'success' : 'error',
                  );
                }}
                onOpenFolder={async () => {
                  const res = await desktopClient.openInstallFolder(app.id);
                  if (!res.ok) launcher.pushToast(res.message ?? 'Erro ao abrir pasta.', 'error');
                  else if (res.message) launcher.pushToast(res.message, 'info');
                }}
                onRepair={() => void launcher.repairApp(app)}
                onUninstall={() => void launcher.uninstallApp(app)}
              />

              <AppDetailTabs
                key={app.id}
                app={app}
                plan={plan}
                installed={installed}
                onCopy={handleCopy}
              />
            </div>
          </main>
        </div>

        <DevReleaseHelperModal
          open={devHelperOpen}
          onClose={() => setDevHelperOpen(false)}
          onCopy={handleCopy}
        />

        <SettingsModal
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          settings={launcher.settings}
          catalogSource={launcher.catalogSource}
          selfUpdateStatus={launcher.selfUpdateStatus}
          onSaveSettings={(partial) => void launcher.updateSettings(partial)}
          onCheckSelfUpdate={() => void launcher.checkSelfUpdate()}
          onInstallSelfUpdate={() => void launcher.installSelfUpdate()}
        />

        {/* Toast stack */}
        <div
          aria-live="polite"
          className="pointer-events-none fixed bottom-5 right-5 z-[60] flex flex-col items-end gap-2"
        >
          <AnimatePresence>
            {launcher.toasts.map((toast) => (
              <motion.div
                key={toast.id}
                initial={{ opacity: 0, y: 12, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.96 }}
                transition={SPRING_SNAPPY}
                className={`rounded-xl border px-4 py-2.5 text-xs font-medium shadow-xl backdrop-blur-xl ${
                  toast.tone === 'success'
                    ? 'border-emerald-400/30 bg-[#0D1A15]/90 text-emerald-100'
                    : toast.tone === 'warning'
                      ? 'border-amber-400/30 bg-[#1B160B]/90 text-amber-100'
                      : toast.tone === 'error'
                        ? 'border-red-400/30 bg-[#1F0E11]/90 text-red-100'
                        : 'border-white/[0.12] bg-[#11131A]/90 text-[#F3F5F9]'
                }`}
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
