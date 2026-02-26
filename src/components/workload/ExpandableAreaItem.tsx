import { useState } from 'react';
import { ChevronRight, Lock, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { WorkloadArea } from '@/hooks/useWorkloadAreas';
import { WorkloadProject } from '@/hooks/useWorkloadProjects';
import { WorkloadTask } from '@/hooks/useWorkloadTasks';
import { ProjectItem } from './ProjectItem';
import { AreaIconPicker } from './AreaIconPicker';
import { cn } from '@/lib/utils';

interface ExpandableAreaItemProps {
  area: WorkloadArea;
  projects: WorkloadProject[];
  tasksByProject: Record<string, WorkloadTask[]>;
  selectedProjectIds: string[];
  unreadTaskIds?: Set<string>;
  onSelectProject: (projectId: string) => void;
  onAddProject: (areaId: string) => void;
  onDeleteArea: () => void;
  onUpdateIcon: (areaId: string, icon: string) => void;
  onUpdateColor: (areaId: string, color: string) => void;
}

export function ExpandableAreaItem({
  area,
  projects,
  tasksByProject,
  selectedProjectIds,
  unreadTaskIds = new Set(),
  onSelectProject,
  onAddProject,
  onDeleteArea,
  onUpdateIcon,
  onUpdateColor,
}: ExpandableAreaItemProps) {
  const storageKey = `workload-area-expanded-${area.id}`;
  const [isOpen, setIsOpen] = useState(() => {
    const saved = localStorage.getItem(storageKey);
    return saved === 'true';
  });

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open);
    localStorage.setItem(storageKey, String(open));
  };

  const getTaskCount = (projectId: string) => {
    const tasks = tasksByProject[projectId] || [];
    return {
      total: tasks.length,
      completed: tasks.filter((t) => t.completed).length,
    };
  };

  const projectHasUnreadMentions = (projectId: string) => {
    const tasks = tasksByProject[projectId] || [];
    return tasks.some(t => unreadTaskIds.has(t.id));
  };

  return (
    <Collapsible open={isOpen} onOpenChange={handleOpenChange}>
      <div className="group flex items-center gap-1 px-2 py-0.5 rounded-lg hover:bg-muted/50 transition-colors">
        <CollapsibleTrigger asChild>
          <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0">
            <ChevronRight
              className={cn(
                'h-4 w-4 transition-transform duration-200',
                isOpen && 'rotate-90'
              )}
            />
          </Button>
        </CollapsibleTrigger>

        <AreaIconPicker
          value={area.icon}
          color={area.color || '#6366f1'}
          onIconChange={(icon) => onUpdateIcon(area.id, icon)}
          onColorChange={(color) => onUpdateColor(area.id, color)}
        />

        <span className="flex-1 text-sm font-medium truncate text-sidebar-foreground flex items-center gap-1">
          {area.name}
          {area.is_private && <Lock className="h-3 w-3 text-muted-foreground shrink-0" />}
        </span>

        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity"
          onClick={(e) => {
            e.stopPropagation();
            onAddProject(area.id);
          }}
        >
          <Plus className="h-3.5 w-3.5" />
        </Button>

        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
          onClick={(e) => {
            e.stopPropagation();
            onDeleteArea();
          }}
        >
          <Trash2 className="h-3 w-3 text-muted-foreground" />
        </Button>
      </div>

      <CollapsibleContent>
        <div className="ml-8 pl-3 border-l border-border/50 space-y-0.5 py-1">
          {projects.length === 0 ? (
            <div className="text-xs text-muted-foreground py-2 px-3">No projects</div>
          ) : (
            projects.map((project) => (
              <ProjectItem
                key={project.id}
                project={project}
                isSelected={selectedProjectIds.includes(project.id)}
                taskCount={getTaskCount(project.id)}
                hasUnreadMentions={projectHasUnreadMentions(project.id)}
                onSelect={() => onSelectProject(project.id)}
              />
            ))
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
