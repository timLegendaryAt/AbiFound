import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export function useUnreadMessageCount() {
  const { user, company } = useAuth();
  const userId = user?.id;
  const organizationId = company?.id;

  const { data: hasUnread = false } = useQuery({
    queryKey: ['unread-message-indicator', organizationId, userId],
    queryFn: async () => {
      if (!organizationId || !userId) return false;
      const { data, error } = await supabase
        .from('firm_messages')
        .select('id, read_by')
        .eq('organization_id', organizationId)
        .limit(200);
      if (error) throw error;
      return (data || []).some((m: any) => !((m.read_by as string[]) || []).includes(userId));
    },
    enabled: !!organizationId && !!userId,
    refetchInterval: 30000,
  });

  return { hasUnread };
}
