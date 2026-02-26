import { SSOTContextFactDefinition } from '@/hooks/useSSOTData';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Tag, List, FileText, Hash, ToggleLeft } from 'lucide-react';
import { cn } from '@/lib/utils';

const categoryColors: Record<string, string> = {
  segment: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200',
  attribute: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
};

const typeIcons: Record<string, React.ReactNode> = {
  text: <FileText className="h-3 w-3" />,
  number: <Hash className="h-3 w-3" />,
  boolean: <ToggleLeft className="h-3 w-3" />,
  select: <List className="h-3 w-3" />,
};

interface ContextFactDefinitionsCardProps {
  definitions: SSOTContextFactDefinition[];
}

export function ContextFactDefinitionsCard({ definitions }: ContextFactDefinitionsCardProps) {
  if (definitions.length === 0) {
    return null;
  }

  // Group by category
  const byCategory = definitions.reduce((acc, def) => {
    const cat = def.category || 'other';
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(def);
    return acc;
  }, {} as Record<string, SSOTContextFactDefinition[]>);

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <Tag className="h-4 w-4 text-primary" />
          <CardTitle className="text-lg">Context Fact Definitions</CardTitle>
        </div>
        <CardDescription>
          Cross-domain attributes that can be applied to multiple domains (L1C level)
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Accordion type="multiple" defaultValue={Object.keys(byCategory)}>
          {Object.entries(byCategory).map(([category, facts]) => (
            <AccordionItem key={category} value={category} className="border rounded-lg px-4 mb-2 last:mb-0">
              <AccordionTrigger className="hover:no-underline">
                <div className="flex items-center gap-3">
                  <Badge className={cn('text-xs capitalize', categoryColors[category] || 'bg-muted')}>
                    {category}
                  </Badge>
                  <span className="text-sm text-muted-foreground">
                    {facts.length} {facts.length === 1 ? 'fact' : 'facts'}
                  </span>
                </div>
              </AccordionTrigger>
              <AccordionContent>
                <div className="space-y-2 pt-2">
                  {facts.map((fact) => (
                    <div
                      key={fact.fact_key}
                      className="flex items-center justify-between py-2 px-3 rounded-md hover:bg-muted/50 border border-border/50"
                    >
                      <div className="flex items-center gap-3">
                        <div className="text-muted-foreground">
                          {typeIcons[fact.fact_type] || <FileText className="h-3 w-3" />}
                        </div>
                        <div>
                          <span className="text-sm font-medium">{fact.display_name || fact.fact_key}</span>
                          <span className="text-xs text-muted-foreground ml-2 font-mono">{fact.fact_key}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-xs">
                          {fact.fact_type}
                        </Badge>
                        {fact.default_domains.length > 0 && (
                          <Badge variant="secondary" className="text-xs">
                            {fact.default_domains.length} domains
                          </Badge>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </CardContent>
    </Card>
  );
}
