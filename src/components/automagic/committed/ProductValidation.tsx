import type { CommittedComponentProps } from './registry';
import { flattenData } from './flattenData';

export function ProductValidationDesign({ data }: CommittedComponentProps) {
  const flat = flattenData(data);
  const bulletPoints = (flat.bullet_points as unknown[]) || [];

  return (
    <div className="w-full bg-background p-2">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {bulletPoints.map((item, i) => (
          <div key={i} className="flex flex-col p-6 rounded-xl border border-border bg-card shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-start gap-4">
              <div className="flex-shrink-0 flex items-center justify-center w-8 h-8 rounded-full bg-primary/10 text-primary text-sm font-semibold">
                {i + 1}
              </div>
              <div className="flex-1 text-foreground leading-relaxed">
                {typeof item === 'string' ? item : JSON.stringify(item)}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
