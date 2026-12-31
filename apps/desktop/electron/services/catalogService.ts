import {
  ARTWORK,
  MOCK_CATALOG,
  type CatalogDocument,
  type CatalogFetchResult,
} from '@rafz/shared';
import type { StorageService } from './storageService';

function isValidCatalogDocument(data: unknown): data is CatalogDocument {
  if (!data || typeof data !== 'object') return false;
  const candidate = data as Partial<CatalogDocument>;
  if (!Array.isArray(candidate.apps) || candidate.apps.length === 0) return false;
  return candidate.apps.every(
    (entry) =>
      entry &&
      typeof entry === 'object' &&
      typeof entry.id === 'string' &&
      entry.id.trim().length > 0 &&
      typeof entry.name === 'string' &&
      entry.platforms &&
      typeof entry.platforms === 'object',
  );
}

function hydrateArtwork(catalog: CatalogDocument): CatalogDocument {
  const artworkById: Record<string, { banner: string; icon: string }> = {
    'anti-mafia': { banner: ARTWORK.shooterBanner, icon: ARTWORK.shooterIcon },
    'f1-monza-simulator': { banner: ARTWORK.racingBanner, icon: ARTWORK.racingIcon },
    'chess-assist': { banner: ARTWORK.chessBanner, icon: ARTWORK.chessIcon },
    'brasil-vpn-guardian': { banner: ARTWORK.vpnBanner, icon: ARTWORK.vpnIcon },
  };

  return {
    ...catalog,
    apps: catalog.apps.map((entry) => {
      const fallback = artworkById[entry.id];
      return {
        ...entry,
        bannerUrl: entry.bannerUrl || fallback?.banner || ARTWORK.shooterBanner,
        iconUrl: entry.iconUrl || fallback?.icon || ARTWORK.rafzLogo,
      };
    }),
  };
}

export class CatalogService {
  constructor(private readonly storage: StorageService) {}

  async fetchCatalog(): Promise<CatalogFetchResult> {
    const { catalogUrl } = this.storage.getSettings();
    const fetchedAt = new Date().toISOString();

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    try {
      const parsedUrl = new URL(catalogUrl);
      if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
        throw new Error('URL do catálogo deve usar http:// ou https://');
      }
      // Cache-busting query param so GitHub Raw CDN returns fresh catalog immediately
      parsedUrl.searchParams.set('t', String(Date.now()));

      const response = await fetch(parsedUrl.toString(), {
        signal: controller.signal,
        headers: { 'Cache-Control': 'no-cache', Pragma: 'no-cache' },
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data: unknown = await response.json();
      if (!isValidCatalogDocument(data)) {
        throw new Error('Formato inválido ou vazio em catalog.json');
      }

      const hydrated = hydrateArtwork(data);
      this.storage.writeCatalogCache(hydrated);
      return {
        catalog: hydrated,
        isOffline: false,
        source: 'remote',
        fetchedAt,
      };
    } catch (error) {
      const cached = this.storage.readCatalogCache();
      if (isValidCatalogDocument(cached)) {
        return {
          catalog: hydrateArtwork(cached),
          isOffline: true,
          source: 'cache',
          fetchedAt,
          errorMessage: error instanceof Error ? error.message : 'Sem conexão',
        };
      }

      return {
        catalog: hydrateArtwork(MOCK_CATALOG),
        isOffline: true,
        source: 'mock',
        fetchedAt,
        errorMessage: error instanceof Error ? error.message : 'Usando catálogo de demonstração',
      };
    } finally {
      clearTimeout(timeout);
    }
  }
}
