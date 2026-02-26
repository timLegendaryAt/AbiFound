import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

export interface CalendarSettings {
  calendar_default_duration: string;
  calendar_default_type: string;
  calendar_timezone: string;
}

const DEFAULTS: CalendarSettings = {
  calendar_default_duration: '60',
  calendar_default_type: 'private',
  calendar_timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
};

const CALENDAR_KEYS = Object.keys(DEFAULTS) as (keyof CalendarSettings)[];

export function useCalendarSettings() {
  const { company } = useAuth();
  const [settings, setSettings] = useState<CalendarSettings>(DEFAULTS);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!company?.id) {
      setIsLoading(false);
      return;
    }

    (async () => {
      try {
        const { data, error } = await supabase
          .from('company_settings')
          .select('key, value')
          .eq('company_id', company.id)
          .in('key', CALENDAR_KEYS);

        if (error) throw error;

        const merged = { ...DEFAULTS };
        data?.forEach((row) => {
          if (row.key in merged && row.value !== null) {
            merged[row.key as keyof CalendarSettings] = row.value;
          }
        });
        setSettings(merged);
      } catch (err) {
        console.error('Error loading calendar settings:', err);
      } finally {
        setIsLoading(false);
      }
    })();
  }, [company?.id]);

  const saveSettings = useCallback(
    async (next: CalendarSettings) => {
      if (!company?.id) return;
      setIsSaving(true);
      try {
        const rows = CALENDAR_KEYS.map((key) => ({
          company_id: company.id,
          key,
          value: next[key],
        }));

        const { error } = await supabase
          .from('company_settings')
          .upsert(rows, { onConflict: 'company_id,key' });

        if (error) throw error;
        setSettings(next);
        toast.success('Calendar settings saved');
      } catch (err) {
        console.error('Error saving calendar settings:', err);
        toast.error('Failed to save calendar settings');
      } finally {
        setIsSaving(false);
      }
    },
    [company?.id],
  );

  return { settings, isLoading, isSaving, saveSettings };
}
