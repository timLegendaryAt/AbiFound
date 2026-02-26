import { Card, CardContent } from '@/components/ui/card';
import { Play, Linkedin, FileText, Globe } from 'lucide-react';
import type { SSOTCompanyDataField } from '@/hooks/useSSOTData';
const OVERVIEW_FIELDS = [{
  key: 'product_roadmap_type',
  label: 'Product'
}, {
  key: 'vehicle',
  label: 'Vehicle'
}, {
  key: 'founder_name',
  label: 'Founder'
}, {
  key: 'stage',
  label: 'Stage'
}, {
  key: 'raise_amount',
  label: 'Raise amount'
}, {
  key: 'product_roadmap_development_stage',
  label: 'Product stage'
}, {
  key: 'amount_raised',
  label: 'Amount raised'
}, {
  key: 'company_website_link',
  label: 'Website',
  isLink: true
}];
const CURRENCY_FIELDS = new Set(['raise_amount', 'amount_raised']);

function formatValue(value: unknown, fieldKey?: string): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'number') {
    if (fieldKey && CURRENCY_FIELDS.has(fieldKey)) {
      return value >= 1_000_000
        ? `$${(value / 1_000_000).toFixed(value % 1_000_000 === 0 ? 0 : 1)}M`
        : value >= 1_000
          ? `$${(value / 1_000).toFixed(value % 1_000 === 0 ? 0 : 1)}K`
          : `$${value.toLocaleString()}`;
    }
    return value.toString();
  }
  if (typeof value === 'string') {
    if (fieldKey && CURRENCY_FIELDS.has(fieldKey) && value) {
      const parsed = Number(value.replace(/[^0-9.-]/g, ''));
      if (!isNaN(parsed)) return formatValue(parsed, fieldKey);
    }
    return value || '—';
  }
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) return value.join(', ') || '—';
  return JSON.stringify(value);
}
interface OverviewSectionProps {
  companyData: SSOTCompanyDataField[];
  displayName: string;
  id?: string;
  deckShareToken?: string | null;
}
export function OverviewSection({
  companyData,
  displayName,
  id,
  deckShareToken
}: OverviewSectionProps) {
  const lookup = (key: string) => {
    const field = companyData.find(f => f.field_key === key);
    return field ? formatValue(field.value, key) : '—';
  };
  const rawLookup = (key: string): string | null => {
    const field = companyData.find(f => f.field_key === key);
    if (!field || field.value === null || field.value === undefined) return null;
    const v = typeof field.value === 'string' ? field.value : String(field.value);
    return v || null;
  };
  const founderVideo = rawLookup('founder_video_link');
  const demoLink = rawLookup('demo_link');
  const pitchDeckLink = rawLookup('pitch_deck_link');
  const founderLinkedin = rawLookup('founder_linkedin_link');
  const companyDescription = rawLookup('company_description');
  const linkButtons = [founderVideo && {
    label: 'Meet the founder',
    href: founderVideo,
    icon: Play,
    external: true
  }, demoLink && {
    label: 'Meet the product',
    href: demoLink,
    icon: Play,
    external: true
  }, deckShareToken && {
    label: 'Pitch Deck',
    href: `https://dashboard.abifound.com/view/deck?token=${deckShareToken}`,
    icon: FileText,
    external: true
  }, founderLinkedin && {
    label: 'LinkedIn',
    href: founderLinkedin,
    icon: Linkedin,
    external: true
  }].filter(Boolean) as {
    label: string;
    href: string;
    icon: React.ComponentType<{
      className?: string;
    }>;
    external: boolean;
  }[];
  return <Card id={id} className="overflow-hidden border-0 shadow-none scroll-mt-20 bg-transparent">
      <CardContent className="pt-0 px-0 space-y-3">

        {/* Link buttons row */}
        {linkButtons.length > 0 && <div className="flex flex-wrap justify-start gap-3 pt-[15px] pb-[3px]">
            {linkButtons.map(btn => <a key={btn.label} href={btn.href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full border border-border px-5 py-2 text-sm font-medium text-foreground hover:bg-accent transition-colors">
                  <btn.icon className="h-4 w-4" />
                  {btn.label}
                </a>)}
          </div>}

        {/* Company description */}
        {companyDescription && <p className="text-lg text-muted-foreground text-left leading-relaxed pb-[25px]">
            {companyDescription}
          </p>}

        {/* Data grid */}
        <div className="grid grid-cols-3 gap-y-6 gap-x-8 pb-[100px]">
          {OVERVIEW_FIELDS.map(f => {
          const val = lookup(f.key);
          const isLink = (f as any).isLink && val !== '—';
          return <div key={f.key} className="flex flex-col gap-0.5">
                <span className="text-xs text-muted-foreground font-medium tracking-wide">
                  {f.label}
                </span>
                {isLink ? <a href={val.startsWith('http') ? val : `https://${val}`} target="_blank" rel="noopener noreferrer" className="text-base font-semibold text-primary hover:underline flex items-center gap-1">
                    <Globe className="h-3.5 w-3.5" />
                    {val.replace(/^https?:\/\//, '')}
                  </a> : <span className="text-base font-semibold text-foreground">
                    {val}
                  </span>}
              </div>;
        })}
        </div>
      </CardContent>
    </Card>;
}