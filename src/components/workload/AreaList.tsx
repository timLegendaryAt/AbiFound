import { LayoutDashboard, Search, UserCircle, Plus, ClipboardCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { WorkloadArea } from '@/hooks/useWorkloadAreas';
import { WorkloadProject } from '@/hooks/useWorkloadProjects';
import { WorkloadTask } from '@/hooks/useWorkloadTasks';
import { ExpandableAreaItem } from './ExpandableAreaItem';
import { cn } from '@/lib/utils';

interface AreaListProps {
  areas: WorkloadArea[];
  projectsByArea: Record<string, WorkloadProject[]>;
  tasksByProject: Record<string, WorkloadTask[]>;
  selectedProjectIds: string[];
  showOverview: boolean;
  showMyTasks: boolean;
  showApprovals: boolean;
  myTasksCount: number;
  approvalsCount: number;
  unreadTaskIds?: Set<string>;
  hasUnreadMentions?: boolean;
  hasUnreadAssignments?: boolean;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onSelectProject: (projectId: string) => void;
  onSelectOverview: () => void;
  onSelectMyTasks: () => void;
  onSelectApprovals: () => void;
  onAddArea: () => void;
  onAddProject: (areaId: string) => void;
  onDeleteArea: (areaId: string) => void;
  onUpdateIcon: (areaId: string, icon: string) => void;
  onUpdateColor: (areaId: string, color: string) => void;
}

export function AreaList({
  areas,
  projectsByArea,
  tasksByProject,
  selectedProjectIds,
  showOverview,
  showMyTasks,
  showApprovals,
  myTasksCount,
  approvalsCount,
  unreadTaskIds = new Set(),
  hasUnreadMentions = false,
  hasUnreadAssignments = false,
  searchQuery,
  onSearchChange,
  onSelectProject,
  onSelectOverview,
  onSelectMyTasks,
  onSelectApprovals,
  onAddArea,
  onAddProject,
  onDeleteArea,
  onUpdateIcon,
  onUpdateColor,
}: AreaListProps) {
  return (
    <div className="w-72 border-r flex flex-col h-full">
      <div className="p-4 border-b space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-lg">Workload</h2>
          <Button
            size="icon"
            variant="ghost"
            onClick={onAddArea}
          >
            <Plus className="h-5 w-5" />
          </Button>
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search tasks..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-9 rounded-full"
          />
        </div>
      </div>
      <ScrollArea className="flex-1">
        <div className="p-1">
          <div
            className={cn(
              'flex items-center gap-2 px-2 py-1 rounded-md text-sm cursor-pointer transition-colors',
              showOverview
                ? 'bg-sidebar-accent text-sidebar-accent-foreground font-medium'
                : 'text-sidebar-foreground hover:bg-sidebar-accent/50'
            )}
            onClick={onSelectOverview}
          >
            <LayoutDashboard className="h-3.5 w-3.5" />
            <span className="relative">
              Overview
              {(hasUnreadMentions || hasUnreadAssignments) && (
                <span className="absolute -top-1 -right-2 h-2 w-2 rounded-full bg-destructive" />
              )}
            </span>
          </div>

          <div
            className={cn(
              'flex items-center gap-2 px-2 py-1 rounded-md text-sm cursor-pointer transition-colors',
              showApprovals
                ? 'bg-sidebar-accent text-sidebar-accent-foreground font-medium'
                : 'text-sidebar-foreground hover:bg-sidebar-accent/50'
            )}
            onClick={onSelectApprovals}
          >
            <ClipboardCheck className="h-3.5 w-3.5" />
            <span>Approvals</span>
            {approvalsCount > 0 && (
              <Badge variant="secondary" className="ml-auto h-5 px-1.5 text-xs font-normal">
                {approvalsCount}
              </Badge>
            )}
          </div>

          <div
            className={cn(
              'flex items-center gap-2 px-2 py-1 rounded-md text-sm cursor-pointer transition-colors',
              showMyTasks
                ? 'bg-sidebar-accent text-sidebar-accent-foreground font-medium'
                : 'text-sidebar-foreground hover:bg-sidebar-accent/50'
            )}
            onClick={onSelectMyTasks}
          >
            <UserCircle className="h-3.5 w-3.5" />
            <span>My Tasks</span>
            {myTasksCount > 0 && (
              <Badge variant="secondary" className="ml-auto h-5 px-1.5 text-xs font-normal">
                {myTasksCount}
              </Badge>
            )}
          </div>

          {areas.map((area) => (
            <ExpandableAreaItem
              key={area.id}
              area={area}
              projects={projectsByArea[area.id] || []}
              tasksByProject={tasksByProject}
              selectedProjectIds={selectedProjectIds}
              unreadTaskIds={unreadTaskIds}
              onSelectProject={onSelectProject}
              onAddProject={onAddProject}
              onDeleteArea={() => onDeleteArea(area.id)}
              onUpdateIcon={onUpdateIcon}
              onUpdateColor={onUpdateColor}
            />
          ))}
        </div>
      </ScrollArea>
    </div>
  );
}
