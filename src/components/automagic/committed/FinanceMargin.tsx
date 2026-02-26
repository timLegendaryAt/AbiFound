import type { CommittedComponentProps } from './registry';
import { flattenData } from './flattenData';

export function FinanceMarginDesign({ data }: CommittedComponentProps) {
  const flat = flattenData(data);
  const breakdown = (flat.breakdown as Record<string, unknown>[]) || [];

  if (breakdown.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 px-4 border-2 border-dashed border-border rounded-xl">
        <div className="text-muted-foreground italic text-center">
          No breakdown documentation available.
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 bg-background space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {breakdown.map((item, i) => (
          <div
            key={i}
            className="flex flex-col p-5 rounded-xl border border-border bg-card shadow-sm transition-all hover:shadow-md hover:border-primary/30 group"
          >
            <div className="flex items-center gap-3 mb-4">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary font-bold text-sm">
                {i + 1}
              </div>
              <div className="h-px flex-1 bg-border/60" />
            </div>

            <div className="flex-1">
              {item.name ? (
                <h3 className="text-lg font-semibold text-foreground mb-2 group-hover:text-primary transition-colors">
                  {String(item.name)}
                </h3>
              ) : null}

              {item.description ? (
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {String(item.description)}
                </p>
              ) : !item.name ? (
                <div className="text-foreground leading-relaxed">
                  {typeof item === 'string' ? item : JSON.stringify(item)}
                </div>
              ) : null}
            </div>

            {item.status && (
              <div className="mt-4 pt-4 border-t border-border flex items-center justify-between">
                <span className="text-xs uppercase tracking-wider font-medium text-muted-foreground/70">Status</span>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary/10 text-primary">
                  {String(item.status)}
                </span>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
