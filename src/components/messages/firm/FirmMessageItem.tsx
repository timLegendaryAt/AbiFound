import { useState, useCallback, useRef } from "react";
import { format } from "date-fns";
import { Pencil, Trash2, Check, X, SmilePlus, Copy, MessageSquareDot } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Link from '@tiptap/extension-link';
import { EmojiPicker } from "./EmojiPicker";
import { MessageContent } from "./MessageContent";
import type { FirmMessage } from "@/hooks/useFirmMessages";
import type { GroupedReaction } from "@/hooks/useMessageReactions";
import { Bold, Italic, Underline as UnderlineIcon, Strikethrough, Link as LinkIcon, List, ListOrdered, Code } from "lucide-react";

interface FirmMessageItemProps {
  message: FirmMessage;
  isCurrentUser: boolean;
  onEdit: (messageId: string, content: string) => void;
  onDelete: (messageId: string) => void;
  onMarkUnread?: (messageId: string) => void;
  isPending: boolean;
  reactions?: GroupedReaction[];
  onToggleReaction?: (messageId: string, emoji: string) => void;
  currentUserId?: string;
  showHeader?: boolean;
}

function getInitials(name: string): string {
  return name.split(' ').map(w => w[0]).filter(Boolean).slice(0, 2).join('').toUpperCase();
}

function InlineEditEditor({ initialContent, onSave, onCancel, isPending }: {
  initialContent: string;
  onSave: (html: string) => void;
  onCancel: () => void;
  isPending: boolean;
}) {
  const saveRef = useRef<() => void>(() => {});
  const [emojiOpen, setEmojiOpen] = useState(false);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2] }, link: false, underline: false }),
      Underline,
      Link.configure({ openOnClick: false, HTMLAttributes: { class: 'text-primary underline' } }),
    ],
    editorProps: {
      attributes: { class: 'focus:outline-none min-h-[40px] max-h-[200px] overflow-y-auto px-3 pt-2 pb-1 text-sm' },
      handleKeyDown: (_view, event) => {
        if (event.key === 'Escape') { event.preventDefault(); onCancel(); return true; }
        if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); saveRef.current(); return true; }
        return false;
      },
    },
    content: initialContent,
  });

  const handleSave = useCallback(() => {
    if (!editor) return;
    onSave(editor.getHTML());
  }, [editor, onSave]);

  saveRef.current = handleSave;

  if (!editor) return null;

  const ToolBtn = ({ onClick, isActive, children, title }: { onClick: () => void; isActive?: boolean; children: React.ReactNode; title?: string }) => (
    <Button type="button" variant="ghost" size="sm" onClick={onClick}
      className={`h-6 w-6 p-0 rounded-full border-0 text-muted-foreground hover:bg-muted ${isActive ? 'bg-muted text-foreground' : ''}`}
      title={title} tabIndex={-1}>{children}</Button>
  );

  return (
    <div className="rounded-[12px] border border-input bg-card shadow-sm mt-1 overflow-hidden">
      <EditorContent editor={editor} />
      <div className="flex items-center justify-between px-2 py-1.5 border-t border-border">
        <div className="flex items-center gap-0.5">
          <ToolBtn onClick={() => editor.chain().focus().toggleBold().run()} isActive={editor.isActive('bold')} title="Bold"><Bold className="h-[11px] w-[11px]" /></ToolBtn>
          <ToolBtn onClick={() => editor.chain().focus().toggleItalic().run()} isActive={editor.isActive('italic')} title="Italic"><Italic className="h-[11px] w-[11px]" /></ToolBtn>
          <ToolBtn onClick={() => editor.chain().focus().toggleUnderline().run()} isActive={editor.isActive('underline')} title="Underline"><UnderlineIcon className="h-[11px] w-[11px]" /></ToolBtn>
          <ToolBtn onClick={() => editor.chain().focus().toggleStrike().run()} isActive={editor.isActive('strike')} title="Strike"><Strikethrough className="h-[11px] w-[11px]" /></ToolBtn>
          <ToolBtn onClick={() => { const url = window.prompt('Enter URL'); if (url) editor.chain().focus().setLink({ href: url }).run(); }} isActive={editor.isActive('link')} title="Link"><LinkIcon className="h-[11px] w-[11px]" /></ToolBtn>
          <ToolBtn onClick={() => editor.chain().focus().toggleBulletList().run()} isActive={editor.isActive('bulletList')}><List className="h-[11px] w-[11px]" /></ToolBtn>
          <ToolBtn onClick={() => editor.chain().focus().toggleOrderedList().run()} isActive={editor.isActive('orderedList')}><ListOrdered className="h-[11px] w-[11px]" /></ToolBtn>
          <ToolBtn onClick={() => editor.chain().focus().toggleCode().run()} isActive={editor.isActive('code')}><Code className="h-[11px] w-[11px]" /></ToolBtn>
          <Popover open={emojiOpen} onOpenChange={setEmojiOpen}>
            <PopoverTrigger asChild>
              <Button type="button" variant="ghost" size="sm" className="h-6 w-6 p-0 rounded-full" tabIndex={-1}><SmilePlus className="h-[11px] w-[11px]" /></Button>
            </PopoverTrigger>
            <PopoverContent side="top" align="start" className="w-auto p-0" sideOffset={4}>
              <EmojiPicker onSelect={(emoji) => { editor?.commands.insertContent(emoji); setEmojiOpen(false); }} />
            </PopoverContent>
          </Popover>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" className="h-7 px-2 text-xs rounded-full" onClick={onCancel}>Cancel</Button>
          <Button size="sm" className="h-7 px-2 text-xs rounded-full" onClick={handleSave} disabled={isPending}>Save</Button>
        </div>
      </div>
    </div>
  );
}

export function FirmMessageItem({
  message, isCurrentUser, onEdit, onDelete, onMarkUnread, isPending,
  reactions = [], onToggleReaction, currentUserId, showHeader: showHeaderProp,
}: FirmMessageItemProps) {
  const showHeader = showHeaderProp ?? true;
  const [isEditing, setIsEditing] = useState(false);
  const [showActions, setShowActions] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [inlinePickerOpen, setInlinePickerOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(message.content.replace(/<[^>]*>/g, ''));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  }, [message.content]);

  return (
    <div
      className={`flex gap-3 px-2 rounded-md hover:bg-muted/50 transition-colors relative group ${showHeader ? 'py-2' : 'py-0.5'}`}
      onMouseEnter={() => setShowActions(true)}
      onMouseLeave={() => { if (!pickerOpen && !inlinePickerOpen) setShowActions(false); }}
    >
      {showHeader ? (
        <Avatar className="h-8 w-8 mt-0.5 shrink-0">
          {message.sender_avatar_url && <AvatarImage src={message.sender_avatar_url} alt={message.sender_name} />}
          <AvatarFallback className="text-xs">{getInitials(message.sender_name)}</AvatarFallback>
        </Avatar>
      ) : (
        <div className="w-8 shrink-0 flex items-center justify-center opacity-0 group-hover:opacity-100">
          <span className="text-[10px] text-muted-foreground">{format(new Date(message.created_at), "h:mm")}</span>
        </div>
      )}

      <div className="flex-1 min-w-0">
        {showHeader && (
          <div className="flex items-baseline gap-2 flex-wrap">
            <span className="text-sm font-semibold">{message.sender_name}</span>
            {(message as any).sender_organization_name && (
              <span className="text-xs text-muted-foreground">{(message as any).sender_organization_name}</span>
            )}
            {message.is_from_founder && <span className="text-xs text-muted-foreground">(Founder)</span>}
            {(message as any).message_type === 'auto_response' && (
              <span className="text-xs bg-muted text-muted-foreground px-1.5 py-0.5 rounded-full">Abi Assistant</span>
            )}
            <span className="text-xs text-muted-foreground">{format(new Date(message.created_at), "h:mm a")}</span>
            {message.is_edited && <span className="text-xs text-muted-foreground italic">(edited)</span>}
          </div>
        )}

        {isEditing ? (
          <InlineEditEditor
            initialContent={message.content}
            onSave={(html) => { onEdit(message.id, html); setIsEditing(false); }}
            onCancel={() => setIsEditing(false)}
            isPending={isPending}
          />
        ) : (
          <div className={`mt-0.5 ${(message as any).message_type === 'accept' ? 'border-l-2 border-green-500 pl-2' : (message as any).message_type === 'reject' ? 'border-l-2 border-destructive pl-2' : ''}`}>
            <MessageContent
              content={(message as any).html_content || message.content}
              className=""
            />
          </div>
        )}

        {reactions.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-1">
            {reactions.map(r => {
              const hasReacted = currentUserId ? r.userIds.includes(currentUserId) : false;
              return (
                <button key={r.emoji} onClick={() => onToggleReaction?.(message.id, r.emoji)}
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-xs border transition-colors ${hasReacted ? "bg-primary/15 border-primary/30 text-foreground" : "bg-muted/50 border-border text-muted-foreground hover:bg-muted"}`}>
                  <span>{r.emoji}</span><span>{r.count}</span>
                </button>
              );
            })}
            <Popover open={inlinePickerOpen} onOpenChange={setInlinePickerOpen}>
              <PopoverTrigger asChild>
                <button className="inline-flex items-center justify-center h-6 w-6 rounded-full border border-dashed border-border text-muted-foreground hover:bg-muted hover:text-foreground transition-colors">
                  <SmilePlus className="h-3 w-3" />
                </button>
              </PopoverTrigger>
              <PopoverContent side="top" align="center" className="w-auto p-0" sideOffset={4}>
                <EmojiPicker onSelect={(emoji) => { onToggleReaction?.(message.id, emoji); setInlinePickerOpen(false); }} />
              </PopoverContent>
            </Popover>
          </div>
        )}
      </div>

      {(showActions || pickerOpen) && !isEditing && (
        <div className="absolute -top-3 right-2 flex items-center gap-1 bg-background border rounded-full shadow-sm p-1 z-10">
          <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="icon" className="h-[30px] w-[30px] rounded-full"><SmilePlus className="h-4 w-4" /></Button>
            </PopoverTrigger>
            <PopoverContent side="top" align="center" className="w-auto p-0" sideOffset={4}>
              <EmojiPicker onSelect={(emoji) => { onToggleReaction?.(message.id, emoji); setPickerOpen(false); }} />
            </PopoverContent>
          </Popover>
          <Button variant="ghost" size="icon" className="h-[30px] w-[30px] rounded-full" onClick={handleCopy} title="Copy">
            {copied ? <Check className="h-4 w-4 text-primary" /> : <Copy className="h-4 w-4" />}
          </Button>
          {onMarkUnread && (
            <Button variant="ghost" size="icon" className="h-[30px] w-[30px] rounded-full" onClick={() => onMarkUnread(message.id)} title="Mark as unread">
              <MessageSquareDot className="h-4 w-4" />
            </Button>
          )}
          {isCurrentUser && (
            <>
              <Button variant="ghost" size="icon" className="h-[30px] w-[30px] rounded-full" onClick={() => setIsEditing(true)}>
                <Pencil className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" className="h-[30px] w-[30px] rounded-full text-destructive hover:text-destructive" onClick={() => onDelete(message.id)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
