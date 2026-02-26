import { Plus, X } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import type { AvailabilitySlot } from '@/hooks/useAvailabilitySlots';

const DAY_LABELS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

interface AvailabilityEditorProps {
  slots: AvailabilitySlot[];
  onChange: (slots: AvailabilitySlot[]) => void;
  disabled?: boolean;
}

export function AvailabilityEditor({ slots, onChange, disabled }: AvailabilityEditorProps) {
  const slotsForDay = (day: number) => slots.filter((s) => s.day_of_week === day);

  const isDayEnabled = (day: number) => {
    const daySlots = slotsForDay(day);
    return daySlots.length > 0 && daySlots.some((s) => s.is_enabled);
  };

  const toggleDay = (day: number) => {
    const enabled = isDayEnabled(day);
    const daySlots = slotsForDay(day);

    if (daySlots.length === 0) {
      // Add a default slot for this day
      onChange([...slots, { day_of_week: day, start_time: '09:00', end_time: '17:00', is_enabled: true }]);
    } else {
      onChange(
        slots.map((s) =>
          s.day_of_week === day ? { ...s, is_enabled: !enabled } : s,
        ),
      );
    }
  };

  const updateSlot = (day: number, index: number, field: 'start_time' | 'end_time', value: string) => {
    let slotIndex = 0;
    onChange(
      slots.map((s) => {
        if (s.day_of_week === day) {
          if (slotIndex === index) {
            slotIndex++;
            return { ...s, [field]: value };
          }
          slotIndex++;
        }
        return s;
      }),
    );
  };

  const addSlot = (day: number) => {
    onChange([...slots, { day_of_week: day, start_time: '13:00', end_time: '17:00', is_enabled: true }]);
  };

  const removeSlot = (day: number, index: number) => {
    let slotIndex = 0;
    onChange(
      slots.filter((s) => {
        if (s.day_of_week === day) {
          if (slotIndex === index) {
            slotIndex++;
            return false;
          }
          slotIndex++;
        }
        return true;
      }),
    );
  };

  return (
    <div className="space-y-3">
      {DAY_LABELS.map((label, day) => {
        const daySlots = slotsForDay(day);
        const enabled = isDayEnabled(day);

        return (
          <div key={day} className="flex items-start gap-3 py-2 border-b border-border last:border-b-0">
            <div className="flex items-center gap-2 w-28 pt-1.5 shrink-0">
              <Switch
                checked={enabled}
                onCheckedChange={() => toggleDay(day)}
                disabled={disabled}
              />
              <Label className="text-sm font-medium">{label}</Label>
            </div>

            <div className="flex-1 space-y-2">
              {enabled && daySlots.length > 0 ? (
                daySlots.map((slot, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <Input
                      type="time"
                      value={slot.start_time}
                      onChange={(e) => updateSlot(day, i, 'start_time', e.target.value)}
                      disabled={disabled}
                      className="w-28"
                    />
                    <span className="text-muted-foreground text-sm">–</span>
                    <Input
                      type="time"
                      value={slot.end_time}
                      onChange={(e) => updateSlot(day, i, 'end_time', e.target.value)}
                      disabled={disabled}
                      className="w-28"
                    />
                    {daySlots.length > 1 && !disabled && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
                        onClick={() => removeSlot(day, i)}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                ))
              ) : enabled ? null : (
                <span className="text-sm text-muted-foreground pt-1.5 block">Unavailable</span>
              )}
              {enabled && !disabled && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-xs h-7 text-muted-foreground"
                  onClick={() => addSlot(day)}
                >
                  <Plus className="h-3 w-3 mr-1" /> Add block
                </Button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
