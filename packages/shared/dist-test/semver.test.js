// src/core/__tests__/semver.test.ts
import { describe, it } from "node:test";
import assert from "node:assert/strict";

// src/core/semver.ts
var LOOSE_SEMVER_REGEX = /^v?(\d+)(?:\.(\d+))?(?:\.(\d+))?(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/;
function parseSemVer(input) {
  const trimmed = (input ?? "").trim();
  const match = LOOSE_SEMVER_REGEX.exec(trimmed);
  if (!match) {
    return { major: 0, minor: 0, patch: 0, prerelease: [], valid: false };
  }
  return {
    major: Number.parseInt(match[1], 10) || 0,
    minor: match[2] !== void 0 ? Number.parseInt(match[2], 10) || 0 : 0,
    patch: match[3] !== void 0 ? Number.parseInt(match[3], 10) || 0 : 0,
    prerelease: match[4] ? match[4].split(".") : [],
    valid: true
  };
}
function normalizeSemVerKey(version) {
  const parsed = parseSemVer(version);
  if (!parsed.valid) return version.trim().toLowerCase();
  const base = `${parsed.major}.${parsed.minor}.${parsed.patch}`;
  return parsed.prerelease.length > 0 ? `${base}-${parsed.prerelease.join(".")}` : base;
}
function comparePrerelease(a, b) {
  if (a.length === 0 && b.length === 0) return 0;
  if (a.length === 0) return 1;
  if (b.length === 0) return -1;
  const length = Math.max(a.length, b.length);
  for (let i = 0; i < length; i++) {
    const idA = a[i];
    const idB = b[i];
    if (idA === void 0) return -1;
    if (idB === void 0) return 1;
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
function compareSemVer(a, b) {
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
function isVersionNewer(candidate, current, candidateCode, currentCode) {
  if (typeof candidateCode === "number" && typeof currentCode === "number" && Number.isFinite(candidateCode) && Number.isFinite(currentCode) && candidateCode > 0 && currentCode > 0) {
    if (candidateCode !== currentCode) {
      return candidateCode > currentCode;
    }
    return false;
  }
  return compareSemVer(candidate, current) === 1;
}
function dedupeAndSortReleasesDesc(releases) {
  const sorted = [...releases].sort((a, b) => {
    const semverDiff = compareSemVer(b.version, a.version);
    if (semverDiff !== 0) return semverDiff;
    return (b.versionCode ?? 0) - (a.versionCode ?? 0);
  });
  const seen = /* @__PURE__ */ new Set();
  const unique = [];
  for (const release of sorted) {
    const key = `${normalizeSemVerKey(release.version)}#${release.versionCode ?? ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(release);
  }
  return unique;
}
function isAndroidArtifact(artifact) {
  return "versionCode" in artifact && typeof artifact.versionCode === "number";
}
function resolveDirectUpdatePlan(installedVersion, artifact, installedVersionCode) {
  const sortedReleases = dedupeAndSortReleasesDesc(artifact.releases ?? []);
  const candidateCode = isAndroidArtifact(artifact) ? artifact.versionCode : void 0;
  if (!installedVersion) {
    return {
      status: "not_installed",
      fromVersion: null,
      targetVersion: artifact.latestVersion,
      skippedVersions: [],
      isDirectJump: false,
      accumulatedReleases: sortedReleases,
      downloadUrl: artifact.downloadUrl,
      fileSizeBytes: artifact.fileSizeBytes,
      sha256: artifact.sha256
    };
  }
  const needsUpdate = isVersionNewer(
    artifact.latestVersion,
    installedVersion,
    candidateCode,
    installedVersionCode
  );
  if (!needsUpdate) {
    return {
      status: "up_to_date",
      fromVersion: installedVersion,
      targetVersion: artifact.latestVersion,
      skippedVersions: [],
      isDirectJump: false,
      accumulatedReleases: [],
      downloadUrl: artifact.downloadUrl,
      fileSizeBytes: artifact.fileSizeBytes,
      sha256: artifact.sha256
    };
  }
  const accumulatedReleases = sortedReleases.filter((release) => {
    const afterInstalled = isVersionNewer(
      release.version,
      installedVersion,
      release.versionCode,
      installedVersionCode
    );
    const upToLatest = candidateCode !== void 0 && release.versionCode !== void 0 ? release.versionCode <= candidateCode : compareSemVer(release.version, artifact.latestVersion) <= 0;
    return afterInstalled && upToLatest;
  });
  const skippedVersions = accumulatedReleases.filter((release) => {
    if (candidateCode !== void 0 && release.versionCode !== void 0) {
      return release.versionCode < candidateCode;
    }
    return compareSemVer(release.version, artifact.latestVersion) === -1;
  }).map((release) => release.version).sort((a, b) => compareSemVer(a, b));
  return {
    status: "update_available",
    fromVersion: installedVersion,
    targetVersion: artifact.latestVersion,
    skippedVersions,
    isDirectJump: skippedVersions.length > 0,
    accumulatedReleases,
    downloadUrl: artifact.downloadUrl,
    fileSizeBytes: artifact.fileSizeBytes,
    sha256: artifact.sha256
  };
}
function filterAppsForPlatform(apps, platform, includeOtherPlatforms = false) {
  if (includeOtherPlatforms) {
    return apps;
  }
  return apps.filter((app) => Boolean(app.platforms[platform]));
}
function hasOtherPlatform(app, currentPlatform) {
  const other = currentPlatform === "windows" ? "android" : "windows";
  return app.platforms[other] ? other : null;
}

// src/core/artwork.ts
function svgToDataUri(svg) {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg.trim())}`;
}
var ARTWORK = {
  shooterBanner: svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" fill="none">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1280" y2="720" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="#190C11"/>
          <stop offset="0.5" stop-color="#0E0F16"/>
          <stop offset="1" stop-color="#08090C"/>
        </linearGradient>
        <radialGradient id="glow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(920 310) rotate(135) scale(520 360)">
          <stop offset="0" stop-color="#FF4655" stop-opacity="0.45"/>
          <stop offset="0.55" stop-color="#FF4655" stop-opacity="0.1"/>
          <stop offset="1" stop-color="#FF4655" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="gridFade" x1="640" y1="260" x2="640" y2="720" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="#FF4655" stop-opacity="0"/>
          <stop offset="0.4" stop-color="#FF4655" stop-opacity="0.22"/>
          <stop offset="1" stop-color="#FF4655" stop-opacity="0.04"/>
        </linearGradient>
      </defs>
      <rect width="1280" height="720" fill="url(#bg)"/>
      <rect width="1280" height="720" fill="url(#glow)"/>
      <g stroke="url(#gridFade)" stroke-width="1">
        <path d="M640 310 L0 720 M640 310 L180 720 M640 310 L360 720 M640 310 L520 720 M640 310 L640 720 M640 310 L760 720 M640 310 L920 720 M640 310 L1100 720 M640 310 L1280 720"/>
        <path d="M0 420 H1280 M0 490 H1280 M0 570 H1280 M0 660 H1280"/>
      </g>
      <g transform="translate(880 300)" opacity="0.9">
        <circle r="138" stroke="#FF4655" stroke-opacity="0.35" stroke-width="1.5" stroke-dasharray="10 12"/>
        <circle r="96" stroke="#FFFFFF" stroke-opacity="0.16" stroke-width="1"/>
        <circle r="48" stroke="#FF4655" stroke-opacity="0.8" stroke-width="2"/>
        <path d="M-170 0 H-110 M110 0 H170 M0 -170 V-110 M0 110 V170" stroke="#FF4655" stroke-width="2"/>
        <path d="M-24 0 H-8 M8 0 H24 M0 -24 V-8 M0 8 V24" stroke="#FFFFFF" stroke-width="2.2"/>
        <circle r="3" fill="#FF4655"/>
        <path d="M-148 -118 H-120 V-146 M148 -118 H120 V-146 M-148 118 H-120 V146 M148 118 H120 V146" stroke="#FFFFFF" stroke-opacity="0.3" stroke-width="1.5"/>
      </g>
      <g transform="translate(760 150) rotate(-12)" opacity="0.22">
        <polygon points="0,120 120,0 260,30 190,150" fill="#FF4655"/>
      </g>
      <g stroke="#FFFFFF" stroke-opacity="0.09" stroke-width="1">
        <path d="M70 80 H230 M70 96 H160 M1060 630 H1210"/>
      </g>
    </svg>
  `),
  shooterIcon: svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="none">
      <defs>
        <linearGradient id="si" x1="0" y1="0" x2="256" y2="256" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="#2D1016"/>
          <stop offset="1" stop-color="#0D0E13"/>
        </linearGradient>
      </defs>
      <rect width="256" height="256" rx="56" fill="url(#si)"/>
      <rect x="4" y="4" width="248" height="248" rx="52" stroke="#FF4655" stroke-opacity="0.45" stroke-width="2"/>
      <circle cx="128" cy="128" r="56" stroke="#FF4655" stroke-width="6"/>
      <circle cx="128" cy="128" r="24" stroke="#F3F5F9" stroke-opacity="0.85" stroke-width="3"/>
      <path d="M128 46 V84 M128 172 V210 M46 128 H84 M172 128 H210" stroke="#FF4655" stroke-width="6" stroke-linecap="round"/>
      <circle cx="128" cy="128" r="6" fill="#F3F5F9"/>
    </svg>
  `),
  racingBanner: svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" fill="none">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1280" y2="720" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="#191309"/>
          <stop offset="0.52" stop-color="#0E1015"/>
          <stop offset="1" stop-color="#08090C"/>
        </linearGradient>
        <radialGradient id="glow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(940 340) rotate(160) scale(560 360)">
          <stop offset="0" stop-color="#FFB020" stop-opacity="0.42"/>
          <stop offset="0.55" stop-color="#FFB020" stop-opacity="0.1"/>
          <stop offset="1" stop-color="#FFB020" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="1280" height="720" fill="url(#bg)"/>
      <rect width="1280" height="720" fill="url(#glow)"/>
      <g opacity="0.2">
        <path d="M40 600 L440 240 M140 640 L560 260 M280 680 L720 280 M440 720 L920 280" stroke="#FFB020" stroke-width="1.5"/>
      </g>
      <g transform="translate(650 130)">
        <path d="M90 360 L110 210 C115 160 150 140 210 145 L330 150 C390 152 435 120 455 75 C470 42 520 45 520 88 L508 175 C502 225 460 250 405 268 L280 310 C225 328 215 365 245 405 L330 438 C365 452 350 488 308 485 L155 468 C102 462 84 414 90 360 Z" stroke="#FFB020" stroke-opacity="0.22" stroke-width="26" stroke-linejoin="round"/>
        <path d="M90 360 L110 210 C115 160 150 140 210 145 L330 150 C390 152 435 120 455 75 C470 42 520 45 520 88 L508 175 C502 225 460 250 405 268 L280 310 C225 328 215 365 245 405 L330 438 C365 452 350 488 308 485 L155 468 C102 462 84 414 90 360 Z" stroke="#FFB020" stroke-width="3.5" stroke-linejoin="round"/>
        <path d="M110 210 C115 160 150 140 210 145 L330 150" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round"/>
        <circle cx="110" cy="210" r="7" fill="#FFFFFF"/>
        <circle cx="455" cy="75" r="7" fill="#FFB020"/>
        <circle cx="245" cy="405" r="7" fill="#FFB020"/>
      </g>
      <g transform="translate(820 560)" opacity="0.55">
        <path d="M0 0 H340" stroke="#FFFFFF" stroke-opacity="0.16" stroke-width="2"/>
        <path d="M0 0 H265" stroke="#FFB020" stroke-width="4" stroke-linecap="round"/>
        <path d="M0 18 H340" stroke="#FFFFFF" stroke-opacity="0.16" stroke-width="2"/>
        <path d="M0 18 H190" stroke="#F3F5F9" stroke-width="3" stroke-linecap="round"/>
      </g>
    </svg>
  `),
  racingIcon: svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="none">
      <defs>
        <linearGradient id="ri" x1="0" y1="0" x2="256" y2="256" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="#291E0B"/>
          <stop offset="1" stop-color="#0D0E13"/>
        </linearGradient>
      </defs>
      <rect width="256" height="256" rx="56" fill="url(#ri)"/>
      <rect x="4" y="4" width="248" height="248" rx="52" stroke="#FFB020" stroke-opacity="0.45" stroke-width="2"/>
      <path d="M58 172 A74 74 0 1 1 198 172" stroke="#FFFFFF" stroke-opacity="0.2" stroke-width="10" stroke-linecap="round"/>
      <path d="M58 172 A74 74 0 0 1 168 72" stroke="#FFB020" stroke-width="10" stroke-linecap="round"/>
      <path d="M128 148 L176 92" stroke="#F3F5F9" stroke-width="6" stroke-linecap="round"/>
      <circle cx="128" cy="148" r="10" fill="#FFB020"/>
    </svg>
  `),
  chessBanner: svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" fill="none">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1280" y2="720" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="#071824"/>
          <stop offset="0.52" stop-color="#0B0F17"/>
          <stop offset="1" stop-color="#08090C"/>
        </linearGradient>
        <radialGradient id="glow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(910 310) rotate(130) scale(520 350)">
          <stop offset="0" stop-color="#38BDF8" stop-opacity="0.42"/>
          <stop offset="0.55" stop-color="#38BDF8" stop-opacity="0.08"/>
          <stop offset="1" stop-color="#38BDF8" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="1280" height="720" fill="url(#bg)"/>
      <rect width="1280" height="720" fill="url(#glow)"/>
      <g transform="translate(720 110)" opacity="0.22">
        <rect x="0" y="0" width="90" height="90" fill="#38BDF8"/>
        <rect x="180" y="0" width="90" height="90" fill="#38BDF8"/>
        <rect x="360" y="0" width="90" height="90" fill="#38BDF8"/>
        <rect x="90" y="90" width="90" height="90" fill="#38BDF8"/>
        <rect x="270" y="90" width="90" height="90" fill="#38BDF8"/>
        <rect x="0" y="180" width="90" height="90" fill="#38BDF8"/>
        <rect x="180" y="180" width="90" height="90" fill="#38BDF8"/>
        <rect x="360" y="180" width="90" height="90" fill="#38BDF8"/>
        <rect x="90" y="270" width="90" height="90" fill="#38BDF8"/>
        <rect x="270" y="270" width="90" height="90" fill="#38BDF8"/>
        <rect x="0" y="360" width="90" height="90" fill="#38BDF8"/>
        <rect x="180" y="360" width="90" height="90" fill="#38BDF8"/>
        <rect x="360" y="360" width="90" height="90" fill="#38BDF8"/>
      </g>
      <g transform="translate(835 165)">
        <path d="M55 340 H205 L195 292 H65 L55 340 Z" fill="#0B1320" stroke="#38BDF8" stroke-width="3"/>
        <path d="M72 292 L82 228 C86 196 108 175 130 165 L100 156 L58 176 L46 154 L76 112 C84 96 92 78 96 52 L114 70 C142 62 174 72 192 98 C210 124 214 166 198 214 L182 292" fill="#0F1B2D" stroke="#38BDF8" stroke-width="3.5" stroke-linejoin="round"/>
        <circle cx="118" cy="112" r="5" fill="#F3F5F9"/>
      </g>
      <g transform="translate(1195 140)">
        <rect width="12" height="390" rx="6" fill="#172030"/>
        <rect y="128" width="12" height="262" rx="6" fill="#38BDF8"/>
      </g>
    </svg>
  `),
  chessIcon: svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="none">
      <defs>
        <linearGradient id="ci" x1="0" y1="0" x2="256" y2="256" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="#0A2233"/>
          <stop offset="1" stop-color="#0D0E13"/>
        </linearGradient>
      </defs>
      <rect width="256" height="256" rx="56" fill="url(#ci)"/>
      <rect x="4" y="4" width="248" height="248" rx="52" stroke="#38BDF8" stroke-opacity="0.45" stroke-width="2"/>
      <path d="M84 196 H174 L166 172 H92 L84 196 Z" stroke="#38BDF8" stroke-width="6" stroke-linejoin="round"/>
      <path d="M96 172 L104 134 C106 118 118 106 132 100 L108 94 L82 106 L74 92 L92 66 C98 58 104 48 108 38 L120 48 C138 44 158 52 170 68 C184 88 184 116 170 144 L162 172" stroke="#F3F5F9" stroke-width="6" stroke-linejoin="round"/>
      <circle cx="124" cy="76" r="5" fill="#38BDF8"/>
    </svg>
  `),
  rafzLogo: svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="none">
      <defs>
        <linearGradient id="rg" x1="20" y1="16" x2="236" y2="240" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="#8B5CF6"/>
          <stop offset="1" stop-color="#38BDF8"/>
        </linearGradient>
      </defs>
      <rect width="256" height="256" rx="60" fill="#11131A"/>
      <rect x="6" y="6" width="244" height="244" rx="54" stroke="url(#rg)" stroke-width="6"/>
      <path d="M74 188 V68 H138 C166 68 184 84 184 108 C184 128 172 142 152 146 L186 188 H150 L120 148 H104 V188 H74 Z M104 124 H134 C146 124 154 118 154 108 C154 98 146 92 134 92 H104 V124 Z" fill="url(#rg)"/>
    </svg>
  `)
};

// src/core/mockCatalog.ts
var MOCK_CATALOG = {
  schemaVersion: 1,
  updatedAt: "2026-12-31T19:25:00Z",
  publisher: "Rafz Studio",
  selfUpdate: {
    mobile: {
      appId: "rafz-studio-mobile",
      name: "Rafz Studio Mobile",
      packageId: "com.rafz.studio",
      latestVersion: "1.0.0",
      versionCode: 1e4,
      minSdk: 24,
      downloadUrl: "https://github.com/rafzz-sx/rafz-studio/releases/download/v1.0.0/rafz-studio-mobile-1.0.0.apk",
      fileSizeBytes: 0,
      sha256: "",
      releases: [
        {
          version: "1.0.0",
          versionCode: 1e4,
          releaseDate: "2026-12-31",
          title: "Lan\xE7amento oficial do Rafz Studio Mobile",
          highlights: [
            "Cat\xE1logo unificado sincronizado em tempo real com GitHub Releases.",
            "Valida\xE7\xE3o SHA-256 em streaming e instala\xE7\xE3o direta de APKs via FileProvider.",
            "Detec\xE7\xE3o autom\xE1tica de apps instalados pelo PackageManager do Android."
          ]
        }
      ]
    },
    desktop: {
      latestVersion: "1.0.0",
      releaseNotes: "Lan\xE7amento oficial v1.0.0 do Rafz Studio para Windows."
    }
  },
  apps: [
    {
      id: "anti-mafia",
      name: "ANTI MAFIA",
      category: "game",
      genre: "FPS T\xE1tico CQB Co-op \u2022 Godot 4.8",
      tagline: "Opera\xE7\xF5es t\xE1ticas CQB com arsenal realista, IA em esquadr\xE3o e f\xEDsica Jolt.",
      description: "FPS t\xE1tico desenvolvido em Godot 4.8 (Forward+) com 3 miss\xF5es operacionais (Blacksite 04, Penthouse Ops e Sublevel B2), 8 armas t\xE1ticas calibradas (AK-74M, M4A1 Tactical, MK18C, G36C, SCAR-L, P9, USP .45 e Desert Eagle .50), vidros quebr\xE1veis, superf\xEDcies penetr\xE1veis, IA coordenada pelo SquadDirector, ragdoll f\xEDsico e suporte a lobby cooperativo.",
      accentColor: "#FF4655",
      accentSecondary: "#FF8A65",
      bannerUrl: ARTWORK.shooterBanner,
      iconUrl: ARTWORK.shooterIcon,
      tags: ["FPS T\xE1tico", "CQB Co-op", "Godot 4.8", "3D"],
      featured: true,
      platforms: {
        windows: {
          latestVersion: "1.0.0",
          executableRelativePath: "AntiMafia.exe",
          downloadUrl: "https://github.com/rafzz-sx/rafz-studio/releases/download/v1.0.0/anti-mafia-1.0.0-win.zip",
          fileSizeBytes: 192838854,
          sha256: "237854d935163beba2ce2b4b662239d92f2c5166ac04c9bcf7d9357a127de14a",
          preservePaths: ["user/saves", "user/settings.cfg"],
          minOsVersion: "Windows 10 64-bit",
          releases: [
            {
              version: "1.0.0",
              releaseDate: "2026-12-31",
              title: "Lan\xE7amento oficial v1.0.0",
              highlights: [
                "3 cen\xE1rios t\xE1ticos jog\xE1veis: Blacksite 04, Penthouse Ops e Sublevel B2.",
                "Arsenal completo com 8 armas t\xE1ticas, granadas, recarga f\xEDsica e penetra\xE7\xE3o de cobertura.",
                "IA t\xE1tica com \xE1rvore de comportamento, SquadDirector, ragdoll realista e menu de configura\xE7\xF5es em 5 abas."
              ]
            }
          ]
        }
      }
    },
    {
      id: "f1-monza-simulator",
      name: "F1 Monza Simulator",
      category: "game",
      genre: "Simulador F1 1:1 \u2022 Godot 4.8",
      tagline: "Autodromo Nazionale Monza em escala real 1:1 com f\xEDsica Jolt 3D e 3 carros oficiais.",
      description: "Simulador modular de F\xF3rmula 1 desenvolvido em Godot 4.8 (Vulkan Forward+ e Jolt Physics 3D) + Blender 5.3 com o circuito completo de Monza em escala 1:1. Pilote Ferrari SF90, Red Bull RB22 e McLaren MCL35M com c\xE2mera cockpit/halo, olhar para tr\xE1s, 2 zonas oficiais de DRS, pit stop com limitador a 80 km/h, sistema de danos realista e modo Competir multiplayer.",
      accentColor: "#FFB020",
      accentSecondary: "#F59E0B",
      bannerUrl: ARTWORK.racingBanner,
      iconUrl: ARTWORK.racingIcon,
      tags: ["F\xF3rmula 1", "Monza 1:1", "Simula\xE7\xE3o", "Multiplayer"],
      platforms: {
        windows: {
          latestVersion: "1.0.0",
          executableRelativePath: "F1_Monza_Simulator.exe",
          downloadUrl: "https://github.com/rafzz-sx/rafz-studio/releases/download/v1.0.0/f1-monza-simulator-1.0.0-win.zip",
          fileSizeBytes: 311080301,
          sha256: "ed958e9aa0dfb9b15e94061368fd55a7c2dcf6b96b8e91dca304e52e0d10da04",
          preservePaths: ["profiles", "telemetry/setups.json"],
          minOsVersion: "Windows 10 64-bit",
          releases: [
            {
              version: "1.0.0",
              releaseDate: "2026-12-31",
              title: "Lan\xE7amento oficial v1.0.0 \u2014 Monza 1:1",
              highlights: [
                "Circuito Autodromo Nazionale Monza 1:1 com 2 zonas oficiais de DRS e sistema anti-corte.",
                "3 carros oficiais jog\xE1veis: Ferrari SF90, Red Bull RB22 e McLaren MCL35M com cockpit e halo.",
                "F\xEDsica de corrida para at\xE9 8 carros, pit stop, danos progressivos (50 vs 200 km/h) e controles remape\xE1veis."
              ]
            }
          ]
        }
      }
    },
    {
      id: "chess-assist",
      name: "Chess Assist",
      category: "app",
      genre: "Xadrez & An\xE1lise \u2022 Stockfish 19",
      tagline: "Treinamento extremo de xadrez 100% local com Stockfish 19, Revis\xE3o de Partidas e Coach IA.",
      description: "Plataforma multiplataforma para estudo e an\xE1lise de xadrez sem depender de assinatura. Conta com engine Stockfish 19 rodando localmente, importa\xE7\xE3o de partidas do Chess.com, revis\xE3o lance a lance com classifica\xE7\xE3o de erros e blunders, coach t\xE1tico com suporte opcional a Ollama local, puzzles, repert\xF3rio de aberturas, finais e partidas contra bots lend\xE1rios.",
      accentColor: "#38BDF8",
      accentSecondary: "#818CF8",
      bannerUrl: ARTWORK.chessBanner,
      iconUrl: ARTWORK.chessIcon,
      tags: ["Stockfish 19", "Chess.com", "Offline", "Multiplataforma"],
      platforms: {
        windows: {
          latestVersion: "1.0.0",
          executableRelativePath: "ChessAssist.exe",
          downloadUrl: "https://github.com/rafzz-sx/rafz-studio/releases/download/v1.0.0/chess-assist-1.0.0-win.zip",
          fileSizeBytes: 89055927,
          sha256: "aa900d01093beb2bef65bd52585f87f4493f4368e07d7b918e6545c635eb408a",
          preservePaths: ["data", "config.json"],
          minOsVersion: "Windows 10 64-bit",
          releases: [
            {
              version: "1.0.0",
              releaseDate: "2026-12-31",
              title: "Lan\xE7amento oficial v1.0.0",
              highlights: [
                "Engine Stockfish 19 local com barra de avalia\xE7\xE3o e classifica\xE7\xE3o completa de lances.",
                "Importa\xE7\xE3o direta de partidas do Chess.com e revis\xE3o detalhada com caderno de erros.",
                "Integra\xE7\xE3o local com Ollama (proxy integrado), puzzles, aberturas, finais e 5 temas de destaque."
              ]
            }
          ]
        },
        android: {
          latestVersion: "1.0.0",
          versionCode: 1,
          packageId: "com.chessassist.app",
          downloadUrl: "https://github.com/rafzz-sx/rafz-studio/releases/download/v1.0.0/chess-assist-1.0.0.apk",
          fileSizeBytes: 9282211,
          sha256: "555740b1b1baedbb69e268cc2de3241e8bee7c827054f14e4d0e6e5e68bdf7e8",
          minSdk: 24,
          releases: [
            {
              version: "1.0.0",
              versionCode: 1,
              releaseDate: "2026-12-31",
              title: "Lan\xE7amento oficial v1.0.0 para Android",
              highlights: [
                "Interface mobile completa em tela cheia com Stockfish 19 local e banco Dexie offline.",
                "Importa\xE7\xE3o de partidas do Chess.com, revis\xE3o de lances, puzzles, aberturas e finais.",
                "APK oficial assinado com nova identidade visual e personaliza\xE7\xE3o de tabuleiro e pe\xE7as."
              ]
            }
          ]
        }
      }
    }
  ]
};

// src/core/__tests__/semver.test.ts
describe("SemVer parsing & comparison (strict + edge cases)", () => {
  it("orders major, minor, patch, and prerelease properly", () => {
    assert.equal(compareSemVer("1.0.0", "1.0.0"), 0);
    assert.equal(compareSemVer("v1.2.0", "1.1.9"), 1);
    assert.equal(compareSemVer("1.1.0", "1.2.0"), -1);
    assert.equal(compareSemVer("2.0.0-beta.1", "2.0.0"), -1);
    assert.equal(compareSemVer("2.0.0-beta.2", "2.0.0-beta.1"), 1);
  });
  it("handles loose and malformed version strings without throwing", () => {
    assert.deepEqual(parseSemVer("1.2"), {
      major: 1,
      minor: 2,
      patch: 0,
      prerelease: [],
      valid: true
    });
    assert.equal(compareSemVer("1.2", "1.2.0"), 0);
    assert.equal(compareSemVer("v1.3", "1.2.9"), 1);
    assert.equal(parseSemVer("not-a-version").valid, false);
    assert.doesNotThrow(() => compareSemVer("invalid", "1.0.0"));
    assert.equal(compareSemVer("1.0.0", "invalid"), 1);
  });
  it("prevents infinite Android update loops when versionCode matches", () => {
    assert.equal(isVersionNewer("1.2.0", "1.2.0", 10200, 10200), false);
    assert.equal(isVersionNewer("1.2.1", "1.2.0", 10200, 10200), false);
    assert.equal(isVersionNewer("1.2.0", "1.2.0", 10201, 10200), true);
    assert.equal(isVersionNewer("1.2.0", "1.1.0", 10200, 10100), true);
  });
});
describe("Direct-to-Latest update resolver", () => {
  it("jumps 1.0.0 -> 1.3.0 skipping 1.1.0 & 1.2.0 with deduplicated ordered changelogs", () => {
    const multiJumpArtifact = {
      latestVersion: "1.3.0",
      executableRelativePath: "AntiMafia.exe",
      downloadUrl: "https://example.com/anti-mafia-1.3.0.zip",
      fileSizeBytes: 5e8,
      sha256: "abc123",
      preservePaths: ["user/saves"],
      releases: [
        { version: "1.1.0", releaseDate: "2026-11-01", title: "R1.1", highlights: ["A"] },
        { version: "1.3.0", releaseDate: "2026-12-20", title: "R1.3", highlights: ["C"] },
        { version: "v1.2.0", releaseDate: "2026-12-01", title: "R1.2", highlights: ["B"] },
        { version: "1.2.0", releaseDate: "2026-12-01", title: "R1.2 dup", highlights: ["B"] },
        { version: "1.0.0", releaseDate: "2026-10-01", title: "R1.0", highlights: ["Init"] }
      ]
    };
    const plan = resolveDirectUpdatePlan("v1.0.0", multiJumpArtifact);
    assert.equal(plan.status, "update_available");
    assert.equal(plan.targetVersion, "1.3.0");
    assert.equal(plan.downloadUrl, "https://example.com/anti-mafia-1.3.0.zip");
    assert.equal(plan.isDirectJump, true);
    assert.deepEqual(plan.skippedVersions, ["1.1.0", "v1.2.0"]);
    assert.deepEqual(
      plan.accumulatedReleases.map((r) => r.version),
      ["1.3.0", "v1.2.0", "1.1.0"]
    );
  });
  it("handles Android direct jump using versionCode", () => {
    const androidArtifact = {
      latestVersion: "1.2.0",
      versionCode: 3,
      packageId: "com.chessassist.app",
      downloadUrl: "https://example.com/chess-assist-1.2.0.apk",
      fileSizeBytes: 1e7,
      sha256: "def456",
      releases: [
        { version: "1.2.0", versionCode: 3, releaseDate: "2026-12-30", title: "R1.2", highlights: ["B"] },
        { version: "1.1.0", versionCode: 2, releaseDate: "2026-12-15", title: "R1.1", highlights: ["A"] },
        { version: "1.0.0", versionCode: 1, releaseDate: "2026-12-01", title: "R1.0", highlights: ["Init"] }
      ]
    };
    const plan = resolveDirectUpdatePlan("1.0.0", androidArtifact, 1);
    assert.equal(plan.status, "update_available");
    assert.equal(plan.isDirectJump, true);
    assert.deepEqual(plan.skippedVersions, ["1.1.0"]);
    assert.deepEqual(
      plan.accumulatedReleases.map((r) => r.version),
      ["1.2.0", "1.1.0"]
    );
  });
  it("returns up_to_date when installed version equals production 1.0.0", () => {
    const racing = MOCK_CATALOG.apps[1];
    assert.ok(racing.platforms.windows);
    const plan = resolveDirectUpdatePlan("1.0.0", racing.platforms.windows);
    assert.equal(plan.status, "up_to_date");
    assert.equal(plan.isDirectJump, false);
    assert.equal(plan.accumulatedReleases.length, 0);
  });
  it("returns not_installed when installedVersion is null", () => {
    const chess = MOCK_CATALOG.apps[2];
    assert.ok(chess.platforms.android);
    const plan = resolveDirectUpdatePlan(null, chess.platforms.android);
    assert.equal(plan.status, "not_installed");
    assert.equal(plan.targetVersion, "1.0.0");
    assert.equal(plan.accumulatedReleases.length, 1);
  });
});
describe("Platform filtering", () => {
  it("filters production apps strictly by platform and detects cross-platform availability", () => {
    const windowsApps = filterAppsForPlatform(MOCK_CATALOG.apps, "windows");
    const androidApps = filterAppsForPlatform(MOCK_CATALOG.apps, "android");
    assert.equal(windowsApps.length, 3);
    assert.equal(androidApps.length, 1);
    assert.equal(androidApps[0].id, "chess-assist");
    assert.equal(androidApps[0].platforms.android?.packageId, "com.chessassist.app");
    assert.equal(hasOtherPlatform(MOCK_CATALOG.apps[2], "windows"), "android");
    assert.equal(hasOtherPlatform(MOCK_CATALOG.apps[0], "windows"), null);
  });
});
