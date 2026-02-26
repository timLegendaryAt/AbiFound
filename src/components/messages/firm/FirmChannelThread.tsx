import { useEffect, useRef } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Hash, MessageSquare, Loader2 } from "lucide-react";
import { useFirmMessages } from "@/hooks/useFirmMessages";
import { useMessageReactions } from "@/hooks/useMessageReactions";
import { FirmMessageItem } from "./FirmMessageItem";
import { FirmMessageEditor, FirmMessageEditorRef } from "./FirmMessageEditor";
import { DateSeparator } from "./DateSeparator";
import type { FirmChannel } from "@/hooks/useFirmChannels";
import { format } from "date-fns";

interface FirmChannelThreadProps {
  channel: FirmChannel;
}

export function FirmChannelThread({ channel }: FirmChannelThreadProps) {
  const editorRef = useRef<FirmMessageEditorRef>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const {
    messages, isLoading, sendMessage, editMessage, deleteMessage,
    userId, skipScrollRef, firstUnreadMessageId, markAsUnread,
  } = useFirmMessages(channel.id);
  const { getReactionsForMessage, toggleReaction } = useMessageReactions(channel.id);

  // Scroll to bottom on new messages (unless suppressed by markAsUnread)
  useEffect(() => {
    if (skipScrollRef.current) {
      skipScrollRef.current = false;
      return;
    }
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSend = (html: string) => { sendMessage.mutate(html); };
  const handleEdit = (messageId: string, content: string) => { editMessage.mutate({ messageId, content }); };
  const handleDelete = (messageId: string) => { deleteMessage.mutate(messageId); };

  // Group messages by date and determine whether to show header
  const groupedMessages = messages.map((msg, index) => {
    const prev = messages[index - 1];
    const showHeader = !prev ||
      prev.sender_id !== msg.sender_id ||
      new Date(msg.created_at).getTime() - new Date(prev.created_at).getTime() > 5 * 60 * 1000;

    const msgDate = new Date(msg.created_at);
    const prevDate = prev ? new Date(prev.created_at) : null;
    const showDateSeparator = !prevDate ||
      format(msgDate, 'yyyy-MM-dd') !== format(prevDate, 'yyyy-MM-dd');

    return { msg, showHeader, showDateSeparator, isFirst: index === 0 };
  });

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center gap-2 px-4 py-3 border-b shrink-0">
        {channel.type === 'channel' ? (
          <Hash className="h-4 w-4 text-muted-foreground shrink-0" />
        ) : (
          <MessageSquare className="h-4 w-4 text-muted-foreground shrink-0" />
        )}
        <span className="font-semibold text-sm">{channel.name}</span>
      </div>

      {/* Messages */}
      <ScrollArea className="flex-1 min-h-0">
        <div className="px-2 py-4">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mb-3">
                {channel.type === 'channel' ? (
                  <Hash className="h-5 w-5 text-muted-foreground" />
                ) : (
                  <MessageSquare className="h-5 w-5 text-muted-foreground" />
                )}
              </div>
              <p className="text-sm font-medium">
                {channel.type === 'channel' ? `# ${channel.name}` : channel.name}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {channel.type === 'channel'
                  ? 'This is the beginning of the channel. Send a message to get started.'
                  : 'Start a conversation by sending a message below.'}
              </p>
            </div>
          ) : (
            <>
              {groupedMessages.map(({ msg, showHeader, showDateSeparator, isFirst }) => (
                <div key={msg.id}>
                  {showDateSeparator && (
                    <DateSeparator date={new Date(msg.created_at)} isFirst={isFirst} />
                  )}
                  {firstUnreadMessageId === msg.id && (
                    <div className="flex items-center gap-2 my-2 px-2">
                      <div className="flex-1 h-px bg-destructive/50" />
                      <span className="text-xs text-destructive font-medium shrink-0">Unread messages</span>
                      <div className="flex-1 h-px bg-destructive/50" />
                    </div>
                  )}
                  <FirmMessageItem
                    message={msg}
                    isCurrentUser={msg.sender_id === userId}
                    onEdit={handleEdit}
                    onDelete={handleDelete}
                    onMarkUnread={markAsUnread}
                    isPending={editMessage.isPending}
                    reactions={getReactionsForMessage(msg.id)}
                    onToggleReaction={toggleReaction}
                    currentUserId={userId}
                    showHeader={showHeader}
                  />
                </div>
              ))}
              <div ref={bottomRef} />
            </>
          )}
        </div>
      </ScrollArea>

      {/* Editor */}
      <div className="p-3 border-t shrink-0">
        <FirmMessageEditor
          ref={editorRef}
          onSend={handleSend}
          placeholder={`Message ${channel.type === 'channel' ? '#' : ''}${channel.name}`}
          isSending={sendMessage.isPending}
        />
      </div>
    </div>
  );
}
