import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import type { Message } from '@/hooks/useMessages';
import { useAuth } from '@/contexts/AuthContext';
import DOMPurify from 'dompurify';
import { AtSign } from 'lucide-react';

export interface ExternalOrgInfo {
  name: string | null;
  logo: string | null;
}

interface MessageBubbleProps {
  message: Message;
  showAvatar?: boolean;
  externalOrgInfo?: ExternalOrgInfo;
}

export function MessageBubble({ message, showAvatar = true, externalOrgInfo }: MessageBubbleProps) {
  const { user } = useAuth();
  const isOwn = message.sender_id === user?.id;
  const isExternal = message.is_external;

  // For external messages, prioritize org name, then external_sender_name, then fallback
  const senderName = isExternal
    ? externalOrgInfo?.name || message.external_sender_name || 'External Partner'
    : message.sender?.full_name || message.sender?.email?.split('@')[0] || 'Team Member';

  // For external messages with org logo, use org initials; otherwise use sender name initials
  const displayName = isExternal && externalOrgInfo?.name ? externalOrgInfo.name : senderName;
  const initials = displayName
    .split(' ')
    .map(n => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  // For external messages, use org logo if available
  const avatarUrl = isExternal
    ? externalOrgInfo?.logo || undefined
    : message.sender?.avatar_url || undefined;

  const time = format(new Date(message.created_at), 'h:mm a');
  const isMention = message.message_type === 'mention';

  // Message type styling for accept/reject/mention
  const getMessageTypeStyle = () => {
    if (!message.message_type) return '';
    if (message.message_type === 'accept') return 'border-l-4 border-l-green-500';
    if (message.message_type === 'reject') return 'border-l-4 border-l-muted-foreground/50';
    if (message.message_type === 'mention') return 'border-l-4 border-l-blue-500';
    return '';
  };

  // Sanitize HTML content for safe rendering
  const sanitizedHtml = message.html_content
    ? DOMPurify.sanitize(message.html_content, {
        ALLOWED_TAGS: ['p', 'br', 'strong', 'em', 'a', 'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'h4', 'div', 'span', 'img', 'table', 'tr', 'td', 'th', 'thead', 'tbody', 'b', 'i', 'u', 's', 'code'],
        ALLOWED_ATTR: ['href', 'src', 'alt', 'style', 'class', 'target', 'rel', 'width', 'height']
      })
    : null;

  return (
    <div
      className={cn(
        'flex items-end gap-2 max-w-[80%]',
        isOwn ? 'ml-auto flex-row-reverse' : 'mr-auto'
      )}
    >
      {/* Avatar for non-own messages */}
      {showAvatar && !isOwn && (
        <Avatar className="h-8 w-8 shrink-0">
          <AvatarImage src={avatarUrl} />
          <AvatarFallback className="bg-primary/10 text-primary text-xs">
            {initials}
          </AvatarFallback>
        </Avatar>
      )}
      {!showAvatar && !isOwn && <div className="w-8" />}
      
      {/* Avatar for own messages */}
      {showAvatar && isOwn && (
        <Avatar className="h-8 w-8 shrink-0">
          <AvatarImage src={message.sender?.avatar_url || undefined} />
          <AvatarFallback className="bg-primary text-primary-foreground text-xs">
            {message.sender?.full_name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || 'ME'}
          </AvatarFallback>
        </Avatar>
      )}
      {!showAvatar && isOwn && <div className="w-8" />}

      <div className={cn('flex flex-col gap-1', isOwn ? 'items-end' : 'items-start')}>
        {/* Subject header for external messages */}
        {message.subject && !isOwn && (
          <div className="text-sm font-semibold text-foreground px-1">
            {message.subject}
          </div>
        )}
        
        {!isOwn && (
          <div className="flex items-center gap-2 px-1">
            <span className="text-xs font-medium text-muted-foreground">
              {senderName}
            </span>
            {isMention && (
              <Badge variant="secondary" className="text-[10px] py-0 px-1.5 gap-1">
                <AtSign className="h-2.5 w-2.5" />
                Mention
              </Badge>
            )}
          </div>
        )}
        
        <div
          className={cn(
            'rounded-2xl px-4 py-2',
            isOwn
              ? 'bg-primary text-primary-foreground rounded-br-sm'
              : isExternal
              ? 'bg-muted border border-dashed rounded-bl-sm'
              : 'bg-muted rounded-bl-sm',
            getMessageTypeStyle()
          )}
        >
          {/* Render HTML content if available, otherwise plain text */}
          {sanitizedHtml ? (
            <div 
              className="text-sm prose prose-sm max-w-none dark:prose-invert prose-p:my-1 prose-headings:my-2"
              dangerouslySetInnerHTML={{ __html: sanitizedHtml }}
            />
          ) : (
            <p className="text-sm whitespace-pre-wrap break-words">{message.content}</p>
          )}
        </div>
        
        <span className="text-[10px] text-muted-foreground px-1">{time}</span>
      </div>
    </div>
  );
}
