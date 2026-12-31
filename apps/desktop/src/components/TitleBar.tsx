import { NetworkStatusBadge, RafzLogo } from '@rafz/shared/ui';
import { Copy, Minus, Square, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { desktopClient } from '../bridge/desktopClient';

interface TitleBarProps {
  isOffline: boolean;
}

export function TitleBar({ isOffline }: TitleBarProps) {
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    void desktopClient.windowIsMaximized().then(setMaximized);
    return desktopClient.onMaximizedChange(setMaximized);
  }, []);

  return (
    <header className="drag-region relative z-40 flex h-11 w-full shrink-0 items-center justify-between overflow-hidden border-b border-white/[0.06] bg-[#08090C]/85 pl-4 pr-2 backdrop-blur-xl">
      <div className="flex min-w-0 items-center gap-3">
        <RafzLogo size={22} />
        <span className="font-display whitespace-nowrap text-sm font-semibold tracking-tight text-[#F3F5F9]">
          Rafz Studio
        </span>
        <span className="font-mono-tech rounded border border-white/[0.08] bg-white/[0.04] px-1.5 py-0.5 text-[10px] text-[#9BA3B4]">
          Windows
        </span>
        <div className="no-drag ml-1 flex items-center">
          <NetworkStatusBadge isOffline={isOffline} />
        </div>
      </div>

      <div className="no-drag flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={() => void desktopClient.windowMinimize()}
          aria-label="Minimizar janela"
          className="flex h-8 w-9 items-center justify-center rounded-md text-[#9BA3B4] transition-colors hover:bg-white/[0.08] hover:text-white"
        >
          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={async () => setMaximized(await desktopClient.windowToggleMaximize())}
          aria-label={maximized ? 'Restaurar janela' : 'Maximizar janela'}
          className="flex h-8 w-9 items-center justify-center rounded-md text-[#9BA3B4] transition-colors hover:bg-white/[0.08] hover:text-white"
        >
          {maximized ? (
            <Copy className="h-3 w-3" aria-hidden="true" />
          ) : (
            <Square className="h-3 w-3" aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          onClick={() => void desktopClient.windowClose()}
          aria-label="Fechar janela"
          className="flex h-8 w-9 items-center justify-center rounded-md text-[#9BA3B4] transition-colors hover:bg-red-500/85 hover:text-white"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
