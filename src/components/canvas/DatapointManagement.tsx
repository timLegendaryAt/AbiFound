import { useMemo } from 'react';
import { DndContext, closestCenter, DragEndEvent, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy, arrayMove } from '@dnd-kit/sortable';
import { useSSOTSchema, SSOTSchemaDomain } from '@/hooks/useSSOTData';
import { 
  useDatapointSettings, 
  useToggleDomainSetting, 
  useUpdateDomainDisplayName,
  useReorderDomains,
  useToggleL2Setting,
  useReorderL2Fields,
  useUpdateDomainIcon,
  isDomainEnabled,
  getDomainSortOrder,
} from '@/hooks/useDatapointSettings';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { CollapsibleDomainRow } from './CollapsibleDomainRow';

interface DomainWithOrder extends SSOTSchemaDomain {
  sortOrder: number;
}

function LoadingSkeleton() {
  return (
    <Card>
      <CardContent className="p-0">
        {[1, 2, 3, 4, 5].map(i => (
          <div key={i} className="flex items-center gap-2 py-3 px-4 border-b last:border-b-0">
            <Skeleton className="h-5 w-5" />
            <Skeleton className="h-4 w-4" />
            <Skeleton className="h-8 w-48 flex-1" />
            <Skeleton className="h-5 w-9 rounded-full" />
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

export function DatapointManagement() {
  const { data: schema, isLoading: isLoadingSchema } = useSSOTSchema();
  const { data: settings, isLoading: isLoadingSettings } = useDatapointSettings();
  const toggleDomainSetting = useToggleDomainSetting();
  const updateDisplayName = useUpdateDomainDisplayName();
  const reorderDomains = useReorderDomains();
  const toggleL2Setting = useToggleL2Setting();
  const reorderL2Fields = useReorderL2Fields();
  const updateDomainIcon = useUpdateDomainIcon();

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor)
  );

  // Build sorted domains list
  const sortedDomains = useMemo((): DomainWithOrder[] => {
    if (!schema) return [];
    
    return schema.domains
      .map(d => ({
        ...d,
        sortOrder: getDomainSortOrder(settings || [], d.domain),
      }))
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [schema, settings]);

  const handleDomainToggle = (domain: string, enabled: boolean) => {
    toggleDomainSetting.mutate({ domain, is_enabled: enabled });
  };

  const handleDisplayNameChange = (domain: string, displayName: string) => {
    updateDisplayName.mutate({ domain, display_name: displayName });
  };

  const handleL2Toggle = (domain: string, fieldKey: string, enabled: boolean) => {
    toggleL2Setting.mutate({ domain, field_key: fieldKey, is_enabled: enabled });
  };

  const handleL2Reorder = (updates: { domain: string; field_key: string; sort_order: number }[]) => {
    reorderL2Fields.mutate(updates);
  };

  const handleDomainDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = sortedDomains.findIndex(d => d.domain === active.id);
    const newIndex = sortedDomains.findIndex(d => d.domain === over.id);

    if (oldIndex === -1 || newIndex === -1) return;

    const reordered = arrayMove(sortedDomains, oldIndex, newIndex);
    const updates = reordered.map((d, i) => ({ domain: d.domain, sort_order: i }));

    reorderDomains.mutate(updates);
  };

  if (isLoadingSchema || isLoadingSettings) {
    return <LoadingSkeleton />;
  }

  if (!schema || schema.domains.length === 0) {
    return (
      <Card className="border-dashed">
        <CardContent className="flex flex-col items-center justify-center py-12 text-center">
          <p className="text-muted-foreground">
            No SSOT schema found. Please sync with AbiCore first.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Drag to reorder, edit display names, and toggle visibility of domains and L2 datapoints.
      </p>
      
      <Card>
        <CardContent className="p-0">
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDomainDragEnd}
          >
            <SortableContext
              items={sortedDomains.map(d => d.domain)}
              strategy={verticalListSortingStrategy}
            >
              {sortedDomains.map(domain => {
                const domainSetting = settings?.find(s => s.domain === domain.domain && s.field_key === '*');
                return (
                  <CollapsibleDomainRow
                    key={domain.domain}
                    domainKey={domain.domain}
                    displayName={domain.display_name || domain.domain}
                    settingDisplayName={domainSetting?.display_name || null}
                    l2Fields={domain.fields.filter(f => f.level === 'L2')}
                    enabled={isDomainEnabled(settings || [], domain.domain)}
                    settings={settings || []}
                    onDomainToggle={handleDomainToggle}
                    onDisplayNameChange={handleDisplayNameChange}
                    onL2Toggle={handleL2Toggle}
                    onL2Reorder={handleL2Reorder}
                    onIconChange={(domain, iconName) => updateDomainIcon.mutate({ domain, icon_name: iconName })}
                    isToggling={toggleDomainSetting.isPending || toggleL2Setting.isPending}
                  />
                );
              })}
            </SortableContext>
          </DndContext>
        </CardContent>
      </Card>
    </div>
  );
}
