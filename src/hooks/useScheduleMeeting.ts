import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export interface ProposedSlot {
  start_at: string;
  end_at: string;
  label: string;
}

export interface SchedulingResult {
  result: string;
  proposedSlots: ProposedSlot[];
}

export function useScheduleMeeting() {
  const [isLoading, setIsLoading] = useState(false);
  const [schedulingResult, setSchedulingResult] = useState<SchedulingResult | null>(null);

  const findBestTime = async (
    relationshipId: string,
    customInstruction?: string,
    schedulingIntent?: 'suggest' | 'auto_book' | 'negotiate',
  ) => {
    setIsLoading(true);
    setSchedulingResult(null);
    try {
      const { data, error } = await supabase.functions.invoke('scheduling-agent', {
        body: {
          relationship_id: relationshipId,
          custom_instruction: customInstruction || undefined,
          scheduling_intent: schedulingIntent || 'suggest',
        },
      });

      if (error) throw new Error(error.message);
      if (data?.error) throw new Error(data.error);

      setSchedulingResult(data as SchedulingResult);
      return data as SchedulingResult;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to find meeting times';
      toast.error(msg);
      return null;
    } finally {
      setIsLoading(false);
    }
  };

  const sendProposal = async (
    relationshipId: string,
    relationshipName: string,
    selectedSlot: ProposedSlot,
    companyId: string,
    userId: string,
    durationMinutes = 30
  ) => {
    try {
      // Fetch relationship email to store in payload for approval-time attendee resolution
      let relationshipEmail: string | null = null;
      try {
        const { data: rel } = await supabase
          .from('user_relationships')
          .select('email')
          .eq('id', relationshipId)
          .single();
        relationshipEmail = rel?.email ?? null;
      } catch {
        // non-critical, proceed without email
      }

      const insertData = {
        company_id: companyId,
        assigned_to: userId,
        title: `Meeting with ${relationshipName}`,
        description: `${selectedSlot.label} — ${durationMinutes} minutes`,
        source: 'outbound_meeting',
        original_payload: {
          relationship_id: relationshipId,
          relationship_name: relationshipName,
          relationship_email: relationshipEmail,
          selected_slot: selectedSlot,
          duration_minutes: durationMinutes,
        } as unknown as import('@/integrations/supabase/types').Json,
        status: 'pending' as const,
      };

      const { error } = await supabase.from('approval_requests').insert(insertData);
      toast.success('Meeting proposal created — check your approvals to confirm and send');
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to create proposal';
      toast.error(msg);
      return false;
    }
  };

  const reset = () => {
    setSchedulingResult(null);
    setIsLoading(false);
  };

  return {
    isLoading,
    schedulingResult,
    findBestTime,
    sendProposal,
    reset,
  };
}
