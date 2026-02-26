import { useState } from 'react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ChevronRight, Plus, Trash2, Layers } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Datapoint, useUpdateDatapoint, useDeleteDatapoint } from '@/hooks/useDatapoints';
import { DatapointItem } from './DatapointItem';
import { AddDatapointInput } from './AddDatapointInput';

interface DatapointSectionProps {
  section: Datapoint;
}

export function DatapointSection({ section }: DatapointSectionProps) {
  const [isOpen, setIsOpen] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(section.name);
  const [isAdding, setIsAdding] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  
  const updateDatapoint = useUpdateDatapoint();
  const deleteDatapoint = useDeleteDatapoint();

  const handleNameSave = () => {
    if (editName.trim() && editName !== section.name) {
      updateDatapoint.mutate({ id: section.id, name: editName.trim() });
    }
    setIsEditing(false);
  };

  const handleDelete = () => {
    deleteDatapoint.mutate(section.id);
  };

  return (
    <div className="border rounded-lg bg-card">
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <div 
          className="flex items-center gap-3 p-3 border-b hover:bg-muted/30 transition-colors"
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
        >
          <CollapsibleTrigger asChild>
            <Button variant="ghost" size="icon" className="h-8 w-8">
              <ChevronRight className={cn(
                "h-5 w-5 transition-transform",
                isOpen && "rotate-90"
              )} />
            </Button>
          </CollapsibleTrigger>

          <Layers className="h-4 w-4 text-muted-foreground" />

          {isEditing ? (
            <Input
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              onBlur={handleNameSave}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleNameSave();
                if (e.key === 'Escape') {
                  setEditName(section.name);
                  setIsEditing(false);
                }
              }}
              className="h-8 text-sm font-semibold flex-1"
              autoFocus
            />
          ) : (
            <span 
              className="text-sm font-semibold flex-1 cursor-pointer hover:text-primary"
              onClick={() => setIsEditing(true)}
            >
              {section.name}
            </span>
          )}

          <span className="text-xs text-muted-foreground">
            {section.children?.length || 0} items
          </span>

          <div className={cn(
            "flex items-center gap-1 transition-opacity",
            isHovered ? "opacity-100" : "opacity-0"
          )}>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => setIsAdding(true)}
            >
              <Plus className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-destructive hover:text-destructive"
              onClick={handleDelete}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <CollapsibleContent>
          <div className="p-3 space-y-1">
            {section.children?.map(child => (
              <DatapointItem key={child.id} datapoint={child} />
            ))}
            
            {section.children?.length === 0 && !isAdding && (
              <p className="text-sm text-muted-foreground text-center py-4">
                No items yet. Click + to add one.
              </p>
            )}

            {isAdding && (
              <AddDatapointInput
                parentId={section.id}
                level={1}
                onCancel={() => setIsAdding(false)}
                siblingCount={section.children?.length || 0}
              />
            )}
          </div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}
