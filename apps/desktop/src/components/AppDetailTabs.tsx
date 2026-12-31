import { motion } from 'framer-motion';
import {
  formatBytes,
  formatVersion,
  shortHash,
  type CatalogApp,
  type DirectUpdatePlan,
  type InstalledAppRecord,
} from '@rafz/shared';
import {
  ChangelogTimeline,
  SPRING_SNAPPY,
  SpotlightCard,
} from '@rafz/shared/ui';
import {
  Check,
  Copy,
  FileArchive,
  HardDrive,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { useState } from 'react';

type DetailTab = 'overview' | 'changelog' | 'files';

interface AppDetailTabsProps {
  app: CatalogApp;
  plan: DirectUpdatePlan | null;
  installed?: InstalledAppRecord;
  onCopy: (text: string, label: string) => void;
}

export function AppDetailTabs({ app, plan, installed, onCopy }: AppDetailTabsProps) {
  const [activeTab, setActiveTab] = useState<DetailTab>(
    plan?.status === 'update_available' ? 'changelog' : 'overview',
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const winArtifact = app.platforms.windows;
  const androidArtifact = app.platforms.android;
  const activeArtifact = winArtifact ?? androidArtifact;

  const handleCopy = (value: string, key: string, label: string) => {
    onCopy(value, label);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1600);
  };

  const tabs: { id: DetailTab; label: string; badge?: string }[] = [
    { id: 'overview', label: 'Visão Geral' },
    {
      id: 'changelog',
      label: 'Novidades',
      badge:
        plan?.status === 'update_available' && plan.accumulatedReleases.length > 0
          ? `+${plan.accumulatedReleases.length}`
          : undefined,
    },
    { id: 'files', label: 'Arquivos & Integridade' },
  ];

  return (
    <section className="space-y-4">
      {/* Tab switcher with layoutId indicator */}
      <div
        role="tablist"
        aria-label="Detalhes do projeto"
        className="flex items-center gap-1 border-b border-white/[0.08]"
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`relative px-4 py-3 text-sm font-medium transition-colors ${
                isActive ? 'text-[#F3F5F9]' : 'text-[#9BA3B4] hover:text-[#F3F5F9]'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                {tab.label}
                {tab.badge && (
                  <span
                    className="font-mono-tech rounded-full px-1.5 py-0.5 text-[10px] font-semibold text-[#08090C]"
                    style={{ backgroundColor: app.accentColor }}
                  >
                    {tab.badge}
                  </span>
                )}
              </span>
              {isActive && (
                <motion.div
                  layoutId="detail-tab"
                  transition={SPRING_SNAPPY}
                  className="absolute inset-x-0 bottom-[-1px] h-[2px] rounded-full"
                  style={{ backgroundColor: app.accentColor }}
                />
              )}
            </button>
          );
        })}
      </div>

      {activeTab === 'overview' && (
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <SpotlightCard accentColor={app.accentColor} className="p-5">
              <div className="flex items-center gap-2 text-xs font-medium text-[#9BA3B4]">
                <HardDrive className="h-4 w-4" aria-hidden="true" />
                <span>Pacote & Versão</span>
              </div>
              <div className="font-mono-tech mt-3 text-xl font-semibold text-[#F3F5F9]">
                {activeArtifact ? formatVersion(activeArtifact.latestVersion) : '--'}
              </div>
              <div className="font-mono-tech mt-1 text-xs text-[#9BA3B4]">
                {activeArtifact ? formatBytes(activeArtifact.fileSizeBytes) : 'Indisponível'}
              </div>
            </SpotlightCard>

            <SpotlightCard accentColor={app.accentColor} className="p-5">
              <div className="flex items-center gap-2 text-xs font-medium text-[#9BA3B4]">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>Verificação SHA-256</span>
              </div>
              <div className="font-mono-tech mt-3 truncate text-sm font-medium text-[#F3F5F9]">
                {activeArtifact ? shortHash(activeArtifact.sha256, 7) : '--'}
              </div>
              <div className="mt-1 text-xs text-emerald-300/90">
                Validação obrigatória antes da troca atômica
              </div>
            </SpotlightCard>

            <SpotlightCard accentColor={app.accentColor} className="p-5">
              <div className="flex items-center gap-2 text-xs font-medium text-[#9BA3B4]">
                <FileArchive className="h-4 w-4" aria-hidden="true" />
                <span>{winArtifact ? 'Saves Preservados' : 'Pacote Android'}</span>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {winArtifact ? (
                  winArtifact.preservePaths.map((p) => (
                    <span
                      key={p}
                      className="font-mono-tech rounded-md border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[11px] text-[#C7CFDF]"
                    >
                      {p}
                    </span>
                  ))
                ) : (
                  <span className="font-mono-tech text-xs text-sky-200">
                    {androidArtifact?.packageId}
                  </span>
                )}
              </div>
            </SpotlightCard>
          </div>

          <SpotlightCard accentColor={app.accentColor} className="p-6">
            <h2 className="font-display text-lg font-semibold text-[#F3F5F9]">
              Sobre {app.name}
            </h2>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#B6BFCE]">
              {app.description}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {app.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full border border-white/[0.08] bg-white/[0.04] px-3 py-1 text-xs font-medium text-[#C7CFDF]"
                >
                  {tag}
                </span>
              ))}
            </div>
          </SpotlightCard>

          {androidArtifact && (
            <SpotlightCard accentColor="#38BDF8" className="flex flex-wrap items-center justify-between gap-4 p-5">
              <div className="flex items-center gap-3.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-400/30 bg-sky-500/15 text-sky-300">
                  <Smartphone className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#F3F5F9]">
                    Versão Android disponível no Rafz Studio Mobile
                  </h3>
                  <p className="font-mono-tech mt-0.5 text-xs text-[#9BA3B4]">
                    {androidArtifact.packageId} · {formatVersion(androidArtifact.latestVersion)} (code{' '}
                    {androidArtifact.versionCode}) · {formatBytes(androidArtifact.fileSizeBytes)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  handleCopy(androidArtifact.packageId, 'pkg', 'Package ID copiado!')
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.05] px-3 py-2 text-xs font-medium text-[#F3F5F9] transition-colors hover:bg-white/[0.1]"
              >
                {copiedKey === 'pkg' ? (
                  <Check className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Copiar Package ID
              </button>
            </SpotlightCard>
          )}
        </div>
      )}

      {activeTab === 'changelog' && activeArtifact && (
        <ChangelogTimeline
          plan={
            plan ?? {
              status: 'not_installed',
              fromVersion: null,
              targetVersion: activeArtifact.latestVersion,
              skippedVersions: [],
              isDirectJump: false,
              accumulatedReleases: activeArtifact.releases,
              downloadUrl: activeArtifact.downloadUrl,
              fileSizeBytes: activeArtifact.fileSizeBytes,
              sha256: activeArtifact.sha256,
            }
          }
          allReleases={activeArtifact.releases}
          accentColor={app.accentColor}
        />
      )}

      {activeTab === 'files' && activeArtifact && (
        <SpotlightCard accentColor={app.accentColor} className="space-y-4 p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <span className="text-xs font-medium text-[#9BA3B4]">Executável / Identificador</span>
              <div className="font-mono-tech mt-1 text-sm text-[#F3F5F9]">
                {winArtifact ? winArtifact.executableRelativePath : androidArtifact?.packageId}
              </div>
            </div>
            <div>
              <span className="text-xs font-medium text-[#9BA3B4]">Status</span>
              <div className="font-mono-tech mt-1 text-sm text-[#F3F5F9]">
                {installed
                  ? `Instalado (${formatVersion(installed.version)})`
                  : 'Não instalado neste dispositivo'}
              </div>
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-xs font-medium text-[#9BA3B4]">Hash SHA-256 oficial</span>
              <button
                type="button"
                onClick={() => handleCopy(activeArtifact.sha256, 'sha', 'SHA-256 copiado!')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#C7CFDF] hover:text-white"
              >
                {copiedKey === 'sha' ? (
                  <Check className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Copiar hash
              </button>
            </div>
            <div className="font-mono-tech break-all rounded-xl border border-white/[0.08] bg-[#08090C] p-3 text-xs text-[#C7CFDF]">
              {activeArtifact.sha256}
            </div>
          </div>

          <div>
            <span className="text-xs font-medium text-[#9BA3B4]">URL do GitHub Release</span>
            <div className="font-mono-tech mt-1.5 break-all rounded-xl border border-white/[0.08] bg-[#08090C] p-3 text-xs text-[#9BA3B4]">
              {activeArtifact.downloadUrl}
            </div>
          </div>

          {winArtifact && (
            <div className="flex items-start gap-2.5 rounded-xl border border-emerald-400/20 bg-emerald-500/10 p-3.5 text-xs text-emerald-100">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
              <div>
                <strong>Proteção contra perda de progresso:</strong> durante o swap atômico, os
                caminhos <span className="font-mono-tech">{winArtifact.preservePaths.join(', ')}</span>{' '}
                são migrados automaticamente para a nova versão antes de limpar o backup.
              </div>
            </div>
          )}
        </SpotlightCard>
      )}
    </section>
  );
}
