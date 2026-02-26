import { GripVertical } from 'lucide-react';
import { cn } from '@/lib/utils';

interface DragHandleProps {
  listeners?: React.HTMLAttributes<HTMLButtonElement>;
  attributes?: React.HTMLAttributes<HTMLButtonElement>;
  className?: string;
}

export function DragHandle({ listeners, attributes, className }: DragHandleProps) {
  return (
    <button
      type="button"
      className={cn(
        "h-5 w-5 flex items-center justify-center cursor-grab touch-none shrink-0",
        "opacity-0 group-hover:opacity-50 hover:!opacity-100 transition-opacity",
        className
      )}
      {...listeners}
      {...attributes}
    >
      <GripVertical className="h-3 w-3 text-muted-foreground" />
    </button>
  );
}
