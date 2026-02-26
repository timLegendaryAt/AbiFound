import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { WorkloadProject } from '@/hooks/useWorkloadProjects';
import { WorkloadTask } from '@/hooks/useWorkloadTasks';
import { WorkloadTaskGroup } from '@/hooks/useWorkloadTaskGroups';
import { TaskList } from './TaskList';
import { AddTaskInput } from './AddTaskInput';
import { Relationship } from '@/hooks/useRelationships';
import { CompanyMember } from '@/hooks/useCompanyMembers';

interface UngroupedTasksCardProps {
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
  hasGroups: boolean;
  isAddingGroup: boolean;
  newGroupName: string;
  onToggle: (taskId: string, completed: boolean) => void;
  onDelete: (taskId: string) => void;
  onToggleExpand: (taskId: string) => void;
  onSave: (taskId: string, updates: Partial<WorkloadTask>) => Promise<void> | void;
  onDetailsBlur?: (taskId: string, details: string, previousDetails: string | null) => void;
  onCreateTask: () => void;
  onStartAddGroup: () => void;
  onCancelAddGroup: () => void;
  onGroupNameChange: (name: string) => void;
  onCreateGroup: () => void;
}

export function UngroupedTasksCard({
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
  hasGroups,
  isAddingGroup,
  newGroupName,
  onToggle,
  onDelete,
  onToggleExpand,
  onSave,
  onDetailsBlur,
  onCreateTask,
  onStartAddGroup,
  onCancelAddGroup,
  onGroupNameChange,
  onCreateGroup,
}: UngroupedTasksCardProps) {
  return (
    <div className="flex flex-col">
      {/* Prominent +Group button */}
      {!isAddingGroup && (
        <Button
          variant="outline"
          className="w-full mb-2 border-dashed"
          onClick={onStartAddGroup}
        >
          <Plus className="h-4 w-4 mr-2" />
          Group
        </Button>
      )}

      {/* Header */}
      <div className="flex items-center gap-2 py-1.5 px-2 -mx-2">
        <h4 className="text-base font-semibold text-foreground">
          {hasGroups ? 'Ungrouped' : 'Tasks'}
        </h4>
        <span className="text-xs text-muted-foreground">{tasks.length}</span>
      </div>

      {/* Add group input */}
      {isAddingGroup && (
        <div className="flex items-center gap-2 py-2 pl-2">
          <Input
            value={newGroupName}
            onChange={(e) => onGroupNameChange(e.target.value)}
            placeholder="Group name..."
            className="h-7 text-sm flex-1"
            autoFocus
            onKeyDown={(e) => {
              if (e.key === 'Enter') onCreateGroup();
              if (e.key === 'Escape') onCancelAddGroup();
            }}
          />
          <Button size="sm" className="h-7 text-xs" onClick={onCreateGroup}>
            Add
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 text-xs"
            onClick={onCancelAddGroup}
          >
            Cancel
          </Button>
        </div>
      )}

      {/* Task list */}
      <div className="pl-2">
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
          groupId={null}
          onToggle={onToggle}
          onDelete={onDelete}
          onToggleExpand={onToggleExpand}
          onSave={onSave}
          onDetailsBlur={onDetailsBlur}
        />
        <AddTaskInput onAdd={onCreateTask} />
      </div>
    </div>
  );
}
