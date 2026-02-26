import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface PriorityLabels {
  none: string;
  low: string;
  medium: string;
  high: string;
  urgent: string;
}

export type ViewMode = 'full' | 'half' | 'third';

export interface WorkloadProject {
  id: string;
  area_id: string;
  name: string;
  description: string | null;
  priority: number;
  status: 'active' | 'completed' | 'on_hold';
  priority_labels?: PriorityLabels;
  common_tags?: string[];
  view_mode?: ViewMode;
  created_at: string;
  updated_at: string;
}

export function useWorkloadProjects(areaId: string | null) {
  const queryClient = useQueryClient();

  const projectsQuery = useQuery({
    queryKey: ['workload-projects', areaId],
    queryFn: async () => {
      if (!areaId) return [];

      const { data, error } = await supabase
        .from('workload_projects')
        .select('*')
        .eq('area_id', areaId)
        .order('priority', { ascending: true });

      if (error) throw error;
      return data as unknown as WorkloadProject[];
    },
    enabled: !!areaId,
  });

  const createProject = useMutation({
    mutationFn: async (project: { area_id: string; name: string; priority?: number }) => {
      // Get max priority for this area
      const { data: existingProjects } = await supabase
        .from('workload_projects')
        .select('priority')
        .eq('area_id', project.area_id)
        .order('priority', { ascending: false })
        .limit(1);

      const nextPriority = (existingProjects?.[0]?.priority ?? 0) + 1;

      const { data, error } = await supabase
        .from('workload_projects')
        .insert({
          area_id: project.area_id,
          name: project.name,
          priority: project.priority ?? nextPriority,
        })
        .select()
        .single();

      if (error) throw error;
      return data as unknown as WorkloadProject;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workload-projects'] });
      queryClient.invalidateQueries({ queryKey: ['all-area-projects'] });
    },
  });

  const updateProject = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<WorkloadProject> & { id: string }) => {
      const { data, error } = await supabase
        .from('workload_projects')
        .update(updates as any)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data as unknown as WorkloadProject;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workload-projects'] });
      queryClient.invalidateQueries({ queryKey: ['all-area-projects'] });
    },
  });

  const deleteProject = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('workload_projects')
        .delete()
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workload-projects'] });
      queryClient.invalidateQueries({ queryKey: ['all-area-projects'] });
    },
  });

  return {
    projects: projectsQuery.data || [],
    isLoading: projectsQuery.isLoading,
    error: projectsQuery.error,
    createProject,
    updateProject,
    deleteProject,
  };
}
