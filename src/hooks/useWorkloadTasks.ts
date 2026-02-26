import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export type TaskPriority = 'none' | 'low' | 'medium' | 'high' | 'urgent';
export type TaskRepeat = 'none' | 'daily' | 'weekly' | 'monthly';

export interface WorkloadTask {
  id: string;
  project_id: string;
  title: string;
  completed: boolean;
  priority: number;
  due_date: string | null;
  priority_level: TaskPriority;
  repeat_type: TaskRepeat;
  related_project_id: string | null;
  related_relationship_id: string | null;
  group_id: string | null;
  reminder_at: string | null;
  reminder_sent: boolean;
  due_notification_sent: boolean;
  details: string | null;
  assigned_to: string | null;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export function useWorkloadTasks(projectId: string | null) {
  const queryClient = useQueryClient();

  const tasksQuery = useQuery({
    queryKey: ['workload-tasks', projectId],
    queryFn: async () => {
      if (!projectId) return [];

      const { data, error } = await supabase
        .from('workload_tasks')
        .select('*')
        .eq('project_id', projectId)
        .order('priority', { ascending: true });

      if (error) throw error;
      return data as WorkloadTask[];
    },
    enabled: !!projectId,
  });

  const createTask = useMutation({
    mutationFn: async (task: { project_id: string; title: string; priority?: number; group_id?: string | null }) => {
      // Get max priority for this project
      const { data: existingTasks } = await supabase
        .from('workload_tasks')
        .select('priority')
        .eq('project_id', task.project_id)
        .order('priority', { ascending: false })
        .limit(1);

      const nextPriority = (existingTasks?.[0]?.priority ?? 0) + 1;

      const insertData: any = {
        project_id: task.project_id,
        title: task.title,
        priority: task.priority ?? nextPriority,
      };
      
      if (task.group_id !== undefined) {
        insertData.group_id = task.group_id;
      }

      const { data, error } = await supabase
        .from('workload_tasks')
        .insert(insertData)
        .select()
        .single();

      if (error) throw error;
      return data as WorkloadTask;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workload-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['workload-tasks-all'] });
      queryClient.invalidateQueries({ queryKey: ['all-tags'] });
    },
  });

  const updateTask = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<WorkloadTask> & { id: string }) => {
      const { data, error } = await supabase
        .from('workload_tasks')
        .update(updates)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data as WorkloadTask;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workload-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['workload-tasks-all'] });
      queryClient.invalidateQueries({ queryKey: ['all-tags'] });
    },
  });

  const deleteTask = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('workload_tasks')
        .delete()
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workload-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['workload-tasks-all'] });
      queryClient.invalidateQueries({ queryKey: ['all-tags'] });
    },
  });

  const toggleTask = useMutation({
    mutationFn: async ({ id, completed }: { id: string; completed: boolean }) => {
      const { data, error } = await supabase
        .from('workload_tasks')
        .update({ completed })
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data as WorkloadTask;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workload-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['workload-tasks-all'] });
      queryClient.invalidateQueries({ queryKey: ['all-tags'] });
    },
  });

  const reorderTasks = useMutation({
    mutationFn: async (updates: { id: string; priority: number; group_id: string | null }[]) => {
      // Update all tasks in a batch
      const promises = updates.map(({ id, priority, group_id }) =>
        supabase
          .from('workload_tasks')
          .update({ priority, group_id })
          .eq('id', id)
      );
      
      const results = await Promise.all(promises);
      const error = results.find(r => r.error)?.error;
      if (error) throw error;
    },
    onMutate: async (updates) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: ['workload-tasks', projectId] });
      
      // Snapshot previous value
      const previousTasks = queryClient.getQueryData<WorkloadTask[]>(['workload-tasks', projectId]);
      
      // Optimistically update cache
      queryClient.setQueryData<WorkloadTask[]>(['workload-tasks', projectId], (old) => {
        if (!old) return old;
        return old.map(task => {
          const update = updates.find(u => u.id === task.id);
          if (update) {
            return { ...task, priority: update.priority, group_id: update.group_id };
          }
          return task;
        }).sort((a, b) => a.priority - b.priority);
      });
      
      return { previousTasks };
    },
    onError: (_err, _variables, context) => {
      // Rollback on error
      if (context?.previousTasks) {
        queryClient.setQueryData(['workload-tasks', projectId], context.previousTasks);
      }
    },
    onSettled: () => {
      // Always refetch to ensure sync
      queryClient.invalidateQueries({ queryKey: ['workload-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['workload-tasks-all'] });
    },
  });

  return {
    tasks: tasksQuery.data || [],
    isLoading: tasksQuery.isLoading,
    error: tasksQuery.error,
    createTask,
    updateTask,
    deleteTask,
    toggleTask,
    reorderTasks,
  };
}

// Hook to get all tasks for multiple projects at once
export function useAllProjectTasks(projectIds: string[]) {
  return useQuery({
    queryKey: ['workload-tasks-all', projectIds],
    queryFn: async () => {
      if (projectIds.length === 0) return {};

      const { data, error } = await supabase
        .from('workload_tasks')
        .select('*')
        .in('project_id', projectIds)
        .order('priority', { ascending: true });

      if (error) throw error;

      // Group tasks by project_id
      const tasksByProject: Record<string, WorkloadTask[]> = {};
      for (const task of data as WorkloadTask[]) {
        if (!tasksByProject[task.project_id]) {
          tasksByProject[task.project_id] = [];
        }
        tasksByProject[task.project_id].push(task);
      }

      return tasksByProject;
    },
    enabled: projectIds.length > 0,
  });
}
