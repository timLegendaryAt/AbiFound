import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import type { RenderInstruction } from '@/components/automagic/types';
import type { Json } from '@/integrations/supabase/types';
import { toast } from 'sonner';
import { extractStyleTemplate, sanitizeDesign } from '@/components/automagic/templateUtils';

interface CommittedDesign {
  id: string;
  field_key: string;
  domain: string;
  preset: string;
  /** Style template (structural hints only, no company data) */
  instruction: Record<string, unknown>;
  committed_by: string;
  created_at: string;
  updated_at: string;
}

export function useCommittedDesign(fieldKey: string | undefined, domain: string | undefined, preset?: string) {
  return useQuery({
    queryKey: ['committed-design', fieldKey, domain, preset || '1'],
    queryFn: async () => {
      if (!fieldKey || !domain) return null;
      
      const { data, error } = await supabase
        .from('automagic_committed_designs')
        .select('*')
        .eq('field_key', fieldKey)
        .eq('domain', domain)
        .eq('preset', preset || '1')
        .maybeSingle();
      
      if (error) throw error;
      if (!data) return null;
      
      const raw = data.instruction as unknown as Record<string, unknown>;
      return {
        ...data,
        instruction: sanitizeDesign(raw),
      } as CommittedDesign;
    },
    enabled: !!fieldKey && !!domain,
  });
}

/** Fetch all presets (1, 2, 3) for a given field_key + domain */
export function useAllCommittedDesigns(fieldKey: string | undefined, domain: string | undefined) {
  return useQuery({
    queryKey: ['committed-designs-all', fieldKey, domain],
    queryFn: async () => {
      if (!fieldKey || !domain) return [];
      
      const { data, error } = await supabase
        .from('automagic_committed_designs')
        .select('*')
        .eq('field_key', fieldKey)
        .eq('domain', domain);
      
      if (error) throw error;
      
      return (data || []).map(d => ({
        ...d,
        instruction: sanitizeDesign(d.instruction as unknown as Record<string, unknown>),
      })) as CommittedDesign[];
    },
    enabled: !!fieldKey && !!domain,
  });
}

export function useCommitDesign() {
  const queryClient = useQueryClient();
  const { user, isImpersonating } = useAuth();

  return useMutation({
    mutationFn: async ({ 
      fieldKey, 
      domain, 
      instruction,
      preset = '1',
    }: { 
      fieldKey: string; 
      domain: string; 
      instruction: RenderInstruction;
      preset?: string;
    }) => {
      if (!user?.id) throw new Error('Not authenticated');
      
      if (isImpersonating) {
        throw new Error('Cannot commit designs while impersonating. Please end the impersonation session first.');
      }
      
      // Use raw template if available (unpopulated, with placeholders)
      const instructionForExtraction = { ...instruction } as any;
      if ((instruction as any)._rawHtmlTemplate) {
        instructionForExtraction.htmlContent = (instruction as any)._rawHtmlTemplate;
      }
      const styleTemplate = extractStyleTemplate(instructionForExtraction);
      
      const { error } = await supabase
        .from('automagic_committed_designs')
        .upsert({
          field_key: fieldKey,
          domain: domain,
          preset: preset,
          instruction: styleTemplate as unknown as Json,
          committed_by: user.id,
          updated_at: new Date().toISOString(),
        }, {
          onConflict: 'field_key,domain,preset'
        });
      
      if (error) throw error;
    },
    onSuccess: (_, { fieldKey, domain, preset }) => {
      queryClient.invalidateQueries({ 
        queryKey: ['committed-design', fieldKey, domain, preset || '1'] 
      });
      queryClient.invalidateQueries({ 
        queryKey: ['committed-designs-all', fieldKey, domain] 
      });
      toast.success(`Design saved to preset ${preset || '1'}`);
    },
    onError: (error) => {
      console.error('Failed to commit design:', error);
      toast.error(error.message || 'Failed to commit design');
    },
  });
}

export function useDeleteCommittedDesign() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ fieldKey, domain, preset }: { fieldKey: string; domain: string; preset?: string }) => {
      let query = supabase
        .from('automagic_committed_designs')
        .delete()
        .eq('field_key', fieldKey)
        .eq('domain', domain);
      
      if (preset) {
        query = query.eq('preset', preset);
      }
      
      const { error } = await query;
      if (error) throw error;
    },
    onSuccess: (_, { fieldKey, domain }) => {
      queryClient.invalidateQueries({ 
        queryKey: ['committed-design', fieldKey, domain] 
      });
      queryClient.invalidateQueries({ 
        queryKey: ['committed-designs-all', fieldKey, domain] 
      });
      toast.success('Committed design removed');
    },
    onError: (error) => {
      console.error('Failed to delete committed design:', error);
      toast.error('Failed to remove committed design');
    },
  });
}
