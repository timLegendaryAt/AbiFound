import { useState } from 'react';
import { X, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { ContactSelector, SelectedContact } from './ContactSelector';
import { useConversations } from '@/hooks/useConversations';

interface ComposeViewProps {
  onConversationCreated: (conversationId: string) => void;
  onCancel: () => void;
}

export function ComposeView({ onConversationCreated, onCancel }: ComposeViewProps) {
  const [selectedRecipients, setSelectedRecipients] = useState<SelectedContact[]>([]);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const { createConversationWithMessage } = useConversations();

  const handleSend = async () => {
    if (selectedRecipients.length === 0 || !message.trim()) return;

    setSending(true);
    try {
      const participantIds = selectedRecipients.map(r => r.user_id);
      const conv = await createConversationWithMessage(
        participantIds,
        message.trim()
      );
      
      if (conv) {
        onConversationCreated(conv.id);
      }
    } catch (err) {
      console.error('Error creating conversation:', err);
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (selectedRecipients.length > 0 && message.trim()) {
        handleSend();
      }
    }
  };

  const canSend = selectedRecipients.length > 0 && message.trim() && !sending;

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="p-4 border-b flex items-center justify-between">
        <h3 className="font-semibold">New Message</h3>
        <Button variant="ghost" size="icon" onClick={onCancel}>
          <X className="h-4 w-4" />
        </Button>
      </div>

      {/* To field with inline selector */}
      <div className="p-4 border-b">
        <ContactSelector
          selected={selectedRecipients}
          onSelect={setSelectedRecipients}
        />
      </div>

      {/* Empty message area (mimics thread) */}
      <div className="flex-1 flex items-center justify-center text-muted-foreground text-sm">
        {selectedRecipients.length > 0 
          ? 'Start your conversation below'
          : 'Select contacts to message'
        }
      </div>

      {/* Message input */}
      <div className="p-4 border-t">
        <div className="flex gap-2">
          <Textarea
            placeholder={selectedRecipients.length > 0 ? "Type your message..." : "Select contacts first..."}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={selectedRecipients.length === 0 || sending}
            className="min-h-[80px] resize-none"
          />
          <Button
            onClick={handleSend}
            disabled={!canSend}
            size="icon"
            className="h-10 w-10 rounded-full self-start shrink-0"
          >
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
