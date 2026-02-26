import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export interface UnreadMention {
  id: string;
  task_id: string;
  user_id: string;
  read_at: string | null;
  created_at: string;
}

export function useUnreadMentions() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['unread-mentions', user?.id],
    queryFn: async () => {
      if (!user?.id) return [];

      const { data, error } = await supabase
        .from('task_mention_reads')
        .select('*')
        .eq('user_id', user.id)
        .is('read_at', null);

      if (error) throw error;
      return data as UnreadMention[];
    },
    enabled: !!user?.id,
  });

  const createMentionRead = useMutation({
    mutationFn: async ({ taskId, userId }: { taskId: string; userId: string }) => {
      const { data, error } = await supabase
        .from('task_mention_reads')
        .upsert(
          { task_id: taskId, user_id: userId },
          { onConflict: 'task_id,user_id' }
        )
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['unread-mentions'] });
    },
  });

  const markAsRead = useMutation({
    mutationFn: async (taskId: string) => {
      if (!user?.id) throw new Error('Not authenticated');

      const { error } = await supabase
        .from('task_mention_reads')
        .update({ read_at: new Date().toISOString() })
        .eq('task_id', taskId)
        .eq('user_id', user.id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['unread-mentions'] });
    },
  });

  const markAllAsRead = useMutation({
    mutationFn: async (taskIds?: string[]) => {
      if (!user?.id) throw new Error('Not authenticated');

      let query = supabase
        .from('task_mention_reads')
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
      queryClient.invalidateQueries({ queryKey: ['unread-mentions'] });
    },
  });

  const unreadMentions = query.data || [];
  const unreadTaskIds = new Set(unreadMentions.map(m => m.task_id));
  const hasUnreadMentions = unreadMentions.length > 0;

  return {
    unreadMentions,
    unreadTaskIds,
    hasUnreadMentions,
    isLoading: query.isLoading,
    createMentionRead,
    markAsRead,
    markAllAsRead,
  };
}

// Hook to check if specific tasks have unread mentions
export function useTaskHasUnreadMention(taskId: string) {
  const { unreadTaskIds } = useUnreadMentions();
  return unreadTaskIds.has(taskId);
}

// Hook to check if any task in a project has unread mentions
export function useProjectHasUnreadMentions(taskIds: string[]) {
  const { unreadTaskIds } = useUnreadMentions();
  return taskIds.some(id => unreadTaskIds.has(id));
}
