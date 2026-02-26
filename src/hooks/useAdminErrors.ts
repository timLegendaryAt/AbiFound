import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export interface SyncError {
  id: string;
  title: string;
  status: string;
  sync_error: string | null;
  synced_at: string | null;
  sent_at: string | null;
  created_at: string;
  author: {
    email: string;
    full_name: string | null;
    company_id: string | null;
  } | null;
}

export interface PlatformError {
  id: string;
  action: string;
  direction: string;
  status: string;
  error_message: string | null;
  created_at: string;
  request_data: Record<string, unknown> | null;
  response_data: Record<string, unknown> | null;
}

export interface ConfigIssue {
  id: string;
  user_id: string;
  email: string;
  full_name: string | null;
  company_id: string | null;
  created_at: string;
  issue_type: 'missing_company';
}

export function useAdminErrors() {
  const queryClient = useQueryClient();

  // Fetch updates with sync errors or pending sync
  const { data: syncErrors = [], isLoading: syncErrorsLoading, refetch: refetchSyncErrors } = useQuery({
    queryKey: ['admin-sync-errors'],
    queryFn: async () => {
      // Get updates that failed to sync or are pending
      const { data: updates, error } = await supabase
        .from('updates')
        .select('id, title, status, sync_error, synced_at, sent_at, created_at, author_id')
        .or('sync_error.neq.null,and(synced_at.is.null,status.eq.sent)')
        .order('created_at', { ascending: false });

      if (error) throw error;
      if (!updates || updates.length === 0) return [];

      // Get author profiles
      const authorIds = [...new Set(updates.map(u => u.author_id))];
      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, email, full_name, company_id')
        .in('user_id', authorIds);

      const profileMap = new Map(profiles?.map(p => [p.user_id, p]) || []);

      return updates.map(update => ({
        ...update,
        author: profileMap.get(update.author_id) || null,
      })) as SyncError[];
    },
  });

  // Fetch platform sync errors
  const { data: platformErrors = [], isLoading: platformErrorsLoading, refetch: refetchPlatformErrors } = useQuery({
    queryKey: ['admin-platform-errors'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('platform_sync_log')
        .select('*')
        .eq('status', 'error')
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) throw error;
      return (data || []) as PlatformError[];
    },
  });

  // Fetch profiles without company
  const { data: configIssues = [], isLoading: configIssuesLoading, refetch: refetchConfigIssues } = useQuery({
    queryKey: ['admin-config-issues'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, user_id, email, full_name, company_id, created_at')
        .is('company_id', null)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return (data || []).map(profile => ({
        ...profile,
        issue_type: 'missing_company' as const,
      })) as ConfigIssue[];
    },
  });

  // Retry sync mutation
  const retrySyncMutation = useMutation({
    mutationFn: async (updateId: string) => {
      const { data, error } = await supabase.functions.invoke('send-external-update', {
        body: { updateId },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data;
    },
    onSuccess: () => {
      toast.success('Update synced successfully');
      queryClient.invalidateQueries({ queryKey: ['admin-sync-errors'] });
    },
    onError: (error: Error) => {
      toast.error(`Sync failed: ${error.message}`);
    },
  });

  // Clear sync error (dismiss without retry)
  const clearSyncErrorMutation = useMutation({
    mutationFn: async (updateId: string) => {
      const { error } = await supabase
        .from('updates')
        .update({ sync_error: null })
        .eq('id', updateId);

      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Error dismissed');
      queryClient.invalidateQueries({ queryKey: ['admin-sync-errors'] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to dismiss: ${error.message}`);
    },
  });

  const refetchAll = () => {
    refetchSyncErrors();
    refetchPlatformErrors();
    refetchConfigIssues();
  };

  const totalErrors = syncErrors.length + platformErrors.length + configIssues.length;

  return {
    syncErrors,
    platformErrors,
    configIssues,
    syncErrorsLoading,
    platformErrorsLoading,
    configIssuesLoading,
    isLoading: syncErrorsLoading || platformErrorsLoading || configIssuesLoading,
    totalErrors,
    retrySync: retrySyncMutation.mutate,
    isRetrying: retrySyncMutation.isPending,
    clearSyncError: clearSyncErrorMutation.mutate,
    isClearingError: clearSyncErrorMutation.isPending,
    refetchAll,
  };
}
