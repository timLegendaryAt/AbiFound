// Compact L1C context facts display
// This file can be deleted when removing the Temp page


import type { SSOTCompanyDataField } from '@/hooks/useSSOTData';
import { formatFieldLabel } from './reportHelpers';

interface ContextFactsSectionProps {
  facts: SSOTCompanyDataField[];
}

function formatFactValue(value: unknown): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return value.toString();
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) return value.join(', ');
  return JSON.stringify(value);
}

export function ContextFactsSection({ facts }: ContextFactsSectionProps) {
  if (facts.length === 0) return null;

  return (
    <div className="grid grid-cols-3 gap-y-6 gap-x-8">
      {facts.map((fact) => (
        <div key={fact.id} className="flex flex-col gap-0.5">
          <span className="text-xs text-muted-foreground font-medium tracking-wide">
            {formatFieldLabel(fact.field_key, fact.display_name)}
          </span>
          <span className="text-base font-semibold text-foreground">
            {formatFactValue(fact.value)}
          </span>
        </div>
      ))}
    </div>
  );
}
