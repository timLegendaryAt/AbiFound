import { useState } from 'react';
import { Trash2, Settings, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { WorkloadProject } from '@/hooks/useWorkloadProjects';
import { WorkloadTask } from '@/hooks/useWorkloadTasks';
import { WorkloadTaskGroup } from '@/hooks/useWorkloadTaskGroups';
import { TaskList } from './TaskList';
import { AddTaskInput } from './AddTaskInput';
import { Relationship } from '@/hooks/useRelationships';
import { CompanyMember } from '@/hooks/useCompanyMembers';
import { DragHandle } from './DragHandle';
import { cn } from '@/lib/utils';

interface TaskGroupCardProps {
  group: WorkloadTaskGroup;
  tasks: WorkloadTask[];
  projects: WorkloadProject[];
  relationships: Relationship[];
  groups: WorkloadTaskGroup[];
  members: CompanyMember[];
  currentProject: WorkloadProject;
  availableTags: string[];
  expandedTaskId: string | null;
  newTaskId: string | null;
  unreadTaskIds?: Set<string>;
  onToggle: (taskId: string, completed: boolean) => void;
  onDelete: (taskId: string) => void;
  onToggleExpand: (taskId: string) => void;
  onSave: (taskId: string, updates: Partial<WorkloadTask>) => Promise<void> | void;
  onDetailsBlur?: (taskId: string, details: string, previousDetails: string | null) => void;
  onCreateTask: (groupId: string) => void;
  onDeleteGroup: (groupId: string) => void;
  onOpenSettings: (group: WorkloadTaskGroup) => void;
  dragHandleProps?: {
    listeners?: React.HTMLAttributes<HTMLButtonElement>;
    attributes?: React.HTMLAttributes<HTMLButtonElement>;
  };
}

export function TaskGroupCard({
  group,
  tasks,
  projects,
  relationships,
  groups,
  members,
  currentProject,
  availableTags,
  expandedTaskId,
  newTaskId,
  unreadTaskIds = new Set(),
  onToggle,
  onDelete,
  onToggleExpand,
  onSave,
  onDetailsBlur,
  onCreateTask,
  onDeleteGroup,
  onOpenSettings,
  dragHandleProps
}: TaskGroupCardProps) {
  const [isOpen, setIsOpen] = useState(true);

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen} className="flex flex-col">
      {/* Header - no border/background, hover reveals icons */}
      <div className="group/header flex items-center gap-2 py-1.5 px-2 -mx-2 rounded hover:bg-muted/30 transition-colors">
        {dragHandleProps && (
          <DragHandle 
            listeners={dragHandleProps.listeners} 
            attributes={dragHandleProps.attributes} 
          />
        )}
        <CollapsibleTrigger asChild>
          <Button variant="ghost" size="icon" className="h-5 w-5 shrink-0">
            <ChevronRight
              className={cn(
                'h-3 w-3 text-muted-foreground transition-transform duration-200',
                isOpen && 'rotate-90'
              )}
            />
          </Button>
        </CollapsibleTrigger>
        
        <h4 className="font-semibold text-foreground truncate text-2xl">{group.name}</h4>
        
        {/* Icons - hidden until hover, inline with title */}
        <Button variant="ghost" size="icon" className="h-5 w-5 shrink-0 opacity-0 group-hover/header:opacity-100 transition-opacity" onClick={() => onOpenSettings(group)}>
          <Settings className="h-3 w-3" />
        </Button>
        <Button variant="ghost" size="icon" className="h-5 w-5 shrink-0 opacity-0 group-hover/header:opacity-100 transition-opacity hover:text-destructive" onClick={() => onDeleteGroup(group.id)}>
          <Trash2 className="h-3 w-3" />
        </Button>
      </div>

      {/* Task list */}
      <CollapsibleContent className="pl-2">
        <TaskList
          tasks={tasks}
          projects={projects}
          relationships={relationships}
          groups={groups}
          members={members}
          currentProject={currentProject}
          availableTags={availableTags}
          expandedTaskId={expandedTaskId}
          newTaskId={newTaskId}
          unreadTaskIds={unreadTaskIds}
          groupId={group.id}
          onToggle={onToggle}
          onDelete={onDelete}
          onToggleExpand={onToggleExpand}
          onSave={onSave}
          onDetailsBlur={onDetailsBlur}
        />
        <AddTaskInput onAdd={() => onCreateTask(group.id)} />
      </CollapsibleContent>
    </Collapsible>
  );
}