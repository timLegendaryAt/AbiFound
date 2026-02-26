import type { CommittedComponentProps } from './registry';
import { flattenData } from './flattenData';

export function FinanceUseOfFundsDesign({ data }: CommittedComponentProps) {
  const flat = flattenData(data);
  const summary = flat.summary ? String(flat.summary) : null;
  const breakdown = (flat.breakdown as Record<string, unknown>[]) || [];

  return (
    <div className="space-y-6 text-xs sm:text-sm antialiased text-foreground">
      {summary && (
        <div className="px-1 max-w-2xl">
          <p className="leading-relaxed text-muted-foreground">{summary}</p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {breakdown.map((item, i) => (
          <div key={i} className="flex flex-col p-4 rounded-xl border border-border bg-card shadow-sm hover:shadow-md transition-shadow">
            <div className="flex justify-between items-start mb-3">
              <span className="font-semibold tracking-tight text-primary uppercase text-[10px] sm:text-xs">
                {item.category ? String(item.category) : `Item ${i + 1}`}
              </span>
              {item.allocation_percent != null && (
                <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary font-medium text-[10px] sm:text-xs">
                  {String(item.allocation_percent)}%
                </span>
              )}
            </div>

            {item.allocation_amount != null && (
              <div className="mb-3 text-lg font-bold tracking-tight">
                {String(item.allocation_amount)}
              </div>
            )}

            {item.notes ? (
              <div className="mt-auto pt-3 border-t border-border/50">
                <p className="text-muted-foreground leading-snug line-clamp-4">
                  {String(item.notes)}
                </p>
              </div>
            ) : (
              <div className="mt-auto pt-3 border-t border-border/50 italic text-muted-foreground/50">
                No additional notes.
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
