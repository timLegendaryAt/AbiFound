import { useState, useEffect, useRef, useCallback } from 'react';
import { format } from 'date-fns';
import { CalendarDays, X, Bell, Flag, FolderOpen, User, Layers, UserPlus, Tag, Loader2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { TaskNotesTextarea } from './TaskNotesTextarea';
import { Calendar } from '@/components/ui/calendar';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Collapsible, CollapsibleContent } from '@/components/ui/collapsible';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { WorkloadTask, TaskPriority, TaskRepeat } from '@/hooks/useWorkloadTasks';
import { WorkloadProject } from '@/hooks/useWorkloadProjects';
import { WorkloadTaskGroup, PriorityLabels } from '@/hooks/useWorkloadTaskGroups';
import { Relationship } from '@/hooks/useRelationships';
import { CompanyMember, getInitials } from '@/hooks/useCompanyMembers';
import { cn } from '@/lib/utils';
import { TaskFieldButton, TaskFieldOption } from './TaskFieldButton';

interface InlineTaskEditorProps {
  task: WorkloadTask;
  isExpanded: boolean;
  projects: WorkloadProject[];
  relationships: Relationship[];
  groups: WorkloadTaskGroup[];
  members?: CompanyMember[];
  currentProject?: WorkloadProject;
  availableTags?: string[];
  onSave: (updates: Partial<WorkloadTask>) => Promise<void> | void;
  onCollapse: () => void;
  onDetailsBlur?: (details: string, previousDetails: string | null) => void;
  autoFocusTitle?: boolean;
}

const DEFAULT_PRIORITY_LABELS: PriorityLabels = {
  none: 'None',
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  urgent: 'Urgent',
};

const PRIORITY_COLORS: Record<TaskPriority, string> = {
  none: 'bg-muted',
  low: 'bg-muted-foreground',
  medium: 'bg-yellow-500',
  high: 'bg-orange-500',
  urgent: 'bg-destructive',
};

const REPEAT_OPTIONS: { value: TaskRepeat; label: string }[] = [
  { value: 'none', label: 'No repeat' },
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
];

export function InlineTaskEditor({
  task,
  isExpanded,
  projects,
  relationships,
  groups,
  members = [],
  currentProject,
  availableTags = [],
  onSave,
  onCollapse,
  onDetailsBlur,
  autoFocusTitle = false,
}: InlineTaskEditorProps) {
  const [title, setTitle] = useState(task.title);
  const [dueDate, setDueDate] = useState<Date | undefined>(
    task.due_date ? new Date(task.due_date) : undefined
  );
  const [priority, setPriority] = useState<TaskPriority>(task.priority_level || 'none');
  const [repeat, setRepeat] = useState<TaskRepeat>(task.repeat_type || 'none');
  const [relatedProjectId, setRelatedProjectId] = useState<string | null>(
    task.related_project_id
  );
  const [relatedContactId, setRelatedContactId] = useState<string | null>(
    task.related_relationship_id
  );
  const [groupId, setGroupId] = useState<string | null>(task.group_id || null);
  const [reminderAt, setReminderAt] = useState<Date | undefined>(
    task.reminder_at ? new Date(task.reminder_at) : undefined
  );
  const [details, setDetails] = useState<string>(task.details || '');
  const [assignedTo, setAssignedTo] = useState<string | null>(task.assigned_to || null);
  const [tags, setTags] = useState<string[]>(task.tags || []);
  const [tagInput, setTagInput] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  
  // Debounce timer ref
  const saveTimerRef = useRef<NodeJS.Timeout | null>(null);
  
  const currentGroup = groups.find(g => g.id === task.group_id);
  const priorityLabels = 
    currentGroup?.priority_labels || 
    currentProject?.priority_labels || 
    DEFAULT_PRIORITY_LABELS;

  // Track current task ID to detect task switches vs. refetches
  const currentTaskIdRef = useRef(task.id);

  useEffect(() => {
    const isNewTask = task.id !== currentTaskIdRef.current;
    currentTaskIdRef.current = task.id;

    setTitle(task.title);
    setDueDate(task.due_date ? new Date(task.due_date) : undefined);
    setPriority(task.priority_level || 'none');
    setRepeat(task.repeat_type || 'none');
    setRelatedProjectId(task.related_project_id);
    setRelatedContactId(task.related_relationship_id);
    setGroupId(task.group_id || null);
    setReminderAt(task.reminder_at ? new Date(task.reminder_at) : undefined);
    setAssignedTo(task.assigned_to || null);
    setTags(task.tags || []);
    setTagInput('');

    // Only reset details when switching to a different task
    if (isNewTask) {
      setDetails(task.details || '');
    }
  }, [task]);

  // Track if details have changed for unmount save
  const onSaveRef = useRef(onSave);
  
  // Keep refs updated
  useEffect(() => {
    onSaveRef.current = onSave;
  }, [onSave]);

  // Cleanup debounce timer on unmount
  useEffect(() => {
    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
    };
  }, []);
  
  // Save details when task is collapsed
  useEffect(() => {
    if (!isExpanded) {
      const currentDetails = details.trim() || null;
      const taskDetails = task.details || null;
      
      if (currentDetails !== taskDetails) {
        onSave({ details: currentDetails });
      }
    }
  }, [isExpanded]);

  // Build current updates object
  const getCurrentUpdates = useCallback((): Partial<WorkloadTask> => ({
    title: title.trim() || 'Untitled task',
    due_date: dueDate ? dueDate.toISOString() : null,
    priority_level: priority,
    repeat_type: repeat,
    related_project_id: relatedProjectId,
    related_relationship_id: relatedContactId,
    group_id: groupId,
    reminder_at: reminderAt ? reminderAt.toISOString() : null,
    reminder_sent: reminderAt ? false : task.reminder_sent,
    details: details.trim() || null,
    assigned_to: assignedTo,
    tags,
  }), [title, dueDate, priority, repeat, relatedProjectId, relatedContactId, groupId, reminderAt, details, assignedTo, tags, task.reminder_sent]);

  // Debounced auto-save
  const debouncedSave = useCallback((updates: Partial<WorkloadTask>) => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = setTimeout(async () => {
      setIsSaving(true);
      try {
        await onSave(updates);
      } finally {
        setIsSaving(false);
      }
    }, 500);
  }, [onSave]);

  // Auto-save when fields change (except title and details which save on blur)
  useEffect(() => {
    // Skip auto-save on initial render
    const currentDue = dueDate ? dueDate.toISOString() : null;
    const taskDue = task.due_date ? new Date(task.due_date).toISOString() : null;
    const currentReminder = reminderAt ? reminderAt.toISOString() : null;
    const taskReminder = task.reminder_at ? new Date(task.reminder_at).toISOString() : null;
    
    const hasChanges = 
      priority !== (task.priority_level || 'none') ||
      repeat !== (task.repeat_type || 'none') ||
      relatedProjectId !== task.related_project_id ||
      relatedContactId !== task.related_relationship_id ||
      groupId !== (task.group_id || null) ||
      assignedTo !== (task.assigned_to || null) ||
      currentDue !== taskDue ||
      currentReminder !== taskReminder ||
      JSON.stringify(tags) !== JSON.stringify(task.tags || []);
    
    if (hasChanges) {
      // Only send non-text fields; details and title have their own blur-based save paths
      debouncedSave({
        due_date: dueDate ? dueDate.toISOString() : null,
        priority_level: priority,
        repeat_type: repeat,
        related_project_id: relatedProjectId,
        related_relationship_id: relatedContactId,
        group_id: groupId,
        reminder_at: reminderAt ? reminderAt.toISOString() : null,
        reminder_sent: reminderAt ? false : task.reminder_sent,
        assigned_to: assignedTo,
        tags,
      });
    }
  }, [priority, repeat, relatedProjectId, relatedContactId, groupId, assignedTo, dueDate, reminderAt, tags]);

  // Handle title blur - save immediately
  const handleTitleBlur = useCallback(async () => {
    const trimmedTitle = title.trim() || 'Untitled task';
    if (trimmedTitle !== task.title) {
      setIsSaving(true);
      try {
        await onSave({ title: trimmedTitle });
      } finally {
        setIsSaving(false);
      }
    }
  }, [title, task.title, onSave, getCurrentUpdates]);

  // Handle details change - direct state update, no refs needed
  const handleDetailsChange = useCallback((value: string) => {
    setDetails(value);
  }, []);

  // Handle details blur - save immediately and trigger mention notifications
  const handleDetailsBlur = useCallback(async () => {
    // Cancel any pending debounced save to prevent it from overwriting
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
    }
    
    const currentDetails = details.trim() || null;
    const taskDetails = task.details || null;
    
    if (currentDetails !== taskDetails) {
      setIsSaving(true);
      try {
        await onSave({ details: currentDetails });
        onDetailsBlur?.(currentDetails || '', taskDetails);
      } finally {
        setIsSaving(false);
      }
    }
  }, [details, task.details, onSave, onDetailsBlur]);

  const addTag = (tag: string) => {
    const trimmed = tag.trim().toLowerCase();
    if (trimmed && !tags.includes(trimmed)) {
      setTags([...tags, trimmed]);
    }
    setTagInput('');
  };

  const removeTag = (tag: string) => {
    setTags(tags.filter(t => t !== tag));
  };

  const handleTitleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.currentTarget.blur();
      onCollapse();
    } else if (e.key === 'Escape') {
      setTitle(task.title);
      onCollapse();
    }
  };

  const selectedProject = projects.find(p => p.id === relatedProjectId);
  const selectedContact = relationships.find(r => r.id === relatedContactId);
  const selectedGroup = groups.find(g => g.id === groupId);
  const assignedMember = members.find(m => m.user_id === assignedTo);

  return (
    <Collapsible open={isExpanded}>
      <CollapsibleContent>
        <div className="space-y-4 py-5 px-4">
          {/* Title row */}
          <div className="flex items-center gap-3">
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={handleTitleKeyDown}
              onBlur={handleTitleBlur}
              placeholder="Task title..."
              className="flex-1 h-9 text-sm font-medium"
              autoFocus={autoFocusTitle}
            />
          </div>

          {/* Details/notes area */}
          <div>
            <TaskNotesTextarea
              value={details}
              onChange={handleDetailsChange}
              onBlur={handleDetailsBlur}
              placeholder="Add details or notes (optional)..."
            />

          </div>

            {/* Row 1: Due date, Reminder (with repeat), Priority */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Due Date */}
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className={cn(
                      'h-8 justify-start text-left font-normal',
                      !dueDate && 'text-muted-foreground'
                    )}
                  >
                    <CalendarDays className="mr-2 h-3.5 w-3.5" />
                    {dueDate ? format(dueDate, 'MMM d, yyyy') : 'Due date'}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0 z-50" align="start">
                  <Calendar
                    mode="single"
                    selected={dueDate}
                    onSelect={setDueDate}
                    initialFocus
                    className={cn("p-3 pointer-events-auto")}
                  />
                </PopoverContent>
              </Popover>

              {dueDate && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => setDueDate(undefined)}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              )}

              {/* Reminder with Repeat inside */}
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className={cn(
                      'h-8 justify-start text-left font-normal',
                      !reminderAt && 'text-muted-foreground'
                    )}
                  >
                    <Bell className="mr-2 h-3.5 w-3.5" />
                    {reminderAt ? format(reminderAt, 'MMM d, h:mm a') : 'Reminder'}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0 z-50" align="start">
                  <div className="p-3 space-y-3">
                    <Calendar
                      mode="single"
                      selected={reminderAt}
                      onSelect={(date) => {
                        if (date) {
                          const time = reminderAt || new Date();
                          date.setHours(reminderAt?.getHours() ?? 9, reminderAt?.getMinutes() ?? 0);
                          setReminderAt(date);
                        } else {
                          setReminderAt(undefined);
                        }
                      }}
                      initialFocus
                      className="pointer-events-auto"
                    />
                    {reminderAt && (
                      <div className="flex items-center gap-2 px-1">
                        <span className="text-sm text-muted-foreground">Time:</span>
                        <Input
                          type="time"
                          value={format(reminderAt, 'HH:mm')}
                          onChange={(e) => {
                            const [hours, minutes] = e.target.value.split(':').map(Number);
                            const newDate = new Date(reminderAt);
                            newDate.setHours(hours, minutes);
                            setReminderAt(newDate);
                          }}
                          className="h-8 w-auto"
                        />
                      </div>
                    )}
                    {/* Repeat selector inside reminder popover */}
                    <div className="flex items-center gap-2 px-1 border-t pt-3">
                      <span className="text-sm text-muted-foreground">Repeat:</span>
                      <Select value={repeat} onValueChange={(v) => setRepeat(v as TaskRepeat)}>
                        <SelectTrigger className="h-8 w-[120px]">
                          <SelectValue placeholder="Repeat" />
                        </SelectTrigger>
                        <SelectContent className="z-50 bg-popover">
                          {REPEAT_OPTIONS.map((opt) => (
                            <SelectItem key={opt.value} value={opt.value}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </PopoverContent>
              </Popover>

              {reminderAt && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => setReminderAt(undefined)}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              )}

              {/* Priority Button */}
              <TaskFieldButton
                icon={<Flag className="h-3.5 w-3.5" />}
                label="Priority"
                value={priority !== 'none' ? priorityLabels[priority] : undefined}
                hasValue={priority !== 'none'}
              >
                <div className="flex flex-col gap-1 min-w-[120px]">
                  {(Object.keys(PRIORITY_COLORS) as TaskPriority[]).map((p) => (
                    <TaskFieldOption
                      key={p}
                      selected={priority === p}
                      onClick={() => setPriority(p)}
                      icon={<span className={cn('h-2 w-2 rounded-full', PRIORITY_COLORS[p])} />}
                    >
                      {priorityLabels[p]}
                    </TaskFieldOption>
                  ))}
                </div>
              </TaskFieldButton>

              {/* Tags Button */}
              <TaskFieldButton
                icon={<Tag className="h-3.5 w-3.5" />}
                label="Tags"
                value={tags.length > 0 ? `${tags.length} tag${tags.length > 1 ? 's' : ''}` : undefined}
                hasValue={tags.length > 0}
              >
                <div className="min-w-[200px] p-1 space-y-2">
                  <Input
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    placeholder="Add tag..."
                    className="h-8 text-sm"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && tagInput.trim()) {
                        e.preventDefault();
                        addTag(tagInput);
                      }
                    }}
                  />
                  {/* Suggestions */}
                  {availableTags.length > 0 && (
                    <div className="space-y-1">
                      {(() => {
                        const filteredSuggestions = availableTags
                          .filter(tag => 
                            !tags.includes(tag) && 
                            tag.toLowerCase().includes(tagInput.toLowerCase())
                          )
                          .slice(0, 8);
                        
                        if (filteredSuggestions.length === 0) return null;
                        
                        return (
                          <div className="flex flex-wrap gap-1 pt-1">
                            {filteredSuggestions.map(tag => (
                              <Badge 
                                key={tag} 
                                variant="outline" 
                                className="text-xs cursor-pointer hover:bg-secondary"
                                onClick={() => addTag(tag)}
                              >
                                {tag}
                              </Badge>
                            ))}
                          </div>
                        );
                      })()}
                    </div>
                  )}
                  {/* Selected tags */}
                  {tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 border-t pt-2 mt-2">
                      {tags.map(tag => (
                        <Badge key={tag} variant="secondary" className="text-xs gap-1">
                          {tag}
                          <X
                            className="h-2.5 w-2.5 cursor-pointer hover:text-destructive"
                            onClick={() => removeTag(tag)}
                          />
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              </TaskFieldButton>
            </div>

            {/* Row 2: Workflow, Project, Contact, Assign */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Workflow (Group) */}
              {groups.length > 0 && (
                <TaskFieldButton
                  icon={<Layers className="h-3.5 w-3.5" />}
                  label="Workflow"
                  value={selectedGroup?.name}
                  hasValue={!!groupId}
                >
                  <div className="flex flex-col gap-1 min-w-[140px]">
                    <TaskFieldOption
                      selected={!groupId}
                      onClick={() => setGroupId(null)}
                    >
                      No group
                    </TaskFieldOption>
                    {groups.map((g) => (
                      <TaskFieldOption
                        key={g.id}
                        selected={groupId === g.id}
                        onClick={() => setGroupId(g.id)}
                      >
                        {g.name}
                      </TaskFieldOption>
                    ))}
                  </div>
                </TaskFieldButton>
              )}

              {/* Project */}
              <TaskFieldButton
                icon={<FolderOpen className="h-3.5 w-3.5" />}
                label="Project"
                value={selectedProject?.name}
                hasValue={!!relatedProjectId}
              >
                <div className="flex flex-col gap-1 min-w-[140px] max-h-[200px] overflow-y-auto">
                  <TaskFieldOption
                    selected={!relatedProjectId}
                    onClick={() => setRelatedProjectId(null)}
                  >
                    No project
                  </TaskFieldOption>
                  {projects.map((p) => (
                    <TaskFieldOption
                      key={p.id}
                      selected={relatedProjectId === p.id}
                      onClick={() => setRelatedProjectId(p.id)}
                    >
                      {p.name}
                    </TaskFieldOption>
                  ))}
                </div>
              </TaskFieldButton>

              {/* Contact */}
              <TaskFieldButton
                icon={<User className="h-3.5 w-3.5" />}
                label="Contact"
                value={selectedContact?.name}
                hasValue={!!relatedContactId}
              >
                <div className="flex flex-col gap-1 min-w-[140px] max-h-[200px] overflow-y-auto">
                  <TaskFieldOption
                    selected={!relatedContactId}
                    onClick={() => setRelatedContactId(null)}
                  >
                    No contact
                  </TaskFieldOption>
                  {relationships.map((r) => (
                    <TaskFieldOption
                      key={r.id}
                      selected={relatedContactId === r.id}
                      onClick={() => setRelatedContactId(r.id)}
                    >
                      {r.name}
                    </TaskFieldOption>
                  ))}
                </div>
              </TaskFieldButton>

              {/* Assign */}
              <TaskFieldButton
                icon={<UserPlus className="h-3.5 w-3.5" />}
                label="Assign"
                value={assignedMember?.full_name || assignedMember?.email}
                hasValue={!!assignedTo}
              >
                <div className="flex flex-col gap-1 min-w-[180px] max-h-[200px] overflow-y-auto">
                  <TaskFieldOption
                    selected={!assignedTo}
                    onClick={() => setAssignedTo(null)}
                  >
                    Unassigned
                  </TaskFieldOption>
                  {members.map((m) => (
                    <TaskFieldOption
                      key={m.user_id}
                      selected={assignedTo === m.user_id}
                      onClick={() => setAssignedTo(m.user_id)}
                      icon={
                        <Avatar className="h-5 w-5">
                          <AvatarImage src={m.avatar_url || undefined} />
                          <AvatarFallback className="text-[10px]">
                            {getInitials(m.full_name)}
                          </AvatarFallback>
                        </Avatar>
                      }
                    >
                      {m.full_name || m.email}
                    </TaskFieldOption>
                  ))}
                </div>
              </TaskFieldButton>

              <div className="flex-1" />

              {isSaving && (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
              )}

              <Button variant="ghost" size="sm" onClick={async () => {
                // Process mentions before collapsing
                await handleDetailsBlur();
                onCollapse();
              }}>
                Done
              </Button>
            </div>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
