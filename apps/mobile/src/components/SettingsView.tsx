import { RefreshCw, ShieldCheck } from 'lucide-react';
import { useState } from 'react';

interface SettingsViewProps {
  catalogUrl: string;
  selfVersion: { versionName: string; versionCode: number };
  canInstallApks: boolean;
  isRefreshing: boolean;
  onRefresh: () => void;
  onSaveUrl: (url: string) => void;
  onOpenPermissions: () => void;
}

export function SettingsView({
  catalogUrl,
  selfVersion,
  canInstallApks,
  isRefreshing,
  onRefresh,
  onSaveUrl,
  onOpenPermissions,
}: SettingsViewProps) {
  const [urlDraft, setUrlDraft] = useState(catalogUrl);

  return (
    <div className="space-y-4">
      <div className="px-1">
        <h1 className="font-display text-2xl font-bold text-[#F3F5F9]">Ajustes</h1>
        <p className="mt-1 text-xs text-[#9BA3B4]">
          Permissões do Android, sincronização e fonte oficial do catálogo.
        </p>
      </div>

      {/* Android permissions & status */}
      <section className="space-y-3 rounded-[24px] border border-white/[0.08] bg-[#11131A]/85 p-4">
        <button
          type="button"
          onClick={onOpenPermissions}
          className="flex min-h-[48px] w-full items-center justify-between rounded-xl border border-white/[0.08] bg-white/[0.04] px-3.5 text-xs font-medium text-[#E5E9F0]"
        >
          <span className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-300" aria-hidden="true" />
            Permissão de instalação APK
          </span>
          <span className={canInstallApks ? 'text-emerald-300' : 'text-amber-300'}>
            {canInstallApks ? 'Autorizada' : 'Configurar'}
          </span>
        </button>

        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing}
          className="flex min-h-[48px] w-full items-center justify-between rounded-xl border border-white/[0.08] bg-white/[0.04] px-3.5 text-xs font-medium text-[#E5E9F0] disabled:opacity-50"
        >
          <span className="flex items-center gap-2">
            <RefreshCw
              className={`h-4 w-4 text-violet-300 ${isRefreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            Sincronizar catálogo agora
          </span>
          <span className="font-mono-tech text-[11px] text-[#9BA3B4]">
            v{selfVersion.versionName}
          </span>
        </button>
      </section>

      {/* Catalog URL */}
      <section className="space-y-2.5 rounded-[24px] border border-white/[0.08] bg-[#11131A]/85 p-4">
        <label className="block text-xs font-medium text-[#C7CFDF]">
          URL oficial do catalog.json
          <input
            value={urlDraft}
            onChange={(e) => setUrlDraft(e.target.value)}
            className="font-mono-tech mt-1.5 min-h-[48px] w-full rounded-xl border border-white/[0.1] bg-[#08090C] px-3 text-xs text-[#F3F5F9]"
          />
        </label>
        <button
          type="button"
          onClick={() => onSaveUrl(urlDraft)}
          className="min-h-[48px] w-full rounded-xl bg-[#F3F5F9] text-xs font-semibold text-[#08090C]"
        >
          Salvar URL
        </button>
      </section>
    </div>
  );
}
