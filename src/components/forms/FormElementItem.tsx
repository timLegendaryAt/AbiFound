import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Lock, Trash2 } from 'lucide-react';

import { cn } from '@/lib/utils';
import { FormElement } from '@/hooks/useForms';
import { getElementConfig } from './formTypes';

interface FormElementItemProps {
  element: FormElement;
  index: number;
  isSelected: boolean;
  onSelect: () => void;
  onDelete: () => void;
}

export function FormElementItem({ element, index, isSelected, onSelect, onDelete }: FormElementItemProps) {
  const config = getElementConfig(element.type);
  const Icon = config?.icon;

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: element.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'group flex items-center gap-2 p-2 rounded-lg cursor-pointer transition-colors',
        isSelected ? 'bg-primary/10 border border-primary/20' : 'hover:bg-muted',
        isDragging && 'opacity-50 shadow-lg'
      )}
      onClick={onSelect}
    >
      <button
        className="touch-none cursor-grab active:cursor-grabbing p-1 rounded hover:bg-muted-foreground/10"
        {...attributes}
        {...listeners}
      >
        <GripVertical className="h-4 w-4 text-muted-foreground" />
      </button>
      
      <button
        className="flex h-6 w-6 items-center justify-center rounded hover:bg-destructive/10 transition-colors"
        onClick={(e) => {
          e.stopPropagation();
          onDelete();
        }}
      >
        <Trash2 className="h-3.5 w-3.5 text-muted-foreground hover:text-destructive transition-colors" />
      </button>
      
      {Icon && <Icon className="h-4 w-4 text-muted-foreground" />}
      
      <span className="flex-1 text-sm truncate">{element.title}</span>
      
      {element.required && (
        <Lock className="h-3 w-3 text-muted-foreground" />
      )}
    </div>
  );
}
