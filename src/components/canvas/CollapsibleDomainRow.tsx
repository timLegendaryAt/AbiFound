import { useState, useEffect, useMemo } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { DndContext, closestCenter, DragEndEvent, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy, arrayMove } from '@dnd-kit/sortable';
import { ChevronRight } from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { DragHandle } from '@/components/workload/DragHandle';
import { SortableL2Row } from './SortableL2Row';
import { DomainIconPicker } from './DomainIconPicker';
import { SSOTSchemaField } from '@/hooks/useSSOTData';
import { DatapointSetting, isL2Enabled, getL2SortOrder, getDomainIconName } from '@/hooks/useDatapointSettings';
import { cn } from '@/lib/utils';

interface L2FieldWithOrder extends SSOTSchemaField {
  sortOrder: number;
}

interface CollapsibleDomainRowProps {
  domainKey: string;
  displayName: string;
  settingDisplayName: string | null;
  l2Fields: SSOTSchemaField[];
  enabled: boolean;
  settings: DatapointSetting[];
  onDomainToggle: (domain: string, enabled: boolean) => void;
  onDisplayNameChange: (domain: string, displayName: string) => void;
  onL2Toggle: (domain: string, fieldKey: string, enabled: boolean) => void;
  onL2Reorder: (updates: { domain: string; field_key: string; sort_order: number }[]) => void;
  onIconChange: (domain: string, iconName: string) => void;
  isToggling: boolean;
}

const STORAGE_KEY = 'datapoint-mgmt-expanded-domains';

function getExpandedDomains(): Set<string> {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? new Set(JSON.parse(stored)) : new Set();
  } catch {
    return new Set();
  }
}

function saveExpandedDomains(domains: Set<string>) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify([...domains]));
}

export function CollapsibleDomainRow({
  domainKey,
  displayName,
  settingDisplayName,
  l2Fields,
  enabled,
  settings,
  onDomainToggle,
  onDisplayNameChange,
  onL2Toggle,
  onL2Reorder,
  onIconChange,
  isToggling,
}: CollapsibleDomainRowProps) {
  const [isOpen, setIsOpen] = useState(() => getExpandedDomains().has(domainKey));
  const [editingName, setEditingName] = useState(settingDisplayName || displayName);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: domainKey });

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor)
  );

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 1 : 0,
  };

  // Update local state when setting changes
  useEffect(() => {
    setEditingName(settingDisplayName || displayName);
  }, [settingDisplayName, displayName]);

  // Persist expansion state
  useEffect(() => {
    const expanded = getExpandedDomains();
    if (isOpen) {
      expanded.add(domainKey);
    } else {
      expanded.delete(domainKey);
    }
    saveExpandedDomains(expanded);
  }, [isOpen, domainKey]);

  const handleBlur = () => {
    if (editingName !== (settingDisplayName || displayName)) {
      onDisplayNameChange(domainKey, editingName);
    }
  };

  // Sort L2 fields by their sort_order
  const sortedL2Fields = useMemo((): L2FieldWithOrder[] => {
    return l2Fields
      .map(f => ({
        ...f,
        sortOrder: getL2SortOrder(settings, domainKey, f.field_key),
      }))
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [l2Fields, settings, domainKey]);

  const handleL2DragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = sortedL2Fields.findIndex(f => f.field_key === active.id);
    const newIndex = sortedL2Fields.findIndex(f => f.field_key === over.id);

    if (oldIndex === -1 || newIndex === -1) return;

    const reordered = arrayMove(sortedL2Fields, oldIndex, newIndex);
    const updates = reordered.map((f, i) => ({
      domain: domainKey,
      field_key: f.field_key,
      sort_order: i,
    }));

    onL2Reorder(updates);
  };

  const hasL2Fields = l2Fields.length > 0;

  return (
    <div ref={setNodeRef} style={style} className="bg-background">
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <div className="group flex items-center gap-2 py-3 px-4 border-b">
          <DragHandle listeners={listeners} attributes={attributes} />
          
          {hasL2Fields ? (
            <CollapsibleTrigger asChild>
              <button className="p-0.5 hover:bg-muted rounded transition-colors">
                <ChevronRight 
                  className={cn(
                    "h-4 w-4 text-muted-foreground transition-transform duration-200",
                    isOpen && "rotate-90"
                  )} 
                />
              </button>
            </CollapsibleTrigger>
          ) : (
            <div className="w-5" /> // Spacer when no L2 fields
          )}

          <DomainIconPicker
            value={getDomainIconName(settings, domainKey)}
            onIconChange={(iconName) => onIconChange(domainKey, iconName)}
          />

          <Input
            value={editingName}
            onChange={(e) => setEditingName(e.target.value)}
            onBlur={handleBlur}
            className="max-w-[200px] h-8 flex-1"
          />
          
          <Switch
            checked={enabled}
            onCheckedChange={(checked) => onDomainToggle(domainKey, checked)}
            disabled={isToggling}
          />
        </div>

        {hasL2Fields && (
          <CollapsibleContent>
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleL2DragEnd}
            >
              <SortableContext
                items={sortedL2Fields.map(f => f.field_key)}
                strategy={verticalListSortingStrategy}
              >
                {sortedL2Fields.map(field => (
                  <SortableL2Row
                    key={field.field_key}
                    field={field}
                    domain={domainKey}
                    enabled={isL2Enabled(settings, domainKey, field.field_key)}
                    onToggle={onL2Toggle}
                    isToggling={isToggling}
                  />
                ))}
              </SortableContext>
            </DndContext>
          </CollapsibleContent>
        )}
      </Collapsible>
    </div>
  );
}
