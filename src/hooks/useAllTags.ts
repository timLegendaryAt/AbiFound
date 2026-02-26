import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export function useAllTags() {
  return useQuery({
    queryKey: ['all-tags'],
    queryFn: async () => {
      // Fetch all task tags
      const { data: tasks, error: tasksError } = await supabase
        .from('workload_tasks')
        .select('tags');
      
      if (tasksError) throw tasksError;
      
      // Fetch all project common_tags
      const { data: projects, error: projectsError } = await supabase
        .from('workload_projects')
        .select('common_tags');
      
      if (projectsError) throw projectsError;
      
      // Combine and deduplicate all tags
      const tagSet = new Set<string>();
      
      tasks?.forEach(task => {
        if (task.tags) {
          task.tags.forEach((tag: string) => tagSet.add(tag.toLowerCase()));
        }
      });
      
      projects?.forEach(project => {
        if (project.common_tags) {
          project.common_tags.forEach((tag: string) => tagSet.add(tag.toLowerCase()));
        }
      });
      
      return Array.from(tagSet).sort();
    },
  });
}
