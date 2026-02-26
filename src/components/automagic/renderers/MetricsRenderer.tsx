// Metrics renderer for KPI cards
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import type { MetricsConfig } from '../types';

interface MetricsRendererProps {
  config: MetricsConfig;
}

function TrendIcon({ trend }: { trend?: 'up' | 'down' | 'neutral' }) {
  switch (trend) {
    case 'up':
      return <TrendingUp className="h-4 w-4 text-green-500" />;
    case 'down':
      return <TrendingDown className="h-4 w-4 text-red-500" />;
    case 'neutral':
      return <Minus className="h-4 w-4 text-muted-foreground" />;
    default:
      return null;
  }
}

export function MetricsRenderer({ config }: MetricsRendererProps) {
  const { items } = config;

  if (!items?.length) {
    return (
      <p className="text-sm text-muted-foreground italic">No metrics available</p>
    );
  }

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
      {items.map((item, idx) => (
        <Card key={idx} className="overflow-hidden">
          <CardContent className="p-4">
            <div className="flex items-start justify-between">
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  {item.label}
                </p>
                <p className="text-2xl font-bold text-foreground">
                  {item.value}
                </p>
                {item.change && (
                  <p className={`text-xs ${
                    item.trend === 'up' ? 'text-green-500' : 
                    item.trend === 'down' ? 'text-red-500' : 
                    'text-muted-foreground'
                  }`}>
                    {item.change}
                  </p>
                )}
              </div>
              <TrendIcon trend={item.trend} />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
