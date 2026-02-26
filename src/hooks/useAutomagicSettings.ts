import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';

export const DEFAULT_AUTOMAGIC_PROMPT = `You are a data visualization expert. Analyze JSON data and determine the optimal display method.

VISUALIZATION RULES:
- Use "table" for arrays of objects with consistent keys (lists, records)
- Use "metrics" for key-value pairs representing KPIs, statistics, or summary numbers
- Use "chart" for numeric data that benefits from visualization (time series, comparisons)
- Use "markdown" for text content with formatting like headers or lists
- Use "tree" for deeply nested hierarchical data
- Use "cards" for lists of entities with title/description patterns
- Use "text" for simple text or as fallback

DATA HANDLING:
- Preserve ALL original data - never lose or truncate
- Extract and transform data appropriately for the chosen visualization
- For tables: define proper column labels and data types
- For metrics: format values nicely (currency symbols, percentages)
- For charts: ensure data points have proper names and values

REDESIGN BEHAVIOR:
- When a user requests a specific format, honor their preference
- Maintain data integrity during transformations
- Choose the most appropriate sub-type (e.g., bar vs line chart) based on data patterns`;

const SETTING_KEY = 'automagic_system_prompt';
const DEFAULT_PROMPT_KEY = 'automagic_default_prompt';

export function useAutomagicSettings() {
  const queryClient = useQueryClient();

  const { data: systemPrompt, isLoading, error } = useQuery({
    queryKey: ['automagic-settings'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('app_settings')
        .select('value')
        .eq('key', SETTING_KEY)
        .maybeSingle();

      if (error) throw error;
      return data?.value || DEFAULT_AUTOMAGIC_PROMPT;
    },
  });

  // Default prompt setting
  const { data: defaultPrompt, isLoading: isLoadingDefault } = useQuery({
    queryKey: ['automagic-default-prompt'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('app_settings')
        .select('value')
        .eq('key', DEFAULT_PROMPT_KEY)
        .maybeSingle();

      if (error) throw error;
      return data?.value || '';
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (newPrompt: string) => {
      const { data: existing } = await supabase
        .from('app_settings')
        .select('id')
        .eq('key', SETTING_KEY)
        .maybeSingle();

      if (existing) {
        const { error } = await supabase
          .from('app_settings')
          .update({ value: newPrompt, updated_at: new Date().toISOString() })
          .eq('key', SETTING_KEY);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('app_settings')
          .insert({ key: SETTING_KEY, value: newPrompt });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['automagic-settings'] });
      toast({
        title: 'Guidelines saved',
        description: 'Your design guidelines have been saved successfully.',
      });
    },
    onError: (error) => {
      toast({
        title: 'Failed to save',
        description: error instanceof Error ? error.message : 'Unknown error',
        variant: 'destructive',
      });
    },
  });

  const resetMutation = useMutation({
    mutationFn: async () => {
      const { data: existing } = await supabase
        .from('app_settings')
        .select('id')
        .eq('key', SETTING_KEY)
        .maybeSingle();

      if (existing) {
        const { error } = await supabase
          .from('app_settings')
          .update({ value: DEFAULT_AUTOMAGIC_PROMPT, updated_at: new Date().toISOString() })
          .eq('key', SETTING_KEY);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['automagic-settings'] });
      toast({
        title: 'Guidelines reset',
        description: 'Design guidelines have been reset to defaults.',
      });
    },
    onError: (error) => {
      toast({
        title: 'Failed to reset',
        description: error instanceof Error ? error.message : 'Unknown error',
        variant: 'destructive',
      });
    },
  });

  const saveDefaultPromptMutation = useMutation({
    mutationFn: async (newPrompt: string) => {
      const { data: existing } = await supabase
        .from('app_settings')
        .select('id')
        .eq('key', DEFAULT_PROMPT_KEY)
        .maybeSingle();

      if (existing) {
        const { error } = await supabase
          .from('app_settings')
          .update({ value: newPrompt, updated_at: new Date().toISOString() })
          .eq('key', DEFAULT_PROMPT_KEY);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('app_settings')
          .insert({ key: DEFAULT_PROMPT_KEY, value: newPrompt });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['automagic-default-prompt'] });
      toast({
        title: 'Default prompt saved',
        description: 'The auto-populated prompt has been saved.',
      });
    },
    onError: (error) => {
      toast({
        title: 'Failed to save',
        description: error instanceof Error ? error.message : 'Unknown error',
        variant: 'destructive',
      });
    },
  });

  const clearDefaultPromptMutation = useMutation({
    mutationFn: async () => {
      const { data: existing } = await supabase
        .from('app_settings')
        .select('id')
        .eq('key', DEFAULT_PROMPT_KEY)
        .maybeSingle();

      if (existing) {
        const { error } = await supabase
          .from('app_settings')
          .update({ value: '', updated_at: new Date().toISOString() })
          .eq('key', DEFAULT_PROMPT_KEY);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['automagic-default-prompt'] });
      toast({
        title: 'Default prompt cleared',
        description: 'The auto-populated prompt has been cleared.',
      });
    },
    onError: (error) => {
      toast({
        title: 'Failed to clear',
        description: error instanceof Error ? error.message : 'Unknown error',
        variant: 'destructive',
      });
    },
  });

  return {
    systemPrompt: systemPrompt || DEFAULT_AUTOMAGIC_PROMPT,
    isLoading,
    isLoadingDefault,
    error,
    saveGuidelines: saveMutation.mutate,
    isSaving: saveMutation.isPending,
    resetToDefault: resetMutation.mutate,
    isResetting: resetMutation.isPending,
    defaultPrompt: defaultPrompt || '',
    saveDefaultPrompt: saveDefaultPromptMutation.mutate,
    isSavingDefault: saveDefaultPromptMutation.isPending,
    clearDefaultPrompt: clearDefaultPromptMutation.mutate,
    isClearingDefault: clearDefaultPromptMutation.isPending,
    DEFAULT_AUTOMAGIC_PROMPT,
  };
}
