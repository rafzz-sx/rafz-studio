import { ARTWORK } from './artwork';
import type { CatalogDocument } from './types';

export const DEFAULT_CATALOG_URL =
  'https://raw.githubusercontent.com/rafzz-sx/rafz-studio/main/catalog/catalog.json';

export const MOCK_CATALOG: CatalogDocument = {
  schemaVersion: 1,
  updatedAt: '2026-12-31T19:25:00Z',
  publisher: 'Rafz Studio',
  selfUpdate: {
    mobile: {
      appId: 'rafz-studio-mobile',
      name: 'Rafz Studio Mobile',
      packageId: 'com.rafz.studio',
      latestVersion: '1.0.0',
      versionCode: 10000,
      minSdk: 24,
      downloadUrl:
        'https://github.com/rafzz-sx/rafz-studio/releases/download/v1.0.0/rafz-studio-mobile-1.0.0.apk',
      fileSizeBytes: 0,
      sha256: '',
      releases: [
        {
          version: '1.0.0',
          versionCode: 10000,
          releaseDate: '2026-12-31',
          title: 'Lançamento oficial do Rafz Studio Mobile',
          highlights: [
            'Catálogo unificado sincronizado em tempo real com GitHub Releases.',
            'Validação SHA-256 em streaming e instalação direta de APKs via FileProvider.',
            'Detecção automática de apps instalados pelo PackageManager do Android.',
          ],
        },
      ],
    },
    desktop: {
      latestVersion: '1.0.1',
      downloadUrl:
        'https://github.com/rafzz-sx/rafz-studio/releases/download/launcher-v1.0.1/Rafz-Studio-Setup-1.0.1-x64.exe',
      fileSizeBytes: 0,
      sha256: '',
      releaseNotes: 'Auto-update integrado com 1 clique e interface limpa.',
    },
  },
  apps: [
    {
      id: 'anti-mafia',
      name: 'ANTI MAFIA',
      category: 'game',
      genre: 'FPS Tático CQB Co-op • Godot 4.8',
      tagline: 'Operações táticas CQB com arsenal realista, IA em esquadrão e física Jolt.',
      description:
        'FPS tático desenvolvido em Godot 4.8 (Forward+) com 3 missões operacionais (Blacksite 04, Penthouse Ops e Sublevel B2), 8 armas táticas calibradas (AK-74M, M4A1 Tactical, MK18C, G36C, SCAR-L, P9, USP .45 e Desert Eagle .50), vidros quebráveis, superfícies penetráveis, IA coordenada pelo SquadDirector, ragdoll físico e suporte a lobby cooperativo.',
      accentColor: '#FF4655',
      accentSecondary: '#FF8A65',
      bannerUrl: ARTWORK.shooterBanner,
      iconUrl: ARTWORK.shooterIcon,
      tags: ['FPS Tático', 'CQB Co-op', 'Godot 4.8', '3D'],
      featured: true,
      platforms: {
        windows: {
          latestVersion: '1.0.0',
          executableRelativePath: 'AntiMafia.exe',
          downloadUrl:
            'https://github.com/rafzz-sx/rafz-studio/releases/download/v1.0.0/anti-mafia-1.0.0-win.zip',
          fileSizeBytes: 192838854,
          sha256: '237854d935163beba2ce2b4b662239d92f2c5166ac04c9bcf7d9357a127de14a',
          preservePaths: ['user/saves', 'user/settings.cfg'],
          minOsVersion: 'Windows 10 64-bit',
          releases: [
            {
              version: '1.0.0',
              releaseDate: '2026-12-31',
              title: 'Lançamento oficial v1.0.0',
              highlights: [
                '3 cenários táticos jogáveis: Blacksite 04, Penthouse Ops e Sublevel B2.',
                'Arsenal completo com 8 armas táticas, granadas, recarga física e penetração de cobertura.',
                'IA tática com árvore de comportamento, SquadDirector, ragdoll realista e menu de configurações em 5 abas.',
              ],
            },
          ],
        },
      },
    },
    {
      id: 'f1-monza-simulator',
      name: 'F1 Monza Simulator',
      category: 'game',
      genre: 'Simulador F1 1:1 • Godot 4.8',
      tagline: 'Autodromo Nazionale Monza em escala real 1:1 com física Jolt 3D e 3 carros oficiais.',
      description:
        'Simulador modular de Fórmula 1 desenvolvido em Godot 4.8 (Vulkan Forward+ e Jolt Physics 3D) + Blender 5.3 com o circuito completo de Monza em escala 1:1. Pilote Ferrari SF90, Red Bull RB22 e McLaren MCL35M com câmera cockpit/halo, olhar para trás, 2 zonas oficiais de DRS, pit stop com limitador a 80 km/h, sistema de danos realista e modo Competir multiplayer.',
      accentColor: '#FFB020',
      accentSecondary: '#F59E0B',
      bannerUrl: ARTWORK.racingBanner,
      iconUrl: ARTWORK.racingIcon,
      tags: ['Fórmula 1', 'Monza 1:1', 'Simulação', 'Multiplayer'],
      platforms: {
        windows: {
          latestVersion: '1.0.0',
          executableRelativePath: 'F1_Monza_Simulator.exe',
          downloadUrl:
            'https://github.com/rafzz-sx/rafz-studio/releases/download/v1.0.0/f1-monza-simulator-1.0.0-win.zip',
          fileSizeBytes: 311080301,
          sha256: 'ed958e9aa0dfb9b15e94061368fd55a7c2dcf6b96b8e91dca304e52e0d10da04',
          preservePaths: ['profiles', 'telemetry/setups.json'],
          minOsVersion: 'Windows 10 64-bit',
          releases: [
            {
              version: '1.0.0',
              releaseDate: '2026-12-31',
              title: 'Lançamento oficial v1.0.0 — Monza 1:1',
              highlights: [
                'Circuito Autodromo Nazionale Monza 1:1 com 2 zonas oficiais de DRS e sistema anti-corte.',
                '3 carros oficiais jogáveis: Ferrari SF90, Red Bull RB22 e McLaren MCL35M com cockpit e halo.',
                'Física de corrida para até 8 carros, pit stop, danos progressivos (50 vs 200 km/h) e controles remapeáveis.',
              ],
            },
          ],
        },
      },
    },
    {
      id: 'chess-assist',
      name: 'Chess Assist',
      category: 'app',
      genre: 'Xadrez & Análise • Stockfish 19',
      tagline: 'Treinamento extremo de xadrez 100% local com Stockfish 19, Revisão de Partidas e Coach IA.',
      description:
        'Plataforma multiplataforma para estudo e análise de xadrez sem depender de assinatura. Conta com engine Stockfish 19 rodando localmente, importação de partidas do Chess.com, revisão lance a lance com classificação de erros e blunders, coach tático com suporte opcional a Ollama local, puzzles, repertório de aberturas, finais e partidas contra bots lendários.',
      accentColor: '#38BDF8',
      accentSecondary: '#818CF8',
      bannerUrl: ARTWORK.chessBanner,
      iconUrl: ARTWORK.chessIcon,
      tags: ['Stockfish 19', 'Chess.com', 'Offline', 'Multiplataforma'],
      platforms: {
        windows: {
          latestVersion: '1.0.0',
          executableRelativePath: 'ChessAssist.exe',
          downloadUrl:
            'https://github.com/rafzz-sx/rafz-studio/releases/download/v1.0.0/chess-assist-1.0.0-win.zip',
          fileSizeBytes: 89055927,
          sha256: 'aa900d01093beb2bef65bd52585f87f4493f4368e07d7b918e6545c635eb408a',
          preservePaths: ['data', 'config.json'],
          minOsVersion: 'Windows 10 64-bit',
          releases: [
            {
              version: '1.0.0',
              releaseDate: '2026-12-31',
              title: 'Lançamento oficial v1.0.0',
              highlights: [
                'Engine Stockfish 19 local com barra de avaliação e classificação completa de lances.',
                'Importação direta de partidas do Chess.com e revisão detalhada com caderno de erros.',
                'Integração local com Ollama (proxy integrado), puzzles, aberturas, finais e 5 temas de destaque.',
              ],
            },
          ],
        },
        android: {
          latestVersion: '1.0.0',
          versionCode: 1,
          packageId: 'com.chessassist.app',
          downloadUrl:
            'https://github.com/rafzz-sx/rafz-studio/releases/download/v1.0.0/chess-assist-1.0.0.apk',
          fileSizeBytes: 9282211,
          sha256: '555740b1b1baedbb69e268cc2de3241e8bee7c827054f14e4d0e6e5e68bdf7e8',
          minSdk: 24,
          releases: [
            {
              version: '1.0.0',
              versionCode: 1,
              releaseDate: '2026-12-31',
              title: 'Lançamento oficial v1.0.0 para Android',
              highlights: [
                'Interface mobile completa em tela cheia com Stockfish 19 local e banco Dexie offline.',
                'Importação de partidas do Chess.com, revisão de lances, puzzles, aberturas e finais.',
                'APK oficial assinado com nova identidade visual e personalização de tabuleiro e peças.',
              ],
            },
          ],
        },
      },
    },
    {
      id: 'brasil-vpn-guardian',
      name: 'Brasil VPN Guardian',
      category: 'tool',
      genre: 'VPN & Privacidade • OpenVPN + Wintun',
      tagline:
        'Túnel OpenVPN criptografado com filtro SP/BR (sem RJ), Kill Switch real, telemetria ao vivo e Motion Design.',
      description:
        'Cliente VPN multiplataforma (Windows e Android) focado em privacidade, desempenho e visual tático de alta precisão com OpenVPN 3 nativo no Android.',
      accentColor: '#10B981',
      accentSecondary: '#06B6D4',
      bannerUrl: ARTWORK.vpnBanner,
      iconUrl: ARTWORK.vpnIcon,
      tags: ['VPN', 'OpenVPN', 'Privacidade', 'SP/BR', 'Multiplataforma'],
      featured: true,
      platforms: {
        windows: {
          latestVersion: '2.0.0',
          executableRelativePath: 'BrasilVPNGuardian.exe',
          downloadUrl:
            'https://github.com/rafzz-sx/rafz-studio/releases/download/brasil-vpn-guardian-v2.0.0/brasil-vpn-guardian-2.0.0-win.zip',
          fileSizeBytes: 60471521,
          sha256: '57085afdf96f0d920e43b42c4377c980ae20fb6d217c3cdadbef286b70cadab1',
          preservePaths: [],
          minOsVersion: 'Windows 10 64-bit',
          releases: [
            {
              version: '2.0.0',
              releaseDate: '2026-12-31',
              title: 'Brasil VPN Guardian v2.0 — Redesign Motion & Motor OpenVPN 2.7',
              highlights: [
                'Design Tactical Obsidian com OrbitalPowerCore animado em 60 FPS.',
                'Kill Switch real no Firewall do Windows e failover automático.',
              ],
            },
          ],
        },
        android: {
          latestVersion: '2.0.0',
          versionCode: 1,
          packageId: 'com.rafz.brasilvpnguardian',
          downloadUrl:
            'https://github.com/rafzz-sx/rafz-studio/releases/download/brasil-vpn-guardian-v2.0.0/brasil-vpn-guardian-2.0.0.apk',
          fileSizeBytes: 22514679,
          sha256: '4cd63f50bdf74f84effde27c47da6eee58eb2532572d31f080091a0ed843f12c',
          minSdk: 24,
          releases: [
            {
              version: '2.0.0',
              versionCode: 1,
              releaseDate: '2026-12-31',
              title: 'Brasil VPN Guardian v2.0 Mobile — App Nativo Android',
              highlights: [
                'App Android nativo com OpenVPN 3 embutido (Android VpnService, sem app externo).',
                'Diretório VPNGate com filtro Brasil SP (sem RJ), failover e proteção DNS.',
              ],
            },
          ],
        },
      },
    },
  ],
};
