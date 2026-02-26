import { cn } from '@/lib/utils';
import { WorkloadProject } from '@/hooks/useWorkloadProjects';
interface ProjectItemProps {
  project: WorkloadProject;
  isSelected: boolean;
  taskCount?: {
    total: number;
    completed: number;
  };
  hasUnreadMentions?: boolean;
  onSelect: () => void;
}
export function ProjectItem({
  project,
  isSelected,
  taskCount,
  hasUnreadMentions = false,
  onSelect
}: ProjectItemProps) {
  return <div className={cn("flex items-center justify-between rounded-md cursor-pointer text-sm transition-colors relative px-[11px] py-[2px]", isSelected ? 'bg-sidebar-accent text-sidebar-accent-foreground font-medium' : 'text-sidebar-foreground hover:bg-sidebar-accent/50')} onClick={onSelect}>
      <span className="truncate">{project.name}</span>
      <div className="flex items-center gap-1.5 shrink-0 ml-1">
        {hasUnreadMentions && <span className="h-2 w-2 rounded-full bg-red-500" />}
        {taskCount && taskCount.total > 0 && <span className="text-xs text-muted-foreground">
            {taskCount.completed}/{taskCount.total}
          </span>}
      </div>
    </div>;
}