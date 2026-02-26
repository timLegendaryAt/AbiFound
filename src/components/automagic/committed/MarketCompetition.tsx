import type { CommittedComponentProps } from './registry';
import { flattenData } from './flattenData';

function ThreatBadge({ level }: { level: string }) {
  const normalized = level?.toLowerCase() || '';
  let colorClasses = 'bg-muted text-muted-foreground';
  if (normalized === 'low') colorClasses = 'bg-green-500/10 text-green-600 dark:text-green-400';
  else if (normalized === 'medium') colorClasses = 'bg-yellow-500/10 text-yellow-600 dark:text-yellow-400';
  else if (normalized === 'high') colorClasses = 'bg-red-500/10 text-red-600 dark:text-red-400';

  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${colorClasses}`}>
      {level}
    </span>
  );
}

export function MarketCompetitionDesign({ data }: CommittedComponentProps) {
  const flat = flattenData(data);
  const matrix = (flat.matrix as Record<string, unknown>[])
    || (flat.market_competition_matrix as Record<string, unknown>[])
    || [];

  return (
    <div className="w-full bg-background p-6">
      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="bg-muted/50 border-b border-border">
            <tr>
              <th className="px-6 py-4 font-semibold text-foreground">Competitor</th>
              <th className="px-6 py-4 font-semibold text-foreground">Key Similarities</th>
              <th className="px-6 py-4 font-semibold text-foreground">Key Differences</th>
              <th className="px-6 py-4 text-right font-semibold text-foreground">Threat Level</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {matrix.map((row, i) => (
              <tr key={i} className="hover:bg-muted/30 transition-colors">
                <td className="px-6 py-4 font-medium text-foreground">
                  {row.market_competition_matrix_competitor ? String(row.market_competition_matrix_competitor) : String(row.competitor || '')}
                </td>
                <td className="px-6 py-4 text-muted-foreground leading-relaxed">
                  {row.market_competition_matrix_threat_level ? String(row.market_competition_matrix_threat_level) : String(row.threat_level || '')}
                </td>
                <td className="px-6 py-4 text-muted-foreground leading-relaxed">
                  {row.market_competition_matrix_key_differences ? String(row.market_competition_matrix_key_differences) : String(row.key_differences || '')}
                </td>
                <td className="px-6 py-4 text-right">
                  <ThreatBadge level={String(row.market_competition_matrix_key_similarities || row.key_similarities || '')} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
