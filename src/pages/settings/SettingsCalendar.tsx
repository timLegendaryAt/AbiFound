import { useState, useEffect } from 'react';
import { Calendar as CalendarIcon, RefreshCw } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/contexts/AuthContext';
import { useCalendarSettings, CalendarSettings } from '@/hooks/useCalendarSettings';
import { useAvailabilitySlots, AvailabilitySlot } from '@/hooks/useAvailabilitySlots';
import { AvailabilityEditor } from '@/components/calendar/AvailabilityEditor';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

const DURATION_OPTIONS = [
  { value: '15', label: '15 minutes' },
  { value: '30', label: '30 minutes' },
  { value: '45', label: '45 minutes' },
  { value: '60', label: '1 hour' },
  { value: '90', label: '1.5 hours' },
  { value: '120', label: '2 hours' },
];

const TIMEZONE_OPTIONS = [
  { value: 'Pacific/Honolulu', label: '(UTC-10) Hawaii' },
  { value: 'America/Anchorage', label: '(UTC-9) Alaska' },
  { value: 'America/Los_Angeles', label: '(UTC-8) Pacific Time' },
  { value: 'America/Denver', label: '(UTC-7) Mountain Time' },
  { value: 'America/Chicago', label: '(UTC-6) Central Time' },
  { value: 'America/New_York', label: '(UTC-5) Eastern Time' },
  { value: 'America/Halifax', label: '(UTC-4) Atlantic Time' },
  { value: 'America/Sao_Paulo', label: '(UTC-3) São Paulo' },
  { value: 'Atlantic/South_Georgia', label: '(UTC-2) Mid-Atlantic' },
  { value: 'Atlantic/Azores', label: '(UTC-1) Azores' },
  { value: 'Europe/London', label: '(UTC+0) London' },
  { value: 'Europe/Paris', label: '(UTC+1) Paris / Berlin' },
  { value: 'Europe/Helsinki', label: '(UTC+2) Helsinki / Cairo' },
  { value: 'Europe/Moscow', label: '(UTC+3) Moscow' },
  { value: 'Asia/Dubai', label: '(UTC+4) Dubai' },
  { value: 'Asia/Karachi', label: '(UTC+5) Karachi' },
  { value: 'Asia/Kolkata', label: '(UTC+5:30) Mumbai / Delhi' },
  { value: 'Asia/Dhaka', label: '(UTC+6) Dhaka' },
  { value: 'Asia/Bangkok', label: '(UTC+7) Bangkok' },
  { value: 'Asia/Shanghai', label: '(UTC+8) Shanghai / Singapore' },
  { value: 'Asia/Tokyo', label: '(UTC+9) Tokyo' },
  { value: 'Australia/Sydney', label: '(UTC+10) Sydney' },
  { value: 'Pacific/Auckland', label: '(UTC+12) Auckland' },
];

export default function SettingsCalendar() {
  const { company, companyRole } = useAuth();
  const { settings, isLoading: settingsLoading, isSaving: settingsSaving, saveSettings } = useCalendarSettings();
  const { slots, isLoading: slotsLoading, isSaving: slotsSaving, saveSlots } = useAvailabilitySlots();
  const [form, setForm] = useState<CalendarSettings>(settings);
  const [editSlots, setEditSlots] = useState<AvailabilitySlot[]>(slots);
  const [isSyncing, setIsSyncing] = useState(false);
  const [meetingPreferences, setMeetingPreferences] = useState('');
  const [isSavingPreferences, setIsSavingPreferences] = useState(false);

  // Load meeting preferences
  useEffect(() => {
    if (!company?.id) return;
    (async () => {
      const { data } = await supabase
        .from('company_settings')
        .select('value')
        .eq('company_id', company.id)
        .eq('key', 'scheduling_custom_preferences')
        .maybeSingle();
      if (data?.value) setMeetingPreferences(data.value);
    })();
  }, [company?.id]);

  const canEdit = ['owner', 'admin'].includes(companyRole || '');
  const isLoading = settingsLoading || slotsLoading;

  useEffect(() => { setForm(settings); }, [settings]);
  useEffect(() => { setEditSlots(slots); }, [slots]);

  const handleSave = async () => {
    await Promise.all([saveSettings(form), saveSlots(editSlots)]);
    // Save meeting preferences
    if (company?.id) {
      setIsSavingPreferences(true);
      try {
        await supabase.from('company_settings').upsert({
          company_id: company.id,
          key: 'scheduling_custom_preferences',
          value: meetingPreferences,
        }, { onConflict: 'company_id,key' });
      } catch (err) {
        console.error('Error saving meeting preferences:', err);
      } finally {
        setIsSavingPreferences(false);
      }
    }
  };

  const handleSyncAvailability = async () => {
    setIsSyncing(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('Not authenticated');

      const response = await supabase.functions.invoke('sync-availability', {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });

      if (response.error) throw new Error(response.error.message);
      if (!response.data?.success) throw new Error(response.data?.error || 'Sync failed');

      toast.success('Availability synced successfully');
    } catch (err) {
      console.error('Sync availability error:', err);
      toast.error(err instanceof Error ? err.message : 'Failed to sync availability');
    } finally {
      setIsSyncing(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-muted-foreground">Loading...</div>
      </div>
    );
  }

  if (!company) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-bold">Calendar</h1>
        <Card className="max-w-2xl">
          <CardContent className="pt-6">
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <CalendarIcon className="h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-muted-foreground">You are not associated with a company yet.</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Calendar</h1>
        {!canEdit && (
          <span className="text-sm text-muted-foreground bg-muted px-3 py-1 rounded-full">View only</span>
        )}
      </div>

      <Card className="max-w-2xl">
        <CardContent className="pt-6 space-y-6">
          <div className="space-y-2">
            <Label>Default meeting duration</Label>
            <Select value={form.calendar_default_duration} onValueChange={(v) => setForm((p) => ({ ...p, calendar_default_duration: v }))} disabled={!canEdit}>
              <SelectTrigger className={!canEdit ? 'bg-muted' : ''}><SelectValue /></SelectTrigger>
              <SelectContent>
                {DURATION_OPTIONS.map((o) => (<SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Default meeting type</Label>
            <Select value={form.calendar_default_type} onValueChange={(v) => setForm((p) => ({ ...p, calendar_default_type: v }))} disabled={!canEdit}>
              <SelectTrigger className={!canEdit ? 'bg-muted' : ''}><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="private">Private</SelectItem>
                <SelectItem value="company">Company</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Preferred time zone</Label>
            <Select value={form.calendar_timezone} onValueChange={(v) => setForm((p) => ({ ...p, calendar_timezone: v }))} disabled={!canEdit}>
              <SelectTrigger className={!canEdit ? 'bg-muted' : ''}><SelectValue /></SelectTrigger>
              <SelectContent>
                {TIMEZONE_OPTIONS.map((tz) => (<SelectItem key={tz.value} value={tz.value}>{tz.label}</SelectItem>))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card className="max-w-2xl">
        <CardContent className="pt-6 space-y-4">
          <Label className="text-base font-semibold">Meeting Availability</Label>
          <p className="text-sm text-muted-foreground">Set your open time blocks for each day of the week. A scheduling agent uses these to find when you're available.</p>
          <AvailabilityEditor slots={editSlots} onChange={setEditSlots} disabled={!canEdit} />
        </CardContent>
      </Card>

      <Card className="max-w-2xl">
        <CardContent className="pt-6 space-y-4">
          <Label className="text-base font-semibold">Meeting Preferences</Label>
          <p className="text-sm text-muted-foreground">
            Describe your scheduling preferences. The scheduling agent will use these when finding the best meeting times.
          </p>
          <Textarea
            placeholder="e.g. Prefer morning meetings, no meetings on Fridays, 30-min max for first meetings..."
            value={meetingPreferences}
            onChange={(e) => setMeetingPreferences(e.target.value)}
            disabled={!canEdit}
            className={!canEdit ? 'bg-muted' : ''}
            rows={3}
          />
        </CardContent>
      </Card>

      {canEdit && (
        <div className="flex items-center gap-3">
          <Button onClick={handleSave} disabled={settingsSaving || slotsSaving || isSavingPreferences}>
            {settingsSaving || slotsSaving || isSavingPreferences ? 'Saving...' : 'Save Changes'}
          </Button>
          <Button variant="outline" onClick={handleSyncAvailability} disabled={isSyncing}>
            <RefreshCw className={`h-4 w-4 mr-2 ${isSyncing ? 'animate-spin' : ''}`} />
            {isSyncing ? 'Syncing...' : 'Sync Availability'}
          </Button>
        </div>
      )}
    </div>
  );
}
