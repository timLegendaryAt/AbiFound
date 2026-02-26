import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Trash2, CalendarDays, Repeat, Link2, User, Bell, Tag } from 'lucide-react';
import { WorkloadTask } from '@/hooks/useWorkloadTasks';
import { WorkloadProject } from '@/hooks/useWorkloadProjects';
import { WorkloadTaskGroup } from '@/hooks/useWorkloadTaskGroups';
import { Relationship } from '@/hooks/useRelationships';
import { CompanyMember, getInitials } from '@/hooks/useCompanyMembers';
import { cn } from '@/lib/utils';
import { format, isPast, isToday, isFuture } from 'date-fns';
import { InlineTaskEditor } from './InlineTaskEditor';
interface TaskItemProps {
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
const priorityColors: Record<string, string> = {
  none: '',
  low: 'bg-muted-foreground',
  medium: 'bg-yellow-500',
  high: 'bg-orange-500',
  urgent: 'bg-destructive animate-pulse'
};
export function TaskItem({
  task,
  isExpanded,
  autoFocusTitle = false,
  projects,
  relationships,
  groups,
  members = [],
  currentProject,
  availableTags,
  hasUnreadMention = false,
  onToggle,
  onDelete,
  onToggleExpand,
  onSave,
  onDetailsBlur,
  relatedProjectName,
  relatedContactName,
  assignedMember
}: TaskItemProps) {
  const isOverdue = task.due_date && !task.completed && isPast(new Date(task.due_date)) && !isToday(new Date(task.due_date));
  const isDueToday = task.due_date && isToday(new Date(task.due_date));
  const hasUpcomingReminder = task.reminder_at && !task.reminder_sent && isFuture(new Date(task.reminder_at));
  return <div className={cn(isExpanded && "my-4 rounded-lg border shadow-sm bg-background")}>
      <div className={cn("group flex items-center gap-2 px-2 -mx-2 rounded hover:bg-muted/50 transition-colors cursor-pointer py-[3px]", isExpanded && "bg-muted/50 mx-0 px-3 rounded-t-lg rounded-b-none")} onClick={onToggleExpand}>
        <Checkbox checked={task.completed} onCheckedChange={checked => {
        onToggle(checked === true);
      }} onClick={e => e.stopPropagation()} className="shrink-0" />

        {!isExpanded && <>
            {task.priority_level && task.priority_level !== 'none' && <span className={cn('h-2 w-2 rounded-full shrink-0', priorityColors[task.priority_level])} />}

            <span className="relative">
              <span className={cn('text-sm truncate', task.completed && 'line-through text-muted-foreground')}>
                {task.title}
              </span>
              {hasUnreadMention && <span className="absolute -top-1 -right-2 h-2 w-2 rounded-full bg-red-500" />}
            </span>

            {task.repeat_type && task.repeat_type !== 'none' && <Repeat className="h-3 w-3 text-muted-foreground shrink-0" />}

            {relatedProjectName && <Badge variant="outline" className="text-xs px-1.5 py-0 h-5 gap-1 shrink-0">
                <Link2 className="h-2.5 w-2.5" />
                <span className="max-w-16 truncate">{relatedProjectName}</span>
              </Badge>}

            {relatedContactName && <Badge variant="outline" className="text-xs px-1.5 py-0 h-5 gap-1 shrink-0">
                <User className="h-2.5 w-2.5" />
                <span className="max-w-16 truncate">{relatedContactName}</span>
              </Badge>}

            {assignedMember && <Avatar className="h-5 w-5 shrink-0">
                <AvatarImage src={assignedMember.avatar_url || undefined} />
                <AvatarFallback className="text-[10px]">
                  {getInitials(assignedMember.full_name)}
                </AvatarFallback>
              </Avatar>}

            {hasUpcomingReminder && <Badge variant="secondary" className="text-xs px-1.5 py-0 h-5 gap-1 shrink-0">
                <Bell className="h-2.5 w-2.5" />
                {format(new Date(task.reminder_at!), 'MMM d')}
              </Badge>}

            {task.tags && task.tags.length > 0 && <Badge variant="outline" className="text-xs px-1.5 py-0 h-5 gap-1 shrink-0">
                <Tag className="h-2.5 w-2.5" />
                {task.tags.length === 1 ? task.tags[0] : `${task.tags.length} tags`}
              </Badge>}

            {task.due_date && <Badge variant={isOverdue ? 'destructive' : isDueToday ? 'default' : 'secondary'} className="text-xs px-1.5 py-0 h-5 gap-1 shrink-0">
                <CalendarDays className="h-2.5 w-2.5" />
                {format(new Date(task.due_date), 'MMM d')}
              </Badge>}

            <div className="flex-1" />

            <Button variant="ghost" size="icon" className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" onClick={e => {
          e.stopPropagation();
          onDelete();
        }}>
              <Trash2 className="h-3 w-3 text-muted-foreground" />
            </Button>
          </>}
      </div>

      <InlineTaskEditor task={task} isExpanded={isExpanded} autoFocusTitle={autoFocusTitle} projects={projects} relationships={relationships} groups={groups} members={members} currentProject={currentProject} availableTags={availableTags} onSave={onSave} onCollapse={onToggleExpand} onDetailsBlur={onDetailsBlur} />
    </div>;
}