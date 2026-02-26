import { format } from 'date-fns';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { WorkloadTask } from '@/hooks/useWorkloadTasks';
import { cn } from '@/lib/utils';

const priorityColors: Record<string, string> = {
  low: 'bg-green-500',
  medium: 'bg-yellow-500',
  high: 'bg-orange-500',
  urgent: 'bg-red-500',
};

interface SearchResultItemProps {
  task: WorkloadTask;
  projectName: string;
  onClick: () => void;
}

export function SearchResultItem({ task, projectName, onClick }: SearchResultItemProps) {
  return (
    <div
      className="p-3 rounded-lg border hover:bg-muted/50 cursor-pointer transition-colors animate-in fade-in-0 duration-200"
      onClick={onClick}
    >
      <div className="flex items-center gap-2">
        <Checkbox checked={task.completed} disabled className="shrink-0" />
        <span className={cn("font-medium", task.completed && "line-through text-muted-foreground")}>
          {task.title}
        </span>
        {task.priority_level !== 'none' && (
          <span className={cn('h-2 w-2 rounded-full', priorityColors[task.priority_level])} />
        )}
      </div>
      {task.details && (
        <p className="text-sm text-muted-foreground mt-1 line-clamp-2 pl-6">
          {task.details}
        </p>
      )}
      <div className="flex items-center gap-2 mt-2 pl-6">
        <Badge variant="outline" className="text-xs">
          {projectName}
        </Badge>
        {task.due_date && (
          <Badge variant="secondary" className="text-xs">
            {format(new Date(task.due_date), 'MMM d')}
          </Badge>
        )}
      </div>
    </div>
  );
}
