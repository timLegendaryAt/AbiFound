import { useMemo } from 'react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { WorkloadProject } from '@/hooks/useWorkloadProjects';
import { WorkloadTask } from '@/hooks/useWorkloadTasks';
import { SearchResultItem } from './SearchResultItem';

interface SearchResultsProps {
  query: string;
  allProjects: WorkloadProject[];
  tasksByProject: Record<string, WorkloadTask[]>;
  onSelectTask: (projectId: string, taskId: string) => void;
}

export function SearchResults({ 
  query, 
  allProjects, 
  tasksByProject, 
  onSelectTask 
}: SearchResultsProps) {
  const matchingTasks = useMemo(() => {
    const q = query.toLowerCase();
    const results: { task: WorkloadTask; project: WorkloadProject }[] = [];
    
    for (const project of allProjects) {
      const tasks = tasksByProject[project.id] || [];
      for (const task of tasks) {
        if (
          task.title.toLowerCase().includes(q) ||
          (task.details && task.details.toLowerCase().includes(q))
        ) {
          results.push({ task, project });
        }
      }
    }
    return results;
  }, [query, allProjects, tasksByProject]);

  return (
    <div className="flex-1 flex flex-col">
      <div className="h-14 px-6 border-b flex items-center justify-between">
        <h2 className="font-semibold">Search Results</h2>
        <span className="text-sm text-muted-foreground">
          {matchingTasks.length} task{matchingTasks.length !== 1 ? 's' : ''} found
        </span>
      </div>
      <ScrollArea className="flex-1">
        <div className="p-4 space-y-2">
          {matchingTasks.length === 0 ? (
            <div className="text-center text-muted-foreground py-8">
              No tasks found matching "{query}"
            </div>
          ) : (
            matchingTasks.map(({ task, project }) => (
              <SearchResultItem
                key={task.id}
                task={task}
                projectName={project.name}
                onClick={() => onSelectTask(project.id, task.id)}
              />
            ))
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
