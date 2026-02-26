import { useState } from 'react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ChevronRight, Plus, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Datapoint, useUpdateDatapoint, useDeleteDatapoint } from '@/hooks/useDatapoints';
import { AddDatapointInput } from './AddDatapointInput';

interface DatapointItemProps {
  datapoint: Datapoint;
}

export function DatapointItem({ datapoint }: DatapointItemProps) {
  const [isOpen, setIsOpen] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(datapoint.name);
  const [isAdding, setIsAdding] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  
  const updateDatapoint = useUpdateDatapoint();
  const deleteDatapoint = useDeleteDatapoint();

  const hasChildren = datapoint.children && datapoint.children.length > 0;
  const canAddChildren = datapoint.level < 3;
  const indentClass = `ml-${datapoint.level * 4}`;

  const handleNameSave = () => {
    if (editName.trim() && editName !== datapoint.name) {
      updateDatapoint.mutate({ id: datapoint.id, name: editName.trim() });
    }
    setIsEditing(false);
  };

  const handleDelete = () => {
    deleteDatapoint.mutate(datapoint.id);
  };

  return (
    <div className={cn("border-l-2 border-transparent hover:border-primary/20", indentClass)}>
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <div 
          className="flex items-center gap-2 py-1.5 px-2 rounded-md hover:bg-muted/50 group"
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
        >
          {hasChildren || canAddChildren ? (
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="icon" className="h-6 w-6 p-0">
                <ChevronRight className={cn(
                  "h-4 w-4 transition-transform",
                  isOpen && "rotate-90"
                )} />
              </Button>
            </CollapsibleTrigger>
          ) : (
            <div className="w-6" />
          )}

          {isEditing ? (
            <Input
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              onBlur={handleNameSave}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleNameSave();
                if (e.key === 'Escape') {
                  setEditName(datapoint.name);
                  setIsEditing(false);
                }
              }}
              className="h-7 text-sm flex-1"
              autoFocus
            />
          ) : (
          <span 
            className="text-sm font-medium flex-1 cursor-pointer hover:text-primary"
            onClick={() => setIsEditing(true)}
          >
            {datapoint.name}
          </span>
          )}

          <div className={cn(
            "flex items-center gap-1 transition-opacity",
            isHovered ? "opacity-100" : "opacity-0"
          )}>
            {canAddChildren && (
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6"
                onClick={() => setIsAdding(true)}
              >
                <Plus className="h-3.5 w-3.5" />
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6 text-destructive hover:text-destructive"
              onClick={handleDelete}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        <CollapsibleContent>
          <div className="ml-4">
            {datapoint.children?.map(child => (
              <DatapointItem key={child.id} datapoint={child} />
            ))}
            
            {isAdding && (
              <div className="ml-6 mt-1">
                <AddDatapointInput
                  parentId={datapoint.id}
                  level={datapoint.level + 1}
                  onCancel={() => setIsAdding(false)}
                  siblingCount={datapoint.children?.length || 0}
                />
              </div>
            )}
          </div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}
