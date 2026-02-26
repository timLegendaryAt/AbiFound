import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import type { CreateCalendarEventInput, UpdateCalendarEventInput, DateRange, ConferencingInfo } from '@/types/calendar';

const syncAvailability = async () => {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    supabase.functions.invoke('sync-availability', {
      headers: { Authorization: `Bearer ${session.access_token}` },
    }).catch(err => console.error('Auto-sync availability failed:', err));
  } catch (err) {
    console.error('Auto-sync availability failed:', err);
  }
};

export function useCalendarEvents(dateRange: DateRange) {
  const { company } = useAuth();
  const queryClient = useQueryClient();
  const companyId = company?.id;

  const { data: events = [], isLoading, error } = useQuery({
    queryKey: ['calendar-events', companyId, dateRange.start.toISOString(), dateRange.end.toISOString()],
    queryFn: async () => {
      if (!companyId) return [];

      const { data, error } = await supabase
        .from('calendar_events')
        .select('*')
        .eq('company_id', companyId)
        .gte('start_at', dateRange.start.toISOString())
        .lte('start_at', dateRange.end.toISOString())
        .order('start_at', { ascending: true });

      if (error) throw error;
      return (data || []).map(event => ({
        ...event,
        conferencing: (event as any).conferencing as unknown as ConferencingInfo | null,
      }));
    },
    enabled: !!companyId,
  });

  const createMutation = useMutation({
    mutationFn: async (input: CreateCalendarEventInput) => {
      if (!companyId) throw new Error('No company');
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      let duration_minutes = input.duration_minutes;
      if (!duration_minutes && input.end_at && input.start_at) {
        duration_minutes = Math.round((input.end_at.getTime() - input.start_at.getTime()) / 60000);
      }

      const { data: eventRow, error } = await supabase.from('calendar_events').insert({
        company_id: companyId,
        created_by: user.id,
        title: input.title,
        start_at: input.start_at.toISOString(),
        end_at: input.end_at?.toISOString() || input.start_at.toISOString(),
        all_day: input.all_day ?? false,
        timezone: input.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone,
        color: input.color || null,
        location: input.location || null,
        notes: input.notes || null,
        description: input.description || null,
        duration_minutes: duration_minutes || null,
        conferencing: (input.conferencing as any) || null,
        source_type: 'internal',
        event_type: 'private',
        attendees: [],
      } as any).select('id').single();

      if (error) throw error;

      // Save staged participants to DB
      if (input.participants && input.participants.length > 0 && eventRow?.id) {
        await supabase.from('calendar_event_participants').insert(
          input.participants.map(p => ({
            event_id: eventRow.id,
            company_id: companyId,
            user_id: p.user_id || null,
            email: p.email.toLowerCase(),
            name: p.name || null,
            is_organizer: false,
            status: 'pending',
          }))
        );
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['calendar-events'] });
      queryClient.invalidateQueries({ queryKey: ['temporal-entities'] });
      queryClient.invalidateQueries({ queryKey: ['event-participants'] });
      syncAvailability();
      toast.success('Event created');
    },
    onError: () => toast.error('Failed to create event'),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, ...input }: UpdateCalendarEventInput & { id: string }) => {
      const updateData: Record<string, unknown> = {};
      if (input.title !== undefined) updateData.title = input.title;
      if (input.description !== undefined) updateData.description = input.description;
      if (input.start_at !== undefined) updateData.start_at = input.start_at.toISOString();
      if (input.end_at !== undefined) updateData.end_at = input.end_at?.toISOString() || null;
      if (input.all_day !== undefined) updateData.all_day = input.all_day;
      if (input.color !== undefined) updateData.color = input.color;
      if (input.location !== undefined) updateData.location = input.location;
      if (input.notes !== undefined) updateData.notes = input.notes;
      if (input.duration_minutes !== undefined) updateData.duration_minutes = input.duration_minutes;
      if (input.conferencing !== undefined) updateData.conferencing = input.conferencing;

      const { error } = await supabase
        .from('calendar_events')
        .update(updateData as any)
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['calendar-events'] });
      queryClient.invalidateQueries({ queryKey: ['temporal-entities'] });
      syncAvailability();
      toast.success('Event updated');
    },
    onError: () => toast.error('Failed to update event'),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('calendar_events')
        .delete()
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['calendar-events'] });
      queryClient.invalidateQueries({ queryKey: ['temporal-entities'] });
      syncAvailability();
      toast.success('Event deleted');
    },
    onError: () => toast.error('Failed to delete event'),
  });

  return {
    events,
    isLoading,
    error,
    createEvent: createMutation.mutate,
    updateEvent: updateMutation.mutate,
    updateEventAsync: updateMutation.mutateAsync,
    deleteEvent: deleteMutation.mutate,
    isCreating: createMutation.isPending,
    isUpdating: updateMutation.isPending,
    isDeleting: deleteMutation.isPending,
  };
}
