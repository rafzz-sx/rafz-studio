export type PlatformType = 'windows' | 'android';

export type AppCategory = 'game' | 'app' | 'tool';

export interface ReleaseNote {
  version: string;
  versionCode?: number;
  releaseDate: string;
  title: string;
  highlights: string[];
  breaking?: boolean;
}

export interface WindowsArtifact {
  latestVersion: string;
  executableRelativePath: string;
  downloadUrl: string;
  fileSizeBytes: number;
  sha256: string;
  preservePaths: string[];
  minOsVersion?: string;
  releases: ReleaseNote[];
}

export interface AndroidArtifact {
  latestVersion: string;
  versionCode: number;
  packageId: string;
  downloadUrl: string;
  fileSizeBytes: number;
  sha256: string;
  minSdk?: number;
  releases: ReleaseNote[];
}

export interface CatalogApp {
  id: string;
  name: string;
  category: AppCategory;
  genre: string;
  tagline: string;
  description: string;
  accentColor: string;
  accentSecondary: string;
  bannerUrl: string;
  iconUrl: string;
  tags: string[];
  featured?: boolean;
  platforms: {
    windows?: WindowsArtifact;
    android?: AndroidArtifact;
  };
}

export interface SelfUpdateMobileEntry extends AndroidArtifact {
  appId: string;
  name: string;
}

export interface SelfUpdateDesktopEntry {
  latestVersion: string;
  downloadUrl: string;
  fileSizeBytes: number;
  sha256: string;
  releaseNotes: string;
}

export interface CatalogDocument {
  schemaVersion: number;
  updatedAt: string;
  publisher: string;
  selfUpdate?: {
    mobile?: SelfUpdateMobileEntry;
    desktop?: SelfUpdateDesktopEntry;
  };
  apps: CatalogApp[];
}

export interface InstalledAppRecord {
  appId: string;
  version: string;
  versionCode?: number;
  platform: PlatformType;
  installDir?: string;
  executablePath?: string;
  packageId?: string;
  installedAt: string;
  sha256?: string;
  simulated?: boolean;
}

export type AppRuntimeStatus =
  | 'not_installed'
  | 'installed'
  | 'update_available'
  | 'downloading'
  | 'paused'
  | 'verifying'
  | 'extracting'
  | 'installing'
  | 'running'
  | 'error';

export type TransferPhase = 'downloading' | 'verifying' | 'extracting' | 'installing';

export interface TransferProgress {
  appId: string;
  phase: TransferPhase;
  progress: number;
  downloadedBytes: number;
  totalBytes: number;
  speedBytesPerSec: number;
  etaSeconds: number;
  message?: string;
}

export interface DirectUpdatePlan {
  status: 'not_installed' | 'up_to_date' | 'update_available';
  fromVersion: string | null;
  targetVersion: string;
  skippedVersions: string[];
  isDirectJump: boolean;
  accumulatedReleases: ReleaseNote[];
  downloadUrl: string;
  fileSizeBytes: number;
  sha256: string;
}

export interface CatalogFetchResult {
  catalog: CatalogDocument;
  isOffline: boolean;
  source: 'remote' | 'cache' | 'mock';
  fetchedAt: string;
  errorMessage?: string;
}
