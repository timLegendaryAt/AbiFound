import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { WorkloadProject } from '@/hooks/useWorkloadProjects';
import { WorkloadTask } from '@/hooks/useWorkloadTasks';
import { WorkloadTaskGroup } from '@/hooks/useWorkloadTaskGroups';
import { Relationship } from '@/hooks/useRelationships';
import { CompanyMember } from '@/hooks/useCompanyMembers';
import { TaskGroupCard } from './TaskGroupCard';

interface SortableTaskGroupProps {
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
}

export function SortableTaskGroup({ group, ...props }: SortableTaskGroupProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ 
    id: group.id,
    data: { type: 'group' }
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 1 : 0,
  };

  return (
    <div ref={setNodeRef} style={style}>
      <TaskGroupCard 
        group={group} 
        {...props}
        dragHandleProps={{ listeners, attributes }}
      />
    </div>
  );
}
