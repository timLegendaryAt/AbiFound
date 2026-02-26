import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export interface UnreadAssignment {
  id: string;
  task_id: string;
  user_id: string;
  read_at: string | null;
  created_at: string;
}

export function useUnreadAssignments() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['unread-assignments', user?.id],
    queryFn: async () => {
      if (!user?.id) return [];

      const { data, error } = await supabase
        .from('task_assignment_reads')
        .select('*')
        .eq('user_id', user.id)
        .is('read_at', null);

      if (error) throw error;
      return data as UnreadAssignment[];
    },
    enabled: !!user?.id,
  });

  const markAsRead = useMutation({
    mutationFn: async (taskId: string) => {
      if (!user?.id) throw new Error('Not authenticated');

      const { error } = await supabase
        .from('task_assignment_reads')
        .update({ read_at: new Date().toISOString() })
        .eq('task_id', taskId)
        .eq('user_id', user.id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['unread-assignments'] });
    },
  });

  const markAllAsRead = useMutation({
    mutationFn: async (taskIds?: string[]) => {
      if (!user?.id) throw new Error('Not authenticated');

      let query = supabase
        .from('task_assignment_reads')
        .update({ read_at: new Date().toISOString() })
        .eq('user_id', user.id)
        .is('read_at', null);

      if (taskIds && taskIds.length > 0) {
        query = query.in('task_id', taskIds);
      }

      const { error } = await query;
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['unread-assignments'] });
    },
  });

  const unreadAssignments = query.data || [];
  const unreadAssignmentTaskIds = new Set(unreadAssignments.map((a) => a.task_id));
  const hasUnreadAssignments = unreadAssignments.length > 0;

  return {
    unreadAssignments,
    unreadAssignmentTaskIds,
    hasUnreadAssignments,
    isLoading: query.isLoading,
    markAsRead,
    markAllAsRead,
  };
}
