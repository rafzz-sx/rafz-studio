import { ArrowRight, Zap } from 'lucide-react';
import { formatVersion } from '../core/semver';
import type { DirectUpdatePlan } from '../core/types';

interface VersionJumpBadgeProps {
  plan: DirectUpdatePlan;
  accentColor: string;
}

export function VersionJumpBadge({ plan, accentColor }: VersionJumpBadgeProps) {
  if (plan.status !== 'update_available' || !plan.fromVersion) {
    return null;
  }

  return (
    <div
      className="inline-flex flex-wrap items-center gap-2 rounded-full border px-3 py-1 text-xs"
      style={{
        borderColor: `${accentColor}4D`,
        backgroundColor: `${accentColor}1A`,
      }}
    >
      <span className="font-mono-tech flex items-center gap-1.5 font-medium text-[#F3F5F9]">
        <span className="text-[#C7CFDF]">{formatVersion(plan.fromVersion)}</span>
        <ArrowRight className="h-3.5 w-3.5" style={{ color: accentColor }} aria-hidden="true" />
        <span style={{ color: accentColor }}>{formatVersion(plan.targetVersion)}</span>
      </span>

      {plan.isDirectJump && (
        <span
          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold text-[#08090C]"
          style={{ backgroundColor: accentColor }}
        >
          <Zap className="h-3 w-3" strokeWidth={2.4} aria-hidden="true" />
          Salto direto ({plan.skippedVersions.length} pulada
          {plan.skippedVersions.length > 1 ? 's' : ''})
        </span>
      )}
    </div>
  );
}
