import { AnimatePresence, motion, useDragControls } from 'framer-motion';
import {
  formatBytes,
  shortHash,
  type CatalogApp,
  type DirectUpdatePlan,
  type InstalledAppRecord,
} from '@rafz/shared';
import { ChangelogTimeline, SPRING_SHEET } from '@rafz/shared/ui';
import { ShieldAlert, Trash2, X } from 'lucide-react';
import { useEffect } from 'react';

interface AppDetailSheetProps {
  app: CatalogApp | null;
  plan: DirectUpdatePlan | null;
  installed?: InstalledAppRecord;
  canInstallApks: boolean;
  onClose: () => void;
  onOpenPermissions: () => void;
  onUninstall: (app: CatalogApp) => void;
}

export function AppDetailSheet({
  app,
  plan,
  installed,
  canInstallApks,
  onClose,
  onOpenPermissions,
  onUninstall,
}: AppDetailSheetProps) {
  const android = app?.platforms.android;
  const isOpen = Boolean(app && android);
  const dragControls = useDragControls();

  // Lock background scroll and allow Escape key dismiss while sheet is open
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {app && android && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center"
          role="dialog"
          aria-modal="true"
          aria-label={`Detalhes de ${app.name}`}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/75 backdrop-blur-sm"
          />

          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={SPRING_SHEET}
            drag="y"
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.45 }}
            onDragEnd={(_e, info) => {
              if (info.offset.y > 110 || info.velocity.y > 550) {
                onClose();
              }
            }}
            className="safe-bottom relative z-10 flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-t-[28px] border-t border-white/[0.14] bg-[#0F1118]"
          >
            {/* Dedicated drag zone (handle + header) so inner scroll never conflicts with drag */}
            <div
              onPointerDown={(e) => dragControls.start(e)}
              className="touch-none select-none"
            >
              <div className="flex justify-center pt-2.5">
                <div className="h-1 w-10 rounded-full bg-white/25" aria-hidden="true" />
              </div>

              <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-3.5">
                <div className="flex min-w-0 items-center gap-3">
                  <img
                    src={app.iconUrl}
                    alt=""
                    width={36}
                    height={36}
                    className="h-9 w-9 shrink-0 rounded-xl"
                  />
                  <div className="min-w-0">
                    <h2 className="font-display truncate text-base font-bold text-[#F3F5F9]">
                      {app.name}
                    </h2>
                    <p className="font-mono-tech truncate text-[11px] text-[#9BA3B4]">
                      {android.packageId}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={onClose}
                  aria-label="Fechar detalhes"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/[0.06] text-[#C7CFDF]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 py-4">
              {!canInstallApks && (
                <button
                  type="button"
                  onClick={onOpenPermissions}
                  className="flex w-full items-center gap-3 rounded-2xl border border-amber-400/35 bg-amber-500/15 p-3.5 text-left text-xs text-amber-100"
                >
                  <ShieldAlert className="h-5 w-5 shrink-0 text-amber-300" aria-hidden="true" />
                  <span>
                    Autorize <strong>Instalar apps desconhecidos</strong> nas configurações do
                    Android para aplicar atualizações com 1 toque.
                  </span>
                </button>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-white/[0.08] bg-[#141722] p-3.5">
                  <div className="text-[11px] text-[#9BA3B4]">Tamanho / Code</div>
                  <div className="font-mono-tech mt-1 text-xs font-semibold text-[#F3F5F9]">
                    {formatBytes(android.fileSizeBytes)} · #{android.versionCode}
                  </div>
                </div>
                <div className="rounded-2xl border border-white/[0.08] bg-[#141722] p-3.5">
                  <div className="text-[11px] text-[#9BA3B4]">SHA-256</div>
                  <div className="font-mono-tech mt-1 truncate text-xs font-semibold text-[#F3F5F9]">
                    {shortHash(android.sha256, 6)}
                  </div>
                </div>
              </div>

              {plan && (
                <ChangelogTimeline
                  plan={plan}
                  allReleases={android.releases}
                  accentColor={app.accentColor}
                />
              )}

              {installed && (
                <button
                  type="button"
                  onClick={() => onUninstall(app)}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-red-400/35 bg-red-500/15 text-xs font-semibold text-red-200"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  Desinstalar {app.name}
                </button>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
