// SSOT Data Viewer - mirrors SSOTSchemaViewer structure but displays actual company data
import { useState, useMemo } from 'react';
import { SSOTCompanyDataField, SSOTContextFact, SSOTSchema, SSOTSchemaDomain, groupDataByDomain } from '@/hooks/useSSOTData';
import { Loader2, Database, Hash, FileText, ToggleLeft, Calendar, List, ChevronRight, ChevronDown, Tag, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from '@/components/ui/collapsible';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { cn } from '@/lib/utils';
import { Json } from '@/integrations/supabase/types';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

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

// Format value for display
function formatValue(value: Json): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return value.toString();
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) return value.join(', ');
  if (typeof value === 'object') return JSON.stringify(value, null, 2);
  return String(value);
}

interface DataFieldItemProps {
  field: SSOTCompanyDataField;
  children?: SSOTCompanyDataField[];
  depth?: number;
}

function DataFieldItem({ field, children, depth = 0 }: DataFieldItemProps) {
  const hasChildren = children && children.length > 0;
  const [isValueExpanded, setIsValueExpanded] = useState(false);
  
  const displayValue = formatValue(field.value);
  const isLongValue = displayValue.length > 100;
  const truncatedValue = isLongValue && !isValueExpanded 
    ? displayValue.slice(0, 100) + '...' 
    : displayValue;

  const fieldContent = (
    <div className="flex items-center gap-3 flex-1 min-w-0">
      <div className="text-muted-foreground flex-shrink-0">
        {hasChildren ? (
          <ChevronRight className="h-3 w-3 transition-transform duration-200 group-data-[state=open]:rotate-90" />
        ) : (
          typeIcons[field.field_type] || <Database className="h-3 w-3" />
        )}
      </div>
      <div className="min-w-0">
        <span className="text-sm font-medium">{field.display_name || field.field_key}</span>
        <span className="text-xs text-muted-foreground ml-2 font-mono">{field.field_key}</span>
      </div>
    </div>
  );

  const badges = (
    <div className="flex items-center gap-2 flex-shrink-0">
      {field.score !== null && field.score !== undefined && (
        <Badge variant="secondary" className="text-xs font-mono">
          {field.score}/10
        </Badge>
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
          {children!.length} drivers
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
        
        {/* Value display for parent field */}
        {displayValue !== '—' && (
          <div 
            className="ml-8 px-3 pb-2 text-sm text-muted-foreground"
            style={{ marginLeft: `${depth * 16 + 32}px` }}
          >
            <span className="whitespace-pre-wrap">{truncatedValue}</span>
            {isLongValue && (
              <Button 
                variant="link" 
                size="sm" 
                className="ml-2 h-auto p-0 text-xs"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsValueExpanded(!isValueExpanded);
                }}
              >
                {isValueExpanded ? 'Show less' : 'Show more'}
              </Button>
            )}
          </div>
        )}
        
        <CollapsibleContent>
          <div className="border-l-2 border-muted/50 ml-4">
            {children!.map(child => (
              <DataFieldItem 
                key={child.id} 
                field={child} 
                children={(child as any).children}
                depth={depth + 1} 
              />
            ))}
          </div>
        </CollapsibleContent>
      </Collapsible>
    );
  }

  return (
    <div style={{ marginLeft: `${depth * 16}px` }}>
      <div 
        className="flex items-center justify-between py-2 px-3 rounded-md hover:bg-muted/50 border-b border-border/50 last:border-0"
      >
        {fieldContent}
        {badges}
      </div>
      
      {/* Value display */}
      {displayValue !== '—' && (
        <div className="ml-8 px-3 pb-2 text-sm text-muted-foreground">
          <span className="whitespace-pre-wrap">{truncatedValue}</span>
          {isLongValue && (
            <Button 
              variant="link" 
              size="sm" 
              className="ml-2 h-auto p-0 text-xs"
              onClick={() => setIsValueExpanded(!isValueExpanded)}
            >
              {isValueExpanded ? 'Show less' : 'Show more'}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

// Build a map of parent -> children from schema
function buildSchemaParentMap(schemaDomains: SSOTSchemaDomain[]): Map<string, Set<string>> {
  const parentToChildren = new Map<string, Set<string>>();
  
  schemaDomains.forEach(domain => {
    const processField = (field: { field_key: string; children?: any[] }) => {
      if (field.children && field.children.length > 0) {
        const childKeys = new Set(field.children.map((c: any) => c.field_key));
        parentToChildren.set(field.field_key, childKeys);
        // Process nested children recursively
        field.children.forEach(processField);
      }
    };
    domain.fields.forEach(processField);
  });
  
  return parentToChildren;
}

// Recursively build children for a field
function buildChildrenRecursively(
  parentKey: string,
  allFields: SSOTCompanyDataField[],
  parentMap: Map<string, Set<string>>
): SSOTCompanyDataField[] {
  const childKeys = parentMap.get(parentKey);
  if (!childKeys || childKeys.size === 0) return [];
  
  return allFields
    .filter(f => childKeys.has(f.field_key))
    .map(child => ({
      ...child,
      children: buildChildrenRecursively(child.field_key, allFields, parentMap)
    }));
}

interface DomainDataCardProps {
  domain: string;
  fields: SSOTCompanyDataField[];
  schemaParentMap: Map<string, Set<string>>;
  companyId?: string;
  onDeleted?: () => void;
}

function DomainDataCard({ domain, fields, schemaParentMap, companyId, onDeleted }: DomainDataCardProps) {
  // Group fields by level
  const l1Fields = fields.filter(f => f.level === 'L1');
  const l1cFields = fields.filter(f => f.level === 'L1C');
  const l2Fields = fields.filter(f => f.level === 'L2');
  
  // Build L2 with all children (L3, L4) using schema hierarchy
  const l2WithChildren = l2Fields.map(l2 => ({
    ...l2,
    children: buildChildrenRecursively(l2.field_key, fields, schemaParentMap)
  }));
  
  // Get display name from first field or format domain
  const displayName = fields[0]?.domain 
    ? fields[0].domain.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
    : domain;

  // Only show L1 and L2 at top level - L3/L4 are nested under their parents
  const levelOrder = ['L1', 'L1C', 'L2'];
  const fieldsByLevel: Record<string, (SSOTCompanyDataField & { children?: SSOTCompanyDataField[] })[]> = {
    L1: l1Fields,
    L1C: l1cFields,
    L2: l2WithChildren,
  };

  const sortedLevels = levelOrder.filter(level => fieldsByLevel[level]?.length > 0);

  const handleDeleteDomain = async () => {
    if (!companyId) return;
    const { error } = await supabase
      .from('ssot_company_data')
      .delete()
      .eq('company_id', companyId)
      .eq('domain', domain);
    if (error) {
      toast.error('Failed to delete domain data');
    } else {
      toast.success(`Deleted all ${displayName} data`);
      onDeleted?.();
    }
  };

  const handleDeleteField = async (field: SSOTCompanyDataField) => {
    if (!companyId) return;
    // Delete the field and any children that share its field_key prefix
    const { error } = await supabase
      .from('ssot_company_data')
      .delete()
      .eq('company_id', companyId)
      .eq('domain', domain)
      .or(`id.eq.${field.id},field_key.like.${field.field_key}_%`);
    if (error) {
      toast.error('Failed to delete field');
    } else {
      toast.success(`Deleted ${field.display_name || field.field_key}`);
      onDeleted?.();
    }
  };

  return (
    <AccordionItem value={domain} className="border rounded-lg px-4">
      <AccordionTrigger className="hover:no-underline">
        <div className="flex items-center gap-3 flex-1">
          <Database className="h-4 w-4 text-primary" />
          <span className="font-semibold">{displayName}</span>
          <Badge variant="outline" className="text-xs">
            {fields.length} fields
          </Badge>
          {companyId && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 ml-auto text-muted-foreground hover:text-destructive"
                  onClick={(e) => e.stopPropagation()}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent onClick={(e) => e.stopPropagation()}>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete {displayName} Domain Data</AlertDialogTitle>
                  <AlertDialogDescription>
                    This will delete all {fields.length} fields in the {displayName} domain. If AbiCore re-sends this data, it will be recreated automatically.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={handleDeleteDomain} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                    Delete Domain
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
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
                  <div key={field.id} className="flex items-center">
                    <div className="flex-1">
                      <DataFieldItem 
                        field={field}
                        children={(field as any).children}
                      />
                    </div>
                    {companyId && level === 'L2' && (
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6 mr-2 flex-shrink-0 text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete {field.display_name || field.field_key}?</AlertDialogTitle>
                            <AlertDialogDescription>
                              This will delete this field and all its child drivers. If AbiCore re-sends this data, it will be recreated.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction onClick={() => handleDeleteField(field)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                              Delete Field
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </AccordionContent>
    </AccordionItem>
  );
}

interface ContextFactsDisplayProps {
  facts: SSOTContextFact[];
}

function ContextFactsDisplay({ facts }: ContextFactsDisplayProps) {
  if (!facts || facts.length === 0) return null;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Tag className="h-4 w-4 text-purple-500" />
          Context Facts (L1C)
        </CardTitle>
        <CardDescription>Cross-domain context information</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {facts.map(fact => (
            <div 
              key={fact.id} 
              className="p-3 rounded-md border bg-muted/30 space-y-1"
            >
              <div className="text-xs text-muted-foreground font-medium">
                {fact.display_name || fact.fact_key}
              </div>
              <div className="text-sm font-medium">
                {formatValue(fact.value)}
              </div>
              {fact.category && (
                <Badge variant="outline" className="text-xs">
                  {fact.category}
                </Badge>
              )}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

interface SSOTDataViewerProps {
  companyData: SSOTCompanyDataField[];
  contextFacts?: SSOTContextFact[];
  schema?: SSOTSchema | null;
  isLoading?: boolean;
  companyId?: string;
  onDeleted?: () => void;
}

export function SSOTDataViewer({ companyData, contextFacts, schema, isLoading, companyId, onDeleted }: SSOTDataViewerProps) {
  // Build parent-child map from schema
  const schemaParentMap = useMemo(() => {
    if (!schema?.domains) return new Map<string, Set<string>>();
    return buildSchemaParentMap(schema.domains);
  }, [schema]);
  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!companyData || companyData.length === 0) {
    return (
      <Card>
        <CardContent className="py-12">
          <div className="text-center space-y-3">
            <Database className="h-12 w-12 mx-auto text-muted-foreground/50" />
            <div>
              <p className="text-muted-foreground font-medium">No Data Available</p>
              <p className="text-sm text-muted-foreground mt-1">
                SSOT data will appear here once synced from AbiCore.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Group data by domain
  const dataByDomain = groupDataByDomain(companyData);
  const domains = Object.keys(dataByDomain).sort();

  const totalFields = companyData.length;
  const scoredFields = companyData.filter(f => f.score !== null).length;

  return (
    <div className="space-y-6">
      {/* Stats summary */}
      <div className="flex gap-6 text-sm">
        <div>
          <span className="text-muted-foreground">Domains:</span>{' '}
          <span className="font-medium">{domains.length}</span>
        </div>
        <div>
          <span className="text-muted-foreground">Total Fields:</span>{' '}
          <span className="font-medium">{totalFields}</span>
        </div>
        <div>
          <span className="text-muted-foreground">Scored:</span>{' '}
          <span className="font-medium">{scoredFields}</span>
        </div>
        {contextFacts && contextFacts.length > 0 && (
          <div>
            <span className="text-muted-foreground">Context Facts:</span>{' '}
            <span className="font-medium">{contextFacts.length}</span>
          </div>
        )}
      </div>

      {/* Level legend */}
      <div className="flex flex-wrap gap-3">
        <span className="text-sm text-muted-foreground">Levels:</span>
        <Badge className={levelColors.L1}>L1 - Domain Summary</Badge>
        <Badge className={levelColors.L1C}>L1C - Context Facts</Badge>
        <Badge className={levelColors.L2}>L2 - Primary (Scored)</Badge>
        <Badge className={levelColors.L3}>L3 - Drivers (May Score)</Badge>
        <Badge className={levelColors.L4}>L4 - Raw Inputs</Badge>
      </div>

      {/* Context Facts */}
      {contextFacts && contextFacts.length > 0 && (
        <ContextFactsDisplay facts={contextFacts} />
      )}

      {/* Domains accordion */}
      <Accordion type="multiple" defaultValue={domains.slice(0, 2)}>
        {domains.map(domain => (
          <DomainDataCard 
            key={domain} 
            domain={domain} 
            fields={dataByDomain[domain]}
            schemaParentMap={schemaParentMap}
            companyId={companyId}
            onDeleted={onDeleted}
          />
        ))}
      </Accordion>
    </div>
  );
}
