import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

const SETTING_KEY = 'canvas_visual_preference_preset';

export function useDefaultPreset() {
  const { data: defaultPreset = '1', isLoading } = useQuery({
    queryKey: ['default-preset'],
    queryFn: async () => {
      const { data } = await supabase
        .from('app_settings')
        .select('value')
        .eq('key', SETTING_KEY)
        .maybeSingle();
      return data?.value || '1';
    },
  });

  return { defaultPreset, isLoading };
}
