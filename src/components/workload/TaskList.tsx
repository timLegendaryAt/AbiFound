import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { WorkloadTask } from '@/hooks/useWorkloadTasks';
import { WorkloadProject } from '@/hooks/useWorkloadProjects';
import { WorkloadTaskGroup } from '@/hooks/useWorkloadTaskGroups';
import { Relationship } from '@/hooks/useRelationships';
import { CompanyMember } from '@/hooks/useCompanyMembers';
import { SortableTaskItem } from './SortableTaskItem';

interface TaskListProps {
  tasks: WorkloadTask[];
  projects: WorkloadProject[];
  relationships: Relationship[];
  groups: WorkloadTaskGroup[];
  members?: CompanyMember[];
  currentProject?: WorkloadProject;
  availableTags?: string[];
  expandedTaskId: string | null;
  newTaskId: string | null;
  unreadTaskIds?: Set<string>;
  groupId?: string | null;
  onToggle: (taskId: string, completed: boolean) => void;
  onDelete: (taskId: string) => void;
  onToggleExpand: (taskId: string) => void;
  onSave: (taskId: string, updates: Partial<WorkloadTask>) => Promise<void> | void;
  onDetailsBlur?: (taskId: string, details: string, previousDetails: string | null) => void;
}

export function TaskList({
  tasks,
  projects,
  relationships,
  groups,
  members = [],
  currentProject,
  availableTags,
  expandedTaskId,
  newTaskId,
  unreadTaskIds = new Set(),
  groupId,
  onToggle,
  onDelete,
  onToggleExpand,
  onSave,
  onDetailsBlur,
}: TaskListProps) {
  // Make this a drop target for tasks
  const droppableId = groupId ?? 'ungrouped';
  const { setNodeRef, isOver } = useDroppable({
    id: droppableId,
    data: { type: 'container', groupId: groupId ?? null }
  });

  const getProjectName = (id: string | null) =>
    id ? projects.find((p) => p.id === id)?.name : undefined;

  const getContactName = (id: string | null) =>
    id ? relationships.find((r) => r.id === id)?.name : undefined;

  const getMember = (id: string | null) =>
    id ? members.find((m) => m.user_id === id) : undefined;

  return (
    <SortableContext 
      items={tasks.map(t => t.id)} 
      strategy={verticalListSortingStrategy}
    >
      <div 
        ref={setNodeRef}
        className={`space-y-1 min-h-[32px] rounded transition-colors ${isOver ? 'bg-muted/50' : ''}`}
      >
        {tasks.length === 0 ? (
          <p className="text-sm text-muted-foreground py-2">No tasks yet</p>
        ) : (
          tasks.map((task) => (
            <SortableTaskItem
              key={task.id}
              task={task}
              isExpanded={expandedTaskId === task.id}
              autoFocusTitle={newTaskId === task.id}
              projects={projects}
              relationships={relationships}
              groups={groups}
              members={members}
              currentProject={currentProject}
              availableTags={availableTags}
              hasUnreadMention={unreadTaskIds.has(task.id)}
              onToggle={(completed) => onToggle(task.id, completed)}
              onDelete={() => onDelete(task.id)}
              onToggleExpand={() => onToggleExpand(task.id)}
              onSave={(updates) => onSave(task.id, updates)}
              onDetailsBlur={onDetailsBlur ? (details, prev) => onDetailsBlur(task.id, details, prev) : undefined}
              relatedProjectName={getProjectName(task.related_project_id)}
              relatedContactName={getContactName(task.related_relationship_id)}
              assignedMember={getMember(task.assigned_to)}
            />
          ))
        )}
      </div>
    </SortableContext>
  );
}
