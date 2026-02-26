import { useSSOTSchema, useSSOTSchemaVersions, useSSOTContextFactDefinitions, SSOTSchemaDomain, SSOTSchemaField } from '@/hooks/useSSOTData';
import { Loader2, Database, Hash, FileText, ToggleLeft, Calendar, List, ChevronRight, ChevronDown, Tag } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from '@/components/ui/collapsible';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { ContextFactDefinitionsCard } from './ContextFactDefinitionsCard';

const levelColors: Record<string, string> = {
  L1: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
  L1C: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200',
  L2: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
  L3: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200',
  L4: 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200',
};

const typeIcons: Record<string, React.ReactNode> = {
  text: <FileText className="h-3 w-3" />,
  number: <Hash className="h-3 w-3" />,
  boolean: <ToggleLeft className="h-3 w-3" />,
  date: <Calendar className="h-3 w-3" />,
  select: <List className="h-3 w-3" />,
};

interface FieldItemProps {
  field: SSOTSchemaField;
  depth?: number;
}

function FieldItem({ field, depth = 0 }: FieldItemProps) {
  const hasChildren = field.children && field.children.length > 0;

  const fieldContent = (
    <div className="flex items-center gap-3 flex-1">
      <div className="text-muted-foreground">
        {hasChildren ? (
          <ChevronRight className="h-3 w-3 transition-transform duration-200 group-data-[state=open]:rotate-90" />
        ) : (
          typeIcons[field.field_type] || <Database className="h-3 w-3" />
        )}
      </div>
      <div>
        <span className="text-sm font-medium">{field.display_name}</span>
        <span className="text-xs text-muted-foreground ml-2 font-mono">{field.field_key}</span>
      </div>
    </div>
  );

  const badges = (
    <div className="flex items-center gap-2">
      {hasChildren && (
        <ChevronDown className="h-3 w-3 text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-180" />
      )}
      <Badge variant="outline" className={cn('text-xs', levelColors[field.level])}>
        {field.level}
      </Badge>
      {field.is_scored && (
        <Badge variant="secondary" className="text-xs">
          Scored
        </Badge>
      )}
      {hasChildren && (
        <Badge variant="outline" className="text-xs text-muted-foreground">
          {field.children!.length} drivers
        </Badge>
      )}
    </div>
  );

  if (hasChildren) {
    return (
      <Collapsible className="group">
        <CollapsibleTrigger asChild>
          <div 
            className="flex items-center justify-between py-2 px-3 rounded-md hover:bg-muted/50 border-b border-border/50 cursor-pointer"
            style={{ marginLeft: `${depth * 16}px` }}
          >
            {fieldContent}
            {badges}
          </div>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="border-l-2 border-muted/50 ml-4">
            {field.children!.map(child => (
              <FieldItem key={child.field_key} field={child} depth={depth + 1} />
            ))}
          </div>
        </CollapsibleContent>
      </Collapsible>
    );
  }

  return (
    <div 
      className="flex items-center justify-between py-2 px-3 rounded-md hover:bg-muted/50 border-b border-border/50 last:border-0"
      style={{ marginLeft: `${depth * 16}px` }}
    >
      {fieldContent}
      {badges}
    </div>
  );
}

function DomainCard({ domain }: { domain: SSOTSchemaDomain }) {
  // Filter out L3 fields from top-level grouping (they're nested in L2.children)
  const topLevelFields = domain.fields.filter(f => f.level !== 'L3');
  
  // Group remaining fields by level
  const fieldsByLevel = topLevelFields.reduce((acc, field) => {
    if (!acc[field.level]) {
      acc[field.level] = [];
    }
    acc[field.level].push(field);
    return acc;
  }, {} as Record<string, SSOTSchemaField[]>);

  const levelOrder = ['L1', 'L1C', 'L2', 'L4'];
  const sortedLevels = Object.keys(fieldsByLevel).sort(
    (a, b) => levelOrder.indexOf(a) - levelOrder.indexOf(b)
  );

  return (
    <AccordionItem value={domain.domain} className="border rounded-lg px-4">
      <AccordionTrigger className="hover:no-underline">
        <div className="flex items-center gap-3">
          <Database className="h-4 w-4 text-primary" />
          <span className="font-semibold">{domain.display_name}</span>
          <Badge variant="outline" className="text-xs">
            {domain.field_count} fields
          </Badge>
        </div>
      </AccordionTrigger>
      <AccordionContent>
        <div className="space-y-4 pt-2">
          {sortedLevels.map(level => (
            <div key={level}>
              <div className="flex items-center gap-2 mb-2">
                <ChevronRight className="h-3 w-3 text-muted-foreground" />
                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Level {level}
                </span>
                <Badge variant="outline" className={cn('text-xs', levelColors[level])}>
                  {fieldsByLevel[level].length}
                </Badge>
              </div>
              <div className="ml-4 border rounded-md overflow-hidden">
                {fieldsByLevel[level].map(field => (
                  <FieldItem key={field.field_key} field={field} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </AccordionContent>
    </AccordionItem>
  );
}

export function SSOTSchemaViewer() {
  const { data: schema, isLoading, error } = useSSOTSchema();
  const { data: versions } = useSSOTSchemaVersions();
  const { data: contextFactDefinitions } = useSSOTContextFactDefinitions(schema?.version);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <p className="text-destructive">Failed to load schema</p>
        <p className="text-sm text-muted-foreground mt-1">{error.message}</p>
      </div>
    );
  }

  if (!schema) {
    return (
      <Card>
        <CardContent className="py-12">
          <div className="text-center space-y-3">
            <Database className="h-12 w-12 mx-auto text-muted-foreground/50" />
            <div>
              <p className="text-muted-foreground font-medium">No Schema Received Yet</p>
              <p className="text-sm text-muted-foreground mt-1">
                The SSOT schema will appear here once AbiCore sends its first sync.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  const totalFields = schema.domains.reduce((sum, d) => sum + d.field_count, 0);

  return (
    <div className="space-y-6">
      {/* Schema info header */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-lg">AbiCore SSOT Schema</CardTitle>
              <CardDescription>
                Read-only view of the current data architecture from AbiCore
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Tag className="h-4 w-4 text-muted-foreground" />
              <code className="text-xs bg-muted px-2 py-1 rounded font-mono">
                {schema.version.slice(0, 8)}...
              </code>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex gap-6 text-sm">
            <div>
              <span className="text-muted-foreground">Domains:</span>{' '}
              <span className="font-medium">{schema.domains.length}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Total Fields:</span>{' '}
              <span className="font-medium">{totalFields}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Versions:</span>{' '}
              <span className="font-medium">{versions?.length || 1}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Last Updated:</span>{' '}
              <span className="font-medium">
                {new Date(schema.created_at).toLocaleDateString()}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Level legend */}
      <div className="flex flex-wrap gap-3">
        <span className="text-sm text-muted-foreground">Levels:</span>
        <Badge className={levelColors.L1}>L1 - Domain Summary</Badge>
        <Badge className={levelColors.L1C}>L1C - Context Facts</Badge>
        <Badge className={levelColors.L2}>L2 - Primary (Scored)</Badge>
        <Badge className={levelColors.L3}>L3 - Drivers (May Score)</Badge>
        <Badge className={levelColors.L4}>L4 - Raw Inputs</Badge>
      </div>

      {/* Context Fact Definitions */}
      {contextFactDefinitions && contextFactDefinitions.length > 0 && (
        <ContextFactDefinitionsCard definitions={contextFactDefinitions} />
      )}

      {/* Domains accordion */}
      <Accordion type="multiple" defaultValue={schema.domains.slice(0, 2).map(d => d.domain)}>
        {schema.domains.map(domain => (
          <DomainCard key={domain.domain} domain={domain} />
        ))}
      </Accordion>
    </div>
  );
}
