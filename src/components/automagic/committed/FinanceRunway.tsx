import type { CommittedComponentProps } from './registry';
import { flattenData } from './flattenData';

export function FinanceRunwayDesign({ data }: CommittedComponentProps) {
  const flat = flattenData(data);
  const breakdown = (flat.breakdown as Record<string, unknown>[]) || [];

  return (
    <div className="w-full space-y-0">
      {breakdown.map((item, i) => (
        <div
          key={i}
          className="bg-card border-border border-b first:rounded-t-xl last:rounded-b-xl last:border-b-0 p-6 transition-colors hover:bg-muted/50"
        >
          <div className="flex items-start gap-4">
            <div className="flex-shrink-0 flex items-center justify-center w-8 h-8 rounded-full bg-primary/10 text-primary text-sm font-medium">
              {i + 1}
            </div>
            <div className="flex-grow min-w-0">
              {item.title ? (
                <h3 className="text-foreground font-semibold text-lg leading-tight mb-1">
                  {String(item.title)}
                </h3>
              ) : null}

              {item.description ? (
                <p className="text-muted-foreground leading-relaxed">
                  {String(item.description)}
                </p>
              ) : !item.title ? (
                <div className="text-foreground">
                  {typeof item === 'string' ? item : JSON.stringify(item)}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
