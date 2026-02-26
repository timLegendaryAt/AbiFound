import type { CommittedComponentProps } from './registry';
import { flattenData } from './flattenData';

function ItemCard({ item, index, variant }: { item: unknown; index: number; variant: 'strength' | 'gap' }) {
  const obj = typeof item === 'object' && item !== null ? (item as Record<string, unknown>) : null;
  const title = obj?.title ? String(obj.title) : null;
  const description = obj?.description ? String(obj.description) : null;
  const text = typeof item === 'string' ? item : null;

  const isStrength = variant === 'strength';

  return (
    <div className={`group p-4 rounded-xl border border-border shadow-sm hover:border-primary/30 transition-all duration-200 ${isStrength ? 'bg-card' : 'bg-muted/50'}`}>
      <div className="flex items-start space-x-3">
        <span className={`flex-shrink-0 flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold ${isStrength ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}`}>
          {index + 1}
        </span>
        <div className="text-foreground leading-relaxed">
          {title ? (
            <>
              <div className="font-medium mb-1">{title}</div>
              {description && <div className="text-sm text-muted-foreground">{description}</div>}
            </>
          ) : (
            <span>{text || (typeof item !== 'string' ? JSON.stringify(item) : '')}</span>
          )}
        </div>
      </div>
    </div>
  );
}

export function PeopleExpertiseDesign({ data }: CommittedComponentProps) {
  const flat = flattenData(data);
  const strengths = (flat.strengths as unknown[]) || [];
  const gaps = (flat.gaps as unknown[]) || [];

  return (
    <div className="w-full max-w-6xl mx-auto p-6 space-y-8">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="space-y-4">
          <div className="flex items-center space-x-2 pb-2 border-b border-border">
            <svg xmlns="http://www.w3.org/2000/svg" className="w-6 h-6 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
            </svg>
            <h2 className="text-xl font-semibold tracking-tight text-foreground">Strengths</h2>
          </div>
          <div className="space-y-3">
            {strengths.map((item, i) => <ItemCard key={i} item={item} index={i} variant="strength" />)}
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex items-center space-x-2 pb-2 border-b border-border">
            <svg xmlns="http://www.w3.org/2000/svg" className="w-6 h-6 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <h2 className="text-xl font-semibold tracking-tight text-foreground">Gaps</h2>
          </div>
          <div className="space-y-3">
            {gaps.map((item, i) => <ItemCard key={i} item={item} index={i} variant="gap" />)}
          </div>
        </div>
      </div>
    </div>
  );
}
