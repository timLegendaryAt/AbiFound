import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { X, Users, Calendar, ExternalLink } from 'lucide-react';
import { format } from 'date-fns';
import type { Conversation } from '@/hooks/useConversations';
import { useAuth } from '@/contexts/AuthContext';

interface ConversationDetailsProps {
  conversation: Conversation;
  onClose: () => void;
}

export function ConversationDetails({ conversation, onClose }: ConversationDetailsProps) {
  const { user } = useAuth();

  const typeLabel = {
    direct: 'Direct Message',
    group: 'Group Chat',
    external: 'External Chat'
  }[conversation.type];

  return (
    <div className="flex flex-col h-full border-l">
      <div className="p-4 border-b flex items-center justify-between">
        <h3 className="font-semibold">Details</h3>
        <Button size="icon" variant="ghost" onClick={onClose}>
          <X className="h-4 w-4" />
        </Button>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-4 space-y-6">
          {/* Conversation Info */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Calendar className="h-4 w-4" />
              <span>Created {format(new Date(conversation.created_at), 'MMM d, yyyy')}</span>
            </div>
            
            <Badge variant="secondary" className="gap-1">
              {conversation.type === 'group' && <Users className="h-3 w-3" />}
              {conversation.type === 'external' && <ExternalLink className="h-3 w-3" />}
              {typeLabel}
            </Badge>

            {conversation.external_source && (
              <div className="text-sm">
                <span className="text-muted-foreground">Source: </span>
                <span>{conversation.external_source}</span>
              </div>
            )}
          </div>

          <Separator />

          {/* Participants */}
          <div className="space-y-3">
            <h4 className="font-medium flex items-center gap-2">
              <Users className="h-4 w-4" />
              Participants ({conversation.participants.length})
            </h4>
            
            <div className="space-y-2">
              {conversation.participants.map(participant => {
                const isCurrentUser = participant.user_id === user?.id;
                const initials = (participant.full_name || participant.email)
                  .split(' ')
                  .map(n => n[0])
                  .join('')
                  .toUpperCase()
                  .slice(0, 2);

                return (
                  <div
                    key={participant.user_id}
                    className="flex items-center gap-3 p-2 rounded-lg bg-muted/50"
                  >
                    <Avatar className="h-9 w-9">
                      <AvatarImage src={participant.avatar_url || undefined} />
                      <AvatarFallback className="bg-primary/10 text-primary text-sm">
                        {initials}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate text-sm">
                        {participant.full_name || participant.email.split('@')[0]}
                        {isCurrentUser && (
                          <span className="text-muted-foreground ml-1">(you)</span>
                        )}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {participant.email}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </ScrollArea>
    </div>
  );
}
