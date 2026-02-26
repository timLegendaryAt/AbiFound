import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export interface WorkloadArea {
  id: string;
  company_id: string;
  name: string;
  color: string | null;
  icon: string | null;
  sort_order: number;
  is_private: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

const DEFAULT_AREAS = [
  { name: 'Diligence', color: '#6366f1', icon: 'search', sort_order: 0 },
  { name: 'Operations', color: '#10b981', icon: 'settings', sort_order: 1 },
  { name: 'Product', color: '#f59e0b', icon: 'package', sort_order: 2 },
];

export function useWorkloadAreas() {
  const { user, company } = useAuth();
  const queryClient = useQueryClient();

  const areasQuery = useQuery({
    queryKey: ['workload-areas', company?.id],
    queryFn: async () => {
      if (!company?.id) return [];
      
      const { data, error } = await supabase
        .from('workload_areas')
        .select('*')
        .eq('company_id', company.id)
        .order('sort_order', { ascending: true });

      if (error) throw error;

      // If no areas exist, create default areas for this company
      if (data.length === 0) {
        const defaultAreas = DEFAULT_AREAS.map((area) => ({
          ...area,
          company_id: company.id,
        }));

        const { data: newAreas, error: insertError } = await supabase
          .from('workload_areas')
          .insert(defaultAreas)
          .select();

        if (insertError) throw insertError;
        return newAreas as WorkloadArea[];
      }

      return data as WorkloadArea[];
    },
    enabled: !!company?.id,
  });

  const createArea = useMutation({
    mutationFn: async (area: { name: string; color?: string; is_private?: boolean }) => {
      if (!company?.id) throw new Error('No company associated');

      const { data: existingAreas } = await supabase
        .from('workload_areas')
        .select('sort_order')
        .eq('company_id', company.id)
        .order('sort_order', { ascending: false })
        .limit(1);

      const nextSortOrder = existingAreas?.[0]?.sort_order ?? -1;

      const { data, error } = await supabase
        .from('workload_areas')
        .insert({
          company_id: company.id,
          name: area.name,
          color: area.color || '#6366f1',
          sort_order: nextSortOrder + 1,
          is_private: area.is_private || false,
          created_by: area.is_private ? user?.id : null,
        })
        .select()
        .single();

      if (error) throw error;
      return data as WorkloadArea;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workload-areas'] });
      queryClient.invalidateQueries({ queryKey: ['all-area-projects'] });
    },
  });

  const updateArea = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<WorkloadArea> & { id: string }) => {
      const { data, error } = await supabase
        .from('workload_areas')
        .update(updates)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data as WorkloadArea;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workload-areas'] });
      queryClient.invalidateQueries({ queryKey: ['all-area-projects'] });
    },
  });

  const deleteArea = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('workload_areas')
        .delete()
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workload-areas'] });
      queryClient.invalidateQueries({ queryKey: ['all-area-projects'] });
    },
  });

  return {
    areas: areasQuery.data || [],
    isLoading: areasQuery.isLoading,
    error: areasQuery.error,
    createArea,
    updateArea,
    deleteArea,
  };
}
