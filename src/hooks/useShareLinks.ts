import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';

export type SharePageType = 'dashboard' | 'report' | 'deck';

export interface ShareLink {
  id: string;
  company_id: string;
  created_by: string;
  token: string;
  page_type: SharePageType;
  name: string | null;
  visit_limit: number | null;
  visit_count: number;
  expires_at: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  source: string | null;
}

interface CreateShareLinkParams {
  page_type: SharePageType;
  name?: string;
  visit_limit?: number | null;
  expires_at?: string | null;
}

interface UpdateShareLinkParams {
  id: string;
  name?: string;
  visit_limit?: number | null;
  expires_at?: string | null;
  is_active?: boolean;
}

function generateToken(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let token = '';
  for (let i = 0; i < 16; i++) {
    token += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return token;
}

export function useShareLinks() {
  const { user, company } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: shareLinks = [], isLoading, error } = useQuery({
    queryKey: ['share-links', company?.id],
    queryFn: async () => {
      if (!company?.id) return [];
      
      const { data, error } = await supabase
        .from('share_links')
        .select('*')
        .eq('company_id', company.id)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data as ShareLink[];
    },
    enabled: !!company?.id,
  });

  const createMutation = useMutation({
    mutationFn: async (params: CreateShareLinkParams) => {
      if (!user?.id || !company?.id) throw new Error('Not authenticated');
      
      const token = generateToken();
      
      const { data, error } = await supabase
        .from('share_links')
        .insert({
          company_id: company.id,
          created_by: user.id,
          token,
          page_type: params.page_type,
          name: params.name || null,
          visit_limit: params.visit_limit || null,
          expires_at: params.expires_at || null,
        })
        .select()
        .single();
      
      if (error) throw error;
      return data as ShareLink;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['share-links'] });
      toast({
        title: 'Share link created',
        description: 'Your new share link is ready to use.',
      });
    },
    onError: (error) => {
      toast({
        title: 'Failed to create share link',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, ...params }: UpdateShareLinkParams) => {
      const { data, error } = await supabase
        .from('share_links')
        .update(params)
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return data as ShareLink;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['share-links'] });
      toast({
        title: 'Share link updated',
      });
    },
    onError: (error) => {
      toast({
        title: 'Failed to update share link',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('share_links')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['share-links'] });
      toast({
        title: 'Share link deleted',
      });
    },
    onError: (error) => {
      toast({
        title: 'Failed to delete share link',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  return {
    shareLinks,
    isLoading,
    error,
    createShareLink: createMutation.mutateAsync,
    updateShareLink: updateMutation.mutateAsync,
    deleteShareLink: deleteMutation.mutateAsync,
    isCreating: createMutation.isPending,
    isUpdating: updateMutation.isPending,
    isDeleting: deleteMutation.isPending,
  };
}
