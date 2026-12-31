import { motion } from 'framer-motion';
import {
  formatVersion,
  hasOtherPlatform,
  type AppRuntimeStatus,
  type CatalogApp,
} from '@rafz/shared';
import { SPRING_SNAPPY, TAP_FEEDBACK } from '@rafz/shared/ui';
import { RefreshCw, Settings, Smartphone } from 'lucide-react';

interface SidebarProps {
  apps: CatalogApp[];
  selectedAppId: string;
  onSelectApp: (id: string) => void;
  getStatus: (app: CatalogApp) => AppRuntimeStatus;
  showAllPlatforms: boolean;
  onToggleShowAll: (showAll: boolean) => void;
  isRefreshing: boolean;
  onRefresh: () => void;
  onOpenSettings: () => void;
}

const STATUS_DOT: Record<AppRuntimeStatus, string> = {
  not_installed: 'bg-[#525866]',
  installed: 'bg-emerald-400',
  update_available: 'bg-amber-400',
  downloading: 'bg-sky-400',
  paused: 'bg-amber-300',
  verifying: 'bg-violet-400',
  extracting: 'bg-violet-400',
  installing: 'bg-sky-400',
  running: 'bg-emerald-300',
  error: 'bg-red-400',
};

export function Sidebar({
  apps,
  selectedAppId,
  onSelectApp,
  getStatus,
  showAllPlatforms,
  onToggleShowAll,
  isRefreshing,
  onRefresh,
  onOpenSettings,
}: SidebarProps) {
  return (
    <aside className="relative z-20 flex w-[264px] shrink-0 flex-col border-r border-white/[0.06] bg-[#0B0D13]/75 backdrop-blur-xl">
      {/* Platform filter segmented control */}
      <div className="p-3.5 pb-2">
        <div className="relative grid grid-cols-2 rounded-xl border border-white/[0.08] bg-[#11131A]/90 p-1">
          {[
            { label: 'Windows', value: false },
            { label: 'Todos', value: true },
          ].map((tab) => {
            const active = showAllPlatforms === tab.value;
            return (
              <button
                key={tab.label}
                type="button"
                onClick={() => onToggleShowAll(tab.value)}
                className={`relative z-10 rounded-lg py-1.5 text-xs font-medium transition-colors ${
                  active ? 'text-[#08090C]' : 'text-[#9BA3B4] hover:text-[#F3F5F9]'
                }`}
              >
                {active && (
                  <motion.div
                    layoutId="sidebar-tab"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 -z-10 rounded-lg bg-[#F3F5F9]"
                  />
                )}
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Library list */}
      <div className="flex items-center justify-between px-4 py-2">
        <span className="text-xs font-medium text-[#9BA3B4]">Biblioteca ({apps.length})</span>
        <button
          type="button"
          onClick={onRefresh}
          aria-label="Atualizar catálogo"
          className="rounded-lg p-1.5 text-[#9BA3B4] transition-colors hover:bg-white/[0.07] hover:text-white"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
        </button>
      </div>

      <nav className="flex-1 space-y-1.5 overflow-y-auto px-3 pb-4" aria-label="Projetos do catálogo">
        {apps.map((appEntry) => {
          const active = appEntry.id === selectedAppId;
          const status = getStatus(appEntry);
          const alsoAndroid = hasOtherPlatform(appEntry, 'windows') === 'android';
          const version =
            appEntry.platforms.windows?.latestVersion ??
            appEntry.platforms.android?.latestVersion ??
            '1.0.0';

          return (
            <motion.button
              key={appEntry.id}
              type="button"
              whileTap={TAP_FEEDBACK}
              onClick={() => onSelectApp(appEntry.id)}
              className="group relative flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors"
            >
              {active && (
                <motion.div
                  layoutId="sidebar-active-app"
                  transition={SPRING_SNAPPY}
                  className="absolute inset-0 rounded-xl border bg-white/[0.06]"
                  style={{
                    borderColor: `${appEntry.accentColor}55`,
                    boxShadow: `inset 0 0 24px -12px ${appEntry.accentColor}80`,
                  }}
                />
              )}

              <div className="relative z-10 shrink-0">
                <img
                  src={appEntry.iconUrl}
                  alt=""
                  width={40}
                  height={40}
                  className="h-10 w-10 rounded-xl border border-white/[0.08] object-cover"
                />
                <span
                  aria-hidden="true"
                  className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#0B0D13] ${STATUS_DOT[status]} ${
                    status === 'update_available' ? 'animate-pulse' : ''
                  }`}
                />
              </div>

              <div className="relative z-10 min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`truncate text-sm font-semibold ${
                      active ? 'text-[#F3F5F9]' : 'text-[#C7CFDF] group-hover:text-white'
                    }`}
                  >
                    {appEntry.name}
                  </span>
                </div>
                <div className="mt-0.5 flex items-center gap-2 text-[11px] text-[#9BA3B4]">
                  <span className="font-mono-tech">{formatVersion(version)}</span>
                  {alsoAndroid && (
                    <span
                      title="Também disponível no Android"
                      className="inline-flex items-center gap-0.5 text-sky-300/90"
                    >
                      <Smartphone className="h-3 w-3" aria-hidden="true" />
                      APK
                    </span>
                  )}
                </div>
              </div>
            </motion.button>
          );
        })}
      </nav>

      {/* Bottom settings */}
      <div className="border-t border-white/[0.06] p-3">
        <button
          type="button"
          onClick={onOpenSettings}
          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-medium text-[#9BA3B4] transition-colors hover:bg-white/[0.06] hover:text-[#F3F5F9]"
        >
          <Settings className="h-4 w-4" aria-hidden="true" />
          <span>Configurações</span>
        </button>
      </div>
    </aside>
  );
}
