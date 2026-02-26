import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useEffect } from 'react';
import { toast } from 'sonner';

export interface ApprovalRequest {
  id: string;
  company_id: string;
  assigned_to: string;
  status: 'pending' | 'approved' | 'rejected' | 'deferred';
  title: string;
  description: string | null;
  source: string;
  source_reference_id: string | null;
  original_payload: Record<string, unknown> | null;
  edited_payload: Record<string, unknown> | null;
  resolved_at: string | null;
  resolved_by: string | null;
  deferred_until: string | null;
  created_at: string;
  updated_at: string;
}

export function useApprovalRequests() {
  const { company } = useAuth();
  const queryClient = useQueryClient();
  const companyId = company?.id;

  const { data: approvals = [], isLoading } = useQuery({
    queryKey: ['approval-requests', companyId],
    queryFn: async () => {
      if (!companyId) return [];
      const { data, error } = await supabase
        .from('approval_requests')
        .select('*')
        .eq('company_id', companyId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as ApprovalRequest[];
    },
    enabled: !!companyId,
  });

  // Realtime subscription
  useEffect(() => {
    if (!companyId) return;
    const channel = supabase
      .channel('approval-requests-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'approval_requests', filter: `company_id=eq.${companyId}` },
        () => {
          queryClient.invalidateQueries({ queryKey: ['approval-requests', companyId] });
        }
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [companyId, queryClient]);

  const pendingApprovals = approvals.filter(a => a.status === 'pending');
  const deferredApprovals = approvals.filter(a => a.status === 'deferred');
  const resolvedApprovals = approvals.filter(a => a.status === 'approved' || a.status === 'rejected');

  const updateStatus = useMutation({
    mutationFn: async ({ id, status, edited_payload, deferred_until }: {
      id: string;
      status: ApprovalRequest['status'];
      edited_payload?: Record<string, unknown> | null;
      deferred_until?: string | null;
    }) => {
      const updates: Record<string, unknown> = {
        status,
        resolved_at: status === 'approved' || status === 'rejected' ? new Date().toISOString() : null,
        resolved_by: status === 'approved' || status === 'rejected' ? (await supabase.auth.getUser()).data.user?.id : null,
      };
      if (edited_payload !== undefined) updates.edited_payload = edited_payload;
      if (deferred_until !== undefined) updates.deferred_until = deferred_until;

      const { error } = await supabase
        .from('approval_requests')
        .update(updates)
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['approval-requests', companyId] });

      const approval = approvals.find(a => a.id === variables.id);

      // Resume waiting workflows when an approval from a workflow is acted on
      if (
        approval &&
        (approval.source === 'workflow' || approval.source === 'workflow_message') &&
        approval.source_reference_id &&
        (variables.status === 'approved' || variables.status === 'rejected')
      ) {
        supabase.functions.invoke('workflow-executor', {
          body: {
            workflow_run_id: approval.source_reference_id,
            resume: true,
            resume_result: variables.status === 'approved' ? 'Approved' : 'Rejected',
          },
        }).then(({ error }) => {
          if (error) {
            console.error('Failed to resume workflow after approval action:', error);
          } else {
            console.log(`Workflow ${approval.source_reference_id} resumed with: ${variables.status}`);
          }
        });
      }

      // If this is an abivc_meeting approval/rejection, send response back to AbiVC
      if (approval?.source === 'abivc_meeting' && (variables.status === 'approved' || variables.status === 'rejected')) {
        const proposalId = (approval.original_payload as Record<string, unknown>)?.proposal_id;
        if (proposalId) {
          supabase.functions.invoke('respond-meeting-proposal', {
            body: {
              proposal_id: proposalId,
              response: variables.status === 'approved' ? 'approve' : 'reject',
              original_payload: approval.original_payload,
            },
          }).then(({ error }) => {
            if (error) {
              console.error('Failed to send meeting response to AbiVC:', error);
              toast.error('Failed to notify AbiVC about the meeting decision');
            } else {
              toast.success(variables.status === 'approved' ? 'Meeting approved and calendar event created' : 'Meeting rejected');
            }
          });
        }
      }

      // If this is an outbound_meeting approval, create the calendar event with attendees
      if (approval?.source === 'outbound_meeting' && variables.status === 'approved') {
        const payload = approval.original_payload as Record<string, unknown>;
        if (payload) {
          const slot = payload.selected_slot as { start_at: string; end_at: string; label?: string } | undefined;
          const relationshipName = payload.relationship_name as string | undefined;
          const durationMinutes = payload.duration_minutes as number | undefined;
          const relationshipEmail = payload.relationship_email as string | undefined;
          const relationshipId = payload.relationship_id as string | undefined;

          if (slot?.start_at && slot?.end_at) {
            supabase.auth.getUser().then(async ({ data: { user } }) => {
              if (!user) return;
              const { data: profile } = await supabase.from('profiles').select('company_id').eq('user_id', user.id).single();
              if (!profile?.company_id) return;

              // Resolve the contact email — use stored value or fetch from relationship
              let contactEmail = relationshipEmail || null;
              if (!contactEmail && relationshipId) {
                try {
                  const { data: rel } = await supabase
                    .from('user_relationships')
                    .select('email')
                    .eq('id', relationshipId)
                    .single();
                  contactEmail = rel?.email ?? null;
                } catch { /* proceed without */ }
              }

              // Check if contact email matches a platform user
              const attendees: string[] = [user.id];
              const attendeeEmails: string[] = [];

              if (contactEmail) {
                attendeeEmails.push(contactEmail);
                try {
                  const { data: matchedProfile } = await supabase
                    .from('profiles')
                    .select('user_id')
                    .eq('email', contactEmail)
                    .single();
                  if (matchedProfile?.user_id && matchedProfile.user_id !== user.id) {
                    attendees.push(matchedProfile.user_id);
                  }
                } catch { /* no match, that's fine */ }
              }

              const { error } = await supabase.from('calendar_events').insert({
                company_id: profile.company_id,
                created_by: user.id,
                title: `Meeting with ${relationshipName || 'Contact'}`,
                start_at: slot.start_at,
                end_at: slot.end_at,
                event_type: 'private',
                notes: `Duration: ${durationMinutes || 30} min`,
                attendees,
                attendee_emails: attendeeEmails,
              });

              if (error) {
                console.error('Failed to create calendar event:', error);
                toast.error('Failed to add meeting to calendar');
              } else {
                toast.success('Meeting added to calendar');
              }
            });
          }

          // Also send to AbiVC as secondary action
          supabase.functions.invoke('send-outbound-meeting', {
            body: {
              relationship_name: payload.relationship_name,
              selected_slot: payload.selected_slot,
              duration_minutes: payload.duration_minutes,
            },
          }).then(({ error }) => {
            if (error) {
              console.error('Failed to send outbound meeting proposal:', error);
            }
          });
        }
      }
    },
  });

  return {
    approvals,
    pendingApprovals,
    deferredApprovals,
    resolvedApprovals,
    pendingCount: pendingApprovals.length,
    isLoading,
    updateStatus,
  };
}
