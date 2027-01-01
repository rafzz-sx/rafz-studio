import { AnimatePresence, motion } from 'framer-motion';
import { SPRING_SHEET } from '@rafz/shared/ui';
import { ArrowUpCircle, Loader2, RefreshCw, Save, Settings, X } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import type { LauncherSettings, SelfUpdateStatus } from '../../electron/ipc/types';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  settings: LauncherSettings;
  catalogSource: 'remote' | 'cache' | 'mock';
  selfUpdateStatus: SelfUpdateStatus;
  onSaveSettings: (partial: Partial<LauncherSettings>) => void;
  onCheckSelfUpdate: () => void;
  onInstallSelfUpdate: () => void;
}

export function SettingsModal({
  open,
  onClose,
  settings,
  catalogSource,
  selfUpdateStatus,
  onSaveSettings,
  onCheckSelfUpdate,
  onInstallSelfUpdate,
}: SettingsModalProps) {
  const [catalogUrl, setCatalogUrl] = useState(settings.catalogUrl);
  const [minimizeToTray, setMinimizeToTray] = useState(settings.minimizeToTray);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    setCatalogUrl(settings.catalogUrl);
    setMinimizeToTray(settings.minimizeToTray);
    setValidationError(null);
  }, [settings, open]);

  const isUpdatingLauncher =
    selfUpdateStatus.state === 'downloading' ||
    selfUpdateStatus.state === 'verifying' ||
    selfUpdateStatus.state === 'installing';

  const handleSave = () => {
    const trimmedUrl = catalogUrl.trim();
    try {
      const parsed = new URL(trimmedUrl);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        setValidationError('A URL do catálogo precisa começar com https:// ou http://.');
        return;
      }
    } catch {
      setValidationError('Informe uma URL válida para o catalog.json.');
      return;
    }

    onSaveSettings({
      catalogUrl: trimmedUrl,
      minimizeToTray,
    });
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="settings-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={SPRING_SHEET}
            className="relative z-10 w-full max-w-xl overflow-hidden rounded-3xl border border-white/[0.12] bg-[#101219] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-4">
              <div className="flex items-center gap-2.5">
                <Settings className="h-4 w-4 text-violet-300" aria-hidden="true" />
                <h2 id="settings-title" className="font-display text-base font-semibold text-[#F3F5F9]">
                  Configurações do Rafz Studio
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar configurações"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#9BA3B4] hover:bg-white/[0.08] hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-4 p-6">
              <label className="block text-xs text-[#9BA3B4]">
                URL do catálogo oficial (GitHub Raw)
                <input
                  value={catalogUrl}
                  onChange={(e) => {
                    setCatalogUrl(e.target.value);
                    setValidationError(null);
                  }}
                  className="font-mono-tech mt-1.5 w-full rounded-xl border border-white/[0.1] bg-[#08090C] px-3 py-2 text-xs text-[#F3F5F9]"
                />
                <span className="mt-1 block text-[11px] text-[#7A8294]">
                  Fonte atual:{' '}
                  <strong className="text-[#C7CFDF]">
                    {catalogSource === 'remote'
                      ? 'Online (GitHub)'
                      : catalogSource === 'cache'
                        ? 'Cache local'
                        : 'Catálogo embutido'}
                  </strong>
                </span>
              </label>

              {validationError && (
                <p className="rounded-xl border border-red-400/35 bg-red-500/15 px-3 py-2 text-xs text-red-200">
                  {validationError}
                </p>
              )}

              <div className="rounded-2xl border border-white/[0.08] bg-[#0B0D13] p-4">
                <ToggleRow
                  label="Minimizar para a bandeja do sistema ao fechar"
                  checked={minimizeToTray}
                  onChange={setMinimizeToTray}
                />
              </div>

              <div className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#0B0D13] p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#F3F5F9]">
                      <span>Atualização do Rafz Studio</span>
                      <span className="font-mono-tech rounded border border-white/[0.1] bg-white/[0.04] px-1.5 py-0.5 text-[10px] text-[#9BA3B4]">
                        v{selfUpdateStatus.currentVersion}
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] text-[#9BA3B4]">
                      {selfUpdateStatus.message ?? 'Atualize o launcher sem precisar baixar manualmente.'}
                    </div>
                    {selfUpdateStatus.releaseNotes && selfUpdateStatus.state === 'available' && (
                      <ul className="mt-1.5 space-y-0.5 text-[11px] text-violet-200/90">
                        {selfUpdateStatus.releaseNotes
                          .split('|')
                          .map((s) => s.trim())
                          .filter(Boolean)
                          .map((line, idx) => (
                            <li key={idx}>• {line}</li>
                          ))}
                      </ul>
                    )}
                  </div>

                  {selfUpdateStatus.state === 'available' ? (
                    <button
                      type="button"
                      onClick={onInstallSelfUpdate}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-violet-500 px-3.5 py-2 text-xs font-semibold text-white transition-[filter] hover:brightness-110"
                    >
                      <ArrowUpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      Atualizar para v{selfUpdateStatus.version}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isUpdatingLauncher || selfUpdateStatus.state === 'checking'}
                      onClick={onCheckSelfUpdate}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.12] bg-white/[0.06] px-3 py-2 text-xs font-medium text-[#F3F5F9] hover:bg-white/[0.12] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {isUpdatingLauncher || selfUpdateStatus.state === 'checking' ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {isUpdatingLauncher ? 'Atualizando...' : 'Verificar'}
                    </button>
                  )}
                </div>

                {isUpdatingLauncher && (
                  <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
                    <div
                      className="shimmer-bar relative h-full rounded-full bg-violet-500 transition-[width] duration-200"
                      style={{
                        width: `${Math.max(4, Math.min(100, selfUpdateStatus.progress ?? 0))}%`,
                      }}
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-white/[0.08] px-6 py-4">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl px-4 py-2 text-xs font-medium text-[#9BA3B4] hover:text-white"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#F3F5F9] px-4 py-2 text-xs font-semibold text-[#08090C] hover:brightness-95"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                Salvar alterações
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  const switchId = useId();
  return (
    <div className="flex items-center justify-between gap-4 text-xs text-[#C7CFDF]">
      <label htmlFor={switchId} className="cursor-pointer select-none">
        {label}
      </label>
      <button
        id={switchId}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
          checked ? 'bg-violet-500' : 'bg-white/[0.14]'
        }`}
      >
        <span
          className={`absolute top-1 h-4 w-4 rounded-full bg-white transition-transform ${
            checked ? 'left-6' : 'left-1'
          }`}
        />
      </button>
    </div>
  );
}
