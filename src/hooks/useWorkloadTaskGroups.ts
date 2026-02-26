import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface PriorityLabels {
  none: string;
  low: string;
  medium: string;
  high: string;
  urgent: string;
}

export interface WorkloadTaskGroup {
  id: string;
  project_id: string;
  name: string;
  sort_order: number;
  priority_labels: PriorityLabels | null;
  created_at: string;
  updated_at: string;
}

export function useWorkloadTaskGroups(projectId: string | null) {
  const queryClient = useQueryClient();

  const groupsQuery = useQuery({
    queryKey: ['workload-task-groups', projectId],
    queryFn: async () => {
      if (!projectId) return [];

      const { data, error } = await supabase
        .from('workload_task_groups' as any)
        .select('*')
        .eq('project_id', projectId)
        .order('sort_order', { ascending: true });

      if (error) throw error;
      return (data || []) as unknown as WorkloadTaskGroup[];
    },
    enabled: !!projectId,
  });

  const createGroup = useMutation({
    mutationFn: async (group: { project_id: string; name: string }) => {
      // Get max sort_order for this project
      const { data: existingGroups } = await supabase
        .from('workload_task_groups' as any)
        .select('sort_order')
        .eq('project_id', group.project_id)
        .order('sort_order', { ascending: false })
        .limit(1);

      const existingGroupsArr = existingGroups as unknown as { sort_order: number }[] | null;
      const nextSortOrder = (existingGroupsArr?.[0]?.sort_order ?? 0) + 1;

      const { data, error } = await supabase
        .from('workload_task_groups' as any)
        .insert({
          project_id: group.project_id,
          name: group.name,
          sort_order: nextSortOrder,
        })
        .select()
        .single();

      if (error) throw error;
      return data as unknown as WorkloadTaskGroup;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workload-task-groups'] });
    },
  });

  const updateGroup = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<WorkloadTaskGroup> & { id: string }) => {
      const { data, error } = await supabase
        .from('workload_task_groups' as any)
        .update(updates)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data as unknown as WorkloadTaskGroup;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workload-task-groups'] });
    },
  });

  const deleteGroup = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('workload_task_groups' as any)
        .delete()
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workload-task-groups'] });
    },
  });

  const reorderGroups = useMutation({
    mutationFn: async (updates: { id: string; sort_order: number }[]) => {
      const promises = updates.map(({ id, sort_order }) =>
        supabase
          .from('workload_task_groups' as any)
          .update({ sort_order })
          .eq('id', id)
      );
      
      const results = await Promise.all(promises);
      const error = results.find(r => r.error)?.error;
      if (error) throw error;
    },
    onMutate: async (updates) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: ['workload-task-groups', projectId] });
      
      // Snapshot previous value
      const previousGroups = queryClient.getQueryData<WorkloadTaskGroup[]>(['workload-task-groups', projectId]);
      
      // Optimistically update cache
      queryClient.setQueryData<WorkloadTaskGroup[]>(['workload-task-groups', projectId], (old) => {
        if (!old) return old;
        return old.map(group => {
          const update = updates.find(u => u.id === group.id);
          if (update) {
            return { ...group, sort_order: update.sort_order };
          }
          return group;
        }).sort((a, b) => a.sort_order - b.sort_order);
      });
      
      return { previousGroups };
    },
    onError: (_err, _variables, context) => {
      // Rollback on error
      if (context?.previousGroups) {
        queryClient.setQueryData(['workload-task-groups', projectId], context.previousGroups);
      }
    },
    onSettled: () => {
      // Always refetch to ensure sync
      queryClient.invalidateQueries({ queryKey: ['workload-task-groups'] });
    },
  });

  return {
    groups: groupsQuery.data || [],
    isLoading: groupsQuery.isLoading,
    error: groupsQuery.error,
    createGroup,
    updateGroup,
    deleteGroup,
    reorderGroups,
  };
}
