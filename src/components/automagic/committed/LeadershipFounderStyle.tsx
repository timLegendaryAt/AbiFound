import type { CommittedComponentProps } from './registry';
import { flattenData } from './flattenData';

function ListItem({ item, variant }: { item: unknown; variant: 'high' | 'low' }) {
  const obj = typeof item === 'object' && item !== null ? (item as Record<string, unknown>) : null;
  const title = obj?.title ? String(obj.title) : null;
  const detail = obj?.detail ? String(obj.detail) : null;
  const text = typeof item === 'string' ? item : null;

  return (
    <li className="group">
      <div className="flex items-start gap-4">
        {variant === 'high' ? (
          <div className="mt-1 w-8 h-[1px] bg-foreground/30 group-hover:w-12 transition-all duration-300" />
        ) : (
          <div className="mt-1 w-2 h-2 rounded-full border border-foreground/30 group-hover:bg-foreground/10 transition-colors" />
        )}
        <div className="space-y-1">
          {title && <span className="block text-sm font-medium text-foreground">{title}</span>}
          <p className="text-sm text-muted-foreground leading-snug italic">
            {detail || text || (typeof item !== 'string' ? JSON.stringify(item) : '')}
          </p>
        </div>
      </div>
    </li>
  );
}

export function LeadershipFounderStyleDesign({ data }: CommittedComponentProps) {
  const flat = flattenData(data);
  const name = flat.name ? String(flat.name) : '';
  const description = flat.description ? String(flat.description) : '';
  const highs = (flat.highs as unknown[]) || [];
  const lows = (flat.lows as unknown[]) || [];

  return (
    <div className="px-6 py-12 max-w-4xl mx-auto space-y-12 font-sans antialiased">
      <header className="space-y-4 border-b border-border pb-8">
        <h1 className="text-6xl font-light tracking-tight text-foreground leading-none">{name}</h1>
        <p className="text-xl text-muted-foreground max-w-2xl leading-relaxed">{description}</p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-16">
        <section>
          <h2 className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-8 flex items-center gap-2">
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 19V5M5 12l7-7 7 7" /></svg>
            Highs
          </h2>
          <ul className="space-y-8">
            {highs.map((item, i) => <ListItem key={i} item={item} variant="high" />)}
          </ul>
        </section>

        <section>
          <h2 className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-8 flex items-center gap-2">
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 5v14M5 12l7 7 7-7" /></svg>
            Lows
          </h2>
          <ul className="space-y-8">
            {lows.map((item, i) => <ListItem key={i} item={item} variant="low" />)}
          </ul>
        </section>
      </div>

      <div className="pt-12 border-t border-border/50">
        <div className="h-1 w-full flex gap-1">
          <div className="h-full flex-1 bg-foreground/20" />
          <div className="h-full flex-1 bg-foreground/10" />
          <div className="h-full flex-1 bg-foreground/5" />
          <div className="h-full flex-1 bg-foreground/[0.02]" />
        </div>
      </div>
    </div>
  );
}
