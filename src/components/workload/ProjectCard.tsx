import { useState, useRef, useEffect, useCallback } from 'react';
import { Trash2, Settings, X } from 'lucide-react';
import { DndContext, closestCenter, DragEndEvent, DragOverEvent, pointerWithin, rectIntersection } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy, arrayMove } from '@dnd-kit/sortable';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { WorkloadProject, PriorityLabels, ViewMode } from '@/hooks/useWorkloadProjects';
import { useWorkloadTasks, WorkloadTask } from '@/hooks/useWorkloadTasks';
import { useWorkloadTaskGroups, WorkloadTaskGroup } from '@/hooks/useWorkloadTaskGroups';
import { useRelationships } from '@/hooks/useRelationships';
import { useCompanyMembers } from '@/hooks/useCompanyMembers';
import { useAllTags } from '@/hooks/useAllTags';
import { useMentionNotifications } from '@/hooks/useMentionNotifications';
import { useUnreadMentions } from '@/hooks/useUnreadMentions';
import { SortableTaskGroup } from './SortableTaskGroup';
import { UngroupedTasksCard } from './UngroupedTasksCard';
import { TaskGroupSettingsDialog } from './TaskGroupSettingsDialog';
import { ProjectSettingsDialog } from './ProjectSettingsDialog';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface ProjectCardProps {
  project: WorkloadProject;
  allProjects: WorkloadProject[];
  onDeleteProject: (projectId: string) => void;
  onUpdateProject: (projectId: string, updates: Partial<WorkloadProject>) => void;
  onClose: () => void;
}

export function ProjectCard({
  project,
  allProjects,
  onDeleteProject,
  onUpdateProject,
  onClose
}: ProjectCardProps) {
  // Always use the freshest project data from allProjects to avoid stale priority_labels
  const freshProject = allProjects.find(p => p.id === project.id) || project;
  const {
    tasks,
    createTask,
    toggleTask,
    deleteTask,
    updateTask,
    reorderTasks
  } = useWorkloadTasks(project.id);
  const {
    groups,
    createGroup,
    deleteGroup,
    updateGroup,
    reorderGroups
  } = useWorkloadTaskGroups(project.id);
  const {
    relationships
  } = useRelationships();
  const {
    data: members = []
  } = useCompanyMembers();
  const {
    data: availableTags = []
  } = useAllTags();
  const { processMentions } = useMentionNotifications();
  const { unreadTaskIds, markAsRead } = useUnreadMentions();
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [newTaskId, setNewTaskId] = useState<string | null>(null);

  // Title editing state
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [titleValue, setTitleValue] = useState(project.name);
  const titleInputRef = useRef<HTMLInputElement>(null);

  // Description editing state
  const [isEditingDescription, setIsEditingDescription] = useState(false);
  const [descriptionValue, setDescriptionValue] = useState(project.description || '');

  // Group management
  const [isAddingGroup, setIsAddingGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [settingsGroup, setSettingsGroup] = useState<WorkloadTaskGroup | null>(null);
  const [showProjectSettings, setShowProjectSettings] = useState(false);

  // Sync state when project changes
  useEffect(() => {
    setTitleValue(freshProject.name);
    setDescriptionValue(freshProject.description || '');
  }, [freshProject.id, freshProject.name, freshProject.description]);

  // Focus title input when editing starts
  useEffect(() => {
    if (isEditingTitle && titleInputRef.current) {
      titleInputRef.current.focus();
      titleInputRef.current.select();
    }
  }, [isEditingTitle]);
  const handleSaveTitle = () => {
    if (titleValue.trim()) {
      onUpdateProject(freshProject.id, {
        name: titleValue.trim()
      });
    } else {
      setTitleValue(freshProject.name);
    }
    setIsEditingTitle(false);
  };
  const handleSaveDescription = () => {
    onUpdateProject(freshProject.id, {
      description: descriptionValue.trim() || null
    });
    setIsEditingDescription(false);
  };
  const handleCreateTask = async (groupId?: string) => {
    try {
      const newTask = await createTask.mutateAsync({
        project_id: freshProject.id,
        title: '',
        group_id: groupId || null
      });
      setExpandedTaskId(newTask.id);
      setNewTaskId(newTask.id);
    } catch (error) {
      toast.error('Failed to create task');
    }
  };
  const handleToggleTask = async (taskId: string, completed: boolean) => {
    try {
      await toggleTask.mutateAsync({
        id: taskId,
        completed
      });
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
    const isExpanding = expandedTaskId !== taskId;
    setExpandedTaskId(isExpanding ? taskId : null);
    
    // Mark mention as read when task is expanded
    if (isExpanding && unreadTaskIds.has(taskId)) {
      markAsRead.mutate(taskId);
    }
    
    if (newTaskId) {
      setNewTaskId(null);
    }
  };
  const handleSaveTask = async (taskId: string, updates: Partial<WorkloadTask>) => {
    try {
      await updateTask.mutateAsync({
        id: taskId,
        ...updates
      });
      
      if (newTaskId === taskId) {
        setNewTaskId(null);
      }
    } catch (error) {
      toast.error('Failed to update task');
    }
  };
  
  // Handle details blur - process mentions when user clicks away from details field
  const handleDetailsBlur = async (taskId: string, newDetails: string, previousDetails: string | null) => {
    try {
      const currentTask = tasks.find(t => t.id === taskId);
      const taskTitle = currentTask?.title || 'Untitled task';
      
      // Process mentions if details changed
      if (newDetails !== previousDetails) {
        await processMentions(
          taskId,
          taskTitle,
          freshProject.name,
          newDetails,
          previousDetails
        );
      }
    } catch (error) {
      console.error('Failed to process mentions:', error);
    }
  };
  const handleCreateGroup = async () => {
    if (!newGroupName.trim()) return;
    try {
      await createGroup.mutateAsync({
        project_id: freshProject.id,
        name: newGroupName.trim()
      });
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
  const handleSaveGroupSettings = async (groupId: string, name: string, priorityLabels: PriorityLabels) => {
    try {
      await updateGroup.mutateAsync({
        id: groupId,
        name,
        priority_labels: priorityLabels
      } as any);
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
    onUpdateProject(freshProject.id, {
      priority_labels: settings.priority_labels,
      common_tags: settings.common_tags,
      view_mode: settings.view_mode
    } as any);
    toast.success('Project settings updated');
  };
  const statusColors: Record<string, string> = {
    active: 'bg-green-500/10 text-green-600 border-green-500/20',
    completed: 'bg-blue-500/10 text-blue-600 border-blue-500/20',
    on_hold: 'bg-yellow-500/10 text-yellow-600 border-yellow-500/20'
  };

  // Group tasks
  const ungroupedTasks = tasks.filter(t => !t.group_id);
  const tasksByGroup = groups.reduce((acc, group) => {
    acc[group.id] = tasks.filter(t => t.group_id === group.id);
    return acc;
  }, {} as Record<string, WorkloadTask[]>);

  // Handle drag end for both tasks and groups
  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;

    const activeData = active.data.current as { type: string; groupId?: string | null } | undefined;
    const overData = over.data.current as { type: string; groupId?: string | null } | undefined;
    
    if (!activeData) return;

    // Handle group reordering
    if (activeData.type === 'group' && over.id !== active.id) {
      const oldIndex = groups.findIndex(g => g.id === active.id);
      const newIndex = groups.findIndex(g => g.id === over.id);
      
      if (oldIndex !== -1 && newIndex !== -1) {
        const reordered = arrayMove(groups, oldIndex, newIndex);
        const updates = reordered.map((g, i) => ({ id: g.id, sort_order: i }));
        reorderGroups.mutate(updates);
      }
      return;
    }

    // Handle task reordering/moving
    if (activeData.type === 'task') {
      const activeTaskId = active.id as string;
      const activeTask = tasks.find(t => t.id === activeTaskId);
      if (!activeTask) return;

      // Determine target group
      let targetGroupId: string | null = null;
      
      if (overData?.type === 'container') {
        // Dropped on a container (group or ungrouped area)
        targetGroupId = overData.groupId ?? null;
      } else if (overData?.type === 'task') {
        // Dropped on another task - use that task's group
        const overTask = tasks.find(t => t.id === over.id);
        targetGroupId = overTask?.group_id ?? null;
      } else if (overData?.type === 'group') {
        // Dropped on a group header
        targetGroupId = over.id as string;
      }

      // Get tasks in target group
      const targetTasks = targetGroupId 
        ? tasks.filter(t => t.group_id === targetGroupId)
        : tasks.filter(t => !t.group_id);

      // Find positions
      const activeIndex = targetTasks.findIndex(t => t.id === activeTaskId);
      const overIndex = targetTasks.findIndex(t => t.id === over.id);

      // Calculate new order
      let reorderedTasks: WorkloadTask[];
      
      if (activeTask.group_id === targetGroupId) {
        // Same group - just reorder
        if (activeIndex !== -1 && overIndex !== -1 && activeIndex !== overIndex) {
          reorderedTasks = arrayMove(targetTasks, activeIndex, overIndex);
        } else {
          return;
        }
      } else {
        // Moving to different group
        const insertIndex = overIndex !== -1 ? overIndex : targetTasks.length;
        reorderedTasks = [...targetTasks.slice(0, insertIndex), activeTask, ...targetTasks.slice(insertIndex)];
      }

      // Build updates with new priorities and group assignment
      const updates = reorderedTasks.map((t, i) => ({
        id: t.id,
        priority: i,
        group_id: targetGroupId
      }));

      reorderTasks.mutate(updates);
    }
  }, [groups, tasks, reorderGroups, reorderTasks]);

  return <div className="h-full flex flex-col bg-background">
      <div className="group/header h-14 px-4 border-b flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          {isEditingTitle ? <Input ref={titleInputRef} value={titleValue} onChange={e => setTitleValue(e.target.value)} onBlur={handleSaveTitle} onKeyDown={e => {
          if (e.key === 'Enter') handleSaveTitle();
          if (e.key === 'Escape') {
            setTitleValue(freshProject.name);
            setIsEditingTitle(false);
          }
        }} className="h-7 font-semibold text-sm" /> : <h3 className="font-semibold cursor-pointer hover:text-primary transition-colors truncate text-lg" onClick={() => setIsEditingTitle(true)} title="Click to edit">
              {freshProject.name}
            </h3>}
          <Badge variant="outline" className={cn(statusColors[freshProject.status] || '', 'shrink-0 text-xs')}>
            {freshProject.status.replace('_', ' ')}
          </Badge>
        </div>
        <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover/header:opacity-100 transition-opacity text-4xl">
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setShowProjectSettings(true)}>
            <Settings className="h-3.5 w-3.5" />
          </Button>
          <Button variant="ghost" size="icon" className="h-7 w-7 hover:text-destructive" onClick={() => onDeleteProject(freshProject.id)}>
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-4 space-y-4">
          {/* Description */}
          <div>
            {isEditingDescription ? <Textarea value={descriptionValue} onChange={e => setDescriptionValue(e.target.value)} onBlur={handleSaveDescription} onKeyDown={e => {
            if (e.key === 'Escape') {
              setDescriptionValue(freshProject.description || '');
              setIsEditingDescription(false);
            }
          }} placeholder="Add a description..." className="min-h-[60px] text-sm" autoFocus /> : <p className={cn("text-sm cursor-pointer hover:bg-muted/50 rounded p-2 -m-2 transition-colors", !freshProject.description && "text-muted-foreground italic")} onClick={() => setIsEditingDescription(true)}>
                {freshProject.description || 'Add a description...'}
              </p>}
          </div>
          
          {/* Task Groups Grid with DndContext */}
          <DndContext onDragEnd={handleDragEnd} collisionDetection={closestCenter}>
            <div className={cn("grid gap-4", freshProject.view_mode === 'third' && 'grid-cols-3', freshProject.view_mode === 'half' && 'grid-cols-2', (!freshProject.view_mode || freshProject.view_mode === 'full') && 'grid-cols-1')}>
              <SortableContext items={groups.map(g => g.id)} strategy={verticalListSortingStrategy}>
                {groups.map(group => <SortableTaskGroup key={group.id} group={group} tasks={tasksByGroup[group.id] || []} projects={allProjects} relationships={relationships} groups={groups} members={members} currentProject={freshProject} availableTags={availableTags} expandedTaskId={expandedTaskId} newTaskId={newTaskId} unreadTaskIds={unreadTaskIds} onToggle={handleToggleTask} onDelete={handleDeleteTask} onToggleExpand={handleToggleExpand} onSave={handleSaveTask} onDetailsBlur={handleDetailsBlur} onCreateTask={handleCreateTask} onDeleteGroup={handleDeleteGroup} onOpenSettings={g => setSettingsGroup(g)} />)}
              </SortableContext>
              
              {/* Ungrouped Tasks Card */}
              <UngroupedTasksCard tasks={ungroupedTasks} projects={allProjects} relationships={relationships} groups={groups} members={members} currentProject={freshProject} availableTags={availableTags} expandedTaskId={expandedTaskId} newTaskId={newTaskId} unreadTaskIds={unreadTaskIds} hasGroups={groups.length > 0} isAddingGroup={isAddingGroup} newGroupName={newGroupName} onToggle={handleToggleTask} onDelete={handleDeleteTask} onToggleExpand={handleToggleExpand} onSave={handleSaveTask} onDetailsBlur={handleDetailsBlur} onCreateTask={() => handleCreateTask()} onStartAddGroup={() => setIsAddingGroup(true)} onCancelAddGroup={() => {
              setIsAddingGroup(false);
              setNewGroupName('');
            }} onGroupNameChange={setNewGroupName} onCreateGroup={handleCreateGroup} />
            </div>
          </DndContext>
        </div>
      </ScrollArea>
      
      <TaskGroupSettingsDialog group={settingsGroup} projectPriorityLabels={freshProject.priority_labels} open={!!settingsGroup} onOpenChange={open => !open && setSettingsGroup(null)} onSave={handleSaveGroupSettings} />
      
      <ProjectSettingsDialog project={freshProject} open={showProjectSettings} onOpenChange={setShowProjectSettings} onSave={handleSaveProjectSettings} />
    </div>;
}