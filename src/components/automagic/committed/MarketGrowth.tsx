import type { CommittedComponentProps } from './registry';
import { flattenData } from './flattenData';

export function MarketGrowthDesign({ data }: CommittedComponentProps) {
  const flat = flattenData(data);
  const research = flat.market_research ? String(flat.market_research) : null;
  const coreDrivers = (flat.core_drivers as string[]) || [];
  const futureTitle = flat.long_term_future_title ? String(flat.long_term_future_title) : null;
  const futureDesc = flat.long_term_future_description ? String(flat.long_term_future_description) : null;

  return (
    <div className="p-8 md:p-12 bg-background text-foreground space-y-16">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-12 lg:gap-24 items-start">
        <div className="space-y-6">
          <h2 className="text-xl font-semibold tracking-tight uppercase text-primary border-b border-border pb-4">
            Research Results
          </h2>
          {research && (
            <div className="prose prose-sm text-muted-foreground leading-relaxed">
              <p className="mb-8">{research}</p>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <h2 className="text-xl font-semibold tracking-tight uppercase text-primary border-b border-border pb-4">
            Core Driver
          </h2>
          <ul className="space-y-4">
            {coreDrivers.map((driver, i) => (
              <li key={i} className="flex items-start gap-3 text-foreground/90">
                <span className="mt-1.5 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-primary/60" />
                <span className="leading-relaxed">{driver}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {(futureTitle || futureDesc) && (
        <div className="pt-16 border-t border-border/60">
          <div className="max-w-4xl space-y-6">
            {futureTitle && (
              <h2 className="text-2xl font-bold tracking-tight text-foreground">{futureTitle}</h2>
            )}
            {futureDesc && (
              <div className="text-lg leading-relaxed text-muted-foreground">{futureDesc}</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
