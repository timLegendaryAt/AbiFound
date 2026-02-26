import { ScrollArea } from '@/components/ui/scroll-area';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { WorkloadArea } from '@/hooks/useWorkloadAreas';
import { WorkloadProject } from '@/hooks/useWorkloadProjects';
import { WorkloadTask } from '@/hooks/useWorkloadTasks';
import { useUnreadMentions } from '@/hooks/useUnreadMentions';
import { useUnreadAssignments } from '@/hooks/useUnreadAssignments';
import { Layers, FolderKanban, CheckSquare, Clock, AtSign, UserCircle } from 'lucide-react';

interface WorkloadOverviewProps {
  areas: WorkloadArea[];
  projectsByArea: Record<string, WorkloadProject[]>;
  tasksByProject: Record<string, WorkloadTask[]>;
  unreadTaskIds?: Set<string>;
  currentUserId?: string;
  onSelectProject?: (projectId: string) => void;
}

export function WorkloadOverview({
  areas,
  projectsByArea,
  tasksByProject,
  unreadTaskIds,
  currentUserId,
  onSelectProject,
}: WorkloadOverviewProps) {
  const allProjects = Object.values(projectsByArea).flat();
  const allTasks = Object.values(tasksByProject).flat();
  const completedTasks = allTasks.filter((t) => t.completed);
  const pendingTasks = allTasks.filter((t) => !t.completed);
  const overdueTasks = pendingTasks.filter(
    (t) => t.due_date && new Date(t.due_date) < new Date()
  );

  // Get mark as read mutations
  const { markAsRead: markMentionAsRead } = useUnreadMentions();
  const { markAsRead: markAssignmentAsRead, unreadAssignmentTaskIds } = useUnreadAssignments();

  // Tasks with unread mentions
  const mentionedTasks = allTasks.filter((t) => unreadTaskIds?.has(t.id));

  // Tasks assigned to current user (not completed) with unread status
  const assignedTasks = allTasks.filter(
    (t) => t.assigned_to === currentUserId && !t.completed && unreadAssignmentTaskIds?.has(t.id)
  );

  // Helper to get project name from task
  const getProjectName = (task: WorkloadTask) => {
    const project = allProjects.find((p) => p.id === task.project_id);
    return project?.name ?? 'Unknown';
  };

  // Handle clicking on a mentioned task
  const handleMentionedTaskClick = (task: WorkloadTask) => {
    markMentionAsRead.mutate(task.id);
    onSelectProject?.(task.project_id);
  };

  // Handle clicking on an assigned task
  const handleAssignedTaskClick = (task: WorkloadTask) => {
    markAssignmentAsRead.mutate(task.id);
    onSelectProject?.(task.project_id);
  };

  const stats = [
    {
      label: 'Areas',
      value: areas.length,
      icon: Layers,
      color: 'text-primary',
    },
    {
      label: 'Projects',
      value: allProjects.length,
      icon: FolderKanban,
      color: 'text-blue-500',
    },
    {
      label: 'Tasks Completed',
      value: `${completedTasks.length}/${allTasks.length}`,
      icon: CheckSquare,
      color: 'text-green-500',
    },
    {
      label: 'Overdue',
      value: overdueTasks.length,
      icon: Clock,
      color: overdueTasks.length > 0 ? 'text-destructive' : 'text-muted-foreground',
    },
  ];

  return (
    <div className="flex-1 flex flex-col">
      <div className="h-14 px-6 border-b flex items-center">
        <h2 className="font-semibold">Overview</h2>
      </div>
      <ScrollArea className="flex-1">
        <div className="p-6 space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {stats.map((stat) => (
              <Card key={stat.label}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                    <stat.icon className={`h-4 w-4 ${stat.color}`} />
                    {stat.label}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold">{stat.value}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Mentions Section */}
          {mentionedTasks.length > 0 && (
            <Card className="border-primary/50">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <AtSign className="h-4 w-4 text-primary" />
                  <span>Mentions</span>
                  <Badge variant="secondary" className="ml-auto">
                    {mentionedTasks.length} unread
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {mentionedTasks.slice(0, 5).map((task) => (
                  <div
                    key={task.id}
                    onClick={() => handleMentionedTaskClick(task)}
                    className="flex items-center justify-between text-sm cursor-pointer hover:bg-muted/50 rounded px-2 py-1 -mx-2"
                  >
                    <span className="flex items-center gap-2 truncate">
                      <span className="h-2 w-2 rounded-full bg-destructive shrink-0" />
                      <span className="truncate">{task.title}</span>
                    </span>
                    <span className="text-xs text-muted-foreground shrink-0 ml-2">
                      {getProjectName(task)}
                    </span>
                  </div>
                ))}
                {mentionedTasks.length > 5 && (
                  <p className="text-xs text-muted-foreground">
                    +{mentionedTasks.length - 5} more
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          {/* Assigned to You Section */}
          {assignedTasks.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <UserCircle className="h-4 w-4 text-blue-500" />
                  <span>Assigned to You</span>
                  <Badge variant="secondary" className="ml-auto">
                    {assignedTasks.length} tasks
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {assignedTasks.slice(0, 5).map((task) => (
                  <div
                    key={task.id}
                    onClick={() => handleAssignedTaskClick(task)}
                    className="flex items-center justify-between text-sm cursor-pointer hover:bg-muted/50 rounded px-2 py-1 -mx-2"
                  >
                    <span className="truncate">{task.title}</span>
                    <span className="text-xs text-muted-foreground shrink-0 ml-2">
                      {getProjectName(task)}
                    </span>
                  </div>
                ))}
                {assignedTasks.length > 5 && (
                  <p className="text-xs text-muted-foreground">
                    +{assignedTasks.length - 5} more
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          {overdueTasks.length > 0 && (
            <Card className="border-destructive/50">
              <CardHeader>
                <CardTitle className="text-sm font-medium text-destructive">
                  Overdue Tasks
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {overdueTasks.slice(0, 5).map((task) => (
                  <div
                    key={task.id}
                    onClick={() => onSelectProject?.(task.project_id)}
                    className="flex items-center justify-between text-sm cursor-pointer hover:bg-muted/50 rounded px-2 py-1 -mx-2"
                  >
                    <span className="truncate">{task.title}</span>
                    <span className="text-xs text-muted-foreground">
                      {task.due_date &&
                        new Date(task.due_date).toLocaleDateString()}
                    </span>
                  </div>
                ))}
                {overdueTasks.length > 5 && (
                  <p className="text-xs text-muted-foreground">
                    +{overdueTasks.length - 5} more
                  </p>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
