import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { WorkloadProject } from './useWorkloadProjects';

export function useAllAreaProjects(areaIds: string[]) {
  const query = useQuery({
    queryKey: ['all-area-projects', areaIds],
    queryFn: async () => {
      if (areaIds.length === 0) return {};

      const { data, error } = await supabase
        .from('workload_projects')
        .select('*')
        .in('area_id', areaIds)
        .order('priority', { ascending: true });

      if (error) throw error;

      // Group projects by area_id
      const projectsByArea: Record<string, WorkloadProject[]> = {};
      for (const project of data || []) {
        if (!projectsByArea[project.area_id]) {
          projectsByArea[project.area_id] = [];
        }
        projectsByArea[project.area_id].push(project as unknown as WorkloadProject);
      }

      return projectsByArea;
    },
    enabled: areaIds.length > 0,
  });

  return {
    projectsByArea: query.data || {},
    isLoading: query.isLoading,
    error: query.error,
  };
}
