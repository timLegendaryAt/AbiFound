import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export interface TierDefinition {
  id: string;
  tier_key: string;
  display_name: string;
  description: string | null;
  features: string[];
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  price_label: string | null;
  pricing_features: string[];
  cta_label: string | null;
  is_highlighted: boolean;
}

export function useTierDefinitions() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['tier-definitions'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('tier_definitions' as any)
        .select('*')
        .order('sort_order', { ascending: true });
      if (error) throw error;
      return (data as any[]).map((row): TierDefinition => ({
        ...row,
        features: Array.isArray(row.features) ? row.features : [],
        pricing_features: Array.isArray(row.pricing_features) ? row.pricing_features : [],
        is_highlighted: row.is_highlighted ?? false,
      }));
    },
  });

  const upsertTier = useMutation({
    mutationFn: async (tier: Partial<TierDefinition> & { tier_key: string; display_name: string }) => {
      const payload = {
        tier_key: tier.tier_key,
        display_name: tier.display_name,
        description: tier.description ?? null,
        features: tier.features ?? [],
        sort_order: tier.sort_order ?? 0,
        is_active: tier.is_active ?? true,
        price_label: tier.price_label ?? null,
        pricing_features: tier.pricing_features ?? [],
        cta_label: tier.cta_label ?? null,
        is_highlighted: tier.is_highlighted ?? false,
      };

      if (tier.id) {
        const { error } = await supabase
          .from('tier_definitions' as any)
          .update(payload as any)
          .eq('id', tier.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('tier_definitions' as any)
          .insert(payload as any);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tier-definitions'] });
      toast({ title: 'Tier saved' });
    },
    onError: (err: any) => {
      toast({ title: 'Error saving tier', description: err.message, variant: 'destructive' });
    },
  });

  const deleteTier = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('tier_definitions' as any)
        .delete()
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tier-definitions'] });
      toast({ title: 'Tier deleted' });
    },
    onError: (err: any) => {
      toast({ title: 'Error deleting tier', description: err.message, variant: 'destructive' });
    },
  });

  return {
    tiers: query.data ?? [],
    isLoading: query.isLoading,
    upsertTier,
    deleteTier,
  };
}
