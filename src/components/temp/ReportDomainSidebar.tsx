import { useState, useEffect } from 'react';
import { getDomainIcon } from '@/components/canvas/DomainIconPicker';
import { getDomainIconName, type DatapointSetting } from '@/hooks/useDatapointSettings';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

interface SidebarDomain {
  domain: string;
  displayName: string;
}

interface ReportDomainSidebarProps {
  domains: SidebarDomain[];
  settings: DatapointSetting[];
}

export function ReportDomainSidebar({ domains, settings }: ReportDomainSidebarProps) {
  const [activeDomain, setActiveDomain] = useState<string | null>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter(e => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) {
          const id = visible[0].target.id.replace('domain-', '');
          setActiveDomain(id);
        }
      },
      { rootMargin: '-80px 0px -60% 0px', threshold: 0.1 }
    );

    domains.forEach(d => {
      const el = document.getElementById(`domain-${d.domain}`);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [domains]);

  const scrollTo = (domain: string) => {
    const el = document.getElementById(`domain-${domain}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  if (domains.length === 0) return null;

  return (
    <div className="sticky top-4 self-start flex flex-col items-center gap-1 pt-4 w-12 mr-4 z-10 -ml-4">
      {domains.map(d => {
        const iconName = getDomainIconName(settings, d.domain);
        const Icon = getDomainIcon(iconName);
        const isActive = activeDomain === d.domain;

        return (
          <Tooltip key={d.domain}>
            <TooltipTrigger asChild>
              <button
                onClick={() => scrollTo(d.domain)}
                className={cn(
                  'p-2 rounded-lg transition-colors',
                  isActive
                    ? 'bg-primary/10 text-primary'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                )}
              >
                <Icon className="h-4 w-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right" className="text-xs">
              {d.displayName}
            </TooltipContent>
          </Tooltip>
        );
      })}
    </div>
  );
}
