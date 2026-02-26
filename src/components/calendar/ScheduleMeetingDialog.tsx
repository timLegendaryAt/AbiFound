import { useState } from 'react';
import { Calendar, Clock, Loader2, Send, RotateCcw, Zap } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useScheduleMeeting, ProposedSlot } from '@/hooks/useScheduleMeeting';
import { useAuth } from '@/contexts/AuthContext';
import type { Relationship } from '@/hooks/useRelationships';

type SchedulingIntent = 'suggest' | 'auto_book';

interface ScheduleMeetingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  relationship: Relationship;
}

export function ScheduleMeetingDialog({ open, onOpenChange, relationship }: ScheduleMeetingDialogProps) {
  const { user, company } = useAuth();
  const { isLoading, schedulingResult, findBestTime, sendProposal, reset } = useScheduleMeeting();
  const [customInstruction, setCustomInstruction] = useState('');
  const [selectedSlotIndex, setSelectedSlotIndex] = useState(0);
  const [intent, setIntent] = useState<SchedulingIntent>('suggest');

  const handleFindTime = async () => {
    const result = await findBestTime(relationship.id, customInstruction, intent);

    // auto_book: if intent is auto_book and we got a result, immediately queue the proposal
    if (intent === 'auto_book' && result?.proposedSlots?.length && company?.id && user?.id) {
      await sendProposal(
        relationship.id,
        relationship.name,
        result.proposedSlots[0],
        company.id,
        user.id,
      );
      handleClose();
    }
  };

  const handleApprove = async () => {
    if (!schedulingResult || !company?.id || !user?.id) return;
    const slot = schedulingResult.proposedSlots[selectedSlotIndex];
    if (!slot) return;

    const success = await sendProposal(
      relationship.id,
      relationship.name,
      slot,
      company.id,
      user.id,
    );
    if (success) {
      handleClose();
    }
  };

  const handleRetry = () => {
    reset();
  };

  const handleClose = () => {
    reset();
    setCustomInstruction('');
    setSelectedSlotIndex(0);
    setIntent('suggest');
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5 text-primary" />
            Schedule Meeting
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <p className="text-sm text-muted-foreground">
              Finding the best time to meet with <span className="font-medium text-foreground">{relationship.name}</span>
              {relationship.company ? ` from ${relationship.company}` : ''}.
            </p>
          </div>

          {!schedulingResult && !isLoading && (
            <>
              {/* Intent selector */}
              <div className="space-y-2">
                <Label>Scheduling mode</Label>
                <ToggleGroup
                  type="single"
                  value={intent}
                  onValueChange={(v) => { if (v) setIntent(v as SchedulingIntent); }}
                  className="justify-start gap-2"
                >
                  <ToggleGroupItem value="suggest" className="flex items-center gap-1.5 text-xs px-3 h-8">
                    <Clock className="h-3.5 w-3.5" />
                    Suggest times
                  </ToggleGroupItem>
                  <ToggleGroupItem value="auto_book" className="flex items-center gap-1.5 text-xs px-3 h-8">
                    <Zap className="h-3.5 w-3.5" />
                    Book best available
                  </ToggleGroupItem>
                </ToggleGroup>
                <p className="text-xs text-muted-foreground">
                  {intent === 'suggest'
                    ? 'The agent will propose 2–3 options for you to choose from.'
                    : 'The agent will pick the single best slot and queue it for approval immediately.'}
                </p>
              </div>

              <div className="space-y-2">
                <Label>Custom instructions (optional)</Label>
                <Textarea
                  placeholder="e.g. Make it a morning meeting, prefer video call, 15 minutes max..."
                  value={customInstruction}
                  onChange={(e) => setCustomInstruction(e.target.value)}
                  rows={2}
                />
              </div>

              <Button onClick={handleFindTime} className="w-full">
                {intent === 'auto_book' ? (
                  <>
                    <Zap className="h-4 w-4 mr-2" />
                    Find &amp; Book Best Time
                  </>
                ) : (
                  <>
                    <Clock className="h-4 w-4 mr-2" />
                    Find Best Time
                  </>
                )}
              </Button>
            </>
          )}

          {isLoading && (
            <div className="flex flex-col items-center justify-center py-8 gap-3">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">
                {intent === 'auto_book' ? 'Finding the best available slot...' : 'Finding optimal meeting times...'}
              </p>
            </div>
          )}

          {schedulingResult && (
            <>
              {schedulingResult.result && (
                <p className="text-sm text-muted-foreground">{schedulingResult.result}</p>
              )}

              <div className="space-y-2">
                <Label>Proposed times</Label>
                {schedulingResult.proposedSlots.map((slot: ProposedSlot, i: number) => (
                  <Card
                    key={i}
                    className={`cursor-pointer transition-colors ${
                      selectedSlotIndex === i
                        ? 'border-primary bg-primary/5'
                        : 'hover:border-muted-foreground/30'
                    }`}
                    onClick={() => setSelectedSlotIndex(i)}
                  >
                    <CardContent className="p-3 flex items-center gap-3">
                      <div className={`h-3 w-3 rounded-full border-2 ${
                        selectedSlotIndex === i ? 'border-primary bg-primary' : 'border-muted-foreground/40'
                      }`} />
                      <span className="text-sm font-medium">{slot.label}</span>
                    </CardContent>
                  </Card>
                ))}
              </div>

              <div className="flex gap-2">
                <Button onClick={handleApprove} className="flex-1">
                  <Send className="h-4 w-4 mr-2" />
                  Approve & Send
                </Button>
                <Button variant="outline" onClick={handleRetry}>
                  <RotateCcw className="h-4 w-4 mr-2" />
                  Retry
                </Button>
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
