import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Switch } from '@/components/ui/switch';
import { DragHandle } from '@/components/workload/DragHandle';
import { SSOTSchemaField } from '@/hooks/useSSOTData';

interface SortableL2RowProps {
  field: SSOTSchemaField;
  domain: string;
  enabled: boolean;
  onToggle: (domain: string, fieldKey: string, enabled: boolean) => void;
  isToggling: boolean;
}

export function SortableL2Row({ 
  field, 
  domain,
  enabled, 
  onToggle, 
  isToggling 
}: SortableL2RowProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: field.field_key });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 1 : 0,
  };

  return (
    <div 
      ref={setNodeRef} 
      style={style} 
      className="group flex items-center gap-2 py-2 pl-10 pr-4 border-b last:border-b-0 bg-muted/30"
    >
      <DragHandle listeners={listeners} attributes={attributes} />
      <span className="flex-1 text-sm text-muted-foreground truncate">
        {field.display_name || field.field_key}
      </span>
      <Switch
        checked={enabled}
        onCheckedChange={(checked) => onToggle(domain, field.field_key, checked)}
        disabled={isToggling}
        className="scale-90"
      />
    </div>
  );
}
