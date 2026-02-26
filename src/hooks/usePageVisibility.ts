import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface PageVisibilitySetting {
  id: string;
  page_key: string;
  is_visible: boolean;
  updated_at: string;
}

export function usePageVisibility() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['page-visibility'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('page_visibility_settings' as any)
        .select('*');
      if (error) throw error;
      return data as unknown as PageVisibilitySetting[];
    },
  });

  const isPageVisible = (pageKey: string): boolean => {
    if (!query.data) return true;
    const setting = query.data.find(s => s.page_key === pageKey);
    return setting ? setting.is_visible : true;
  };

  const togglePage = useMutation({
    mutationFn: async ({ pageKey, isVisible }: { pageKey: string; isVisible: boolean }) => {
      const { error } = await supabase
        .from('page_visibility_settings' as any)
        .upsert(
          { page_key: pageKey, is_visible: isVisible, updated_at: new Date().toISOString() } as any,
          { onConflict: 'page_key' }
        );
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['page-visibility'] });
    },
    onError: (err: any) => {
      toast({ title: 'Error updating visibility', description: err.message, variant: 'destructive' });
    },
  });

  return {
    settings: query.data ?? [],
    isLoading: query.isLoading,
    isPageVisible,
    togglePage,
  };
}
