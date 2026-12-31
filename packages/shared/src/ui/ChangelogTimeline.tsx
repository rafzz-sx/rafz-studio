import { motion } from 'framer-motion';
import { CheckCircle2, Layers, Sparkles } from 'lucide-react';
import { formatDatePtBr } from '../core/format';
import { formatVersion } from '../core/semver';
import type { DirectUpdatePlan, ReleaseNote } from '../core/types';
import { STAGGER_CONTAINER, STAGGER_ITEM } from './motion';
import { VersionJumpBadge } from './VersionJumpBadge';

interface ChangelogTimelineProps {
  plan: DirectUpdatePlan;
  allReleases: ReleaseNote[];
  accentColor: string;
}

export function ChangelogTimeline({
  plan,
  allReleases,
  accentColor,
}: ChangelogTimelineProps) {
  const showAccumulated =
    plan.status === 'update_available' && plan.accumulatedReleases.length > 0;
  const accumulatedVersions = new Set(plan.accumulatedReleases.map((r) => r.version));

  return (
    <motion.div
      variants={STAGGER_CONTAINER}
      initial="hidden"
      animate="visible"
      className="space-y-5"
    >
      {showAccumulated && (
        <motion.section
          variants={STAGGER_ITEM}
          className="rounded-2xl border p-4 sm:p-5"
          style={{
            borderColor: `${accentColor}40`,
            background: `linear-gradient(135deg, ${accentColor}16 0%, rgba(17,19,26,0.92) 68%)`,
          }}
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#F3F5F9]">
              <Layers className="h-4 w-4" style={{ color: accentColor }} aria-hidden="true" />
              <span>Novidades acumuladas neste salto</span>
            </div>
            <VersionJumpBadge plan={plan} accentColor={accentColor} />
          </div>

          {plan.isDirectJump && (
            <p className="mb-4 text-xs leading-relaxed text-[#B6BFCE]">
              O Rafz Studio ignora downloads intermediários ({plan.skippedVersions.map(formatVersion).join(', ')}) e
              baixa diretamente o pacote final {formatVersion(plan.targetVersion)}, reunindo abaixo todas as melhorias
              acumuladas.
            </p>
          )}

          <div className="space-y-4">
            {plan.accumulatedReleases.map((release) => (
              <div
                key={release.version}
                className="rounded-xl border border-white/[0.08] bg-[#0B0D13]/75 p-3.5"
              >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="font-mono-tech rounded-md px-2 py-0.5 text-xs font-semibold text-[#08090C]"
                      style={{ backgroundColor: accentColor }}
                    >
                      {formatVersion(release.version)}
                    </span>
                    <h4 className="text-sm font-semibold text-[#F3F5F9]">{release.title}</h4>
                  </div>
                  <span className="font-mono-tech text-[11px] text-[#9BA3B4]">
                    {formatDatePtBr(release.releaseDate)}
                  </span>
                </div>
                <ul className="space-y-1.5">
                  {release.highlights.map((item, idx) => (
                    <li
                      key={`${release.version}-${idx}`}
                      className="flex items-start gap-2 text-xs leading-relaxed text-[#C7CFDF]"
                    >
                      <Sparkles
                        className="mt-0.5 h-3.5 w-3.5 shrink-0"
                        style={{ color: accentColor }}
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </motion.section>
      )}

      <motion.section variants={STAGGER_ITEM} className="space-y-3">
        <h3 className="text-xs font-medium text-[#9BA3B4]">
          Histórico completo de versões
        </h3>
        <div className="relative space-y-3 pl-4 before:absolute before:bottom-2 before:left-[5px] before:top-2 before:w-px before:bg-white/[0.08]">
          {allReleases.map((release) => {
            const isInJump = accumulatedVersions.has(release.version);
            return (
              <article
                key={`hist-${release.version}`}
                className="relative rounded-xl border border-white/[0.08] bg-[#11131A]/75 p-4"
              >
                <span
                  aria-hidden="true"
                  className="absolute -left-[15px] top-5 h-2.5 w-2.5 rounded-full border-2 border-[#08090C]"
                  style={{
                    backgroundColor: isInJump ? accentColor : '#4B5563',
                  }}
                />
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-tech text-xs font-semibold text-[#F3F5F9]">
                      {formatVersion(release.version)}
                    </span>
                    {release.versionCode && (
                      <span className="font-mono-tech rounded border border-white/[0.08] px-1.5 py-0.5 text-[10px] text-[#9BA3B4]">
                        build {release.versionCode}
                      </span>
                    )}
                    <span className="text-sm font-medium text-[#E5E9F0]">{release.title}</span>
                  </div>
                  <span className="font-mono-tech text-[11px] text-[#9BA3B4]">
                    {formatDatePtBr(release.releaseDate)}
                  </span>
                </div>
                <ul className="space-y-1.5">
                  {release.highlights.map((item, idx) => (
                    <li
                      key={`hist-${release.version}-${idx}`}
                      className="flex items-start gap-2 text-xs leading-relaxed text-[#9BA3B4]"
                    >
                      <CheckCircle2
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#7A8294]"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
      </motion.section>
    </motion.div>
  );
}
