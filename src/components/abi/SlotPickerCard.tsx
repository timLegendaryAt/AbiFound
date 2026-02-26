import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Calendar, Check, Loader2, Clock } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';

interface ProposedSlot {
  start_at: string;
  end_at: string;
  label: string;
  score?: number;
}

interface SlotPickerCardProps {
  slots: ProposedSlot[];
  workflowRunId: string;
  attendeeNames?: string[];
  meetingTitle?: string;
  onBooked?: (slot: ProposedSlot) => void;
}

export function SlotPickerCard({ slots, workflowRunId, attendeeNames, meetingTitle, onBooked }: SlotPickerCardProps) {
  const { user, company } = useAuth();
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [isBooking, setIsBooking] = useState(false);
  const [booked, setBooked] = useState(false);

  if (!slots || slots.length === 0) return null;

  const handleBook = async (slot: ProposedSlot, index: number) => {
    if (!user || !company?.id) return;
    setSelectedIndex(index);
    setIsBooking(true);

    try {
      const { error } = await supabase.from('calendar_events').insert({
        company_id: company.id,
        created_by: user.id,
      title: meetingTitle
          || (attendeeNames?.length ? `Meeting with ${attendeeNames.join(', ')}` : 'Meeting'),
        start_at: slot.start_at,
        end_at: slot.end_at,
        event_type: 'company',
        notes: 'Booked via Abi chat slot picker.',
      });

      if (error) throw error;

      setBooked(true);
      toast.success(`Meeting booked for ${slot.label}`);
      onBooked?.(slot);
    } catch (err: any) {
      console.error('Booking error:', err);
      toast.error('Failed to book meeting');
    } finally {
      setIsBooking(false);
    }
  };

  if (booked && selectedIndex !== null) {
    return (
      <Card className="border-green-500/20 bg-green-500/5 max-w-lg">
        <CardContent className="p-4">
          <div className="flex items-center gap-2">
            <Check className="h-4 w-4 text-green-600" />
            <span className="text-sm font-medium">Meeting Booked</span>
          </div>
          <p className="text-sm text-muted-foreground mt-1">{slots[selectedIndex].label}</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-primary/20 bg-primary/5 max-w-lg">
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-primary" />
          <span className="text-sm font-medium">Pick a Time</span>
          <Badge variant="secondary" className="text-xs">
            {slots.length} option{slots.length !== 1 ? 's' : ''}
          </Badge>
        </div>

        {attendeeNames && attendeeNames.length > 0 && (
          <p className="text-xs text-muted-foreground">
            With {attendeeNames.join(', ')}
          </p>
        )}

        <div className="space-y-2">
          {slots.map((slot, idx) => (
            <button
              key={idx}
              disabled={isBooking}
              onClick={() => handleBook(slot, idx)}
              className="w-full flex items-center gap-3 p-3 rounded-md border border-border hover:border-primary/40 hover:bg-primary/5 transition-colors text-left disabled:opacity-50"
            >
              <Clock className="h-4 w-4 text-muted-foreground flex-shrink-0" />
              <span className="text-sm flex-1">{slot.label}</span>
              {isBooking && selectedIndex === idx && (
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
              )}
            </button>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
