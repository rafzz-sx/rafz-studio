import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

export interface NativeAppInfo {
  installed: boolean;
  versionName: string | null;
  versionCode: number;
}

export interface SelfVersionInfo {
  packageId: string;
  versionName: string;
  versionCode: number;
}

export interface NativeDownloadProgress {
  appId: string;
  phase: 'downloading' | 'verifying';
  progress: number;
  downloadedBytes: number;
  totalBytes: number;
  speedBytesPerSec: number;
  etaSeconds: number;
}

export interface DownloadApkResult {
  filePath: string;
  sha256: string;
  fileSizeBytes: number;
}

export interface InstallApkResult {
  status: 'launched' | 'permission_required';
}

export interface RafzInstallerPlugin {
  getAppInfo(options: { packageId: string }): Promise<NativeAppInfo>;
  getSelfVersion(): Promise<SelfVersionInfo>;
  canRequestPackageInstalls(): Promise<{ allowed: boolean }>;
  openInstallPermissionSettings(): Promise<void>;
  downloadAndVerifyApk(options: {
    appId: string;
    url: string;
    sha256: string;
    expectedSizeBytes?: number;
  }): Promise<DownloadApkResult>;
  cancelDownload(options: { appId: string }): Promise<void>;
  installApk(options: { filePath: string }): Promise<InstallApkResult>;
  launchApp(options: { packageId: string }): Promise<{ launched: boolean }>;
  uninstallApp(options: { packageId: string }): Promise<void>;
  addListener(
    eventName: 'downloadProgress',
    listenerFunc: (event: NativeDownloadProgress) => void,
  ): Promise<PluginListenerHandle>;
}

export const isNativeAndroid = () =>
  Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';

export const RafzInstaller = registerPlugin<RafzInstallerPlugin>('RafzInstaller');

export async function triggerHaptic(
  style: 'light' | 'medium' | 'heavy' = 'light',
): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const impact =
      style === 'heavy'
        ? ImpactStyle.Heavy
        : style === 'medium'
          ? ImpactStyle.Medium
          : ImpactStyle.Light;
    await Haptics.impact({ style: impact });
  } catch {
    // Device may not support haptics; fail silently.
  }
}
