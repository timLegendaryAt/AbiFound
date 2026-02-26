import type { CommittedComponentProps } from './registry';
import { flattenData } from './flattenData';

export function ProductRoadmapDesign({ data }: CommittedComponentProps) {
  const flat = flattenData(data);
  const feasibility = flat.feasibility ? String(flat.feasibility) : null;
  const timeline = flat.timeline ? String(flat.timeline) : null;

  return (
    <div className="bg-background p-4 rounded-xl border border-border shadow-sm">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start text-xs sm:text-sm">
        {feasibility && (
          <div className="space-y-1">
            <div className="text-muted-foreground uppercase tracking-widest text-[10px] font-semibold">
              Feasibility
            </div>
            <div className="text-foreground leading-relaxed">{feasibility}</div>
          </div>
        )}

        {timeline && (
          <div className="space-y-1">
            <div className="text-muted-foreground uppercase tracking-widest text-[10px] font-semibold">
              Timeline
            </div>
            <div className="text-foreground leading-relaxed">{timeline}</div>
          </div>
        )}
      </div>
    </div>
  );
}
