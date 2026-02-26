import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

interface SyncLogEntry {
  id: string;
  direction: string;
  action: string;
  status: string;
  request_data: Record<string, unknown> | null;
  response_data: Record<string, unknown> | null;
  error_message: string | null;
  created_at: string;
}

interface ConnectionTestResult {
  success: boolean;
  connected?: boolean;
  remote_status?: string;
  timestamp?: string;
  error?: string;
  debug?: Record<string, unknown>;
}

interface DebugConnectionResult {
  success: boolean;
  debug: {
    target_url: string;
    secret_configured: boolean;
    secret_preview: string;
    secret_length: number;
    timestamp: string;
    health_check?: {
      status: number;
      ok: boolean;
      response_time_ms: number;
      response: Record<string, unknown>;
    };
    secret_verification?: {
      status: number;
      ok: boolean;
      response: Record<string, unknown>;
    };
    capabilities?: {
      status: number;
      ok: boolean;
      response: Record<string, unknown>;
    };
    fetch_error?: string;
  };
}

export function useAbiCoreSync() {
  const queryClient = useQueryClient();
  const [lastTestResult, setLastTestResult] = useState<ConnectionTestResult | null>(null);
  const [lastDebugResult, setLastDebugResult] = useState<DebugConnectionResult | null>(null);

  // Fetch recent sync logs filtered to AbiCore operations
  const {
    data: syncLogs,
    isLoading: logsLoading,
    refetch: refetchLogs,
  } = useQuery({
    queryKey: ['abicore-sync-logs'],
    queryFn: async (): Promise<SyncLogEntry[]> => {
      const { data, error } = await supabase
        .from('platform_sync_log')
        .select('*')
        .or('action.ilike.%abicore%')
        .order('created_at', { ascending: false })
        .limit(20);

      if (error) {
        console.error('Error fetching AbiCore sync logs:', error);
        throw error;
      }

      return (data || []) as SyncLogEntry[];
    },
  });

  // Test connection mutation
  const testConnectionMutation = useMutation({
    mutationFn: async (): Promise<ConnectionTestResult> => {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;

      if (!token) {
        throw new Error('Not authenticated');
      }

      const response = await supabase.functions.invoke('abi-platform-sync', {
        body: { action: 'test-abicore' },
      });

      if (response.error) {
        throw response.error;
      }

      return response.data as ConnectionTestResult;
    },
    onSuccess: (data) => {
      setLastTestResult(data);
      queryClient.invalidateQueries({ queryKey: ['abicore-sync-logs'] });
    },
    onError: (error) => {
      setLastTestResult({
        success: false,
        error: error instanceof Error ? error.message : 'Connection test failed',
      });
    },
  });

  // Debug connection mutation
  const debugConnectionMutation = useMutation({
    mutationFn: async (): Promise<DebugConnectionResult> => {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;

      if (!token) {
        throw new Error('Not authenticated');
      }

      const response = await supabase.functions.invoke('abi-platform-sync', {
        body: { action: 'debug-abicore' },
      });

      if (response.error) {
        throw response.error;
      }

      return response.data as DebugConnectionResult;
    },
    onSuccess: (data) => {
      setLastDebugResult(data);
      queryClient.invalidateQueries({ queryKey: ['abicore-sync-logs'] });
    },
    onError: (error) => {
      console.error('Debug connection failed:', error);
    },
  });

  // Get last successful connection from logs
  const lastSuccessfulConnection = syncLogs?.find(
    (log) => log.direction === 'outbound' && log.action === 'test-abicore' && log.status === 'success'
  );

  return {
    syncLogs: syncLogs || [],
    logsLoading,
    refetchLogs,
    testConnection: testConnectionMutation.mutate,
    isTestingConnection: testConnectionMutation.isPending,
    lastTestResult,
    debugConnection: debugConnectionMutation.mutate,
    isDebuggingConnection: debugConnectionMutation.isPending,
    lastDebugResult,
    lastSuccessfulConnection,
  };
}
