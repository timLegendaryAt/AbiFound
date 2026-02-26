import type { CommittedComponentProps } from './registry';
import { flattenData } from './flattenData';

export function StrategyPartnershipsDesign({ data }: CommittedComponentProps) {
  const flat = flattenData(data);
  const breakdown = (flat.breakdown as Record<string, unknown>[]) || [];

  if (breakdown.length === 0) {
    return (
      <div className="w-full py-8">
        <hr className="border-border opacity-50" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {breakdown.map((item, i) => (
          <div key={i} className="p-6 rounded-xl border border-border bg-card shadow-sm transition-all hover:shadow-md hover:border-primary/30 group">
            <div className="flex items-start justify-between mb-4">
              <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-primary/10 text-primary text-sm font-bold">
                {i + 1}
              </span>
            </div>

            <div className="space-y-4">
              {item.name && (
                <h3 className="text-lg font-semibold text-foreground tracking-tight leading-none">
                  {String(item.name)}
                </h3>
              )}

              {item.type && (
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Type</span>
                  <span className="px-2 py-0.5 rounded bg-muted text-foreground text-xs font-medium">
                    {String(item.type)}
                  </span>
                </div>
              )}

              {item.description && (
                <p className="text-sm leading-relaxed text-muted-foreground italic">
                  {String(item.description)}
                </p>
              )}

              {item.details && (
                <div className="pt-4 mt-4 border-t border-border/50">
                  <p className="text-sm text-foreground leading-snug">
                    {String(item.details)}
                  </p>
                </div>
              )}

              {!item.name && (
                <p className="text-sm leading-relaxed text-foreground">
                  {typeof item === 'string' ? item : JSON.stringify(item)}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
