import { useState } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { cn } from '@/lib/utils';
import { formatDistanceToNow } from 'date-fns';
import { Trash2 } from 'lucide-react';
import type { Conversation } from '@/hooks/useConversations';
import { useAuth } from '@/contexts/AuthContext';

interface ConversationItemProps {
  conversation: Conversation;
  isActive: boolean;
  onClick: () => void;
  onDelete?: (id: string) => void;
}

export function ConversationItem({ conversation, isActive, onClick, onDelete }: ConversationItemProps) {
  const { user, isActuallyAdmin } = useAuth();
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const isExternal = conversation.type === 'external';
  
  // Filter out current user to get only the other participants
  const otherParticipants = conversation.participants.filter(p => p.user_id !== user?.id);
  
  const externalDisplayName = conversation.external_org_name || 
    conversation.title || 
    (conversation.external_source === 'abivc' ? 'AbiVC Team' : 'External Partner');
  
  const firstParticipantName = otherParticipants[0]?.full_name || otherParticipants[0]?.email?.split('@')[0] || '';
  
  const displayName = isExternal 
    ? externalDisplayName
    : conversation.title || 
      otherParticipants.map(p => p.full_name || p.email?.split('@')[0]).filter(Boolean).join(', ') ||
      'Unknown User';

  const lastMessageTime = conversation.last_message?.created_at
    ? formatDistanceToNow(new Date(conversation.last_message.created_at), { addSuffix: true })
    : '';

  const hasUnread = conversation.unread_count > 0;

  return (
    <>
      <button
        onClick={onClick}
        className={cn(
          'w-full flex items-center justify-between gap-3 p-3 rounded-lg text-left transition-colors group',
          'hover:bg-accent/50',
          isActive && 'bg-accent'
        )}
      >
        <div className="flex items-center gap-2 min-w-0">
          {isExternal && conversation.external_logo_url && (
            <Avatar className="h-6 w-6 shrink-0">
              <AvatarImage src={conversation.external_logo_url} />
              <AvatarFallback className="text-xs bg-primary/10 text-primary">
                {displayName.charAt(0)}
              </AvatarFallback>
            </Avatar>
          )}
          {!isExternal && otherParticipants.length > 0 && (
            <Avatar className="h-6 w-6 shrink-0">
              <AvatarImage src={otherParticipants[0]?.avatar_url || undefined} />
              <AvatarFallback className="text-xs bg-primary/10 text-primary">
                {firstParticipantName.charAt(0).toUpperCase() || '?'}
              </AvatarFallback>
            </Avatar>
          )}
          <span className={cn(
            "truncate",
            hasUnread && "font-semibold"
          )}>
            {displayName}
          </span>
          {hasUnread && (
            <Badge variant="destructive" className="shrink-0 h-4 min-w-4 px-1 flex items-center justify-center text-[10px] rounded-full">
              {conversation.unread_count}
            </Badge>
          )}
        </div>
        
        <div className="flex items-center gap-1 shrink-0">
          {isActuallyAdmin && onDelete && (
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity text-destructive hover:text-destructive hover:bg-destructive/10"
              onClick={(e) => {
                e.stopPropagation();
                setShowDeleteConfirm(true);
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
          {lastMessageTime && (
            <span className={cn(
              "text-xs",
              hasUnread ? "text-foreground" : "text-muted-foreground"
            )}>
              {lastMessageTime}
            </span>
          )}
        </div>
      </button>

      <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete conversation</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete this conversation thread and all its messages. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => onDelete?.(conversation.id)}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
