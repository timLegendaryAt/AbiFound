import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

export interface AvailabilitySlot {
  id?: string;
  user_id?: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  is_enabled: boolean;
}

const DEFAULT_SLOTS: AvailabilitySlot[] = [
  { day_of_week: 0, start_time: '09:00', end_time: '17:00', is_enabled: true },
  { day_of_week: 1, start_time: '09:00', end_time: '17:00', is_enabled: true },
  { day_of_week: 2, start_time: '09:00', end_time: '17:00', is_enabled: true },
  { day_of_week: 3, start_time: '09:00', end_time: '17:00', is_enabled: true },
  { day_of_week: 4, start_time: '09:00', end_time: '17:00', is_enabled: true },
  { day_of_week: 5, start_time: '09:00', end_time: '17:00', is_enabled: false },
  { day_of_week: 6, start_time: '09:00', end_time: '17:00', is_enabled: false },
];

export function useAvailabilitySlots() {
  const { user } = useAuth();
  const [slots, setSlots] = useState<AvailabilitySlot[]>(DEFAULT_SLOTS);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!user?.id) {
      setIsLoading(false);
      return;
    }

    (async () => {
      try {
        const { data, error } = await supabase
          .from('user_availability_slots')
          .select('*')
          .eq('user_id', user.id)
          .order('day_of_week')
          .order('start_time');

        if (error) throw error;

        if (data && data.length > 0) {
          setSlots(data.map((r) => ({
            id: r.id,
            user_id: r.user_id,
            day_of_week: r.day_of_week,
            start_time: r.start_time,
            end_time: r.end_time,
            is_enabled: r.is_enabled,
          })));
        }
      } catch (err) {
        console.error('Error loading availability slots:', err);
      } finally {
        setIsLoading(false);
      }
    })();
  }, [user?.id]);

  const saveSlots = useCallback(
    async (next: AvailabilitySlot[]) => {
      if (!user?.id) return;
      setIsSaving(true);
      try {
        // Delete existing slots
        const { error: deleteError } = await supabase
          .from('user_availability_slots')
          .delete()
          .eq('user_id', user.id);

        if (deleteError) throw deleteError;

        // Insert new slots
        const rows = next.map((s) => ({
          user_id: user.id,
          day_of_week: s.day_of_week,
          start_time: s.start_time,
          end_time: s.end_time,
          is_enabled: s.is_enabled,
        }));

        const { error: insertError } = await supabase
          .from('user_availability_slots')
          .insert(rows);

        if (insertError) throw insertError;

        setSlots(next);
        toast.success('Availability saved');

        // Auto-sync to AbiVC (fire-and-forget)
        try {
          const { data: { session } } = await supabase.auth.getSession();
          if (session) {
            supabase.functions.invoke('sync-availability', {
              headers: { Authorization: `Bearer ${session.access_token}` },
            }).catch(err => console.error('Auto-sync availability failed:', err));
          }
        } catch (syncErr) {
          console.error('Auto-sync availability failed:', syncErr);
        }
      } catch (err) {
        console.error('Error saving availability slots:', err);
        toast.error('Failed to save availability');
      } finally {
        setIsSaving(false);
      }
    },
    [user?.id],
  );

  return { slots, isLoading, isSaving, saveSlots };
}
