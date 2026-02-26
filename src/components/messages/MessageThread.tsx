import { useEffect, useRef, useMemo } from 'react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';

import { MessageBubble, type ExternalOrgInfo } from './MessageBubble';
import { MessageInput } from './MessageInput';
import { useMessages } from '@/hooks/useMessages';
import { MessageSquare, Info } from 'lucide-react';
import type { Conversation } from '@/hooks/useConversations';
import { useAuth } from '@/contexts/AuthContext';

interface MessageThreadProps {
  conversation: Conversation | null;
  onMarkAsRead: (conversationId: string) => void;
  showDetails?: boolean;
  onToggleDetails?: () => void;
}

export function MessageThread({ conversation, onMarkAsRead, showDetails, onToggleDetails }: MessageThreadProps) {
  const { user } = useAuth();
  const { messages, loading, sendMessage } = useMessages(conversation?.id || null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  // Scroll to bottom when messages change
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Mark as read when viewing conversation
  useEffect(() => {
    if (conversation?.id && conversation.unread_count > 0) {
      onMarkAsRead(conversation.id);
    }
  }, [conversation?.id]);

  const handleSend = async (content: string, htmlContent: string) => {
    await sendMessage(content, { type: conversation?.type }, htmlContent);
  };

  // Get other participant name for header
  const otherParticipants = conversation?.participants.filter(p => p.user_id !== user?.id) || [];
  const isExternal = conversation?.type === 'external';
  
  // External organization info for message bubbles
  const externalOrgInfo: ExternalOrgInfo | undefined = useMemo(() => {
    if (!isExternal) return undefined;
    return {
      name: conversation?.external_org_name || null,
      logo: conversation?.external_logo_url || null
    };
  }, [isExternal, conversation?.external_org_name, conversation?.external_logo_url]);
  
  // For external conversations, use the org name, then title, then fallback
  const externalDisplayName = conversation?.external_org_name || 
    conversation?.title || 
    (conversation?.external_source === 'abivc' ? 'AbiVC Team' : 'External Partner');
  
  const headerTitle = isExternal 
    ? externalDisplayName
    : conversation?.title || 
      otherParticipants.map(p => p.full_name || p.email.split('@')[0]).join(', ') ||
      'Conversation';

  if (!conversation) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
        <MessageSquare className="h-12 w-12 mb-4 opacity-50" />
        <p className="text-lg font-medium">Select a conversation</p>
        <p className="text-sm">Choose a conversation from the list to start messaging</p>
      </div>
    );
  }

  // Group messages by sender for avatar display optimization
  const shouldShowAvatar = (index: number) => {
    if (index === 0) return true;
    const current = messages[index];
    const previous = messages[index - 1];
    return current.sender_id !== previous.sender_id;
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="p-4 border-b flex items-center justify-between">
        <div>
          <h3 className="font-semibold">{headerTitle}</h3>
          {!isExternal && (
            <p className="text-sm text-muted-foreground">
              {otherParticipants.length === 1 
                ? otherParticipants[0].email 
                : `${otherParticipants.length + 1} participants`}
            </p>
          )}
        </div>
        {onToggleDetails && (
          <Button
            size="icon"
            variant={showDetails ? 'secondary' : 'ghost'}
            onClick={onToggleDetails}
            className="text-muted-foreground"
          >
            <Info className="h-4 w-4" />
          </Button>
        )}
      </div>

      {/* Messages */}
      <ScrollArea className="flex-1 px-4" ref={scrollRef}>
        <div className="py-4 space-y-3">
          {loading ? (
            Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className={`flex items-end gap-2 ${i % 2 === 0 ? '' : 'flex-row-reverse ml-auto'}`}
                style={{ maxWidth: '80%', marginLeft: i % 2 === 0 ? 0 : 'auto' }}
              >
                {i % 2 === 0 && <Skeleton className="h-8 w-8 rounded-full shrink-0" />}
                <div className="space-y-1">
                  <Skeleton className="h-10 w-48 rounded-2xl" />
                  <Skeleton className="h-3 w-16" />
                </div>
              </div>
            ))
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <MessageSquare className="h-8 w-8 mb-2 opacity-50" />
              <p>No messages yet</p>
              <p className="text-sm">Send a message to start the conversation</p>
            </div>
          ) : (
            messages.map((message, index) => (
              <MessageBubble
                key={message.id}
                message={message}
                showAvatar={shouldShowAvatar(index)}
                externalOrgInfo={externalOrgInfo}
              />
            ))
          )}
          <div ref={bottomRef} />
        </div>
      </ScrollArea>

      {/* Input */}
      <MessageInput onSend={handleSend} />
    </div>
  );
}
