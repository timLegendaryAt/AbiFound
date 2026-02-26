import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';

export type RelationshipType = 'investor' | 'firm' | 'founder' | 'vendor' | 'other';

export interface Relationship {
  id: string;
  user_id: string;
  name: string;
  type: RelationshipType;
  email: string | null;
  phone: string | null;
  company: string | null;
  notes: string | null;
  website: string | null;
  avatar_url: string | null;
  tag: string | null;
  company_id: string | null;
  priority: number | null;
  created_at: string;
  updated_at: string;
}

export interface CreateRelationshipInput {
  name: string;
  type: RelationshipType;
  email?: string;
  phone?: string;
  company?: string;
  notes?: string;
  website?: string;
  avatar_url?: string;
  tag?: string;
  priority?: number;
}

export interface UpdateRelationshipInput extends Partial<CreateRelationshipInput> {
  id: string;
}

export function useRelationships(filterType?: RelationshipType | 'all') {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: relationships = [], isLoading, error } = useQuery({
    queryKey: ['relationships', user?.id, filterType],
    queryFn: async () => {
      if (!user) return [];

      let query = supabase
        .from('user_relationships')
        .select('*')
        .eq('user_id', user.id)
        .order('name', { ascending: true });

      if (filterType && filterType !== 'all') {
        query = query.eq('type', filterType);
      }

      const { data, error } = await query;

      if (error) throw error;
      return data as Relationship[];
    },
    enabled: !!user,
  });

  const ensureCompanyLink = async (relationshipId: string, companyName?: string, website?: string) => {
    if (!companyName) return;
    try {
      await supabase.functions.invoke('ensure-relationship-company', {
        body: {
          relationship_id: relationshipId,
          company_name: companyName,
          website: website || undefined,
        },
      });
      queryClient.invalidateQueries({ queryKey: ['relationships'] });
    } catch (err) {
      console.error('Error ensuring company link:', err);
    }
  };

  const createMutation = useMutation({
    mutationFn: async (input: CreateRelationshipInput) => {
      if (!user) throw new Error('Not authenticated');

      const { data, error } = await supabase
        .from('user_relationships')
        .insert({
          ...input,
          user_id: user.id,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['relationships'] });
      toast({
        title: 'Success',
        description: 'Relationship added successfully',
      });
      // Auto-link company in the background
      if (data?.company && !data?.company_id) {
        ensureCompanyLink(data.id, data.company, data.website);
      }
    },
    onError: (error) => {
      console.error('Error creating relationship:', error);
      toast({
        title: 'Error',
        description: 'Failed to add relationship',
        variant: 'destructive',
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, ...input }: UpdateRelationshipInput) => {
      if (!user) throw new Error('Not authenticated');

      const { data, error } = await supabase
        .from('user_relationships')
        .update(input)
        .eq('id', id)
        .eq('user_id', user.id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['relationships'] });
      toast({
        title: 'Success',
        description: 'Relationship updated successfully',
      });
      // Auto-link company if company name changed and no company_id
      if (data?.company && !data?.company_id) {
        ensureCompanyLink(data.id, data.company, data.website);
      }
    },
    onError: (error) => {
      console.error('Error updating relationship:', error);
      toast({
        title: 'Error',
        description: 'Failed to update relationship',
        variant: 'destructive',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      if (!user) throw new Error('Not authenticated');

      const { error } = await supabase
        .from('user_relationships')
        .delete()
        .eq('id', id)
        .eq('user_id', user.id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['relationships'] });
      toast({
        title: 'Success',
        description: 'Relationship deleted successfully',
      });
    },
    onError: (error) => {
      console.error('Error deleting relationship:', error);
      toast({
        title: 'Error',
        description: 'Failed to delete relationship',
        variant: 'destructive',
      });
    },
  });

  return {
    relationships,
    isLoading,
    error,
    createRelationship: createMutation.mutate,
    updateRelationship: updateMutation.mutate,
    deleteRelationship: deleteMutation.mutate,
    isCreating: createMutation.isPending,
    isUpdating: updateMutation.isPending,
    isDeleting: deleteMutation.isPending,
  };
}
