import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';

interface SyncResult {
  success: boolean;
  message?: string;
  tokens_created?: number;
  token_urls?: Record<string, string>;
  error?: string;
}

export function useAbivcTokenSync() {
  const { company } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const syncMutation = useMutation({
    mutationFn: async (): Promise<SyncResult> => {
      if (!company?.id) throw new Error('No company found');

      const { data, error } = await supabase.functions.invoke('sync-abivc-tokens', {
        body: { company_id: company.id },
      });

      if (error) throw error;
      return data as SyncResult;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['share-links'] });
      
      if (data.tokens_created && data.tokens_created > 0) {
        toast({
          title: 'AbiVC tokens created',
          description: `Created ${data.tokens_created} new access token(s) for AbiVC integration.`,
        });
      } else {
        toast({
          title: 'AbiVC tokens verified',
          description: 'All AbiVC access tokens are already configured.',
        });
      }
    },
    onError: (error) => {
      toast({
        title: 'Failed to sync AbiVC tokens',
        description: error instanceof Error ? error.message : 'Unknown error',
        variant: 'destructive',
      });
    },
  });

  return {
    syncAbivcTokens: syncMutation.mutateAsync,
    isSyncing: syncMutation.isPending,
  };
}
