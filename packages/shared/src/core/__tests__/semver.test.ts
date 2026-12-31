import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  compareSemVer,
  filterAppsForPlatform,
  hasOtherPlatform,
  isVersionNewer,
  parseSemVer,
  resolveDirectUpdatePlan,
} from '../semver';
import { MOCK_CATALOG } from '../mockCatalog';
import type { AndroidArtifact, WindowsArtifact } from '../types';

describe('SemVer parsing & comparison (strict + edge cases)', () => {
  it('orders major, minor, patch, and prerelease properly', () => {
    assert.equal(compareSemVer('1.0.0', '1.0.0'), 0);
    assert.equal(compareSemVer('v1.2.0', '1.1.9'), 1);
    assert.equal(compareSemVer('1.1.0', '1.2.0'), -1);
    assert.equal(compareSemVer('2.0.0-beta.1', '2.0.0'), -1);
    assert.equal(compareSemVer('2.0.0-beta.2', '2.0.0-beta.1'), 1);
  });

  it('handles loose and malformed version strings without throwing', () => {
    assert.deepEqual(parseSemVer('1.2'), {
      major: 1,
      minor: 2,
      patch: 0,
      prerelease: [],
      valid: true,
    });
    assert.equal(compareSemVer('1.2', '1.2.0'), 0);
    assert.equal(compareSemVer('v1.3', '1.2.9'), 1);
    assert.equal(parseSemVer('not-a-version').valid, false);
    assert.doesNotThrow(() => compareSemVer('invalid', '1.0.0'));
    assert.equal(compareSemVer('1.0.0', 'invalid'), 1);
  });

  it('prevents infinite Android update loops when versionCode matches', () => {
    assert.equal(isVersionNewer('1.2.0', '1.2.0', 10200, 10200), false);
    assert.equal(isVersionNewer('1.2.1', '1.2.0', 10200, 10200), false);
    assert.equal(isVersionNewer('1.2.0', '1.2.0', 10201, 10200), true);
    assert.equal(isVersionNewer('1.2.0', '1.1.0', 10200, 10100), true);
  });
});

describe('Direct-to-Latest update resolver', () => {
  it('jumps 1.0.0 -> 1.3.0 skipping 1.1.0 & 1.2.0 with deduplicated ordered changelogs', () => {
    const multiJumpArtifact: WindowsArtifact = {
      latestVersion: '1.3.0',
      executableRelativePath: 'AntiMafia.exe',
      downloadUrl: 'https://example.com/anti-mafia-1.3.0.zip',
      fileSizeBytes: 500_000_000,
      sha256: 'abc123',
      preservePaths: ['user/saves'],
      releases: [
        { version: '1.1.0', releaseDate: '2026-11-01', title: 'R1.1', highlights: ['A'] },
        { version: '1.3.0', releaseDate: '2026-12-20', title: 'R1.3', highlights: ['C'] },
        { version: 'v1.2.0', releaseDate: '2026-12-01', title: 'R1.2', highlights: ['B'] },
        { version: '1.2.0', releaseDate: '2026-12-01', title: 'R1.2 dup', highlights: ['B'] },
        { version: '1.0.0', releaseDate: '2026-10-01', title: 'R1.0', highlights: ['Init'] },
      ],
    };

    const plan = resolveDirectUpdatePlan('v1.0.0', multiJumpArtifact);
    assert.equal(plan.status, 'update_available');
    assert.equal(plan.targetVersion, '1.3.0');
    assert.equal(plan.downloadUrl, 'https://example.com/anti-mafia-1.3.0.zip');
    assert.equal(plan.isDirectJump, true);
    assert.deepEqual(plan.skippedVersions, ['1.1.0', 'v1.2.0']);
    assert.deepEqual(
      plan.accumulatedReleases.map((r) => r.version),
      ['1.3.0', 'v1.2.0', '1.1.0'],
    );
  });

  it('handles Android direct jump using versionCode', () => {
    const androidArtifact: AndroidArtifact = {
      latestVersion: '1.2.0',
      versionCode: 3,
      packageId: 'com.chessassist.app',
      downloadUrl: 'https://example.com/chess-assist-1.2.0.apk',
      fileSizeBytes: 10_000_000,
      sha256: 'def456',
      releases: [
        { version: '1.2.0', versionCode: 3, releaseDate: '2026-12-30', title: 'R1.2', highlights: ['B'] },
        { version: '1.1.0', versionCode: 2, releaseDate: '2026-12-15', title: 'R1.1', highlights: ['A'] },
        { version: '1.0.0', versionCode: 1, releaseDate: '2026-12-01', title: 'R1.0', highlights: ['Init'] },
      ],
    };

    const plan = resolveDirectUpdatePlan('1.0.0', androidArtifact, 1);
    assert.equal(plan.status, 'update_available');
    assert.equal(plan.isDirectJump, true);
    assert.deepEqual(plan.skippedVersions, ['1.1.0']);
    assert.deepEqual(
      plan.accumulatedReleases.map((r) => r.version),
      ['1.2.0', '1.1.0'],
    );
  });

  it('returns up_to_date when installed version equals production 1.0.0', () => {
    const racing = MOCK_CATALOG.apps[1];
    assert.ok(racing.platforms.windows);

    const plan = resolveDirectUpdatePlan('1.0.0', racing.platforms.windows);
    assert.equal(plan.status, 'up_to_date');
    assert.equal(plan.isDirectJump, false);
    assert.equal(plan.accumulatedReleases.length, 0);
  });

  it('returns not_installed when installedVersion is null', () => {
    const chess = MOCK_CATALOG.apps[2];
    assert.ok(chess.platforms.android);

    const plan = resolveDirectUpdatePlan(null, chess.platforms.android);
    assert.equal(plan.status, 'not_installed');
    assert.equal(plan.targetVersion, '1.0.0');
    assert.equal(plan.accumulatedReleases.length, 1);
  });
});

describe('Platform filtering', () => {
  it('filters production apps strictly by platform and detects cross-platform availability', () => {
    const windowsApps = filterAppsForPlatform(MOCK_CATALOG.apps, 'windows');
    const androidApps = filterAppsForPlatform(MOCK_CATALOG.apps, 'android');

    assert.equal(windowsApps.length, 3);
    assert.equal(androidApps.length, 1);
    assert.equal(androidApps[0].id, 'chess-assist');
    assert.equal(androidApps[0].platforms.android?.packageId, 'com.chessassist.app');
    assert.equal(hasOtherPlatform(MOCK_CATALOG.apps[2], 'windows'), 'android');
    assert.equal(hasOtherPlatform(MOCK_CATALOG.apps[0], 'windows'), null);
  });
});
