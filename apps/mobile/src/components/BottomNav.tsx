import { motion } from 'framer-motion';
import { SPRING_SNAPPY } from '@rafz/shared/ui';
import { DownloadCloud, LayoutGrid, SlidersHorizontal } from 'lucide-react';
import { triggerHaptic } from '../native/rafzInstaller';

export type MobileTab = 'library' | 'updates' | 'settings';

interface BottomNavProps {
  activeTab: MobileTab;
  updatesCount: number;
  onChange: (tab: MobileTab) => void;
}

const ITEMS: { id: MobileTab; label: string; icon: typeof LayoutGrid }[] = [
  { id: 'library', label: 'Biblioteca', icon: LayoutGrid },
  { id: 'updates', label: 'Atualizações', icon: DownloadCloud },
  { id: 'settings', label: 'Ajustes', icon: SlidersHorizontal },
];

export function BottomNav({ activeTab, updatesCount, onChange }: BottomNavProps) {
  return (
    <div className="safe-bottom pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3">
      <nav
        aria-label="Navegação principal"
        className="pointer-events-auto grid w-full max-w-sm grid-cols-3 rounded-full border border-white/[0.12] bg-[#11131A]/88 p-1.5 shadow-[0_12px_40px_rgba(0,0,0,0.65)] backdrop-blur-2xl"
      >
        {ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                void triggerHaptic('light');
                onChange(item.id);
              }}
              aria-current={active ? 'page' : undefined}
              className={`relative flex min-h-[50px] flex-col items-center justify-center gap-0.5 rounded-full px-1 text-[11px] font-semibold transition-colors ${
                active ? 'text-[#08090C]' : 'text-[#9BA3B4]'
              }`}
            >
              {active && (
                <motion.div
                  layoutId="mobile-nav-pill"
                  transition={SPRING_SNAPPY}
                  className="absolute inset-0 rounded-full bg-[#F3F5F9]"
                />
              )}
              <span className="relative z-10 inline-flex items-center justify-center">
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {item.id === 'updates' && updatesCount > 0 && (
                  <span
                    aria-label={`${updatesCount} atualização pendente`}
                    className={`font-mono-tech absolute -right-3 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] font-bold leading-none ${
                      active ? 'bg-[#08090C] text-[#F3F5F9]' : 'bg-violet-500 text-white'
                    }`}
                  >
                    {updatesCount}
                  </span>
                )}
              </span>
              <span className="relative z-10 whitespace-nowrap leading-tight">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
