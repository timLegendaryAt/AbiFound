import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, DragEndEvent } from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { FormElement, FormElementType } from '@/hooks/useForms';
import { FormElementItem } from './FormElementItem';
import { FormElementEditor } from './FormElementEditor';
import { AddElementPopover } from './AddElementPopover';
import { ScrollArea } from '@/components/ui/scroll-area';

interface FormElementsSidebarProps {
  elements: FormElement[];
  selectedElement: FormElement | null;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onAdd: (type: FormElementType) => void;
  onReorder: (activeId: string, overId: string) => void;
  onDelete: (id: string) => void;
  onUpdateElement: (updates: Partial<Pick<FormElement, 'title' | 'description' | 'required' | 'settings'>>) => void;
}

export function FormElementsSidebar({
  elements,
  selectedElement,
  selectedId,
  onSelect,
  onAdd,
  onReorder,
  onDelete,
  onUpdateElement,
}: FormElementsSidebarProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      onReorder(active.id as string, over.id as string);
    }
  };

  return (
    <div className="w-72 border-r bg-background flex flex-col">
      <div className="p-3 border-b">
        <AddElementPopover onAdd={onAdd} />
      </div>
      
      <ScrollArea className="flex-1">
        <div className="p-2">
          {elements.length === 0 ? (
            <div className="text-center py-8 text-sm text-muted-foreground">
              No elements yet.
              <br />
              Click "Add Element" to start.
            </div>
          ) : (
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <SortableContext items={elements.map(e => e.id)} strategy={verticalListSortingStrategy}>
                <div className="space-y-1">
                  {elements.map((element, index) => (
                    <FormElementItem
                      key={element.id}
                      element={element}
                      index={index}
                      isSelected={selectedId === element.id}
                      onSelect={() => onSelect(element.id)}
                      onDelete={() => onDelete(element.id)}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          )}
        </div>
      </ScrollArea>

      {selectedElement && (
        <FormElementEditor element={selectedElement} onUpdate={onUpdateElement} />
      )}
    </div>
  );
}
