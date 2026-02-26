import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Json } from '@/integrations/supabase/types';

export type DatapointType = 'text' | 'number' | 'currency' | 'date' | 'select' | 'boolean';

export interface Datapoint {
  id: string;
  parent_id: string | null;
  name: string;
  data_type: DatapointType;
  default_value: Json;
  select_options: Json;
  level: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
  children?: Datapoint[];
}

export interface CreateDatapointInput {
  parent_id?: string | null;
  name: string;
  data_type?: DatapointType;
  default_value?: Json;
  select_options?: Json;
  level: number;
  sort_order?: number;
}

export interface UpdateDatapointInput {
  id: string;
  name?: string;
  data_type?: DatapointType;
  default_value?: Json;
  select_options?: Json;
  sort_order?: number;
}

// Build tree structure from flat data
export function buildDatapointTree(items: Datapoint[], parentId: string | null = null): Datapoint[] {
  return items
    .filter(item => item.parent_id === parentId)
    .sort((a, b) => a.sort_order - b.sort_order)
    .map(item => ({
      ...item,
      children: buildDatapointTree(items, item.id)
    }));
}

export function useDatapoints() {
  return useQuery({
    queryKey: ['datapoints'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('canvas_datapoints')
        .select('*')
        .order('sort_order');
      
      if (error) throw error;
      
      // Cast to our type since supabase types may not be updated yet
      return data as unknown as Datapoint[];
    }
  });
}

export function useDatapointTree() {
  const { data: datapoints, ...rest } = useDatapoints();
  
  const tree = datapoints ? buildDatapointTree(datapoints) : [];
  
  return { data: tree, flatData: datapoints, ...rest };
}

export function useCreateDatapoint() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (input: CreateDatapointInput) => {
      const insertData = {
        parent_id: input.parent_id || null,
        name: input.name,
        data_type: input.data_type || 'text',
        default_value: input.default_value ?? null,
        select_options: input.select_options || null,
        level: input.level,
        sort_order: input.sort_order ?? 0
      };
      
      const { data, error } = await supabase
        .from('canvas_datapoints')
        .insert(insertData)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['datapoints'] });
      toast.success('Datapoint created');
    },
    onError: (error) => {
      toast.error('Failed to create datapoint: ' + error.message);
    }
  });
}

export function useUpdateDatapoint() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (input: UpdateDatapointInput) => {
      const { id, ...updates } = input;
      const updateData: Record<string, Json | string | number | undefined> = {};
      
      if (updates.name !== undefined) updateData.name = updates.name;
      if (updates.data_type !== undefined) updateData.data_type = updates.data_type;
      if (updates.default_value !== undefined) updateData.default_value = updates.default_value;
      if (updates.select_options !== undefined) updateData.select_options = updates.select_options;
      if (updates.sort_order !== undefined) updateData.sort_order = updates.sort_order;
      
      const { data, error } = await supabase
        .from('canvas_datapoints')
        .update(updateData)
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['datapoints'] });
    },
    onError: (error) => {
      toast.error('Failed to update datapoint: ' + error.message);
    }
  });
}

export function useDeleteDatapoint() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('canvas_datapoints')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['datapoints'] });
      toast.success('Datapoint deleted');
    },
    onError: (error) => {
      toast.error('Failed to delete datapoint: ' + error.message);
    }
  });
}
