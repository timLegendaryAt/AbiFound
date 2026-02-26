import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { WorkloadTask } from '@/hooks/useWorkloadTasks';
import { WorkloadProject } from '@/hooks/useWorkloadProjects';
import { WorkloadTaskGroup } from '@/hooks/useWorkloadTaskGroups';
import { Relationship } from '@/hooks/useRelationships';
import { CompanyMember } from '@/hooks/useCompanyMembers';
import { TaskItem } from './TaskItem';
import { DragHandle } from './DragHandle';

interface SortableTaskItemProps {
  task: WorkloadTask;
  isExpanded: boolean;
  autoFocusTitle?: boolean;
  projects: WorkloadProject[];
  relationships: Relationship[];
  groups: WorkloadTaskGroup[];
  members?: CompanyMember[];
  currentProject?: WorkloadProject;
  availableTags?: string[];
  hasUnreadMention?: boolean;
  onToggle: (completed: boolean) => void;
  onDelete: () => void;
  onToggleExpand: () => void;
  onSave: (updates: Partial<WorkloadTask>) => Promise<void> | void;
  onDetailsBlur?: (details: string, previousDetails: string | null) => void;
  relatedProjectName?: string;
  relatedContactName?: string;
  assignedMember?: CompanyMember;
}

export function SortableTaskItem({ task, ...props }: SortableTaskItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ 
    id: task.id,
    data: { type: 'task', groupId: task.group_id }
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 1 : 0,
  };

  return (
    <div ref={setNodeRef} style={style} className="group flex items-center gap-1">
      <DragHandle listeners={listeners} attributes={attributes} />
      <div className="flex-1 min-w-0">
        <TaskItem task={task} {...props} />
      </div>
    </div>
  );
}
