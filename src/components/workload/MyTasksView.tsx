import { useState, useMemo } from 'react';
import { format } from 'date-fns';
import { ChevronDown, ChevronRight, Calendar, ArrowRight } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { WorkloadTask } from '@/hooks/useWorkloadTasks';
import { WorkloadProject } from '@/hooks/useWorkloadProjects';
import { useWorkloadTasks } from '@/hooks/useWorkloadTasks';
import { cn } from '@/lib/utils';

interface MyTasksViewProps {
  tasksByProject: Record<string, WorkloadTask[]>;
  allProjects: WorkloadProject[];
  currentUserId: string;
  onSelectProject: (projectId: string) => void;
}

const priorityColors: Record<string, string> = {
  urgent: 'bg-destructive',
  high: 'bg-orange-500',
  medium: 'bg-yellow-500',
  low: 'bg-blue-500',
  none: 'bg-muted',
};

export function MyTasksView({
  tasksByProject,
  allProjects,
  currentUserId,
  onSelectProject,
}: MyTasksViewProps) {
  const [expandedProjects, setExpandedProjects] = useState<Set<string>>(new Set());

  // Get all tasks assigned to current user, grouped by project
  const myTasksByProject = useMemo(() => {
    const result: Record<string, WorkloadTask[]> = {};
    
    for (const [projectId, tasks] of Object.entries(tasksByProject)) {
      const myTasks = tasks.filter(task => task.assigned_to === currentUserId);
      if (myTasks.length > 0) {
        result[projectId] = myTasks;
      }
    }
    
    return result;
  }, [tasksByProject, currentUserId]);

  const projectsWithTasks = useMemo(() => {
    return allProjects.filter(p => myTasksByProject[p.id]?.length > 0);
  }, [allProjects, myTasksByProject]);

  const totalTasks = useMemo(() => {
    return Object.values(myTasksByProject).reduce((sum, tasks) => sum + tasks.length, 0);
  }, [myTasksByProject]);

  const incompleteTasks = useMemo(() => {
    return Object.values(myTasksByProject)
      .flat()
      .filter(task => !task.completed).length;
  }, [myTasksByProject]);

  // Auto-expand all projects initially
  useState(() => {
    setExpandedProjects(new Set(projectsWithTasks.map(p => p.id)));
  });

  const toggleProject = (projectId: string) => {
    setExpandedProjects(prev => {
      const next = new Set(prev);
      if (next.has(projectId)) {
        next.delete(projectId);
      } else {
        next.add(projectId);
      }
      return next;
    });
  };

  if (totalTasks === 0) {
    return (
      <div className="flex-1 flex flex-col">
        <div className="h-14 flex items-center px-6 border-b">
          <h1 className="text-2xl font-semibold">My Tasks</h1>
        </div>
        <div className="flex-1 flex items-center justify-center text-muted-foreground">
          <p>No tasks assigned to you</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col">
      <div className="h-14 flex items-center px-6 border-b gap-3">
        <h1 className="text-2xl font-semibold">My Tasks</h1>
        <Badge variant="secondary" className="font-normal">
          {incompleteTasks} remaining
        </Badge>
      </div>
      <ScrollArea className="flex-1">
        <div className="p-4 space-y-2">
          {projectsWithTasks.map(project => (
            <ProjectTaskGroup
              key={project.id}
              project={project}
              tasks={myTasksByProject[project.id] || []}
              isExpanded={expandedProjects.has(project.id)}
              onToggle={() => toggleProject(project.id)}
              onNavigateToProject={() => onSelectProject(project.id)}
            />
          ))}
        </div>
      </ScrollArea>
    </div>
  );
}

interface ProjectTaskGroupProps {
  project: WorkloadProject;
  tasks: WorkloadTask[];
  isExpanded: boolean;
  onToggle: () => void;
  onNavigateToProject: () => void;
}

function ProjectTaskGroup({
  project,
  tasks,
  isExpanded,
  onToggle,
  onNavigateToProject,
}: ProjectTaskGroupProps) {
  const { updateTask } = useWorkloadTasks(project.id);
  const incompleteTasks = tasks.filter(t => !t.completed).length;

  const handleToggleComplete = async (task: WorkloadTask) => {
    await updateTask.mutateAsync({
      id: task.id,
      completed: !task.completed,
    });
  };

  return (
    <Collapsible open={isExpanded} onOpenChange={onToggle}>
      <div className="rounded-lg border bg-card">
        <CollapsibleTrigger asChild>
          <button className="w-full flex items-center gap-2 p-3 hover:bg-accent/50 transition-colors text-left">
            {isExpanded ? (
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            ) : (
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            )}
            <span className="font-medium flex-1">{project.name}</span>
            <Badge variant="outline" className="font-normal">
              {incompleteTasks} / {tasks.length}
            </Badge>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-muted-foreground hover:text-foreground"
              onClick={(e) => {
                e.stopPropagation();
                onNavigateToProject();
              }}
            >
              <ArrowRight className="h-4 w-4" />
            </Button>
          </button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="border-t divide-y">
            {tasks.map(task => (
              <TaskRow
                key={task.id}
                task={task}
                onToggleComplete={() => handleToggleComplete(task)}
              />
            ))}
          </div>
        </CollapsibleContent>
      </div>
    </Collapsible>
  );
}

interface TaskRowProps {
  task: WorkloadTask;
  onToggleComplete: () => void;
}

function TaskRow({ task, onToggleComplete }: TaskRowProps) {
  return (
    <div className="flex items-center gap-3 px-4 py-2 hover:bg-accent/30 transition-colors">
      <Checkbox
        checked={task.completed}
        onCheckedChange={onToggleComplete}
        className="shrink-0"
      />
      <div
        className={cn(
          'h-2 w-2 rounded-full shrink-0',
          priorityColors[task.priority_level] || priorityColors.none
        )}
      />
      <span
        className={cn(
          'flex-1 text-sm',
          task.completed && 'line-through text-muted-foreground'
        )}
      >
        {task.title}
      </span>
      {task.due_date && (
        <span className="flex items-center gap-1 text-xs text-muted-foreground">
          <Calendar className="h-3 w-3" />
          {format(new Date(task.due_date), 'MMM d')}
        </span>
      )}
    </div>
  );
}
