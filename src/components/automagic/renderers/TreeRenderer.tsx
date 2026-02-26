// Tree renderer for nested JSON structures
import { useState } from 'react';
import { ChevronRight, ChevronDown } from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';

interface TreeRendererProps {
  data: unknown;
}

interface TreeNodeProps {
  keyName: string;
  value: unknown;
  depth: number;
}

function isPrimitive(value: unknown): boolean {
  return value === null || typeof value !== 'object';
}

function formatPrimitive(value: unknown): string {
  if (value === null) return 'null';
  if (value === undefined) return 'undefined';
  if (typeof value === 'string') return `"${value}"`;
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  return String(value);
}

function TreeNode({ keyName, value, depth }: TreeNodeProps) {
  const [isOpen, setIsOpen] = useState(depth < 2);

  if (isPrimitive(value)) {
    return (
      <div className="flex items-start py-0.5" style={{ paddingLeft: `${depth * 16}px` }}>
        <span className="text-sm font-medium text-primary mr-1">{keyName}:</span>
        <span className={`text-sm ${
          typeof value === 'string' ? 'text-green-600 dark:text-green-400' :
          typeof value === 'number' ? 'text-blue-600 dark:text-blue-400' :
          typeof value === 'boolean' ? 'text-purple-600 dark:text-purple-400' :
          'text-muted-foreground'
        }`}>
          {formatPrimitive(value)}
        </span>
      </div>
    );
  }

  const isArray = Array.isArray(value);
  const entries = Object.entries(value as Record<string, unknown>);
  const preview = isArray 
    ? `Array(${entries.length})` 
    : `{${entries.length} ${entries.length === 1 ? 'key' : 'keys'}}`;

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <CollapsibleTrigger 
        className="flex items-center py-0.5 hover:bg-muted/50 rounded w-full text-left"
        style={{ paddingLeft: `${depth * 16}px` }}
      >
        {isOpen ? (
          <ChevronDown className="h-3 w-3 text-muted-foreground mr-1 flex-shrink-0" />
        ) : (
          <ChevronRight className="h-3 w-3 text-muted-foreground mr-1 flex-shrink-0" />
        )}
        <span className="text-sm font-medium text-primary mr-1">{keyName}:</span>
        {!isOpen && (
          <span className="text-xs text-muted-foreground">{preview}</span>
        )}
      </CollapsibleTrigger>
      <CollapsibleContent>
        {entries.map(([key, val]) => (
          <TreeNode 
            key={key} 
            keyName={isArray ? `[${key}]` : key} 
            value={val} 
            depth={depth + 1} 
          />
        ))}
      </CollapsibleContent>
    </Collapsible>
  );
}

export function TreeRenderer({ data }: TreeRendererProps) {
  if (data === null || data === undefined) {
    return (
      <p className="text-sm text-muted-foreground italic">No data available</p>
    );
  }

  if (isPrimitive(data)) {
    return (
      <p className="text-sm text-muted-foreground font-mono">
        {formatPrimitive(data)}
      </p>
    );
  }

  const entries = Object.entries(data as Record<string, unknown>);

  return (
    <div className="font-mono text-sm bg-muted/30 rounded-md p-3 overflow-x-auto">
      {entries.map(([key, value]) => (
        <TreeNode key={key} keyName={key} value={value} depth={0} />
      ))}
    </div>
  );
}
