import { App as CapApp } from '@capacitor/app';
import { Network } from '@capacitor/network';
import { Preferences } from '@capacitor/preferences';
import { StatusBar, Style } from '@capacitor/status-bar';
import {
  ARTWORK,
  DEFAULT_CATALOG_URL,
  MOCK_CATALOG,
  filterAppsForPlatform,
  isVersionNewer,
  resolveDirectUpdatePlan,
  type AppRuntimeStatus,
  type CatalogApp,
  type CatalogDocument,
  type DirectUpdatePlan,
  type InstalledAppRecord,
  type SelfUpdateMobileEntry,
  type TransferProgress,
} from '@rafz/shared';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  RafzInstaller,
  isNativeAndroid,
  triggerHaptic,
} from '../native/rafzInstaller';

const PREF_CATALOG_KEY = 'rafz_mobile_catalog_cache_v1';
const PREF_URL_KEY = 'rafz_mobile_catalog_url_v1';

export interface MobileToast {
  id: number;
  tone: 'info' | 'success' | 'warning' | 'error';
  text: string;
}

function isValidCatalog(data: unknown): data is CatalogDocument {
  if (!data || typeof data !== 'object') return false;
  const doc = data as Partial<CatalogDocument>;
  return (
    Array.isArray(doc.apps) &&
    doc.apps.length > 0 &&
    doc.apps.every(
      (a) =>
        a &&
        typeof a === 'object' &&
        typeof a.id === 'string' &&
        typeof a.name === 'string' &&
        a.platforms &&
        typeof a.platforms === 'object',
    )
  );
}

function hydrateArtwork(doc: CatalogDocument): CatalogDocument {
  const map: Record<string, { banner: string; icon: string }> = {
    'anti-mafia': { banner: ARTWORK.shooterBanner, icon: ARTWORK.shooterIcon },
    'f1-monza-simulator': { banner: ARTWORK.racingBanner, icon: ARTWORK.racingIcon },
    'chess-assist': { banner: ARTWORK.chessBanner, icon: ARTWORK.chessIcon },
    'brasil-vpn-guardian': { banner: ARTWORK.vpnBanner, icon: ARTWORK.vpnIcon },
  };
  return {
    ...doc,
    apps: doc.apps.map((entry) => ({
      ...entry,
      bannerUrl: entry.bannerUrl || map[entry.id]?.banner || ARTWORK.chessBanner,
      iconUrl: entry.iconUrl || map[entry.id]?.icon || ARTWORK.rafzLogo,
    })),
  };
}

export function useMobileLauncher() {
  const [catalog, setCatalog] = useState<CatalogDocument>(MOCK_CATALOG);
  const [catalogUrl, setCatalogUrl] = useState(DEFAULT_CATALOG_URL);
  const [isOffline, setIsOffline] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [canInstallApks, setCanInstallApks] = useState(true);
  const [selfVersion, setSelfVersion] = useState({ versionName: '1.0.0', versionCode: 10000 });
  const [installedApps, setInstalledApps] = useState<Record<string, InstalledAppRecord>>({});
  const [progressByApp, setProgressByApp] = useState<Record<string, TransferProgress | null>>({});
  const [errorByApp, setErrorByApp] = useState<Record<string, string | undefined>>({});
  const [selectedSheetAppId, setSelectedSheetAppId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<MobileToast[]>([]);

  const catalogRef = useRef(catalog);
  catalogRef.current = catalog;
  const catalogUrlRef = useRef(catalogUrl);
  catalogUrlRef.current = catalogUrl;

  const toastSeq = useRef(1);
  const lastSyncAtRef = useRef(0);
  const inFlightRef = useRef<Set<string>>(new Set());

  const pushToast = useCallback((text: string, tone: MobileToast['tone'] = 'info') => {
    const id = toastSeq.current++;
    setToasts((prev) => [...prev.slice(-2), { id, tone, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3200);
  }, []);

  const syncNativeInstalledStates = useCallback(async (doc: CatalogDocument) => {
    if (!isNativeAndroid()) return;

    try {
      const [{ allowed }, self] = await Promise.all([
        RafzInstaller.canRequestPackageInstalls(),
        RafzInstaller.getSelfVersion(),
      ]);
      setCanInstallApks(allowed);
      setSelfVersion({ versionName: self.versionName, versionCode: self.versionCode });

      const nextInstalled: Record<string, InstalledAppRecord> = {};
      for (const appEntry of doc.apps) {
        const android = appEntry.platforms.android;
        if (!android) continue;
        const info = await RafzInstaller.getAppInfo({ packageId: android.packageId });
        if (info.installed && info.versionName) {
          nextInstalled[appEntry.id] = {
            appId: appEntry.id,
            version: info.versionName,
            versionCode: info.versionCode,
            packageId: android.packageId,
            platform: 'android',
            installedAt: new Date().toISOString(),
          };
        }
      }
      setInstalledApps(nextInstalled);
    } catch {
      // Keep previous known state if native check fails
    }
  }, []);

  const refreshCatalog = useCallback(
    async (notify = false, overrideUrl?: string, silent = false) => {
      const targetUrl = (overrideUrl ?? catalogUrlRef.current).trim();
      if (!silent) setIsRefreshing(true);
      try {
        lastSyncAtRef.current = Date.now();
        const net = await Network.getStatus().catch(() => ({ connected: true }));
        if (!net.connected) {
          throw new Error('Sem conexão de rede');
        }

        const parsedUrl = new URL(targetUrl);
        if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
          throw new Error('URL inválida');
        }
        parsedUrl.searchParams.set('t', String(Date.now()));

        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 5000);
        try {
          const res = await fetch(parsedUrl.toString(), {
            signal: controller.signal,
            headers: { 'Cache-Control': 'no-cache', Pragma: 'no-cache' },
          });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const data: unknown = await res.json();
          if (!isValidCatalog(data)) throw new Error('Catálogo inválido');

          const hydrated = hydrateArtwork(data);
          setCatalog(hydrated);
          setIsOffline(false);
          await Preferences.set({
            key: PREF_CATALOG_KEY,
            value: JSON.stringify(hydrated),
          });
          await syncNativeInstalledStates(hydrated);
          if (notify) pushToast('Catálogo atualizado.', 'success');
        } finally {
          window.clearTimeout(timer);
        }
      } catch {
        setIsOffline(true);
        const cached = await Preferences.get({ key: PREF_CATALOG_KEY }).catch(() => ({
          value: null,
        }));
        if (cached.value) {
          try {
            const parsed: unknown = JSON.parse(cached.value);
            if (isValidCatalog(parsed)) {
              const hydrated = hydrateArtwork(parsed);
              setCatalog(hydrated);
              await syncNativeInstalledStates(hydrated);
            } else {
              setCatalog(MOCK_CATALOG);
            }
          } catch {
            setCatalog(MOCK_CATALOG);
          }
        } else {
          setCatalog(MOCK_CATALOG);
        }
        if (notify) pushToast('Modo Offline — usando último catálogo salvo.', 'warning');
      } finally {
        if (!silent) setIsRefreshing(false);
      }
    },
    [pushToast, syncNativeInstalledStates],
  );

  useEffect(() => {
    void (async () => {
      if (isNativeAndroid()) {
        await StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
        await StatusBar.setBackgroundColor({ color: '#08090C' }).catch(() => {});
      }
      const savedUrl = await Preferences.get({ key: PREF_URL_KEY }).catch(() => ({
        value: null,
      }));
      const initialUrl = savedUrl.value || DEFAULT_CATALOG_URL;
      if (savedUrl.value) setCatalogUrl(savedUrl.value);
      await refreshCatalog(false, initialUrl);
    })();

    const listenerPromise = isNativeAndroid()
      ? RafzInstaller.addListener('downloadProgress', (evt) => {
          setProgressByApp((prev) => ({
            ...prev,
            [evt.appId]: {
              appId: evt.appId,
              phase: evt.phase,
              progress: evt.progress,
              downloadedBytes: evt.downloadedBytes,
              totalBytes: evt.totalBytes,
              speedBytesPerSec: evt.speedBytesPerSec,
              etaSeconds: evt.etaSeconds,
              message:
                evt.phase === 'verifying'
                  ? 'Validando SHA-256 do APK'
                  : 'Baixando APK',
            },
          }));
        })
      : null;

    const appStatePromise = isNativeAndroid()
      ? CapApp.addListener('appStateChange', ({ isActive }) => {
          if (isActive) {
            void syncNativeInstalledStates(catalogRef.current);
            if (Date.now() - lastSyncAtRef.current >= 15_000) {
              void refreshCatalog(false, undefined, true);
            }
          }
        })
      : null;

    const networkPromise = Network.addListener('networkStatusChange', ({ connected }) => {
      if (connected && Date.now() - lastSyncAtRef.current >= 10_000) {
        void refreshCatalog(false, undefined, true);
      }
    }).catch(() => null);

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshCatalog(false, undefined, true);
      }
    }, 60_000);

    return () => {
      void listenerPromise?.then((h) => h.remove());
      void appStatePromise?.then((h) => h.remove());
      void networkPromise?.then((h) => h?.remove());
      window.clearInterval(intervalId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const androidApps = useMemo(
    () => filterAppsForPlatform(catalog.apps, 'android', false),
    [catalog.apps],
  );

  const selfUpdateEntry: SelfUpdateMobileEntry | null = catalog.selfUpdate?.mobile ?? null;

  const selfUpdateAvailable = useMemo(() => {
    if (!selfUpdateEntry || !selfUpdateEntry.downloadUrl || selfUpdateEntry.fileSizeBytes <= 0) {
      return false;
    }
    return isVersionNewer(
      selfUpdateEntry.latestVersion,
      selfVersion.versionName,
      selfUpdateEntry.versionCode,
      selfVersion.versionCode,
    );
  }, [selfUpdateEntry, selfVersion]);

  const getUpdatePlan = useCallback(
    (appEntry: CatalogApp): DirectUpdatePlan | null => {
      const artifact = appEntry.platforms.android;
      if (!artifact) return null;
      const installed = installedApps[appEntry.id];
      return resolveDirectUpdatePlan(
        installed?.version ?? null,
        artifact,
        installed?.versionCode,
      );
    },
    [installedApps],
  );

  const getAppStatus = useCallback(
    (appEntry: CatalogApp): AppRuntimeStatus => {
      const prog = progressByApp[appEntry.id];
      if (prog) {
        if (prog.phase === 'downloading') return 'downloading';
        if (prog.phase === 'verifying') return 'verifying';
        return 'installing';
      }
      if (errorByApp[appEntry.id]) return 'error';
      const plan = getUpdatePlan(appEntry);
      if (!plan) return 'not_installed';
      if (plan.status === 'update_available') return 'update_available';
      if (plan.status === 'up_to_date') return 'installed';
      return 'not_installed';
    },
    [progressByApp, errorByApp, getUpdatePlan],
  );

  const pendingUpdatesCount = useMemo(() => {
    const appCount = androidApps.filter(
      (a) => getUpdatePlan(a)?.status === 'update_available',
    ).length;
    return appCount + (selfUpdateAvailable ? 1 : 0);
  }, [androidApps, getUpdatePlan, selfUpdateAvailable]);

  const installOrUpdateApp = useCallback(
    async (appEntry: CatalogApp) => {
      const artifact = appEntry.platforms.android;
      if (!artifact) return;
      if (inFlightRef.current.has(appEntry.id)) return;

      await triggerHaptic('medium');

      if (isOffline) {
        pushToast('Sem conexão. Conecte-se para baixar o APK.', 'warning');
        return;
      }

      if (!isNativeAndroid()) {
        window.open(artifact.downloadUrl, '_blank', 'noopener,noreferrer');
        pushToast('Abrindo download direto do APK.', 'info');
        return;
      }

      inFlightRef.current.add(appEntry.id);
      setErrorByApp((prev) => ({ ...prev, [appEntry.id]: undefined }));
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
          message: 'Preparando download do APK...',
        },
      }));

      try {
        const downloaded = await RafzInstaller.downloadAndVerifyApk({
          appId: appEntry.id,
          url: artifact.downloadUrl,
          sha256: artifact.sha256,
          expectedSizeBytes: artifact.fileSizeBytes,
        });
        const installed = await RafzInstaller.installApk({ filePath: downloaded.filePath });
        setProgressByApp((prev) => ({ ...prev, [appEntry.id]: null }));

        if (installed.status === 'permission_required') {
          setCanInstallApks(false);
          pushToast('Autorize "Instalar apps desconhecidos" para concluir.', 'warning');
          await RafzInstaller.openInstallPermissionSettings();
        } else {
          pushToast('Confirme a instalação no instalador do Android.', 'success');
        }
      } catch (error) {
        setProgressByApp((prev) => ({ ...prev, [appEntry.id]: null }));
        const message = error instanceof Error ? error.message : 'Falha ao instalar APK.';
        if (!message.toLowerCase().includes('cancelad')) {
          setErrorByApp((prev) => ({ ...prev, [appEntry.id]: message }));
          pushToast(message, 'error');
        }
      } finally {
        inFlightRef.current.delete(appEntry.id);
      }
    },
    [isOffline, pushToast],
  );

  const installSelfUpdate = useCallback(async () => {
    if (!selfUpdateEntry) return;
    if (inFlightRef.current.has(selfUpdateEntry.appId)) return;

    await triggerHaptic('heavy');
    if (isOffline) {
      pushToast('Modo Offline ativo.', 'warning');
      return;
    }

    if (!isNativeAndroid()) {
      window.open(selfUpdateEntry.downloadUrl, '_blank', 'noopener,noreferrer');
      return;
    }

    inFlightRef.current.add(selfUpdateEntry.appId);
    setProgressByApp((prev) => ({
      ...prev,
      [selfUpdateEntry.appId]: {
        appId: selfUpdateEntry.appId,
        phase: 'downloading',
        progress: 0,
        downloadedBytes: 0,
        totalBytes: selfUpdateEntry.fileSizeBytes,
        speedBytesPerSec: 0,
        etaSeconds: 0,
        message: 'Baixando atualização do launcher...',
      },
    }));

    try {
      const downloaded = await RafzInstaller.downloadAndVerifyApk({
        appId: selfUpdateEntry.appId,
        url: selfUpdateEntry.downloadUrl,
        sha256: selfUpdateEntry.sha256,
        expectedSizeBytes: selfUpdateEntry.fileSizeBytes,
      });
      const res = await RafzInstaller.installApk({ filePath: downloaded.filePath });
      setProgressByApp((prev) => ({ ...prev, [selfUpdateEntry.appId]: null }));
      if (res.status === 'permission_required') {
        await RafzInstaller.openInstallPermissionSettings();
      }
    } catch (error) {
      setProgressByApp((prev) => ({ ...prev, [selfUpdateEntry.appId]: null }));
      const message = error instanceof Error ? error.message : 'Erro no auto-update.';
      if (!message.toLowerCase().includes('cancelad')) {
        pushToast(message, 'error');
      }
    } finally {
      inFlightRef.current.delete(selfUpdateEntry.appId);
    }
  }, [isOffline, pushToast, selfUpdateEntry]);

  const cancelDownload = useCallback(
    async (appId: string) => {
      if (isNativeAndroid()) {
        await RafzInstaller.cancelDownload({ appId }).catch(() => {});
      }
      inFlightRef.current.delete(appId);
      setProgressByApp((prev) => ({ ...prev, [appId]: null }));
      pushToast('Download cancelado.', 'info');
    },
    [pushToast],
  );

  const launchApp = useCallback(
    async (appEntry: CatalogApp) => {
      const artifact = appEntry.platforms.android;
      if (!artifact) return;
      await triggerHaptic('light');
      if (!isNativeAndroid()) return;
      const res = await RafzInstaller.launchApp({ packageId: artifact.packageId });
      if (!res.launched) {
        pushToast('Não foi possível abrir o app instalado.', 'error');
      }
    },
    [pushToast],
  );

  const uninstallApp = useCallback(async (appEntry: CatalogApp) => {
    if (inFlightRef.current.has(appEntry.id)) return;
    const artifact = appEntry.platforms.android;
    if (!artifact || !isNativeAndroid()) return;
    await triggerHaptic('medium');
    await RafzInstaller.uninstallApp({ packageId: artifact.packageId });
  }, []);

  const saveCatalogUrl = useCallback(
    async (url: string) => {
      const trimmed = url.trim();
      try {
        const parsed = new URL(trimmed);
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
          throw new Error('Protocolo inválido');
        }
      } catch {
        pushToast('Informe uma URL válida começando com https://.', 'error');
        return;
      }
      setCatalogUrl(trimmed);
      await Preferences.set({ key: PREF_URL_KEY, value: trimmed }).catch(() => {});
      pushToast('URL do catálogo salva.', 'success');
      await refreshCatalog(true, trimmed);
    },
    [pushToast, refreshCatalog],
  );

  const openInstallPermissions = useCallback(async () => {
    if (isNativeAndroid()) {
      await RafzInstaller.openInstallPermissionSettings();
    } else {
      pushToast('Disponível no aplicativo Android instalado.', 'info');
    }
  }, [pushToast]);

  return {
    catalog,
    catalogUrl,
    saveCatalogUrl,
    androidApps,
    selfUpdateEntry,
    selfUpdateAvailable,
    selfVersion,
    canInstallApks,
    openInstallPermissions,
    isOffline,
    isRefreshing,
    refreshCatalog,
    installedApps,
    progressByApp,
    errorByApp,
    getUpdatePlan,
    getAppStatus,
    pendingUpdatesCount,
    installOrUpdateApp,
    installSelfUpdate,
    cancelDownload,
    launchApp,
    uninstallApp,
    selectedSheetAppId,
    setSelectedSheetAppId,
    toasts,
  };
}
