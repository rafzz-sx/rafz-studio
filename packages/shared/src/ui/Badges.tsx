import { Monitor, Smartphone, Wifi, WifiOff } from 'lucide-react';
import { ARTWORK } from '../core/artwork';
import type { PlatformType } from '../core/types';

export function RafzLogo({ size = 28 }: { size?: number }) {
  return (
    <img
      src={ARTWORK.rafzLogo}
      alt="Rafz Studio"
      width={size}
      height={size}
      className="shrink-0 rounded-lg"
      draggable={false}
    />
  );
}

export function PlatformBadge({
  platform,
  label,
}: {
  platform: PlatformType;
  label?: string;
}) {
  const Icon = platform === 'windows' ? Monitor : Smartphone;
  const text = label ?? (platform === 'windows' ? 'Windows' : 'Android');

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-[#C7CFDF]">
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{text}</span>
    </span>
  );
}

export function NetworkStatusBadge({ isOffline }: { isOffline: boolean }) {
  if (isOffline) {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/15 px-2.5 py-1 text-[11px] font-medium text-amber-200"
        role="status"
      >
        <WifiOff className="h-3 w-3" aria-hidden="true" />
        <span>Modo Offline</span>
      </span>
    );
  }

  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-200"
      role="status"
    >
      <Wifi className="h-3 w-3" aria-hidden="true" />
      <span>Online</span>
    </span>
  );
}
