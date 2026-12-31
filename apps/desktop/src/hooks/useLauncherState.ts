import {
  MOCK_CATALOG,
  filterAppsForPlatform,
  resolveDirectUpdatePlan,
  type AppRuntimeStatus,
  type CatalogApp,
  type CatalogDocument,
  type DirectUpdatePlan,
  type InstalledAppRecord,
  type TransferProgress,
} from '@rafz/shared';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { LauncherSettings, SelfUpdateStatus } from '../../electron/ipc/types';
import { desktopClient } from '../bridge/desktopClient';

export interface ToastMessage {
  id: number;
  tone: 'info' | 'success' | 'warning' | 'error';
  text: string;
}

export function useLauncherState() {
  const [catalog, setCatalog] = useState<CatalogDocument>(MOCK_CATALOG);
  const [isOffline, setIsOffline] = useState(false);
  const [catalogSource, setCatalogSource] = useState<'remote' | 'cache' | 'mock'>('mock');
  const [settings, setSettings] = useState<LauncherSettings>({
    catalogUrl: '',
    installRoot: '',
    minimizeToTray: true,
  });
  const [installedApps, setInstalledApps] = useState<Record<string, InstalledAppRecord>>({});
  const [runningApps, setRunningApps] = useState<Record<string, boolean>>({});
  const [progressByApp, setProgressByApp] = useState<Record<string, TransferProgress | null>>({});
  const [pausedByApp, setPausedByApp] = useState<Record<string, boolean>>({});
  const [errorByApp, setErrorByApp] = useState<Record<string, string | undefined>>({});
  const [selectedAppId, setSelectedAppId] = useState<string>(MOCK_CATALOG.apps[0].id);
  const [showAllPlatforms, setShowAllPlatforms] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [selfUpdateStatus, setSelfUpdateStatus] = useState<SelfUpdateStatus>({
    state: 'idle',
    currentVersion: '1.0.1',
  });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const inFlightRef = useRef<Set<string>>(new Set());
  const launchingRef = useRef<Set<string>>(new Set());
  const runningRef = useRef<Record<string, boolean>>({});
  const lastSyncAtRef = useRef<number>(0);
  const toastIdRef = useRef(1);

  const setAppRunning = useCallback((appId: string, running: boolean) => {
    runningRef.current[appId] = running;
    setRunningApps((prev) => ({ ...prev, [appId]: running }));
  }, []);

  const pushToast = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    const id = toastIdRef.current++;
    setToasts((prev) => [...prev.slice(-3), { id, tone, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3600);
  }, []);

  const refreshCatalog = useCallback(
    async (notify = false, silent = false) => {
      if (!silent) setIsRefreshing(true);
      try {
        lastSyncAtRef.current = Date.now();
        const result = await desktopClient.fetchCatalog(true);
        setCatalog(result.catalog);
        setIsOffline(result.isOffline);
        setCatalogSource(result.source);
        if (notify) {
          pushToast(
            result.isOffline
              ? 'Sem conexão com a internet. Exibindo catálogo em cache.'
              : 'Catálogo sincronizado com sucesso.',
            result.isOffline ? 'warning' : 'success',
          );
        }
      } finally {
        if (!silent) setIsRefreshing(false);
      }
    },
    [pushToast],
  );

  const syncAllSilently = useCallback(async () => {
    await refreshCatalog(false, true);
    const updateStatus = await desktopClient.checkSelfUpdate();
    setSelfUpdateStatus((prev) => {
      if (
        prev.state !== 'available' &&
        updateStatus.state === 'available' &&
        updateStatus.version
      ) {
        pushToast(`Nova versão do Rafz Studio disponível: v${updateStatus.version}`, 'info');
      }
      return updateStatus;
    });
  }, [pushToast, refreshCatalog]);

  useEffect(() => {
    void (async () => {
      const [loadedSettings, loadedInstalled, launcherVersion] = await Promise.all([
        desktopClient.getSettings(),
        desktopClient.getInstalledApps(),
        desktopClient.getLauncherVersion(),
      ]);
      setSettings(loadedSettings);
      setInstalledApps(loadedInstalled);
      setSelfUpdateStatus((prev) => ({ ...prev, currentVersion: launcherVersion }));
      await refreshCatalog(false);
      // Silent automatic check for launcher self-updates on startup
      const updateStatus = await desktopClient.checkSelfUpdate();
      setSelfUpdateStatus(updateStatus);
    })();

    const offProgress = desktopClient.onTransferProgress((progress) => {
      setProgressByApp((prev) => ({ ...prev, [progress.appId]: progress }));
    });
    const offUpdate = desktopClient.onSelfUpdateStatus((status) => {
      setSelfUpdateStatus(status);
    });

    // Automatic silent sync every 60s, on window focus (15s cooldown), and when back online
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void syncAllSilently();
      }
    }, 60_000);

    const handleFocusOrOnline = () => {
      if (Date.now() - lastSyncAtRef.current < 15_000) return;
      void syncAllSilently();
    };

    window.addEventListener('focus', handleFocusOrOnline);
    window.addEventListener('online', handleFocusOrOnline);

    return () => {
      offProgress();
      offUpdate();
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleFocusOrOnline);
      window.removeEventListener('online', handleFocusOrOnline);
    };
  }, [refreshCatalog, syncAllSilently]);

  // Monitor launched Windows executables so "Em execução" resets automatically when the game closes
  useEffect(() => {
    const activeIds = Object.entries(runningApps)
      .filter(([, running]) => running)
      .map(([id]) => id);
    if (activeIds.length === 0) return;

    const timer = window.setInterval(() => {
      void (async () => {
        for (const id of activeIds) {
          const entry = catalog.apps.find((a) => a.id === id);
          const exe = entry?.platforms.windows?.executableRelativePath;
          if (!exe) continue;
          const stillRunning = await desktopClient.isAppRunning(exe);
          if (!stillRunning) {
            setAppRunning(id, false);
          }
        }
      })();
    }, 3000);

    return () => window.clearInterval(timer);
  }, [catalog.apps, runningApps, setAppRunning]);

  const visibleApps = useMemo(
    () => filterAppsForPlatform(catalog.apps, 'windows', showAllPlatforms),
    [catalog.apps, showAllPlatforms],
  );

  const selectedApp = useMemo(
    () => visibleApps.find((a) => a.id === selectedAppId) ?? visibleApps[0] ?? catalog.apps[0],
    [visibleApps, selectedAppId, catalog.apps],
  );

  const getUpdatePlan = useCallback(
    (appEntry: CatalogApp): DirectUpdatePlan | null => {
      const winArtifact = appEntry.platforms.windows;
      if (!winArtifact) return null;
      const installed = installedApps[appEntry.id];
      return resolveDirectUpdatePlan(installed?.version ?? null, winArtifact);
    },
    [installedApps],
  );

  const getAppStatus = useCallback(
    (appEntry: CatalogApp): AppRuntimeStatus => {
      const progress = progressByApp[appEntry.id];
      if (pausedByApp[appEntry.id]) return 'paused';
      if (progress) {
        if (progress.phase === 'downloading') return 'downloading';
        if (progress.phase === 'verifying') return 'verifying';
        if (progress.phase === 'extracting') return 'extracting';
        if (progress.phase === 'installing') return 'installing';
      }
      if (errorByApp[appEntry.id]) return 'error';
      if (runningApps[appEntry.id]) return 'running';
      const plan = getUpdatePlan(appEntry);
      if (!plan) return 'not_installed';
      if (plan.status === 'update_available') return 'update_available';
      if (plan.status === 'up_to_date') return 'installed';
      return 'not_installed';
    },
    [progressByApp, pausedByApp, errorByApp, runningApps, getUpdatePlan],
  );

  const installOrUpdate = useCallback(
    async (
      appEntry: CatalogApp,
      options?: { bypassRunningCheck?: boolean; isRepair?: boolean },
    ) => {
      const artifact = appEntry.platforms.windows;
      if (!artifact) return;

      if (inFlightRef.current.has(appEntry.id)) {
        return;
      }

      if (isOffline) {
        pushToast('Você está em Modo Offline. Conecte-se à internet para baixar.', 'warning');
        return;
      }

      if (!options?.bypassRunningCheck && runningRef.current[appEntry.id]) {
        pushToast(`${appEntry.name} está aberto. Use "Encerrar e atualizar".`, 'warning');
        return;
      }

      inFlightRef.current.add(appEntry.id);
      setErrorByApp((prev) => ({ ...prev, [appEntry.id]: undefined }));
      setPausedByApp((prev) => ({ ...prev, [appEntry.id]: false }));
      setProgressByApp((prev) => ({
        ...prev,
        [appEntry.id]: {
          appId: appEntry.id,
          phase: 'downloading',
          progress: 0,
          downloadedBytes: 0,
          totalBytes: artifact.fileSizeBytes,
          speedBytesPerSec: 0,
          etaSeconds: 0,
          message: options?.isRepair ? 'Preparando reparo...' : 'Conectando ao servidor...',
        },
      }));

      try {
        const result = options?.isRepair
          ? await desktopClient.repairApp(appEntry)
          : await desktopClient.installOrUpdateApp(appEntry);

        if (result.ok && result.record) {
          setInstalledApps((prev) => ({ ...prev, [appEntry.id]: result.record! }));
          setProgressByApp((prev) => ({ ...prev, [appEntry.id]: null }));
          pushToast(`${appEntry.name} instalado na versão v${result.record.version}.`, 'success');
        } else if (result.errorCode === 'PROCESS_RUNNING') {
          setProgressByApp((prev) => ({ ...prev, [appEntry.id]: null }));
          setAppRunning(appEntry.id, true);
          pushToast(result.message ?? 'Processo em execução.', 'warning');
        } else if (result.errorCode === 'PAUSED') {
          setPausedByApp((prev) => ({ ...prev, [appEntry.id]: true }));
        } else if (result.errorCode === 'CANCELLED') {
          setProgressByApp((prev) => ({ ...prev, [appEntry.id]: null }));
        } else {
          setProgressByApp((prev) => ({ ...prev, [appEntry.id]: null }));
          setErrorByApp((prev) => ({ ...prev, [appEntry.id]: result.message }));
          pushToast(result.message ?? 'Erro na instalação.', 'error');
        }
      } finally {
        inFlightRef.current.delete(appEntry.id);
      }
    },
    [isOffline, pushToast, setAppRunning],
  );

  const repairApp = useCallback(
    async (appEntry: CatalogApp) => {
      await installOrUpdate(appEntry, { isRepair: true });
    },
    [installOrUpdate],
  );

  const togglePause = useCallback(
    async (appId: string) => {
      if (pausedByApp[appId]) {
        setPausedByApp((prev) => ({ ...prev, [appId]: false }));
        const target = catalog.apps.find((a) => a.id === appId);
        if (target) await installOrUpdate(target);
      } else {
        await desktopClient.pauseDownload(appId);
        setPausedByApp((prev) => ({ ...prev, [appId]: true }));
      }
    },
    [catalog.apps, installOrUpdate, pausedByApp],
  );

  const cancelTransfer = useCallback(
    async (appId: string) => {
      await desktopClient.cancelDownload(appId);
      inFlightRef.current.delete(appId);
      setProgressByApp((prev) => ({ ...prev, [appId]: null }));
      setPausedByApp((prev) => ({ ...prev, [appId]: false }));
      pushToast('Download cancelado.', 'info');
    },
    [pushToast],
  );

  const killAndUpdate = useCallback(
    async (appEntry: CatalogApp) => {
      const artifact = appEntry.platforms.windows;
      if (!artifact) return;
      if (inFlightRef.current.has(appEntry.id)) return;

      try {
        await desktopClient.killAppProcess(artifact.executableRelativePath);
      } catch (error) {
        pushToast(
          error instanceof Error ? error.message : 'Falha ao encerrar o processo.',
          'error',
        );
        return;
      }

      setAppRunning(appEntry.id, false);
      pushToast(`${appEntry.name} encerrado. Iniciando atualização...`, 'info');
      await installOrUpdate(appEntry, { bypassRunningCheck: true });
    },
    [installOrUpdate, pushToast, setAppRunning],
  );

  const launchApp = useCallback(
    async (appEntry: CatalogApp) => {
      if (launchingRef.current.has(appEntry.id) || runningRef.current[appEntry.id]) {
        return;
      }
      launchingRef.current.add(appEntry.id);
      try {
        const res = await desktopClient.launchApp(appEntry);
        if (res.ok) {
          setAppRunning(appEntry.id, true);
          pushToast(`Iniciando ${appEntry.name}...`, 'success');
        } else {
          pushToast(res.message ?? 'Não foi possível iniciar o aplicativo.', 'error');
        }
      } finally {
        window.setTimeout(() => launchingRef.current.delete(appEntry.id), 600);
      }
    },
    [pushToast, setAppRunning],
  );

  const uninstallApp = useCallback(
    async (appEntry: CatalogApp) => {
      if (inFlightRef.current.has(appEntry.id)) return;
      const res = await desktopClient.uninstallApp(appEntry);
      if (!res.ok) {
        if (res.errorCode === 'PROCESS_RUNNING') {
          setAppRunning(appEntry.id, true);
        }
        pushToast(res.message ?? 'Não foi possível desinstalar.', 'error');
        return;
      }
      setInstalledApps((prev) => {
        const next = { ...prev };
        delete next[appEntry.id];
        return next;
      });
      setAppRunning(appEntry.id, false);
      pushToast(`${appEntry.name} desinstalado.`, 'info');
    },
    [pushToast, setAppRunning],
  );

  const updateSettings = useCallback(
    async (partial: Partial<LauncherSettings>) => {
      const urlChanged =
        typeof partial.catalogUrl === 'string' &&
        partial.catalogUrl.trim() !== settings.catalogUrl.trim();
      const saved = await desktopClient.updateSettings(partial);
      setSettings(saved);
      pushToast('Configurações salvas.', 'success');
      if (urlChanged) {
        await refreshCatalog(true);
      }
    },
    [pushToast, refreshCatalog, settings.catalogUrl],
  );

  const checkSelfUpdate = useCallback(async () => {
    const status = await desktopClient.checkSelfUpdate();
    setSelfUpdateStatus(status);
    if (status.message) {
      pushToast(
        status.message,
        status.state === 'available' ? 'success' : status.state === 'error' ? 'error' : 'info',
      );
    }
  }, [pushToast]);

  const installSelfUpdate = useCallback(async () => {
    const status = await desktopClient.installSelfUpdate();
    setSelfUpdateStatus(status);
    if (status.state === 'error' && status.message) {
      pushToast(status.message, 'error');
    }
  }, [pushToast]);

  return {
    catalog,
    catalogSource,
    visibleApps,
    selectedApp,
    setSelectedAppId,
    showAllPlatforms,
    setShowAllPlatforms,
    isOffline,
    isRefreshing,
    refreshCatalog,
    settings,
    updateSettings,
    installedApps,
    runningApps,
    progressByApp,
    errorByApp,
    getUpdatePlan,
    getAppStatus,
    installOrUpdate,
    repairApp,
    togglePause,
    cancelTransfer,
    killAndUpdate,
    launchApp,
    uninstallApp,
    selfUpdateStatus,
    checkSelfUpdate,
    installSelfUpdate,
    toasts,
    pushToast,
  };
}
