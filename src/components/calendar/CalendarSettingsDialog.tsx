import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useCalendarSettings, CalendarSettings } from '@/hooks/useCalendarSettings';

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

interface CalendarSettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CalendarSettingsDialog({ open, onOpenChange }: CalendarSettingsDialogProps) {
  const { settings, isLoading, isSaving, saveSettings } = useCalendarSettings();
  const [form, setForm] = useState<CalendarSettings>(settings);
  const navigate = useNavigate();

  useEffect(() => {
    if (open) setForm(settings);
  }, [open, settings]);

  const handleSave = async () => {
    await saveSettings(form);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Calendar Preferences</DialogTitle>
        </DialogHeader>

        {isLoading ? (
          <div className="py-8 text-center text-muted-foreground">Loading...</div>
        ) : (
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Default meeting duration</Label>
              <Select value={form.calendar_default_duration} onValueChange={(v) => setForm((p) => ({ ...p, calendar_default_duration: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {DURATION_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Default meeting type</Label>
              <Select value={form.calendar_default_type} onValueChange={(v) => setForm((p) => ({ ...p, calendar_default_type: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="private">Private</SelectItem>
                  <SelectItem value="company">Company</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Preferred time zone</Label>
              <Select value={form.calendar_timezone} onValueChange={(v) => setForm((p) => ({ ...p, calendar_timezone: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {TIMEZONE_OPTIONS.map((tz) => (
                    <SelectItem key={tz.value} value={tz.value}>{tz.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Button
              variant="link"
              className="px-0 text-sm"
              onClick={() => {
                onOpenChange(false);
                navigate('/settings/calendar');
              }}
            >
              Manage weekly availability →
            </Button>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleSave} disabled={isSaving || isLoading}>
            {isSaving ? 'Saving...' : 'Save'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
