import { NetworkStatusBadge, RafzLogo } from '@rafz/shared/ui';
import { ArrowUpCircle } from 'lucide-react';

interface MobileHeaderProps {
  isOffline: boolean;
  selfUpdateAvailable: boolean;
  selfTargetVersion?: string;
  onTapSelfUpdate: () => void;
}

export function MobileHeader({
  isOffline,
  selfUpdateAvailable,
  selfTargetVersion,
  onTapSelfUpdate,
}: MobileHeaderProps) {
  return (
    <header className="safe-top sticky top-0 z-30 border-b border-white/[0.06] bg-[#08090C]/80 px-4 pb-3 backdrop-blur-xl">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <RafzLogo size={28} />
          <div>
            <div className="font-display text-sm font-bold leading-none text-[#F3F5F9]">
              Rafz Studio
            </div>
            <div className="font-mono-tech mt-0.5 text-[10px] text-[#9BA3B4]">
              Android APK
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {selfUpdateAvailable && (
            <button
              type="button"
              onClick={onTapSelfUpdate}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-violet-400/40 bg-violet-500/20 px-3 text-[11px] font-semibold text-violet-100"
            >
              <ArrowUpCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>v{selfTargetVersion}</span>
            </button>
          )}
          <NetworkStatusBadge isOffline={isOffline} />
        </div>
      </div>
    </header>
  );
}
