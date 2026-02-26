import type { CommittedComponentProps } from './registry';
import { flattenData } from './flattenData';

function ScoreCard({ label, value, score, reasoning }: { label: string; value?: string; score?: string; reasoning?: string }) {
  const numericScore = score ? parseFloat(score) : 0;

  return (
    <div className="bg-card border border-border rounded-2xl p-6 shadow-sm flex flex-col h-full hover:border-primary/30 transition-colors">
      <div className="flex justify-between items-start mb-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">{label}</p>
          {value && <h2 className="text-xl font-bold text-foreground leading-tight">{value}</h2>}
        </div>
        {score && (
          <div className="flex items-center justify-center w-12 h-12 rounded-full bg-primary/10 border border-primary/20">
            <span className="text-lg font-bold text-primary">{score}</span>
          </div>
        )}
      </div>

      {reasoning && (
        <div className="flex-grow">
          <div className="text-sm text-foreground/90 leading-relaxed bg-muted/30 p-4 rounded-lg border border-border">
            {reasoning}
          </div>
        </div>
      )}

      <div className="mt-6 pt-4 border-t border-border">
        <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
          <div className="bg-primary h-full rounded-full" style={{ width: `${Math.min(numericScore * 10, 100)}%` }} />
        </div>
      </div>
    </div>
  );
}

export function LeadershipFounderFitDesign({ data }: CommittedComponentProps) {
  const flat = flattenData(data);

  return (
    <div className="p-6 bg-background space-y-8">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <ScoreCard
          label="Business Model"
          value={flat.business_model ? String(flat.business_model) : undefined}
          score={flat.business_model_score != null ? String(flat.business_model_score) : undefined}
          reasoning={flat.business_model_reasoning ? String(flat.business_model_reasoning) : undefined}
        />
        <ScoreCard
          label="Innovation Style"
          value={flat.innovation_style ? String(flat.innovation_style) : undefined}
          score={flat.innovation_style_score != null ? String(flat.innovation_style_score) : undefined}
          reasoning={flat.innovation_style_reasoning ? String(flat.innovation_style_reasoning) : undefined}
        />
        <ScoreCard
          label="Venture Phase"
          value={flat.venture_phase ? String(flat.venture_phase) : undefined}
          score={flat.venture_phase_score != null ? String(flat.venture_phase_score) : undefined}
          reasoning={flat.venture_phase_reasoning ? String(flat.venture_phase_reasoning) : undefined}
        />
      </div>
    </div>
  );
}
