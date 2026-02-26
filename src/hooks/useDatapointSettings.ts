import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export interface DatapointSetting {
  id: string;
  domain: string;
  field_key: string;
  is_enabled: boolean;
  display_name: string | null;
  icon_name: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

// Fetch all datapoint settings
export function useDatapointSettings() {
  return useQuery({
    queryKey: ['canvas-datapoint-settings'],
    queryFn: async (): Promise<DatapointSetting[]> => {
      const { data, error } = await supabase
        .from('canvas_datapoint_settings')
        .select('*')
        .order('sort_order')
        .order('domain');

      if (error) throw error;
      return data || [];
    },
  });
}

// Toggle a domain setting (upsert)
export function useToggleDomainSetting() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      domain,
      is_enabled,
    }: {
      domain: string;
      is_enabled: boolean;
    }) => {
      const { data, error } = await supabase
        .from('canvas_datapoint_settings')
        .upsert(
          { domain, field_key: '*', is_enabled },
          { onConflict: 'domain,field_key' }
        )
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['canvas-datapoint-settings'] });
    },
    onError: (error) => {
      console.error('Failed to update domain setting:', error);
      toast.error('Failed to update setting');
    },
  });
}

// Helper to check if a domain is enabled
export function isDomainEnabled(
  settings: DatapointSetting[],
  domain: string
): boolean {
  const setting = settings.find(s => s.domain === domain && s.field_key === '*');
  // Default to enabled if no setting exists
  return setting?.is_enabled ?? true;
}

// Helper to get effective display name for a domain
export function getDomainDisplayName(
  settings: DatapointSetting[],
  domain: string,
  fallbackName: string
): string {
  const setting = settings.find(s => s.domain === domain && s.field_key === '*');
  return setting?.display_name || fallbackName;
}

// Update domain display name (upsert)
export function useUpdateDomainDisplayName() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      domain,
      display_name,
    }: {
      domain: string;
      display_name: string;
    }) => {
      const { data, error } = await supabase
        .from('canvas_datapoint_settings')
        .upsert(
          { domain, field_key: '*', display_name },
          { onConflict: 'domain,field_key' }
        )
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['canvas-datapoint-settings'] });
    },
    onError: (error) => {
      console.error('Failed to update display name:', error);
      toast.error('Failed to update display name');
    },
  });
}

// Reorder domains (bulk upsert sort_order)
export function useReorderDomains() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (updates: { domain: string; sort_order: number }[]) => {
      // Upsert each domain with new sort_order
      for (const update of updates) {
        const { error } = await supabase
          .from('canvas_datapoint_settings')
          .upsert(
            { domain: update.domain, field_key: '*', sort_order: update.sort_order },
            { onConflict: 'domain,field_key' }
          );
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['canvas-datapoint-settings'] });
    },
    onError: (error) => {
      console.error('Failed to reorder domains:', error);
      toast.error('Failed to reorder domains');
    },
  });
}

// Helper to get sort order for a domain (default to 999 if not set)
export function getDomainSortOrder(
  settings: DatapointSetting[],
  domain: string
): number {
  const setting = settings.find(s => s.domain === domain && s.field_key === '*');
  return setting?.sort_order ?? 999;
}

// ============== L2 Field Settings ==============

// Toggle L2 field visibility (upsert)
export function useToggleL2Setting() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      domain,
      field_key,
      is_enabled,
    }: {
      domain: string;
      field_key: string;
      is_enabled: boolean;
    }) => {
      const { data, error } = await supabase
        .from('canvas_datapoint_settings')
        .upsert(
          { domain, field_key, is_enabled },
          { onConflict: 'domain,field_key' }
        )
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['canvas-datapoint-settings'] });
    },
    onError: (error) => {
      console.error('Failed to update L2 setting:', error);
      toast.error('Failed to update setting');
    },
  });
}

// Reorder L2 fields within a domain (bulk upsert sort_order)
export function useReorderL2Fields() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (updates: { domain: string; field_key: string; sort_order: number }[]) => {
      for (const update of updates) {
        const { error } = await supabase
          .from('canvas_datapoint_settings')
          .upsert(
            { domain: update.domain, field_key: update.field_key, sort_order: update.sort_order },
            { onConflict: 'domain,field_key' }
          );
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['canvas-datapoint-settings'] });
    },
    onError: (error) => {
      console.error('Failed to reorder L2 fields:', error);
      toast.error('Failed to reorder fields');
    },
  });
}

// Helper to check if an L2 field is enabled
export function isL2Enabled(
  settings: DatapointSetting[],
  domain: string,
  field_key: string
): boolean {
  const setting = settings.find(s => s.domain === domain && s.field_key === field_key);
  // Default to enabled if no setting exists
  return setting?.is_enabled ?? true;
}

// Helper to get L2 sort order (default to 999 if not set)
export function getL2SortOrder(
  settings: DatapointSetting[],
  domain: string,
  field_key: string
): number {
  const setting = settings.find(s => s.domain === domain && s.field_key === field_key);
  return setting?.sort_order ?? 999;
}

// Helper to get domain icon name
export function getDomainIconName(
  settings: DatapointSetting[],
  domain: string
): string | null {
  const setting = settings.find(s => s.domain === domain && s.field_key === '*');
  return setting?.icon_name ?? null;
}

// Update domain icon (upsert)
export function useUpdateDomainIcon() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      domain,
      icon_name,
    }: {
      domain: string;
      icon_name: string;
    }) => {
      const { data, error } = await supabase
        .from('canvas_datapoint_settings')
        .upsert(
          { domain, field_key: '*', icon_name },
          { onConflict: 'domain,field_key' }
        )
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['canvas-datapoint-settings'] });
    },
    onError: (error) => {
      console.error('Failed to update domain icon:', error);
      toast.error('Failed to update icon');
    },
  });
}
