import { useMemo } from 'react';
import { SSOTCompanyDataField } from '@/hooks/useSSOTData';

interface HighLowItem {
  name: string;
  description: string;
}

interface HighsLowsSectionProps {
  companyData: SSOTCompanyDataField[];
}

function parseItems(value: unknown): HighLowItem[] {
  if (!value) return [];
  const arr = Array.isArray(value) ? value : [];
  return arr.filter(
    (item): item is HighLowItem =>
      typeof item === 'object' && item !== null && typeof item.name === 'string'
  );
}

export function HighsLowsSection({ companyData }: HighsLowsSectionProps) {
  const { highs, lows } = useMemo(() => {
    const highsField = companyData.find(f => f.field_key === 'overview_highlights_highs');
    const lowsField = companyData.find(f => f.field_key === 'overview_highlights_lows');
    return {
      highs: parseItems(highsField?.value),
      lows: parseItems(lowsField?.value),
    };
  }, [companyData]);

  if (highs.length === 0 && lows.length === 0) return null;

  return (
    <div className="py-24">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-16">
        {/* The highs */}
        <div className="space-y-10">
          <h2 className="text-4xl font-bold text-foreground tracking-tight">The highs</h2>
          {highs.map((item, i) => (
            <div key={i} className="space-y-1">
              <div className="flex items-baseline gap-3">
                <span className="text-2xl font-bold text-muted-foreground">{i + 1}</span>
                <h3 className="text-lg font-bold text-foreground">{item.name}</h3>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed pl-9">
                {item.description}
              </p>
            </div>
          ))}
        </div>

        {/* The lows — offset down */}
        <div className="space-y-10 pt-12 md:pt-24">
          <h2 className="text-4xl font-bold text-foreground tracking-tight">The lows</h2>
          {lows.map((item, i) => (
            <div key={i} className="space-y-1">
              <div className="flex items-baseline gap-3">
                <span className="text-2xl font-bold text-muted-foreground">{i + 1}</span>
                <h3 className="text-lg font-bold text-foreground">{item.name}</h3>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed pl-9">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
