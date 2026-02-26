import { useState } from 'react';
import { X, Calendar, MessageSquare, StickyNote, Mail, Phone, Globe, Pencil, Trash2, Loader2 } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import { useScheduleMeeting } from '@/hooks/useScheduleMeeting';
import { useAuth } from '@/contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import type { Relationship, RelationshipType } from '@/hooks/useRelationships';

interface RelationshipDetailPopoverProps {
  relationship: Relationship;
  onClose: () => void;
  onEdit: (relationship: Relationship) => void;
  onDelete: (id: string) => void;
  onUpdateNotes: (id: string, notes: string) => void;
}

const typeColors: Record<RelationshipType, string> = {
  investor: 'bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20',
  firm: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20',
  founder: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20',
  vendor: 'bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/20',
  other: 'bg-muted text-muted-foreground border-border',
};

const typeLabels: Record<RelationshipType, string> = {
  investor: 'Investor', firm: 'Firm', founder: 'Founder', vendor: 'Vendor', other: 'Other',
};

export function RelationshipDetailPopover({ relationship, onClose, onEdit, onDelete, onUpdateNotes }: RelationshipDetailPopoverProps) {
  const [scheduling, setScheduling] = useState(false);
  const [showNoteInput, setShowNoteInput] = useState(false);
  const [noteText, setNoteText] = useState('');
  const { findBestTime, sendProposal } = useScheduleMeeting();
  const { user, company } = useAuth();
  const navigate = useNavigate();

  const initials = relationship.name
    .split(' ')
    .map(n => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const handleSchedule = async () => {
    if (!user?.id || !company?.id) return;
    setScheduling(true);
    toast.info('Finding best meeting time...');
    try {
      const result = await findBestTime(relationship.id);
      if (result && result.proposedSlots.length > 0) {
        await sendProposal(relationship.id, relationship.name, result.proposedSlots[0], company.id, user.id);
      }
    } finally {
      setScheduling(false);
    }
  };

  const handleMessage = () => {
    navigate('/messages');
    onClose();
  };

  const handleAddNote = () => {
    if (!noteText.trim()) return;
    const timestamp = new Date().toLocaleDateString();
    const existing = relationship.notes || '';
    const newNotes = existing
      ? `${existing}\n\n[${timestamp}] ${noteText.trim()}`
      : `[${timestamp}] ${noteText.trim()}`;
    onUpdateNotes(relationship.id, newNotes);
    setNoteText('');
    setShowNoteInput(false);
    toast.success('Note added');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20" onClick={onClose}>
      <Card className="w-80 shadow-xl" onClick={e => e.stopPropagation()}>
        <CardContent className="p-4 space-y-4">
          {/* Header */}
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <Avatar className="h-10 w-10">
                <AvatarImage src={relationship.avatar_url || undefined} />
                <AvatarFallback className="bg-primary/10 text-primary text-sm">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div>
                <h3 className="font-semibold text-sm">{relationship.name}</h3>
                {relationship.company && (
                  <p className="text-xs text-muted-foreground">{relationship.company}</p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1">
              <Badge variant="outline" className={`text-xs ${typeColors[relationship.type]}`}>
                {typeLabels[relationship.type]}
              </Badge>
              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={onClose}>
                <X className="h-3 w-3" />
              </Button>
            </div>
          </div>

          {/* Quick links */}
          <div className="flex gap-2">
            {relationship.email && (
              <a href={`mailto:${relationship.email}`} className="text-muted-foreground hover:text-foreground">
                <Mail className="h-4 w-4" />
              </a>
            )}
            {relationship.phone && (
              <a href={`tel:${relationship.phone}`} className="text-muted-foreground hover:text-foreground">
                <Phone className="h-4 w-4" />
              </a>
            )}
            {relationship.website && (
              <a href={relationship.website} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-foreground">
                <Globe className="h-4 w-4" />
              </a>
            )}
          </div>

          {/* Quick actions */}
          <div className="flex gap-2">
            <Button size="sm" variant="outline" className="flex-1 text-xs" onClick={handleSchedule} disabled={scheduling}>
              {scheduling ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <Calendar className="h-3 w-3 mr-1" />}
              Schedule
            </Button>
            <Button size="sm" variant="outline" className="flex-1 text-xs" onClick={handleMessage}>
              <MessageSquare className="h-3 w-3 mr-1" />
              Message
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="flex-1 text-xs"
              onClick={() => setShowNoteInput(!showNoteInput)}
            >
              <StickyNote className="h-3 w-3 mr-1" />
              Note
            </Button>
          </div>

          {/* Note input */}
          {showNoteInput && (
            <div className="space-y-2">
              <Textarea
                value={noteText}
                onChange={e => setNoteText(e.target.value)}
                placeholder="Add a note..."
                className="text-xs min-h-[60px] resize-none"
                rows={2}
              />
              <div className="flex justify-end gap-1">
                <Button size="sm" variant="ghost" className="text-xs h-7" onClick={() => setShowNoteInput(false)}>
                  Cancel
                </Button>
                <Button size="sm" className="text-xs h-7" onClick={handleAddNote} disabled={!noteText.trim()}>
                  Save
                </Button>
              </div>
            </div>
          )}

          {/* Existing notes preview */}
          {relationship.notes && (
            <p className="text-xs text-muted-foreground line-clamp-3 whitespace-pre-line">
              {relationship.notes}
            </p>
          )}

          {/* Edit/Delete */}
          <div className="flex gap-2 pt-1 border-t">
            <Button
              size="sm"
              variant="ghost"
              className="flex-1 text-xs"
              onClick={() => { onEdit(relationship); onClose(); }}
            >
              <Pencil className="h-3 w-3 mr-1" />
              Edit
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="flex-1 text-xs text-destructive hover:text-destructive"
              onClick={() => {
                if (confirm('Delete this relationship?')) {
                  onDelete(relationship.id);
                  onClose();
                }
              }}
            >
              <Trash2 className="h-3 w-3 mr-1" />
              Delete
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
