// Adaptive domain visualization header
// Shows radar chart for 3+ scored L2s, circular gauges for 1-2

import { DomainRadarChart } from './DomainRadarChart';
import { ScoreGauge } from './ScoreGauge';
import { formatFieldLabel } from './reportHelpers';
import type { L2DatapointWithDrivers } from './reportHelpers';
import type { SSOTCompanyDataField } from '@/hooks/useSSOTData';
interface DomainScoreHeaderProps {
  l2Datapoints: L2DatapointWithDrivers[];
  domainScore: number | null;
  domainScoreDescription: string | null;
  domainContextFacts: SSOTCompanyDataField[];
  overallScore: number | null;
  domainDisplayName?: string;
}
function formatFactValue(value: unknown): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return value.toString();
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) return value.join(', ');
  return JSON.stringify(value);
}
export function DomainScoreHeader({
  l2Datapoints,
  domainScore,
  domainScoreDescription,
  domainContextFacts,
  overallScore,
  domainDisplayName
}: DomainScoreHeaderProps) {
  const scoredL2s = l2Datapoints.filter(dp => dp.primaryScore !== null);
  const displayScore = domainScore ?? overallScore;
  const hasChart = scoredL2s.length > 0;
  return <div className="space-y-6">
      {/* Adaptive chart */}
      {hasChart && (scoredL2s.length >= 3 ? <DomainRadarChart l2Datapoints={l2Datapoints} overallScore={displayScore} /> : <div className="flex items-center justify-center gap-8 py-4">
            {/* Large domain score gauge */}
            {displayScore !== null && <div className="flex flex-col items-center gap-2">
                <ScoreGauge score={displayScore} size={220} />
                <span className="text-sm font-medium text-muted-foreground">{domainDisplayName ? `${domainDisplayName} Score` : 'Domain Score'}</span>
              </div>}
            {/* Smaller individual L2 gauges */}
            <div className="flex flex-col gap-4">
              {scoredL2s.map(l2 => <div key={l2.id} className="flex flex-col items-center gap-1">
                  <ScoreGauge score={l2.primaryScore!} size={120} />
                  <span className="text-xs font-medium text-muted-foreground text-center max-w-[140px] truncate">
                    {l2.display_name || l2.field_key}
                  </span>
                </div>)}
            </div>
          </div>)}

      {/* Domain score description */}
      {domainScoreDescription && <p className="text-sm text-muted-foreground leading-relaxed text-left w-full">
          {domainScoreDescription}
        </p>}

      {/* Domain L1C context facts */}
      {domainContextFacts.length > 0 && <div className="grid grid-cols-3 gap-y-6 gap-x-8 pb-[50px]">
          {domainContextFacts.map(fact => <div key={fact.id} className="flex flex-col gap-0.5">
              <span className="text-xs text-muted-foreground font-medium tracking-wide">
                {formatFieldLabel(fact.field_key, fact.display_name)}
              </span>
              <span className="text-base font-semibold text-foreground">
                {formatFactValue(fact.value)}
              </span>
            </div>)}
        </div>}
    </div>;
}