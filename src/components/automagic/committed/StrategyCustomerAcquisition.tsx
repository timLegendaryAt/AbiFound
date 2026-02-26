import type { CommittedComponentProps } from './registry';
import { flattenData } from './flattenData';

export function StrategyCustomerAcquisitionDesign({ data }: CommittedComponentProps) {
  const flat = flattenData(data);
  const highs = (flat.highs as string[]) || [];
  const lows = (flat.lows as string[]) || [];

  return (
    <div className="w-full bg-background p-4">
      <div className="grid grid-cols-2 gap-6 lg:gap-12 items-stretch">
        {/* HIGH SIDE */}
        <div className="flex flex-col space-y-4">
          <div className="flex items-center space-x-2 border-b border-primary/30 pb-2">
            <div className="w-2 h-2 rounded-full bg-primary" />
            <span className="text-[10px] uppercase tracking-[0.2em] font-bold text-primary">Highs</span>
          </div>
          <div className="grid gap-3">
            {highs.map((item, i) => (
              <div key={i} className="group relative flex items-start gap-3 p-3 rounded-lg bg-primary/5 border border-primary/10 transition-all hover:bg-primary/10">
                <div className="flex-none text-[10px] font-mono text-primary/60 mt-1">
                  {String(i + 1).padStart(2, '0')}
                </div>
                <div className="text-xs leading-relaxed text-foreground/90 font-medium">
                  {typeof item === 'string' ? item : JSON.stringify(item)}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* LOW SIDE */}
        <div className="flex flex-col space-y-4">
          <div className="flex items-center space-x-2 border-b border-border pb-2">
            <div className="w-2 h-2 rounded-full bg-muted-foreground/40" />
            <span className="text-[10px] uppercase tracking-[0.2em] font-bold text-muted-foreground">Lows</span>
          </div>
          <div className="grid gap-3">
            {lows.map((item, i) => (
              <div key={i} className="group relative flex items-start gap-3 p-3 rounded-lg bg-muted/30 border border-border transition-all hover:bg-muted/50">
                <div className="flex-none text-[10px] font-mono text-muted-foreground/60 mt-1">
                  {String(i + 1).padStart(2, '0')}
                </div>
                <div className="text-xs leading-relaxed text-muted-foreground font-medium">
                  {typeof item === 'string' ? item : JSON.stringify(item)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
