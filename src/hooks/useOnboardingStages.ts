import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export interface OnboardingStage {
  id: string;
  sort_order: number;
  title: string;
  description: string | null;
  overlay_content: string | null;
  stage_key: string;
  is_active: boolean;
  action_url: string | null;
  action_label: string | null;
  created_at: string;
  updated_at: string;
}

export function useOnboardingStages() {
  const { user, isAdmin, isImpersonating } = useAuth();
  const queryClient = useQueryClient();

  const { data: stages, isLoading: stagesLoading } = useQuery({
    queryKey: ['onboarding-stages'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('onboarding_stages')
        .select('*')
        .eq('is_active', true)
        .order('sort_order');
      if (error) throw error;
      return data as OnboardingStage[];
    },
    enabled: !!user,
  });

  const { data: progress, isLoading: progressLoading } = useQuery({
    queryKey: ['onboarding-progress', user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from('user_onboarding_progress')
        .select('stage_id')
        .eq('user_id', user.id);
      if (error) throw error;
      return data.map(d => d.stage_id);
    },
    enabled: !!user,
  });

  const completeStage = useMutation({
    mutationFn: async (stageId: string) => {
      if (!user) throw new Error('No user');
      const { error } = await supabase
        .from('user_onboarding_progress')
        .upsert(
          { user_id: user.id, stage_id: stageId },
          { onConflict: 'user_id,stage_id' }
        );
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['onboarding-progress', user?.id] });
    },
  });

  const completedStageIds = progress ?? [];
  const activeStages = stages ?? [];
  const currentStage = (isAdmin || isImpersonating)
    ? null
    : activeStages.find(s => !completedStageIds.includes(s.id)) ?? null;
  const allComplete = activeStages.length > 0 && activeStages.every(s => completedStageIds.includes(s.id));

  return {
    stages: activeStages,
    completedStageIds,
    currentStage,
    allComplete,
    isLoading: stagesLoading || progressLoading,
    completeStage,
  };
}

// Admin hook - fetches ALL stages (active and inactive)
export function useAdminOnboardingStages() {
  const queryClient = useQueryClient();

  const { data: stages, isLoading } = useQuery({
    queryKey: ['admin-onboarding-stages'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('onboarding_stages')
        .select('*')
        .order('sort_order');
      if (error) throw error;
      return data as OnboardingStage[];
    },
  });

  const addStage = useMutation({
    mutationFn: async (stage: { title: string; stage_key: string; sort_order: number }) => {
      const { error } = await supabase
        .from('onboarding_stages')
        .insert(stage);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-onboarding-stages'] });
    },
  });

  const updateStage = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<OnboardingStage> & { id: string }) => {
      const { error } = await supabase
        .from('onboarding_stages')
        .update(updates)
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-onboarding-stages'] });
      queryClient.invalidateQueries({ queryKey: ['onboarding-stages'] });
    },
  });

  const deleteStage = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('onboarding_stages')
        .delete()
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-onboarding-stages'] });
    },
  });

  return { stages: stages ?? [], isLoading, addStage, updateStage, deleteStage };
}
