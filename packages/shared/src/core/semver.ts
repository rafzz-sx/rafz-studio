import type {
  AndroidArtifact,
  CatalogApp,
  DirectUpdatePlan,
  PlatformType,
  ReleaseNote,
  WindowsArtifact,
} from './types';

export interface ParsedSemVer {
  major: number;
  minor: number;
  patch: number;
  prerelease: string[];
  valid: boolean;
}

// Accepts v1.2.3, 1.2, 1, 1.2.3-beta.1+build.42 without crashing on loose tags
const LOOSE_SEMVER_REGEX =
  /^v?(\d+)(?:\.(\d+))?(?:\.(\d+))?(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/;

export function parseSemVer(input: string): ParsedSemVer {
  const trimmed = (input ?? '').trim();
  const match = LOOSE_SEMVER_REGEX.exec(trimmed);
  if (!match) {
    return { major: 0, minor: 0, patch: 0, prerelease: [], valid: false };
  }

  return {
    major: Number.parseInt(match[1], 10) || 0,
    minor: match[2] !== undefined ? Number.parseInt(match[2], 10) || 0 : 0,
    patch: match[3] !== undefined ? Number.parseInt(match[3], 10) || 0 : 0,
    prerelease: match[4] ? match[4].split('.') : [],
    valid: true,
  };
}

function normalizeSemVerKey(version: string): string {
  const parsed = parseSemVer(version);
  if (!parsed.valid) return version.trim().toLowerCase();
  const base = `${parsed.major}.${parsed.minor}.${parsed.patch}`;
  return parsed.prerelease.length > 0 ? `${base}-${parsed.prerelease.join('.')}` : base;
}

function comparePrerelease(a: string[], b: string[]): -1 | 0 | 1 {
  if (a.length === 0 && b.length === 0) return 0;
  if (a.length === 0) return 1;
  if (b.length === 0) return -1;

  const length = Math.max(a.length, b.length);
  for (let i = 0; i < length; i++) {
    const idA = a[i];
    const idB = b[i];
    if (idA === undefined) return -1;
    if (idB === undefined) return 1;

    const numA = /^\d+$/.test(idA);
    const numB = /^\d+$/.test(idB);

    if (numA && numB) {
      const diff = Number.parseInt(idA, 10) - Number.parseInt(idB, 10);
      if (diff !== 0) return diff > 0 ? 1 : -1;
    } else if (numA && !numB) {
      return -1;
    } else if (!numA && numB) {
      return 1;
    } else if (idA !== idB) {
      return idA > idB ? 1 : -1;
    }
  }
  return 0;
}

export function compareSemVer(a: string, b: string): -1 | 0 | 1 {
  const parsedA = parseSemVer(a);
  const parsedB = parseSemVer(b);

  if (parsedA.major !== parsedB.major) {
    return parsedA.major > parsedB.major ? 1 : -1;
  }
  if (parsedA.minor !== parsedB.minor) {
    return parsedA.minor > parsedB.minor ? 1 : -1;
  }
  if (parsedA.patch !== parsedB.patch) {
    return parsedA.patch > parsedB.patch ? 1 : -1;
  }

  return comparePrerelease(parsedA.prerelease, parsedB.prerelease);
}

export function isVersionNewer(
  candidate: string,
  current: string,
  candidateCode?: number,
  currentCode?: number,
): boolean {
  if (
    typeof candidateCode === 'number' &&
    typeof currentCode === 'number' &&
    Number.isFinite(candidateCode) &&
    Number.isFinite(currentCode) &&
    candidateCode > 0 &&
    currentCode > 0
  ) {
    if (candidateCode !== currentCode) {
      return candidateCode > currentCode;
    }
    // Same Android versionCode means same installed build — avoid infinite update loops
    return false;
  }
  return compareSemVer(candidate, current) === 1;
}

function dedupeAndSortReleasesDesc(releases: ReleaseNote[]): ReleaseNote[] {
  const sorted = [...releases].sort((a, b) => {
    const semverDiff = compareSemVer(b.version, a.version);
    if (semverDiff !== 0) return semverDiff;
    return (b.versionCode ?? 0) - (a.versionCode ?? 0);
  });

  const seen = new Set<string>();
  const unique: ReleaseNote[] = [];
  for (const release of sorted) {
    const key = `${normalizeSemVerKey(release.version)}#${release.versionCode ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(release);
  }
  return unique;
}

function isAndroidArtifact(
  artifact: WindowsArtifact | AndroidArtifact,
): artifact is AndroidArtifact {
  return 'versionCode' in artifact && typeof artifact.versionCode === 'number';
}

/**
 * Pure Direct-to-Latest resolver.
 * Always targets artifact.latestVersion directly, never intermediate builds,
 * and aggregates deduplicated release notes sorted newest-first across the jumped range.
 */
export function resolveDirectUpdatePlan(
  installedVersion: string | null,
  artifact: WindowsArtifact | AndroidArtifact,
  installedVersionCode?: number,
): DirectUpdatePlan {
  const sortedReleases = dedupeAndSortReleasesDesc(artifact.releases ?? []);
  const candidateCode = isAndroidArtifact(artifact) ? artifact.versionCode : undefined;

  if (!installedVersion) {
    return {
      status: 'not_installed',
      fromVersion: null,
      targetVersion: artifact.latestVersion,
      skippedVersions: [],
      isDirectJump: false,
      accumulatedReleases: sortedReleases,
      downloadUrl: artifact.downloadUrl,
      fileSizeBytes: artifact.fileSizeBytes,
      sha256: artifact.sha256,
    };
  }

  const needsUpdate = isVersionNewer(
    artifact.latestVersion,
    installedVersion,
    candidateCode,
    installedVersionCode,
  );

  if (!needsUpdate) {
    return {
      status: 'up_to_date',
      fromVersion: installedVersion,
      targetVersion: artifact.latestVersion,
      skippedVersions: [],
      isDirectJump: false,
      accumulatedReleases: [],
      downloadUrl: artifact.downloadUrl,
      fileSizeBytes: artifact.fileSizeBytes,
      sha256: artifact.sha256,
    };
  }

  const accumulatedReleases = sortedReleases.filter((release) => {
    const afterInstalled = isVersionNewer(
      release.version,
      installedVersion,
      release.versionCode,
      installedVersionCode,
    );
    const upToLatest =
      candidateCode !== undefined && release.versionCode !== undefined
        ? release.versionCode <= candidateCode
        : compareSemVer(release.version, artifact.latestVersion) <= 0;
    return afterInstalled && upToLatest;
  });

  const skippedVersions = accumulatedReleases
    .filter((release) => {
      if (candidateCode !== undefined && release.versionCode !== undefined) {
        return release.versionCode < candidateCode;
      }
      return compareSemVer(release.version, artifact.latestVersion) === -1;
    })
    .map((release) => release.version)
    .sort((a, b) => compareSemVer(a, b));

  return {
    status: 'update_available',
    fromVersion: installedVersion,
    targetVersion: artifact.latestVersion,
    skippedVersions,
    isDirectJump: skippedVersions.length > 0,
    accumulatedReleases,
    downloadUrl: artifact.downloadUrl,
    fileSizeBytes: artifact.fileSizeBytes,
    sha256: artifact.sha256,
  };
}

export function filterAppsForPlatform(
  apps: CatalogApp[],
  platform: PlatformType,
  includeOtherPlatforms = false,
): CatalogApp[] {
  if (includeOtherPlatforms) {
    return apps;
  }
  return apps.filter((app) => Boolean(app.platforms[platform]));
}

export function hasOtherPlatform(
  app: CatalogApp,
  currentPlatform: PlatformType,
): PlatformType | null {
  const other: PlatformType = currentPlatform === 'windows' ? 'android' : 'windows';
  return app.platforms[other] ? other : null;
}

export function formatVersion(version: string): string {
  const clean = (version ?? '').trim();
  if (!clean) return 'v0.0.0';
  return clean.startsWith('v') || clean.startsWith('V') ? `v${clean.slice(1)}` : `v${clean}`;
}
