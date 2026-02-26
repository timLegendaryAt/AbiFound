import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export type WorkflowStep = {
  step_number: number;
  gate_id: string;
  gate_name: string;
  confidence: number;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'waiting_confirmation' | 'waiting_for_response' | 'skipped';
  action_description: string;
  result: string | null;
  error: string | null;
  started_at: string | null;
  completed_at: string | null;
  tool_name?: string;
  edge_function?: string;
  payload?: string;
  step_log?: Array<{ ts: string; type: string; summary: string }>;
};

export type WorkflowPlanStep = {
  step_number: number;
  tool_name: string;
  description: string;
  intent_hint?: string;
  inputs: Record<string, any>;
  depends_on: number[];
  output_key: string;
  edge_function?: string;
};

export type WorkflowRun = {
  id: string;
  company_id: string;
  trigger_source: string;
  trigger_summary: string | null;
  trigger_ref_id: string | null;
  status: 'planned' | 'running' | 'completed' | 'partial' | 'failed' | 'waiting' | 'timed_out' | 'awaiting_approval';
  steps: WorkflowStep[];
  plan_steps: WorkflowPlanStep[] | null;
  interim_message: string | null;
  created_at: string;
  completed_at: string | null;
  triggered_by: string | null;
  waiting_for: string | null;
  waiting_step_index: number | null;
  resume_after: string | null;
  reminder_count: number;
  max_reminders: number;
  raw_message?: string;
  user_context?: string;
};

type Filters = {
  source?: string;
  status?: string;
};

export function useWorkflowRuns(filters: Filters = {}) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['workflow_runs', filters],
    queryFn: async () => {
      let q = supabase
        .from('workflow_runs' as any)
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);

      if (filters.source && filters.source !== 'all') {
        q = q.eq('trigger_source', filters.source);
      }
      if (filters.status && filters.status !== 'all') {
        q = q.eq('status', filters.status);
      }

      const { data, error } = await q;
      if (error) throw error;
      return (data || []) as unknown as WorkflowRun[];
    },
    refetchInterval: false,
  });

  // Realtime subscription
  useEffect(() => {
    const channel = supabase
      .channel('workflow_runs_changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'workflow_runs' },
        () => {
          queryClient.invalidateQueries({ queryKey: ['workflow_runs'] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient]);

  return query;
}
