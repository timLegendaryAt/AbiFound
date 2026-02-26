import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export function useAutomagicDisabled(fieldKey: string, domain: string) {
  const { data, isLoading } = useQuery({
    queryKey: ['automagic-disabled', fieldKey, domain],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('automagic_disabled_fields' as any)
        .select('id')
        .eq('field_key', fieldKey)
        .eq('domain', domain)
        .maybeSingle();
      if (error) throw error;
      return !!data;
    },
  });

  return { isDisabled: !!data, isLoading };
}

export function useToggleAutomagicDisabled() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ fieldKey, domain, currentlyDisabled }: { fieldKey: string; domain: string; currentlyDisabled: boolean }) => {
      if (currentlyDisabled) {
        const { error } = await supabase
          .from('automagic_disabled_fields' as any)
          .delete()
          .eq('field_key', fieldKey)
          .eq('domain', domain);
        if (error) throw error;
      } else {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error('Not authenticated');
        const { error } = await supabase
          .from('automagic_disabled_fields' as any)
          .insert({ field_key: fieldKey, domain, disabled_by: user.id });
        if (error) throw error;
      }
    },
    onSuccess: (_, { fieldKey, domain }) => {
      queryClient.invalidateQueries({ queryKey: ['automagic-disabled', fieldKey, domain] });
    },
  });
}
