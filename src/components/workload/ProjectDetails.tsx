import { useState, useRef, useEffect } from 'react';
import { Trash2, FolderOpen, Plus, ChevronDown, ChevronRight, Settings } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { WorkloadProject, PriorityLabels, ViewMode } from '@/hooks/useWorkloadProjects';
import { useWorkloadTasks, WorkloadTask } from '@/hooks/useWorkloadTasks';
import { useWorkloadTaskGroups, WorkloadTaskGroup } from '@/hooks/useWorkloadTaskGroups';
import { useRelationships } from '@/hooks/useRelationships';
import { useCompanyMembers } from '@/hooks/useCompanyMembers';
import { useAllTags } from '@/hooks/useAllTags';
import { TaskList } from './TaskList';
import { AddTaskInput } from './AddTaskInput';
import { TaskGroupSettingsDialog } from './TaskGroupSettingsDialog';
import { ProjectSettingsDialog } from './ProjectSettingsDialog';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface ProjectDetailsProps {
  project: WorkloadProject | null;
  allProjects: WorkloadProject[];
  onDeleteProject: (projectId: string) => void;
  onUpdateProject: (projectId: string, updates: Partial<WorkloadProject>) => void;
}

export function ProjectDetails({ project, allProjects, onDeleteProject, onUpdateProject }: ProjectDetailsProps) {
  const { tasks, createTask, toggleTask, deleteTask, updateTask } = useWorkloadTasks(project?.id || null);
  const { groups, createGroup, deleteGroup, updateGroup } = useWorkloadTaskGroups(project?.id || null);
  const { relationships } = useRelationships();
  const { data: members = [] } = useCompanyMembers();
  const { data: availableTags = [] } = useAllTags();
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [newTaskId, setNewTaskId] = useState<string | null>(null);
  
  // Title editing state
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [titleValue, setTitleValue] = useState(project?.name || '');
  const titleInputRef = useRef<HTMLInputElement>(null);
  
  // Description editing state
  const [isEditingDescription, setIsEditingDescription] = useState(false);
  const [descriptionValue, setDescriptionValue] = useState(project?.description || '');
  
  // Group management
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());
  const [isAddingGroup, setIsAddingGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [settingsGroup, setSettingsGroup] = useState<WorkloadTaskGroup | null>(null);
  const [showProjectSettings, setShowProjectSettings] = useState(false);
  
  // Sync state when project changes
  useEffect(() => {
    setTitleValue(project?.name || '');
    setDescriptionValue(project?.description || '');
  }, [project?.id, project?.name, project?.description]);
  
  // Focus title input when editing starts
  useEffect(() => {
    if (isEditingTitle && titleInputRef.current) {
      titleInputRef.current.focus();
      titleInputRef.current.select();
    }
  }, [isEditingTitle]);

  const handleSaveTitle = () => {
    if (project && titleValue.trim()) {
      onUpdateProject(project.id, { name: titleValue.trim() });
    } else {
      setTitleValue(project?.name || '');
    }
    setIsEditingTitle(false);
  };
  
  const handleSaveDescription = () => {
    if (project) {
      onUpdateProject(project.id, { description: descriptionValue.trim() || null });
    }
    setIsEditingDescription(false);
  };

  const handleCreateTask = async (groupId?: string) => {
    if (!project) return;
    try {
      const newTask = await createTask.mutateAsync({ 
        project_id: project.id, 
        title: '',
        group_id: groupId || null,
      });
      setExpandedTaskId(newTask.id);
      setNewTaskId(newTask.id);
    } catch (error) {
      toast.error('Failed to create task');
    }
  };

  const handleToggleTask = async (taskId: string, completed: boolean) => {
    try {
      await toggleTask.mutateAsync({ id: taskId, completed });
    } catch (error) {
      toast.error('Failed to update task');
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    try {
      await deleteTask.mutateAsync(taskId);
      if (expandedTaskId === taskId) {
        setExpandedTaskId(null);
      }
    } catch (error) {
      toast.error('Failed to delete task');
    }
  };

  const handleToggleExpand = (taskId: string) => {
    setExpandedTaskId(expandedTaskId === taskId ? null : taskId);
    if (newTaskId) {
      setNewTaskId(null);
    }
  };

  const handleSaveTask = async (taskId: string, updates: Partial<WorkloadTask>) => {
    try {
      await updateTask.mutateAsync({ id: taskId, ...updates });
      if (newTaskId === taskId) {
        setNewTaskId(null);
      }
    } catch (error) {
      toast.error('Failed to update task');
    }
  };
  
  const handleCreateGroup = async () => {
    if (!project || !newGroupName.trim()) return;
    try {
      await createGroup.mutateAsync({ project_id: project.id, name: newGroupName.trim() });
      setNewGroupName('');
      setIsAddingGroup(false);
    } catch (error) {
      toast.error('Failed to create group');
    }
  };
  
  const handleDeleteGroup = async (groupId: string) => {
    try {
      await deleteGroup.mutateAsync(groupId);
    } catch (error) {
      toast.error('Failed to delete group');
    }
  };
  
  const toggleGroupCollapse = (groupId: string) => {
    setCollapsedGroups(prev => {
      const next = new Set(prev);
      if (next.has(groupId)) {
        next.delete(groupId);
      } else {
        next.add(groupId);
      }
      return next;
    });
  };

  const handleSaveGroupSettings = async (groupId: string, name: string, priorityLabels: PriorityLabels) => {
    try {
      await updateGroup.mutateAsync({ id: groupId, name, priority_labels: priorityLabels } as any);
      toast.success('Group settings updated');
    } catch (error) {
      toast.error('Failed to update group settings');
    }
  };

  const handleSaveProjectSettings = (settings: {
    priority_labels: PriorityLabels;
    common_tags: string[];
    view_mode: ViewMode;
  }) => {
    if (project) {
      onUpdateProject(project.id, {
        priority_labels: settings.priority_labels,
        common_tags: settings.common_tags,
        view_mode: settings.view_mode,
      } as any);
      toast.success('Project settings updated');
    }
  };

  if (!project) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-4 text-muted-foreground">
        <FolderOpen className="h-16 w-16" />
        <div className="text-center">
          <h2 className="text-xl font-semibold text-foreground mb-2">No Project Selected</h2>
          <p className="text-sm">Select a project to view details and tasks</p>
        </div>
      </div>
    );
  }

  const statusColors: Record<string, string> = {
    active: 'bg-green-500/10 text-green-600 border-green-500/20',
    completed: 'bg-blue-500/10 text-blue-600 border-blue-500/20',
    on_hold: 'bg-yellow-500/10 text-yellow-600 border-yellow-500/20',
  };
  
  // Group tasks
  const ungroupedTasks = tasks.filter(t => !t.group_id);
  const tasksByGroup = groups.reduce((acc, group) => {
    acc[group.id] = tasks.filter(t => t.group_id === group.id);
    return acc;
  }, {} as Record<string, WorkloadTask[]>);

  return (
    <div className="flex-1 flex flex-col">
      <div className="h-14 px-6 border-b flex items-center justify-between">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          {isEditingTitle ? (
            <Input
              ref={titleInputRef}
              value={titleValue}
              onChange={(e) => setTitleValue(e.target.value)}
              onBlur={handleSaveTitle}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSaveTitle();
                if (e.key === 'Escape') {
                  setTitleValue(project.name);
                  setIsEditingTitle(false);
                }
              }}
              className="h-8 font-semibold text-base"
            />
          ) : (
            <h2 
              className="font-semibold cursor-pointer hover:text-primary transition-colors truncate"
              onClick={() => setIsEditingTitle(true)}
              title="Click to edit"
            >
              {project.name}
            </h2>
          )}
          <Badge variant="outline" className={cn(statusColors[project.status] || '', 'shrink-0')}>
            {project.status.replace('_', ' ')}
          </Badge>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 text-muted-foreground hover:text-foreground shrink-0"
          onClick={() => setShowProjectSettings(true)}
        >
          <Settings className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 text-muted-foreground hover:text-destructive shrink-0"
          onClick={() => onDeleteProject(project.id)}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-6 space-y-6">
          {/* Description */}
          <div>
            {isEditingDescription ? (
              <Textarea
                value={descriptionValue}
                onChange={(e) => setDescriptionValue(e.target.value)}
                onBlur={handleSaveDescription}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setDescriptionValue(project.description || '');
                    setIsEditingDescription(false);
                  }
                }}
                placeholder="Add a description..."
                className="min-h-[80px] text-sm"
                autoFocus
              />
            ) : (
              <p
                className={cn(
                  "text-sm cursor-pointer hover:bg-muted/50 rounded p-2 -m-2 transition-colors",
                  !project.description && "text-muted-foreground italic"
                )}
                onClick={() => setIsEditingDescription(true)}
              >
                {project.description || 'Add a description...'}
              </p>
            )}
          </div>
          
          {/* Task Groups */}
          {groups.map((group) => (
            <Collapsible
              key={group.id}
              open={!collapsedGroups.has(group.id)}
              onOpenChange={() => toggleGroupCollapse(group.id)}
            >
              <div className="group/header flex items-center gap-2 mb-2">
                <CollapsibleTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-6 w-6">
                    {collapsedGroups.has(group.id) ? (
                      <ChevronRight className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </Button>
                </CollapsibleTrigger>
                <h3 className="text-xl font-semibold text-foreground flex-1">{group.name}</h3>
                <span className="text-xs text-muted-foreground">
                  {tasksByGroup[group.id]?.length || 0} tasks
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 opacity-0 group-hover/header:opacity-100"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSettingsGroup(group);
                  }}
                >
                  <Settings className="h-3 w-3" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 opacity-0 group-hover/header:opacity-100 hover:text-destructive"
                  onClick={() => handleDeleteGroup(group.id)}
                >
                  <Trash2 className="h-3 w-3" />
                </Button>
              </div>
              <CollapsibleContent>
                <div className="pl-6 border-l-2 border-muted ml-3">
                  <TaskList
                    tasks={tasksByGroup[group.id] || []}
                    projects={allProjects}
                    relationships={relationships}
                    groups={groups}
                    members={members}
                    currentProject={project}
                    availableTags={availableTags}
                    expandedTaskId={expandedTaskId}
                    newTaskId={newTaskId}
                    onToggle={handleToggleTask}
                    onDelete={handleDeleteTask}
                    onToggleExpand={handleToggleExpand}
                    onSave={handleSaveTask}
                  />
                  <AddTaskInput onAdd={() => handleCreateTask(group.id)} />
                </div>
              </CollapsibleContent>
            </Collapsible>
          ))}
          
          {/* Ungrouped Tasks */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-medium text-muted-foreground">
                {groups.length > 0 ? 'Ungrouped Tasks' : 'Tasks'}
              </h3>
              {!isAddingGroup && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => setIsAddingGroup(true)}
                >
                  <Plus className="h-3 w-3 mr-1" />
                  Add Group
                </Button>
              )}
            </div>
            
            {isAddingGroup && (
              <div className="flex items-center gap-2 mb-3">
                <Input
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  placeholder="Group name..."
                  className="h-8 text-sm flex-1"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleCreateGroup();
                    if (e.key === 'Escape') {
                      setIsAddingGroup(false);
                      setNewGroupName('');
                    }
                  }}
                />
                <Button size="sm" className="h-8" onClick={handleCreateGroup}>
                  Add
                </Button>
                <Button 
                  size="sm" 
                  variant="ghost" 
                  className="h-8"
                  onClick={() => {
                    setIsAddingGroup(false);
                    setNewGroupName('');
                  }}
                >
                  Cancel
                </Button>
              </div>
            )}
            
            <TaskList
              tasks={ungroupedTasks}
              projects={allProjects}
              relationships={relationships}
              groups={groups}
              members={members}
              currentProject={project}
              availableTags={availableTags}
              expandedTaskId={expandedTaskId}
              newTaskId={newTaskId}
              onToggle={handleToggleTask}
              onDelete={handleDeleteTask}
              onToggleExpand={handleToggleExpand}
              onSave={handleSaveTask}
            />
            <AddTaskInput onAdd={() => handleCreateTask()} />
          </div>
        </div>
      </ScrollArea>
      
      <TaskGroupSettingsDialog
        group={settingsGroup}
        open={!!settingsGroup}
        onOpenChange={(open) => !open && setSettingsGroup(null)}
        onSave={handleSaveGroupSettings}
      />
      
      <ProjectSettingsDialog
        project={project}
        open={showProjectSettings}
        onOpenChange={setShowProjectSettings}
        onSave={handleSaveProjectSettings}
      />
    </div>
  );
}
