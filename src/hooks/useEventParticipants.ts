import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import type { CalendarEventParticipant } from '@/types/calendar';

const isValidUUID = (str: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str);

interface AddParticipantInput {
  event_id: string;
  user_id?: string;
  email: string;
  name?: string;
  is_organizer?: boolean;
}

export function useEventParticipants(eventId: string | undefined) {
  const { company } = useAuth();
  const queryClient = useQueryClient();
  const companyId = company?.id;

  const { data: participants = [], isLoading } = useQuery({
    queryKey: ['event-participants', eventId],
    queryFn: async () => {
      if (!eventId) return [];

      const { data, error } = await supabase
        .from('calendar_event_participants')
        .select('*')
        .eq('event_id', eventId)
        .order('is_organizer', { ascending: false })
        .order('created_at', { ascending: true });

      if (error) {
        console.error('Error fetching participants:', error);
        throw error;
      }

      return data as CalendarEventParticipant[];
    },
    enabled: !!eventId && isValidUUID(eventId),
  });

  const addMutation = useMutation({
    mutationFn: async (input: AddParticipantInput) => {
      if (!companyId) throw new Error('No company');

      const existing = participants.find(
        p => p.email.toLowerCase() === input.email.toLowerCase()
      );
      if (existing) throw new Error('Participant already added');

      const { data, error } = await supabase
        .from('calendar_event_participants')
        .insert({
          event_id: input.event_id,
          company_id: companyId,
          user_id: input.user_id || null,
          email: input.email.toLowerCase(),
          name: input.name || null,
          is_organizer: input.is_organizer ?? false,
          status: 'pending',
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['event-participants', eventId] });
      toast.success('Participant added');
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to add participant');
    },
  });

  const removeMutation = useMutation({
    mutationFn: async (participantId: string) => {
      const { error } = await supabase
        .from('calendar_event_participants')
        .delete()
        .eq('id', participantId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['event-participants', eventId] });
      toast.success('Participant removed');
    },
    onError: () => toast.error('Failed to remove participant'),
  });

  return {
    participants,
    isLoading,
    addParticipant: addMutation.mutate,
    addParticipantAsync: addMutation.mutateAsync,
    removeParticipant: removeMutation.mutate,
    isAdding: addMutation.isPending,
    isRemoving: removeMutation.isPending,
  };
}
