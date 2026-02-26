import type { CommittedComponentProps } from './registry';
import { flattenData } from './flattenData';

export function MarketProblemRelevanceDesign({ data }: CommittedComponentProps) {
  const flat = flattenData(data);
  const bullets = (flat.bullets as unknown[]) || [];
  const evidence = (flat.evidence as unknown[]) || [];

  return (
    <div className="space-y-8 p-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {bullets.map((item, i) => (
          <div key={i} className="group flex flex-col h-full bg-card rounded-xl border border-border shadow-sm transition-all hover:shadow-md">
            <div className="px-5 pt-4 pb-2">
              <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-primary/10 text-primary text-sm font-semibold">
                {i + 1}
              </span>
            </div>
            <div className="px-5 pb-5 flex-grow">
              <p className="text-foreground leading-relaxed">
                {typeof item === 'string' ? item : JSON.stringify(item)}
              </p>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-12 pt-8 border-t border-border">
        <h2 className="text-xl font-semibold text-foreground mb-6">Evidence</h2>
        {evidence.length > 0 ? (
          <div className="space-y-4">
            {evidence.map((item, i) => (
              <div key={i} className="p-4 rounded-lg bg-muted/50 border border-border/50 text-foreground">
                {typeof item === 'string' ? item : JSON.stringify(item)}
              </div>
            ))}
          </div>
        ) : (
          <div className="min-h-[20px]" />
        )}
      </div>
    </div>
  );
}
